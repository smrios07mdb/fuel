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
    enum Choice { case skipWarmup, end }

    @Environment(\.look) private var look
    let name: String
    let warmup: Bool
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
