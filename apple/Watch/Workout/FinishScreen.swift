import FuelCore
import SwiftUI
import WatchKit

/// A workout that was just saved.
struct SavedWorkout {
    let summary: WorkoutSummary
    let averageHeart: Int?
    let kcal: Int?
    let inHealth: Bool
}

/// The end of the workout: its numbers, and Save. A save that was cut short goes on by itself.
struct FinishScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let training: WorkoutStore
    /// "Go back" to the Workout screen, where a skip can be undone. Nil when there is none to undo.
    var back: (() -> Void)?
    let saved: (SavedWorkout) -> Void
    let discard: () -> Void
    @State private var saving = false
    @State private var failed = false

    var body: some View {
        if let summary = training.summary() {
            VStack(spacing: 0) {
                WorkoutNumbers(summary: summary, averageHeart: model.live.averageHeart, kcal: model.live.kcal)
                Text(note(summary)).font(Type.sans(11)).foregroundStyle(look.muted)
                    .lineLimit(1).minimumScaleFactor(0.75)
                    .padding(.horizontal, 16).padding(.top, 5)
                Spacer(minLength: 0)
                buttons(summary)
                    .padding(.horizontal, Screen.side)
                    .padding(.bottom, 11)
            }
            .environment(\.heart, nil)
            .task {
                if training.session?.saving != nil { await save(summary) }
            }
        }
    }

    private func note(_ summary: WorkoutSummary) -> String {
        if failed { return "Not saved yet. Your sets are safe." }
        return summary.done == 0 ? "No sets logged, so nothing to save." : ""
    }

    @ViewBuilder
    private func buttons(_ summary: WorkoutSummary) -> some View {
        if summary.done == 0 && training.session?.saving == nil {
            HStack(spacing: 6) {
                goBack
                Button("Close", action: discard).buttonStyle(PillStyle(fill: .lime))
                    .handGestureShortcut(.primaryAction)
            }
        } else if failed {
            HStack(spacing: 6) {
                Button("Skip Health") { Task { await save(summary, skipHealth: true) } }.buttonStyle(PillStyle())
                Button("Try again") { Task { await save(summary) } }.buttonStyle(PillStyle(fill: .lime))
            }
        } else {
            HStack(spacing: 6) {
                goBack
                Button(saving ? "Saving" : "Save") { Task { await save(summary) } }
                    .buttonStyle(PillStyle(fill: .lime))
                    .handGestureShortcut(.primaryAction)
                    .disabled(saving)
            }
        }
    }

    @ViewBuilder
    private var goBack: some View {
        if let back, !saving { Button("Go back", action: back).buttonStyle(PillStyle()) }
    }

    private func save(_ summary: WorkoutSummary, skipHealth: Bool = false) async {
        guard !saving else { return }
        (saving, failed) = (true, false)
        let inHealth = await model.saveWorkout(skipHealth: skipHealth)
        saving = false
        guard let inHealth else { return failed = true }
        WKInterfaceDevice.current().play(.success)
        saved(
            SavedWorkout(
                summary: summary, averageHeart: model.live.averageHeart, kcal: model.live.kcal, inHealth: inHealth))
    }
}

/// The workout is saved. The chip shows until the iPhone has it.
struct SavedScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let saved: SavedWorkout
    let close: () -> Void

    var body: some View {
        let waits = model.watch?.waiting.contains { $0.kind == .set || $0.kind == .workout } ?? false
        VStack(spacing: 0) {
            WorkoutNumbers(summary: saved.summary, averageHeart: saved.averageHeart, kcal: saved.kcal)
            HStack(spacing: 5) {
                if waits {
                    Chip(words: "NOT SYNCED", fill: .sun)
                } else {
                    Image(systemName: "checkmark").font(.system(size: 11, weight: .bold))
                        .foregroundStyle(look == .black ? Color.lime : .ink).accessibilityHidden(true)
                }
                Text(saved.inHealth && !waits ? "Saved to Apple Health" : "Saved on the watch")
                    .font(Type.sans(11)).foregroundStyle(look.muted).lineLimit(1)
                Spacer(minLength: 0)
            }
            .frame(height: 16)
            .padding(.horizontal, 16).padding(.top, 5)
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
            TopRow(label: "DONE")
            Text(summary.name).display(20).foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(height: 24).padding(.top, 7).padding(.horizontal, 16)
            VStack(spacing: 6) {
                HStack(spacing: 6) {
                    tile("\(summary.minutes) min", "TIME", look.card)
                    tile("\(summary.done) of \(summary.planned)", "SETS", look.card)
                }
                HStack(spacing: 6) {
                    tile(averageHeart.map(String.init) ?? "--", "AVG BPM", .pink)
                    tile(kcal.map(String.init) ?? "--", "KCAL BURNED", .pink)
                }
            }
            .padding(.horizontal, Screen.side).padding(.top, 4)
        }
    }

    private func tile(_ number: String, _ label: String, _ fill: Color) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        let onColour = fill == .pink
        return VStack(alignment: .leading, spacing: 0) {
            Text(number).display(20).foregroundStyle(onColour ? .ink : look.text)
                .lineLimit(1).minimumScaleFactor(0.6).frame(height: 23)
            Text(label).label(9).foregroundStyle(onColour ? .inkOnColour : look.muted)
                .lineLimit(1).minimumScaleFactor(0.8).frame(height: 13)
        }
        .padding(.horizontal, 9)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: 52)
        .background(fill, in: shape)
        .overlay { if look == .light { shape.strokeBorder(Color.ink, lineWidth: 1) } }
        .accessibilityElement(children: .combine)
    }
}
