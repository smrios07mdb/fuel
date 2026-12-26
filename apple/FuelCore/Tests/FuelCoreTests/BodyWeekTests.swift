import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is Thursday, June 20, 2030.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int) -> Date { BodyDays.add(day, to: today, calendar) }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func title(_ ready: [Double?], _ load: [Double?] = [], _ span: BodyWeek.Span = .week) -> String {
    let marks = ready.indices.map { i in
        let each = span == .half ? 7 : 1
        return BodyWeek.Mark(
            k: key((i + 1 - ready.count) * each - (each - 1)), ready: ready[i], load: load.isEmpty ? 4 : load[i],
            band: ready[i].flatMap { ready in settings.ready.bands.first { ready >= Double($0.from) }?.word })
    }
    return BodyWeek.title(marks, span, settings, calendar)
}

@Suite struct BodyWeekTests {
    @Test func aDipAfterHardDaysIsTheTitle() {
        // The week of docs/body/week.png.
        #expect(
            title([58, 66, 44, 31, 64, 77, 72], [8.6, 14.8, 16.2, 4.6, 6.8, 11.1, 12.6])
                == "ATP dipped after two hard days and was back by Wednesday.")
        #expect(
            title([60, 62, 60, 60, 66, 45, 66], [3, 3, 3, 3, 13, 3, 3])
                == "ATP dipped after a hard day and is back today.")
        #expect(
            title([60, 62, 60, 66, 45, 50, 55], [3, 3, 3, 14, 3, 3, 3])
                == "ATP dipped after a hard day and is not back yet.")
        #expect(title([60, 62, 60, 60, 60, 66, 45], [3, 3, 3, 3, 3, 14, 3]) == "ATP dipped after a hard day.")
        // An ordinary hour of lifting is not a hard day.
        #expect(!title([60, 62, 60, 60, 66, 45, 66], [3, 3, 3, 3, 12.9, 3, 3]).contains("dipped"))
        // A fall of 9 is no dip, nor is one three days after the hard day.
        #expect(!title([60, 60, 60, 66, 57, 66, 60], [3, 3, 3, 14, 3, 3, 3]).contains("dipped"))
        #expect(!title([60, 66, 66, 66, 45, 66, 60], [3, 14, 3, 3, 3, 3, 3]).contains("dipped"))
    }

    @Test func withoutADipTheTitleSaysHowReadyWent() {
        #expect(title([48, 52, 53, 58, 60, 62, 64]) == "ATP rose from about 51 to about 62 over the week.")
        #expect(title([64, 62, 60, 58, 53, 52, 48]) == "ATP fell from about 62 to about 51 over the week.")
        #expect(title([60, 61, 62, 60, 58, 61, 60]) == "ATP said Go every morning this week.")
        #expect(
            title([55, 60, 61, 30, 60, 58, 61])
                == "ATP was lowest on Monday, at 30, against about 59 on the other days.")
    }

    @Test func aWeekThatEndsOnADayThatIsOverNeverSaysToday() {
        func past(_ ready: [Double?], _ load: [Double?] = []) -> String {
            let marks = ready.indices.map { i in
                BodyWeek.Mark(
                    k: key(i - 6), ready: ready[i], load: load.isEmpty ? 4 : load[i],
                    band: ready[i].flatMap { ready in settings.ready.bands.first { ready >= Double($0.from) }?.word })
            }
            return BodyWeek.title(marks, .week, settings, calendar, endsToday: false)
        }
        #expect(
            past([58, 66, 44, 31, 40, 50, 72], [8.6, 14.8, 16.2, 4.6, 6.8, 11.1, 12.6])
                == "ATP dipped after two hard days and was back by Thursday.")
        #expect(past([60, 61, 62, 60, 58, 61, 60]) == "ATP said Go every morning that week.")
        #expect(past([60, 60, 60, 60, 66, 66, 40]).contains("lowest on Thursday"))
        #expect(!past([66, 66, 44, 31, 40, 45, 50], [3, 14, 16, 3, 3, 3, 3]).contains("yet"))
    }

    @Test func whenNothingStandsOutTheTitleIsPlain() {
        #expect(title([55, 60, 61, 55, 60, 58, 61]) == "ATP averaged 59 and Load 4.0. No day stands out.")
        #expect(title([nil, nil, nil, nil, nil, 60, 58]) == "ATP has a number on 2 days so far.")
        #expect(title([nil, nil, nil, nil, nil, nil, 58]) == "ATP has a number on 1 day so far.")
        #expect(title(Array(repeating: nil, count: 7)) == "No ATP yet for these days.")
        #expect(title(Array(repeating: nil, count: 26), [], .half) == "No ATP yet for these weeks.")
    }

    @Test func longerTimesSayDates() {
        var ready = [Double?](repeating: 60, count: 30)
        var load = [Double?](repeating: 4, count: 30)
        (load[10], load[11], ready[12]) = (14, 14, 40)
        #expect(
            title(ready, load, .month) == "ATP dipped most after two hard days from Jun 1 and was back by Jun 4.")
        // The way it went comes first in a month.
        for i in 20..<30 { ready[i] = 75 }
        #expect(title(ready, load, .month) == "ATP rose from about 60 to about 75 since May 22.")
        var weeks = [Double?](repeating: 60, count: 26)
        weeks[5] = 41
        #expect(
            title(weeks, [], .half)
                == "ATP was lowest in the week of Jan 25, at 41, against about 60 in the other weeks.")
    }

    /// A folder as the phone has it: made-up nights and food, no real reading.
    private func folder(_ days: Int) throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appending(path: "week-\(UUID().uuidString)")
        let body = folder.appending(path: "Body")
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        let records = (-days...0).map { n -> BodyDays.Day in
            var day = BodyDays.Day(k: key(n))
            let start = date(n).timeIntervalSince1970 * 1000
            let move = Double(abs(n) % 3) - 1
            day.night = .init(
                bed: start - 3_600_000, wake: start + 7 * 3_600_000, inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
            (day.hrv, day.hrvReadings, day.resting, day.breathing) = (50 + move * 6, 80, 55 - move * 3, 14)
            // A big walk on every other day.
            day.steps = n % 2 == 0 ? 9000 : 4000
            day.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 130, count: 30))
            return day
        }
        for (month, days) in Dictionary(grouping: records, by: { String($0.k.prefix(7)) }) {
            try JSONEncoder().encode(days).write(to: body.appending(path: "\(month).json"))
        }
        let log = #"{"training":{"blocks":{"a":{"sets":[{"done":true,"date":"\#(key(-1))"}]}}}}"#
        try Data(log.utf8).write(to: folder.appending(path: FileStore.dataFile))
        return folder
    }

    @Test func eachSpanHasItsMarksAndEndsToday() throws {
        let folder = try folder(330)
        defer { try? FileManager.default.removeItem(at: folder) }
        func reply(_ span: String) throws -> BodyWeek.Reply {
            try BodyWeek.reply(folder: folder, span: span, now: date(0).addingTimeInterval(12 * 3600), calendar: calendar)
        }
        let week = try reply("week")
        #expect(week.ok && week.marks.map(\.k) == (-6...0).map(key))
        #expect(week.marks.allSatisfy { $0.ready != nil && $0.load != nil && $0.band != nil && $0.to == nil })
        #expect(week.marks.map(\.lift) == [nil, nil, nil, nil, nil, true, nil])
        // Steps only: he was asleep at 11 PM each night, and has one day of sets.
        #expect(week.habits?.compared == 1)

        let month = try reply("month")
        #expect(month.marks.count == 30 && month.marks.suffix(7) == week.marks[...])
        #expect(month.habits == week.habits)

        let half = try reply("half")
        #expect(half.marks.count == 26 && half.marks.last?.k == key(-6) && half.marks.last?.to == key(0))
        #expect(half.marks.first?.k == key(-181))
        let mean = week.marks.compactMap(\.ready).reduce(0, +) / 7
        #expect(half.marks.last?.ready == mean.rounded())
        #expect(half.marks.allSatisfy { $0.ready != nil && $0.lift == nil })

        #expect(try reply("year") == .failed("year"))
    }

    @Test func aWeekWithFewScoresHasNoMeanAndAnEmptyPhoneStillAnswers() throws {
        let short = try folder(9)
        defer { try? FileManager.default.removeItem(at: short) }
        let now = date(0).addingTimeInterval(12 * 3600)
        let half = try BodyWeek.reply(folder: short, span: "half", now: now, calendar: calendar)
        // Ready starts after 7 nights, so there are 3 days of it.
        #expect(half.marks.last?.ready != nil && half.marks.dropLast().allSatisfy { $0.ready == nil })
        let none = FileManager.default.temporaryDirectory.appending(path: "none-\(UUID().uuidString)")
        let empty = try BodyWeek.reply(folder: none, span: "week", now: now, calendar: calendar)
        #expect(empty.ok && empty.marks.count == 7 && empty.title == "No ATP yet for these days.")
        #expect(empty.habits?.next != nil)
    }
}
