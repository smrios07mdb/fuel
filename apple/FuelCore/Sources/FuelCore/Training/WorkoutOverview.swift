import Foundation

/// What the Workout screen says and does (`docs/watch-flows.md`, flow 1).

/// A weight and reps line, in parts: each is drawn in its own type. A blank number among known ones is "--",
/// as on the set screen.
public struct SetWords: Equatable, Sendable {
    public struct Part: Equatable, Sendable {
        public enum Kind: Sendable { case weight, unit, reps }

        public var kind: Kind
        public var text: String
    }

    public let parts: [Part]
    public var text: String { parts.map(\.text).joined(separator: " ") }

    /// Nil when nothing is known of any set.
    public init?(_ sets: [(kg: Double?, reps: String?)], unit: String) {
        let weights = sets.map { $0.kg.map { LoadText.number(LoadText.shown(kg: $0, unit: unit)) } }
        let reps = sets.map(\.reps)
        let oneWeight = Set(weights).count == 1
        let oneReps = Set(reps).count == 1
        let noWeight = weights.allSatisfy { $0 == nil }
        let noReps = reps.allSatisfy { $0 == nil }
        func list(_ values: [String?]) -> String { values.map { $0 ?? "--" }.joined(separator: ", ") }
        func weight(_ text: String) -> Part { Part(kind: .weight, text: text) }
        func amount(_ text: String) -> Part { Part(kind: .reps, text: text) }
        let named = Part(kind: .unit, text: unit)

        if noWeight && noReps { return nil }
        if noWeight {
            parts = [amount(oneReps ? list([reps[0]]) : list(reps)), Part(kind: .unit, text: "reps")]
        } else if noReps {
            parts = [weight(oneWeight ? list([weights[0]]) : list(weights)), named]
        } else if oneWeight {
            parts = [weight(list([weights[0]])), named, amount("× " + (oneReps ? list([reps[0]]) : list(reps)))]
        } else if oneReps {
            parts = [weight(list(weights)), named, amount("× " + list([reps[0]]))]
        } else {
            parts = sets.indices.flatMap { index in
                [
                    weight(weights[index] ?? "--"),
                    amount("× \(reps[index] ?? "--")" + (index < sets.count - 1 ? "," : "")),
                ]
            } + [named]
        }
    }
}

/// One set in an opened exercise.
public struct OverviewSet: Equatable, Sendable {
    /// From 1. Nil for a warm-up set.
    public var number: Int?
    public var words: SetWords?
    public var done: Bool
    /// The set he is on.
    public var now: Bool
    /// The set a tap opens the change screen for: one that is done.
    public var change: WorkoutStep?
}

/// The buttons under the sets of an opened exercise.
public enum OverviewButton: Sendable {
    case goTo, skipWarmup, swap, skip, undoSkip
}

/// The exercise opened on the Workout screen, one at most. It is only what he looks at, and holds nothing that
/// could move him.
public struct OpenExercise: Equatable, Sendable {
    public private(set) var slot: Int?

    public init() {}

    /// A tap on a row opens it and closes any other. A tap on the open one closes it.
    public mutating func tap(_ slot: Int) { self.slot = self.slot == slot ? nil : slot }
}

extension WorkoutStore {
    private var unit: String { session?.unit ?? "lb" }

    /// The weight line of an exercise's row: what was logged, and the aim of the sets still to do.
    public func words(_ exercise: Pack.Exercise) -> SetWords? {
        SetWords(lines(exercise).map { ($0.weight, $0.reps.map(LoadText.number)) }, unit: unit)
    }

    /// The warm-up sets, then the working sets.
    public func sets(_ exercise: Pack.Exercise) -> [OverviewSet] {
        let place = session?.place
        let warmups = exercise.warmups.enumerated().map { index, warmup in
            // One passed over was not done, and shows no tick.
            let step = WorkoutStep(slot: exercise.slot, index: index, warmup: true)
            return OverviewSet(
                number: nil, words: SetWords([(warmup.weight, warmup.reps.isEmpty ? nil : warmup.reps)], unit: unit),
                done: warmup.done, now: !warmup.done && place == step, change: warmup.done ? step : nil)
        }
        return warmups
            + lines(exercise).enumerated().map { index, line in
                OverviewSet(
                    number: index + 1, words: SetWords([(line.weight, line.reps.map(LoadText.number))], unit: unit),
                    done: line.done, now: !line.done && place == WorkoutStep(slot: exercise.slot, index: index),
                    change: line.done ? WorkoutStep(slot: exercise.slot, index: index) : nil)
            }
    }

    /// From the top of the card down.
    public func buttons(_ exercise: Pack.Exercise) -> [OverviewButton] {
        let skipped = skipped(exercise)
        if skipped && canUndoSkip(exercise.slot) { return [.undoSkip] }
        if lines(exercise).allSatisfy(\.done) { return [] }
        // Skipped on the phone: only the phone can undo that, but he can still train it from here. There is
        // nothing left to skip.
        let skip: [OverviewButton] = skipped ? [] : [.skip]
        // "Swap" stands beside "Skip".
        let under: [OverviewButton] = (canSwap(exercise) ? [.swap] : []) + skip
        guard let place = session?.place, place.slot == exercise.slot else { return [.goTo] + under }
        return (place.warmup ? [.skipWarmup] : []) + under
    }

    public func press(_ button: OverviewButton, slot: Int, now: Date = .now, timeZone: TimeZone = .current) throws {
        guard session?.saving == nil else { return }
        switch button {
        case .goTo:
            // Worked out first: it reads the session this changes.
            let wentToSkipped = workout?.exercise(slot).flatMap { skipped($0) ? slot : nil }
            session?.wentToSkipped = wentToSkipped
            go(toSlot: slot)
            // It shows the set screen, so a rest still running is over.
            setRest(nil)
        case .skipWarmup: skipWarmup(slot)
        // It opens the list of choices: nothing changes before one is tapped (`swap`).
        case .swap: break
        case .skip: try skip(slot, now: now, timeZone: timeZone)
        case .undoSkip: try undoSkip(slot, now: now, timeZone: timeZone)
        }
    }
}
