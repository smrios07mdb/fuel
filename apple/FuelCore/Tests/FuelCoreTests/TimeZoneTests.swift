import Foundation
import Testing

@testable import FuelCore

// Flights to other time zones. Every number here is made up.
private let settings = try! ScoreSettings.bundled()
private let watch = "com.apple.health.WATCH"
private let home = "America/New_York"

private func calendar(_ zone: String) -> Calendar { HealthDays.calendar(TimeZone(identifier: zone)!) }
private func at(_ k: String, _ hour: Double, _ zone: String) -> Date {
    HealthDays.start(of: k, calendar: calendar(zone))!.addingTimeInterval(hour * 3600)
}
private func key(_ day: Int) -> String {
    HealthDays.key(BodyDays.add(day, to: at("2030-01-01", 12, "GMT"), calendar("GMT")), calendar("GMT"))
}

/// The nights, walks and runs of a made-up traveller, by the clock where he is.
private struct Traveller: BodyStore.Source {
    /// The zone he wakes up in, for each day.
    var zones: [String]
    private let all: BodyDays.Readings

    init(zones: [String], knowsZone: Bool) {
        self.zones = zones
        all = Self.readings(zones, knowsZone: knowsZone)
    }

    func first(_ kind: BodyStore.Kind) -> Date? { at(key(0), 0, zones[0]) }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }

    func readings(days: [Range<Date>], nights: Range<Date>) -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        var read = BodyDays.Readings()
        read.sleep = all.sleep.filter { $0.start < nights.upperBound && $0.end > nights.lowerBound }
        read.hrv = all.hrv.filter { nights.contains($0.start) }
        read.heart = all.heart.filter { days.contains($0.at) }
        read.workouts = all.workouts.filter { days.contains($0.start) }
        read.steps = all.steps.filter { days.contains($0.key) }
        return read
    }

    private static func readings(_ zones: [String], knowsZone: Bool) -> BodyDays.Readings {
        var read = BodyDays.Readings()
        for day in zones.indices {
            let (k, here, move) = (key(day), zones[day], Double(day % 3) - 1)
            let (bed, wake) = (at(k, -1 + move * 0.1, here), at(k, 7 + move * 0.1, here))
            let night = BodyDays.Sleep(start: bed, end: wake, stage: .core, source: watch, zone: knowsZone ? here : nil)
            read.sleep.append(night)
            for i in 0..<30 {
                let time = bed.addingTimeInterval(Double(i) * 900 + 60)
                read.hrv.append(.init(start: time, end: time, value: 50 + move * 4, source: watch))
            }
            // A run each morning, and rowing each evening with an effort score and no heart rate. He flies after noon.
            let evening = zones[min(day + 1, zones.count - 1)]
            let (run, late) = (at(k, 8, here), at(k, 23, evening))
            for minute in 0..<30 {
                read.heart.append(.init(at: run.addingTimeInterval(Double(minute) * 60), bpm: 140))
                read.heart.append(.init(at: late.addingTimeInterval(Double(minute) * 60), bpm: 60))
            }
            read.workouts.append(
                .init(start: at(k, 8, here), end: at(k, 8.5, here), name: "Running", source: watch))
            read.workouts.append(
                .init(start: at(k, 21, evening), end: at(k, 21.5, evening), name: "Rowing", source: watch, rated: 5))
            for hour in 7..<12 { read.steps[at(k, Double(hour), here)] = 100 }
            for hour in 18..<24 { read.steps[at(k, Double(hour), evening)] = 100 }
        }
        return read
    }
}

private struct Trip: Sendable {
    var shown, last: [BodyScores.Row]
    var days: [BodyDays.Day]
}

/// 20 nights at home, `away` in the other zone, then `back` at home. Health is read each evening where the phone is.
/// He flies after noon, so the evening of a flight is in the new zone. The rows are as each evening showed them.
private func trip(
    _ zone: String, away: Int = 16, back: Int = 10, knowsZone: Bool = true
) async throws -> Trip {
    let folder = FileManager.default.temporaryDirectory.appending(path: "zone-\(UUID().uuidString)")
    defer { try? FileManager.default.removeItem(at: folder) }
    let zones = Array(repeating: home, count: 20) + Array(repeating: zone, count: away)
        + Array(repeating: home, count: back)
    let store = BodyStore(folder: folder)
    let traveller = Traveller(zones: zones, knowsZone: knowsZone)
    var (shown, last): ([BodyScores.Row], [BodyScores.Row]) = ([], [])
    for day in 15..<zones.count {
        let here = zones[min(day + 1, zones.count - 1)]
        let now = at(key(day), 22, here)
        try await store.update(from: traveller, now: now, calendar: calendar(here))
        last = try BodyScores.rows(
            folder: folder, from: at(key(0), 0, here), through: at(key(day), 0, here), settings: settings,
            now: now, calendar: calendar(here))
        shown.append(last[last.count - 1])
    }
    return Trip(shown: shown, last: last, days: try store.days(from: key(0), through: key(zones.count - 1)))
}

/// The whole trip to each place, worked out once for the tests that look at it.
private actor Trips {
    static let shared = Trips()
    private var known: [String: Task<Trip, any Error>] = [:]

    func to(_ zone: String) async throws -> Trip {
        let task = known[zone] ?? Task { try await trip(zone) }
        known[zone] = task
        return try await task.value
    }
}

private let moves = [
    ("America/Los_Angeles", -3), ("America/Noronha", 3), ("Pacific/Honolulu", -5), ("Europe/London", 5),
]

@Suite struct TimeZoneTests {
    @Test(arguments: moves) func onTimeRestsAfterAMoveAndThenCountsWhereHeIs(_ zone: String, _ hours: Int) async throws {
        let rows = try await Trips.shared.to(zone).shown
        // The first row is of day 15. The nights before the flight are as on any other day.
        #expect(rows[..<5].allSatisfy { $0.onTime! >= 90 && $0.sleep! >= 98 })
        let nights = abs(hours)
        for start in [5, 21] {
            #expect(rows[start..<start + nights].allSatisfy { $0.onTime == nil })
            let after = rows[(start + nights)..<min(start + 16, rows.count)]
            #expect(after.allSatisfy { $0.onTime! >= 90 })
        }
        // These nights were all long enough and by the same clock. Before, Sleep fell to 80 and On time to 0.
        #expect(rows.allSatisfy { $0.sleep! >= 98 && $0.ready != nil })
    }

    @Test(arguments: moves) func aNightWithNoZoneIsReadByTheZoneItsDayWasKeptIn(
        _ zone: String, _ hours: Int
    ) async throws {
        let (without, with) = (try await trip(zone, knowsZone: false), try await Trips.shared.to(zone))
        // As if Health had given it: On time rests after each move, and no score falls.
        #expect(without.shown == with.shown && without.last == with.last)
        // What is saved still has none.
        #expect(without.days.allSatisfy { $0.night?.zone == nil })
    }

    @Test(arguments: moves) func nothingCountsTwiceOrIsLostAroundAMove(_ zone: String, _ hours: Int) async throws {
        let trip = try await Trips.shared.to(zone)
        // The last day's evening is after its read.
        let days = trip.days.dropLast()
        #expect(days.count == 45)
        for day in days {
            #expect(day.workouts.map(\.name) == ["Running", "Rowing"] && day.steps == 1100, "\(day.k)")
            #expect(day.heart?.minute.count == 60 && day.stepsByHour?.reduce(0, +) == 1100, "\(day.k)")
        }
        // Each day ends where the next one begins, also those filed more than a week ago.
        #expect(zip(days, days.dropFirst()).allSatisfy { $0.end == $1.start })
        let lengths = days.map { ($0.end! - $0.start!) / 3_600_000 }
        #expect(lengths[19] == Double(24 - hours) && lengths[35] == Double(24 + hours))
        #expect(lengths.enumerated().allSatisfy { [19, 35].contains($0.offset) || $0.element == 24 })
        // The late hour of a day of 27 hours is in it.
        #expect(days[19].heart?.minute.last == (24 - hours) * 60 - 31)
        // Each workout is once in the Load of its day, on the evening itself and long after.
        #expect(Set(trip.last.dropLast().map(\.load)).count == 1)
        #expect(Set(trip.last.dropLast().map { $0.workouts.map(\.load) }).count == 1)
        #expect(trip.shown.allSatisfy { $0.load == trip.last[3].load })
    }

    @Test(arguments: moves) func theLoadPageAddsUpOnTheDayOfAMove(_ zone: String, _ hours: Int) async throws {
        let trip = try await trip(zone, away: 3, back: 0)
        let day = at(key(19), 0, zone)
        let reply = BodyLoad.reply(
            trip.days, TrainingLog(), day: day, readUntil: nil, now: at(key(21), 22, zone), settings: settings,
            calendar: calendar(zone))
        #expect(reply.load != nil && reply.load == trip.last[19].load && reply.line?.last?.load == reply.load)
        #expect(reply.sessions?.count == 2)
    }

    @Test func aMoveOfOneHourIsLikeAChangeOfTheClock() async throws {
        #expect(try await trip("America/Chicago", back: 0).shown.allSatisfy { $0.onTime! >= 90 })
    }

    @Test func aShortTripStartsAgainOnTheWayBack() async throws {
        let rows = try await trip("Europe/London", away: 2, back: 10).shown
        #expect(rows[5..<12].allSatisfy { $0.onTime == nil })
        #expect(rows[12...].allSatisfy { $0.onTime! >= 90 })
    }

    @Test func theSleepPageSaysHowManyNightsItWaitsFor() async throws {
        let days = try await trip("Europe/London", away: 3, back: 0).days
        let london = calendar("Europe/London")
        let reply = BodySleep.reply(
            days, TrainingLog(), day: at(key(21), 0, "Europe/London"), now: at(key(21), 22, "Europe/London"),
            settings: settings, calendar: london)
        #expect(reply.onTimeNeeded == 5 && reply.usualBed == nil && reply.bedOff == nil)
        #expect(reply.parts?.contains { $0.id == "late" } == false)
    }

    @Test func aNightIsOfTheDayHeWokeUpOnWhereHeSlept() {
        // Up at 4:30 in London for the flight home, which is 11:30 PM the day before in New York.
        var read = BodyDays.Readings()
        let (from, to) = (at(key(9), -1, "Europe/London"), at(key(9), 4.5, "Europe/London"))
        read.sleep = [.init(start: from, end: to, stage: .core, source: watch, zone: "Europe/London")]
        func days(_ day: Int) -> [BodyDays.Day] {
            BodyDays.days(read, in: at(key(day), 0, home)..<at(key(day + 1), 0, home), calendar: calendar(home))
        }
        #expect(days(8).isEmpty && days(9).first?.night?.zone == "Europe/London")
        read.sleep[0].zone = "Nowhere/Atall"
        #expect(days(8).first?.night?.zone == nil && days(8).first?.night != nil && days(9).isEmpty)
    }

    @Test func theDaysKeepTheirMidnights() {
        let (ny, la) = (calendar(home), calendar("America/Los_Angeles"))
        let kept = DayZones(ny).changes
        let away = DayZones(la, kept: kept, until: at(key(9), 10, home), now: at(key(9), 20, home))
        #expect(away.changes.map(\.from) == ["", key(10)])
        #expect(away.key(at(key(10), 1, home)) == key(9) && away.key(at(key(10), 3, home)) == key(10))
        // Home again the same day: as if he never left.
        let same = DayZones(ny, kept: away.changes, until: at(key(9), 21, home), now: at(key(9), 23, home))
        #expect(same.changes == kept)
        // Not opened for a week: the move is taken to be soon after the last read.
        let late = DayZones(la, kept: kept, until: at(key(2), 10, home), now: at(key(9), 20, home))
        #expect(late.changes.map(\.from) == ["", key(4)])
        #expect(away.nextMonth(at(key(20), 0, home)) == at("2030-02-01", 0, "America/Los_Angeles"))
    }

    @Test func aLateLandingWestStartsThereWithTheNextDateThere() {
        let (madrid, ny) = (calendar("Europe/Madrid"), calendar(home))
        // 8 PM in New York on the 9th is the 10th in Madrid.
        let away = DayZones(
            ny, kept: DayZones(madrid).changes, until: at(key(9), 14, "Europe/Madrid"), now: at(key(9), 20, home))
        #expect(away.changes.map(\.from) == ["", key(10)])
        #expect(away.key(at(key(9), 19, home)) == key(9) && away.key(at(key(10), 7, home)) == key(10))
    }

    /// The last read is at 12:30 AM in Madrid on the 10th, 6:30 PM on the 9th in New York. He lands there that evening.
    @Test func aDayBegunWhereHeLeftBeginsAgainWhereHeLands() {
        let (madrid, ny) = (calendar("Europe/Madrid"), calendar(home))
        let away = DayZones(
            ny, kept: DayZones(madrid).changes, until: at(key(9), 0.5, "Europe/Madrid"), now: at(key(8), 20, home))
        #expect(away.changes.map(\.from) == ["", key(9)])
        #expect(away.key(at(key(8), 19.75, home)) == key(8) && away.key(at(key(9), 7, home)) == key(9))
    }

    /// Read at any hour in one zone, and in the other from 1 to 30 hours later, also across the date line.
    @Test(arguments: [
        ("Europe/Madrid", home), (home, "Europe/Madrid"), ("Asia/Tokyo", "Pacific/Honolulu"),
        ("Pacific/Honolulu", "Asia/Tokyo"), ("Pacific/Kiritimati", "Pacific/Midway"),
    ])
    func noDayEndsBeforeItStartsAndNoneIsAheadOfTheDateHere(_ from: String, _ to: String) {
        let before = DayZones(calendar(from))
        for hour in 0..<24 {
            for later in 1...30 {
                let until = at(key(9), Double(hour), from)
                let now = until.addingTimeInterval(Double(later) * 3600)
                let zones = DayZones(calendar(to), kept: before.changes, until: until, now: now)
                #expect((6...14).allSatisfy { zones.start(of: key($0)) <= zones.start(of: key($0 + 1)) })
                let (last, here) = (before.key(until), HealthDays.key(now, calendar(to)))
                #expect(zones.key(now) <= here)
                // The day of the last read keeps its start, unless that day is still to come where he is now.
                let next = DayZones.add(1, to: here)
                #expect(
                    last > here
                        ? zones.start(of: next) == at(next, 0, to)
                        : zones.start(of: last) == before.start(of: last))
            }
        }
    }

    /// A flight on the 10th, and Health fails on one day: the one before, the long or short one of the move, or a later one.
    /// Its heart rate then comes from its own readings.
    @Test(arguments: moves, [9, 10, 11, 12]) func aDayThatFailsIsLeftOutWholeAndItsNeighboursKeepAll(
        _ move: (zone: String, hours: Int), _ bad: Int
    ) async throws {
        let zones = DayZones(
            calendar(move.zone), kept: DayZones(calendar(home)).changes, until: at(key(10), 9, home),
            now: at(key(10), 15, home))
        let range = zones.start(of: key(8))..<zones.start(of: key(14))
        let days = zones.days(in: range)
        #expect(days[2].time.upperBound.timeIntervalSince(days[2].time.lowerBound) == Double(24 - move.hours) * 3600)
        let failing = days[bad - 8].time
        let hours = stride(from: range.lowerBound, to: range.upperBound, by: 3600).map { $0 }

        // Resting energy, the minute means of heart rate and the steps by 5 minutes all fail on the one day.
        let health = MadeUpHealth(calendar(move.zone))
        var held = MadeUpHealth.Held()
        for total in [HealthRead.Total.active, .basal] {
            held.totals[total] = hours.map { .init(start: $0, end: $0.addingTimeInterval(3600), value: 10) }
        }
        let beats = stride(from: range.lowerBound, to: range.upperBound, by: 600).map { $0 }
        held.totals[.heart] = beats.map { .init(start: $0, end: $0, value: 60) }
        held.samples[.hrv] = hours.map { .init(start: $0, end: $0, value: 50) }
        health.held = held
        let inside = failing.upperBound.addingTimeInterval(-1800)
        health.bad = [.basal: ([inside], 3600), .heart: ([inside], 60), .steps: ([inside], 300)]
        let read = try await HealthReads(health, calendar: calendar(move.zone)).readings(
            days: days.map(\.time), nights: BodyDays.nights(for: range, calendar: calendar(move.zone)))
        #expect(read.heart.count == beats.count)

        let got = BodyDays.days(read, in: range, zones: zones)
        #expect(got.map(\.k) == (8...13).map(key))
        for (day, span) in zip(got, days) {
            let length = span.time.upperBound.timeIntervalSince(span.time.lowerBound) / 3600
            #expect(day.burn == (span.time == failing ? nil : length * 20), "\(day.k)")
            #expect(day.heart?.minute.count == Int(length) * 6, "\(day.k)")
            #expect(day.hrvAwake?.minute.count == (span.time == failing ? nil : Int(length)), "\(day.k)")
        }
    }

    @Test func aMoveThatLeavesADayNoTimeLeavesItOut() {
        let zones = DayZones(
            calendar("Pacific/Kiritimati"), kept: DayZones(calendar("Pacific/Midway")).changes,
            until: at(key(9), 9, "Pacific/Midway"), now: at(key(9), 15, "Pacific/Midway"))
        let days = zones.days(in: zones.start(of: key(7))..<zones.start(of: key(12)))
        #expect(!days.map(\.k).contains(key(9)))
        #expect(zip(days, days.dropFirst()).allSatisfy { $0.time.upperBound == $1.time.lowerBound })
    }
}

// MARK: The made-up year

/// The scores of a year at home as they were before nights had a zone, one day a line.
private let yearFile = Bundle.module.url(forResource: "Fixtures", withExtension: nil)!.appending(path: "home-year.txt")

/// A number from 0 up to 1 that is always the same for the same place.
private func chance(_ a: Int, _ b: Int) -> Double {
    var x = UInt64(truncatingIfNeeded: a &* 1_000_003 &+ b) &+ 0x9E37_79B9_7F4A_7C15
    x = (x ^ (x >> 30)) &* 0xBF58_476D_1CE4_E5B9
    x = (x ^ (x >> 27)) &* 0x94D0_49BB_1331_11EB
    return Double((x ^ (x >> 31)) % 10_000) / 10_000
}

/// A year in New York, with both changes of the clock, late nights, broken nights, naps and missed nights.
private func year(zone: String?) -> [String] {
    let calendar = calendar(home)
    var read = BodyDays.Readings()
    for day in 0..<365 {
        let k = key(day)
        let midnight = at(k, 0, home)
        func time(_ hour: Double) -> Date { midnight.addingTimeInterval((hour * 60).rounded() * 60) }
        func sleep(_ from: Double, _ to: Double, _ stage: BodyDays.Stage) {
            read.sleep.append(.init(start: time(from), end: time(to), stage: stage, source: watch, zone: zone))
        }
        let (bed, wake) = (-1.5 + chance(day, 1) * 3, 5.5 + chance(day, 2) * 3)
        if day % 41 != 0 {
            sleep(bed, bed + 2, .core)
            sleep(bed + 2, bed + 2.2, .awake)
            if day % 29 == 0 { sleep(bed + 4, wake, .rem) } else { sleep(bed + 2.2, wake, .rem) }
            for i in 0..<30 {
                let sample = time(bed + 0.1 + Double(i) * 0.12)
                read.hrv.append(.init(start: sample, end: sample, value: 45 + chance(day, 3) * 20, source: watch))
                read.breathing.append(.init(start: sample, end: sample, value: 14 + chance(day, 4), source: watch))
            }
        }
        if day % 11 == 0 { sleep(14, 14.8, .core) }
        for step in 0..<288 {
            let hour = Double(step) / 12
            let rest = hour < 7 ? 50 + chance(day, 5) * 6 : 66 + chance(day, 100 + step) * 12
            let run = day % 3 == 0 && hour >= 17 && hour < 18
            read.heart.append(.init(at: time(hour), bpm: run ? 150 : rest))
        }
        if day % 3 == 0 {
            read.workouts.append(.init(start: time(17), end: time(18), name: "Running", source: watch, rated: 6))
        }
        read.resting.append(.init(start: time(12), end: time(12), value: 52 + chance(day, 6) * 6, source: watch))
    }
    // A month at a time, as the store reads them.
    let days = stride(from: 0, to: 365, by: 30).flatMap { first in
        let time = at(key(first), 0, home)..<at(key(min(first + 30, 365)), 0, home)
        let nights = BodyDays.nights(for: time, calendar: calendar)
        var part = BodyDays.Readings()
        part.sleep = read.sleep.filter { $0.start < nights.upperBound && $0.end > nights.lowerBound }
        part.hrv = read.hrv.filter { nights.contains($0.start) }
        part.breathing = read.breathing.filter { nights.contains($0.start) }
        part.heart = read.heart.filter { time.contains($0.at) }
        part.workouts = read.workouts.filter { time.contains($0.start) }
        part.resting = read.resting.filter { time.contains($0.start) }
        return BodyDays.days(part, in: time, calendar: calendar)
    }
    let rows = BodyScores.rows(
        days, TrainingLog(age: 40), from: at(key(0), 0, home), through: at(key(364), 0, home), settings: settings,
        calendar: calendar)
    return rows.map { row in
        func shown(_ value: Double?) -> String { value.map { String(format: "%g", $0) } ?? "-" }
        return ([row.k] + [row.sleep, row.onTime, row.ready, row.load].map(shown)).joined(separator: " ")
    }
}

@Suite struct HomeYearTests {
    @Test func theScoresOfAYearAtHomeAreAsBefore() throws {
        if let path = ProcessInfo.processInfo.environment["WRITE_YEAR"] {
            try Data((year(zone: nil).joined(separator: "\n") + "\n").utf8).write(to: URL(filePath: path))
            return
        }
        let before = try String(contentsOf: yearFile, encoding: .utf8).split(separator: "\n").map(String.init)
        #expect(before.count == 365)
        #expect(year(zone: nil) == before)
        #expect(year(zone: home) == before)
    }
}
