import FuelCore
import SwiftUI

/// The Black and Light switch, how the end of a rest feels, what the live ATP is made of, what still waits for the iPhone,
/// and the look of Load.
struct SettingsScreen: View {
    @Environment(\.look) private var look
    @AppStorage(Look.key) private var picked = Look.black
    let model: WatchModel

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "Settings")
            // It scrolls when entries wait, or on a smaller watch.
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    title("Look").padding(.top, 3)
                    PickSwitch(choices: Look.allCases, chosen: look) { picked = $0 } label: { choice in
                        Text(choice.name).font(Type.sans(14, .bold))
                    }
                    .padding(.top, 6)
                    title("Workout vibration").padding(.top, 9)
                    PickSwitch(choices: Vibration.allCases, chosen: model.vibration) { model.choose($0) } label: {
                        PatternMarks(vibration: $0)
                    }
                    .padding(.top, 6)
                    Text(model.vibration.name).font(Type.sans(14)).foregroundStyle(look.muted)
                        .padding(.top, 4)
                        .accessibilityHidden(true)
                    // One from before midnight is not today's.
                    if let ready = model.ready, ready.day == Day.name(.now) { parts(ready) }
                    if let watch = model.watch {
                        if !watch.waiting.isEmpty { waiting(watch.waiting.count) }
                        if watch.needsUpdate {
                            Text("Update mTOR on your watch").font(Type.sans(16)).foregroundStyle(look.text)
                                .padding(.top, 8)
                        }
                    }
                    // Last, where the face part's own choice was (`docs/today-health.md`, "Load has three looks").
                    title("Load look").padding(.top, 9)
                    LookRows(chosen: model.loadChoice) { model.choose($0) }
                        .padding(.top, 6)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.dots + 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(12, clear: Screen.dots)
        }
    }

    private func title(_ words: String) -> some View {
        Text(words).display(23).foregroundStyle(look.text)
            .lineLimit(1).minimumScaleFactor(0.8)
            .frame(height: 28)
    }

    /// What raises the live ATP, what lowers it, and what is close to usual.
    @ViewBuilder
    private func parts(_ ready: LiveReady) -> some View {
        title("\(BodyScores.name) now \(Int(ready.value))").padding(.top, 9)
        ForEach(
            [("Activity", ready.activity), ("Vitals", ready.vitals), ("Sleep", ready.sleep)], id: \.0
        ) { name, part in
            HStack(spacing: 4) {
                Text(name).font(Type.sans(14, .bold)).foregroundStyle(look.text)
                Spacer(minLength: 0)
                Text(part.mark.map { "\($0.rawValue) \(part.text)" } ?? "No readings")
                    .font(Type.sans(14)).foregroundStyle(look.muted)
            }
            .lineLimit(1).minimumScaleFactor(0.8)
            .frame(height: 22)
            .accessibilityElement(children: .combine)
        }
        Text("−1 to +1, and 0 is your usual. mTOR’s own estimate.").font(Type.sans(16)).foregroundStyle(look.muted)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.top, 2)
    }

    @ViewBuilder
    private func waiting(_ count: Int) -> some View {
        RowLine().padding(.top, 9)
        Chip(words: "Not synced yet", fill: .sun).padding(.top, 7)
        Group {
            Text(count == 1 ? "1 entry waits for your iPhone." : "\(count) entries wait for your iPhone.")
                .font(Type.sans(16)).foregroundStyle(look.text)
                .padding(.top, 4)
            Text("They send when it is near.")
                .font(Type.sans(16)).foregroundStyle(look.muted)
                .padding(.top, 1)
        }
        .fixedSize(horizontal: false, vertical: true)
    }
}

/// A pill cut into equal parts, one for each choice.
private struct PickSwitch<Choice: Hashable, Words: View>: View {
    @Environment(\.look) private var look
    let choices: [Choice]
    let chosen: Choice
    let pick: (Choice) -> Void
    @ViewBuilder let label: (Choice) -> Words

    var body: some View {
        HStack(spacing: 0) {
            ForEach(choices, id: \.self) { choice in
                let isChosen = choice == chosen
                Button {
                    pick(choice)
                } label: {
                    label(choice)
                        .foregroundStyle(isChosen ? look.chosenText : look.text)
                        .frame(maxWidth: .infinity)
                        .frame(height: 44)
                        .background(isChosen ? look.chosen : look.card)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isChosen ? .isSelected : [])
            }
        }
        .clipShape(Capsule())
        .overlay(Capsule().strokeBorder(look.line, lineWidth: look == .black ? 1 : 2))
    }
}

/// One choice of the Load look to a row, each look with a small drawing of it. The chosen row is lime with a tick
/// (`docs/cell-looks/4-setting.png`).
private struct LookRows: View {
    @Environment(\.look) private var look
    let chosen: LoadChoice
    let pick: (LoadChoice) -> Void

    var body: some View {
        VStack(spacing: 5) {
            ForEach(LoadChoice.allCases, id: \.self) { choice in row(choice, isChosen: choice == chosen) }
        }
    }

    private func row(_ choice: LoadChoice, isChosen: Bool) -> some View {
        let shape = RoundedRectangle(cornerRadius: 13)
        return Button {
            pick(choice)
        } label: {
            HStack(spacing: 8) {
                // "Change every day" is all three, so it has none.
                if let drawn = LoadLook(rawValue: choice.rawValue) {
                    // The chosen row's stands on white, as in Light: on lime the pink and a white number cannot be read.
                    let ground: DrawingGround = isChosen || look == .light ? .light : .black
                    LoadPart(drawing: .sample, look: drawn, ground: ground, ringed: ground == .light)
                        .frame(width: 28, height: 28)
                        .background(isChosen ? Color.white : .clear, in: RoundedRectangle(cornerRadius: 8).inset(by: -3))
                        .accessibilityHidden(true)
                }
                Text(choice.name).font(Type.sans(14, .bold)).lineLimit(1).minimumScaleFactor(0.8)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if isChosen {
                    Image(systemName: "checkmark").font(.system(size: 12, weight: .bold)).accessibilityHidden(true)
                }
            }
            .foregroundStyle(isChosen ? Color.ink : look.text)
            .padding(.horizontal, 9)
            .frame(height: 44)
            .background(isChosen ? Color.lime : look.card, in: shape)
            .overlay(shape.strokeBorder(look.line, lineWidth: look == .black ? 1 : 2))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isChosen ? .isSelected : [])
    }
}

/// A pattern as he feels it: a bar for a long tap, a dot for a short one.
private struct PatternMarks: View {
    let vibration: Vibration

    var body: some View {
        HStack(spacing: 4) {
            ForEach(Array(vibration.beats.enumerated()), id: \.offset) { _, beat in
                Capsule().frame(width: beat.tap == .long ? 15 : 6, height: 6)
            }
        }
        .accessibilityElement()
        .accessibilityLabel(vibration.name)
    }
}

extension Look {
    /// The chosen part of a switch.
    fileprivate var chosen: Color { self == .black ? .white : .ink }
    fileprivate var chosenText: Color { self == .black ? .ink : .white }
}
