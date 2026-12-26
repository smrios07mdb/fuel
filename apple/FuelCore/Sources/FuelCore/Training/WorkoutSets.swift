import Foundation

extension Pack.Exercise {
    /// One working set as it stands: what is logged, else what the phone would log.
    public struct Line: Equatable, Sendable {
        public var weight, reps: Double?
        public var done: Bool
    }
}

extension Pack.Workout {
    /// Exercises done together: a superset is one group, any other exercise is a group of its own.
    public var groups: [[Pack.Exercise]] {
        exercises.reduce(into: []) { groups, exercise in
            if let last = groups.last?.last, !exercise.superset.isEmpty, last.superset == exercise.superset {
                groups[groups.count - 1].append(exercise)
            } else {
                groups.append([exercise])
            }
        }
    }

    public func exercise(_ slot: Int) -> Pack.Exercise? { exercises.first { $0.slot == slot } }

    public func isSame(_ other: Pack.Workout) -> Bool { cycle == other.cycle && day == other.day }
}

extension WatchStore {
    /// The working sets of an exercise: the pack's, under what was ticked, changed or unticked here.
    /// `held` is for a workout the pack does not carry (any more): then an entry counts also once the phone has it.
    func lines(_ exercise: Pack.Exercise, block: String, workout: Pack.Workout, held: Bool) -> [Pack.Exercise.Line] {
        var lines = exercise.rows.map { Pack.Exercise.Line(weight: $0.weight, reps: $0.reps, done: $0.done) }
        func number(_ entry: Entry) -> Int? {
            guard let key = entry.key, key.block == block, key.cycle == workout.cycle, key.day == workout.day,
                key.slot == exercise.slot, key.exercise == exercise.exercise, let set = key.set, set >= 0, set < 99
            else { return nil }
            while lines.count <= set { lines.append(.init(weight: nil, reps: nil, done: false)) }
            return set
        }
        let undone = undone
        let all = stored.map(\.entry).sorted { $0.at < $1.at }
        for entry in held ? all.filter({ undone[$0.id] != nil }) : takenBack where entry.kind == .set {
            if let set = number(entry) { lines[set].done = false }
        }
        for entry in held ? all : waiting where undone[entry.id] == nil {
            if entry.kind == .set, let set = number(entry) {
                lines[set] = .init(weight: entry.weight, reps: entry.reps, done: true)
            } else if entry.kind == .unset, let set = number(entry) {
                lines[set].done = false
            }
        }
        return lines
    }

    /// The warm-up sets of an exercise: the pack's, under what was ticked, changed or taken back here. A number that
    /// was not turned here stays the pack's. `held` as in `lines`.
    func warmups(
        _ exercise: Pack.Exercise, block: String, workout: Pack.Workout, held: Bool
    ) -> [Pack.Exercise.Warmup] {
        var warmups = exercise.warmups
        func number(_ entry: Entry) -> Int? {
            guard entry.kind == .warmup, let key = entry.key, key.block == block, key.cycle == workout.cycle,
                key.day == workout.day, key.slot == exercise.slot, key.exercise == exercise.exercise,
                let index = key.warmup, warmups.indices.contains(index)
            else { return nil }
            return index
        }
        let undone = undone
        let all = stored.map(\.entry).sorted { $0.at < $1.at }
        for entry in held ? all.filter({ undone[$0.id] != nil }) : takenBack {
            if let index = number(entry) { warmups[index].done = false }
        }
        for entry in held ? all : waiting where undone[entry.id] == nil {
            guard let index = number(entry) else { continue }
            warmups[index].done = entry.done ?? false
            if let weight = entry.weight { warmups[index].weight = weight }
            if let reps = entry.reps { warmups[index].reps = LoadText.number(reps) }
        }
        return warmups
    }

    /// The time for an entry about this set, always after the ones before it. The phone keeps the later of two,
    /// so a clock set back must not make a change look older than what it changes.
    func time(_ now: Date, for key: Entry.Key) -> Int64 {
        let last = stored.filter { $0.entry.key == key }.map(\.entry.at).max() ?? 0
        return max(now.milliseconds, last + 1)
    }

    /// The last skip made here for this exercise, unless it was undone here. It can be made again only once the one
    /// before it was taken back, so no older one stands.
    func skip(_ key: Entry.Key) -> Entry? {
        let last = stored.map(\.entry).last { $0.kind == .skip && $0.key == key }
        return last.flatMap { undone[$0.id] == nil ? $0 : nil }
    }

    /// True when the exercise names a skip that was undone here: a kept copy of a workout can be that old.
    func undidSkip(_ exercise: Pack.Exercise) -> Bool {
        exercise.skipFrom.map { undone[$0] != nil } ?? false
    }

    /// The skip an `undo` from here takes back: one that waits, or the one the pack names. Any other is the
    /// phone's, also when it follows an older one made here (`docs/watch-sync.md`, "Who skipped an exercise").
    /// `kept` is the watch's copy of a workout the pack does not carry (any more). Then the one made here is taken
    /// back, unless it is confirmed and that copy already showed the exercise skipped without naming it.
    func skipToUndo(_ key: Entry.Key, kept: Pack.Workout?) -> Entry? {
        if let kept {
            guard let mine = skip(key) else { return nil }
            let copy = key.slot.flatMap { kept.exercise($0) }
            let another = copy.map { $0.skipped && $0.skipFrom != mine.id && !undidSkip($0) } ?? false
            return another && stored.contains { $0.confirmed && $0.entry.id == mine.id } ? nil : mine
        }
        let program = pack?.program
        let day = program?.block == key.block
            ? program?.days.first { $0.cycle == key.cycle && $0.day == key.day } : nil
        let named = key.slot.flatMap { day?.exercise($0) }.flatMap { $0.skipped ? $0.skipFrom : nil }
        let undone = undone
        return stored.last {
            $0.entry.kind == .skip && $0.entry.key == key && undone[$0.entry.id] == nil
                && (!$0.confirmed || $0.entry.id == named)
        }?.entry
    }

    /// True when the phone will work this target out again: sets it does not have yet are part of its last time.
    /// As on the phone, that is the same day of an earlier cycle, and for a swapped exercise any earlier day.
    public func targetWaits(_ exercise: Pack.Exercise, in workout: Pack.Workout) -> Bool {
        guard let program = pack?.program else { return false }
        let swapped = program.days.contains { other in
            other.day == workout.day && other.cycle != workout.cycle
                && other.exercise(exercise.slot).map { $0.exercise != exercise.exercise } ?? false
        }
        return setsDone().keys.contains { key in
            guard key.block == program.block, key.exercise == exercise.exercise else { return false }
            return key.day == workout.day ? key.cycle < workout.cycle : swapped && key.cycle <= workout.cycle
        }
    }
}
