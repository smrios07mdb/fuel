import Foundation
import Testing

@testable import FuelCore

// What comes from the watch while the page is closed, in the iPhone widgets (docs/watch-sync.md, "The copy for the iPhone
// widgets"). Every number here is made up.

private let zone = TimeZone(identifier: "America/New_York")!
private let calendar = HealthDays.calendar(zone)
private let today = "2030-06-20"
private func time(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
    calendar.date(from: DateComponents(year: 2030, month: 6, day: day, hour: hour, minute: minute))!
}
private let noon = time(20, 12)

private func meal(_ id: String, kcal: Double = 600, p: Double = 40, at date: Date = noon) -> Entry {
    var entry = Entry(.meal, at: date, timeZone: zone, id: id)
    entry.slot = "Lunch"
    entry.items = [
        .init(foodId: "madeup1", name: "Test stew", g: 300, kcal: kcal - 100, p: p - 10, c: 40, f: 12),
        .init(foodId: "madeup2", name: "Test bread", g: 40, kcal: 100, p: 10, c: 20, f: 1),
    ]
    return entry
}

private func set(_ id: String, _ kind: Entry.Kind = .set, index: Int = 0, block: String = "made-up-a", at date: Date = noon)
    -> Entry
{
    var entry = Entry(kind, at: date, timeZone: zone, id: id)
    entry.key = .init(block: block, cycle: 0, day: 0, slot: 0, set: index, exercise: "wobble-press")
    return entry
}

private func undo(_ id: String, of: String) -> Entry { .undo(of, at: noon + 60, timeZone: zone).with(id) }

extension Entry {
    fileprivate func with(_ id: String) -> Entry {
        var entry = self
        entry.id = id
        return entry
    }
}

/// The phone app's files, and in a few lines what the page does with them.
private final class Phone {
    let folder = URL.temporaryDirectory.appending(path: "widget-waiting-\(UUID().uuidString)")
    let inbox: Inbox
    var record = WidgetRecord()
    /// The page's own data, and the numbers of its pack.
    var data: [String: Any] = ["training": ["blocks": ["made-up-a": ["sets": [Any]()]]]]
    var (kcal, p) = (1000.0, 80.0)

    init() { inbox = Inbox(folder: folder) }
    deinit { try? FileManager.default.removeItem(at: folder) }

    func save() throws {
        try Files.write(JSONSerialization.data(withJSONObject: data), to: folder.appending(path: FileStore.dataFile))
    }

    /// The page saves and sends its pack.
    func pack(day: String = today, training: Bool = false, mark: Bool? = nil) throws {
        try save()
        let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
        var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
        (pack.day, pack.training, pack.mark) = (day, training, mark)
        pack.eaten = .init(kcal: kcal, p: p)
        (pack.targets.rest, pack.targets.train) = (.init(kcal: 2600, p: 190), .init(kcal: 2900, p: 200))
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        try record.takeWaiting(from: inbox, folder: folder)
    }

    func arrive(_ entries: Entry...) throws {
        for entry in entries { try inbox.receive(entry.data()) }
        try record.takeWaiting(from: inbox, folder: folder)
    }

    /// What the widget reads: the file, not the memory.
    func left(at date: Date = noon) throws -> String {
        try record.keep(in: folder)
        return try #require(WidgetFace(WidgetRecord.kept(in: folder), at: date, timeZone: zone).kcal).text
    }
}

@Suite struct WidgetWaitingTests {
    @Test func aMealFromTheWatchCountsAtOnce() throws {
        let phone = Phone()
        try phone.pack()
        #expect(try phone.left() == "1,600")
        try phone.arrive(meal("m1"))
        #expect(try phone.left() == "1,000")
        #expect(WidgetFace(phone.record, at: noon, timeZone: zone).protein?.text == "70")
        // The page's own numbers are not touched.
        #expect(phone.record.food?.eaten == .init(kcal: 1000, p: 80))
        try phone.arrive(meal("m2", kcal: 300))
        #expect(try phone.left() == "700")
    }

    @Test func theSameMealSentTwiceCountsOnce() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1"), meal("m1"))
        try phone.arrive(meal("m1"))
        #expect(try phone.left() == "1,000")
        // Also when the inbox itself held it twice.
        let text = String(decoding: try meal("m1").data(), as: UTF8.self)
        #expect(try WidgetRecord.waiting([text, text], beside: nil)?[today]?.eaten == .init(kcal: 600, p: 40))
    }

    @Test func aMealThePageTookInIsNeverCountedTwice() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1"))
        // Saved by the page, and still in the inbox when the pack goes out.
        phone.data["synced"] = ["m1": 1_900_000_000_000]
        phone.kcal = 1600
        try phone.pack()
        #expect(try phone.left() == "1,000")
        try phone.inbox.remove(["m1"])
        try phone.pack()
        #expect(try phone.left() == "1,000")
        #expect(phone.record.waiting == nil)
        // The watch had no word of it yet, and sends it again.
        try phone.arrive(meal("m1"))
        #expect(try phone.left() == "1,000")
        // A new one beside it still counts.
        try phone.arrive(meal("m2", kcal: 200))
        #expect(try phone.left() == "800")
    }

    @Test func aPackAloneNeverKeepsWhatWaitedBefore() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1"))
        // `fuel.json` cannot be read as the new pack comes, which may hold the meal.
        try Data("{".utf8).write(to: phone.folder.appending(path: FileStore.dataFile))
        phone.record.take(pack: try packData(eaten: 1600), scores: true)
        #expect(throws: (any Error).self) { try phone.record.takeWaiting(from: phone.inbox, folder: phone.folder) }
        #expect(try phone.left() == "1,000")
    }

    private func packData(eaten: Double) throws -> Data {
        let phone = Phone()
        try phone.pack()
        let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
        var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
        (pack.day, pack.training, pack.mark, pack.eaten) = (today, false, nil, .init(kcal: eaten, p: 80))
        pack.targets.rest = .init(kcal: 2600, p: 190)
        return try JSONEncoder().encode(pack)
    }

    @Test func aMealForYesterdayLeavesTodayAsItIs() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1", at: time(19, 21)))
        #expect(try phone.left() == "1,600")
    }

    @Test func atMidnightTheFoodStartsAgain() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1", at: time(20, 23, 58)))
        #expect(try phone.left(at: time(20, 23, 59)) == "1,000")
        let faces = WidgetFace.plan(folder: phone.folder, now: time(20, 23, 59), timeZone: zone).faces
        #expect(faces.map { $0.kcal?.text } == ["1,000", "2,600"])
        // Logged after midnight, with the page last open the day before.
        try phone.arrive(meal("m2", kcal: 250, at: time(21, 0, 5)))
        #expect(try phone.left(at: time(21, 0, 6)) == "2,350")
        #expect(try phone.left(at: time(20, 23, 59)) == "1,000")
    }

    @Test func aWaitingSetMakesATrainingDay() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(set("s1"))
        #expect(try phone.left() == "1,900")
        // Unticked again.
        try phone.arrive(set("s2", .unset, at: noon + 30))
        #expect(try phone.left() == "1,600")
        // One of a block the phone does not have stays in the inbox, and the page does not count it.
        try phone.arrive(set("s3", block: "made-up-b", at: noon + 40))
        #expect(try phone.left() == "1,600")
        // A day marked as rest by hand stays one.
        try phone.arrive(set("s4", at: noon + 60))
        #expect(try phone.left() == "1,900")
        try phone.pack(mark: false)
        #expect(try phone.left() == "1,600")
    }

    @Test func aSetAfterMidnightCountsOnTheDayOfItsWorkout() throws {
        let phone = Phone()
        // Ticked on the phone at 23:50.
        let logged: [String: Any] = [
            "cycle": 0, "day": 0, "slot": 0, "set": 0, "exercise": "wobble-press", "done": true, "date": today,
            "at": time(20, 23, 50).milliseconds,
        ]
        phone.data["training"] = ["blocks": ["made-up-a": ["sets": [logged]]]]
        try phone.pack(training: true)
        try phone.arrive(set("s1", index: 1, at: time(21, 0, 10)))
        #expect(try phone.left(at: time(21, 0, 11)) == "2,600")
        #expect(phone.record.waiting?[today]?.training == true)
        // More than 4 hours later it is a workout of its own day.
        try phone.arrive(set("s2", index: 2, at: time(21, 9)))
        #expect(try phone.left(at: time(21, 9, 1)) == "2,900")
    }

    @Test func anUndoTakesTheMealOut() throws {
        let phone = Phone()
        try phone.pack()
        try phone.arrive(meal("m1"), undo("u1", of: "m1"))
        #expect(try phone.left() == "1,600")
        // One the page already has comes off its total, until the page has the undo too.
        phone.data["synced"] = ["m2": 1_900_000_000_000]
        phone.data["log"] = [today: ["entries": [["from": "m2", "kcal": 400, "p": 30], ["kcal": 600, "p": 50]]]]
        try phone.pack()
        try phone.arrive(undo("u2", of: "m2"))
        #expect(try phone.left() == "2,000")
        phone.data["synced"] = ["m2": 1_900_000_000_000, "u2": 1_900_000_000_000]
        phone.data["log"] = [today: ["entries": [["kcal": 600, "p": 50]]]]
        phone.kcal = 600
        try phone.pack()
        #expect(try phone.left() == "2,000")
    }

    @Test func whatThePageWouldNotAddCountsAsNothing() throws {
        let phone = Phone()
        phone.data["dropBefore"] = noon.milliseconds
        try phone.pack()
        var newer = meal("m2")
        newer.version = 2
        var noSlot = meal("m3")
        noSlot.slot = nil
        try phone.arrive(meal("m1", at: noon - 60), newer, noSlot)
        try phone.inbox.receive(Data("not an entry".utf8))
        try phone.record.takeWaiting(from: phone.inbox, folder: phone.folder)
        #expect(phone.record.waiting == nil)
        #expect(try phone.left() == "1,600")
    }

    /// A file of an older app has no `waiting` and no `mark`.
    @Test func anOlderFileStillReads() throws {
        let older = """
            {"scores":true,"food":{"day":"\(today)","training":true,"rest":{"kcal":2600,"p":190},
             "train":{"kcal":2900,"p":200},"eaten":{"kcal":900,"p":50}}}
            """
        let record = try JSONDecoder().decode(WidgetRecord.self, from: Data(older.utf8))
        #expect(WidgetFace(record, at: noon, timeZone: zone).kcal?.text == "2,000")
    }
}
