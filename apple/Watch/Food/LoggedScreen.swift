import FuelCore
import SwiftUI

/// A meal just logged from the watch.
struct Logged: Equatable {
    /// The entry's id, for Undo.
    let id: String
    let name: String
    let total: Pack.Macros
}

/// What was logged, with Undo. It goes back to Food by itself, or on a tap outside Undo. With VoiceOver on it stays:
/// reading it takes longer than the wait.
struct LoggedScreen: View {
    @Environment(\.look) private var look
    @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
    let model: WatchModel
    let logged: Logged
    let close: () -> Void
    @State private var failed = false

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "Logged")
            Image(systemName: "checkmark")
                .font(.system(size: 17, weight: .bold))
                .foregroundStyle(Color.ink)
                .frame(width: 34, height: 34)
                .background(Color.lime, in: Circle())
                .overlay {
                    if look == .light {
                        Circle().strokeBorder(Color.ink, lineWidth: 2)
                    }
                }
                .padding(.top, 8)
                .accessibilityHidden(true)
            Text(logged.name).display(20).foregroundStyle(look.text)
                .lineLimit(2).minimumScaleFactor(0.8).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, Screen.side)
                .padding(.top, 6)
                // VoiceOver's way out that keeps the meal.
                .accessibilityAddTraits(.isButton)
                .accessibilityHint("Closes")
                .accessibilityAction { close() }
            Text("\(Int(logged.total.kcal.rounded()).formatted()) kcal, \(Int(logged.total.p.rounded())) g protein")
                .font(Type.sans(14)).foregroundStyle(look.muted)
                .lineLimit(1).frame(height: 19)
            let day = Day.name(.now)
            if let left = model.watch?.left(on: day) {
                let remaining = Remaining(left.kcal)
                Text("\(remaining.amount.formatted()) kcal \(remaining.word) today")
                    .font(Type.sans(16, .bold)).foregroundStyle(look.text)
                    .lineLimit(1).frame(height: 21)
                if let target = model.watch?.targets(on: day) {
                    let beads = WatchPieces.beads(left: left.p, target: target.p)
                    if beads.count > 0 {
                        ProteinChain(count: beads.count, filled: beads.filled)
                            .padding(.horizontal, Screen.side)
                            .padding(.top, 7)
                    }
                }
            }
            Spacer(minLength: 0)
            Button("Undo", action: undo)
                .buttonStyle(PillStyle())
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.foot(look))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(look.ground)
        .contentShape(Rectangle())
        .onTapGesture(perform: close)
        .alert("Not saved. Try again.", isPresented: $failed) {}
        // It does not go back while it says the Undo was not saved. The time starts over once that is closed.
        .task(id: failed || voiceOver ? "" : logged.id) {
            if failed || voiceOver { return }
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { close() }
        }
    }

    private func undo() {
        // Left open when it could not be saved, so that Undo can be tapped again.
        guard model.log(Entry.undo(logged.id)) else { return failed = true }
        close()
    }
}
