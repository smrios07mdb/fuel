import FuelCore
import SwiftUI

/// What an exercise can be swapped for (`docs/watch-flows.md`, flow 5): the iPhone's choices in its order, each
/// with the last time. A tap swaps. The crown shows the rest.
struct SwapScreen: View {
    @Environment(\.look) private var look
    let training: WorkoutStore
    let slot: Int
    let pick: (_ exercise: String) -> Void
    let back: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "SWAP")
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(training.choices(slot), id: \.exercise) { choice in
                        row(choice)
                        DashedLine()
                    }
                    // Under the list: every screen has a button for what a swipe does.
                    Button("Back", action: back).buttonStyle(PillStyle()).padding(.top, 12)
                }
                .padding(.horizontal, 20)
                .padding(.top, 4)
                .padding(.bottom, 12)
            }
        }
    }

    private func row(_ choice: Pack.Choice) -> some View {
        Button {
            pick(choice.exercise)
        } label: {
            VStack(alignment: .leading, spacing: 0) {
                Text(choice.name).font(Type.sans(16, .medium)).foregroundStyle(look.text)
                    .lineLimit(2).multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Text(training.lastWords(choice)).font(Type.sans(14)).foregroundStyle(look.muted)
                    .lineLimit(2).multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityHint("Swaps it in for today")
    }
}
