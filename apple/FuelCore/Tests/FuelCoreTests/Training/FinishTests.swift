import Foundation
import Testing

@testable import FuelCore

// The rest timer, and the save at the end: one workout in Health and one for the phone. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private struct Stop: Error {}

@MainActor
private final class StandIn: WorkoutHealth {
    var allowed = true
    var held: [String] = []
    var ends: [Date] = []
    /// Stops before the write, or after it but before the answer.
    var failBefore = false
    var failAfter = false
    /// Holds the write until the test lets it go, so that another save surely comes in between.
    var heldUp = false
    var writes = 0

    func holds(_ id: String) async throws -> Bool { held.contains(id) }

    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool {
        guard allowed else { return false }
        writes += 1
        while heldUp { await Task.yield() }
        if failBefore { throw Stop() }
        held.append(id)
        ends.append(end)
        if failAfter { throw Stop() }
        return true
    }
}

private func pack() throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.program?.days[0].exercises[0].rows[0].done = false
    return pack
}

/// A folder with the pack in it, and a way to start the app on it.
@MainActor
private func withFolder(_ body: @MainActor (URL, @MainActor () throws -> WorkoutStore) async throws -> Void) async throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let start = { @MainActor in WorkoutStore(watch: try WatchStore(folder: folder, now: noon), folder: folder) }
    try start().watch.receive(.pack(JSONEncoder().encode(pack())), now: noon)
    try await body(folder, start)
}

private func tick(_ store: WorkoutStore, at seconds: Double) throws {
    let step = try #require(store.session?.place)
    try store.tick(step, weight: 20, reps: 8, now: noon + seconds, timeZone: utc)
}

private func opened(_ store: WorkoutStore) throws -> WorkoutStore {
    store.open(try #require(store.watch.nextWorkout))
    return store
}

@MainActor
@Test func theRestStartsAfterEachTickWithThePacksTimeAndCountsFromTheClock() async throws {
    try await withFolder { _, start in
        var store = try opened(start())
        try tick(store, at: 0)  // warm-up 1, then warm-up 2
        #expect(store.session?.rest?.total == 35)
        try tick(store, at: 100)  // warm-up 2, then the first set
        #expect(store.session?.rest?.total == 55)
        try tick(store, at: 200)
        #expect(store.session?.rest?.total == 105)

        // The app starts again 40 seconds into the rest.
        store = try start()
        #expect(store.session?.rest?.left(noon + 240) == 65)
        store.addRest(15, now: noon + 240)
        #expect(store.session?.rest?.left(noon + 240) == 80)
        #expect(store.session?.rest?.total == 120)
        store.addRest(-15, now: noon + 240)
        #expect(store.session?.rest?.left(noon + 240.5) == 65)
        #expect(store.session?.rest?.left(noon + 9000) == 0)
        store.endRest()
        #expect(try start().session?.rest == nil)
        #expect(Rest.clock(84) == "1:24")
    }
}

@MainActor
@Test func theRestKeepsItsTimeAcrossAChangeAndAnUndo() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.skipWarmup(0)
        #expect(store.session?.rest == nil)
        try tick(store, at: 0)
        let rest = try #require(store.session?.rest)
        try store.change(.init(slot: 0, index: 0), weight: 21, reps: 7, now: noon + 5, timeZone: utc)
        #expect(store.session?.rest == rest)
        #expect(store.restedSet?.step == .init(slot: 0, index: 0))
        try store.untick(.init(slot: 0, index: 0), now: noon + 6, timeZone: utc)
        #expect(store.session?.rest == rest)
        #expect(store.session?.rest?.left(noon + 6) == 99)
        // The set is to do again: there is nothing logged to change.
        #expect(store.session?.place == .init(slot: 0, index: 0))
        #expect(store.restedSet == nil)
    }
}

@MainActor
@Test func aSupersetRestsOnlyAfterTheRoundAndTheLastSetNotAtAll() async throws {
    try await withFolder { _, start in
        let store = try start()
        var made = try pack()
        for index in 0..<2 {
            made.program!.days[0].exercises[index].superset = "a"
            made.program!.days[0].exercises[index].warmups = []
            made.program!.days[0].exercises[index].rows = Array(repeating: .init(weight: 20, reps: 8, done: false), count: 2)
        }
        try store.watch.receive(.pack(JSONEncoder().encode(made)), now: noon)
        _ = try opened(store)
        var rests: [Int?] = []
        for number in 0..<4 {
            try tick(store, at: Double(number) * 100)
            rests.append(store.session?.rest?.total)
        }
        #expect(rests == [nil, 90, nil, nil])
        #expect(store.session?.place == nil)
    }
}

@MainActor
@Test func savingWritesOneWorkoutAndTellsThePhoneHealthHasIt() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.start(now: noon)
        for number in 0..<3 { try tick(store, at: Double(number) * 60) }
        #expect(store.summary(now: noon + 1800) == WorkoutSummary(name: "Kitchen day", minutes: 30, done: 1, planned: 5))
        let health = StandIn()
        #expect(try await store.save(to: health, now: noon + 1800, timeZone: utc))
        #expect(health.held.count == 1)
        let entry = try #require(store.watch.waiting.last)
        #expect(entry.kind == .workout && entry.health == true)
        #expect(entry.start == noon.milliseconds && entry.end == (noon + 1800).milliseconds)
        #expect(entry.key == Entry.Key(block: "made-up-a", cycle: 0, day: 0))
        #expect(entry.id.wholeMatch(of: /[a-z0-9]{32}/) != nil)
        // A second tap on Save, and a restart, find nothing left to save.
        #expect(try await !store.save(to: health, now: noon + 1801, timeZone: utc))
        #expect(try start().session == nil)
        #expect(health.held.count == 1)
        #expect(store.watch.waiting.count(where: { $0.kind == .workout }) == 1)
    }
}

@MainActor
@Test func aStopAnywhereInTheSaveStillEndsWithOne() async throws {
    // 0: before Health wrote. 1: after it wrote, before it said so. 2: the entry could not be saved.
    // 3: the entry was saved, and the workout file was still there.
    for stop in 0..<4 {
        try await withFolder { folder, start in
            var store = try opened(start())
            store.skipWarmup(0)
            try tick(store, at: 0)
            let health = StandIn()
            (health.failBefore, health.failAfter) = (stop == 0, stop == 1)
            let entries = folder.appending(path: WatchStore.entriesFile)
            let aside = folder.appending(path: "aside")
            let file = folder.appending(path: WorkoutStore.file)
            if stop == 2 {
                try FileManager.default.moveItem(at: entries, to: aside)
                try FileManager.default.createDirectory(
                    at: entries.appending(path: "x"), withIntermediateDirectories: true)
            }
            if stop < 3 {
                await #expect(throws: (any Error).self) {
                    try await store.save(to: health, now: noon + 600, timeZone: utc)
                }
            } else {
                await #expect(throws: (any Error).self) {
                    health.failAfter = true
                    try await store.save(to: health, now: noon + 600, timeZone: utc)
                }
                let left = try Data(contentsOf: file)
                try await store.save(to: health, now: noon + 600, timeZone: utc)
                try left.write(to: file)
            }
            if stop == 2 {
                try FileManager.default.removeItem(at: entries)
                try FileManager.default.moveItem(at: aside, to: entries)
            }
            (health.failBefore, health.failAfter) = (false, false)

            store = try start()
            #expect(store.session?.saving != nil)
            #expect(try await store.save(to: health, now: noon + 4000, timeZone: utc))
            #expect(health.held.count == 1)
            #expect(health.ends == [noon + 600])
            let saved = store.watch.waiting.filter { $0.kind == .workout }
            #expect(saved.count == 1 && saved[0].health == true)
            #expect(store.watch.waiting.count(where: { $0.kind == .set }) == 1)
        }
    }
}

@MainActor
@Test func withHealthRefusedTheWorkoutIsSavedAndLeftToThePhone() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.skipWarmup(0)
        try tick(store, at: 0)
        let health = StandIn()
        health.allowed = false
        #expect(try await !store.save(to: health, now: noon + 600, timeZone: utc))
        let entry = try #require(store.watch.waiting.last)
        #expect(entry.kind == .workout && entry.health == nil)
    }
}

@MainActor
@Test func aHealthThatKeepsFailingDoesNotHoldTheWorkout() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.skipWarmup(0)
        try tick(store, at: 0)
        let health = StandIn()
        health.failBefore = true
        await #expect(throws: (any Error).self) { try await store.save(to: health, now: noon + 600, timeZone: utc) }
        #expect(try await !store.save(to: health, skipHealth: true, now: noon + 900, timeZone: utc))
        #expect(store.watch.waiting.last?.end == (noon + 600).milliseconds)
        #expect(store.watch.waiting.count(where: { $0.kind == .set }) == 1)
    }
}

@MainActor
@Test func theRestNamesTheNextSet() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        try tick(store, at: 0)
        #expect(store.nextWords?.name == "warm-up 2" && store.nextWords?.amount == "15 × 3")
        try tick(store, at: 1)
        try tick(store, at: 2)
        #expect(store.nextWords?.name == "set 2" && store.nextWords?.amount == "8 reps")
        try store.skip(0, now: noon, timeZone: utc)
        #expect(store.nextWords?.name == "Teapot row")
    }
}

@MainActor
@Test func aWorkoutLeftOpenEndsAtItsLastSet() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.start(now: noon)
        store.skipWarmup(0)
        try tick(store, at: 1200)
        #expect(store.summary(now: noon + 1200 + 3 * 3600)?.minutes == 200)
        #expect(store.summary(now: noon + 20 * 3600)?.minutes == 20)
    }
}

@MainActor
@Test func aSetCorrectedTheNextDayLeavesTheEndAtTheLastTick() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.start(now: noon)
        store.skipWarmup(0)
        try tick(store, at: 1200)
        let later = noon + 20 * 3600
        try store.change(.init(slot: 0, index: 0), weight: 21, reps: 7, now: later, timeZone: utc)
        // The set screen can tick a set that is done already: that set is not newly done.
        try store.tick(.init(slot: 0, index: 0), weight: 22, reps: 6, now: later + 1, timeZone: utc)
        #expect(store.summary(now: later + 60)?.minutes == 20)
        let health = StandIn()
        #expect(try await store.save(to: health, now: later + 60, timeZone: utc))
        #expect(health.ends == [noon + 1200])
        #expect(store.watch.waiting.last?.end == (noon + 1200).milliseconds)
    }
}

@MainActor
@Test(arguments: [false, true]) func twoSavesAtOnceAreOne(fails: Bool) async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.skipWarmup(0)
        try tick(store, at: 0)
        let health = StandIn()
        (health.heldUp, health.failBefore) = (true, fails)
        let first = Task { @MainActor in try await store.save(to: health, now: noon + 600, timeZone: utc) }
        while health.writes == 0 { await Task.yield() }
        // Save without, tapped while the first save still waits on Health.
        var called = false
        let second = Task { @MainActor in
            called = true
            return try await store.save(to: health, skipHealth: true, now: noon + 601, timeZone: utc)
        }
        // Both are on the main actor, so once the second has called, it is waiting inside the save.
        while !called { await Task.yield() }
        health.heldUp = false
        let results = [await first.result, await second.result].map { try? $0.get() }
        #expect(health.writes == 1)
        #expect(results == (fails ? [nil, nil] : [true, true]))
        #expect(store.watch.waiting.filter { $0.kind == .workout }.map(\.health) == (fails ? [] : [true]))
        // After one that failed, the next one runs.
        if fails {
            health.failBefore = false
            #expect(try await store.save(to: health, now: noon + 602, timeZone: utc))
            #expect(health.held.count == 1)
        }
    }
}

@MainActor
@Test func aWorkoutLeftOpenForDaysStillEndsAtItsLastSet() async throws {
    try await withFolder { folder, start in
        var store = try opened(start())
        store.start(now: noon)
        store.skipWarmup(0)
        try tick(store, at: 1200)
        var made = try pack()
        made.added = store.watch.waiting.map(\.id)
        try store.watch.receive(.pack(JSONEncoder().encode(made)), now: noon + 1300)

        // Three days on, the watch no longer keeps the set: the phone has it.
        let later = noon + 3 * 86_400
        store = WorkoutStore(watch: try WatchStore(folder: folder, now: later), folder: folder)
        #expect(store.watch.stored.isEmpty)
        #expect(store.summary(now: later)?.minutes == 20)
        let health = StandIn()
        #expect(try await store.save(to: health, now: later, timeZone: utc))
        #expect(health.ends == [noon + 1200])
        #expect(store.watch.waiting.last?.end == (noon + 1200).milliseconds)
    }
}

@MainActor
@Test func skippingTheLastExerciseEndsTheRest() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        store.skipWarmup(0)
        try store.skip(1, now: noon, timeZone: utc)
        store.go(toSlot: 0)
        try tick(store, at: 0)
        #expect(store.session?.rest != nil)
        try store.skip(0, now: noon + 1, timeZone: utc)
        #expect(store.session?.place == nil && store.session?.rest == nil)
    }
}

private func saveFixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

/// An entry as JSON without its id, which is new each time.
private func plain(_ data: Data) throws -> [NSDictionary] {
    let all = try #require(JSONSerialization.jsonObject(with: data) as? [[String: Any]])
    return all.map { $0.filter { $0.key != "id" } as NSDictionary }
}

/// docs/watch-sync.md, "When a workout is done", both ways. `saved-early.json` is what the watch sends for this
/// Save and `pack-saved.json` what the page sends once it has added it: test/data.test.mjs adds the one and writes
/// the other.
@MainActor
@Test func aSaveWithSetsLeftLeavesBothSidesOnTheSameNextWorkout() async throws {
    try await withFolder { _, start in
        let store = try opened(start())
        for index in 0..<4 { try tick(store, at: Double(index) * 100) }  // 2 warm-ups, then 2 of the 5 sets
        #expect(try await store.save(to: StandIn(), now: noon + 600, timeZone: utc))
        let watch = store.watch
        let sent = try JSONEncoder().encode(watch.waiting)
        #expect(try plain(sent) == plain(saveFixture("saved-early")))
        #expect(watch.nextWorkout?.day == 1)  // before the phone has it

        var after = try JSONDecoder().decode(Pack.self, from: saveFixture("pack-saved"))
        after.added = watch.waiting.map(\.id)
        try watch.receive(.pack(JSONEncoder().encode(after)), now: noon + 700)
        #expect(watch.waiting.isEmpty)
        let program = try #require(after.program)
        #expect(program.next.cycle == 0 && program.next.day == 1)
        #expect(watch.nextWorkout?.cycle == 0 && watch.nextWorkout?.day == 1)

        // The sets left are neither done nor skipped, and the day can still be opened.
        let saved = try #require(store.days.first)
        #expect(saved.saved == true)
        #expect(saved.exercises.map { watch.done($0, in: saved).count } == [2, 0])
        #expect(!saved.exercises.contains { watch.skipped($0, in: saved) })

        // Taking a set of it back does not reopen it, and neither does running out of later days.
        var unset = Entry(.unset, at: noon + 800, timeZone: utc, id: "later")
        unset.key = Entry.Key(
            block: "made-up-a", cycle: 0, day: 0, slot: 0, set: 0, exercise: "wobble-press")
        try watch.log(unset)
        #expect(watch.nextWorkout?.day == 1)
        for (index, day) in store.days.dropFirst().enumerated() {
            var entry = Entry(.workout, at: noon + 900, timeZone: utc, id: "rest\(index)")
            entry.key = Entry.Key(block: "made-up-a", cycle: day.cycle, day: day.day)
            try watch.log(entry)
        }
        #expect(watch.nextWorkout == nil)
    }
}
