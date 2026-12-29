import FuelCore
import SwiftUI

/// The clicks turned on a set not logged yet, so that looking at the Workout screen changes nothing. They count
/// only for the same set starting from the same numbers.
final class Dialed {
    struct Start: Equatable {
        var step: WorkoutStep
        var weight, reps: Double?
    }

    var start: Start?
    var weight = 0
    var reps = 0
}

/// One set to do, or a done one to change: a box for the weight and one for the reps. The crown turns the
/// chosen one. Give it the step as its `id`, so that each set starts from its own numbers.
struct SetScreen: View {
    private enum Box { case weight, reps }

    @Environment(\.look) private var look
    let training: WorkoutStore
    let workout: Pack.Workout
    let step: WorkoutStep
    var changing = false
    var dialed: Dialed?
    /// "Workout", beside Done. Nil on a set being changed.
    var overview: (() -> Void)?
    /// A tap on the words: they can be longer than their place here.
    let words: () -> Void
    /// A tap on his note. A set being changed shows none.
    var openNote: () -> Void = {}
    /// The weight in kg and the reps. Nil is blank, or on a warm-up set not turned.
    let save: (Double?, Double?) -> Void
    var undo: (() -> Void)?

    @State private var weightClicks = 0.0
    @State private var repsClicks = 0.0
    /// Turned before he looked away.
    @State private var before = (weight: 0, reps: 0)
    @State private var chosen = Box.weight
    /// True when the words over the boxes leave them no room at their full height. With words under the boxes too,
    /// that is more than a line each. With none, more than a name of one line over two lines.
    @State private var tall = false
    /// True when the name takes two lines. With words under the boxes, the line under the name then takes one, to
    /// leave them their room.
    @State private var longName = false
    @FocusState private var crown: Box?

    var body: some View {
        if let exercise = workout.exercise(step.slot), let dials = training.dials(step), let session = training.session {
            let weightTurned = before.weight + Int(weightClicks.rounded())
            let repsTurned = before.reps + Int(repsClicks.rounded())
            let weight = dials.weight.value(turned: weightTurned)
            let reps = dials.reps.value(turned: repsTurned)
            let start = Dialed.Start(step: step, weight: dials.weight.start, reps: dials.reps.start)
            let partner = changing ? nil : training.partner(of: step)
            let swapped = !changing && exercise.swapped == true
            let mine = changing ? nil : exercise.yourNoteLine
            // None on a warm-up or a change. Swapped in or with his note, other words have this place.
            let under = step.warmup || changing || swapped || mine != nil
                ? [] : training.underBoxes(exercise, partner: partner)
            // Nothing under the boxes: the words over them have that room too.
            let bare = under.isEmpty && !swapped && mine == nil
            // With his note above them or words under them the boxes are the small ones, as with long words.
            let small = tall || mine != nil || !under.isEmpty
            VStack(alignment: .leading, spacing: 0) {
                TopRow(label: label(exercise), shorter: shortLabel)
                VStack(alignment: .leading, spacing: 0) {
                    VStack(alignment: .leading, spacing: 0) {
                        title(exercise.name, swapped: swapped)
                            .onGeometryChange(for: Bool.self) { $0.size.height > 36 } action: { longName = $0 }
                        if let mine { noteRow(mine) }
                        secondLine(
                            underTitle(exercise, partner: partner), swapped: swapped,
                            short: mine != nil || (longName && !under.isEmpty),
                            cutEnd: partner == nil)
                            .padding(.top, 1)
                    }
                    // No `frame(minHeight:)` on these two texts: it measures a second line as none.
                    .onGeometryChange(for: Bool.self) { $0.size.height > (bare ? 62 : 48) } action: { tall = $0 }
                    .padding(.top, small ? 2 : 8)
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                    .onTapGesture(perform: words)
                    // Lower and closer where room is short, so that the lines under the boxes stay.
                    SetBars(states: bars(exercise), height: small ? 8 : 10)
                        .padding(.horizontal, 17).padding(.top, small ? 2 : 6)
                    HStack(spacing: 7) {
                        box(.weight, session.unit, weight, dials.weight, before.weight, $weightClicks, small: small)
                        box(.reps, "reps", reps, dials.reps, before.reps, $repsClicks, small: small)
                    }
                    .padding(.horizontal, Screen.side).padding(.top, small ? 2 : 6)
                    // As many lines as there is room for. A tap shows the rest.
                    ViewThatFits(in: .vertical) {
                        if swapped {
                            swappedNote(partner == nil ? "" : WorkoutStore.lastShort(exercise))
                            swappedNote("")
                        } else if mine != nil {
                            // His note has the target's room: a tap on the name shows it. With a partner under the
                            // name, the last time has no other place.
                            if partner != nil { note(WorkoutStore.lastShort(exercise), lines: 1) }
                        } else {
                            VStack(alignment: .leading, spacing: 0) {
                                ForEach(under, id: \.self) { note($0, lines: under.count > 1 ? 1 : 2) }
                            }
                            if let target = under.last { note(target, lines: 1) }
                        }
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
                    let turned = weight.map { LoadText.kg(shown: $0, unit: session.unit) }
                    if step.warmup {
                        // Only what was turned: a number left alone goes on following the working weight.
                        return save(weightTurned == 0 ? nil : turned, repsTurned == 0 ? nil : reps)
                    }
                    let kg = weightTurned == 0
                        ? training.lines(exercise)[step.index].weight
                        : turned
                    save(kg, reps)
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 13)
            }
            .onAppear {
                crown = chosen
                if let dialed, dialed.start == start { before = (dialed.weight, dialed.reps) }
            }
            .onChange(of: chosen) { crown = chosen }
            .onChange(of: [weightTurned, repsTurned]) {
                dialed?.start = start
                dialed?.weight = weightTurned
                dialed?.reps = repsTurned
            }
        }
    }

    /// The name, in up to two lines. Swapped in, the chip takes a line of its own room, so a name that fits on one
    /// line a size smaller, as in `set-swapped-light.png`, stays on one.
    @ViewBuilder
    private func title(_ name: String, swapped: Bool) -> some View {
        let two = Text(name).display(20).foregroundStyle(look.text)
            .lineLimit(2).minimumScaleFactor(0.6)
            .fixedSize(horizontal: false, vertical: true)
        if swapped {
            ViewThatFits(in: .horizontal) {
                Text(name).display(20).foregroundStyle(look.text).fixedSize()
                Text(name).display(17).foregroundStyle(look.text).fixedSize()
                two
            }
        } else {
            two
        }
    }

    /// His note, on one line under the name. A tap shows it whole. The row is 26 high, and its tap reaches 44.
    private func noteRow(_ words: String) -> some View {
        Button(action: openNote) {
            HStack(spacing: 6) {
                Image(systemName: "pencil").font(.system(size: 14, weight: .bold)).accessibilityHidden(true)
                Text(words).font(Type.sans(16)).lineLimit(1)
                Spacer(minLength: 0)
            }
            .foregroundStyle(look.text)
            .frame(height: 26)
            .contentShape(Rectangle().inset(by: -9))
        }
        .buttonStyle(.plain)
        .zIndex(1)
        .accessibilityLabel("Your note: \(words)")
    }

    /// Under the name: the last time or what follows, and "SWAPPED" beside it, or under it when there is no room.
    /// `short` keeps it to one line, under his note or a two-line name. `cutEnd` is for the last time and the warm-up
    /// words: their first part stays whole.
    @ViewBuilder
    private func secondLine(_ words: String, swapped: Bool, short: Bool, cutEnd: Bool) -> some View {
        let text = Text(words).font(Type.sans(14)).foregroundStyle(look.muted)
        if swapped && words.isEmpty {
            SwappedChip()
        } else if swapped && short {
            HStack(spacing: 5) {
                text.lineLimit(1).truncationMode(.middle)
                SwappedChip()
            }
        } else if swapped {
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 5) {
                    text.fixedSize()
                    SwappedChip()
                }
                VStack(alignment: .leading, spacing: 1) {
                    text.lineLimit(1).truncationMode(.middle)
                    SwappedChip()
                }
            }
        } else {
            // Cut in the middle: "no rest" at the end stays.
            text.lineLimit(short ? 1 : 2).truncationMode(cutEnd ? .tail : .middle)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    /// In the place of the target. With a superset partner over the boxes, the last time goes above it.
    private func swappedNote(_ last: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            if !last.isEmpty { note(last, lines: 1) }
            Text("Swapped in for today only")
                .font(Type.sans(14, .medium)).foregroundStyle(look.muted)
                .lineLimit(1).minimumScaleFactor(0.8)
                .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func note(_ words: String, lines: Int) -> some View {
        Text(words)
            .font(Type.sans(14)).foregroundStyle(look.muted)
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
            HStack(spacing: 6) {
                if let overview {
                    Button("Workout", action: overview).buttonStyle(PillStyle()).frame(width: 82)
                }
                Button(action: save) {
                    HStack(spacing: 6) {
                        Image(systemName: "checkmark").accessibilityHidden(true)
                        Text(next ? "Done, next" : "Done").lineLimit(1).minimumScaleFactor(0.8)
                    }
                }
                .buttonStyle(PillStyle(fill: .lime))
                .handGestureShortcut(.primaryAction)
            }
        }
    }

    private func label(_ exercise: Pack.Exercise) -> String {
        if step.warmup {
            return changing ? "Change warm-up \(step.index + 1)" : "Warm-up \(step.index + 1)/\(exercise.warmups.count)"
        }
        if changing { return "Change set \(step.index + 1)" }
        if let superset = training.superset(step.slot) {
            return "Superset \(superset.letter) \(superset.number)/\(superset.of)"
        }
        return "Set \(step.index + 1) of \(training.lines(exercise).count)"
    }

    /// A superset without its letter, or a warm-up set by its number alone, also when it is changed, for beside the heart rate.
    private var shortLabel: String? {
        if step.warmup { return changing ? "Change W\(step.index + 1)" : "Warm-up \(step.index + 1)" }
        guard !changing, let superset = training.superset(step.slot) else { return nil }
        return "Superset \(superset.number)/\(superset.of)"
    }

    private func underTitle(_ exercise: Pack.Exercise, partner: Pack.Exercise?) -> String {
        if step.warmup {
            let first = training.dials(WorkoutStep(slot: step.slot, index: 0))?.weight.start
            return first.map { "Working sets start at \(LoadText.number($0))" } ?? "Then the working sets"
        }
        if let partner { return "Then \(partner.name), no rest" }
        return WorkoutStore.lastShort(exercise)
    }

    private func bars(_ exercise: Pack.Exercise) -> [SetBars.State] {
        if step.warmup {
            return exercise.warmups.enumerated().map { index, warmup in
                index == step.index ? .current : warmup.done ? .done : .open
            }
        }
        return training.lines(exercise).enumerated().map { index, line in
            index == step.index ? .current : line.done ? .done : .open
        }
    }

    /// `turned` is what the dial had before these clicks: the crown stops that much sooner or later.
    private func box(
        _ which: Box, _ name: String, _ value: Double?, _ dial: Dial, _ turned: Int, _ clicks: Binding<Double>,
        small: Bool
    ) -> some View {
        let lowest = Double(dial.lowest - turned)
        let on = chosen == which
        let shape = RoundedRectangle(cornerRadius: 14)
        let lime = on && look == .light
        return VStack(spacing: 0) {
            Text(name).font(Type.sans(14, .medium))
                .foregroundStyle(lime ? .inkOnColour : look.muted)
                .frame(height: 18)
            Text(value.map(LoadText.number) ?? "--").display(40)
                .foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.5)
                .frame(height: 42)
                .padding(.horizontal, 8)
        }
        .frame(maxWidth: .infinity)
        .frame(height: small ? 60 : 75)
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
            clicks, from: lowest, through: 500, by: 1, sensitivity: .low, isContinuous: false,
            isHapticFeedbackEnabled: true
        )
        .onTapGesture { chosen = which }
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(on ? [.isButton, .isSelected] : .isButton)
        .accessibilityAdjustableAction { direction in
            let by = direction == .increment ? 1.0 : -1
            clicks.wrappedValue = max(clicks.wrappedValue + by, lowest)
        }
    }
}

/// Sun with an ink border: the exercise is in the slot for today only.
private struct SwappedChip: View {
    var body: some View {
        Text("Swapped").font(Type.sans(14, .bold))
            .foregroundStyle(Color.ink)
            .padding(.horizontal, 5)
            .frame(height: 17)
            .background(Color.sun, in: Capsule())
            .overlay(Capsule().strokeBorder(Color.ink, lineWidth: 1))
            .fixedSize()
    }
}

/// One block of muscle fibre a set: striped when done, solid for the set on screen, dashed to do.
struct SetBars: View {
    enum State { case done, current, open }

    @Environment(\.look) private var look
    let states: [State]
    var height: CGFloat = 10

    var body: some View {
        // A whole workout's sets side by side make narrow blocks: closer together, with a finer edge.
        let narrow = states.count > 14
        HStack(spacing: states.count > 30 ? 1 : narrow ? 2 : 3) {
            ForEach(Array(states.enumerated()), id: \.offset) { _, state in
                let shape = RoundedRectangle(cornerRadius: narrow ? 2 : 4)
                switch state {
                case .done:
                    Canvas { context, size in
                        context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(.lime))
                        let stripes = WatchPieces.stripes(width: Double(size.width))
                        for x in stripes.at {
                            let stripe = CGRect(x: CGFloat(x), y: 0, width: CGFloat(stripes.thick), height: size.height)
                            context.fill(Path(stripe), with: .color(.ink))
                        }
                    }
                    .clipShape(shape)
                    .overlay(shape.strokeBorder(look == .black ? Color.lime : .ink, lineWidth: narrow ? 1 : 1.5))
                case .current: shape.fill(look.text)
                case .open:
                    shape.strokeBorder(look.toDo, style: StrokeStyle(lineWidth: narrow ? 1 : 1.5, dash: narrow ? [2, 1.5] : [3, 2]))
                }
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}

extension Look {
    /// The dashed outline of anything still to do.
    var toDo: Color { self == .black ? .dim : .ink }
}
