import FuelCore
import SwiftUI
import WatchKit

/// After lifting: how hard the workout was, set with the crown, and caffeine before it, a tap
/// (`docs/design/dec29-effort/README.md`, version A). Shown once after Save, and again from the row on Today.
struct FeltScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let workout: Entry.Key
    /// Opened again from Today, to add or fix an answer: the way out is "Back" in place of "Skip".
    var again = false
    /// The answers as they stand after Save. None after Skip or Back, which store nothing.
    let close: (Pack.Felt) -> Void

    /// What he changed here, and nothing else: only that is sent, so that an answer from the iPhone that arrives
    /// while this is open is not put back.
    @State private var mine = Pack.Felt()
    @State private var position = 0.0
    @State private var failed = false
    @FocusState private var crown: Bool

    var body: some View {
        let held = model.watch?.felt(workout) ?? Pack.Felt()
        let effort = mine.effort ?? held.effort
        let caffeine = mine.caffeine ?? held.caffeine
        // Only a mark: it is no answer until he taps. An answered workout needs none.
        let last = held.caffeine == nil ? model.watch?.caffeineLast : nil
        VStack(spacing: 0) {
            TopRow(label: "How hard?")
            box(effort, held: held.effort)
                .padding(.top, 6)
                .padding(.leading, Screen.side).padding(.trailing, 21)
            HStack(spacing: 0) {
                Text("Caffeine before?")
                Spacer(minLength: 0)
                if let last { Text("Last: \(last ? "yes" : "no")") }
            }
            .font(Type.sans(14)).foregroundStyle(look.muted).lineLimit(1)
            .frame(height: 18)
            .padding(.horizontal, 17).padding(.top, 7)
            caffeineSwitch(caffeine, last: last)
                .padding(.horizontal, Screen.side).padding(.top, 3)
            Spacer(minLength: 0)
            buttons(answered: effort != nil || caffeine != nil)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 13)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
        .background(look.ground)
        .contentShape(Rectangle())
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    /// The box the crown turns: dashed with "?" while empty, then lime in Light and with a lime edge in Black.
    private func box(_ effort: Int?, held: Int?) -> some View {
        let black = look == .black
        let shape = RoundedRectangle(cornerRadius: 14)
        let lime = effort != nil && !black
        return HStack(spacing: 10) {
            Text(effort.map(String.init) ?? "?").display(40)
                .foregroundStyle(lime ? Color.ink : look.text)
                .frame(minWidth: 26)
            VStack(alignment: .leading, spacing: 1) {
                if let effort {
                    Text("of 10").foregroundStyle(lime ? Color.inkOnColour : look.muted)
                    Text(Pack.Felt.word(effort)).font(Type.sans(16, .bold))
                        .foregroundStyle(lime ? Color.ink : look.text)
                } else {
                    Text("Turn the crown,")
                    Text("1 to 10")
                }
            }
            .font(Type.sans(14)).foregroundStyle(look.muted)
            Spacer(minLength: 0)
        }
        .lineLimit(1)
        .padding(.horizontal, 14)
        .frame(height: 72)
        .background(lime ? .lime : look.card, in: shape)
        .overlay {
            if effort == nil {
                shape.strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
            } else {
                shape.strokeBorder(black ? Color.lime : .ink, lineWidth: 2)
            }
        }
        .background {
            if effort != nil { shape.fill(look.shadow).offset(x: 2, y: 2) }
        }
        // The bar that says the crown is tied to this box.
        .overlay(alignment: .trailing) {
            RoundedRectangle(cornerRadius: 2)
                .fill(black ? Color.lime : .ink)
                .frame(width: 3, height: 22)
                .offset(x: 9)
        }
        .focusable()
        .focused($crown)
        .focusEffectDisabled()
        // The ends are far off: the number stops at 1 and 10, and turns back at the first click the other way.
        .digitalCrownRotation(
            $position, from: -1000, through: 1000, by: 1, sensitivity: .low, isContinuous: false,
            isHapticFeedbackEnabled: true
        )
        .onChange(of: Int(position.rounded())) { old, new in
            mine.effort = Pack.Felt.turned(mine.effort ?? held, by: new - old)
        }
        .onAppear { crown = true }
        .onTapGesture { crown = true }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("How hard")
        .accessibilityValue(effort.map { "\($0) of 10, \(Pack.Felt.word($0))" } ?? "Not set, 1 to 10")
        .accessibilityAdjustableAction { direction in
            mine.effort = Pack.Felt.turned(effort, by: direction == .increment ? 1 : -1)
        }
    }

    /// No and Yes, neither chosen at first. The half he answered last time is dashed. Each half takes a tap over
    /// the switch's whole height.
    private func caffeineSwitch(_ chosen: Bool?, last: Bool?) -> some View {
        // Inside the switch's border and its 2 of padding.
        let edge: CGFloat = look == .black ? 3 : 4
        return HStack(spacing: 2) {
            ForEach([false, true], id: \.self) { answer in
                let on = chosen == answer
                Button {
                    mine.caffeine = answer
                } label: {
                    Text(answer ? "Yes" : "No").font(Type.sans(15, .bold))
                        .foregroundStyle(on ? look.chosenText : look.text)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44 - 2 * edge)
                        .background(on ? look.chosen : .clear, in: Capsule())
                        .overlay {
                            if !on && last == answer {
                                Capsule().strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
                            }
                        }
                        .padding(.vertical, edge)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Caffeine: \(answer ? "yes" : "no")")
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(.horizontal, edge)
        .background(look.card, in: Capsule())
        .overlay(Capsule().strokeBorder(look.line, lineWidth: look == .black ? 1 : 2).allowsHitTesting(false))
    }

    private func buttons(answered: Bool) -> some View {
        HStack(spacing: 6) {
            Button(again ? "Back" : "Skip") { close(Pack.Felt()) }.buttonStyle(PillStyle())
            // Locked until there is one answer.
            if answered {
                Button("Save", action: save)
                    .buttonStyle(PillStyle(fill: .lime))
                    .handGestureShortcut(.primaryAction)
            } else {
                Button("Save") {}
                    .buttonStyle(LockedPillStyle())
                    .disabled(true)
            }
        }
    }

    private func save() {
        guard let saved = model.answer(workout, mine) else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        close(saved)
    }
}

/// A pill that cannot be tapped yet: dashed, as anything still to do.
private struct LockedPillStyle: ButtonStyle {
    @Environment(\.look) private var look

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(Type.sans(15, .bold))
            .foregroundStyle(look.muted)
            .frame(maxWidth: .infinity)
            .frame(height: 44)
            .background(look == .black ? Color.black : Color(hex: 0xF1ECFF), in: Capsule())
            .overlay(Capsule().strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3])))
    }
}
