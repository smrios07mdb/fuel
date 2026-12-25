import Foundation

/// The rest after a set. It is worked out from the clock time it ends, so it is right after a restart.
public struct Rest: Codable, Equatable, Sendable {
    public internal(set) var start, end: Date
    /// The set whose tick started it.
    var after: WorkoutStep

    /// Whole seconds left, rounded up, so that it reads zero only when it is over. A screen drawn a hair before a
    /// full second does not read one too many.
    public func left(_ now: Date) -> Int { max(0, Int((end.timeIntervalSince(now) - 0.05).rounded(.up))) }
    public var total: Int { Int(end.timeIntervalSince(start).rounded()) }
    /// The part left, from 1 to 0.
    public func part(_ now: Date) -> Double {
        total > 0 ? min(max(end.timeIntervalSince(now) / end.timeIntervalSince(start), 0), 1) : 0
    }

    public static func clock(_ seconds: Int) -> String {
        "\(seconds / 60):" + String(format: "%02d", seconds % 60)
    }

    /// The time and the sleep `wait` and `VibrationPlayer` go by. Tests pass their own, so a slow machine makes no difference.
    public struct Timing: Sendable {
        var now: @MainActor @Sendable () -> Date
        var sleep: @MainActor @Sendable (TimeInterval) async -> Void

        /// No tolerance: the system may otherwise stretch the short pauses inside a vibration.
        public static let system = Timing(
            now: { .now }, sleep: { try? await Task.sleep(for: .seconds($0), tolerance: .zero) })
    }

    /// Calls `tap` when the rest is over. `notify` runs beside the wait, as it may still be waiting for the answer to
    /// the notification question long after that. Cancelling stops both, also a `tap` of several taps still playing.
    @MainActor
    public static func wait(
        until end: Date, timing: Timing = .system, notify: @escaping @MainActor @Sendable () async -> Void,
        tap: @MainActor () async -> Void
    ) async {
        async let notified: Void = notify()
        await timing.sleep(max(end.timeIntervalSince(timing.now()), 0))
        // Late when the app was asleep: the notification has tapped by then.
        if !Task.isCancelled, timing.now().timeIntervalSince(end) < 3 { await tap() }
        await notified
    }
}

extension WorkoutStore {
    /// The seconds to rest after a step just ticked, with the next one known. A superset partner follows with none.
    func restSeconds(after step: WorkoutStep, next: WorkoutStep) -> Double {
        guard let workout, let exercise = workout.exercise(step.slot) else { return 0 }
        if step.warmup {
            let more = next.warmup && next.slot == step.slot
            return (more ? workout.warmupRest.between : workout.warmupRest.last) ?? 0
        }
        return partner(of: step)?.slot == next.slot ? 0 : exercise.rest
    }

    /// Adds to the rest, or takes from it. Taken to nothing, it is over at once.
    public func addRest(_ seconds: Double, now: Date = .now) {
        guard var rest = session?.rest, rest.end > now else { return }
        rest.end = max(rest.end.addingTimeInterval(seconds), now)
        setRest(rest)
    }

    /// "Skip rest", and "Start set" once it is over.
    public func endRest() { setRest(nil) }

    /// The set whose Done started the rest, while it is still done: the one the rest screen offers to change.
    public var restedSet: (step: WorkoutStep, amount: String)? {
        guard let session, let step = session.rest?.after, let exercise = workout?.exercise(step.slot)
        else { return nil }
        if step.warmup {
            let warmups = exercise.warmups
            return warmups.indices.contains(step.index) && warmups[step.index].done
                ? (step, amount(step, named: true)) : nil
        }
        let lines = lines(exercise)
        guard lines.indices.contains(step.index), lines[step.index].done else { return nil }
        let line = lines[step.index]
        return (step, LoadText.set(kg: line.weight, reps: line.reps, unit: session.unit, named: true))
    }

    /// The set after the rest: "set 3", "warm-up 2" or another exercise's name, and what to lift.
    public var nextWords: (name: String, amount: String)? {
        guard let session, let step = session.place, let exercise = workout?.exercise(step.slot) else { return nil }
        let same = session.rest.map { $0.after.slot == step.slot } ?? true
        let set = step.warmup ? "warm-up \(step.index + 1)" : "set \(step.index + 1)"
        return (same ? set : exercise.name, amount(step))
    }

    /// "185 × 8", as the set starts out. `named` adds the unit.
    public func amount(_ step: WorkoutStep, named: Bool = false) -> String {
        guard let session, let dials = dials(step) else { return "" }
        let kg = dials.weight.start.map { LoadText.kg(shown: $0, unit: session.unit) }
        return LoadText.set(kg: kg, reps: dials.reps.start, unit: session.unit, named: named)
    }
}
