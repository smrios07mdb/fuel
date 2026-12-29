import Foundation
import Testing

@testable import FuelCore

// A workout logged on the watch. First of all: no logged set may ever be lost. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

/// Two exercises, then a superset, twice (cycle 0 and 1), and a second day.
private func madePack() throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    let press = try #require(pack.program?.days[0].exercises[0])
    func exercise(_ slot: Int, _ name: String, sets: Int, superset: String = "", warmups: Int = 0) -> Pack.Exercise {
        var made = press
        (made.slot, made.exercise, made.name, made.sets) = (slot, "x\(slot)", name, sets)
        (made.superset, made.step, made.reps) = (superset, 2.268, "8-10")
        made.rows = Array(repeating: .init(weight: 45.359, reps: 8, done: false), count: sets)
        made.warmups = (0..<warmups).map { .init(percent: 50, reps: "\(8 - $0)", weight: 22.68, done: false) }
        return made
    }
    let list = [
        exercise(2, "Wobble press", sets: 2, warmups: 2), exercise(0, "Teapot row", sets: 1),
        exercise(1, "Mop fly", sets: 2, superset: "a"), exercise(3, "Broom raise", sets: 2, superset: "a", warmups: 1),
    ]
    for index in pack.program!.days.indices where pack.program!.days[index].day == 0 {
        pack.program!.days[index].exercises = list
    }
    return pack
}

private final class Bench {
    let folder: URL
    var watch: WatchStore
    var workout: WorkoutStore

    init(_ folder: URL) throws {
        self.folder = folder
        watch = try WatchStore(folder: folder, now: noon)
        workout = WorkoutStore(watch: watch, folder: folder)
    }

    func restart() throws {
        watch = try WatchStore(folder: folder, now: noon)
        workout = WorkoutStore(watch: watch, folder: folder)
    }

    func give(_ pack: Pack) throws {
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
        workout.packChanged()
    }

    /// Ticks the set on screen, as it is filled in, or with another weight.
    func tick(kg: Double? = nil, at seconds: Double = 0) throws {
        let step = try #require(workout.session?.place)
        let exercise = try #require(workout.workout?.exercise(step.slot))
        let line = step.warmup ? nil : workout.lines(exercise)[step.index]
        try workout.tick(step, weight: kg ?? line?.weight, reps: line?.reps, now: noon + seconds, timeZone: utc)
    }

    func open() throws { workout.open(try #require(watch.nextWorkout)) }

    var place: String {
        guard let step = workout.session?.place else { return "end" }
        return "\(step.slot)\(step.warmup ? "w" : "s")\(step.index)"
    }

    func lines(_ slot: Int) throws -> [Pack.Exercise.Line] {
        workout.lines(try #require(workout.workout?.exercise(slot)))
    }
}

private func withBench(_ body: (Bench) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let bench = try Bench(folder)
    try bench.give(madePack())
    try body(bench)
}

// MARK: No set is ever lost

@Test func everyTickIsOnDiskBeforeTheNextSetShows() throws {
    try withBench { bench in
        try bench.open()
        var logged = 0
        while bench.place != "end" {
            let warmup = try #require(bench.workout.session?.place?.warmup)
            try bench.tick(at: Double(logged))
            logged += warmup ? 0 : 1
            // The app is stopped right after each tick.
            let place = bench.place
            try bench.restart()
            #expect(bench.watch.waiting.count(where: { $0.kind == .set }) == logged)
            #expect(bench.place == place)
            #expect(bench.workout.count.done == logged)
        }
        #expect(logged == 7)
        // And the 3 warm-up sets, each under a name of its own.
        #expect(Set(bench.watch.waiting.map(\.key)).count == 10)
    }
}

@Test func aTickThatCannotBeSavedSaysSoAndStaysOnTheSet() throws {
    try withBench { bench in
        try bench.open()
        try bench.tick()
        try bench.tick()
        try bench.tick()
        #expect(bench.place == "2s1")
        // Nothing can be written: a folder stands where the file goes.
        let entries = bench.folder.appending(path: WatchStore.entriesFile)
        let aside = bench.folder.appending(path: "aside")
        try FileManager.default.moveItem(at: entries, to: aside)
        try FileManager.default.createDirectory(at: entries.appending(path: "x"), withIntermediateDirectories: true)
        #expect(throws: (any Error).self) { try bench.tick() }
        #expect(bench.place == "2s1")
        #expect(bench.watch.waiting.count == 3)  // 2 warm-up sets and a set

        try FileManager.default.removeItem(at: entries)
        try FileManager.default.moveItem(at: aside, to: entries)
        try bench.tick()
        #expect(bench.place == "0s0")
        try bench.restart()
        #expect(bench.watch.waiting.count == 4)
    }
}

@Test func aLostOrBrokenWorkoutFileLosesNoSet() throws {
    try withBench { bench in
        try bench.open()
        for _ in 0..<4 { try bench.tick() }
        try Data("Made up".utf8).write(to: bench.folder.appending(path: WorkoutStore.file))
        try bench.restart()
        #expect(bench.workout.session == nil)
        #expect(bench.watch.waiting.count == 4)  // 2 warm-up sets and 2 sets
        // The same workout is next, and goes on after the sets that are done.
        try bench.open()
        #expect(bench.workout.count.done == 2)
        #expect(bench.place == "0s0")
    }
}

@Test func packsThatArriveMidWorkoutLoseAndDoubleNothing() throws {
    try withBench { bench in
        try bench.open()
        for number in 0..<3 { try bench.tick(kg: 50, at: Double(number)) }
        #expect(try bench.lines(2).map(\.done) == [true, false])

        // An older pack again: what was ticked still shows.
        try bench.give(madePack())
        #expect(try bench.lines(2).map(\.done) == [true, false])

        // The phone has the set.
        var pack = try madePack()
        pack.added = bench.watch.waiting.map(\.id)
        pack.program!.days[0].exercises[0].rows[0] = .init(weight: 50, reps: 8, done: true)
        try bench.give(pack)
        #expect(bench.watch.waiting.isEmpty)
        #expect(try bench.lines(2)[0] == .init(weight: 50, reps: 8, done: true))
        #expect(bench.place == "2s1")

        // Another program was loaded on the phone: this workout goes on, with all its sets, under its own block.
        try bench.tick(kg: 52, at: 10)
        var other = try madePack()
        other.added = pack.added
        other.program!.block = "made-up-b"
        try bench.give(other)
        try bench.restart()
        #expect(try bench.lines(2).map(\.weight) == [50, 52])
        #expect(try bench.lines(2).map(\.done) == [true, true])
        #expect(bench.place == "0s0")
        try bench.tick(at: 20)
        #expect(bench.watch.waiting.last?.key?.block == "made-up-a")
    }
}

@Test func aClockSetBackDoesNotMakeAChangeLookOld() throws {
    try withBench { bench in
        try bench.open()
        for _ in 0..<3 { try bench.tick(at: 100) }
        let first = WorkoutStep(slot: 2, index: 0)
        try bench.workout.change(first, weight: 60, reps: 9, now: noon - 3600, timeZone: utc)
        #expect(try bench.lines(2)[0] == .init(weight: 60, reps: 9, done: true))
        let times = bench.watch.waiting.filter { $0.key?.slot == 2 && $0.key?.set == 0 }.map(\.at)
        #expect(times.count == 2 && times[0] < times[1])
    }
}

@Test func theSameEntryIsKeptOnce() throws {
    try withBench { bench in
        let entry = Entry(.workout, at: noon, timeZone: utc, id: "w1")
        try bench.watch.log(entry)
        try bench.watch.log(entry)
        #expect(bench.watch.waiting.count == 1)
    }
}

// MARK: The order

@Test func warmupsComeFirstAndASupersetTakesTurns() throws {
    try withBench { bench in
        try bench.open()
        var order = [bench.place]
        while bench.place != "end" {
            try bench.tick()
            order.append(bench.place)
        }
        #expect(order == ["2w0", "2w1", "2s0", "2s1", "0s0", "3w0", "1s0", "3s0", "1s1", "3s1", "end"])
    }
}

@Test func theSupersetNamesWhatFollowsWithNoRest() throws {
    try withBench { bench in
        try bench.open()
        for _ in 0..<6 { try bench.tick() }
        #expect(bench.place == "1s0")
        #expect(bench.workout.partner(of: .init(slot: 1, index: 0))?.name == "Broom raise")
        try bench.tick()
        #expect(bench.place == "3s0")
        #expect(bench.workout.partner(of: .init(slot: 3, index: 0)) == nil)
        try bench.workout.skip(3, now: noon, timeZone: utc)
        #expect(bench.place == "1s1")
        #expect(bench.workout.partner(of: .init(slot: 1, index: 1)) == nil)
    }
}

@Test func aJumpGoesThereAndThenOnToWhatIsLeft() throws {
    try withBench { bench in
        try bench.open()
        bench.workout.go(toSlot: 0)
        #expect(bench.place == "0s0")
        #expect(bench.workout.session?.start == nil)
        try bench.tick()
        #expect(bench.workout.session?.start == noon.milliseconds)
        #expect(bench.place == "3w0")
        bench.workout.go(toSlot: 1)
        for _ in 0..<5 { try bench.tick() }
        #expect(bench.place == "2w0")
    }
}

@Test func lookingAtAWorkoutLeavesNothingBehind() throws {
    try withBench { bench in
        try bench.open()
        bench.workout.go(toSlot: 1)
        try bench.restart()
        #expect(bench.workout.session == nil)
        bench.workout.open(bench.workout.days[1])
        bench.workout.close()
        #expect(bench.workout.session == nil)
        // One that was started is not left by looking at another.
        try bench.open()
        bench.workout.start(now: noon)
        bench.workout.close()
        bench.workout.open(bench.workout.days[1])
        #expect(bench.workout.workout?.day == 0)
    }
}

// MARK: Changes

@Test func aTickCanBeChangedAndUndone() throws {
    try withBench { bench in
        try bench.open()
        for number in 0..<4 { try bench.tick(at: Double(number)) }
        #expect(bench.place == "0s0")
        let first = WorkoutStep(slot: 2, index: 0)
        try bench.workout.change(first, weight: 47.627, reps: 6, now: noon + 9, timeZone: utc)
        #expect(bench.place == "0s0")
        #expect(try bench.lines(2)[0] == .init(weight: 47.627, reps: 6, done: true))
        try bench.workout.untick(first, now: noon + 10, timeZone: utc)
        // A set of another exercise than the one he is on: he stays (`docs/watch-flows.md`, rule 2).
        #expect(bench.place == "0s0")
        #expect(try bench.lines(2)[0] == .init(weight: 47.627, reps: 6, done: false))
        #expect(bench.workout.count == (1, 7))
        try bench.restart()
        #expect(bench.place == "0s0")
        bench.workout.go(toSlot: 2)
        #expect(bench.place == "2s0")
        try bench.tick(at: 11)
        #expect(try bench.lines(2)[0].done)
    }
}

@Test func aSkippedExerciseIsPassedOverAndCanComeBack() throws {
    try withBench { bench in
        try bench.open()
        for _ in 0..<3 { try bench.tick() }
        try bench.workout.skip(2, now: noon, timeZone: utc)
        #expect(bench.place == "0s0")
        #expect(bench.workout.count == (1, 6))
        #expect(bench.workout.canUndoSkip(2))
        try bench.workout.undoSkip(2, now: noon, timeZone: utc)
        #expect(bench.place == "2s1")
        #expect(bench.workout.count == (1, 7))
        #expect(!bench.workout.canUndoSkip(2))
        // Skipped again after the undo.
        try bench.workout.skip(2, now: noon, timeZone: utc)
        #expect(bench.workout.skipped(try #require(bench.workout.workout?.exercise(2))))
    }
}

// MARK: Numbers and words

@Test func theCrownMovesTheWeightByTheExercisesStepAndTheRepsByOne() throws {
    try withBench { bench in
        try bench.open()
        let set = try #require(bench.workout.dials(.init(slot: 2, index: 0)))
        #expect(set.weight.value(turned: 0) == 100)
        #expect(set.weight.value(turned: 2) == 110)
        #expect(set.weight.value(turned: -100) == 0)
        #expect(set.weight.lowest == -20)
        #expect(set.reps.value(turned: -1) == 7)
        let warmup = try #require(bench.workout.dials(.init(slot: 2, index: 1, warmup: true)))
        #expect(warmup.weight.start == 50 && warmup.reps.start == 7)
        #expect(LoadText.kg(shown: 110, unit: "lb") == 49.895)
    }
}

@Test func aBlankWeightStaysBlankUntilTurnedAndThenStartsAtTheSetBefore() throws {
    try withBench { bench in
        var pack = try madePack()
        pack.program!.days[0].exercises[0].rows = Array(repeating: .init(weight: nil, reps: nil, done: false), count: 2)
        try bench.give(pack)
        try bench.open()
        try bench.workout.tick(.init(slot: 2, index: 0), weight: 45.359, reps: nil, now: noon, timeZone: utc)
        let set = try #require(bench.workout.dials(.init(slot: 2, index: 1)))
        #expect(set.weight.value(turned: 0) == nil)
        #expect(set.weight.value(turned: 1) == 100)
        #expect(set.weight.value(turned: 2) == 105)
        #expect(set.weight.value(turned: -1) == 95)
        #expect(set.reps.value(turned: 1) == 8)
    }
}

@Test func aTargetThatNeedsUnsyncedSetsSaysSo() throws {
    try withBench { bench in
        try bench.open()
        for _ in 0..<3 { try bench.tick() }
        let today = try #require(bench.workout.workout)
        #expect(!bench.watch.targetWaits(today.exercises[0], in: today))
        bench.workout.end()
        let later = try #require(bench.workout.days.first { $0.cycle == 1 && $0.day == 0 })
        bench.workout.open(later)
        #expect(bench.workout.target(later.exercises[0]) == "Target updates after sync.")
        #expect(bench.workout.underBoxes(later.exercises[0], partner: nil) == ["Target updates after sync."])
        #expect(bench.workout.target(later.exercises[1]).hasPrefix("Target:"))
        #expect(bench.workout.underBoxes(later.exercises[1], partner: nil) == [])
        // In a superset the waiting line is under the last time, and is the one a screen with one line shows.
        let last = WorkoutStore.lastShort(later.exercises[0])
        #expect(
            bench.workout.underBoxes(later.exercises[0], partner: later.exercises[1])
                == [last, "Target updates after sync."])
        // Once the phone has the set, its new target shows.
        var pack = try madePack()
        pack.added = bench.watch.waiting.map(\.id)
        try bench.give(pack)
        #expect(bench.workout.target(later.exercises[0]).hasPrefix("Target:"))
        #expect(bench.workout.underBoxes(later.exercises[0], partner: nil) == [])
    }
}

@Test func theWordsAreThePacks() throws {
    let exercise = try #require(madePack().program?.days[0].exercises[0])
    #expect(WorkoutStore.lastShort(exercise) == "Last 25 lb × 9, no weight × 8")
    #expect(LoadText.set(kg: 83.915, reps: 8, unit: "lb") == "185 × 8")
    #expect(LoadText.set(kg: 83.915, reps: 8, unit: "lb", named: true) == "185 lb × 8")
    #expect(LoadText.set(kg: nil, reps: 8, unit: "lb") == "8 reps")
    #expect(LoadText.set(kg: 62.5, reps: nil, unit: "kg") == "62.5 kg")
}

@Test func aTargetTheBoxesHoldIsNotWrittenUnderThem() throws {
    try withBench { bench in
        try bench.open()
        var fly = try #require(bench.workout.workout?.exercise(1))
        let raise = try #require(bench.workout.workout?.exercise(3))
        let target = bench.workout.target(fly), last = WorkoutStore.lastShort(fly)
        #expect(target.hasPrefix("Target:") && last.hasPrefix("Last "))
        #expect(bench.workout.underBoxes(fly, partner: nil) == [])
        // In a superset the last time has no other place.
        #expect(bench.workout.underBoxes(fly, partner: raise) == [last])
        // No history, so no empty line.
        fly.last = ""
        #expect(bench.workout.underBoxes(fly, partner: raise) == [])
    }
}
