import Foundation
import Testing

@testable import FuelCore

// Past days looked at after a flight. Every number here is made up. Day 0 is Tuesday, December 31, 2030, and he was in
// Bogota on every day before it.
private let home = "America/Bogota"
private let places = [home, "Europe/Madrid", "America/Los_Angeles"]
private let settings = try! ScoreSettings.bundled()

private func calendar(_ zone: String) -> Calendar { HealthDays.calendar(TimeZone(identifier: zone)!) }
private func key(_ day: Int) -> String { DayZones.add(day, to: "2030-12-31") }
private func at(_ day: Int, _ hour: Double, _ zone: String = home) -> Date {
    HealthDays.start(of: key(day), calendar: calendar(zone))!.addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double, _ zone: String = home) -> Double {
    at(day, hour, zone).timeIntervalSince1970 * 1000
}
/// The time a reply gives, written by the zone beside it, as the page does.
private func written(_ ms: Double?, _ zone: String?) -> String? {
    guard let ms, let zone else { return nil }
    let parts = calendar(zone).dateComponents([.hour, .minute], from: Date(timeIntervalSince1970: ms / 1000))
    return String(format: "%d:%02d", parts.hour!, parts.minute!)
}

/// Every third dinner is at 9:40 PM, and the night after it is worse.
private func late(_ day: Int) -> Bool { day % 3 == 0 }

/// 10:50 PM to 6:45 AM, a walk at 7:30 AM and lifting in mTOR at 12:10 PM.
private func record(_ day: Int, knowsZone: Bool) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    (record.start, record.end) = (ms(day, 0), ms(day + 1, 0))
    let after = late(day - 1), move = Double(abs(day) % 2)
    record.night = .init(
        bed: ms(day, -70 / 60), wake: ms(day, 6.75), inBed: 7.9 * 3600, asleep: (after ? 5.5 : 7.6) * 3600)
    record.night?.zone = knowsZone ? home : nil
    (record.hrv, record.hrvReadings) = ((after ? 38 : 52) + move, 80)
    (record.resting, record.breathing) = (55 + move, 14)
    record.heart = .init(minute: Array(450..<485), bpm: Array(repeating: 130, count: 35))
    record.workouts = [
        .init(start: ms(day, 7.5), end: ms(day, 8 + 5 / 60), name: "Walking", effort: nil, estimated: nil, fuel: nil),
        .init(start: ms(day, 12 + 10 / 60), end: ms(day, 13 + 10 / 60), name: "Strength training", effort: 7,
            estimated: nil, fuel: true),
    ]
    var hours = [Double](repeating: 80, count: 24)
    if day == -3 { (hours[7], hours[8], hours[12], hours[13]) = (380, 200, 420, 260) } else { hours[3] += move * 20 }
    (record.burn, record.burnByHour) = (hours.reduce(0, +), hours)
    return record
}

/// The phone's folder: 40 days, last read at noon on day 0 where he was.
private func folder(
    zones: String = #","zones":[{"from":"","zone":"America/Bogota"}]"#, knowsZone: Bool = true
) throws -> URL {
    let folder = FileManager.default.temporaryDirectory.appending(path: "away-\(UUID().uuidString)")
    let body = folder.appending(path: "Body")
    try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
    for (month, days) in Dictionary(grouping: (-60...0).map { record($0, knowsZone: knowsZone) }, by: { String($0.k.prefix(7)) }) {
        try JSONEncoder().encode(days).write(to: body.appending(path: "\(month).json"))
    }
    let until = at(0, 12).timeIntervalSinceReferenceDate
    try Data(#"{"version":8,"until":\#(until),"last":\#(until),"found":[]\#(zones)}"#.utf8)
        .write(to: body.appending(path: "read.json"))
    var log: [String: Any] = [:]
    for day in -60 ... -1 {
        let dinner: [String: Any] = ["slot": "Dinner", "kcal": 800, "p": 40, "at": ms(day, late(day) ? 21 + 40 / 60 : 19)]
        log[key(day)] = ["complete": true, "entries": [dinner]]
    }
    try JSONSerialization.data(withJSONObject: ["log": log]).write(to: folder.appending(path: FileStore.dataFile))
    return folder
}

/// The same moment on day 0, looked at from each place.
private let now = at(0, 13)

@Suite struct PastDaysAwayTests {
    /// Also a night a sleep app wrote with no time zone.
    @Test(arguments: [true, false]) func aPastNightAndItsWorkoutsAreWrittenByTheClockWhereHeWas(
        knowsZone: Bool
    ) throws {
        let folder = try folder(knowsZone: knowsZone)
        defer { try? FileManager.default.removeItem(at: folder) }
        let days = try places.map {
            try BodyScreen.reply(folder: folder, day: key(-3), now: now, calendar: calendar($0))
        }
        let day = days[0]
        #expect(written(day.bed, day.zone) == "22:50" && written(day.wake, day.zone) == "6:45")
        #expect(day.workouts.map { written($0.start, $0.zone) } == ["7:30", "12:10"])
        #expect(days.allSatisfy { $0 == day })

        let sleeps = try places.map {
            try BodySleep.reply(folder: folder, day: key(-3), now: now, calendar: calendar($0))
        }
        #expect(written(sleeps[0].bed, sleeps[0].zone) == "22:50" && sleeps[0].usualBed == 22 * 60 + 50)
        #expect(sleeps.allSatisfy { $0 == sleeps[0] })

        let loads = try places.map { try BodyLoad.reply(folder: folder, day: key(-3), now: now, calendar: calendar($0)) }
        let reached = loads.map { ($0.reached ?? $0.passed).flatMap { written($0.at, $0.zone) } }
        #expect(reached[0] != nil && Set(reached).count == 1)

        // Settings lists the nights too.
        let rows = try places.map { try BodyScores.reply(folder: folder, now: now, calendar: calendar($0)).days[3] }
        #expect(written(rows[0].bed, rows[0].zone) == "22:50" && rows.allSatisfy { $0 == rows[0] })
    }

    @Test func aPastWorkoutKeepsItsHoursOfTheBurn() throws {
        let folder = try folder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let cards = try places.map {
            try BodyMoved.reply(folder: folder, id: "burn", day: key(-3), now: now, calendar: calendar($0))
        }
        let rows = cards[0].rows
        #expect(rows.map(\.name) == ["12 to 2 PM", "7 to 9 AM"])
        #expect(rows.first?.detail.hasPrefix("Your mTOR workout was in these hours.") == true)
        #expect(rows.last?.detail.hasPrefix("Walking was in these hours.") == true)
        #expect(rows.map(\.begins) == [ms(-3, 12), ms(-3, 7)] && rows.map(\.ends) == [ms(-3, 14), ms(-3, 9)])
        #expect(cards.allSatisfy { $0 == cards[0] })
    }

    @Test func theLateMealPatternStays() throws {
        let folder = try folder()
        defer { try? FileManager.default.removeItem(at: folder) }
        let weeks = try places.map { try BodyWeek.reply(folder: folder, span: "week", now: now, calendar: calendar($0)) }
        #expect(weeks[0].habits?.hurts.contains { $0.id == "lateMeal" && $0.name == "Last meal after 9 PM" } == true)
        #expect(weeks.allSatisfy { $0 == weeks[0] })
        // The night to day -2 follows the dinner at 9:40 PM on day -3.
        for id in ["hrv", "sleep"] {
            let cards = try places.map {
                try BodyMoved.reply(folder: folder, id: id, day: key(-2), now: now, calendar: calendar($0))
            }
            #expect(cards[0].rows.first { $0.id == "meal" }?.name == "Last meal at 9:40 PM")
            #expect(cards.allSatisfy { $0 == cards[0] })
        }
    }

    /// Records from before the zones were kept, and he never left.
    @Test func withNoTravelNothingChanges() throws {
        let (kept, old) = (try folder(), try folder(zones: ""))
        defer { for folder in [kept, old] { try? FileManager.default.removeItem(at: folder) } }
        for id in ["burn", "hrv", "sleep", "onTime"] {
            func card(_ folder: URL) throws -> BodyMoved.Reply {
                try BodyMoved.reply(folder: folder, id: id, day: key(-2), now: now, calendar: calendar(home))
            }
            #expect(try card(kept) == card(old))
        }
        func week(_ folder: URL) throws -> BodyWeek.Reply {
            try BodyWeek.reply(folder: folder, span: "month", now: now, calendar: calendar(home))
        }
        #expect(try week(kept) == week(old))
    }

    /// He lands in Madrid on day 0, and mTOR first sees it at 11 AM there, which is 5 AM in Bogota.
    @Test func theDayOfAFlightHasBothClocks() throws {
        let madrid = "Europe/Madrid"
        let seen = at(0, 11, madrid)
        let zones = DayZones(calendar(madrid), kept: DayZones(calendar(home)).changes, until: at(-1, 16), now: seen)
        #expect(zones.changes.map(\.from) == ["", key(1)] && zones.changes.last?.at == seen)
        #expect(zones.zone(at: ms(-1, 20)) == home && zones.zone(at: ms(0, 10.9, madrid)) == home)
        #expect(zones.zone(at: ms(0, 21, madrid)) == madrid && zones.zone(at: ms(1, 1, madrid)) == madrid)

        // It is saved with the rest, and holds on later reads and after the flight back.
        let saved = try JSONDecoder().decode([DayZones.Change].self, from: JSONEncoder().encode(zones.changes))
        let back = DayZones(calendar(home), kept: saved, until: at(9, 9, madrid), now: at(9, 20))
        #expect(back.zone(at: ms(0, 21, madrid)) == madrid && back.zone(at: ms(5, 12, madrid)) == madrid)
        #expect(back.zone(at: ms(-1, 20)) == home && back.zone(at: ms(9, 21)) == home)

        // Dinner that evening is at 9 PM, not at 3 PM.
        let dinner = HabitLog.Food(slot: "Dinner", kcal: 800, protein: 40, at: ms(0, 21, madrid))
        let log = HabitLog(food: [key(0): [dinner]], logged: [key(0): [dinner]])
        #expect(BodyHabits.lastMeal(log, key(0), settings.habits, back, inOneGoFrom: 21) == 21 * 60.0)
    }

    /// A move kept before the moment was, or seen only days later, holds from the first day of the new zone.
    @Test func aMoveWithNoMomentBeginsWithItsFirstDay() {
        let madrid = "Europe/Madrid"
        let old = DayZones(
            calendar(madrid), kept: [.init(from: "", zone: home), .init(from: key(1), zone: madrid)], until: at(3, 9),
            now: at(3, 12))
        #expect(old.zone(at: ms(0, 23, madrid)) == home && old.zone(at: ms(1, 0, madrid)) == madrid)
        let late = DayZones(calendar(madrid), kept: DayZones(calendar(home)).changes, until: at(-1, 9), now: at(6, 9))
        #expect(late.changes.map(\.from) == ["", key(1)] && late.zone(at: ms(1, 8, madrid)) == madrid)
    }
}
