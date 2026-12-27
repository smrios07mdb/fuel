import Foundation
import Testing

@testable import FuelCore

// When the watch's and the widgets' scores are worked out again. Every number here is made up.
private let zone = TimeZone(identifier: "America/New_York")!
private let calendar = HealthDays.calendar(zone)
private func at(_ day: String, _ hour: Double) -> Date {
    HealthDays.start(of: day, calendar: calendar)!.addingTimeInterval(hour * 3600)
}
private let noon = at("2030-06-20", 12)

/// Health with steps only.
private struct Steps: BodyStore.Source {
    var count: Double

    func first(_ kind: BodyStore.Kind) -> Date? { kind == .steps ? at("2030-06-01", 0) : nil }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }
    func readings(days: [Range<Date>], nights: Range<Date>) -> BodyDays.Readings {
        var read = BodyDays.Readings()
        if days.contains(where: { $0.contains(at("2030-06-19", 0)) }) { read.steps[at("2030-06-19", 10)] = count }
        return read
    }
}

/// mTOR's data: food, one workout of two sets, a weight and an age.
private struct Log {
    var kcal = 420
    var reps = 8
    var ticked = true
    var end = "1907900600000"
    var kg = 80.0
    var age = 40

    var json: String {
        """
        {"days":{"2030-06-20":{"entries":[{"name":"Made-up oats","kcal":\(kcal),"p":14}]}},
         "profile":{"age":\(age)},"weights":{"2030-06-20":\(kg)},
         "training":{"blocks":{"b1":{"sets":[
           {"done":true,"date":"2030-06-19","at":1907900000000,"cycle":0,"day":0,"reps":\(reps)},
           {"done":\(ticked),"date":"2030-06-19","at":1907900300000,"cycle":0,"day":0,"reps":8}],
           "times":{"0|0":{"start":1907899900000,"end":\(end)}}}}}}
        """
    }
}

@Suite final class ScoreInputsTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "inputs-\(UUID().uuidString)")
    private var body: URL { folder.appending(path: "Body") }
    private var gate = ScoreGate()
    private var runs = 0

    init() throws {
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        try save(Log())
        try write("read.json", #"{"until":1}"#)
        try write("2030-06.json", "[]")
    }

    deinit { try? FileManager.default.removeItem(at: folder) }

    private func save(_ log: Log) throws {
        try Data(log.json.utf8).write(to: folder.appending(path: FileStore.dataFile), options: .atomic)
    }

    private func write(_ name: String, _ text: String) throws {
        try Data(text.utf8).write(to: body.appending(path: name), options: .atomic)
    }

    private func inputs(
        connected: Bool = true, now: Date = noon, _ calendar: Calendar = calendar
    ) throws -> ScoreInputs {
        try ScoreInputs(folder: folder, connected: connected, now: now, calendar: calendar)
    }

    /// True when the work ran.
    private func ran(_ inputs: ScoreInputs?, worked: Bool = true) -> Bool {
        let before = runs
        gate.run(inputs) {
            runs += 1
            return worked
        }
        return runs > before
    }

    @Test func theFirstTimeAfterTheAppStartsRuns() throws {
        #expect(ran(try inputs()))
        #expect(!ran(try inputs()))
    }

    @Test func aSaveOfFoodAloneRunsNothing() throws {
        #expect(ran(try inputs()))
        try save(Log(kcal: 990))
        // Later the same day.
        #expect(!ran(try inputs(now: at("2030-06-20", 21))))
    }

    @Test(arguments: [
        Log(reps: 8, ticked: false), Log(end: "1907901200000"),
    ])
    private func aChangeOfTrainingRuns(_ log: Log) throws {
        #expect(ran(try inputs()))
        try save(log)
        #expect(ran(try inputs()))
    }

    @Test func aChangeOfWeightRuns() throws {
        #expect(ran(try inputs()))
        try save(Log(kg: 79.4))
        #expect(ran(try inputs()))
    }

    @Test func aChangeOfAgeRuns() throws {
        #expect(ran(try inputs()))
        try save(Log(age: 41))
        #expect(ran(try inputs()))
    }

    @Test(arguments: ["read.json", "2030-06.json", "2030-05.json"])
    func aChangeOfTheHealthReadingsRuns(_ name: String) throws {
        #expect(ran(try inputs()))
        try write(name, #"[{"k":"2030-06-19","steps":5000}]"#)
        #expect(ran(try inputs()))
    }

    @Test func aReadOfHealthRunsAndItsFilesAreTheOnesLookedAt() async throws {
        try FileManager.default.removeItem(at: body)
        #expect(ran(try inputs()))
        let store = BodyStore(folder: folder)
        try await store.update(from: Steps(count: 4000), now: noon, calendar: calendar)
        #expect(ran(try inputs()))
        #expect(!ran(try inputs()))
        try await store.update(from: Steps(count: 4100), now: at("2030-06-20", 13), calendar: calendar)
        #expect(ran(try inputs()))
    }

    @Test func aNewDayOrAnotherTimeZoneRuns() throws {
        #expect(ran(try inputs()))
        #expect(ran(try inputs(now: at("2030-06-21", 0))))
        let west = HealthDays.calendar(TimeZone(identifier: "America/Chicago")!)
        #expect(ran(try inputs(now: at("2030-06-21", 12), west)))
    }

    @Test func theHealthSwitchRunsBothWays() throws {
        #expect(ran(try inputs(connected: false)))
        #expect(ran(try inputs(connected: true)))
        #expect(ran(try inputs(connected: false)))
    }

    /// The work writes these itself, so they must not set it off again.
    @Test func theScoresKeptBesideTheReadingsRunNothing() throws {
        #expect(ran(try inputs()))
        try write("watch.json", "{}")
        try write("today.json", "{}")
        #expect(!ran(try inputs()))
    }

    @Test func workThatDidNotGoWellRunsAgain() throws {
        #expect(ran(try inputs(), worked: false))
        #expect(ran(try inputs()))
        #expect(!ran(try inputs()))
        gate.forget()
        #expect(ran(try inputs()))
    }

    @Test func withInputsThatCannotBeReadItAlwaysRuns() throws {
        #expect(ran(try inputs()))
        #expect(ran(nil))
        #expect(ran(nil))
        #expect(ran(try inputs()))
    }
}
