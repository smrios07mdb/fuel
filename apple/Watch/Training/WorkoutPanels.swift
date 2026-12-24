import FuelCore
import SwiftUI

/// A name the top row had to cut, whole, right under it: the first line of what scrolls, where a screen does.
struct WholeHeading: View {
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
    enum Choice { case skipWarmup, change, end }

    @Environment(\.look) private var look
    let name: String
    let warmup: Bool
    let canChange: Bool
    let choose: (Choice) -> Void
    @State private var asked = false
    @State private var cut = false

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: name.uppercased(), cut: $cut).environment(\.heart, nil)
            // Nothing scrolls here, so two lines at most.
            if cut {
                WholeHeading(words: name).lineLimit(2)
                    .padding(.horizontal, Screen.side).padding(.top, 4)
            }
            HStack(spacing: 6) {
                if canChange { tile("Change a set", "Or undo it", .change) }
                if warmup { tile("Skip warm-up", "To the first set", .skipWarmup) }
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
            .frame(height: 61)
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
