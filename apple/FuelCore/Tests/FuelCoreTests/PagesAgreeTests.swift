import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is Thursday, June 20, 2030, and 40 even days come before it. Each page is asked
// for the same folder of made-up records, as the phone asks them.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func beats(_ from: Int, _ count: Int, _ bpm: Double) -> BodyDays.Heart {
    .init(minute: Array(from..<from + count), bpm: Array(repeating: bpm, count: count))
}

private func + (a: BodyDays.Heart, b: BodyDays.Heart) -> BodyDays.Heart {
    .init(minute: a.minute + b.minute, bpm: a.bpm + b.bpm)
}

/// A night like the others and half an hour of running at noon.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = .init(
        bed: ms(day, -1), wake: ms(day, 7), inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 2, 80, 55)
    (record.breathing, record.wrist) = (14.04, 34.44)
    record.heart = beats(720, 30, 130)
    return record
}

/// A folder as the phone has it, with each day after `change`.
private func folder(_ change: (Int, inout BodyDays.Day) -> Void) throws -> URL {
    let folder = FileManager.default.temporaryDirectory.appending(path: "agree-\(UUID().uuidString)")
    let body = folder.appending(path: "Body")
    try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
    let records = (-40...0).map { n in
        var day = usualDay(n)
        change(n, &day)
        return day
    }
    for (month, days) in Dictionary(grouping: records, by: { String($0.k.prefix(7)) }) {
        try JSONEncoder().encode(days).write(to: body.appending(path: "\(month).json"))
    }
    // All read, up to the day after day 0.
    let read = #"{"version":8,"until":\#(date(1, 12).timeIntervalSinceReferenceDate),"found":[]}"#
    try Data(read.utf8).write(to: body.appending(path: "read.json"))
    return folder
}

private let start = ms(-1, 23 + 40 / 60.0)

/// An hour of dancing from 11:40 PM on day -1, so 20 minutes of it are that day's and 40 the next day's.
private func dance(effort: Double?, after: Bool = true) -> (Int, inout BodyDays.Day) -> Void {
    { n, day in
        if n == -1 {
            day.workouts = [
                .init(start: start, end: start + 3_600_000, name: "Dance", effort: effort, estimated: nil, fuel: nil)
            ]
            day.heart = day.heart! + beats(23 * 60 + 40, 20, 140)
        }
        if n == 0 {
            day.heart = after ? beats(0, 40, 140) + day.heart! : nil
            // A workout of the next day. It is not part of the day before.
            day.workouts = [
                .init(start: ms(0, 12), end: ms(0, 12.5), name: "Running", effort: nil, estimated: nil, fuel: nil)
            ]
        }
    }
}

/// The Load of day -1 and of its dance, as each page that has them gives them.
private func expectOneLoad(_ folder: URL, _ note: String) throws {
    let now = date(0, 13)
    let screen = try BodyScreen.reply(folder: folder, day: key(-1), now: now, calendar: calendar)
    let load = try BodyLoad.reply(folder: folder, day: key(-1), now: now, calendar: calendar)
    let week = try BodyWeek.reply(folder: folder, span: "week", now: now, calendar: calendar)
    let sleep = try BodySleep.reply(folder: folder, day: key(0), now: now, calendar: calendar)
    let table = try BodyScores.reply(folder: folder, now: now, calendar: calendar)
    let workout = try BodyWorkout.reply(folder: folder, day: key(-1), start: start, name: "Dance", calendar: calendar)
    // As the comparison with Apple asks for a day that is over.
    let rows = try BodyScores.rows(
        folder: folder, from: date(-7), through: date(-1), settings: ScoreSettings.bundled(), calendar: calendar)
    let day = try #require(screen.load)
    let mark = try #require(week.marks.first { $0.k == key(-1) })

    #expect(screen.k == key(-1) && load.k == key(-1))
    #expect(mark.load == day, "week view, \(note)")
    #expect(rows.last?.k == key(-1) && rows.last?.load == day, "rows up to the day, \(note)")
    #expect(load.load == day && load.line?.last?.load == day, "Load page, \(note)")
    #expect(sleep.need?.yesterday == day, "Sleep page, \(note)")
    #expect(table.days.first { $0.k == key(-1) }?.load == day, "Settings, \(note)")

    let row = try #require(screen.workouts.first { $0.name == "Dance" })
    #expect(screen.workouts.count == 1)
    #expect(workout.load == row.load, "workout page, \(note)")
    #expect(table.days.first { $0.k == key(-1) }?.workouts.first?.load == row.load, "Settings, \(note)")
}

@Suite struct PagesAgreeTests {
    @Test(arguments: [nil, 9.0]) func aWorkoutPastMidnightHasOneLoadOnEveryPage(effort: Double?) throws {
        let folder = try folder(dance(effort: effort))
        defer { try? FileManager.default.removeItem(at: folder) }
        try expectOneLoad(folder, effort == nil ? "no effort score" : "with an effort score")
        let workout = try BodyWorkout.reply(folder: folder, day: key(-1), start: start, name: "Dance", calendar: calendar)
        #expect(workout.minutes == 60 && workout.covered == 60 && workout.effort == nil)
    }

    @Test func aWorkoutPastMidnightWithNoHeartRateAfterItStillHasOneLoad() throws {
        let folder = try folder(dance(effort: 9, after: false))
        defer { try? FileManager.default.removeItem(at: folder) }
        try expectOneLoad(folder, "no heart rate the next day")
    }

    @Test func theWeekViewLeavesTodaysUnfinishedLoadOutOfItsMeansAsTheLoadPageDoes() throws {
        // At 9 AM today has a tenth of the other days' running behind it.
        let folder = try folder { n, day in
            if n == 0 { day.heart = beats(480, 3, 130) }
        }
        defer { try? FileManager.default.removeItem(at: folder) }
        let now = date(0, 9)
        let week = try BodyWeek.reply(folder: folder, span: "week", now: now, calendar: calendar)
        let half = try BodyWeek.reply(folder: folder, span: "half", now: now, calendar: calendar)
        let load = try BodyLoad.reply(folder: folder, day: key(0), now: now, calendar: calendar)
        let screen = try BodyScreen.reply(folder: folder, day: key(0), now: now, calendar: calendar)
        let usual = try #require(load.last7?.value)

        let title = try #require(week.title)
        #expect(title.contains(String(format: "and Load %.1f.", usual)), "\(title)")
        #expect(screen.week?.title == title)
        #expect(half.marks.last?.load == load.half?.marks.last?.value)
        // Today keeps its own bar.
        #expect(week.marks.last?.load == load.load)

        // Once the day is over it counts, for the week that ends with it.
        let over = try BodyScreen.reply(folder: folder, day: key(0), now: date(1, 9), calendar: calendar)
        let seven = week.marks.compactMap(\.load).reduce(0, +) / 7
        #expect(over.week?.title.contains(String(format: "and Load %.1f.", seven)) == true, "\(over.week?.title ?? "")")
    }

    @Test(arguments: ["wrist", "breathing"]) func theNoticeAndTheTileGiveTheSameDifference(id: String) throws {
        // Shown, the usual is 34.4 and 14.0, and the night 35.1 and 15.2. Taken off before rounding it is 0.6 and 1.1.
        let folder = try folder { n, day in
            if n == 0 { (day.wrist, day.breathing) = (35.06, 15.16) }
        }
        defer { try? FileManager.default.removeItem(at: folder) }
        let now = date(0, 13)
        let screen = try BodyScreen.reply(folder: folder, day: key(0), now: now, calendar: calendar)
        let page = try BodyReading.reply(folder: folder, id: id, day: key(0), now: now, calendar: calendar)
        let tile = try #require(screen.numbers.first { $0.id == id }?.diff)
        #expect(tile == (id == "wrist" ? 0.7 : 1.2))
        #expect(screen.warnings?.first { $0.id == id }?.diff == tile)
        #expect(page.now?.diff == tile)
    }

    @Test func theIPhoneAndTheWatchWarnOfTheSameReadingsAndOfNoneFarBelow() throws {
        // The usual is 34.4 and 14.0. One night is far above both, one far below both, and one each way.
        let nights: [(wrist: Double, breathing: Double, says: String?)] = [
            (35.4, 16, "Wrist temp up, Breathing up"), (33.4, 12, nil), (35.4, 12, "Wrist temp up"),
            (33.4, 16, "Breathing up"),
        ]
        for night in nights {
            let folder = try folder { n, day in
                if n == 0 { (day.wrist, day.breathing) = (night.wrist, night.breathing) }
            }
            defer { try? FileManager.default.removeItem(at: folder) }
            let now = date(0, 13)
            let screen = try BodyScreen.reply(folder: folder, day: key(0), now: now, calendar: calendar)
            let pack = try PackBody.make(folder: folder, now: now, calendar: calendar)
            #expect(pack.warnings == screen.warnings, "\(night)")
            #expect(BodyFace(pack, at: now, timeZone: calendar.timeZone).warning == night.says)
            #expect(screen.warnings?.map(\.short).joined(separator: ", ") == night.says)
            // A reading far below usual is still shown as below usual, on its tile and on its own page.
            for id in ["wrist", "breathing"] {
                let tile = try #require(screen.numbers.first { $0.id == id }?.diff)
                let page = try BodyReading.reply(folder: folder, id: id, day: key(0), now: now, calendar: calendar)
                #expect(page.now?.diff == tile && (tile > 0) == (screen.warnings?.contains { $0.id == id } ?? false))
            }
        }
    }
}
