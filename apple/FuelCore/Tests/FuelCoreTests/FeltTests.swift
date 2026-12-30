import Foundation
import Testing

@testable import FuelCore

// After lifting, on the watch's end: the clock difference, the `felt` entry and the pack's answers
// (`docs/watch-sync.md`). `felt-entries.json` and `pack-felt.json` are read by test/data.test.mjs too.
// All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Where the fixtures' workout was done: nine hours ahead of UTC.
private let tokyo = TimeZone(identifier: "Asia/Tokyo")!
private let dayOne = Entry.Key(block: "made-up-a", cycle: 0, day: 0)

/// Milliseconds since 1970, as the fixtures write a time.
private func moment(_ milliseconds: Int64) -> Date { Date(timeIntervalSince1970: Double(milliseconds) / 1000) }

/// 13:00 UTC on 2030-01-01: the fixtures' first set.
private let first = moment(1_893_502_800_000)

private func fixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func madePack(_ name: String = "pack", added: [String] = []) throws -> Pack {
    var pack = try JSONDecoder().decode(Pack.self, from: fixture(name))
    pack.added = added
    pack.program?.days[0].exercises[0].rows[0].done = false
    return pack
}

private func give(_ watch: WatchStore, _ pack: Pack) throws {
    try watch.receive(.pack(JSONEncoder().encode(pack)), now: first)
}

private func object(_ entry: Entry) throws -> [String: Any] {
    try #require(JSONSerialization.jsonObject(with: entry.data()) as? [String: Any])
}

/// Without the ids, which the watch makes anew each time.
private func unnamed(_ entries: [[String: Any]]) -> [NSDictionary] {
    entries.map { $0.filter { $0.key != "id" } as NSDictionary }
}

/// The entries of `felt-entries.json`, waiting on a watch.
private func holdFixtureEntries(in folder: URL) throws {
    let all = try #require(JSONSerialization.jsonObject(with: fixture("felt-entries")) as? [[String: Any]])
    try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    try JSONSerialization.data(withJSONObject: all.map { ["entry": $0, "confirmed": false] })
        .write(to: folder.appending(path: WatchStore.entriesFile))
}

@MainActor
private final class StandIn: WorkoutHealth {
    func holds(_ id: String) async throws -> Bool { false }
    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool { true }
}

private final class Sent: EntryTransport {
    let ready = true
    let queued: Set<String> = []
    var versions: [String: Int] = [:]

    func send(_ message: [String: Any], id: String) { versions[id] = message["version"] as? Int }
}

/// A folder for a watch, and a way to start the app on it. Removed after the test.
@MainActor
private func withFolder(_ body: @MainActor (URL, @MainActor () throws -> WorkoutStore) async throws -> Void) async throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let start = { @MainActor in WorkoutStore(watch: try WatchStore(folder: folder, now: first), folder: folder) }
    try await body(folder, start)
}

private func opened(_ store: WorkoutStore) throws -> WorkoutStore {
    store.open(try #require(store.watch.nextWorkout))
    return store
}

@MainActor
@Test func aWorkoutStartedInAnotherTimeZoneAndItsAnswersAreWrittenAsThePageReadsThem() async throws {
    try await withFolder { _, start in
        try give(start().watch, madePack())
        var store = try opened(start())
        try store.tick(WorkoutStep(slot: 0, index: 0), weight: 11.34, reps: 9, now: first, timeZone: tokyo)

        // The app starts again and the clock has moved since: the offset is the one noted at the start.
        store = try start()
        let bogota = try #require(TimeZone(identifier: "America/Bogota"))
        try await store.save(to: StandIn(), now: moment(1_893_504_600_000), timeZone: bogota)

        let watch = store.watch
        try watch.answer(dayOne, effort: 7, caffeine: false, now: moment(1_893_504_660_000), timeZone: tokyo)
        // Only the effort is changed, so only the effort is sent.
        try watch.answer(dayOne, effort: 6, caffeine: false, now: moment(1_893_504_900_000), timeZone: tokyo)

        let expected = try #require(JSONSerialization.jsonObject(with: fixture("felt-entries")) as? [[String: Any]])
        #expect(try unnamed(watch.waiting.map(object)) == unnamed(expected))

        let sent = Sent()
        WatchSender(store: watch, transport: sent).flush(now: first)
        #expect(watch.waiting.map { sent.versions[$0.id] } == [1, 1, 2, 2])
    }
}

@MainActor
@Test(arguments: [("America/Bogota", -300), ("Asia/Kolkata", 330), ("UTC", 0), ("Pacific/Auckland", 780)])
func startNotesHowFarTheClockIsFromUTC(zone: String, minutes: Int) async throws {
    try await withFolder { _, start in
        try give(start().watch, madePack())
        let store = try opened(start())
        let there = try #require(TimeZone(identifier: zone))
        store.start(now: first, timeZone: there)
        // A second Start, and a tick from somewhere else, change nothing.
        store.start(now: first + 60, timeZone: tokyo)
        try store.tick(WorkoutStep(slot: 0, index: 0), weight: 20, reps: 8, now: first + 120, timeZone: tokyo)
        try await store.save(to: StandIn(), now: first + 180, timeZone: utc)
        #expect(store.watch.waiting.last?.offset == minutes)
    }
}

@MainActor
@Test func aWorkoutStartedByAnOlderAppSendsNoClockDifference() async throws {
    try await withFolder { folder, start in
        try give(start().watch, madePack())
        try opened(start()).start(now: first, timeZone: tokyo)
        let file = folder.appending(path: WorkoutStore.file)
        var kept = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        #expect(kept["offset"] as? Int == 540)
        kept["offset"] = nil
        try JSONSerialization.data(withJSONObject: kept).write(to: file)

        let store = try start()
        try await store.save(to: StandIn(), now: first + 60, timeZone: tokyo)
        let entry = try #require(store.watch.waiting.last)
        #expect(entry.kind == .workout)
        #expect(try object(entry)["offset"] == nil)
    }
}

@Test func thePackCarriesTheAnswersAndTheLastCaffeine() throws {
    let pack = try JSONDecoder().decode(Pack.self, from: fixture("pack-felt"))
    let days = try #require(pack.program?.days)
    #expect(days.map(\.felt) == [Pack.Felt(effort: 6, caffeine: false), nil, nil, nil])
    #expect(pack.caffeineLast == false)

    // A pack from before the answers, as an older phone app sends it.
    let older = try JSONDecoder().decode(Pack.self, from: fixture("pack"))
    #expect(older.program?.days.allSatisfy { $0.felt == nil } == true)
    #expect(older.caffeineLast == nil)
}

@MainActor
@Test func waitingAnswersShowUntilThePackConfirmsThem() async throws {
    try await withFolder { folder, start in
        try holdFixtureEntries(in: folder)
        let watch = try start().watch
        // Before any pack, and over one from before these entries.
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 6, caffeine: false))
        #expect(watch.caffeineLast == false)
        try give(watch, madePack())
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 6, caffeine: false))

        try give(watch, JSONDecoder().decode(Pack.self, from: fixture("pack-felt")))
        #expect(watch.waiting.isEmpty)
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 6, caffeine: false))
        #expect(watch.felt(Entry.Key(block: "made-up-a", cycle: 0, day: 1)) == Pack.Felt())
    }
}

@MainActor
@Test func aWaitingAnswerIsOnTopOfThePackForEffortAndForCaffeineEachByItself() async throws {
    try await withFolder { _, start in
        let watch = try start().watch
        try give(watch, madePack("pack-felt"))

        try watch.answer(dayOne, effort: 9, caffeine: nil, now: first, timeZone: utc)
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 9, caffeine: false))
        #expect(watch.caffeineLast == false)
        try watch.answer(dayOne, effort: nil, caffeine: true, now: first + 60, timeZone: utc)
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 9, caffeine: true))
        #expect(watch.caffeineLast == true)

        // Another day's answer does not touch this one.
        let dayTwo = Entry.Key(block: "made-up-a", cycle: 0, day: 1)
        try watch.answer(dayTwo, effort: 2, caffeine: false, now: first + 120, timeZone: utc)
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 9, caffeine: true))
        #expect(watch.felt(dayTwo) == Pack.Felt(effort: 2, caffeine: false))
        #expect(watch.caffeineLast == false)

        // The phone has them, then took both back there: the pack's word stands.
        var later = try madePack("pack-felt", added: watch.waiting.map(\.id))
        later.program?.days[0].felt = nil
        later.caffeineLast = nil
        try give(watch, later)
        #expect(watch.felt(dayOne) == Pack.Felt())
        #expect(watch.caffeineLast == nil)

        // A pack that holds the day no more: what the watch still keeps of it counts.
        later.program?.days.remove(at: 0)
        try give(watch, later)
        #expect(watch.felt(dayOne) == Pack.Felt(effort: 9, caffeine: true))
    }
}

@MainActor
@Test func onlyWhatDiffersFromWhatShowsIsSaved() async throws {
    try await withFolder { _, start in
        let watch = try start().watch
        try give(watch, madePack("pack-felt"))

        // As shown, nothing given, and an effort there is not.
        try watch.answer(dayOne, effort: 6, caffeine: false, now: first, timeZone: utc)
        try watch.answer(dayOne, effort: nil, caffeine: nil, now: first, timeZone: utc)
        try watch.answer(dayOne, effort: 0, caffeine: nil, now: first, timeZone: utc)
        try watch.answer(dayOne, effort: 11, caffeine: nil, now: first, timeZone: utc)
        #expect(watch.waiting.isEmpty)

        try watch.answer(dayOne, effort: 8, caffeine: false, now: first, timeZone: utc)
        let entry = try #require(watch.waiting.last)
        #expect(entry.effort == 8)
        #expect(entry.caffeine == nil)
        #expect(entry.key == dayOne)

        // The watch's clock was set back: the change is still the later one.
        try watch.answer(dayOne, effort: 5, caffeine: nil, now: first - 3600, timeZone: utc)
        #expect(watch.waiting.map(\.effort) == [8, 5])
        #expect(watch.felt(dayOne).effort == 5)
    }
}
