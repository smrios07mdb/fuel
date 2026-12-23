import FuelCore
import SwiftUI

/// A meal just logged from the watch.
struct Logged: Equatable {
    /// The entry's id, for Undo.
    let id: String
    let name: String
    let total: Pack.Macros
}

/// What was logged, with Undo. It goes back to Food by itself, or on a tap outside Undo.
struct LoggedScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let logged: Logged
    let close: () -> Void

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "LOGGED")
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
                .padding(.top, 41)
                .accessibilityHidden(true)
            Text(logged.name).display(23).foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(height: 28)
                .padding(.top, 4)
            Text("\(Int(logged.total.kcal.rounded()).formatted()) kcal, \(Int(logged.total.p.rounded())) g protein")
                .font(Type.sans(12)).foregroundStyle(look.muted)
                .frame(height: 15)
            if let left = model.watch?.left(on: Day.name(.now)) {
                let remaining = Remaining(left.kcal)
                Text("\(remaining.amount.formatted()) kcal \(remaining.word) today")
                    .font(Type.sans(12, .bold)).foregroundStyle(look.text)
                    .frame(height: 15)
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
        .task(id: logged.id) {
            try? await Task.sleep(for: .seconds(4))
            if !Task.isCancelled { close() }
        }
    }

    private func undo() {
        // Left open when it could not be saved, so that Undo can be tapped again.
        if model.log(Entry.undo(logged.id)) { close() }
    }
}
