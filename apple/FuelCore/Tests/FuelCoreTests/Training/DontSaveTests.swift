import Foundation
import Testing

@testable import FuelCore

// Don't save: this session's sets and skips are taken back, and nothing else. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

@MainActor
private final class StandIn: WorkoutHealth {
    var writes = 0
    func holds(_ id: String) async throws -> Bool { false }
    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool {
        writes += 1
        return true
    }
}

/// The first exercise has no warm-ups and three sets, the first of them done on the phone.
private func madePack() throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.program?.days[0].exercises[0].warmups = []
    pack.program?.days[0].exercises[0].rows = [
        .init(weight: 20, reps: 8, done: true), .init(weight: 20, reps: 8, done: false),
        .init(weight: 20, reps: 8, done: false),
    ]
    pack.program?.days[0].exercises[1].warmups = []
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

    func restart(at date: Date = noon) throws {
        watch = try WatchStore(folder: folder, now: date)
        workout = WorkoutStore(watch: watch, folder: folder)
    }

    func give(_ pack: Pack, at date: Date = noon) throws {
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: date)
        workout.packChanged()
    }

    func start() throws {
        workout.open(try #require(watch.nextWorkout))
        workout.start(now: noon)
    }

    func tick(_ slot: Int, _ set: Int, at seconds: Double, kg: Double = 25) throws {
        try workout.tick(.init(slot: slot, index: set), weight: kg, reps: 6, now: noon + seconds, timeZone: utc)
    }

    func discard(at seconds: Double = 600) throws {
        try workout.discard(now: noon + seconds, timeZone: utc)
    }

    func ids(_ kind: Entry.Kind) -> [String] { watch.stored.map(\.entry).filter { $0.kind == kind }.map(\.id) }

    var taken: [String] { watch.stored.compactMap(\.entry.of) }

    /// The done sets of an exercise, as they show on a workout opened again.
    func done(_ slot: Int) throws -> [Bool] {
        let day = try #require(watch.pack?.program?.days[0])
        let exercise = try #require(day.exercise(slot))
        return watch.lines(exercise, block: "made-up-a", workout: day, held: false).map(\.done)
    }
}

@MainActor
private func withBench(_ body: @MainActor (Bench) async throws -> Void) async throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let bench = try Bench(folder)
    try bench.give(madePack())
    try await body(bench)
}

@MainActor
@Test func dontSaveTakesBackEverySetAndSkipOfThisSessionOnce() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        try bench.tick(0, 2, at: 120)
        try bench.workout.change(.init(slot: 0, index: 2), weight: 27, reps: 5, now: noon + 130, timeZone: utc)
        try bench.workout.skip(1, now: noon + 140, timeZone: utc)
        let sets = bench.ids(.set), skips = bench.ids(.skip)
        #expect(sets.count == 3 && skips.count == 1)
        #expect(bench.workout.takeBackCount == 2)

        let health = StandIn()
        try bench.discard()
        #expect(bench.taken.sorted() == (sets + skips).sorted())
        #expect(bench.workout.session == nil)
        #expect(bench.ids(.workout).isEmpty)
        #expect(try await !bench.workout.save(to: health, now: noon + 700, timeZone: utc))
        #expect(health.writes == 0)
        #expect(try bench.done(0) == [true, false, false])
        #expect(!bench.watch.skipped(try #require(bench.watch.nextWorkout?.exercise(1)), in: bench.watch.nextWorkout!))
        try bench.restart()
        #expect(bench.workout.session == nil)
    }
}

@MainActor
@Test func aSetDoneBeforeStartStaysAsHeLastLeftIt() async throws {
    try await withBench { bench in
        // Changed, and in another workout unticked: neither is taken back.
        for untick in [false, true] {
            try bench.give(madePack())
            try bench.start()
            try bench.workout.change(.init(slot: 0, index: 0), weight: 22, reps: 7, now: noon + 10, timeZone: utc)
            if untick {
                try bench.workout.untick(.init(slot: 0, index: 0), now: noon + 20, timeZone: utc)
                // Ticked again, so newly done, but it was done at Start.
                try bench.tick(0, 0, at: 30)
                try bench.workout.untick(.init(slot: 0, index: 0), now: noon + 40, timeZone: utc)
            }
            #expect(bench.workout.takeBackCount == 0)
            try bench.discard()
            #expect(bench.taken.isEmpty)
            #expect(try bench.done(0) == [!untick, false, false])
        }
    }
}

/// The screen asks before it ends a workout that has something to lose.
@MainActor
@Test func dontSaveAsksWhenSetsAreDoneEvenIfNoneWouldBeTakenBack() async throws {
    try await withBench { bench in
        // Ticked on the iPhone before Start.
        try bench.start()
        #expect(bench.workout.takeBackCount == 0 && bench.workout.dontSaveAsks)

        // Ticked on the iPhone while he trains.
        var pack = try madePack()
        pack.program?.days[0].exercises[0].rows[0].done = false
        bench.workout.end()
        try bench.give(pack)
        try bench.start()
        #expect(!bench.workout.dontSaveAsks)
        pack.program?.days[0].exercises[0].rows[1].done = true
        try bench.give(pack)
        #expect(bench.workout.takeBackCount == 0 && bench.workout.dontSaveAsks)

        // A skip alone is nothing to lose.
        pack.program?.days[0].exercises[0].rows[1].done = false
        try bench.give(pack)
        try bench.workout.skip(1, now: noon + 10, timeZone: utc)
        #expect(!bench.workout.dontSaveAsks)
    }
}

@MainActor
@Test func theFirstTickIsAlsoTheStart() async throws {
    try await withBench { bench in
        bench.workout.open(try #require(bench.watch.nextWorkout))
        try bench.tick(0, 1, at: 0)
        #expect(bench.workout.takeBackCount == 1)
        try bench.discard()
        #expect(bench.taken == bench.ids(.set))
    }
}

@MainActor
@Test func aSetUntickedIsNotCountedAndItsNumbersStillGo() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        try bench.workout.untick(.init(slot: 0, index: 1), now: noon + 70, timeZone: utc)
        #expect(bench.workout.takeBackCount == 0)
        try bench.discard()
        #expect(bench.taken == bench.ids(.set))
    }
}

/// With flow 2: sets opened from the Workout screen, changed and undone.
@MainActor
@Test func aSetChangedOrUndoneOnTheWatchIsTakenBackOnlyIfItWasTickedHere() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        try bench.tick(0, 2, at: 120)
        let exercise = try #require(bench.workout.workout?.exercise(0))
        // The change screen opens from each done set: the one done on the phone, and the two ticked here.
        let steps = bench.workout.sets(exercise).compactMap(\.change)
        #expect(steps.map(\.index) == [0, 1, 2])
        for (number, step) in steps.enumerated() {
            try bench.workout.change(step, weight: 22, reps: 7, now: noon + 130 + Double(number), timeZone: utc)
        }
        // "Undo set", then ticked and undone again.
        try bench.workout.untick(steps[2], now: noon + 140, timeZone: utc)
        try bench.tick(0, 2, at: 150)
        try bench.workout.untick(steps[2], now: noon + 160, timeZone: utc)
        #expect(bench.workout.takeBackCount == 1)

        let here = bench.watch.stored.map(\.entry).filter { $0.kind == .set && $0.key?.set != 0 }.map(\.id)
        try bench.discard()
        #expect(bench.taken.sorted() == here.sorted())
        #expect(try bench.done(0) == [true, false, false])
    }
}

@MainActor
@Test func aSkipAlreadyUndoneNeedsNoSecondUndo() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.workout.skip(1, now: noon + 10, timeZone: utc)
        try bench.workout.undoSkip(1, now: noon + 20, timeZone: utc)
        try bench.discard()
        #expect(bench.taken == bench.ids(.skip))
    }
}

@MainActor
@Test func aStopInTheMiddleOfDontSaveFinishesOnTheNextOpen() async throws {
    // Stopped after the note, and after the undos with the workout still on disk.
    for undosWritten in [false, true] {
        try await withBench { bench in
            try bench.start()
            try bench.tick(0, 1, at: 60)
            try bench.tick(0, 2, at: 120)
            let file = bench.folder.appending(path: WorkoutStore.file)
            try bench.workout.noteDiscard()
            let noted = try Data(contentsOf: file)
            if undosWritten {
                try bench.discard()
                try noted.write(to: file)
            }
            try bench.restart(at: noon + 900)
            #expect(bench.workout.session == nil)
            #expect(!FileManager.default.fileExists(atPath: file.path))
            #expect(bench.taken.sorted() == bench.ids(.set).sorted())
            #expect(try bench.done(0) == [true, false, false])
        }
    }
}

@MainActor
@Test func whenTheUndosCannotBeSavedNothingIsDeleted() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        let entries = bench.folder.appending(path: WatchStore.entriesFile)
        let aside = bench.folder.appending(path: "aside")
        try FileManager.default.moveItem(at: entries, to: aside)
        try FileManager.default.createDirectory(at: entries.appending(path: "x"), withIntermediateDirectories: true)
        #expect(throws: (any Error).self) { try bench.discard() }
        #expect(bench.workout.session != nil && bench.workout.session?.discarding == nil)
        #expect(bench.taken.isEmpty)
        try FileManager.default.removeItem(at: entries)
        try FileManager.default.moveItem(at: aside, to: entries)

        try bench.restart()
        #expect(bench.workout.takeBackCount == 1)
        try bench.discard()
        #expect(bench.taken == bench.ids(.set))
    }
}

@MainActor
@Test func setsTheWatchNoLongerKeepsAreStillTakenBack() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        let id = try #require(bench.ids(.set).first)
        var pack = try madePack()
        pack.added = [id]
        pack.program?.days[0].exercises[0].rows[1].done = true
        try bench.give(pack, at: noon + 90)

        // Three days on, the phone has the set and the watch has let go of its entry.
        let later = noon + 3 * 86_400
        try bench.restart(at: later)
        #expect(bench.watch.stored.isEmpty)
        #expect(bench.workout.takeBackCount == 1)
        try bench.workout.discard(now: later, timeZone: utc)
        #expect(bench.taken == [id])
    }
}

@MainActor
@Test func theUndoIsLaterThanTheSetAlsoWhenTheClockWasSetBack() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        try bench.workout.discard(now: noon - 3600, timeZone: utc)
        let entries = bench.watch.stored.map(\.entry)
        #expect(entries.map(\.kind) == [.set, .undo])
        #expect(entries[1].at == entries[0].at + 1)
    }
}

/// `workout.json` as an app from before Don't save wrote it: neither list is in it.
@MainActor
@Test func aWorkoutStartedByAnOlderAppGoesOnAndCanBeDiscarded() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, 1, at: 60)
        let file = bench.folder.appending(path: WorkoutStore.file)
        var json = try #require(try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        json["doneAtStart"] = nil
        json["made"] = nil
        try JSONSerialization.data(withJSONObject: json).write(to: file)

        try bench.restart()
        #expect(bench.workout.session?.doneAtStart?.map(\.set) == [0])
        // The set done on the phone before Start is changed after the update, and still stays.
        try bench.workout.change(.init(slot: 0, index: 0), weight: 22, reps: 7, now: noon + 70, timeZone: utc)
        #expect(bench.workout.takeBackCount == 1)
        try bench.discard()
        #expect(bench.taken == [bench.ids(.set)[0]])
    }
}
