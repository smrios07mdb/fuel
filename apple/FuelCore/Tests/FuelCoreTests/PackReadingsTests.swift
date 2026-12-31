import Foundation
import Testing

@testable import FuelCore

// Today's readings in the watch's pack (`docs/watch-sync.md`). Every number here is made up.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = .init(bed: ms(day, -1), wake: ms(day, 7), inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 6, 80, 55 - move * 3)
    (record.breathing, record.wrist) = (14 + move * 0.3, 34.5 + move * 0.1)
    let hours = (0..<24).map { (8..<18).contains($0) ? 1.0 : 0 }
    (record.steps, record.stepsByHour) = (10_000, hours.map { $0 * 1000 })
    (record.burn, record.burnByHour) = (1000, hours.map { $0 * 100 })
    record.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 60, count: 30))
    return record
}

/// The files of the iPhone app: 70 days and today, a weight a day with today's one lower, and Health read until `read`.
private func withPhone(
    unit: String = "lb", read: Date = date(0, 12.5), days: [BodyDays.Day]? = nil, _ body: (URL) throws -> Void
) throws {
    let folder = URL.temporaryDirectory.appending(path: "readings-\(UUID().uuidString)")
    defer { try? FileManager.default.removeItem(at: folder) }
    try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
    for (month, days) in Dictionary(grouping: days ?? (-70...0).map(usualDay), by: { $0.k.prefix(7) }) {
        try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
    }
    try Data(#"{"version":8,"until":\#(read.timeIntervalSinceReferenceDate),"found":[]}"#.utf8)
        .write(to: folder.appending(path: "Body/read.json"))
    var weights = (-9 ... -1).map { "\"\(key($0))\":82" }
    weights.append("\"\(key(0))\":81.62")
    try Data(#"{"settings":{"unit":"\#(unit)"},"weights":{\#(weights.joined(separator: ","))}}"#.utf8)
        .write(to: folder.appending(path: FileStore.dataFile))
    try body(folder)
}

@Suite struct PackReadingsTests {
    @Test func thePackCarriesTheTenReadingsAsTodayGetsThem() throws {
        try withPhone { folder in
            let body = try PackBody.make(folder: folder, now: date(0, 15), calendar: calendar)
            let page = try BodyScreen.reply(folder: folder, day: key(0), now: date(0, 15), calendar: calendar)
            let numbers = try #require(body.numbers)
            #expect(numbers.map(\.id) == [
                "hrv", "resting", "breathing", "steps", "onTime", "burn", "wrist", "vo2max", "weight", "asleep",
            ])
            // Weight's distance from usual is the one thing the page works out for itself.
            #expect(numbers.filter { $0.id != "weight" } == page.numbers.filter { $0.id != "weight" })
            let weight = try #require(numbers.first { $0.id == "weight" })
            #expect(weight.value == 81.62 && weight.usual == 82 && weight.diff == -0.9 && weight.tone == nil)
            #expect(body.counted == ms(0, 12.5))
        }
    }

    @Test func weightIsSetAgainstItsUsualInHisUnit() throws {
        try withPhone(unit: "kg") { folder in
            let body = try PackBody.make(folder: folder, now: date(0, 15), calendar: calendar)
            #expect(body.numbers?.first { $0.id == "weight" }?.diff == -0.4)
        }
        // The same made-up weights as the page's test.
        #expect(PackBody.weightDiff(81.62, 82, pounds: true) == -0.9)
        #expect(PackBody.weightDiff(81.64, 82.06, pounds: false) == -0.5)
        #expect(PackBody.weightDiff(82.01, 81.99, pounds: false) == 0)
    }

    @Test func nothingReadTodayHasNoTimeItWasCountedTo() throws {
        try withPhone(read: date(-1, 22), days: (-70 ... -1).map(usualDay)) { folder in
            let body = try PackBody.make(folder: folder, now: date(0, 12), calendar: calendar)
            #expect(body.counted == nil && body.numbers?.first { $0.id == "steps" }?.value == nil)
        }
    }

    @Test func stepsAloneStillGoWithNoScore() throws {
        var day = BodyDays.Day(k: key(0))
        day.steps = 4200
        try withPhone(days: [day]) { folder in
            let body = try PackBody.make(folder: folder, now: date(0, 15), calendar: calendar)
            #expect(body.ready == nil && body.numbers?.first { $0.id == "steps" }?.value == 4200)
        }
    }

    @Test func theReadingsAreLeftOutWithoutAppleHealthAndReadByTheWatch() throws {
        try withPhone { folder in
            let body = try PackBody.make(folder: folder, now: date(0, 15), calendar: calendar)
            #expect(body.withoutScores.numbers == nil && body.withoutScores.counted == nil)
            #expect(body.withoutReadings.numbers == nil && body.withoutReadings.counted == nil)
            #expect(body.withoutReadings.ready == body.ready && body.ready != nil)

            var json = try #require(JSONSerialization.jsonObject(with: fixture("pack")) as? [String: Any])
            json["chosen"] = ["weight", "steps", "something new"]
            let data = try Wire.adding(body, to: JSONSerialization.data(withJSONObject: json))
            let pack = try JSONDecoder().decode(Pack.self, from: data)
            #expect(pack.chosen == ["weight", "steps", "something new"])
            #expect(pack.body?.numbers == body.numbers && pack.body?.counted == body.counted)
            // An older iPhone app sends neither.
            json["chosen"] = nil
            let old = try JSONDecoder().decode(Pack.self, from: JSONSerialization.data(withJSONObject: json))
            #expect(old.chosen == nil && old.body?.numbers == nil)
        }
    }

    @Test func anotherUnitHasTheScoresWorkedOutAgain() throws {
        #expect(TrainingLog(pounds: true) != TrainingLog())
        try withPhone(unit: "lb") { folder in
            let data = try Data(contentsOf: folder.appending(path: FileStore.dataFile))
            #expect(try TrainingLog(data).pounds)
        }
        #expect(try !TrainingLog(Data(#"{"settings":"damaged"}"#.utf8)).pounds)
    }
}

private func fixture(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}
