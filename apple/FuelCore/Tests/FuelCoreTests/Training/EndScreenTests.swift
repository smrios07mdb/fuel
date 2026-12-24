import Foundation
import Testing

@testable import FuelCore

// The end screen's time, a pack that clears the sets under it, and Start after it. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

@MainActor
private final class StandIn: WorkoutHealth {
    var writes = 0
    var ends: [Date] = []
    /// Holds the write until the test lets it go.
    var heldUp = false
    var fails = false

    func holds(_ id: String) async throws -> Bool { false }
    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool {
        writes += 1
        while heldUp { await Task.yield() }
        if fails { throw CancellationError() }
        ends.append(end)
        return true
    }
}

/// The first exercise has no warm-ups and three sets, with `done` of them ticked on the phone.
private func madePack(done: Int = 0) throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.program?.days[0].exercises[0].warmups = []
    pack.program?.days[0].exercises[0].rows = (0..<3).map { .init(weight: 20, reps: 8, done: $0 < done) }
    pack.program?.days[0].exercises[1].warmups = []
    for index in pack.program!.days[0].exercises[1].rows.indices {
        pack.program?.days[0].exercises[1].rows[index].done = false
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

    func restart(at date: Date = noon) throws {
        watch = try WatchStore(folder: folder, now: date)
        workout = WorkoutStore(watch: watch, folder: folder)
    }

    /// True when the pack ended the workout.
    @discardableResult
    func give(_ pack: Pack, at seconds: Double = 0) throws -> Bool {
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon + seconds)
        return workout.packChanged(now: noon + seconds, timeZone: utc)
    }

    /// The phone has every entry, and shows `done` sets of the first exercise as ticked.
    @discardableResult
    func phoneHas(done: Int, at seconds: Double = 900) throws -> Bool {
        var pack = try madePack(done: done)
        pack.added = watch.stored.map(\.entry.id)
        return try give(pack, at: seconds)
    }

    func start() throws {
        workout.open(try #require(watch.nextWorkout))
        workout.start(now: noon)
    }

    func tick(_ set: Int, at seconds: Double) throws {
        try workout.tick(.init(slot: 0, index: set), weight: 25, reps: 6, now: noon + seconds, timeZone: utc)
    }

    func end(at seconds: Double) { workout.openEndScreen(now: noon + seconds) }

    func minutes(at seconds: Double) -> Int? { workout.summary(now: noon + seconds)?.minutes }

    var workouts: Int { watch.stored.count { $0.entry.kind == .workout } }
}

@MainActor
private func withBench(done: Int = 0, _ body: @MainActor (Bench) async throws -> Void) async throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let bench = try Bench(folder)
    try bench.give(madePack(done: done))
    try await body(bench)
}

@MainActor
@Test func theLengthStaysOnTheEndScreenAndRunsOnAfterGoingBack() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 300)
        #expect(bench.minutes(at: 1200) == 20)
        bench.end(at: 600)
        #expect(bench.minutes(at: 1800) == 10)
        // "Keep" on Don't save shows the screen again.
        bench.end(at: 900)
        #expect(bench.minutes(at: 1800) == 10)
        try bench.restart()
        #expect(bench.workout.endScreenOpen)
        #expect(bench.minutes(at: 1800) == 10)

        bench.workout.closeEndScreen()
        #expect(!bench.workout.endScreenOpen)
        #expect(bench.minutes(at: 1800) == 30)
        try bench.restart()
        #expect(!bench.workout.endScreenOpen)
        bench.end(at: 1800)
        #expect(bench.minutes(at: 3000) == 30)
    }
}

@MainActor
@Test func saveUsesTheEndThatShowed() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 300)
        bench.end(at: 600)
        let health = StandIn()
        #expect(try await bench.workout.save(to: health, now: noon + 1800, timeZone: utc))
        #expect(health.ends == [noon + 600])
        let entry = try #require(bench.watch.waiting.last)
        #expect(entry.kind == .workout && entry.end == (noon + 600).milliseconds)
    }
}

@MainActor
@Test func theFourHourRuleStillEndsItAtTheLastSet() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 1200)
        // Opened long after he forgot to end it.
        bench.end(at: 5 * 3600)
        #expect(bench.minutes(at: 5 * 3600) == 20)
        bench.workout.closeEndScreen()

        // Opened in time, and saved the next day.
        bench.end(at: 1800)
        #expect(bench.minutes(at: 3600) == 30)
        #expect(bench.minutes(at: 20 * 3600) == 20)
        let health = StandIn()
        #expect(try await bench.workout.save(to: health, now: noon + 20 * 3600, timeZone: utc))
        #expect(health.ends == [noon + 1200])
    }
}

@MainActor
@Test func aPackThatClearsTheSetsOnTheEndScreenEndsItWithNothingKept() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 60)
        try bench.tick(1, at: 120)
        bench.end(at: 180)
        #expect(try !bench.phoneHas(done: 2))
        // Unticked on the iPhone one by one: it ends with the last.
        #expect(try !bench.phoneHas(done: 1))
        #expect(bench.workout.endScreenOpen)
        let sets = bench.watch.stored.map(\.entry).filter { $0.kind == .set }.map(\.id)
        #expect(try bench.phoneHas(done: 0, at: 900))

        #expect(bench.workout.session == nil)
        #expect(bench.workouts == 0)
        #expect(bench.watch.stored.compactMap(\.entry.of).sorted() == sets.sorted())
        let health = StandIn()
        #expect(try await !bench.workout.save(to: health, now: noon + 901, timeZone: utc))
        #expect(health.writes == 0)
        // Back on Train, Start waits a second, as after a tap.
        #expect(!bench.workout.takesStart(now: noon + 900.5))
        #expect(bench.workout.takesStart(now: noon + 901))
        try bench.restart()
        #expect(bench.workout.session == nil)
    }
}

/// Such as a workout ticked on the iPhone and only ended on the watch.
@MainActor
@Test func clearingSetsDoneBeforeStartEndsItToo() async throws {
    try await withBench(done: 2) { bench in
        try bench.start()
        bench.end(at: 180)
        #expect(try bench.phoneHas(done: 0))
        #expect(bench.workout.session == nil)
        #expect(bench.watch.stored.isEmpty)
    }
}

/// The app was stopped after it kept the pack and before it acted on it.
@MainActor
@Test func aPackKeptJustBeforeAStopEndsItAtTheNextOpen() async throws {
    try await withBench(done: 2) { bench in
        try bench.start()
        bench.end(at: 180)
        try bench.watch.receive(.pack(JSONEncoder().encode(madePack())), now: noon + 200)
        try bench.restart()
        #expect(bench.workout.session == nil)
        #expect(bench.workouts == 0)
    }
}

@MainActor
@Test func theSamePackDoesNotEndAWorkoutWithNoEndScreen() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 60)
        #expect(try !bench.phoneHas(done: 1))
        #expect(try !bench.phoneHas(done: 0))
        #expect(bench.workout.session != nil && bench.workout.count.done == 0)
        // Nor one that went back from it.
        #expect(try !bench.phoneHas(done: 1))
        bench.end(at: 180)
        bench.workout.closeEndScreen()
        #expect(try !bench.phoneHas(done: 0))
        #expect(bench.workout.session != nil)
    }
}

@MainActor
@Test func theEndScreenWithNoSetsStays() async throws {
    try await withBench { bench in
        try bench.start()
        bench.end(at: 60)
        #expect(try !bench.phoneHas(done: 0))
        #expect(bench.workout.endScreenOpen)
        // Ticked on the iPhone while it shows, and taken back again.
        #expect(try !bench.phoneHas(done: 1))
        #expect(try bench.phoneHas(done: 0))
        #expect(bench.workout.session == nil)
    }
}

@MainActor
@Test(arguments: [false, true]) func aStartedSaveIsNotEndedByAPack(fails: Bool) async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 60)
        bench.end(at: 120)
        #expect(try !bench.phoneHas(done: 1))
        let health = StandIn()
        (health.heldUp, health.fails) = (true, fails)
        let save = Task { @MainActor in try await bench.workout.save(to: health, now: noon + 600, timeZone: utc) }
        while health.writes == 0 { await Task.yield() }
        #expect(try !bench.phoneHas(done: 0))
        health.heldUp = false
        _ = await save.result
        // One that failed is kept, to try again.
        #expect(try !bench.phoneHas(done: 0, at: 1000))
        #expect((bench.workout.session != nil) == fails)
        #expect(bench.workouts == (fails ? 0 : 1))
    }
}

/// The watch's copy of a day the pack no longer has may not show what it logged, once the entries are gone.
@MainActor
@Test func aDayThePackNoLongerHasIsNotEnded() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 60)
        bench.end(at: 120)
        var other = try madePack()
        other.program?.days.removeFirst()
        other.added = bench.watch.stored.map(\.entry.id)
        // Three days on, the watch has dropped the set the iPhone confirmed.
        #expect(try !bench.give(other, at: 3 * 86_400))
        #expect(bench.watch.stored.isEmpty && bench.workout.count.done == 0)
        #expect(bench.workout.session != nil)
    }
}

@MainActor
@Test func aWorkoutStoredWithNoEndScreenOpens() async throws {
    try await withBench { bench in
        try bench.start()
        try bench.tick(0, at: 60)
        bench.end(at: 120)
        let file = bench.folder.appending(path: WorkoutStore.file)
        var json = try #require(try JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        #expect(json.removeValue(forKey: "endScreen") != nil)
        try JSONSerialization.data(withJSONObject: json).write(to: file)
        try bench.restart()
        #expect(bench.workout.session != nil && !bench.workout.endScreenOpen)
        #expect(bench.minutes(at: 1200) == 20)
    }
}

@MainActor
@Test func startWaitsASecondAfterAWorkout() async throws {
    try await withBench { bench in
        #expect(bench.workout.takesStart(now: noon))
        bench.workout.leftWorkout(now: noon)
        #expect(!bench.workout.takesStart(now: noon))
        #expect(!bench.workout.takesStart(now: noon + 0.9))
        #expect(bench.workout.takesStart(now: noon + 1))
        // A clock set back does not lock it.
        #expect(bench.workout.takesStart(now: noon - 3600))
    }
}
