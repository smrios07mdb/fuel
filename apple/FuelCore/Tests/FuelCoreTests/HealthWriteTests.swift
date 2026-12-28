import Foundation
import Testing

@testable import FuelCore

// What mTOR writes to Apple Health, with a stand-in for Health. The list in Fixtures/health-write.json is the
// page's own (test/data.test.mjs). All data is made up.

/// Keeps one record an id, as Health does with a sync identifier: a higher version takes the old one's place.
private actor FakeHealth: HealthWrite.Health {
    struct Failed: Error {}
    struct Saved: Equatable {
        var record: HealthWrite.Record
        var version: Int64
        var parts: Set<HealthWrite.Part>
    }

    var records: [String: Saved] = [:]
    /// Every save and delete asked for, in order.
    var calls: [String] = []
    var denied: Set<HealthWrite.Part> = []
    var failing = false

    func refuse(_ parts: Set<HealthWrite.Part>) { denied = parts }
    func fail(_ on: Bool) { failing = on }
    func allowed() -> Set<HealthWrite.Part> { Set(HealthWrite.Part.allCases).subtracting(denied) }
    func refused() -> Set<HealthWrite.Part> { denied }

    func save(_ record: HealthWrite.Record, version: Int64, parts: Set<HealthWrite.Part>) throws {
        if failing { throw Failed() }
        calls.append("save \(record.id)")
        if let old = records[record.id], old.version >= version { return }
        records[record.id] = Saved(record: record, version: version, parts: parts)
    }

    func delete(id: String, kind: HealthWrite.Kind, parts: Set<HealthWrite.Part>) throws {
        if failing || !denied.isDisjoint(with: parts) { throw Failed() }
        calls.append("delete \(id)")
        records[id] = nil
    }
}

private func folder() -> URL {
    FileManager.default.temporaryDirectory.appending(path: "health-write-\(UUID().uuidString)")
}

private func meal(_ id: String = "meal1", kcal: Double = 266, day: String = "2030-01-02") -> HealthWrite.Record {
    var record = HealthWrite.Record(id: id, kind: .food, day: day, at: 1_893_585_600_000)
    (record.name, record.slot) = ("Test stew", "Lunch")
    (record.kcal, record.p, record.c, record.f) = (kcal, 20, 26, 8)
    return record
}

private func weight(at: Double = 1_893_585_600_000) -> HealthWrite.Record {
    var record = HealthWrite.Record(id: "weight.2030-01-02", kind: .weight, day: "2030-01-02", at: at)
    record.kg = 82.5
    return record
}

private func run(
    _ records: [HealthWrite.Record], in folder: URL, _ health: FakeHealth, since: String = "2030-01-01",
    now: Date = .now
) async -> HealthWrite.Reply {
    await HealthWrite.run(.init(since: since, records: records), folder: folder, health: health, now: now)
}

@Test func theListThePageMakesIsSavedOnceEach() async throws {
    let url = try #require(
        Bundle.module.url(forResource: "health-write", withExtension: "json", subdirectory: "Fixtures"))
    let request = try JSONDecoder().decode(HealthWrite.Request.self, from: Data(contentsOf: url))
    let (folder, health) = (folder(), FakeHealth())
    for _ in 1...2 {
        let reply = await HealthWrite.run(request, folder: folder, health: health)
        #expect(reply == HealthWrite.Reply(ok: true, refused: []))
    }
    #expect(await health.calls == ["save meal1", "save weight.2020-01-02", "save workout.made-up-a.0.0"])
    let saved = await health.records
    #expect(saved["meal1"]?.record.name == "Test stew")
    #expect(saved["meal1"]?.record.kcal == 266)
    #expect(saved["meal1"]?.parts == [.energy, .protein, .carbs, .fat])
    #expect(saved["weight.2020-01-02"]?.record.kg == 82.5)
    #expect(saved["workout.made-up-a.0.0"]?.record.end == 1_577_991_600_000)
}

@Test func anEditReplacesTheRecordAndADeleteRemovesIt() async {
    let (folder, health) = (folder(), FakeHealth())
    _ = await run([meal()], in: folder, health)
    let first = await health.records["meal1"]!.version
    _ = await run([meal(kcal: 300)], in: folder, health)
    #expect(await health.records.count == 1)
    #expect(await health.records["meal1"]?.record.kcal == 300)
    #expect(await health.records["meal1"]!.version > first)

    _ = await run([], in: folder, health)
    #expect(await health.records.isEmpty)
    // Undo puts it back, with a version above the ones before.
    _ = await run([meal(kcal: 300)], in: folder, health)
    #expect(await health.records["meal1"]?.record.kcal == 300)
}

@Test func aVersionRisesAlsoWhenTheClockDoesNot() async {
    let (folder, health, now) = (folder(), FakeHealth(), Date(timeIntervalSince1970: 1_893_585_600))
    _ = await run([meal()], in: folder, health, now: now)
    _ = await run([meal(kcal: 300)], in: folder, health, now: now - 3600)
    #expect(await health.records["meal1"]?.record.kcal == 300)
}

@Test func anotherTimeForAWeighInIsNoEdit() async {
    let (folder, health) = (folder(), FakeHealth())
    _ = await run([weight()], in: folder, health)
    _ = await run([weight(at: 1_893_600_000_000)], in: folder, health)
    #expect(await health.calls == ["save weight.2030-01-02"])
}

/// The page works out a meal's time, and a workout's day, where the phone is.
@Test func anotherTimeZoneAloneSavesNothing() async {
    let (folder, health) = (folder(), FakeHealth())
    var workout = HealthWrite.Record(id: "workout.made-up-a.0.0", kind: .workout, day: "2030-01-02", at: 1_893_628_800_000)
    (workout.start, workout.end) = (1_893_628_800_000, 1_893_632_400_000)
    _ = await run([meal(), weight(), workout], in: folder, health)

    var (lunch, moved) = (meal(), workout)
    lunch.at += 9 * 3_600_000
    moved.day = "2030-01-03"
    _ = await run([lunch, weight(at: 1_893_618_000_000), moved], in: folder, health)
    #expect(await health.calls.count == 3)
}

@Test func aMealKeepsItsTimeUntilItMovesToAnotherMeal() async {
    let (folder, health) = (folder(), FakeHealth())
    let (first, later) = (meal().at, Date(timeIntervalSince1970: 1_893_800_000))
    _ = await run([meal()], in: folder, health, now: later)
    // Edited after travel: the new numbers, at the time it already had.
    var edited = meal(kcal: 300)
    edited.at += 9 * 3_600_000
    _ = await run([edited], in: folder, health, now: later)
    #expect(await health.records["meal1"]?.record.kcal == 300)
    #expect(await health.records["meal1"]?.record.at == first)

    edited.slot = "Dinner"
    _ = await run([edited], in: folder, health, now: later)
    #expect(await health.records["meal1"]?.record.at == edited.at)
}

/// Logged ahead of its usual time: it is saved as of then, and stays there.
@Test func aMealLoggedAheadKeepsTheTimeItWasSaved() async {
    let (folder, health) = (folder(), FakeHealth())
    let morning = Date(timeIntervalSince1970: (meal().at / 1000) - 3600)
    _ = await run([meal()], in: folder, health, now: morning)
    _ = await run([meal(kcal: 300)], in: folder, health, now: morning + 7200)
    #expect(await health.records["meal1"]?.record.at == Double(morning.milliseconds))
}

@Test func aCopiedMealWaitsForItsTimeAndIsSavedOnce() async {
    let (folder, health) = (folder(), FakeHealth())
    var copy = meal()
    copy.waits = true
    let time = Date(timeIntervalSince1970: copy.at / 1000)
    #expect(await run([copy], in: folder, health, now: time.addingTimeInterval(-36_000)).ok)
    #expect(await health.calls.isEmpty)
    for later in [60.0, 7_200] { _ = await run([copy], in: folder, health, now: time.addingTimeInterval(later)) }
    #expect(await health.calls == ["save meal1"])
    #expect(await health.records["meal1"]?.record.at == copy.at)
    // Its time is ahead again, such as after travel: what Health has stays.
    _ = await run([copy], in: folder, health, now: time.addingTimeInterval(-3_600))
    #expect(await health.calls == ["save meal1"])
}

@Test func recordsFromBeforeTheFirstDayAreNeitherWrittenNorRemoved() async {
    let (folder, health) = (folder(), FakeHealth())
    _ = await run([meal()], in: folder, health)
    _ = await run([meal("old", day: "2029-12-31")], in: folder, health, since: "2030-01-03")
    #expect(await health.calls == ["save meal1"])
    #expect(await health.records.count == 1)
}

@Test func aRefusedTypeIsNamedAndLeftOutUntilItIsAllowed() async {
    let (folder, health) = (folder(), FakeHealth())
    await health.refuse([.weight, .protein])
    let reply = await run([meal(), weight()], in: folder, health)
    #expect(reply == HealthWrite.Reply(ok: true, refused: ["Protein", "Weight"]))
    #expect(await health.records["meal1"]?.parts == [.energy, .carbs, .fat])
    #expect(await health.records["weight.2030-01-02"] == nil)

    await health.refuse([])
    _ = await run([meal(), weight()], in: folder, health)
    #expect(await health.records["meal1"]?.parts == [.energy, .protein, .carbs, .fat])
    #expect(await health.records["weight.2030-01-02"] != nil)
}

@Test func aDeleteWaitsForATypeSwitchedOffSinceItWasWritten() async {
    let (folder, health) = (folder(), FakeHealth())
    _ = await run([meal()], in: folder, health)
    await health.refuse([.protein])
    _ = await run([meal(kcal: 300)], in: folder, health)
    #expect(await run([], in: folder, health).ok == false)
    #expect(await health.records.count == 1)
    await health.refuse([])
    #expect(await run([], in: folder, health).ok)
    #expect(await health.records.isEmpty)
}

@Test func whatCouldNotBeWrittenIsTriedAgain() async {
    let (folder, health) = (folder(), FakeHealth())
    await health.fail(true)
    #expect(await run([meal()], in: folder, health).ok == false)
    await health.fail(false)
    #expect(await run([meal()], in: folder, health).ok)
    #expect(await health.records.count == 1)

    await health.fail(true)
    #expect(await run([], in: folder, health).ok == false)
    await health.fail(false)
    _ = await run([], in: folder, health)
    #expect(await health.records.isEmpty)
}

/// After a save the page sends only the last days. Nothing goes for being missing from that list.
@Test func aPartListDeletesOnlyWhatItNames() async throws {
    let (folder, health) = (folder(), FakeHealth())
    let old = meal("old", day: "2030-01-02")
    let (kept, deleted) = (meal("kept", day: "2030-03-01"), meal("deleted", day: "2030-03-01"))
    // Its day was March 1 when it was saved. In another time zone the page leaves it out as older.
    var moved = HealthWrite.Record(id: "moved", kind: .workout, day: "2030-03-01", at: 1_898_553_600_000)
    (moved.start, moved.end) = (1_898_553_600_000, 1_898_557_200_000)
    _ = await run([old, kept, deleted, moved], in: folder, health)

    func part(_ records: [HealthWrite.Record], gone: [String]) async -> HealthWrite.Reply {
        await HealthWrite.run(.init(since: "2030-03-01", records: records, gone: gone), folder: folder, health: health)
    }
    #expect(await part([meal("kept", kcal: 300, day: "2030-03-01")], gone: []).ok)
    #expect(await Set(health.records.keys) == ["old", "kept", "deleted", "moved"])
    #expect(await health.records["kept"]?.record.kcal == 300)
    #expect(await part([meal("kept", kcal: 300, day: "2030-03-01")], gone: ["deleted", "never-written"]).ok)
    #expect(await Set(health.records.keys) == ["old", "kept", "moved"])

    // The whole list, as the page sends it on open, still takes out what is not in it.
    _ = await run([meal("kept", kcal: 300, day: "2030-03-01"), moved], in: folder, health)
    #expect(await Set(health.records.keys) == ["kept", "moved"])
}

/// The page's own words for both lists.
@Test func aListSaysWhetherItIsAPart() throws {
    func read(_ text: String) throws -> HealthWrite.Request {
        try JSONDecoder().decode(HealthWrite.Request.self, from: Data(text.utf8))
    }
    #expect(try read(#"{"since":"2030-01-01","records":[]}"#).gone == nil)
    #expect(try read(#"{"since":"2030-01-01","records":[],"gone":[]}"#).gone == [])
}

/// The app can stop between saving a record and noting it. It is on the list by then, so a delete still finds it.
@Test func aRecordListedAndNotFinishedIsRemovedWhenDeleted() async throws {
    let (folder, health) = (folder(), FakeHealth())
    let listed = [
        "meal1": HealthWrite.Written(kind: .food, day: "2030-01-02", version: 1, parts: [.energy], content: "")
    ]
    try Files.write(JSONEncoder().encode(listed), to: folder.appending(path: HealthWrite.file))
    _ = await run([], in: folder, health)
    #expect(await health.calls == ["delete meal1"])
}
