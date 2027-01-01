import Foundation
import Testing

@testable import FuelCore

// Why ATP is what it is, from the watch to the file the Mac reads (docs/watch-sync.md). Every number here is made up.

private let calendar = HealthDays.calendar(TimeZone(identifier: "UTC")!)
private let settings = try! ScoreSettings.bundled()
/// 9 AM on Tuesday 2030-01-01.
private let nine = Date(timeIntervalSince1970: 1_893_488_400)
private let build = "1.0 (71)"

/// The live number after a night this many points of Sleep above or under a usual of 80.
private func live(_ sleep: Double = 0, morning: Double = 72) -> LiveReady {
    var body = PackBody(day: "2030-01-01")
    body.ready = .init(day: body.day, value: morning, band: "Go")
    body.sleep = .init(day: body.day, value: 80 + sleep)
    var usual = PackBody.Live()
    (usual.sleep, usual.recentSleep) = (80, 80)
    var night = PackBody.Live.Night()
    night.breathing = .init(value: 17.25, mean: 14, spread: 1)
    usual.night = night
    body.live = usual
    return LiveReady(body, nil, now: nine, settings: settings, calendar: calendar)!
}

private func record(_ at: Date, _ sleep: Double = 0) -> ReadyRecord { ReadyRecord(live(sleep), at: at, watch: build) }

private final class StandIn: RecordTransport {
    var (ready, busy) = (true, false)
    var messages: [[String: Any]] = []
    func send(_ message: [String: Any]) { messages.append(message) }
    var records: [[ReadyRecord]] { messages.compactMap(Wire.records(in:)) }
}

private func temporary() -> URL { .temporaryDirectory.appending(path: "atp-\(UUID().uuidString)") }

@Suite struct ReadyRecordTests {
    @Test func aRecordSaysWhatEachReadingGaveAndNoReadingItself() throws {
        let one = record(nine, -10)
        #expect(one.sleep.readings == ["night": -0.5, "recent": 0])
        #expect(one.sleep.mark == "Lowering")
        #expect(Set(one.vitals.readings.keys) == ["breathing"])
        #expect((one.activity.readings, one.activity.mark) == ([:], nil))
        #expect((one.value, one.morning, one.watch) == (live(-10).value, 72, build))
        let text = String(decoding: try JSONEncoder().encode(one), as: UTF8.self)
        // The breathing rate that was read, and its usual.
        #expect(!text.contains("17.25") && !text.contains("14"))
        for part in [one.activity, one.vitals, one.sleep] {
            #expect(part.readings.values.allSatisfy { (-1...1).contains($0) })
        }
    }

    @Test func onlyAChangeIsSentAndAllThatWaitsGoesTogether() {
        let (folder, link) = (temporary(), StandIn())
        let box = ReadyOutbox(folder: folder, transport: link)
        box.note(live(), now: nine, watch: build)
        box.flush(now: nine)
        #expect(link.records.map(\.count) == [1])
        // The same number, and nothing known.
        box.note(live(), now: nine + 1200, watch: build)
        box.note(nil, now: nine + 1300, watch: build)
        box.flush(now: nine + 1300)
        #expect(link.messages.count == 1)
        // Two changes in the 10 minutes after a message wait, and then go as one.
        box.note(live(-10), now: nine + 1400, watch: build)
        box.flush(now: nine + 1400)
        box.note(live(-20), now: nine + 1500, watch: build)
        box.note(live(-10), now: nine + 1600, watch: build)
        box.flush(now: nine + 1600)
        #expect(link.records.map(\.count) == [1, 1])
        box.flush(now: nine + 2000)
        #expect(link.records.map(\.count) == [1, 1, 2])
        box.flush(now: nine + 9000)
        #expect(link.messages.count == 3)
    }

    @Test func anotherMorningOrAnotherBuildIsAChange() {
        let link = StandIn()
        let box = ReadyOutbox(folder: temporary(), transport: link)
        box.note(live(), now: nine, watch: build)
        box.note(live(morning: 70), now: nine + 60, watch: build)
        box.note(live(morning: 70), now: nine + 120, watch: "1.0 (72)")
        box.flush(now: nine + 120)
        #expect(link.records.first?.map(\.morning) == [72, 70, 70])
    }

    @Test func withThePhoneAwayTheyGatherOnTheWatchAndOutliveARestart() {
        let (folder, link) = (temporary(), StandIn())
        link.busy = true
        let box = ReadyOutbox(folder: folder, transport: link)
        for i in 0..<60 { box.note(live(i % 2 == 0 ? 0 : -20), now: nine + Double(i) * 700, watch: build) }
        box.flush(now: nine + 50_000)
        link.ready = false
        link.busy = false
        box.flush(now: nine + 50_000)
        #expect(link.messages.isEmpty)
        link.ready = true
        ReadyOutbox(folder: folder, transport: link).flush(now: nine + 50_000)
        #expect(link.records.first?.count == 50)
        #expect(link.records.first?.last?.at == (nine + 59 * 700).milliseconds)
    }

    @Test func aChangeOnTheFaceGoesWithTheNextMessageOnce() {
        let (folder, link) = (temporary(), StandIn())
        let box = ReadyOutbox(folder: folder, transport: link)
        box.note(live(), now: nine, watch: build)
        for (after, sleep) in [(300.0, 0.0), (600, -10), (900, -10), (1200, -20)] {
            ReadyRecord.noteOnFace(live(sleep), in: folder, now: nine + after, watch: build)
        }
        ReadyRecord.noteOnFace(nil, in: folder, now: nine + 1250, watch: build)
        // The app wakes and sees what the face showed last.
        box.note(live(-20), now: nine + 1300, watch: build)
        box.flush(now: nine + 1300)
        #expect(link.records.first?.map(\.at) == [0, 600, 1200].map { (nine + $0).milliseconds })
        box.note(live(-20), now: nine + 2600, watch: build)
        box.flush(now: nine + 2600)
        #expect(link.messages.count == 1)
    }

    @Test func healthOffClearsTheWatchToo() throws {
        let (folder, link) = (temporary(), StandIn())
        let box = ReadyOutbox(folder: folder, transport: link)
        ReadyRecord.noteOnFace(live(-10), in: folder, now: nine, watch: build)
        box.note(live(), now: nine + 60, watch: build)
        LiveWhy.note(live(), in: folder, settings: try ScoreSettings.bundled())
        #expect(FileManager.default.fileExists(atPath: folder.appending(path: LiveWhy.file).path))
        box.clear()
        box.flush(now: nine + 9000)
        #expect(link.messages.isEmpty)
        #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path) == [])
    }

    @Test func aCheckSaysWhichRecordStillHoldsAndNeverMakesAMessage() {
        let (folder, link) = (temporary(), StandIn())
        let box = ReadyOutbox(folder: folder, transport: link)
        #expect(box.check == nil)
        box.note(live(), now: nine, watch: build)
        box.flush(now: nine)
        #expect(Wire.check(in: link.messages[0]) == ReadyCheck(at: nine.milliseconds, checked: nine.milliseconds, shown: live().shown))
        // The same number an hour later: a new check of the same record, and nothing is sent or written for it.
        let file = folder.appending(path: ReadyOutbox.file)
        let written = try? Data(contentsOf: file)
        box.note(live(), now: nine + 3600, watch: build)
        box.flush(now: nine + 3600)
        #expect(box.check == ReadyCheck(at: nine.milliseconds, checked: (nine + 3600).milliseconds, shown: live().shown))
        #expect(link.messages.count == 1)
        #expect((try? Data(contentsOf: file)) == written)
        // With no live number nothing was checked.
        box.note(nil, now: nine + 4000, watch: build)
        #expect(box.check?.checked == (nine + 3600).milliseconds)
        // A new number is a new record, and the check is of that one.
        box.note(live(-10), now: nine + 4200, watch: build)
        let changed = (nine + 4200).milliseconds
        #expect(box.check == ReadyCheck(at: changed, checked: changed, shown: live(-10).shown))
        box.clear()
        #expect(box.check == nil)
    }

    @Test func aCheckRidesOnBothKindsOfMessageAndChangesNeither() throws {
        let check = ReadyCheck(at: nine.milliseconds, checked: (nine + 600).milliseconds)
        let messages = [Wire.entry(Data("an entry".utf8), check: check), try Wire.records([record(nine)], check: check)]
        for message in messages {
            #expect(Wire.check(in: message) == check)
            #expect(PropertyListSerialization.propertyList(message, isValidFor: .binary))
        }
        // What an app that does not know the field reads.
        #expect(Wire.entryData(in: messages[0]) == Data("an entry".utf8))
        #expect(Wire.records(in: messages[1]) == [record(nine)])
        // From an older watch app, and one that cannot be read.
        #expect(Wire.check(in: Wire.entry(Data())) == nil)
        #expect(Wire.check(in: ["format": "fuel-entry", "check": Data("no".utf8)]) == nil)
    }

    @Test func anOlderPhonePassesOverTheMessageAndANewerOneIsPassedOverHere() throws {
        var message = try Wire.records([record(nine)])
        #expect(Wire.entryData(in: message) == nil)
        #expect(Wire.received(message) == nil)
        #expect(Wire.records(in: message)?.count == 1)
        #expect(Wire.records(in: Wire.entry(Data())) == nil)
        message["version"] = 2
        #expect(Wire.records(in: message) == nil)
        // What travels must be of the kinds the system takes.
        #expect(PropertyListSerialization.propertyList(message, isValidFor: .binary))
    }
}

@Suite struct ReadyLogTests {
    private func kept(_ folder: URL) throws -> ReadyLog.Kept {
        try JSONDecoder().decode(ReadyLog.Kept.self, from: Data(contentsOf: folder.appending(path: ReadyLog.file)))
    }

    private func started() throws -> (URL, ReadyLog) {
        let folder = temporary()
        let log = ReadyLog(folder: folder)
        try log.connected(true, now: nine)
        return (folder, log)
    }

    @Test func itKeeps7DaysOnceEachWithThePhonesBuild() throws {
        let (folder, log) = try started()
        let old = record(nine - 6 * 86_400)
        try log.take([record(nine), old], connected: true, now: nine, phone: "1.0 (72)")
        try log.take([record(nine)], connected: true, now: nine, phone: "1.0 (73)")
        #expect(try kept(folder).records.map(\.at) == [old.at, nine.milliseconds])
        #expect(try kept(folder).records.map(\.phone) == ["1.0 (72)", "1.0 (72)"])
        // A pack is enough for the old ones to go.
        try log.connected(true, now: nine + 2 * 86_400)
        #expect(try kept(folder).records.map(\.at) == [nine.milliseconds])
    }

    @Test func theNewestIsTheOneWithTheLatestTimeAndOffLeavesNone() throws {
        let (folder, log) = try started()
        #expect(ReadyLog.newest(in: folder) == nil)
        try log.take([record(nine), record(nine - 3600)], connected: true, now: nine)
        #expect(ReadyLog.newest(in: folder)?.at == nine.milliseconds)
        try log.connected(false, now: nine)
        #expect(ReadyLog.newest(in: folder) == nil)
        #expect(ReadyLog.newest(in: temporary()) == nil)
    }

    @Test func aCheckCountsForItsOwnRecordAndOnlyForward() throws {
        let (folder, log) = try started()
        func check(_ at: Date, _ checked: Date) -> ReadyCheck {
            ReadyCheck(at: at.milliseconds, checked: checked.milliseconds)
        }
        // With the record, later with an entry, and then one that comes late.
        try log.take([record(nine)], check: check(nine, nine), connected: true, now: nine)
        #expect(try kept(folder).records.last?.checked == nil)
        #expect(try log.take(check: check(nine, nine + 1800), connected: true, now: nine + 1810))
        #expect(try !log.take(check: check(nine, nine + 600), connected: true, now: nine + 1820))
        #expect(ReadyLog.newest(in: folder)?.checked == (nine + 1800).milliseconds)
        // The watch has a newer number that is not here yet: the old one must not look current.
        #expect(try !log.take(check: check(nine + 2000, nine + 2400), connected: true, now: nine + 2400))
        #expect(ReadyLog.newest(in: folder)?.checked == (nine + 1800).milliseconds)
        // The newer number arrives with no check, as from an older watch app.
        try log.take([record(nine + 2000, -10)], connected: true, now: nine + 2500)
        #expect(ReadyLog.newest(in: folder)?.checked == nil)
        // A clock ahead of the phone's counts as now.
        try log.take(check: check(nine + 2000, nine + 90_000), connected: true, now: nine + 3000)
        #expect(ReadyLog.newest(in: folder)?.checked == (nine + 3000).milliseconds)
    }

    @Test func aCheckBringsNothingInWithHealthOffOrAfterAnErase() throws {
        let (folder, log) = try started()
        let check = ReadyCheck(at: nine.milliseconds, checked: (nine + 100).milliseconds)
        try log.take([record(nine)], connected: true, now: nine)
        try log.erase(now: nine + 60)
        #expect(try !log.take(check: check, connected: true, now: nine + 100))
        try log.connected(false, now: nine + 120)
        #expect(try !log.take(check: check, connected: true, now: nine + 130))
        #expect(try kept(folder).records.isEmpty)
    }

    @Test func itIsOutOfTheBackupAlsoAfterItIsWrittenAnew() throws {
        let (folder, log) = try started()
        for i in 0..<2 {
            try log.take([record(nine + Double(i))], connected: true, now: nine + 5)
            var file = folder.appending(path: ReadyLog.file)
            file.removeAllCachedResourceValues()
            #expect(try file.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)
        }
    }

    @Test func healthOffClearsItAndKeepsLateOnesOut() throws {
        let (folder, log) = try started()
        try log.take([record(nine)], connected: true, now: nine)
        try log.connected(false, now: nine + 60)
        #expect(try kept(folder).records.isEmpty)
        // The watch did not know yet. The file's word counts, not the stand-in.
        try log.take([record(nine + 90)], connected: true, now: nine + 100)
        #expect(try kept(folder).records.isEmpty)
        try log.connected(true, now: nine + 200)
        try log.take([record(nine + 90), record(nine + 300)], connected: true, now: nine + 300)
        #expect(try kept(folder).records.map(\.at) == [(nine + 300).milliseconds])
    }

    @Test func eraseClearsItAndTheNextChangeComesIn() throws {
        let (folder, log) = try started()
        try log.take([record(nine)], connected: true, now: nine)
        try log.erase(now: nine + 60)
        #expect(try kept(folder).records.isEmpty)
        try log.take([record(nine + 30), record(nine + 90)], connected: true, now: nine + 100)
        #expect(try kept(folder).records.map(\.at) == [(nine + 90).milliseconds])
    }

    @Test func anEraseThatCannotBeWrittenIsDoneBeforeTheNextChange() throws {
        let (folder, log) = try started()
        try log.take([record(nine)], connected: true, now: nine)
        let place = folder.appending(path: "ATP").path
        try FileManager.default.setAttributes([.posixPermissions: 0o500], ofItemAtPath: place)
        #expect(throws: (any Error).self) { try log.erase(now: nine + 60) }
        try FileManager.default.setAttributes([.posixPermissions: 0o700], ofItemAtPath: place)
        try log.take([record(nine + 90)], connected: true, now: nine + 100)
        #expect(try kept(folder).records.map(\.at) == [(nine + 90).milliseconds])
    }

    @Test func beforeThePageHasSaidTheLastWordToTheWidgetsCounts() throws {
        for connected in [true, false] {
            let folder = temporary()
            let log = ReadyLog(folder: folder)
            try log.take([record(nine)], connected: connected, now: nine)
            let file = folder.appending(path: ReadyLog.file)
            #expect(FileManager.default.fileExists(atPath: file.path) == connected)
        }
    }

    @Test func aFileThatIsClosedIsNotWrittenOver() throws {
        let (folder, log) = try started()
        try log.take([record(nine)], connected: true, now: nine)
        let file = folder.appending(path: ReadyLog.file)
        try FileManager.default.setAttributes([.posixPermissions: 0], ofItemAtPath: file.path)
        #expect(throws: (any Error).self) { try log.take([record(nine + 60)], connected: true, now: nine + 60) }
        try FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file.path)
        #expect(try kept(folder).records.count == 1)
    }
}
