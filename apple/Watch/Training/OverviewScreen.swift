import FuelCore
import SwiftUI

/// The Workout screen (`docs/watch-flows.md`, flow 1): every exercise with its weights. A tap opens one in place.
/// Opening only changes what is shown. Only the buttons under the sets can move him.
struct OverviewScreen: View {
    private static let side: CGFloat = 9

    @Environment(\.look) private var look
    let training: WorkoutStore
    let workout: Pack.Workout
    @Binding var open: OpenExercise
    let press: (OverviewButton, _ slot: Int) -> Void
    /// A tap on "Now".
    let close: () -> Void
    /// A tap on a done set.
    let change: (WorkoutStep) -> Void
    /// "End workout", under the last exercise.
    let end: () -> Void
    /// True when the top row has no room for the workout's whole name.
    @State private var cut = false

    private var current: Int? { training.session?.place?.slot }

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: workout.name, cut: $cut)
            ScrollViewReader { reader in
                ScrollView {
                    VStack(spacing: 3) {
                        if cut { WholeHeading(words: workout.name) }
                        ForEach(workout.exercises, id: \.slot) { exercise in
                            Group {
                                if open.slot == exercise.slot { card(exercise) } else { row(exercise) }
                            }
                            .id(exercise.slot)
                        }
                        Button("End workout", action: end)
                            .buttonStyle(PillStyle())
                            .padding(.horizontal, Screen.side - Self.side)
                            .padding(.top, 9)
                    }
                    .padding(.horizontal, Self.side)
                    .padding(.top, 3)
                    .padding(.bottom, 12)
                }
                .onAppear { show(reader) }
                // The name's line moves the rows down once it shows.
                .onChange(of: cut) { show(reader) }
                .onChange(of: open.slot) { if let slot = open.slot { reader.scrollTo(slot, anchor: .top) } }
            }
        }
    }

    /// The open exercise from its top, else the current one in the middle.
    private func show(_ reader: ScrollViewProxy) {
        if let slot = open.slot {
            reader.scrollTo(slot, anchor: .top)
        } else if let current {
            reader.scrollTo(current, anchor: .center)
        }
    }

    // MARK: A closed row

    private func row(_ exercise: Pack.Exercise) -> some View {
        let here = exercise.slot == current
        let words = training.words(exercise)
        let shape = RoundedRectangle(cornerRadius: 14)
        return Button {
            open.tap(exercise.slot)
        } label: {
            HStack(alignment: .top, spacing: 6) {
                mark(exercise)
                VStack(alignment: .leading, spacing: 0) {
                    name(exercise, .medium)
                    if let words {
                        line(words, number: 18, reps: .medium)
                            .lineSpacing(0)
                            // As many lines as the sets need.
                            .fixedSize(horizontal: false, vertical: true)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(5)
            .background {
                if here {
                    shape.fill(look.card)
                    shape.strokeBorder(look.line, lineWidth: 1)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(joined([exercise.name, state(exercise), words?.text ?? ""]))
        .accessibilityHint("Shows its sets")
        .accessibilityAddTraits(here ? .isSelected : [])
    }

    private func name(_ exercise: Pack.Exercise, _ weight: Type.Sans) -> some View {
        Text(exercise.name).font(Type.sans(16, weight))
            .foregroundStyle(training.skipped(exercise) ? look.muted : look.text)
            .lineLimit(2).multilineTextAlignment(.leading)
            .fixedSize(horizontal: false, vertical: true)
    }

    /// The circle, with the sets done under it.
    private func mark(_ exercise: Pack.Exercise) -> some View {
        let lines = training.lines(exercise)
        let done = lines.count(where: \.done)
        let skipped = training.skipped(exercise)
        // "Skipped" is wider than a count: the circle stays in line with the others.
        return VStack(alignment: skipped ? .leading : .center, spacing: 1) {
            circle(done: done == lines.count, here: exercise.slot == current)
                .frame(width: 28)
                .padding(.top, 2)
            Text(skipped ? "Skipped" : "\(done)/\(lines.count)").font(Type.sans(14))
                .foregroundStyle(look.muted)
                .fixedSize()
        }
    }

    private func state(_ exercise: Pack.Exercise) -> String {
        if training.skipped(exercise) { return "skipped" }
        let lines = training.lines(exercise)
        return "\(lines.count(where: \.done)) of \(lines.count) sets done"
    }

    @ViewBuilder
    private func circle(done: Bool, here: Bool) -> some View {
        ZStack {
            if done {
                Circle().fill(Color.lime)
                if look == .light { Circle().strokeBorder(Color.ink, lineWidth: 1) }
                Image(systemName: "checkmark").font(.system(size: 10, weight: .bold)).foregroundStyle(Color.ink)
            } else if here {
                Circle().strokeBorder(look.text, lineWidth: 1)
                Circle().fill(look.text).frame(width: 8, height: 8)
            } else {
                Circle().strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1, dash: [3, 2]))
            }
        }
        .frame(width: 20, height: 20)
        .accessibilityHidden(true)
    }

    /// The weight in the number's type, the unit small and muted, the reps in text. A set stays on one line:
    /// only a comma may end a line. `gap` is the size of the space between the parts.
    private func line(_ words: SetWords, number: CGFloat, reps: Type.Sans, gap: CGFloat = 14) -> Text {
        var line = Text("")
        var before: String?
        for part in words.parts {
            if let before {
                line = line + Text(before.hasSuffix(",") ? " " : "\u{00A0}").font(Type.sans(gap))
            }
            let text = part.text.replacingOccurrences(of: "× ", with: "×\u{00A0}")
            switch part.kind {
            case .weight: line = line + Text(text).display(number).foregroundStyle(look.text)
            case .unit: line = line + Text(text).font(Type.sans(14, .medium)).foregroundStyle(look.muted)
            case .reps: line = line + Text(text).font(Type.sans(16, reps)).foregroundStyle(look.text)
            }
            before = part.text
        }
        return line
    }

    // MARK: The opened one

    private func card(_ exercise: Pack.Exercise) -> some View {
        let shape = RoundedRectangle(cornerRadius: 14)
        let buttons = training.buttons(exercise)
        return VStack(spacing: 0) {
            Button {
                open.tap(exercise.slot)
            } label: {
                HStack(alignment: .top, spacing: 6) {
                    mark(exercise)
                    name(exercise, .bold).frame(maxWidth: .infinity, alignment: .leading)
                }
                .padding(.horizontal, 9)
                .padding(.vertical, 4)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(exercise.name), \(state(exercise))")
            .accessibilityHint("Closes")
            ForEach(Array(training.sets(exercise).enumerated()), id: \.offset) { _, set in
                RowLine().padding(.horizontal, 10)
                if set.now {
                    Button(action: close) { setRow(set) }.buttonStyle(.plain)
                        .accessibilityLabel(spoken(set))
                        .accessibilityHint("Goes back to the set")
                } else if let step = set.change {
                    Button { change(step) } label: { setRow(set) }.buttonStyle(.plain)
                        .accessibilityLabel(spoken(set))
                        .accessibilityHint("Changes it")
                } else {
                    setRow(set)
                        .accessibilityElement(children: .ignore)
                        .accessibilityLabel(spoken(set))
                }
            }
            under(buttons, exercise.slot)
        }
        .padding(.bottom, buttons.isEmpty ? 4 : 10)
        .background(look.card, in: shape)
        .overlay(shape.strokeBorder(look.line, lineWidth: 2))
        .background(shape.fill(look.shadow).offset(x: 2, y: 2))
    }

    /// 38 high with the line above it.
    private func setRow(_ set: OverviewSet) -> some View {
        HStack(spacing: 0) {
            Text(set.number.map(String.init) ?? "W").font(Type.sans(14, .medium))
                .foregroundStyle(look.muted)
                .frame(width: 22, alignment: .leading)
            (set.words.map { line($0, number: 22, reps: .bold, gap: 7) } ?? Text("--").display(22).foregroundStyle(look.text))
                .lineLimit(1).minimumScaleFactor(0.6)
            Spacer(minLength: 2)
            if set.now {
                Text("Now").font(Type.sans(14, .bold))
                    .foregroundStyle(look == .black ? Color.ink : .white)
                    .padding(.horizontal, 5)
                    .frame(height: 18)
                    .background(look.text, in: Capsule())
                    .fixedSize()
            } else if set.done {
                ZStack {
                    Circle().fill(Color.lime)
                    if look == .light { Circle().strokeBorder(Color.ink, lineWidth: 1) }
                    Image(systemName: "checkmark").font(.system(size: 9, weight: .bold)).foregroundStyle(Color.ink)
                }
                .frame(width: 18, height: 18)
                // A done warm-up cannot be changed: it keeps the arrow's place.
                Text("›").font(Type.sans(14)).foregroundStyle(look.muted)
                    .frame(width: 9, alignment: .trailing)
                    .opacity(set.change == nil ? 0 : 1)
            }
        }
        .padding(.horizontal, 10)
        .frame(height: 37)
        .contentShape(Rectangle())
    }

    private func spoken(_ set: OverviewSet) -> String {
        let name = set.number.map { "Set \($0)" } ?? "Warm-up"
        return joined([name, set.words?.text ?? "", set.now ? "now" : set.done ? "done" : ""])
    }

    /// What VoiceOver reads, one part after the other.
    private func joined(_ parts: [String]) -> String { parts.filter { !$0.isEmpty }.joined(separator: ", ") }

    @ViewBuilder
    private func under(_ buttons: [OverviewButton], _ slot: Int) -> some View {
        VStack(spacing: 6) {
            // "Swap" and "Skip" share a line. One alone takes the full width.
            let pair = buttons.filter { $0 == .swap || $0 == .skip }
            ForEach(buttons.filter { !pair.contains($0) }, id: \.self) { button in
                switch button {
                case .goTo:
                    Button("Go to this exercise") { press(button, slot) }
                        .buttonStyle(PillStyle(fill: .lime))
                        // 9 to the button under it.
                        .padding(.bottom, 3)
                case .skipWarmup: outline("Skip warm-up") { press(button, slot) }
                case .undoSkip: outline("Undo skip") { press(button, slot) }
                case .swap, .skip: EmptyView()
                }
            }
            if !pair.isEmpty {
                HStack(spacing: 6) {
                    ForEach(pair, id: \.self) { button in
                        outline(button == .swap ? "Swap" : "Skip") { press(button, slot) }
                    }
                }
            }
        }
        .padding(.horizontal, 10)
        .padding(.top, buttons.first == .goTo ? 5 : 9)
    }

    private func outline(_ title: String, action: @escaping () -> Void) -> some View {
        Button(title, action: action).buttonStyle(OutlineStyle())
    }
}

/// A button inside the opened card: 44 high, a thin border and no shadow.
private struct OutlineStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        Outline(configuration: configuration)
    }

    private struct Outline: View {
        @Environment(\.look) private var look
        let configuration: Configuration

        var body: some View {
            configuration.label
                .font(Type.sans(15, .bold))
                .foregroundStyle(look.text)
                .frame(maxWidth: .infinity)
                .frame(height: 44)
                .background(look.ground, in: Capsule())
                .overlay(Capsule().strokeBorder(look.line, lineWidth: 1.5))
                .contentShape(Capsule())
                .opacity(configuration.isPressed ? 0.7 : 1)
        }
    }
}
