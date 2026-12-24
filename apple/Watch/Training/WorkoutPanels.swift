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
