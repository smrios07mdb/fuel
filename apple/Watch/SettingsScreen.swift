import FuelCore
import SwiftUI

/// The Black and Light switch, and what still waits for the iPhone.
struct SettingsScreen: View {
    @Environment(\.look) private var look
    @AppStorage(Look.key) private var picked = Look.black
    let model: WatchModel

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "SETTINGS")
            VStack(alignment: .leading, spacing: 0) {
                Text("Look").display(23).foregroundStyle(look.text).frame(height: 28)
                    .padding(.top, 3)
                lookSwitch.padding(.top, 6)
                if let watch = model.watch {
                    if !watch.waiting.isEmpty { waiting(watch.waiting.count) }
                    if watch.needsUpdate {
                        Text("Update mTOR on your watch").font(Type.sans(12)).foregroundStyle(look.text)
                            .padding(.top, 8)
                    }
                }
            }
            .padding(.horizontal, Screen.side)
            Spacer(minLength: 0)
        }
    }

    private var lookSwitch: some View {
        HStack(spacing: 0) {
            ForEach(Look.allCases, id: \.self) { choice in
                let chosen = choice == look
                Button {
                    picked = choice
                } label: {
                    Text(choice.name)
                        .font(Type.sans(14, .bold))
                        .foregroundStyle(chosen ? look.chosenText : look.text)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44)
                        .background(chosen ? look.chosen : look.card)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(chosen ? .isSelected : [])
            }
        }
        .clipShape(Capsule())
        .overlay(Capsule().strokeBorder(look.line, lineWidth: look == .black ? 1 : 2))
    }

    @ViewBuilder
    private func waiting(_ count: Int) -> some View {
        DashedLine().padding(.top, 9)
        Chip(words: "NOT SYNCED YET", fill: .sun).padding(.top, 7)
        Group {
            Text(count == 1 ? "1 entry waits for your iPhone." : "\(count) entries wait for your iPhone.")
                .font(Type.sans(12)).foregroundStyle(look.text)
                .padding(.top, 4)
            Text("They send when it is near.")
                .font(Type.sans(11)).foregroundStyle(look.muted)
                .padding(.top, 1)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.8)
    }
}

extension Look {
    /// The chosen half of the switch.
    fileprivate var chosen: Color { self == .black ? .white : .ink }
    fileprivate var chosenText: Color { self == .black ? .ink : .white }
}
