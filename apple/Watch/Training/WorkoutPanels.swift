import FuelCore
import SwiftUI

/// Every exercise of the workout. A tap jumps to one. A skipped one comes back.
struct ListScreen: View {
    @Environment(\.look) private var look
    let training: WorkoutStore
    let workout: Pack.Workout
    let current: Int?
    let jump: (Int) -> Void
    /// True when the top row has no room for the workout's whole name.
    @State private var cut = false

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: workout.name.uppercased(), cut: $cut)
            ScrollViewReader { reader in
                ScrollView {
                    VStack(spacing: 2) {
                        if cut { WholeHeading(words: workout.name) }
                        ForEach(workout.exercises, id: \.slot) { exercise in
                            row(exercise).id(exercise.slot)
                        }
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 5)
                    .padding(.bottom, 24)
                }
                .onAppear { if let current { reader.scrollTo(current, anchor: .center) } }
                // The name's line moves the rows down once it shows.
                .onChange(of: cut) { if let current { reader.scrollTo(current, anchor: .center) } }
            }
        }
    }

    private func row(_ exercise: Pack.Exercise) -> some View {
        let lines = training.lines(exercise)
        let done = lines.count(where: \.done)
        let skipped = training.skipped(exercise)
        let shape = RoundedRectangle(cornerRadius: 12)
        let here = exercise.slot == current
        return Button {
            jump(exercise.slot)
        } label: {
            HStack(spacing: 7) {
                circle(done: done == lines.count, here: here)
                Text(exercise.name).font(Type.sans(13, .medium)).foregroundStyle(skipped ? look.muted : look.text)
                    .lineLimit(2).multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                Text(skipped ? "SKIPPED" : "\(done)/\(lines.count)").label().foregroundStyle(look.muted).fixedSize()
            }
            .padding(.horizontal, 7)
            .padding(.vertical, 3)
            .frame(minHeight: 33)
            .background {
                if here {
                    shape.fill(look.card)
                    if look == .light { shape.strokeBorder(Color.ink, lineWidth: 1) }
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(here ? .isSelected : [])
    }

    @ViewBuilder
    private func circle(done: Bool, here: Bool) -> some View {
        ZStack {
            if done {
                Circle().fill(Color.lime)
                if look == .light { Circle().strokeBorder(Color.ink, lineWidth: 1) }
                Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.ink)
            } else if here {
                Circle().strokeBorder(look.text, lineWidth: 1)
                Circle().fill(look.text).frame(width: 8, height: 8)
            } else {
                Circle().strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1, dash: [3, 2]))
            }
        }
        .frame(width: 20, height: 20)
    }
}

/// A name the top row had to cut, whole, right under it: the first line of what scrolls, where a screen does.
private struct WholeHeading: View {
    @Environment(\.look) private var look
    let words: String

    var body: some View {
        Text(words).font(Type.sans(12, .bold)).foregroundStyle(look.text)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, 7)
            .padding(.bottom, 3)
            .accessibilityAddTraits(.isHeader)
    }
}

/// What else can be done in the workout.
struct MoreScreen: View {
    enum Choice { case skipExercise, skipWarmup, change, end }

    @Environment(\.look) private var look
    let name: String
    let warmup: Bool
    let canSkip: Bool
    let canChange: Bool
    let choose: (Choice) -> Void
    @State private var asked = false
    @State private var cut = false

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: name.uppercased(), cut: $cut).environment(\.heart, nil)
            // Nothing scrolls here, so two lines at most: with the warm-up's tile there is room for no more.
            if cut {
                WholeHeading(words: name).lineLimit(2)
                    .padding(.horizontal, Screen.side).padding(.top, 4)
            }
            VStack(spacing: 6) {
                HStack(spacing: 6) {
                    if canSkip { tile("Skip exercise", "Undo after", .skipExercise) }
                    if canChange { tile("Change a set", "Or undo it", .change) }
                }
                if warmup {
                    HStack(spacing: 6) {
                        tile("Skip warm-up", "To the first set", .skipWarmup)
                        Color.clear.frame(height: tileHeight)
                    }
                }
            }
            .padding(.horizontal, Screen.side)
            .padding(.top, cut ? 4 : 9)
            Spacer(minLength: 0)
            // Ending asks twice.
            Button(asked ? "Tap again to end" : "End workout") {
                if asked { choose(.end) } else { asked = true }
            }
            .buttonStyle(PillStyle(fill: asked ? .lime : nil))
            .padding(.horizontal, Screen.side)
            .padding(.bottom, 13)
        }
    }

    /// Lower only where a name's two lines and two rows of tiles share the screen.
    private var tileHeight: CGFloat { cut && warmup ? 56 : 61 }

    private func tile(_ title: String, _ note: String, _ choice: Choice) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        return Button {
            choose(choice)
        } label: {
            VStack(alignment: .leading, spacing: 1) {
                Text(title).font(Type.sans(14, .bold)).foregroundStyle(look.text)
                    .lineLimit(2).fixedSize(horizontal: false, vertical: true)
                Text(note).font(Type.sans(10)).foregroundStyle(look.muted).lineLimit(1).minimumScaleFactor(0.8)
            }
            .padding(.horizontal, 10)
            .frame(maxWidth: .infinity, alignment: .leading)
            .frame(height: tileHeight)
            .background(look.card, in: shape)
            .overlay(shape.strokeBorder(look.line, lineWidth: look == .black ? 1 : 2))
            .background(shape.fill(look.shadow).offset(x: 2, y: 2))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
    }
}

/// The sets of one exercise, to change or undo a done one.
struct SetsScreen: View {
    @Environment(\.look) private var look
    let training: WorkoutStore
    let exercise: Pack.Exercise
    let pick: (_ index: Int, _ done: Bool) -> Void
    @State private var cut = false

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: exercise.name.uppercased(), cut: $cut)
            ScrollView {
                VStack(spacing: 0) {
                    if cut { WholeHeading(words: exercise.name) }
                    ForEach(Array(training.lines(exercise).enumerated()), id: \.offset) { index, line in
                        Button {
                            pick(index, line.done)
                        } label: {
                            HStack {
                                Text("Set \(index + 1)").font(Type.sans(13, .medium)).foregroundStyle(look.text)
                                Spacer(minLength: 0)
                                Text(words(line)).label(medium: line.done)
                                    .foregroundStyle(line.done ? look.text : look.muted)
                            }
                            .padding(.horizontal, 7)
                            .frame(height: 44)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        DashedLine()
                    }
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 24)
            }
        }
    }

    private func words(_ line: Pack.Exercise.Line) -> String {
        guard line.done else { return "TO DO" }
        let set = LoadText.set(kg: line.weight, reps: line.reps, unit: training.session?.unit ?? "lb")
        return set.isEmpty ? "DONE" : set.uppercased()
    }
}

/// The last time, the target and the notes in full.
struct WordsScreen: View {
    @Environment(\.look) private var look
    let exercise: Pack.Exercise
    let target: String
    let close: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "NOTES")
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    Text(exercise.name).display(20).foregroundStyle(look.text)
                    ForEach([target, exercise.last, exercise.cue, exercise.note].filter { !$0.isEmpty }, id: \.self) {
                        Text($0).font(Type.sans(13)).foregroundStyle(look.text)
                    }
                    Button("Back", action: close).buttonStyle(PillStyle()).padding(.vertical, 6)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.top, 8)
            }
        }
    }
}

/// An exercise just skipped. It goes on by itself, or on a tap outside Undo.
struct SkippedScreen: View {
    @Environment(\.look) private var look
    let name: String
    let undo: () -> Void
    let close: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "SKIPPED")
            Text(name).display(23).foregroundStyle(look.text)
                .lineLimit(2).minimumScaleFactor(0.6)
                .padding(.horizontal, 16).padding(.top, 50)
            Text("The sets you did stay logged.").font(Type.sans(12)).foregroundStyle(look.muted)
                .padding(.horizontal, 16).padding(.top, 4)
            Spacer(minLength: 0)
            Button("Undo", action: undo).buttonStyle(PillStyle())
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.foot(look))
        }
        .contentShape(Rectangle())
        .onTapGesture(perform: close)
        .task {
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { close() }
        }
    }
}
