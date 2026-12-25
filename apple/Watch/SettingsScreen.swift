import FuelCore
import SwiftUI

/// The Black and Light switch, how the end of a rest feels, what the live ATP is made of, what still waits for the iPhone,
/// and the look of the round Load face part.
struct SettingsScreen: View {
    @Environment(\.look) private var look
    @AppStorage(Look.key) private var picked = Look.black
    let model: WatchModel

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "SETTINGS")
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
                    Text(model.vibration.name).font(Type.sans(12)).foregroundStyle(look.muted)
                        .padding(.top, 4)
                        .accessibilityHidden(true)
                    // One from before midnight is not today's.
                    if let ready = model.ready, ready.day == Day.name(.now) { parts(ready) }
                    if let watch = model.watch {
                        if !watch.waiting.isEmpty { waiting(watch.waiting.count) }
                        if watch.needsUpdate {
                            Text("Update mTOR on your watch").font(Type.sans(12)).foregroundStyle(look.text)
                                .padding(.top, 8)
                        }
                    }
                    // Last, as it is here until he chooses one (`docs/body.md`, "Watch").
                    title("Load look").padding(.top, 9)
                    PickList(choices: LoadChoice.allCases, chosen: model.loadChoice) { model.choose($0) }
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
        Text("−1 to +1, and 0 is your usual. mTOR’s own estimate.").font(Type.sans(12)).foregroundStyle(look.muted)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.top, 2)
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

/// The same as `PickSwitch`, one choice to a row, for names too long to stand side by side.
private struct PickList: View {
    @Environment(\.look) private var look
    let choices: [LoadChoice]
    let chosen: LoadChoice
    let pick: (LoadChoice) -> Void

    var body: some View {
        VStack(spacing: 0) {
            ForEach(choices, id: \.self) { choice in
                let isChosen = choice == chosen
                Button {
                    pick(choice)
                } label: {
                    Text(choice.name).font(Type.sans(14, .bold))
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
        .clipShape(RoundedRectangle(cornerRadius: 22))
        .overlay(RoundedRectangle(cornerRadius: 22).strokeBorder(look.line, lineWidth: look == .black ? 1 : 2))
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
