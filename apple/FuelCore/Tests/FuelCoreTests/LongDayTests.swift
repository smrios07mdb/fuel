import Foundation
import Testing

@testable import FuelCore

// A day of ATP goes on past midnight until the next night (`docs/body.md`, "Past midnight"). Every number and every day here
// is made up.

private let utc = TimeZone(identifier: "UTC")!
private let newYork = TimeZone(identifier: "America/New_York")!
private let settings = try! ScoreSettings.bundled()
private let apple = "com.apple.health.made-up"

/// A day somewhere: he wakes at 6:30 and is usually awake 15.5 hours and in bed at 10 PM.
private struct Place {
    var zone = utc
    var year = 2030
    var month = 1
    var day = 1
    var wake = 6.5

    var calendar: Calendar { HealthDays.calendar(zone) }
    var midnight: Date { calendar.date(from: DateComponents(year: year, month: month, day: day))! }
    var today: String { HealthDays.key(midnight, calendar) }
    /// Real hours after the day's midnight, also past the next one.
    func at(_ hour: Double) -> Date { midnight + hour * 3600 }

    var body: PackBody {
        var body = PackBody(day: today)
        body.ready = .init(day: today, value: 70, band: "Go", from: 11.5, to: 14.5)
        (body.sleep, body.load, body.loadTop) = (.init(day: today, value: 82), .init(day: today, value: 8), 21)
        var live = PackBody.Live()
        (live.wake, live.resting, live.top) = (at(wake).timeIntervalSince1970 * 1000, 55, 180)
        (live.load, live.recentLoad, live.active, live.recentActive) = (11, 11, 600, 600)
        live.points = effortPoints(8)
        (live.sleep, live.recentSleep) = (82, 82)
        live.heartByHour = Array(repeating: .init(mean: 60, spread: 5), count: 24)
        (live.hoursAwake, live.bedtime, live.zone) = (15.5, -120, zone.identifier)
        body.live = live
        return body
    }

    /// What the watch has read by then: a heart rate of 60 each 5 minutes, and what it slept.
    func read(_ hour: Double, sleep: [(Double, Double)] = [], busy: Range<Double>? = nil) -> LiveDay {
        var day = LiveDay(body, now: at(hour), calendar)
        let heart = stride(from: wake, to: hour, by: 1.0 / 12).map {
            BodyDays.Beat(at: at($0), bpm: busy?.contains($0) == true ? 150 : 60)
        }
        day.take(
            heart: heart, from: midnight,
            sleep: sleep.map { .init(start: at($0), end: at($1), stage: .core, source: apple) },
            workouts: [], active: 400, now: at(hour), calendar: calendar)
        return day
    }

    func live(_ hour: Double, _ read: LiveDay? = nil, body: PackBody? = nil, calendar there: Calendar? = nil) -> LiveReady? {
        LiveReady(
            body ?? self.body, read ?? self.read(hour), now: at(hour), settings: settings, calendar: there ?? calendar)
    }
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = URL.temporaryDirectory.appending(path: "long-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
    try body(folder)
}

@Suite struct LongDayOnTheWatchTests {
    private let place = Place()

    @Test func theNumberAndItsLateCostGoOnPastMidnight() throws {
        let numbers = try [22.5, 23.5, 24.5, 25.5].map { try #require(place.live($0)) }
        #expect(numbers.allSatisfy { $0.day == "2030-01-01" && $0.morning == 70 })
        // Half an hour is free, then 6 of 100 an hour.
        #expect(numbers.map { ($0.late * 10).rounded() } == [0, 6, 12, 18])
        #expect(zip(numbers, numbers.dropFirst()).allSatisfy { $0.shown > $1.shown })
        // The face and the Body screen have the same day, with its word, its aim and the other two scores.
        let face = BodyFace(place.body, live: numbers[2], at: place.at(24.5), timeZone: utc)
        #expect(!face.ready.old && !face.sleep.old && !face.load.old)
        #expect(face.ready.text == "\(Int(numbers[2].shown))" && face.word == numbers[2].band && face.aim?.range == "11.5 to 14.5")
        #expect(face.morningSays == "This morning 70" && face.screenBlock == nil)
        #expect(ReadyRecord(numbers[2], at: place.at(24.5)).day == "2030-01-01")
    }

    @Test func effortPastMidnightCounts() throws {
        let quiet = try #require(place.live(26)), danced = try #require(place.live(26, place.read(26, busy: 24.25..<25.75)))
        #expect(danced.activity.number < quiet.activity.number - 0.1)
        #expect(place.read(26).day.heart?.minute.last == 1555)
    }

    @Test func theNewNightEndsTheDayAndTheNewMorningTakesOver() throws {
        // Asleep at 1 AM, up at 5:30. The iPhone has not sent the new morning yet.
        let read = place.read(29.6, sleep: [(25, 29.5)])
        #expect(read.slept == true && place.live(29.9, read) == nil && place.live(29.9) != nil)
        let face = BodyFace(place.body, slept: true, at: place.at(29.9), timeZone: utc)
        #expect(face.ready.old && face.sleep.old && face.load.old && face.block.line == "Open mTOR on your iPhone.")
        // It arrives.
        var next = Place(day: 2)
        next.wake = 5.5
        #expect(next.live(6)?.day == "2030-01-02" && next.live(6)?.late == 0)
        #expect(next.body.day(at: next.at(6), timeZone: utc) == "2030-01-02")
    }

    @Test func aNapAfterMidnightDoesNotEndTheDay() throws {
        let napped = place.read(26, sleep: [(24.5, 25.25)])
        #expect(napped.slept == nil)
        let with = try #require(place.live(26, napped)), without = try #require(place.live(26))
        // It gives nothing back, and he has been up as long.
        #expect(with.shown == without.shown && with.late == without.late)
        // Up to 3 hours apart they are one night, and that ends it from 2 hours of sleep.
        #expect(place.read(27.5, sleep: [(24.5, 25.25), (26, 27)]).slept == nil)
        #expect(place.read(27.5, sleep: [(24.5, 25.25), (26, 27.25)]).slept == true)
        // A nap by day still counts as before.
        #expect(try #require(place.live(24.5, place.read(24.5, sleep: [(14, 15)]))).sleep.readings["nap"] == 0.3)
    }

    @Test func withNoNewNightTheDayEnds24HoursAfterHeWoke() throws {
        #expect(place.live(30.4) != nil && place.live(30.5) == nil)
        #expect(try #require(place.live(30.4)).late == settings.live.late.most)
        #expect(LiveDay(place.body, now: place.at(31), place.calendar).next(
            place.body, now: place.at(31), atOnce: true, calendar: place.calendar) == nil)
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: place.at(21))
            try watch.receive(.pack(Wire.adding(place.body, to: Data(contentsOf: url))), now: place.at(21))
            func ends(_ hour: Double) -> [Date] {
                BodyFace.timeline(folder: folder, now: place.at(hour), timeZone: utc).map(\.date)
            }
            #expect(ends(21) == [place.at(21), place.at(30.5)] && ends(24.5) == [place.at(24.5), place.at(30.5)])
            // Then the next midnight, as before.
            #expect(ends(31) == [place.at(31), place.at(48)])
            let old = BodyFace.timeline(folder: folder, now: place.at(24.5), timeZone: utc)
            #expect(!old[0].ready.old && old[1].ready.old && old[1].load.old && old[1].line == "ATP -- · LOAD --")
        }
    }

    @Test func theIPhoneCanEndTheDaySooner() {
        // It worked out the new date, with no ATP: no night was recorded.
        var body = place.body
        body.day = "2030-01-02"
        (body.live, body.why) = (nil, "noSleep")
        #expect(body.day(at: place.at(29), timeZone: utc) == "2030-01-02" && place.live(29, body: body) == nil)
        #expect(BodyFace(body, at: place.at(29), timeZone: utc).block.line == "No sleep was recorded.")
        // A phone app that sends no time of waking ends it at midnight, as before.
        var older = place.body
        older.live?.wake = nil
        #expect(older.day(at: place.at(24.5), timeZone: utc) == "2030-01-02" && place.live(24.5, body: older) == nil)
        // So does Apple Health that is no longer connected.
        #expect(place.body.withoutScores.day(at: place.at(24.5), timeZone: utc) == "2030-01-02")
    }

    @Test func aRestartOfTheWatchAfterMidnightLosesNothing() throws {
        try withFolder { folder in
            let read = place.read(24.4)
            read.keep(in: folder)
            let kept = LiveDay.kept(in: folder, place.body, now: place.at(24.5), calendar: place.calendar)
            #expect(kept == read && place.live(24.5, kept) == place.live(24.5, read))
            // The next read goes on from there.
            let next = try #require(kept.next(place.body, now: place.at(24.5), atOnce: true, calendar: place.calendar))
            #expect(abs(next.heart.timeIntervalSince(place.at(22.4))) <= 60)
            #expect(next.sinceWaking == place.at(6.5))
            // That the night was read is kept too.
            place.read(29.6, sleep: [(25, 29.5)]).keep(in: folder)
            #expect(LiveDay.kept(in: folder, place.body, now: place.at(30), calendar: place.calendar).slept == true)
            // With the new morning it starts afresh.
            let new = Place(day: 2)
            #expect(LiveDay.kept(in: folder, new.body, now: new.at(9), calendar: new.calendar).slept == nil)
        }
    }

    @Test func aFlightChangesTheClockAndNotTheDay() throws {
        // Home is New York. 8 PM there is 2 AM of the next day in Paris.
        let home = Place(zone: newYork)
        let (paris, denver) = (TimeZone(identifier: "Europe/Paris")!, TimeZone(identifier: "America/Denver")!)
        let there = HealthDays.calendar(paris)
        #expect(HealthDays.key(home.at(20), there) == "2030-01-02")
        #expect(home.body.day(at: home.at(20), timeZone: paris) == "2030-01-01")
        func live(_ hour: Double, _ calendar: Calendar) -> LiveReady? {
            LiveReady(
                home.body, LiveDay(home.body, now: home.at(hour), calendar), now: home.at(hour), settings: settings,
                calendar: calendar)
        }
        // Only the hours awake count: 13.5 are not late, and 17.5 are 1.5 past the free half hour.
        #expect(live(20, there)?.late == 0 && ((live(24, there)?.late ?? 0) * 10).rounded() == 9)
        // It ends 24 hours after he woke, wherever he is.
        #expect(live(30.4, there) != nil && live(30.6, there) == nil)
        // West, the date goes back to the day that is still on.
        let west = HealthDays.calendar(denver)
        #expect(HealthDays.key(home.at(25), west) == "2030-01-01" && live(25, west)?.day == "2030-01-01")
        #expect(BodyFace(home.body, at: home.at(25), timeZone: denver).ready.old == false)
        // The watch reads the day again from its midnight on the new clock.
        #expect(LiveDay(home.body, now: home.at(20), there).midnight == home.midnight - 6 * 3600)
    }

    /// He wakes in Auckland on January 2 and lands in Honolulu on the evening of January 1, 23 hours behind.
    @Test func aFlightWestToTheDateBeforeNeverReadsFromATimeStillToCome() throws {
        let home = Place(zone: TimeZone(identifier: "Pacific/Auckland")!, day: 2)
        let there = HealthDays.calendar(TimeZone(identifier: "Pacific/Honolulu")!)
        let evening = home.at(18)
        #expect(HealthDays.key(evening, there) == "2030-01-01" && there.component(.hour, from: evening) == 19)
        #expect(home.body.day(at: evening, timeZone: there.timeZone) == "2030-01-02")
        var day = LiveDay(home.body, now: evening, there)
        let from = try #require(day.next(home.body, now: evening, atOnce: true, calendar: there))
        // From the last midnight there, which is before he woke.
        #expect(from.heart == there.startOfDay(for: evening) && from.workouts == from.heart && from.heart < home.at(6.5))
        func live(_ busy: Range<Double>?) -> LiveReady? {
            let heart = stride(from: 6.5, to: 18, by: 1.0 / 12).map {
                BodyDays.Beat(at: home.at($0), bpm: busy?.contains($0) == true ? 150 : 60)
            }
            day.take(heart: heart, from: from.heart, sleep: [], workouts: [], active: 400, now: evening, calendar: there)
            return LiveReady(home.body, day, now: evening, settings: settings, calendar: there)
        }
        // What was read counts, and the number goes on.
        let quiet = try #require(live(nil)), busy = try #require(live(8..<9.5))
        #expect(quiet.day == "2030-01-02" && quiet.late == 0 && busy.activity.number < quiet.activity.number)
        // 1 AM there, when the date there has reached the day of the ATP: the start and the effort stay.
        let later = home.at(24)
        #expect(HealthDays.key(later, there) == "2030-01-02")
        try withFolder { folder in
            day.keep(in: folder)
            var kept = LiveDay.kept(in: folder, home.body, now: later, calendar: there)
            #expect(kept == day)
            let next = try #require(kept.next(home.body, now: later, atOnce: true, calendar: there))
            #expect(next.workouts == from.workouts)
            let after = try #require(LiveReady(home.body, kept, now: later, settings: settings, calendar: there))
            #expect(after.activity.number == busy.activity.number)
            // The next night is read, from 10 PM to 12:30 AM there. That stays too, so the old number does not come back.
            kept.take(
                heart: [], from: next.heart,
                sleep: [.init(start: home.at(21), end: home.at(23.5), stage: .core, source: apple)], workouts: [],
                now: later, calendar: there)
            kept.keep(in: folder)
            let read = LiveDay.kept(in: folder, home.body, now: home.at(26), calendar: there)
            #expect(read.slept == true)
            #expect(LiveReady(home.body, read, now: home.at(26), settings: settings, calendar: there) == nil)
            // What was read for the ATP of the day before does not go on.
            let before = Place(zone: there.timeZone)
            LiveDay(before.body, now: before.at(20), there).keep(in: folder)
            let fresh = LiveDay.kept(in: folder, home.body, now: later, calendar: there)
            #expect(fresh.midnight == there.startOfDay(for: later))
        }
        // No read starts later than now, and a day that is read all along keeps its start, by any clock.
        for zone in ["Pacific/Honolulu", "Pacific/Pago_Pago", "America/New_York", "Pacific/Kiritimati"] {
            let calendar = HealthDays.calendar(TimeZone(identifier: zone)!)
            try withFolder { folder in
                var starts: Set<Date> = []
                for hour in stride(from: 6.5, to: 30.5, by: 0.5) {
                    let now = home.at(hour)
                    var kept = LiveDay.kept(in: folder, home.body, now: now, calendar: calendar)
                    let next = try #require(kept.next(home.body, now: now, atOnce: true, calendar: calendar))
                    #expect(next.heart <= now && next.workouts <= now)
                    starts.insert(next.workouts)
                    kept.take(heart: [], from: next.heart, sleep: [], workouts: [], now: now, calendar: calendar)
                    kept.keep(in: folder)
                }
                #expect(starts.count == 1, "\(zone)")
            }
        }
    }

    /// He wakes in London on January 2 at 6:30, which is 10:30 PM of January 1 in Los Angeles, and lands there on the 2nd.
    @Test func aFlightWestThatLandsOnTheDayOfTheATPReadsFromTheMidnightThere() throws {
        let home = Place(zone: TimeZone(identifier: "Europe/London")!, day: 2)
        let there = HealthDays.calendar(TimeZone(identifier: "America/Los_Angeles")!)
        // 2 PM there.
        let now = home.at(22)
        #expect(HealthDays.key(home.at(6.5), there) == "2030-01-01" && HealthDays.key(now, there) == "2030-01-02")
        var day = LiveDay(home.body, now: now, there)
        #expect(day.midnight == there.startOfDay(for: now))
        // Asleep on the plane from 1 to 4 PM by London's clock, a nap later, and a fast heart between the two.
        let heart = stride(from: 8, to: 22, by: 1.0 / 12).map {
            BodyDays.Beat(at: home.at($0), bpm: (16..<20).contains($0) ? 80 : 60)
        }
        day.take(
            heart: heart, from: day.midnight,
            sleep: [(13, 16), (20, 20.75)].map {
                .init(start: home.at($0.0), end: home.at($0.1), stage: .core, source: apple)
            }, workouts: [], active: 400, now: now, calendar: there)
        #expect(day.slept == nil)
        func live(_ body: PackBody) throws -> LiveReady {
            try #require(LiveReady(body, day, now: now, settings: settings, calendar: there))
        }
        var sent = home.body
        sent.live?.points = effortPoints(18)
        var none = home.body
        none.live?.points = nil
        let with = try live(sent), without = try live(none)
        #expect(with.sleep.readings["nap"] != nil)
        #expect((with.vitals.readings["dayHeart"] ?? 0) < 0)
        #expect(with.activity.number < without.activity.number)
    }

    @Test func aClockChangeInTheNightCostsNothing() throws {
        // 2 AM becomes 3 AM on March 10, 2030, and 2 AM becomes 1 AM on November 3.
        for (month, day, clock) in [(3, 9, 3), (11, 2, 1)] {
            let place = Place(zone: newYork, month: month, day: day)
            #expect(place.calendar.component(.hour, from: place.at(26)) == clock)
            // By real hours past 10 PM, whatever the clock says by then.
            let late = [23.5, 24.5, 25.5].map { ((place.live($0)?.late ?? -1) * 10).rounded() }
            #expect(late == [6, 12, 18])
            #expect(((place.live(26.1)?.late ?? 0) * 10).rounded() == 20)
            #expect(place.live(30.4) != nil && place.live(30.6) == nil)
        }
    }
}

// The iPhone. Day 0 is the day he woke up on, and 70 days come before it.
private let calendar = HealthDays.calendar(newYork)
private let dayZero = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: dayZero, calendar).addingTimeInterval(hour * 3600)
}
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

/// He sleeps from 11 PM to 7 AM.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = .init(
        bed: date(day, -1).timeIntervalSince1970 * 1000, wake: date(day, 7).timeIntervalSince1970 * 1000,
        inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 6, 80, 55 - move * 3)
    record.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 60, count: 30))
    return record
}

/// The files of the iPhone app, with day 1 as given.
private func withDays(_ next: BodyDays.Day? = nil, _ change: (inout BodyDays.Day) -> Void = { _ in }, _ body: (URL) throws -> Void) throws {
    try withFolder { folder in
        var days = (-70...0).map(usualDay)
        change(&days[70])
        for (month, days) in Dictionary(grouping: days + [next].compactMap { $0 }, by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        try Data(#"{"version":8,"until":0,"found":[]}"#.utf8).write(to: folder.appending(path: "Body/read.json"))
        try body(folder)
    }
}

@Suite struct LongDayOnTheIPhoneTests {
    @Test func theIPhoneShowsAndSendsTheSameDay() throws {
        try withDays { folder in
            let evening = try PackBody.make(folder: folder, now: date(0, 23.5), calendar: calendar)
            let night = try PackBody.make(folder: folder, now: date(1, 0.5), calendar: calendar)
            #expect(evening.day == key(0) && evening.ready?.day == key(0) && evening.live != nil && night == evening)
            // Today and its widgets.
            let page = try BodyScreen.asked(folder: folder, day: key(1), now: date(1, 0.5), calendar: calendar)
            #expect(page.k == key(0) && page.still == key(1) && page.ready == evening.ready?.value)
            let before = try BodyScreen.asked(folder: folder, day: key(0), now: date(0, 23.9), calendar: calendar)
            #expect(before.still == nil && before.tonight != nil && page.tonight == before.tonight)
            var record = WidgetRecord(scores: true)
            try record.takeBody(folder: folder, now: date(1, 0.5), calendar: calendar)
            #expect(record.body?.day == key(0) && record.body?.until == date(1, 7))
            func old(_ hour: Double) -> Bool { WidgetFace(record, at: date(1, hour), timeZone: newYork).ready.old }
            #expect(!old(0.5) && !old(6.9) && old(7))
            // The page's note that Health is being read stays with that day.
            let shown = page.shown(while: .reading, folder: folder, now: date(1, 0.5), calendar: calendar)
            #expect(shown.k == key(0) && shown.updating == true && shown.waits == .reading && shown.ready == page.ready)
        }
    }

    @Test func theNewNightTakesOverOnTheIPhone() throws {
        try withDays(usualDay(1)) { folder in
            let body = try PackBody.make(folder: folder, now: date(1, 7.2), calendar: calendar)
            #expect(body.day == key(1) && body.ready?.day == key(1))
            let page = try BodyScreen.asked(folder: folder, day: key(1), now: date(1, 7.2), calendar: calendar)
            #expect(page.k == key(1) && page.still == nil && page.ready != nil)
        }
    }

    @Test func onlyANightWithNoATPOrANapLeavesTheDayOn() throws {
        func day(_ hour: Double, asleep: Double) throws -> String {
            var next = BodyDays.Day(k: key(1))
            next.night = .init(
                bed: date(1, 0.5).timeIntervalSince1970 * 1000, wake: date(1, hour - 0.1).timeIntervalSince1970 * 1000,
                inBed: asleep * 3600, asleep: asleep * 3600)
            var found = ""
            try withDays(next) { found = try PackBody.make(folder: $0, now: date(1, hour), calendar: calendar).day }
            return found
        }
        #expect(try day(1.5, asleep: 0.75) == key(0))
        #expect(try day(3, asleep: 2) == key(1))
    }

    @Test func withNoNightTheIPhoneEndsTheDayToo() throws {
        try withDays { folder in
            func day(_ hour: Double) throws -> String { try PackBody.make(folder: folder, now: date(1, hour), calendar: calendar).day }
            // 24 hours after he woke at 7.
            let days = try [day(6.9), day(7.1)]
            #expect(days == [key(0), key(1)])
        }
        // He woke at noon that day: 2 hours after his usual wake time is sooner.
        try withDays(nil, { $0.night?.wake = date(0, 12).timeIntervalSince1970 * 1000 }) { folder in
            func day(_ hour: Double) throws -> String { try PackBody.make(folder: folder, now: date(1, hour), calendar: calendar).day }
            let days = try [day(8.5), day(9.5)]
            #expect(days == [key(0), key(1)])
        }
    }

    @Test func aDayWithNoATPEndsAtMidnight() throws {
        try withDays(nil, { ($0.hrv, $0.hrvReadings) = (nil, nil) }) { folder in
            let body = try PackBody.make(folder: folder, now: date(1, 0.5), calendar: calendar)
            #expect(body.day == key(1) && body.why == "nightAhead")
        }
    }

    /// The morning ATP of a day is the same whenever it is worked out.
    @Test func theMorningNumberDoesNotMove() throws {
        try withDays { folder in
            let all = try [7.5, 12, 23.5, 24.5, 30].map {
                try PackBody.make(folder: folder, now: date(0, $0), calendar: calendar).ready
            }
            #expect(Set(all.map { $0?.value }).count == 1 && all[0] != nil)
        }
    }
}
