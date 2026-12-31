import FuelCore
import SwiftUI
import WatchKit

/// Log weight: it starts at the last weight, the crown moves it by 0.1, and Save logs it for today.
struct WeightScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    /// True while this is the page on screen: the crown and Double Tap are its own then.
    let shown: Bool

    /// Tenths of the unit, as the crown left it. Nil until it is turned: the number is then the last weight.
    @State private var turned: Double?
    @State private var failed = false
    @FocusState private var crown: Bool

    var body: some View {
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                screen(last: watch.lastWeight, unit: pack.unit)
            } else {
                NoPack(model: model)
            }
        }
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    private func screen(last: Pack.Weight?, unit: String) -> some View {
        // With no weight anywhere, the crown starts from a middling one.
        let start = last.map { BodyWeight.tenths(kg: $0.kg, unit: unit) } ?? (unit == "lb" ? 1500 : 700)
        let tenths = turned.map { Int($0.rounded()) } ?? start
        return VStack(spacing: 0) {
            TopRow(label: "Weight")
            dish(tenths: tenths, unit: unit, start: start)
                .padding(.top, 5)
            if let last {
                HStack(spacing: 6) {
                    Chip(words: "Last", fill: .pink)
                    Text(
                        "\(BodyWeight.text(tenths: BodyWeight.tenths(kg: last.kg, unit: unit))) \(unit) \(Day.since(last.day, today: Day.name(.now)))"
                    )
                    .font(Type.sans(14)).foregroundStyle(look.muted).lineLimit(1)
                }
                .frame(height: 18)
                .padding(.top, 7)
            }
            Spacer(minLength: 0)
            Button("Save") { save(tenths: tenths, unit: unit) }
                .buttonStyle(PillStyle(fill: .lime))
                .handGestureShortcut(.primaryAction, isEnabled: shown)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.pageFoot)
        }
    }

    /// The number in a petri dish, in body pink as on the iPhone: a pink ring on black, pale pink fill in Light.
    private func dish(tenths: Int, unit: String, start: Int) -> some View {
        let black = look == .black
        return ZStack {
            Circle().fill(black ? Color.black : .white)
            Circle().strokeBorder(black ? Color.pink : .ink, lineWidth: 3)
            Circle().inset(by: 7).fill(black ? look.card : .pinkTint)
            Circle().inset(by: 7).strokeBorder(look.line, lineWidth: black ? 1 : 2)
            // Two specks in the dish, as in the picture.
            Circle().fill(Color.pink).frame(width: 6, height: 6).offset(x: -34, y: -31)
            Circle().fill(Color.pink).frame(width: 8, height: 8).offset(x: 31, y: 29)
            VStack(spacing: 0) {
                Text(unit).font(Type.sans(14, .medium))
                    .foregroundStyle(black ? look.muted : .inkOnColour)
                    .frame(height: 18)
                Text(BodyWeight.text(tenths: tenths)).display(40)
                    .foregroundStyle(black ? look.text : .ink)
                    .lineLimit(1).minimumScaleFactor(0.5)
                    .frame(width: 100, height: 42)
            }
        }
        .frame(width: 124, height: 124)
        .background(Circle().fill(look.shadow).offset(x: 2, y: 2))
        // The bar that says the crown is tied to this dish.
        .overlay(alignment: .trailing) {
            RoundedRectangle(cornerRadius: 2)
                .fill(black ? Color.pink : .ink)
                .frame(width: 3, height: 22)
                .offset(x: 9)
        }
        .focusable(shown)
        .focused($crown)
        .focusEffectDisabled()
        .digitalCrownRotation(
            Binding(get: { turned ?? Double(start) }, set: { turned = $0 }),
            from: 200, through: 9990, by: 1, sensitivity: .low, isContinuous: false, isHapticFeedbackEnabled: true
        )
        .onAppear { crown = shown }
        .onChange(of: shown) {
            // Leaving the page drops a number that was turned and not saved.
            if !shown { turned = nil }
            crown = shown
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Weight")
        .accessibilityValue("\(BodyWeight.text(tenths: tenths)) \(unit)")
        // A swipe up or down with VoiceOver: one step of the crown, within the crown's ends.
        .accessibilityAdjustableAction { direction in
            turned = Double(min(max(tenths + (direction == .increment ? 1 : -1), 200), 9990))
        }
    }

    private func save(tenths: Int, unit: String) {
        guard model.log(Entry.weight(tenths: tenths, unit: unit)) else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        turned = nil
    }
}
