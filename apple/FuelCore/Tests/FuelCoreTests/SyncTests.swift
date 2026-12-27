import Foundation
import Testing

@testable import FuelCore

// The rules of docs/watch-sync.md on both ends, with a stand-in for the transport. The page's own rules for
// adding an entry are tested in test/data.test.mjs, which reads the same two files in Fixtures. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01, the day the fixtures are about.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"

private func fixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func madePack() throws -> Pack {
    var pack = try JSONDecoder().decode(Pack.self, from: fixture("pack"))
    pack.added = []
    pack.eaten = Pack.Macros(kcal: 500, p: 40, c: 50, f: 15)
    return pack
}

private func meal(_ id: String, kcal: Double = 400, at date: Date = noon) -> Entry {
    var entry = Entry(.meal, at: date, timeZone: utc, id: id)
    entry.slot = "Lunch"
    entry.items = [Entry.Item(foodId: "madeup1", name: "Test stew", g: 300, kcal: kcal, p: 30, c: 40, f: 12)]
    return entry
}

private func undo(_ id: String, of: String) -> Entry {
    var entry = Entry(.undo, at: noon + 60, timeZone: utc, id: id)
    entry.of = of
    return entry
}

private func set(_ id: String, _ index: Int, kind: Entry.Kind = .set, at date: Date = noon) -> Entry {
    var entry = Entry(kind, at: date, timeZone: utc, id: id)
    entry.key = Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: 0, set: index, exercise: "wobble-press")
    return entry
}

/// Delivers nothing by itself: the test decides what arrives, how often and in what order.
private final class StandIn: EntryTransport {
    var ready = true
    var queued: Set<String> = []
    var messages: [[String: Any]] = []

    func send(_ message: [String: Any], id: String) {
        queued.insert(id)
        messages.append(message)
    }

    /// The system hands over what it holds.
    func take() -> [Data] {
        defer {
            queued = []
            messages = []
        }
        return messages.compactMap(Wire.entryData)
    }
}

/// The phone app and, in a few lines, its page: entries go to the inbox, the page adds the ids it has not
/// added, saves, drops them from the inbox and puts them in the next pack.
private final class PhoneStandIn {
    let folder: URL
    var inbox: Inbox
    var added: Set<String> = []

    init(folder: URL) {
        self.folder = folder
        inbox = Inbox(folder: folder)
    }

    func restart() { inbox = Inbox(folder: folder) }

    /// `confirm: false` is the app stopped after the save and before it dropped anything or sent a pack.
    func add(confirm: Bool = true) throws {
        let ids = try inbox.waiting().map { try JSONDecoder().decode(Entry.self, from: Data($0.utf8)).id }
        added.formUnion(ids)
        if confirm { try inbox.remove(Set(ids)) }
    }

    func pack() throws -> Wire.Received {
        var pack = try madePack()
        pack.added = Array(added)
        return try #require(Wire.received(Wire.pack(JSONEncoder().encode(pack))))
    }
}

/// Folders for a watch and a phone, removed after the test.
private func withFolders(_ body: (URL, URL) throws -> Void) throws {
    let root = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: root) }
    try body(root.appending(path: "watch"), root.appending(path: "phone"))
}

/// The page sends no Load look, and an older iPhone app still does: the pack reads the same either way.
@Test func thePackReadsWithAndWithoutALoadLook() throws {
    let bare = try fixture("pack")
    let plain = try JSONDecoder().decode(Pack.self, from: bare)
    var json = try #require(JSONSerialization.jsonObject(with: bare) as? [String: Any])
    #expect(json["loadLook"] == nil)
    let picks: [Any] = [["choice": "bundle", "at": 1_893_502_800_000], ["choice": "something new"], "damaged"]
    for pick in picks {
        json["loadLook"] = pick
        let older = try JSONSerialization.data(withJSONObject: json)
        #expect(try JSONDecoder().decode(Pack.self, from: older) == plain, "\(pick)")
    }
}

/// An older watch app may have left a pick of a Load look waiting. It and the entries beside it still open and send.
@Test func aWaitingLookEntryOpensAndSendsWithTheOthers() throws {
    try withFolders { watchFolder, phoneFolder in
        let all = try #require(JSONSerialization.jsonObject(with: fixture("entries")) as? [[String: Any]])
        let held = all.filter { ["a1", "a3", "a9"].contains($0["id"] as? String) }
        #expect(held.map { $0["kind"] as? String } == ["meal", "set", "look"])
        try FileManager.default.createDirectory(at: watchFolder, withIntermediateDirectories: true)
        try JSONSerialization.data(withJSONObject: held.map { ["entry": $0, "confirmed": false] })
            .write(to: watchFolder.appending(path: WatchStore.entriesFile))

        let watch = try WatchStore(folder: watchFolder, now: noon)
        #expect(watch.waiting.map(\.id) == ["a1", "a3", "a9"])
        // A new entry is saved beside it, and the old one is kept as it was.
        try watch.log(meal("m1", at: noon + 7200))
        #expect(try WatchStore(folder: watchFolder, now: noon).waiting.map(\.id) == ["a1", "a3", "a9", "m1"])

        let transport = StandIn()
        WatchSender(store: watch, transport: transport).flush(now: noon)
        #expect(transport.messages.count == 4)
        let sent = transport.take()
        let entries = try sent.map { try #require(JSONSerialization.jsonObject(with: $0) as? NSDictionary) }
        #expect(entries.contains(try #require(held.last) as NSDictionary))

        let phone = PhoneStandIn(folder: phoneFolder)
        for data in sent { try phone.inbox.receive(data) }
        try phone.add()
        try watch.receive(phone.pack(), now: noon)
        #expect(watch.waiting.isEmpty)
    }
}

@Test func theWatchWritesEntriesAsThePageReadsThem() throws {
    let expected = try #require(JSONSerialization.jsonObject(with: fixture("entries")) as? [NSDictionary])
    var made: [Entry] = []
    func make(_ kind: Entry.Kind, _ number: Int, _ change: (inout Entry) -> Void) {
        let date = Date(timeIntervalSince1970: 1_893_502_800 + Double(number - 1) * 60)
        var entry = Entry(kind, at: date, timeZone: utc, id: "a\(number)")
        change(&entry)
        made.append(entry)
    }
    let key = Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: 0, set: 0, exercise: "wobble-press")
    var second = key
    second.set = 1
    make(.meal, 1) {
        $0.slot = "Lunch"
        $0.group = "Made-up bowl"
        $0.items = [
            Entry.Item(foodId: "madeup1", name: "Test stew", g: 300, kcal: 400, p: 30, c: 40, f: 12),
            Entry.Item(foodId: "madeup2", name: "Test bread", g: 50, kcal: 120, p: 4, c: 22, f: 1.5, amt: "1 slice"),
        ]
    }
    make(.weight, 2) { $0.kg = 82.5 }
    make(.set, 3) { ($0.key, $0.name, $0.weight, $0.reps) = (key, "Wobble press", 11.34, 9) }
    make(.set, 4) { ($0.key, $0.name, $0.reps) = (second, "Wobble press", 8) }
    make(.unset, 5) { $0.key = second }
    make(.skip, 6) { $0.key = Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: 1) }
    make(.workout, 7) {
        $0.key = Entry.Key(block: "made-up-a", cycle: 0, day: 0)
        ($0.start, $0.end, $0.health) = (1_893_502_920_000, 1_893_503_160_000, true)
    }
    make(.undo, 8) { $0.of = "a2" }
    // No watch app makes one any more. An older one did, and it may still wait.
    make(.look, 9) { $0.choice = "bundle" }
    func warmup(_ index: Int) -> Entry.Key {
        Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: 0, exercise: "wobble-press", warmup: index)
    }
    make(.warmup, 10) { ($0.key, $0.done, $0.weight, $0.reps) = (warmup(0), true, 13.608, 6) }
    make(.warmup, 11) { ($0.key, $0.done) = (warmup(1), false) }

    let written = try made.map { try #require(JSONSerialization.jsonObject(with: $0.data()) as? NSDictionary) }
    #expect(written == expected)
}

@Test func theDayAndTheMealAreTheWatchsOwn() throws {
    let east = try #require(TimeZone(identifier: "America/New_York"))
    // 03:30 UTC on the 2nd is still the evening of the 1st in New York.
    let late = Date(timeIntervalSince1970: 1_893_555_000)
    #expect(Entry(.weight, at: late, timeZone: east).day == "2030-01-01")
    #expect(Entry(.weight, at: late, timeZone: utc).day == "2030-01-02")
    #expect(Day.meal(late, timeZone: east) == "Snacks")
    #expect(Day.meal(noon, timeZone: utc) == "Lunch")
    #expect(Entry.newID().wholeMatch(of: /[a-z0-9]{32}/) != nil)
}

@Test func entriesDeliveredTwiceOutOfOrderAndAfterARestartEachShowOnce() throws {
    try withFolders { watchFolder, phoneFolder in
        var watch = try WatchStore(folder: watchFolder, now: noon)
        try watch.receive(.pack(JSONEncoder().encode(madePack())), now: noon)
        let transport = StandIn()
        try watch.log(meal("m1"))
        try watch.log(set("s1", 1))
        try watch.log(meal("m2", kcal: 100))
        WatchSender(store: watch, transport: transport).flush(now: noon)
        let arrived = transport.take()
        #expect(arrived.count == 3)

        // The watch app is started again before anything was confirmed, and sends all three once more.
        watch = try WatchStore(folder: watchFolder, now: noon)
        #expect(watch.waiting.count == 3)
        WatchSender(store: watch, transport: transport).flush(now: noon)

        let phone = PhoneStandIn(folder: phoneFolder)
        for data in arrived.reversed() + transport.take() + arrived { try phone.inbox.receive(data) }
        #expect(try phone.inbox.waiting().count == 3)
        phone.restart()
        #expect(try phone.inbox.waiting().count == 3)
        try phone.add()
        for data in arrived { try phone.inbox.receive(data) }
        try phone.add()
        #expect(phone.added == ["m1", "s1", "m2"])

        try watch.receive(phone.pack(), now: noon)
        #expect(watch.waiting.isEmpty)
        #expect(try WatchStore(folder: watchFolder, now: noon).waiting.isEmpty)
    }
}

@Test func thePhoneStoppedBetweenAddingAndConfirmingLosesAndDoublesNothing() throws {
    try withFolders { watchFolder, phoneFolder in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        let transport = StandIn()
        let sender = WatchSender(store: watch, transport: transport)
        try watch.log(meal("m1"))
        sender.flush(now: noon)
        let phone = PhoneStandIn(folder: phoneFolder)
        for data in transport.take() { try phone.inbox.receive(data) }

        try phone.add(confirm: false)
        #expect(watch.waiting.map(\.id) == ["m1"])
        phone.restart()
        #expect(try phone.inbox.waiting().count == 1)
        try phone.add()
        #expect(phone.added == ["m1"])
        try watch.receive(phone.pack(), now: noon)
        #expect(watch.waiting.isEmpty)
    }
}

@Test func anEntryIsSentAgainUntilThePhoneHasIt() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        let transport = StandIn()
        let sender = WatchSender(store: watch, transport: transport)
        try watch.log(meal("m1"))
        transport.ready = false
        sender.flush(now: noon)
        #expect(transport.messages.isEmpty)
        transport.ready = true
        sender.flush(now: noon)
        sender.flush(now: noon + 10_000)
        #expect(transport.messages.count == 1)  // the system still holds it

        _ = transport.take()  // delivered, and the confirmation never came
        sender.flush(now: noon + 60)
        #expect(transport.messages.isEmpty)
        sender.flush(now: noon + 3601)
        #expect(transport.messages.count == 1)
    }
}

@Test func theNumbersLeftCountAWaitingEntryOnce() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        func receive() throws { try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon) }
        try receive()
        let target = pack.targets.rest.kcal
        #expect(watch.left(on: today)?.kcal == target - 500)

        try watch.log(meal("m1"))
        #expect(watch.left(on: today)?.kcal == target - 900)

        // The phone has added it and its total holds it: not counted again.
        pack.eaten.kcal = 900
        pack.added = ["m1"]
        try receive()
        #expect(watch.left(on: today)?.kcal == target - 900)

        // Undone here after the phone added it: taken off until the pack shows that too.
        try watch.log(undo("u1", of: "m1"))
        #expect(watch.left(on: today)?.kcal == target - 500)
        pack.eaten.kcal = 500
        pack.added = ["m1", "u1"]
        try receive()
        #expect(watch.left(on: today)?.kcal == target - 500)

        // Undone before the phone ever had it.
        try watch.log(meal("m2", kcal: 100))
        try watch.log(undo("u2", of: "m2"))
        #expect(watch.left(on: today)?.kcal == target - 500)
    }
}

@Test func aWaitingEntryShowsOnTopOfAnOlderPack() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        try watch.receive(.pack(JSONEncoder().encode(madePack())), now: noon)
        let tomorrow = noon + 86_400
        try watch.log(meal("m1", at: tomorrow))
        // A new day: the pack's total was for the day before.
        #expect(watch.eaten(on: "2030-01-02").kcal == 400)

        let workout = try #require(watch.nextWorkout)
        let press = workout.exercises[0]
        let before = watch.done(press, in: workout)
        try watch.log(set("s1", 1, at: tomorrow))
        #expect(watch.done(press, in: workout) == before.union([1]))
        #expect(watch.targets(on: "2030-01-02") == watch.pack?.targets.train)
        try watch.log(set("s2", 1, kind: .unset, at: tomorrow + 10))
        #expect(watch.done(press, in: workout) == before)
    }
}

@Test func aPackOrAnEntryWithAHigherVersionIsKeptAndChangesNothing() throws {
    try withFolders { watchFolder, phoneFolder in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        try watch.receive(.pack(JSONEncoder().encode(madePack())), now: noon)
        try watch.log(meal("m1"))
        let held = watch.pack

        var newer = try madePack()
        newer.version = 2
        newer.added = ["m1"]
        try watch.receive(.pack(JSONEncoder().encode(newer)), now: noon)
        #expect(watch.pack == held)
        #expect(watch.waiting.map(\.id) == ["m1"])
        #expect(watch.needsUpdate)

        // One whose outside says it is newer is kept without being opened.
        let message: [String: Any] = ["format": "fuel-pack", "version": 2, "pack": Data("another layout".utf8)]
        #expect(Wire.received(message) == .newer(Data("another layout".utf8)))
        try watch.receive(.newer(Data("another layout".utf8)), now: noon)
        let again = try WatchStore(folder: watchFolder, now: noon)
        #expect(again.pack == held)
        #expect(again.needsUpdate)
        #expect(try Data(contentsOf: watchFolder.appending(path: WatchStore.newerPackFile)) == Data("another layout".utf8))

        // A pack this version reads ends the notice.
        try again.receive(.pack(JSONEncoder().encode(madePack())), now: noon)
        #expect(!again.needsUpdate)

        let inbox = Inbox(folder: phoneFolder)
        let entry = #"{"format":"fuel-entry","version":2,"id":"n1","shape":"unknown"}"#
        let sent: [String: Any] = ["format": "fuel-entry", "version": 2, "entry": Data(entry.utf8)]
        try inbox.receive(try #require(Wire.entryData(in: sent)))
        #expect(try inbox.waiting() == [entry])
    }
}

@Test func anEntryCarriesWhenTheLiveATPWasCheckedAndNothingIsSentForThatAlone() throws {
    let link = StandIn()
    let store = try WatchStore(folder: .temporaryDirectory.appending(path: "check-\(UUID().uuidString)"), now: noon)
    let sender = WatchSender(store: store, transport: link)
    let check = ReadyCheck(at: noon.milliseconds - 7_200_000, checked: noon.milliseconds)
    sender.flush(now: noon, check: check)
    #expect(link.messages.isEmpty)
    try store.log(Entry(.weight, at: noon, timeZone: utc, id: "w1"))
    sender.flush(now: noon, check: check)
    #expect(link.messages.map { Wire.check(in: $0) } == [check])
    #expect(link.take().count == 1)
}

@Test func thePackTravelsCompressedAndArrivesAsItWas() throws {
    let json = try fixture("pack")
    let message = try Wire.pack(json)
    #expect((message["pack"] as? Data)?.count ?? .max < json.count / 2)
    #expect(Wire.received(message) == .pack(json))
    #expect(Wire.received(["format": "something-else"]) == nil)
}

@Test func theWatchWorksFromWhatItStoredWithNothingFromThePhone() throws {
    try withFolders { watchFolder, _ in
        try WatchStore(folder: watchFolder, now: noon).receive(.pack(fixture("pack")), now: noon)
        let watch = try WatchStore(folder: watchFolder, now: noon)
        let workout = try #require(watch.nextWorkout)
        #expect(workout.name == "Kitchen day")
        #expect(workout.exercises.map(\.name) == ["Wobble press", "Teapot row"])
        #expect(workout.exercises[0].target.hasPrefix("Target:"))
        #expect(watch.targets(on: today)?.p == 190)
        #expect(watch.pack?.saved.map(\.name) == ["Made-up bowl"])
        #expect(watch.lastWeight?.kg == 82.5)
    }
}

@Test func anEntryThePhoneHasNotConfirmedStaysHoweverOldItIs() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        try watch.log(meal("old", at: noon))
        let later = noon + 200 * 86_400
        try watch.receive(.pack(JSONEncoder().encode(madePack())), now: later)
        #expect(watch.waiting.map(\.id) == ["old"])
        #expect(try WatchStore(folder: watchFolder, now: later).waiting.map(\.id) == ["old"])
        var pack = try madePack()
        pack.added = ["old"]
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: later)
        #expect(watch.waiting.isEmpty)
    }
}

@Test func whatThePhoneDropsLeavesTheWatch() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        try watch.log(meal("before", at: noon - 3600))
        try watch.log(meal("after", at: noon + 3600))
        var pack = try madePack()
        pack.dropBefore = noon.milliseconds
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
        #expect(watch.waiting.map(\.id) == ["after"])
    }
}

@Test func afileThatIsNotTheListIsMovedAsideNotWrittenOver() throws {
    try withFolders { _, phoneFolder in
        try Files.write(Data("Made up".utf8), to: phoneFolder.appending(path: Inbox.file))
        let inbox = Inbox(folder: phoneFolder)
        try inbox.receive(try meal("m1").data())
        #expect(try inbox.waiting().count == 1)
        let names = try FileManager.default.contentsOfDirectory(atPath: phoneFolder.path)
        #expect(names.contains { $0.hasPrefix("inbox.unreadable-") })
    }
}

/// Stores the pack, as the watch app does when one arrives.
private func give(_ watch: WatchStore, _ pack: Pack) throws {
    try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
}

private func entry(_ id: String, _ kind: Entry.Kind, _ key: Entry.Key, at date: Date = noon) -> Entry {
    var entry = Entry(kind, at: date, timeZone: utc, id: id)
    entry.key = key
    return entry
}

/// Every set of a workout, ticked on the watch.
private func finish(_ watch: WatchStore, _ workout: Pack.Workout) throws {
    for exercise in workout.exercises {
        for set in 0..<exercise.sets {
            let key = Entry.Key(
                block: "made-up-a", cycle: workout.cycle, day: workout.day, slot: exercise.slot, set: set,
                exercise: exercise.exercise)
            try watch.log(entry("f\(workout.cycle)\(workout.day)\(exercise.slot)\(set)", .set, key))
        }
    }
}

@Test func theNextWorkoutIsThePagesChoiceNotAnEarlierOneLeftPartlyDone() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        pack.program?.next = .init(cycle: 0, day: 1)  // day 0 is still open
        try give(watch, pack)
        let days = try #require(pack.program?.days)
        #expect(watch.nextWorkout == days[1])
        try finish(watch, days[1])
        #expect(watch.nextWorkout == days[2])
        try finish(watch, days[2])
        try finish(watch, days[3])
        #expect(watch.nextWorkout == days[0])  // then the one left behind, as on the phone
    }
}

@Test func aConfirmedMealThePackNoLongerListsCountsAsNothing() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        pack.sendAgainFrom = nil  // as from an older phone app, which asks for nothing
        try give(watch, pack)
        try watch.log(meal("m1"))
        try watch.log(meal("m2", kcal: 100))
        pack.eaten.kcal = 1000
        pack.added = ["m1", "m2"]
        try give(watch, pack)
        try watch.log(undo("u2", of: "m2"))

        // Erased, or an older backup brought back: the total is without them and they are not listed.
        pack.eaten.kcal = 500
        pack.added = []
        try give(watch, pack)
        #expect(watch.eaten(on: today).kcal == 500)
    }
}

@Test func anUndoneSetThePhoneAlreadyHasIsNotShownAsDone() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        try give(watch, pack)
        try watch.log(set("s1", 1))
        pack.program?.days[0].exercises[0].rows[1].done = true
        pack.added = ["s1"]
        try give(watch, pack)
        let workout = try #require(watch.nextWorkout)
        let press = workout.exercises[0]
        #expect(watch.done(press, in: workout) == [0, 1])
        try watch.log(undo("u1", of: "s1"))
        #expect(watch.done(press, in: workout) == [0])
    }
}

@Test func anUndoOfTheLastSetOfAWorkoutGoesBackToIt() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        try give(watch, pack)
        let first = try #require(pack.program?.days[0])
        try finish(watch, first)
        // The phone added them all: the day is done there, and the next one is named.
        for index in first.exercises.indices {
            for row in 0..<first.exercises[index].sets { pack.program?.days[0].exercises[index].rows[row].done = true }
        }
        pack.program?.next = .init(cycle: 0, day: 1)
        pack.added = watch.waiting.map(\.id)
        try give(watch, pack)
        #expect(watch.nextWorkout?.day == 1)
        try watch.log(undo("u1", of: "f0000"))
        #expect(watch.nextWorkout?.day == 0)
    }
}

@Test func anUndoneSkipThePhoneAlreadyHasIsNotShownAsSkipped() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        try give(watch, pack)
        try watch.log(entry("k1", .skip, Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: 1)))
        pack.program?.days[0].exercises[1].skipped = true
        pack.added = ["k1"]
        try give(watch, pack)
        let workout = try #require(watch.nextWorkout)
        #expect(watch.skipped(workout.exercises[1], in: workout))
        try watch.log(undo("u1", of: "k1"))
        #expect(!watch.skipped(workout.exercises[1], in: workout))
    }
}

@Test func anUndoneWeightThePhoneAlreadyHasGivesWayToTheOneBeforeIt() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        try give(watch, pack)
        var weight = Entry(.weight, at: noon, timeZone: utc, id: "w1")
        weight.kg = 81
        try watch.log(weight)
        var held = Pack.Weight(day: today, kg: 81)
        held.from = "w1"
        held.before = .init(day: "2029-12-31", kg: 80)
        pack.weight = held
        pack.added = ["w1"]
        try give(watch, pack)
        #expect(watch.lastWeight?.kg == 81)
        try watch.log(undo("u1", of: "w1"))
        #expect(watch.lastWeight == Pack.Weight(day: "2029-12-31", kg: 80))
    }
}

@Test func aConfirmedUndoThatARestoreLostTakesNothingOff() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        pack.sendAgainFrom = nil  // as from an older phone app, which asks for nothing
        try give(watch, pack)
        try watch.log(meal("m1"))
        var weight = Entry(.weight, at: noon, timeZone: utc, id: "w1")
        weight.kg = 81
        try watch.log(weight)
        var held = Pack.Weight(day: today, kg: 81)
        held.from = "w1"
        held.before = .init(day: "2029-12-31", kg: 80)
        pack.eaten.kcal = 900
        pack.weight = held
        pack.added = ["m1", "w1"]
        try give(watch, pack)
        let backup = pack

        try watch.log(undo("u1", of: "m1"))
        try watch.log(undo("u2", of: "w1"))
        pack.eaten.kcal = 500
        pack.weight = Pack.Weight(day: "2029-12-31", kg: 80)
        pack.added = ["m1", "w1", "u1", "u2"]
        try give(watch, pack)
        #expect(watch.waiting.isEmpty)

        // The backup from before the undos is restored: it lists the meal and the weight, not their undos.
        try give(watch, backup)
        #expect(watch.eaten(on: today).kcal == 900)
        #expect(watch.lastWeight == held)
    }
}

// MARK: After a restore on the phone

/// A pack as the page writes it after a restore: the field by its name, as an older app would not have it.
private func give(_ watch: WatchStore, _ pack: Pack, sendAgainFrom: Int64, now: Date = noon) throws {
    var json = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(pack)) as? [String: Any])
    json["sendAgainFrom"] = sendAgainFrom
    try watch.receive(.pack(JSONSerialization.data(withJSONObject: json)), now: now)
}

@Test func afterARestoreTheWatchSendsAgainWhatThePhoneLost() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        let transport = StandIn()
        let sender = WatchSender(store: watch, transport: transport)
        var pack = try madePack()
        try give(watch, pack)
        try watch.log([meal("m1"), meal("m2", kcal: 100), set("s1", 1)])
        sender.flush(now: noon)
        _ = transport.take()
        pack.eaten.kcal = 1000
        pack.added = ["m1", "m2", "s1"]
        try give(watch, pack)
        sender.flush(now: noon + 10)
        #expect(watch.waiting.isEmpty && transport.messages.isEmpty)

        // The backup was made after the first meal.
        pack.eaten.kcal = 900
        pack.added = ["m1"]
        try give(watch, pack, sendAgainFrom: 0)
        #expect(watch.waiting.map(\.id) == ["m2", "s1"])
        #expect(watch.eaten(on: today).kcal == 1000)
        #expect(watch.setsDone().count == 1)
        // Started again on the same pack, it still knows. And it does not wait an hour.
        #expect(try WatchStore(folder: watchFolder, now: noon).waiting.map(\.id) == ["m2", "s1"])
        sender.flush(now: noon + 20)
        #expect(transport.take().count == 2)

        // In again: confirmed as ever, with the pack still saying that a restore happened.
        pack.eaten.kcal = 1000
        pack.added = ["m1", "m2", "s1"]
        try give(watch, pack, sendAgainFrom: 0)
        #expect(watch.waiting.isEmpty)
        #expect(watch.eaten(on: today).kcal == 1000)
    }
}

@Test func whatWasErasedOrDroppedIsNotSentAgain() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        pack.sendAgainFrom = nil  // as from an older phone app, which asks for nothing
        try watch.log([meal("early", at: noon - 3600), meal("late")])
        pack.added = ["early", "late"]
        try give(watch, pack)

        // Erased, or from an older phone app: nothing says there was a restore.
        pack.added = []
        try give(watch, pack)
        #expect(watch.waiting.isEmpty)

        // A restore after the erase: only what was done since the erase.
        try give(watch, pack, sendAgainFrom: noon.milliseconds - 1000)
        #expect(watch.waiting.map(\.id) == ["late"])

        // The button on the phone drops the ones that wait again, too.
        pack.dropBefore = noon.milliseconds + 1
        try give(watch, pack)
        #expect(watch.waiting.isEmpty)
        try give(watch, pack, sendAgainFrom: 0)
        #expect(watch.waiting.isEmpty)
    }
}

@Test func anEntryConfirmedMoreThanTwoDaysAgoIsNotSentAgainAndOneThatWaitsAgainStays() throws {
    try withFolders { watchFolder, _ in
        let watch = try WatchStore(folder: watchFolder, now: noon)
        var pack = try madePack()
        try watch.log([meal("old", at: noon - 86_400), meal("new")])
        pack.added = ["old", "new"]
        try give(watch, pack)
        pack.added = []
        try give(watch, pack, sendAgainFrom: 0, now: noon + 1.5 * 86_400)
        #expect(watch.waiting.map(\.id) == ["new"])
        try give(watch, pack, sendAgainFrom: 0, now: noon + 9 * 86_400)
        #expect(watch.waiting.map(\.id) == ["new"])
    }
}
