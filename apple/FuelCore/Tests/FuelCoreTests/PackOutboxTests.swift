import Foundation
import Testing

@testable import FuelCore

// Getting a pack to a watch that has none (docs/watch-sync.md, "Getting the pack out"), with a stand-in for the system.
// All data is made up.

/// Noon on 2030-01-01, the day the fixtures are about.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func fixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

/// The made-up pack with one thing in it changed.
private func json(_ name: String = "pack", _ change: (inout [String: Any]) throws -> Void = { _ in }) throws -> Data {
    var pack = try #require(JSONSerialization.jsonObject(with: fixture(name)) as? [String: Any])
    try change(&pack)
    return try JSONSerialization.data(withJSONObject: pack)
}

/// The same with one field of the first exercise changed. Nil takes it out.
private func exercise(_ field: String, _ value: Any?) throws -> Data {
    try json { pack in
        var program = try #require(pack["program"] as? [String: Any])
        var days = try #require(program["days"] as? [[String: Any]])
        var exercises = try #require(days[0]["exercises"] as? [[String: Any]])
        exercises[0][field] = value
        days[0]["exercises"] = exercises
        program["days"] = days
        pack["program"] = program
    }
}

private func meal(_ id: String) -> Entry {
    var entry = Entry(.meal, at: noon, id: id)
    entry.slot = "Lunch"
    entry.items = [Entry.Item(foodId: "madeup1", name: "Test stew", g: 300, kcal: 400, p: 30, c: 40, f: 12)]
    return entry
}

/// The system: it hands a context to the watch app when that is installed, passes over one equal to the last, and takes
/// none over its size.
private final class System: PackTransport {
    var shut: String?
    var room = Int.max
    private var last: NSDictionary?
    private(set) var onWatch: [String: Any]?
    private(set) var sends = 0

    struct TooLarge: Error {}

    func update(_ context: [String: Any]) throws {
        guard try #require(context["pack"] as? Data).count <= room else { throw TooLarge() }
        sends += 1
        if last?.isEqual(to: context) == true { return }
        (last, onWatch) = (context as NSDictionary, context)
    }

    /// The watch app is taken off, with all it had.
    func remove() { (shut, onWatch) = ("the watch app is not installed", nil) }

    func message() throws -> Wire.Received {
        let context = try #require(onWatch)
        return try #require(Wire.received(context))
    }

    func received() throws -> Pack {
        guard case .pack(let data) = try message() else { throw TooLarge() }
        return try JSONDecoder().decode(Pack.self, from: data)
    }
}

private final class Said { var lines: [String] = [] }

private struct Phone {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    let system = System()
    let said = Said()

    /// A new one is mTOR started again.
    func outbox() -> PackOutbox {
        PackOutbox(folder: folder.appending(path: "phone"), transport: system, added: { ["app1"] }) { [said] in said.lines.append($0) }
    }

    func watch() throws -> WatchStore { try WatchStore(folder: folder.appending(path: "watch"), now: noon) }
}

private func withPhone(_ body: (Phone) throws -> Void) throws {
    let phone = Phone()
    defer { try? FileManager.default.removeItem(at: phone.folder) }
    try body(phone)
}

// MARK: A pack that cannot be read

/// The page wrote it from data that is odd and still opens (`test/data.test.mjs`).
@Test func aPackFromOddDataReads() throws {
    #expect(try Pack.fault(in: fixture("pack-odd")) == nil)
    try withPhone { phone in
        phone.outbox().take(try fixture("pack-odd"), scores: false)
        let watch = try phone.watch()
        try watch.receive(phone.system.message(), now: noon)
        #expect(watch.unread == nil)
        #expect(watch.pack?.program?.days.isEmpty == false)
    }
}

@Test func aPackThatCannotBeReadSaysWhichFieldAndNeverItsValue() throws {
    let first = "program.days[0].exercises[0]"
    #expect(try Pack.fault(in: exercise("rest", NSNull())) == "\(first).rest is null, not Double")
    #expect(try Pack.fault(in: exercise("rest", nil)) == "\(first).rest is missing")
    #expect(try Pack.fault(in: exercise("reps", 7)) == "\(first).reps is not String")
    // The system does not name the field for these two.
    #expect(try Pack.fault(in: exercise("sets", 2.5)) == "\(first).sets does not read")
    let half = String(decoding: try fixture("pack"), as: UTF8.self).replacing("Keep the broom", with: #"a \"rest\": \ud83c"#)
    #expect(Pack.fault(in: Data(half.utf8)) == "cue does not read")
}

@Test func aPackThatCannotBeReadIsNotNoPackAndTheNextOneIsTaken() throws {
    try withPhone { phone in
        let watch = try phone.watch()
        #expect(watch.unread == nil)
        try watch.log(meal("m1"))
        try watch.receive(.pack(exercise("rest", NSNull())), now: noon)
        #expect(watch.pack == nil)
        #expect(watch.unread == "program.days[0].exercises[0].rest is null, not Double")
        // Also after the app was started again, and nothing that waits is lost.
        let later = try phone.watch()
        #expect(later.unread == watch.unread)
        #expect(later.waiting.map(\.id) == ["m1"])

        try later.receive(.pack(fixture("pack")), now: noon)
        #expect(later.unread == nil && later.pack != nil)
        #expect(try phone.watch().unread == nil)
        #expect(later.waiting.map(\.id) == ["m1"])
    }
}

@Test func theLastReadablePackStaysUnderOneThatIsNot() throws {
    try withPhone { phone in
        let watch = try phone.watch()
        try watch.receive(.pack(fixture("pack")), now: noon)
        let held = watch.pack
        try watch.receive(.pack(exercise("cue", nil)), now: noon)
        for watch in [watch, try phone.watch()] {
            #expect(watch.pack == held)
            #expect(watch.unread == "program.days[0].exercises[0].cue is missing")
        }
        // Bytes that do not open at all are not passed over either.
        let broken: [String: Any] = ["format": Wire.packFormat, "version": 1, "pack": Data("not zlib".utf8)]
        try watch.receive(#require(Wire.received(broken)), now: noon)
        #expect(watch.unread == "the pack does not open")
        #expect(watch.pack == held)
        #expect(Wire.received([:]) == nil)
    }
}

/// A watch app that reads more than the one before takes the pack that one could not.
@Test func anUpdateReadsThePackKeptAside() throws {
    try withPhone { phone in
        let folder = phone.folder.appending(path: "watch")
        try Files.write(fixture("pack"), to: folder.appending(path: WatchStore.unreadPackFile))
        let watch = try phone.watch()
        #expect(watch.pack != nil && watch.unread == nil)
        #expect(!FileManager.default.fileExists(atPath: folder.appending(path: WatchStore.unreadPackFile).path))
        // The kept pack itself can be the one that does not read, after an update that asks for more.
        try Files.write(exercise("rows", nil), to: folder.appending(path: WatchStore.packFile))
        #expect(try phone.watch().unread == "program.days[0].exercises[0].rows is missing")
    }
}

// MARK: Getting it out

@Test func aPackWaitsUntilTheWatchAppIsThere() throws {
    try withPhone { phone in
        let outbox = phone.outbox()
        for shut in ["the link is not up", "no watch is paired", "the watch app is not installed"] {
            phone.system.shut = shut
            outbox.take(try fixture("pack"), scores: false)
            outbox.take(try fixture("pack"), scores: false)
            #expect(phone.said.lines.last == "the pack waits: \(shut)")
        }
        #expect(phone.said.lines.count == 3, "each reason is said once")
        #expect(phone.system.onWatch == nil)
        phone.system.shut = nil
        outbox.watchChanged()
        #expect(try phone.system.received().added.contains("app1"))
    }
}

@Test func aWatchAppInstalledAgainGetsTheSamePackAgain() throws {
    try withPhone { phone in
        let outbox = phone.outbox()
        outbox.take(try fixture("pack"), scores: false)
        try outbox.keep()
        #expect(phone.system.onWatch != nil)
        phone.system.remove()
        outbox.watchChanged()
        phone.system.shut = nil
        outbox.watchChanged()
        #expect(phone.system.onWatch != nil, "with nothing new saved on the iPhone")

        // Also from mTOR started by the system, with the page closed.
        phone.system.remove()
        phone.system.shut = nil
        phone.outbox().watchChanged()
        #expect(phone.system.onWatch != nil)
    }
}

/// While the phone is locked the scores are shut. A pack without them would take them off a watch that has them.
@Test func aKeptPackDoesNotGoByItselfWithoutItsScores() throws {
    try withPhone { phone in
        let outbox = phone.outbox()
        outbox.take(try fixture("pack"), scores: true)
        try outbox.keep()
        let sends = phone.system.sends
        phone.outbox().watchChanged()
        #expect(phone.system.sends == sends)
        #expect(phone.outbox().answer(Wire.ask)?["pack"] != nil, "a watch with nothing gets the rest")
    }
}

@Test func aPackTheSystemRefusesGoesSmaller() throws {
    try withPhone { phone in
        let outbox = phone.outbox(), pack = try fixture("pack")
        func bytes(_ size: Wire.PackSize) throws -> Int {
            let whole = try Wire.adding(PackBody.sent(nil, scores: false), added: ["app1"], to: pack)
            return try #require(Wire.pack(Wire.cut(whole, to: size))["pack"] as? Data).count
        }
        let (whole, without, next) = (try bytes(.whole), try bytes(.withoutSwaps), try bytes(.nextOnly))
        #expect(whole > without && without > next)

        phone.system.room = without + 40
        outbox.take(pack, scores: false)
        var got = try phone.system.received()
        #expect(got.program?.days.count == 4)
        #expect(got.program?.days.flatMap(\.exercises).allSatisfy { $0.swaps == nil } == true)

        phone.system.room = next + 40
        outbox.take(pack, scores: false)
        got = try phone.system.received()
        let days = try #require(got.program?.days)
        #expect(days.count == 1 && days[0].cycle == got.program?.next.cycle && days[0].day == got.program?.next.day)
        #expect(phone.said.lines.contains { $0.hasPrefix("the pack without swaps was not sent") })

        phone.system.room = 0
        outbox.take(pack, scores: false)
        #expect(phone.said.lines.last?.hasPrefix("the pack with the next workout only was not sent") == true)
    }
}

@Test func aScoreThatIsNotANumberKeepsNothingElseBack() throws {
    try withPhone { phone in
        let outbox = phone.outbox()
        var body = PackBody(day: "2030-01-01")
        body.sleep = PackBody.Score(day: "2030-01-01", value: .nan)
        outbox.take(body)
        outbox.take(try fixture("pack"), scores: true)
        let got = try phone.system.received()
        #expect(got.program != nil && got.body == nil)
        #expect(phone.said.lines == ["the pack goes without scores: sleep.value cannot be written"])
    }
}

// MARK: Asking for it

@Test func aWatchWithNoPackAsksAndGetsIt() throws {
    try withPhone { phone in
        let first = phone.outbox()
        first.take(try fixture("pack"), scores: false)
        try first.keep()
        phone.system.remove()

        let watch = try phone.watch()
        try watch.log(meal("m1"))
        // mTOR was started for the ask, with the page closed.
        let reply = try #require(phone.outbox().answer(Wire.ask))
        #expect(PropertyListSerialization.propertyList(reply, isValidFor: .binary), "the system takes nothing else")
        try watch.receive(reply: #require(Wire.received(reply)), now: noon)
        #expect(watch.pack?.program?.days.count == 4)
        #expect(watch.waiting.map(\.id) == ["m1"])
        // The usual way was shut. Once it is open, the pack goes there too.
        phone.system.shut = nil
        _ = phone.outbox().answer(Wire.ask)
        #expect(phone.system.onWatch != nil)
    }
}

@Test func aReplyNeverReplacesAPackAsNew() throws {
    try withPhone { phone in
        let watch = try phone.watch()
        try watch.receive(.pack(fixture("pack")), now: noon)
        let held = try #require(watch.pack)
        try watch.receive(reply: .pack(Wire.cut(fixture("pack"), to: .nextOnly)), now: noon)
        #expect(watch.pack == held)
        try watch.receive(reply: .pack(json { $0["at"] = held.at + 1 }), now: noon)
        #expect(watch.pack?.at == held.at + 1)
    }
}

@Test func aReplyHoldsWhatFitsAndSaysWhenThereIsNoPack() throws {
    try withPhone { phone in
        let none = try #require(phone.outbox().answer(Wire.ask))
        #expect(Wire.received(none) == nil && none["pack"] == nil)
        #expect(phone.outbox().answer(["format": Entry.format]) == nil, "not an ask")

        // Swap choices of words that do not compress, more than a reply takes.
        var numbers = SystemRandomNumberGenerator()
        let long = (0..<90_000).map { _ in String(UInt8.random(in: 33...126, using: &numbers)) }.joined()
        let big = try json { pack in
            var program = try #require(pack["program"] as? [String: Any])
            var days = try #require(program["days"] as? [[String: Any]])
            var exercises = try #require(days[0]["exercises"] as? [[String: Any]])
            var swaps = try #require(exercises[0]["swaps"] as? [[String: Any]])
            swaps[0]["cue"] = long
            exercises[0]["swaps"] = swaps
            days[0]["exercises"] = exercises
            program["days"] = days
            pack["program"] = program
        }
        let outbox = phone.outbox()
        outbox.take(big, scores: false)
        let reply = try #require(outbox.answer(Wire.ask))
        #expect(try #require(reply["pack"] as? Data).count <= PackOutbox.replyRoom)
        let watch = try phone.watch()
        try watch.receive(reply: #require(Wire.received(reply)), now: noon)
        #expect(watch.pack?.program?.days.count == 4)
        #expect(watch.pack?.program?.days[0].exercises[0].swaps == nil)
        // The context has room for all of it.
        try watch.receive(phone.system.message(), now: noon)
        #expect(watch.pack?.program?.days[0].exercises[0].swaps?.first?.cue == long)
    }
}

/// An older watch app looks at three fields of a message, and an older iPhone app sends only those.
@Test func olderAppsReadTheMessagesAsBefore() throws {
    try withPhone { phone in
        phone.outbox().take(try fixture("pack"), scores: false)
        let sent = try #require(phone.system.onWatch)
        #expect(sent["format"] as? String == "fuel-pack" && sent["version"] as? Int == 1 && sent["pack"] is Data)
        let watch = try phone.watch()
        try watch.receive(#require(Wire.received(Wire.pack(fixture("pack")))), now: noon)
        #expect(watch.pack != nil)
        #expect(Wire.entryData(in: Wire.ask) == nil && Wire.records(in: Wire.ask) == nil)
    }
}
