import FuelCore
import SwiftUI

/// One set to do, or a done one to change: a box for the weight and one for the reps. The crown turns the
/// chosen one. Give it the step as its `id`, so that each set starts from its own numbers.
struct SetScreen: View {
    private enum Box { case weight, reps }

    @Environment(\.look) private var look
    let training: WorkoutStore
    let workout: Pack.Workout
    let step: WorkoutStep
    var changing = false
    /// A tap on the words: they can be longer than their place here.
    let words: () -> Void
    /// The weight in kg and the reps. Nil is blank.
    let save: (Double?, Double?) -> Void
    var undo: (() -> Void)?

    @State private var weightClicks = 0.0
    @State private var repsClicks = 0.0
    @State private var chosen = Box.weight
    /// True when the words over the boxes take more than a line each: the boxes then give them room.
    @State private var tall = false
    @FocusState private var crown: Box?

    var body: some View {
        if let exercise = workout.exercise(step.slot), let dials = training.dials(step), let session = training.session {
            let weight = dials.weight.value(turned: Int(weightClicks.rounded()))
            let reps = dials.reps.value(turned: Int(repsClicks.rounded()))
            let partner = changing ? nil : training.partner(of: step)
            VStack(alignment: .leading, spacing: 0) {
                TopRow(label: label(exercise))
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(exercise.name).display(20).foregroundStyle(look.text)
                            .lineLimit(2).minimumScaleFactor(0.6)
                            .fixedSize(horizontal: false, vertical: true)
                        Text(underTitle(exercise, partner: partner))
                            .font(Type.sans(12)).foregroundStyle(look.muted)
                            // Cut in the middle: "no rest" at the end stays.
                            .lineLimit(2).truncationMode(.middle)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.top, 1)
                    }
                    // No `frame(minHeight:)` on these two texts: it measures a second line as none.
                    .onGeometryChange(for: Bool.self) { $0.size.height > 48 } action: { tall = $0 }
                    .padding(.top, tall ? 2 : 8)
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                    .onTapGesture(perform: words)
                    SetBars(states: bars(exercise))
                        .padding(.horizontal, 24).padding(.top, tall ? 4 : 6)
                    HStack(spacing: 7) {
                        box(.weight, session.unit.uppercased(), weight, dials.weight, $weightClicks)
                        box(.reps, "REPS", reps, dials.reps, $repsClicks)
                    }
                    .padding(.horizontal, Screen.side).padding(.top, tall ? 4 : 6)
                    // As many lines as there is room for. A tap shows the rest.
                    ViewThatFits(in: .vertical) {
                        note(underBoxes(exercise, partner: partner), lines: 2).minimumScaleFactor(0.85)
                        note(underBoxes(exercise, partner: partner), lines: 1)
                        Color.clear
                    }
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                    .onTapGesture(perform: words)
                }
                // Whatever the words take, the button under them stays on the screen.
                .frame(minHeight: 0, maxHeight: .infinity, alignment: .top)
                buttons(next: partner != nil) {
                    // A weight that was not turned is saved as it came, not rounded through the unit on screen.
                    let kept = weightClicks.rounded() == 0 && !step.warmup
                    let kg = kept
                        ? training.lines(exercise)[step.index].weight
                        : weight.map { LoadText.kg(shown: $0, unit: session.unit) }
                    save(kg, reps)
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 13)
            }
            .onAppear { crown = chosen }
            .onChange(of: chosen) { crown = chosen }
        }
    }

    private func note(_ words: String, lines: Int) -> some View {
        Text(words)
            .font(Type.sans(11)).foregroundStyle(look.muted)
            .lineLimit(lines)
            .fixedSize(horizontal: false, vertical: true)
    }

    @ViewBuilder
    private func buttons(next: Bool, save: @escaping () -> Void) -> some View {
        if let undo {
            HStack(spacing: 6) {
                Button("Undo set", action: undo).buttonStyle(PillStyle())
                Button("Save", action: save).buttonStyle(PillStyle(fill: .lime)).handGestureShortcut(.primaryAction)
            }
        } else {
            Button(action: save) {
                HStack(spacing: 6) {
                    Image(systemName: "checkmark").accessibilityHidden(true)
                    Text(next ? "Done, next" : "Done")
                }
            }
            .buttonStyle(PillStyle(fill: .lime))
            .handGestureShortcut(.primaryAction)
        }
    }

    private func label(_ exercise: Pack.Exercise) -> String {
        if step.warmup { return "WARM-UP \(step.index + 1)/\(exercise.warmups.count)" }
        if !changing, let superset = training.superset(step.slot) {
            return "SUPERSET \(superset.letter) \(superset.number)/\(superset.of)"
        }
        return "SET \(step.index + 1) OF \(training.lines(exercise).count)"
    }

    private func underTitle(_ exercise: Pack.Exercise, partner: Pack.Exercise?) -> String {
        if step.warmup {
            let first = training.dials(WorkoutStep(slot: step.slot, index: 0))?.weight.start
            return first.map { "Working sets start at \(LoadText.number($0))" } ?? "Then the working sets"
        }
        if let partner { return "Then \(partner.name), no rest" }
        return WorkoutStore.lastShort(exercise)
    }

    private func underBoxes(_ exercise: Pack.Exercise, partner: Pack.Exercise?) -> String {
        if step.warmup || changing { return "" }
        let target = training.target(exercise)
        let last = WorkoutStore.lastShort(exercise)
        return partner == nil || last.isEmpty ? target : last + "\n" + target
    }

    private func bars(_ exercise: Pack.Exercise) -> [SetBars.State] {
        if step.warmup {
            return exercise.warmups.indices.map { $0 < step.index ? .done : $0 == step.index ? .current : .open }
        }
        return training.lines(exercise).enumerated().map { index, line in
            index == step.index ? .current : line.done ? .done : .open
        }
    }

    private func box(
        _ which: Box, _ name: String, _ value: Double?, _ dial: Dial, _ clicks: Binding<Double>
    ) -> some View {
        let on = chosen == which
        let shape = RoundedRectangle(cornerRadius: 14)
        let lime = on && look == .light
        return VStack(spacing: 0) {
            Text(name).label()
                .foregroundStyle(lime ? .inkOnColour : look.muted)
                .frame(height: 13)
            Text(value.map(LoadText.number) ?? "--").display(40)
                .foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.5)
                .frame(height: 42)
                .padding(.horizontal, 8)
        }
        .frame(maxWidth: .infinity)
        .frame(height: tall ? 62 : 75)
        .background(lime ? .lime : look.card, in: shape)
        .overlay(shape.strokeBorder(on && look == .black ? Color.lime : look.line, lineWidth: on ? 2 : 1))
        .overlay(alignment: .trailing) {
            if on {
                RoundedRectangle(cornerRadius: 2).fill(look == .black ? Color.lime : .ink).frame(width: 4, height: 22)
            }
        }
        .contentShape(shape)
        .focusable()
        .focused($crown, equals: which)
        .focusEffectDisabled()
        .digitalCrownRotation(
            clicks, from: Double(dial.lowest), through: 500, by: 1, sensitivity: .low, isContinuous: false,
            isHapticFeedbackEnabled: true
        )
        .onTapGesture { chosen = which }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
        .accessibilityAdjustableAction { direction in
            let by = direction == .increment ? 1.0 : -1
            clicks.wrappedValue = max(clicks.wrappedValue + by, Double(dial.lowest))
        }
    }
}

/// One bar a set: done, current and to do.
struct SetBars: View {
    enum State { case done, current, open }

    @Environment(\.look) private var look
    let states: [State]

    var body: some View {
        HStack(spacing: 4) {
            ForEach(Array(states.enumerated()), id: \.offset) { _, state in
                switch state {
                case .done:
                    Capsule().fill(Color.lime)
                        .overlay { if look == .light { Capsule().strokeBorder(Color.ink, lineWidth: 1) } }
                case .current: Capsule().fill(look.text)
                case .open:
                    Capsule().strokeBorder(look.toDo, style: StrokeStyle(lineWidth: 1, dash: [3, 2]))
                }
            }
        }
        .frame(height: 5)
        .accessibilityHidden(true)
    }
}

extension Look {
    /// The dashed outline of anything still to do.
    var toDo: Color { self == .black ? .dim : .ink }
}
