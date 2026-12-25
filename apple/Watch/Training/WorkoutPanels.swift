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

/// His own note for the exercise, whole. It is typed and changed on the iPhone.
struct NoteScreen: View {
    @Environment(\.look) private var look
    let name, note: String
    let close: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "Note", large: true)
            // A long note scrolls. The line about the iPhone and the button stay.
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    Text(name).display(20)
                    Text(note).font(Type.sans(16))
                }
                .foregroundStyle(look.text)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.top, 8)
                .padding(.bottom, 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(12)
            Text("Change it on the iPhone.").font(Type.sans(14)).foregroundStyle(look.muted)
                .padding(.horizontal, 16)
                .padding(.bottom, 6)
            Button("Back to set", action: close).buttonStyle(PillStyle())
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 13)
        }
    }
}
