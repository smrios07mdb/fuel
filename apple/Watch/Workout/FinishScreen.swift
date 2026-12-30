import FuelCore
import SwiftUI
import WatchKit

/// A workout that was just saved.
struct SavedWorkout {
    /// Names it for the question after Save.
    let key: Entry.Key
    let summary: WorkoutSummary
    let averageHeart: Int?
    let kcal: Int?
    let inHealth: Bool
}

/// The end of the workout, which is also the question: save it, don't, or go back. A save that was cut short
/// goes on by itself.
struct FinishScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let training: WorkoutStore
    let back: () -> Void
    let dontSave: () -> Void
    let saved: (SavedWorkout) -> Void
    @State private var saving = false
    @State private var failed = false

    var body: some View {
        if let summary = training.summary() {
            VStack(spacing: 0) {
                TopRow(label: "End workout?")
                // The workout's drawing, as high as one line of its name, so the screen keeps its height.
                HStack(spacing: 6) {
                    WorkoutIcon()
                    // Up to two lines, smaller then, so that the buttons stay on the screen.
                    ViewThatFits(in: .horizontal) {
                        Text(summary.name).display(20).lineLimit(1).fixedSize()
                        Text(summary.name).display(16).lineLimit(2).minimumScaleFactor(0.7)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .foregroundStyle(look.text)
                    .frame(maxWidth: .infinity, minHeight: 24, alignment: .leading)
                }
                .padding(.top, 4).padding(.horizontal, 16)
                // On the smallest watch a failed save's words need the room of the two numbers to show whole.
                if failed {
                    ViewThatFits(in: .vertical) {
                        VStack(spacing: 0) {
                            tiles(summary)
                            words(summary)
                        }
                        words(summary)
                    }
                    .layoutPriority(1)
                } else {
                    tiles(summary)
                    words(summary)
                }
                Spacer(minLength: 0)
                buttons(summary)
                    .padding(.horizontal, Screen.side)
                    .padding(.bottom, 11)
            }
            // Also after "Keep" on Don't save: the first time stays.
            .onAppear { _ = model.train { $0.openEndScreen() } }
            .task {
                if training.session?.saving != nil { await save(summary) }
            }
        }
    }

    private func tiles(_ summary: WorkoutSummary) -> some View {
        HStack(spacing: 6) {
            NumberTile(number: "\(summary.minutes) min", label: "Time", fill: look.card)
            NumberTile(number: "\(summary.done) of \(summary.planned)", label: "Sets", fill: look.card)
        }
        .padding(.horizontal, Screen.side).padding(.top, 3)
    }

    private func words(_ summary: WorkoutSummary) -> some View {
        Text(note(summary) ?? heartLine).font(Type.sans(16)).foregroundStyle(look.muted)
            .lineLimit(failed ? 3 : 2).fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 16).padding(.top, 4)
    }

    private var heartLine: String {
        let rate = model.live.averageHeart.map(String.init) ?? "--"
        let burned = model.live.kcal.map(String.init) ?? "--"
        return "\(rate) avg bpm, \(burned) kcal"
    }

    /// What takes the place of the heart line when there is something to say.
    private func note(_ summary: WorkoutSummary) -> String? {
        if failed { return "Apple Health did not save it. Your sets are safe." }
        return summary.done == 0 ? "No sets logged, so nothing to save." : nil
    }

    @ViewBuilder
    private func buttons(_ summary: WorkoutSummary) -> some View {
        if failed {
            HStack(spacing: 6) {
                Button("Save without") { Task { await save(summary, skipHealth: true) } }.buttonStyle(PillStyle())
                Button("Try again") { Task { await save(summary) } }.buttonStyle(PillStyle(fill: .lime))
            }
            // On a narrow watch each takes two lines.
            .multilineTextAlignment(.center)
        } else {
            VStack(spacing: 6) {
                if summary.done > 0 || training.session?.saving != nil {
                    Button(saving ? "Saving" : "Save workout") { Task { await save(summary) } }
                        .buttonStyle(PillStyle(fill: .lime))
                        .handGestureShortcut(.primaryAction)
                }
                HStack(spacing: 6) {
                    Button("Don't save", action: dontSave).buttonStyle(PillStyle())
                    Button("Go back", action: back).buttonStyle(PillStyle())
                }
            }
            .disabled(saving)
        }
    }

    private func save(_ summary: WorkoutSummary, skipHealth: Bool = false) async {
        guard !saving, let block = training.session?.block, let workout = training.workout else { return }
        // Read now: once saved, the workout is gone.
        let key = Entry.Key(block: block, cycle: workout.cycle, day: workout.day)
        (saving, failed) = (true, false)
        let inHealth = await model.saveWorkout(skipHealth: skipHealth)
        saving = false
        guard let inHealth else { return failed = true }
        WKInterfaceDevice.current().play(.success)
        saved(
            SavedWorkout(
                key: key, summary: summary, averageHeart: model.live.averageHeart, kcal: model.live.kcal,
                inHealth: inHealth))
    }
}

/// Don't save cannot be undone, so it asks once. `sets` is how many Delete takes back: none when the done sets
/// were ticked on the iPhone or before this workout, and then they stay. `warmups` is named only when no set is.
struct DontSaveScreen: View {
    @Environment(\.look) private var look
    let sets: Int
    let warmups: Int
    let keep: () -> Void
    let delete: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "Don't save")
            VStack(alignment: .leading, spacing: 8) {
                Text(title).display(23).foregroundStyle(look.text)
                Text(words).font(Type.sans(16)).foregroundStyle(look.muted)
            }
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, 16).padding(.top, 13)
            Spacer(minLength: 0)
            HStack(spacing: 6) {
                Button("Keep", action: keep).buttonStyle(PillStyle())
                Button("Delete", action: delete).buttonStyle(PillStyle())
            }
            .padding(.horizontal, Screen.side)
            .padding(.bottom, 11)
        }
    }

    private var title: String {
        switch (sets, warmups) {
        case (0, 0): "Delete this workout?"
        case (0, 1): "Delete this warm-up set?"
        case (0, _): "Delete these \(warmups) warm-up sets?"
        case (1, _): "Delete this set?"
        default: "Delete these \(sets) sets?"
        }
    }

    private var words: String {
        switch (sets, warmups) {
        case (0, 0): "Its time and heart rate cannot be brought back. Sets done on your iPhone stay."
        case (0, _): "The weight and reps you set go too. This cannot be undone."
        default: "They will not count anywhere. This cannot be undone."
        }
    }
}

/// The workout is saved. The chip shows until the iPhone has it. `felt` is what the question before it saved.
struct SavedScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let saved: SavedWorkout
    let felt: Pack.Felt
    let close: () -> Void

    var body: some View {
        let waits = model.watch?.waiting.contains { $0.kind == .set || $0.kind == .workout } ?? false
        VStack(spacing: 0) {
            WorkoutNumbers(summary: saved.summary, averageHeart: saved.averageHeart, kcal: saved.kcal)
            let words = Text(saved.inHealth && !waits ? "Saved to Apple Health" : "Saved on the watch")
            // The answer, said back on one line.
            let answer = felt.line.map { Text($0) }
            Group {
                if waits {
                    // The chip and its words do not fit side by side. The chip already says where the workout is,
                    // so the answer takes the place of those words.
                    VStack(alignment: .leading, spacing: 1) {
                        Chip(words: "Not synced", fill: .sun)
                        (answer ?? words).frame(height: 18)
                    }
                } else {
                    VStack(alignment: .leading, spacing: 0) {
                        HStack(spacing: 5) {
                            Image(systemName: "checkmark").font(.system(size: 11, weight: .bold))
                                .foregroundStyle(look == .black ? Color.lime : .ink).accessibilityHidden(true)
                            words
                        }
                        .frame(height: 18)
                        if let answer { answer.frame(height: 18) }
                    }
                }
            }
            .font(Type.sans(14)).foregroundStyle(look.muted)
            .lineLimit(1)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Screen.side).padding(.top, 4)
            Spacer(minLength: 0)
            Button("Close", action: close)
                .buttonStyle(PillStyle(fill: .lime))
                .handGestureShortcut(.primaryAction)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, waits ? (look == .black ? 9 : 7) : 11)
        }
    }
}

private struct WorkoutNumbers: View {
    @Environment(\.look) private var look
    let summary: WorkoutSummary
    let averageHeart: Int?
    let kcal: Int?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "Done")
            HStack(spacing: 6) {
                WorkoutIcon()
                Text(summary.name).display(20).foregroundStyle(look.text)
                    .lineLimit(1).minimumScaleFactor(0.7)
            }
            .frame(height: 24).padding(.top, 2).padding(.horizontal, 16)
            // One block a planned set, striped when done.
            SetBars(states: (0..<summary.planned).map { $0 < summary.done ? .done : .open })
                .padding(.horizontal, 17).padding(.top, 2)
            VStack(spacing: 4) {
                HStack(spacing: 5) {
                    NumberTile(number: "\(summary.minutes) min", label: "Time", fill: look.card, height: 40)
                    NumberTile(
                        number: "\(summary.done) of \(summary.planned)", label: "Sets", fill: look.card, height: 40)
                }
                HStack(spacing: 5) {
                    NumberTile(
                        number: averageHeart.map(String.init) ?? "--", label: "Avg bpm", fill: .pink, height: 40)
                    NumberTile(number: kcal.map(String.init) ?? "--", label: "kcal burned", fill: .pink, height: 40)
                }
            }
            .padding(.horizontal, Screen.side).padding(.top, 5)
        }
    }
}

/// A number with what it is under it: 52 high on the question, 40 on Done, where the fibre blocks need the room.
private struct NumberTile: View {
    @Environment(\.look) private var look
    let number, label: String
    let fill: Color
    var height: CGFloat = 52

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: height < 52 ? 12 : 14)
        let onColour = fill == .pink
        VStack(alignment: .leading, spacing: 0) {
            Text(number).display(20).foregroundStyle(onColour ? .ink : look.text)
                .lineLimit(1).minimumScaleFactor(0.7).frame(height: height < 52 ? 20 : 23)
            Text(label).font(Type.sans(14)).foregroundStyle(onColour ? .inkOnColour : look.muted)
                .lineLimit(1).allowsTightening(true).frame(height: 17)
        }
        .padding(.horizontal, 5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: height)
        .background(fill, in: shape)
        .overlay {
            if look == .light {
                shape.strokeBorder(Color.ink, lineWidth: 2)
            } else if fill != .pink {
                shape.strokeBorder(look.line, lineWidth: 1)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
