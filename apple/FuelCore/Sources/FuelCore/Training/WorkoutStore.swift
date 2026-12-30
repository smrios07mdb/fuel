import Foundation

/// A set to do: a warm-up or a working set, counted from 0 in its slot.
public struct WorkoutStep: Codable, Hashable, Sendable {
    public var slot, index: Int
    public var warmup: Bool

    public init(slot: Int, index: Int, warmup: Bool = false) {
        (self.slot, self.index, self.warmup) = (slot, index, warmup)
    }
}

/// The workout on the watch. Sets are entries in `WatchStore`, saved there before anything here changes, so
/// nothing in this file can lose one. What is kept here is where he is: the workout, the warm-ups passed over,
/// the next set. It is on disk from the first tick, so a restart opens the same workout.
public final class WorkoutStore {
    public static let file = "workout.json"

    struct Warmup: Codable, Equatable {
        var step: WorkoutStep
        var exercise: String
    }

    public struct Session: Codable, Equatable {
        public internal(set) var id = Entry.newID()
        public internal(set) var block: String
        /// The workout as the newest pack that had it gave it. The pack may move on while he trains.
        var workout: Pack.Workout
        public internal(set) var unit: String
        /// Nil while he only looks at the workout.
        public internal(set) var start: Int64?
        /// The minutes the clock was ahead of UTC at Start: -300 five hours behind.
        /// Optional: a workout an older app started has none.
        var offset: Int?
        /// Passed over with "Skip warm-up". An app from before warm-ups were entries kept its ticks here too.
        var warmups: [Warmup] = []
        /// The set on screen. Nil when every set is done or skipped.
        public internal(set) var place: WorkoutStep?
        public internal(set) var rest: Rest?
        /// When the workout ended, once Save was tapped. It is saved with this end, also after a restart.
        public internal(set) var saving: Int64?
        var inHealth = false
        /// When a set was last newly done. A correction does not move it.
        /// The entries cannot tell: they go some days after the phone has them.
        var lastSet: Int64?
        // Optional: a workout an older app started has neither.
        /// The working sets done before Start, such as on the iPhone. Don't save leaves them.
        var doneAtStart: [Entry.Key]?
        /// The entries made here. The watch forgets a confirmed entry after two days; this list does not.
        var made: [Made]?
        /// Don't save was tapped. After a stop it goes on.
        var discarding: Bool?
        /// The exercises he was on when he skipped them: undoing one of these takes him back to it.
        /// Optional, so that a workout kept by an earlier version still opens.
        var skippedHere: Set<Int>?
        /// The exercise skipped on the iPhone that he last chose to go to: a tick keeps him in it.
        /// Optional, as above.
        var wentToSkipped: Int?
        /// Set while the end screen is open. Optional, as above.
        var endScreen: EndScreen?
        /// The swaps made here that the phone does not show yet, by slot. Optional, as above.
        var swaps: [Int: Swap]?
    }

    public let watch: WatchStore
    private let url: URL
    public internal(set) var session: Session?
    /// The save under way. There is only ever one.
    @MainActor var saveRunning: Task<Bool, any Error>?
    /// When the screen last left a workout that was over, for `takesStart`.
    var left: Date?

    public init(watch: WatchStore, folder: URL) {
        self.watch = watch
        url = folder.appending(path: Self.file)
        if let data = try? Files.read(url) {
            // Not readable: started over from the sets, which are not in this file.
            session = try? JSONDecoder().decode(Session.self, from: data)
        }
        packChanged()
        findDoneAtStart()
        // Stopped in the middle of Don't save.
        if session?.discarding == true { try? discard() }
    }

    // MARK: Which workout

    /// The days to pick from, in the program's order.
    public var days: [Pack.Workout] { watch.pack?.program?.days.map(watch.slotted) ?? [] }

    /// Opens a workout to look at. The first tick, or `start`, starts it. One that was started stays.
    public func open(_ workout: Pack.Workout) {
        guard session?.start == nil, let pack = watch.pack, let program = pack.program else { return }
        session = Session(block: program.block, workout: workout, unit: pack.unit)
        move(to: next(after: nil))
    }

    public func start(now: Date = .now, timeZone: TimeZone = .current) {
        guard session != nil, session?.start == nil else { return }
        let done = doneSets()
        session?.doneAtStart = done
        begin(now: now, timeZone: timeZone)
        keep()
    }

    /// The time, and how far the clock is from UTC, so that the workout keeps the time of day it had where he trained.
    private func begin(now: Date, timeZone: TimeZone) {
        session?.start = now.milliseconds
        session?.offset = timeZone.secondsFromGMT(for: now) / 60
    }

    /// Leaves a workout that was only looked at. One that was started stays.
    public func close() {
        if session?.start == nil { session = nil }
    }

    /// The workout is over. Its sets are entries and stay.
    public func end() {
        session = nil
        try? FileManager.default.removeItem(at: url)
    }

    /// Call after each pack. True when the pack ended the workout (`endIfCleared`).
    @discardableResult
    public func packChanged(now: Date = .now, timeZone: TimeZone = .current) -> Bool {
        guard let held = session else { return false }
        if let pack = watch.pack, let fresh = inPack(held) {
            session?.workout = fresh
            session?.unit = pack.unit
            dropSwaps(fresh)
        }
        if let place = held.place, !isOpen(place) { move(to: next(after: place.slot)) }
        if session != held { keep() }
        return endIfCleared(now: now, timeZone: timeZone)
    }

    func inPack(_ session: Session) -> Pack.Workout? {
        guard let program = watch.pack?.program, program.block == session.block else { return nil }
        return program.days.first { $0.isSame(session.workout) }
    }

    /// With the swaps made here in their slots.
    public var workout: Pack.Workout? { session.map(swapped) }

    /// The same, where the next step must not start before this is on disk.
    func replace(_ next: Session) throws {
        session = next
        try Files.write(JSONEncoder().encode(next), to: url)
    }

    func setRest(_ rest: Rest?) {
        session?.rest = rest
        keep()
    }

    /// A failure here leaves the workout in memory, and the next change tries again.
    func keep() {
        guard let session, session.start != nil, let data = try? JSONEncoder().encode(session) else { return }
        try? Files.write(data, to: url)
    }

    // MARK: What is done

    public func lines(_ exercise: Pack.Exercise) -> [Pack.Exercise.Line] {
        guard let session, let workout else { return [] }
        return watch.lines(exercise, block: session.block, workout: workout, held: inPack(session) == nil)
    }

    public func skipped(_ exercise: Pack.Exercise) -> Bool {
        guard let session, let workout else { return exercise.skipped }
        if inPack(session) != nil { return watch.skipped(exercise, in: workout) }
        if watch.skip(slotKey(exercise.slot, session)) != nil { return true }
        return exercise.skipped && !watch.undidSkip(exercise)
    }

    /// Sets done of planned. A skipped exercise counts only what was done.
    public var count: (done: Int, planned: Int) {
        (workout?.exercises ?? []).reduce((0, 0)) { sum, exercise in
            let lines = lines(exercise)
            let done = lines.count(where: \.done)
            return (sum.0 + done, sum.1 + (skipped(exercise) ? done : lines.count))
        }
    }

    private func doneCount(_ exercise: Pack.Exercise) -> Int { lines(exercise).count(where: \.done) }

    /// Done, or passed over: neither is to do.
    func warmupOver(_ exercise: Pack.Exercise, _ index: Int) -> Bool {
        let step = WorkoutStep(slot: exercise.slot, index: index, warmup: true)
        return exercise.warmups[index].done
            || session?.warmups.contains(Warmup(step: step, exercise: exercise.exercise)) ?? false
    }

    /// The first set of an exercise not done yet. Warm-ups come first, and are over once a working set is done.
    public func firstOpen(_ exercise: Pack.Exercise) -> WorkoutStep? {
        let lines = lines(exercise)
        if !lines.contains(where: \.done), let index = exercise.warmups.indices.first(where: { !warmupOver(exercise, $0) }) {
            return WorkoutStep(slot: exercise.slot, index: index, warmup: true)
        }
        return lines.firstIndex { !$0.done }.map { WorkoutStep(slot: exercise.slot, index: $0) }
    }

    private func isOpen(_ step: WorkoutStep) -> Bool {
        guard let exercise = workout?.exercise(step.slot) else { return false }
        if step.warmup { return exercise.warmups.indices.contains(step.index) && !warmupOver(exercise, step.index) }
        let lines = lines(exercise)
        return lines.indices.contains(step.index) && !lines[step.index].done
    }

    /// The set after one in `slot`: the rest of its group, then the groups after it, then those left before it.
    /// A superset takes turns, once its warm-ups are done: the one furthest behind, else the one after `slot`.
    func next(after slot: Int?) -> WorkoutStep? {
        guard let groups = workout?.groups else { return nil }
        let start = groups.firstIndex { $0.contains { $0.slot == slot } } ?? 0
        for group in groups[start...] + groups[..<start] {
            let from = group.firstIndex { $0.slot == slot }
            func due(_ members: some Sequence<Pack.Exercise>) -> [(exercise: Pack.Exercise, step: WorkoutStep)] {
                members.compactMap { exercise in
                    skipped(exercise) ? nil : firstOpen(exercise).map { (exercise, $0) }
                }
            }
            if let warmup = due(group[(from ?? 0)...] + group[..<(from ?? 0)]).first(where: \.step.warmup) {
                return warmup.step
            }
            let turn = from.map { $0 + 1 } ?? 0
            let open = due(group[turn...] + group[..<turn])
            if let least = open.map({ doneCount($0.exercise) }).min() {
                return open.first { doneCount($0.exercise) == least }?.step
            }
        }
        return nil
    }

    /// He went to this exercise although the iPhone skipped it, so a tick does not move him out of it.
    private func stays(in exercise: Pack.Exercise) -> Bool {
        session?.wentToSkipped == exercise.slot && skipped(exercise)
    }

    /// In a superset, the exercise that follows the working set on screen with no rest between.
    public func partner(of step: WorkoutStep) -> Pack.Exercise? {
        guard !step.warmup, let group = workout?.groups.first(where: { $0.contains { $0.slot == step.slot } }),
            let index = group.firstIndex(where: { $0.slot == step.slot })
        else { return nil }
        // Staying in his own, with a set left after this one: no other follows.
        if stays(in: group[index]), lines(group[index]).indices.contains(where: {
            $0 != step.index && !lines(group[index])[$0].done
        }) {
            return nil
        }
        let after = group.indices.contains(index) ? doneCount(group[index]) + (isOpen(step) ? 1 : 0) : 0
        return (group[(index + 1)...] + group[..<index]).first {
            !skipped($0) && firstOpen($0)?.warmup == false && doneCount($0) < after
        }
    }

    /// Where an exercise stands in its superset, both from 1, and the superset's letter in this workout.
    public func superset(_ slot: Int) -> (letter: String, number: Int, of: Int)? {
        let supersets = (workout?.groups ?? []).filter { $0.count > 1 }
        guard let group = supersets.firstIndex(where: { $0.contains { $0.slot == slot } }),
            let index = supersets[group].firstIndex(where: { $0.slot == slot })
        else { return nil }
        return (String(UnicodeScalar(UInt8(65 + group % 26))), index + 1, supersets[group].count)
    }

    // MARK: What he does

    /// Takes the step worked out beforehand: working it out reads the session this changes.
    /// With no set left, a running rest leads nowhere and is over.
    private func move(to step: WorkoutStep?) {
        session?.place = step
        if step == nil { session?.rest = nil }
    }

    public func go(to step: WorkoutStep) {
        session?.place = step
        keep()
    }

    /// Opens an exercise at its first open set, or at its last one when all are done.
    public func go(toSlot slot: Int) {
        guard let exercise = workout?.exercise(slot) else { return }
        go(to: firstOpen(exercise) ?? WorkoutStep(slot: slot, index: max(lines(exercise).count - 1, 0)))
    }

    /// Logs a set and moves on. For a warm-up set, `weight` and `reps` are only what he turned: nil leaves the number
    /// as it is, so that it goes on following the working weight. When this throws, nothing was logged and nothing moved.
    public func tick(
        _ step: WorkoutStep, weight: Double?, reps: Double?, now: Date = .now, timeZone: TimeZone = .current
    ) throws {
        guard session?.saving == nil, let exercise = workout?.exercise(step.slot) else { return }
        // Before the set is logged: the first tick is also the Start.
        if session?.start == nil {
            let done = doneSets()
            session?.doneAtStart = done
        }
        if step.warmup {
            try logWarmup(step, exercise, done: true, weight: weight, reps: reps, now: now, timeZone: timeZone)
        } else {
            let newlyDone = isOpen(step)
            let at = try log(step, exercise, weight: weight, reps: reps, now: now, timeZone: timeZone)
            if let at, newlyDone {
                let last = max(session?.lastSet ?? 0, at)
                session?.lastSet = last
            }
        }
        if session?.start == nil { begin(now: now, timeZone: timeZone) }
        let next = (stays(in: exercise) ? workout?.exercise(step.slot).flatMap(firstOpen) : nil) ?? next(after: step.slot)
        move(to: next)
        let seconds = next.map { restSeconds(after: step, next: $0) } ?? 0
        session?.rest = seconds > 0 ? Rest(start: now, end: now.addingTimeInterval(seconds), after: step) : nil
        keep()
    }

    /// Passes over the warm-ups left in an exercise. They were not done, so nothing is sent.
    public func skipWarmup(_ slot: Int) {
        guard let exercise = workout?.exercise(slot) else { return }
        for index in exercise.warmups.indices where !warmupOver(exercise, index) {
            session?.warmups.append(
                Warmup(step: WorkoutStep(slot: slot, index: index, warmup: true), exercise: exercise.exercise))
        }
        go(toSlot: slot)
    }

    /// Changes a set that is done, `weight` and `reps` as in `tick`. He stays where he was.
    public func change(
        _ step: WorkoutStep, weight: Double?, reps: Double?, now: Date = .now, timeZone: TimeZone = .current
    ) throws {
        guard let exercise = workout?.exercise(step.slot) else { return }
        if !step.warmup {
            try log(step, exercise, weight: weight, reps: reps, now: now, timeZone: timeZone)
        } else if weight != nil || reps != nil {
            try logWarmup(step, exercise, done: true, weight: weight, reps: reps, now: now, timeZone: timeZone)
        }
        keep()
    }

    /// Takes a tick back. The numbers stay on the set, as on the phone, and a rest that is running keeps running.
    /// He moves to the first set to do of its exercise when that is the one he is on, when the set's Done started the
    /// rest, or when no set is on screen. Else a set of another exercise leaves him where he is, and so does one of
    /// a skipped exercise. A warm-up set taken back once a working set is done leaves him too: the warm-up is over.
    public func untick(_ step: WorkoutStep, now: Date = .now, timeZone: TimeZone = .current) throws {
        guard let session, let exercise = workout?.exercise(step.slot) else { return }
        if step.warmup {
            try logWarmup(step, exercise, done: false, now: now, timeZone: timeZone)
            self.session?.warmups.removeAll { $0 == Warmup(step: step, exercise: exercise.exercise) }
            if lines(exercise).contains(where: \.done) { return keep() }
        } else {
            var entry = Entry(.unset, at: now, timeZone: timeZone)
            let key = key(step, exercise, session)
            entry.key = key
            entry.at = watch.time(now, for: key)
            try watch.log(entry)
        }
        let back = session.place == nil || session.rest?.after == step
        if session.place?.slot == step.slot || back && !skipped(exercise) {
            // Not always this one: an earlier undo may have left a set before it. Worked out first, as for `move`.
            let first = workout?.exercise(step.slot).flatMap(firstOpen) ?? step
            self.session?.place = first
        }
        keep()
    }

    /// The time on the entry, for `tick`. Nil when there is no workout.
    @discardableResult
    private func log(
        _ step: WorkoutStep, _ exercise: Pack.Exercise, weight: Double?, reps: Double?, now: Date, timeZone: TimeZone
    ) throws -> Int64? {
        guard let session else { return nil }
        var entry = Entry(.set, at: now, timeZone: timeZone)
        let key = key(step, exercise, session)
        (entry.key, entry.name, entry.weight, entry.reps) = (key, exercise.name, weight, reps)
        entry.at = watch.time(now, for: key)
        try watch.log(entry)
        note(entry, key)
        return entry.at
    }

    /// Ticked or changed (`done`), or taken back.
    private func logWarmup(
        _ step: WorkoutStep, _ exercise: Pack.Exercise, done: Bool, weight: Double? = nil, reps: Double? = nil,
        now: Date, timeZone: TimeZone
    ) throws {
        guard let session else { return }
        var entry = Entry(.warmup, at: now, timeZone: timeZone)
        let key = key(step, exercise, session)
        (entry.key, entry.done, entry.weight, entry.reps) = (key, done, weight, reps)
        entry.at = watch.time(now, for: key)
        try watch.log(entry)
        note(entry, key)
    }

    private func note(_ entry: Entry, _ key: Entry.Key) {
        let made = (session?.made ?? []) + [Made(id: entry.id, key: key, at: entry.at)]
        session?.made = made
    }

    /// Skips the rest of an exercise. The sets done in it stay. Only the one he is on moves him.
    public func skip(_ slot: Int, now: Date = .now, timeZone: TimeZone = .current) throws {
        guard let session, let exercise = workout?.exercise(slot), !skipped(exercise) else { return }
        var entry = Entry(.skip, at: now, timeZone: timeZone)
        let key = slotKey(slot, session)
        entry.key = key
        try watch.log(entry)
        note(entry, key)
        var here = self.session?.skippedHere ?? []
        if session.place?.slot == slot {
            here.insert(slot)
            move(to: next(after: slot))
        } else {
            here.remove(slot)
        }
        self.session?.skippedHere = here
        keep()
    }

    /// True when the skip that stands was made here, so that it can be undone here.
    public func canUndoSkip(_ slot: Int) -> Bool {
        skipToUndo(slot) != nil
    }

    private func skipToUndo(_ slot: Int) -> Entry? {
        guard let session else { return nil }
        return watch.skipToUndo(slotKey(slot, session), kept: inPack(session) == nil ? session.workout : nil)
    }

    public func undoSkip(_ slot: Int, now: Date = .now, timeZone: TimeZone = .current) throws {
        guard let session, let skip = skipToUndo(slot) else { return }
        try watch.log(Entry.undo(skip.id, at: now, timeZone: timeZone))
        // With no set on screen there is nothing to move him from.
        if self.session?.skippedHere?.remove(slot) != nil || session.place == nil {
            go(toSlot: slot)
        } else {
            keep()
        }
    }

    private func slotKey(_ slot: Int, _ session: Session) -> Entry.Key {
        Entry.Key(block: session.block, cycle: session.workout.cycle, day: session.workout.day, slot: slot)
    }

    func key(_ step: WorkoutStep, _ exercise: Pack.Exercise, _ session: Session) -> Entry.Key {
        var key = slotKey(step.slot, session)
        key.exercise = exercise.exercise
        if step.warmup { key.warmup = step.index } else { key.set = step.index }
        return key
    }

    // MARK: Words and numbers

    /// The numbers a set starts at, for the crown: what is logged, else what the phone would fill in.
    /// A blank one starts from the set before it, and blank reps from the lowest the program asks for.
    public func dials(_ step: WorkoutStep) -> (weight: Dial, reps: Dial)? {
        guard let session, let exercise = workout?.exercise(step.slot) else { return nil }
        let unit = session.unit
        let shown = { (kg: Double) in LoadText.shown(kg: kg, unit: unit) }
        let change = exercise.step.map(shown) ?? (unit == "lb" ? 5 : 2.5)
        if step.warmup {
            guard exercise.warmups.indices.contains(step.index) else { return nil }
            let warmup = exercise.warmups[step.index]
            return (
                Dial(start: warmup.weight.map(shown), step: change),
                Dial(start: Self.firstNumber(warmup.reps), step: 1)
            )
        }
        let lines = lines(exercise)
        guard lines.indices.contains(step.index) else { return nil }
        let before = lines[..<step.index].reversed()
        return (
            Dial(
                start: lines[step.index].weight.map(shown),
                base: before.lazy.compactMap(\.weight).first.map(shown) ?? 0, step: change),
            Dial(
                start: lines[step.index].reps,
                base: before.lazy.compactMap(\.reps).first ?? Self.firstNumber(exercise.reps) ?? 0, step: 1)
        )
    }

    private static func firstNumber(_ text: String) -> Double? {
        text.firstMatch(of: /[0-9]+(?:\.[0-9]+)?/).flatMap { Double($0.output) }
    }

    public func target(_ exercise: Pack.Exercise) -> String {
        targetWaits(exercise) ? "Target updates after sync." : exercise.target
    }

    private func targetWaits(_ exercise: Pack.Exercise) -> Bool {
        workout.map { watch.targetWaits(exercise, in: $0) } ?? false
    }

    /// The words under the boxes of a working set with no note, a line each. The target's words would repeat the
    /// boxes, so they show only while it waits for the phone, when the boxes may hold old numbers. That line is
    /// last: a screen with room for one line shows it. With a superset partner over the boxes, the last time has
    /// no other place.
    public func underBoxes(_ exercise: Pack.Exercise, partner: Pack.Exercise?) -> [String] {
        [partner == nil ? "" : Self.lastShort(exercise), targetWaits(exercise) ? target(exercise) : ""]
            .filter { !$0.isEmpty }
    }

    /// The sets of the last time in the pack's words, without where they are from: "Last 180 lb × 8, 8, 7".
    public static func lastShort(_ exercise: Pack.Exercise) -> String {
        guard let colon = exercise.last.range(of: ": ", options: .backwards) else { return exercise.last }
        return "Last " + exercise.last[colon.upperBound...]
    }
}
