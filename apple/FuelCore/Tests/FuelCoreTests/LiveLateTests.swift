import Foundation
import Testing

@testable import FuelCore

// The calm heart reading and the late night of the live ATP (`docs/body.md`, "ATP through the day"). Every number and every
// day here is made up.

private let utc = TimeZone(identifier: "UTC")!
private let calendar = HealthDays.calendar(utc)
private let settings = try! ScoreSettings.bundled()
/// Tuesday 2030-01-01.
private let midnight = Date(timeIntervalSince1970: 1_893_456_000)
private let today = "2030-01-01"

private func at(_ hour: Double) -> Date { midnight + hour * 3600 }
private func ms(_ hour: Double) -> Double { at(hour).timeIntervalSince1970 * 1000 }
private func near(_ a: Double?, _ b: Double, within: Double = 1e-6) -> Bool { a.map { abs($0 - b) < within } ?? false }

/// One day of the watch. He is usually awake 15.5 hours and in bed at 10 PM, his usual day is Load 11 and 600 active kcal,
/// and his usual resting heart rate is 60 with a spread of 5 in every hour.
private struct Made {
    var wake = 6.5
    var sleep = 82.0
    var night = lastNight()
    /// Active kcal and the day's Load from an hour on, beside what a waking hour burns by itself.
    var events: [(hour: Double, kcal: Double, load: Double)] = []
    var loads: [(hour: Double, load: Double)] = []
    var perHour = 30.0
    /// Spreads over his usual heart rate in an hour of the clock. Every other waking hour is at his usual.
    var over: [Int: Double] = [:]
    /// Hours with the watch off.
    var off: Range<Double>?
    var sleeps: [BodyDays.Sleep] = []
    var workouts: [BodyDays.Trained] = []
    /// Beats a minute added for a stretch, such as by a coffee.
    var added: (from: Double, to: Double, bpm: Double)?
    /// Nil leaves the day with no heart rate readings, as far as these tests care.
    var heart = true

    var body: PackBody {
        var body = PackBody(day: today)
        body.ready = .init(day: today, value: 70, band: "Go", from: 11.5, to: 14.5)
        body.loadTop = 21
        body.sleep = .init(day: today, value: sleep)
        var live = PackBody.Live()
        (live.wake, live.resting, live.top, live.loadAtWake) = (ms(wake), 55, 180, 0)
        (live.load, live.recentLoad, live.active, live.recentActive) = (11, 11, 600, 600)
        // As the phone sends the usual Sleep: nearer to last night's by 2.2.
        let usual = sleep + (82 - sleep) / 2.2
        (live.sleep, live.recentSleep) = (usual, usual)
        live.heartByHour = Array(repeating: .init(mean: 60, spread: 5), count: 24)
        (live.hoursAwake, live.bedtime, live.zone) = (15.5, -120, "UTC")
        live.night = night
        body.live = live
        return body
    }

    func kcal(_ hour: Double) -> Double {
        events.filter { $0.hour <= hour }.reduce(0) { $0 + $1.kcal } + perHour * (hour - wake)
    }

    func load(_ hour: Double) -> Double {
        (events.map { ($0.hour, $0.load) } + loads.map { ($0.hour, $0.load) }).filter { $0.0 <= hour }.map(\.1).max() ?? 0
    }

    private func beats(to hour: Double) -> [BodyDays.Beat] {
        stride(from: (wake * 12).rounded(.up) / 12, to: hour, by: 1.0 / 12).compactMap { clock in
            if let off, off.contains(clock) { return nil }
            var bpm = 60 + 5 * (over[Int(clock)] ?? 0)
            if let added, added.from <= clock, clock < added.to { bpm += added.bpm }
            return .init(at: at(clock), bpm: bpm)
        }
    }

    func day(_ hour: Double) -> LiveDay {
        var day = LiveDay(body, now: at(hour), calendar)
        day.take(
            heart: heart ? beats(to: hour) : nil, from: midnight, sleep: sleeps.filter { $0.end <= at(hour) },
            workouts: workouts.filter { $0.end <= at(hour) }, active: kcal(hour), now: at(hour), calendar: calendar)
        return day
    }

    func live(_ hour: Double, body: PackBody? = nil, rules: ScoreSettings = settings, calendar clock: Calendar = calendar)
        -> LiveReady?
    {
        var body = body ?? self.body
        body.load = .init(day: today, value: load(hour))
        return LiveReady(body, day(hour), now: at(hour), settings: rules, calendar: clock)
    }

    func shown(_ hour: Double) -> (number: Double, word: String?) {
        let live = live(hour)!
        return (live.shown, live.band)
    }
}

/// Last night, each reading this many spreads above its usual.
private func lastNight(hrv: Double = 0, breathing: Double = 0, wrist: Double = 0) -> PackBody.Live.Night {
    var night = PackBody.Live.Night()
    night.hrv = .init(value: 60 + 6 * hrv, mean: 60, spread: 6)
    night.resting = .init(value: 50, mean: 50, spread: 2)
    night.breathing = .init(value: 14 + 0.5 * breathing, mean: 14, spread: 0.5)
    night.wrist = .init(value: 35 + 0.25 * wrist, mean: 35, spread: 0.25)
    night.oxygen = .init(value: 96, mean: 96, spread: 1)
    return night
}

private func slept(_ from: Double, _ to: Double) -> BodyDays.Sleep {
    .init(start: at(from), end: at(to), stage: .core, source: "com.apple.health.made-up")
}

private func trained(_ from: Double, _ to: Double, _ name: String) -> BodyDays.Trained {
    .init(start: at(from), end: at(to), name: name, source: "com.apple.health.made-up")
}

private let lifting = Made(sleep: 84, events: [(18, 280, 10.5)], loads: [(12, 2.5), (15, 3.5)])
private let shortNight = Made(
    wake: 6, sleep: 48, night: lastNight(hrv: -1), loads: [(12, 2), (16, 3)], perHour: 22, sleeps: [slept(14, 15)])
private let twoAndLate = Made(wake: 6, sleep: 86, night: lastNight(hrv: 1.25), events: [(8, 450, 12), (19, 300, 15.5)])
/// Wrist temperature 2.7 spreads over takes 0.45, and his heart runs far over from 11.
private let ill = Made(
    wake: 7, sleep: 78, night: lastNight(breathing: 2.5, wrist: 2.6875), loads: [(12, 3), (15, 5), (18, 6)], perHour: 18,
    over: [11: 2.4, 12: 2.8, 13: 3.1, 14: 3, 15: 2.9, 16: 2.6, 17: 2.2, 18: 1.5, 19: 1])
private let flight = Made(
    wake: 4.5, sleep: 60, events: [(18, 150, 5)], loads: [(9, 2)], perHour: 20, off: 10..<15)

/// A made-up day and what the watch shows at some of its hours.
private struct Shown: Sendable, CustomTestStringConvertible {
    var name: String
    var made: Made
    var expected: [(Double, Double, String)]
    var testDescription: String { name }
}

private let liftingShows: [(Double, Double, String)] = [
    (6.5, 71, "Steady"), (12, 70, "Steady"), (16, 69, "Steady"), (18, 63, "Steady"), (19, 62, "Steady"),
    (22, 61, "Steady"),
]
private let shortShows: [(Double, Double, String)] = [
    (6, 28, "Low"), (12, 28, "Low"), (15, 43, "Low"), (18, 43, "Low"), (20, 42, "Low"),
]
private let lateShows: [(Double, Double, String)] = [
    (6, 74, "Steady"), (8, 66, "Steady"), (11, 65, "Steady"), (14, 64, "Steady"), (17, 63, "Steady"),
    (19, 54, "Steady"), (20, 53, "Steady"), (22, 52, "Steady"), (23, 45, "Steady"), (24, 39, "Low"), (24.5, 36, "Low"),
]
private let illShows: [(Double, Double, String)] = [
    (7, 46, "Steady"), (12, 46, "Steady"), (14, 45, "Steady"), (15, 39, "Low"), (16, 38, "Low"), (18, 38, "Low"),
    (21, 38, "Low"),
]
private let flightShows: [(Double, Double, String)] = [
    (4.5, 45, "Steady"), (12, 44, "Low"), (18, 44, "Low"), (21, 41, "Low"), (22, 34, "Low"), (23, 29, "Low"),
]
private let fiveDays = [
    Shown(name: "a lifting day", made: lifting, expected: liftingShows),
    Shown(name: "a day off after a short night", made: shortNight, expected: shortShows),
    Shown(name: "two workouts and a late night", made: twoAndLate, expected: lateShows),
    Shown(name: "coming down with something", made: ill, expected: illShows),
    Shown(name: "a flight", made: flight, expected: flightShows),
]

@Suite struct LiveMadeUpDays {
    /// The five days of `docs/body.md`: the hour, what the watch shows and its word.
    @Test(arguments: fiveDays)
    fileprivate func aMadeUpDay(day: Shown) {
        for (hour, number, word) in day.expected {
            let got = day.made.shown(hour)
            #expect(got.number == number && got.word == word, "\(day.name) at \(hour): \(got.number) \(got.word ?? "")")
        }
    }

    @Test func coffeeChangesNothing() {
        var coffee = lifting
        coffee.added = (9, 10.5, 6)
        for hour in [9.5, 11, 12, 15, 21] {
            #expect(coffee.shown(hour).number == lifting.shown(hour).number)
            #expect(coffee.live(hour)?.vitals.number == 0)
        }
    }

    @Test func theSecondWorkoutCostsMoreThanTheFirst() {
        func made(_ events: [(hour: Double, kcal: Double, load: Double)], _ workouts: [BodyDays.Trained]) -> Made {
            var made = Made(events: events, workouts: workouts)
            made.heart = false
            return made
        }
        let run = (hour: 8.0, kcal: 350.0, load: 9.0), lift = (hour: 19.0, kcal: 350.0, load: 13.0)
        let running = trained(7, 8, "Running"), lifts = trained(18, 19, "Strength training")
        let none = made([], []).live(21)!, one = made([run], [running]).live(21)!
        let two = made([run, lift], [running, lifts]).live(21)!
        #expect(none.shown - one.shown > 0 && one.shown - two.shown > none.shown - one.shown)
    }

    /// The hours of a workout and the two after it are not at rest, however fast the heart.
    @Test func workoutsAreNotReadAsAHeartFarOverUsual() {
        var hard = Made(over: [7: 12, 8: 6, 9: 5, 18: 12, 19: 6, 20: 5])
        hard.workouts = [trained(7, 8, "Running"), trained(18, 19, "Strength training")]
        #expect(hard.live(22)?.vitals.readings["dayHeart"] == 0)
        hard.workouts = []
        #expect(hard.live(22)?.vitals.readings["dayHeart"] == -0.6)
    }

    @Test func aNapGivesMoreBackAfterAShortNightThanAfterAUsualOne() {
        func back(_ made: Made) -> Double {
            var napped = made
            napped.sleeps = [slept(14, 15.5)]
            return napped.live(16)!.shown - made.live(16)!.shown
        }
        var short = shortNight
        short.sleeps = []
        #expect(back(short) > back(lifting) && back(lifting) > 0)
    }

    @Test func noWatchForHoursChangesNothing() {
        // Nothing was wrong before the gap: after it the number is as with the readings.
        var gap = lifting
        gap.off = 12..<18
        #expect(gap.shown(19).number == lifting.shown(19).number && gap.live(19)?.vitals.readings["dayHeart"] == 0)
        // What had lowered it before the gap still does.
        var before = Made(over: [8: 4, 9: 4, 10: 4])
        before.off = 11..<18
        #expect(before.live(17)?.vitals.readings["dayHeart"] == -0.6)
        // With the watch off since waking there is no reading, and the number is that of a calm day.
        var all = lifting
        all.off = 6.5..<20
        #expect(all.live(19)?.vitals.readings["dayHeart"] == nil && all.shown(19).number == lifting.shown(19).number)
    }

    /// Two hours far over it, and then calm: it holds for the day.
    @Test func onceTheHeartHasRunFarOverItHoldsForTheDay() {
        let over = Made(over: [10: 4.5, 11: 4.5])
        #expect(over.live(10.9)?.vitals.readings["dayHeart"] == 0)
        // The mean of 3 hours, 1 usual and 2 far over, is 3.
        for hour in [12.0, 15, 21] { #expect(over.live(hour)?.vitals.readings["dayHeart"] == -0.6) }
        // One hour a little over does nothing.
        #expect(Made(over: [10: 4]).live(21)?.vitals.readings["dayHeart"] == 0)
        // Only the hours of the last 4 count together. Here are two far over, with a workout and the 2 hours after it
        // between them: the 3 last hours at rest would be 2.6 spreads over, and they are too far apart.
        var apart = Made(over: [9: 3.9, 14: 3.9])
        apart.workouts = [trained(10, 12, "Running")]
        #expect(apart.live(15)?.vitals.readings["dayHeart"] == 0)
    }

    @Test func aFlightCountsOnlyTheHoursAwake() {
        // Woke at 9 AM in New York, which is 14:00 here, and it is 11 PM here.
        var away = Made(wake: 14)
        away.heart = false
        var body = away.body
        body.live?.zone = "America/New_York"
        #expect(away.live(23)?.late == near6(1) && away.live(23, body: body)?.late == 0)
        // Awake 17 hours, 1.5 over: away or not.
        var long = Made(wake: 6)
        long.heart = false
        body = long.body
        body.live?.zone = "America/New_York"
        #expect(near(long.live(23, body: body)?.late, 0.6) && near(long.live(23)?.late, 0.6))
        // Another name for the same clock is not away.
        body.live?.zone = "Etc/UTC"
        body.live?.wake = ms(14)
        #expect(near(away.live(23, body: body)?.late, 0.3))
    }

    private func near6(_ hoursOver: Double) -> Double { (hoursOver - 0.5) * 0.6 }
}

@Suite struct LiveLateCost {
    private func late(wake: Double = 6.5, at hour: Double, _ change: (inout PackBody.Live) -> Void = { _ in }) -> Double {
        var made = Made(wake: wake)
        made.heart = false
        var body = made.body
        change(&body.live!)
        return made.live(hour, body: body)!.late
    }

    /// Half an hour is free, then 6 points of 100 for each hour, 20 at most.
    @Test func halfAnHourIsFreeThenSixPointsAnHourAndTwentyAtMost() {
        // Only the clock: bed at 10 PM, and awake under 15.5 hours.
        #expect([21.0, 22, 22.5, 23, 23.5].map { late(wake: 9, at: $0) }.enumerated().allSatisfy {
            near($0.element, [0, 0, 0, 0.3, 0.6][$0.offset])
        })
        // Only the hours awake: 17.5 of them, 2 over, by 11 PM.
        #expect(near(late(wake: 5.5, at: 23) { $0.bedtime = nil }, 0.9))
        // The larger of the two counts, not their sum.
        #expect(near(late(wake: 5.5, at: 23), 0.9) && near(late(wake: 9, at: 23), 0.3))
        #expect(late(wake: 0, at: 23.9) == 2)
        #expect(settings.live.late.perHour * 10 == 6 && settings.live.late.most * 10 == 20)
    }

    @Test func aMissingUsualChangesNothing() {
        #expect(late(at: 23.5) > 0)
        #expect(late(at: 23.5) { ($0.hoursAwake, $0.bedtime, $0.zone) = (nil, nil, nil) } == 0)
        #expect(near(late(at: 23.5) { $0.hoursAwake = nil }, 0.6))
        #expect(near(late(at: 23.5) { $0.bedtime = nil }, 0.6))
        // With no time zone the clock counts.
        #expect(late(at: 23.5) { ($0.hoursAwake, $0.zone) = (nil, nil) } == late(at: 23.5) { $0.hoursAwake = nil })
        // A bedtime after midnight is not past at 11 PM.
        #expect(late(wake: 9, at: 23) { $0.bedtime = 30 } == 0)
    }

    /// A phone app from before these fields: the number is what it was, with no heart reading of the day.
    @Test func anOlderPhoneSendsNothingNewAndNothingMoves() throws {
        let made = Made(over: [10: 6, 11: 6, 12: 6])
        var body = made.body
        #expect(made.live(23, body: body)!.shown < made.live(21, body: body)!.shown)
        body.live?.heartByHour = nil
        body.live?.hoursAwake = nil
        body.live?.bedtime = nil
        body.live?.zone = nil
        let old = try #require(made.live(23, body: body))
        #expect(old.late == 0 && old.vitals.readings["dayHeart"] == nil && old.vitals.number == 0)
        let sent = String(decoding: try JSONEncoder().encode(body), as: UTF8.self)
        #expect(!sent.contains("heartByHour") && !sent.contains("hoursAwake") && !sent.contains("bedtime"))
    }

    @Test func thePackKeepsTheNewFields() throws {
        let body = Made().body
        #expect(try JSONDecoder().decode(PackBody.self, from: JSONEncoder().encode(body)) == body)
    }

    @Test func theRecordForTheIPhoneSaysWhatTheLateNightTook() throws {
        let late = try #require(Made(wake: 9).live(23.5))
        #expect(ReadyRecord(late).late == 6)
        let early = try #require(Made(wake: 9).live(20))
        #expect(ReadyRecord(early).late == nil)
        #expect(!String(decoding: try JSONEncoder().encode(ReadyRecord(early)), as: UTF8.self).contains("\"late\""))
    }
}

/// What the phone works out for the two.
@Suite struct LiveLateUsuals {
    private static let day = 86_400_000.0

    private func rows(_ count: Int) -> [BodyScores.Row] {
        (0..<count).map { n in
            var row = BodyScores.Row(k: Day.name(at(12) + Double(n - count + 1) * 86_400, timeZone: utc))
            row.asleep = 7.5 * 3600
            row.wake = ms(7) + Double(n - count + 1) * Self.day
            return row
        }
    }

    /// Days of 7 to 7: to bed at 10 PM, up at 6 AM, so awake 16 hours. A slow heart all day, and a reading each 5 minutes.
    private func record(_ row: BodyScores.Row, _ n: Int, bed: Double = -2, wake: Double = 6, zone: String? = "UTC")
        -> BodyDays.Day
    {
        let start = ms(0) + Double(n) * Self.day
        var day = BodyDays.Day(k: row.k)
        day.night = .init(
            bed: start + bed * 3_600_000, wake: start + wake * 3_600_000, inBed: 8 * 3600, asleep: 8 * 3600,
            sleeping: [.init(start: start + bed * 3_600_000, end: start + wake * 3_600_000)], zone: zone)
        let minutes = Array(stride(from: 0, to: 1440, by: 5))
        day.heart = .init(minute: minutes, bpm: minutes.map { _ in n % 2 == 0 ? 58 : 62 })
        return day
    }

    private func usuals(_ count: Int, _ change: (inout [BodyDays.Day]) -> Void = { _ in }) -> PackBody.Live? {
        let rows = rows(count)
        var days = rows.enumerated().map { record($1, $0 - count + 1) }
        change(&days)
        for n in days.indices { days[n].k = rows[n].k }
        var judged = rows
        for n in judged.indices { judged[n].wake = days[n].night?.wake }
        return LiveReady.usuals(judged, days, TrainingLog(age: 40), settings: settings, calendar: calendar)
    }

    @Test func theUsualHeartOfEachHourIsOfHoursAtRest() throws {
        let usual = try #require(usuals(31)?.heartByHour)
        #expect(usual.count == 24)
        // Asleep to 6, and the night that began at 10 PM.
        #expect((0..<6).allSatisfy { usual[$0] == nil } && usual[22] == nil && usual[23] == nil)
        #expect((6..<22).allSatisfy { usual[$0]?.mean == 60 && near(usual[$0]?.spread, 2, within: 0.1) })
        // A workout, the 2 hours after it and a nap are left out, and so is an hour with under 4 readings.
        let fewer = try #require(
            usuals(31) { days in
                for n in days.indices {
                    let start = ms(0) + Double(n - 30) * Self.day
                    days[n].workouts = [.init(start: start + 9 * 3_600_000, end: start + 10 * 3_600_000, name: "Running")]
                    days[n].naps = [.init(start: start + 14 * 3_600_000, end: start + 14.5 * 3_600_000, asleep: 1800)]
                    let kept = zip(days[n].heart!.minute, days[n].heart!.bpm).filter { $0.0 / 60 != 17 || $0.0 % 60 < 15 }
                    days[n].heart = .init(minute: kept.map(\.0), bpm: kept.map(\.1))
                }
            }?.heartByHour)
        #expect((6..<22).filter { fewer[$0] == nil } == [9, 10, 11, 14, 17])
        // From 7 days.
        #expect(usuals(31) { days in for n in 6..<31 { days[n].heart = nil } }?.heartByHour == nil)
    }

    @Test func theHoursAwakeAndTheBedtimeAreTheMeansOfTheLast28DaysFrom10() throws {
        let usual = try #require(usuals(40))
        // Up at 6 and to bed at 10 PM: 16 hours, and 120 minutes before midnight.
        #expect(usual.hoursAwake == 16 && usual.bedtime == -120 && usual.zone == "UTC")
        // Only the last 28 days: the ones before went to bed at midnight.
        let old = usuals(40) { days in
            for n in 0..<12 { days[n] = record(rows(40)[n], n - 39, bed: 0) }
        }
        #expect(old?.bedtime == -120 && old?.hoursAwake == 16)
        // 10 nights have a bedtime, and 10 days have a night before them.
        func known(_ nights: Int) -> PackBody.Live? {
            usuals(40) { days in for n in 0..<(40 - nights) { days[n].night = nil } }
        }
        #expect(known(9)?.bedtime == nil && known(9)?.zone == nil && known(10)?.bedtime == -120)
        #expect(known(10)?.hoursAwake == nil && known(11)?.hoursAwake == 16)
    }

    @Test func aNightAtNoonAndADayAwakeFarTooLongAreInNoUsual() throws {
        let usual = try #require(
            usuals(40) { days in
                // Slept from noon: no bedtime, and 30 hours awake before it, and 4 after.
                days[30] = record(rows(40)[30], 30 - 39, bed: 12, wake: 20)
            })
        #expect(usual.bedtime == -120 && usual.hoursAwake! < 16.2)
    }

    @Test func theHomeZoneIsTheOneOfMostNights() {
        func zone(_ away: Int) -> String? {
            usuals(40) { days in
                for n in (40 - away)..<40 { days[n].night?.zone = "Europe/Paris" }
            }?.zone
        }
        // Of 28 nights, a week away is not home yet, and three weeks are.
        #expect(zone(7) == "UTC" && zone(14) == "Europe/Paris" && zone(21) == "Europe/Paris")
        #expect(usuals(40) { days in for n in days.indices { days[n].night?.zone = nil } }?.zone == calendar.timeZone.identifier)
    }
}

// MARK: The line under Tor

/// Each line the watch shows through a made-up day, with the hour it first shows at. It looks every half hour.
private func lines(_ made: Made, to end: Double) -> [(hour: Double, words: String)] {
    var (kept, told): (LiveWhy?, [(hour: Double, words: String)]) = (nil, [])
    for hour in stride(from: made.wake, through: end, by: 0.5) {
        guard let live = made.live(hour) else { continue }
        kept = LiveWhy.next(kept, live, settings.live, now: at(hour))
        if let words = kept?.line?.words, words != told.last?.words { told.append((hour, words)) }
    }
    return told
}

private func named(_ from: Double, _ to: Double, _ kind: String) -> BodyDays.Trained {
    .init(start: at(from), end: at(to), name: "Workout", source: "com.apple.health.made-up", kind: kind)
}

/// The five days with their workouts as the watch reads them.
private func withWorkouts(_ made: Made, _ workouts: [BodyDays.Trained]) -> Made {
    var made = made
    made.workouts = workouts
    return made
}

@Suite struct LiveWhyDays {
    /// The lines of `docs/body.md`, "Why the live number changed", by the hour each first shows at.
    @Test func theFiveMadeUpDaysSayWhy() {
        let days: [(Made, Double, [(Double, String)])] = [
            (
                withWorkouts(lifting, [trained(17, 18, "Strength training")]), 22,
                [(6.5, "Sleep near your usual"), (18, "Lifting saved. 6 spent")]
            ),
            (shortNight, 22, [(6, "Sleep under your usual. Sleep leads"), (15, "Nap, 1 hour. 15 back")]),
            (
                withWorkouts(twoAndLate, [named(7, 8, "Run"), trained(18, 19, "Strength training")]), 23.5,
                [
                    (6, "Sleep over your usual"), (8, "Run saved. 8 spent"), (19, "Lifting saved. 9 spent"),
                    (22.5, "Up 1 hour past your usual. 3 off"), (23, "Up 1.5 hours past your usual. 6 off"),
                    (23.5, "Up 2 hours past your usual. 9 off"),
                ]
            ),
            (
                ill, 22,
                [(7, "Night readings off. Vitals lead"), (14, "Heart rate far over your usual for 2 hours")]
            ),
            (
                // The walk takes under a point, so it has no line.
                withWorkouts(flight, [named(17.5, 18, "Walk")]), 22,
                [
                    (4.5, "Sleep under your usual. Sleep leads"), (21, "Up 1 hour past your usual. 3 off"),
                    (21.5, "Up 1.5 hours past your usual. 6 off"), (22, "Up 2 hours past your usual. 9 off"),
                ]
            ),
        ]
        for (made, end, expected) in days {
            let got = lines(made, to: end)
            #expect(got.map(\.hour) == expected.map(\.0) && got.map(\.words) == expected.map(\.1), "\(got)")
        }
    }

    /// The workouts change no number of the five days.
    @Test func aNamedWorkoutMovesTheNumberAsTheDayWithoutItsName() {
        let named = withWorkouts(lifting, [trained(17, 18, "Strength training")])
        for hour in [12.0, 18, 22] { #expect(named.shown(hour).number == lifting.shown(hour).number) }
    }

    @Test func aWorkoutUnderWayWaitsUntilItIsSaved() {
        func live(_ own: WorkoutStore.Own, _ hour: Double) -> LiveReady? {
            var body = lifting.body
            body.load = .init(day: today, value: lifting.load(hour))
            return LiveReady(body, lifting.day(hour), own: own, now: at(hour), settings: settings, calendar: calendar)
        }
        let before = LiveWhy.next(nil, live(.init(), 16.5)!, settings.live, now: at(16.5))
        let during = live(.init(underWay: ms(17)), 17.5)!
        #expect(during.seen.trained == nil)
        #expect(LiveWhy.next(before, during, settings.live, now: at(17.5)).line?.words == "Sleep near your usual")
        let after = live(.init(finished: [.init(start: ms(17), end: ms(18))]), 18)!
        #expect(after.seen.trained == .init(start: ms(17), end: ms(18), name: "Lifting"))
        let line = LiveWhy.next(before, after, settings.live, now: at(18)).line
        #expect(line?.words == "Lifting saved. 6 spent" && line?.spoken == "Lifting saved. 6 points spent")
    }

    /// A run in Apple's Workout app: its heart rate and calories count as they come, so the number falls at each look
    /// while it is under way. Once it is saved the line has all of it, not only the fall since the last look.
    @Test func aWorkoutInAnotherAppKeepsAllItsPoints() {
        var made = Made(wake: 6, sleep: 84, events: [(7.25, 110, 3), (7.5, 110, 6), (7.75, 110, 9), (8, 120, 12)])
        made.workouts = [named(7, 8, "Run")]
        var kept: LiveWhy?
        var last = 0.0
        for hour in stride(from: 6.0, through: 8, by: 0.25) {
            if hour == 8 { last = kept!.looks.last!.shown }
            kept = LiveWhy.next(kept, made.live(hour)!, settings.live, now: at(hour))
            if hour < 8 { #expect(kept?.line?.words.contains("saved") == false) }
        }
        let (before, after) = (made.live(7)!.shown, made.live(8)!.shown)
        // It fell at the looks in between, so the last look leaves only a part.
        #expect(before - after >= 5 && last - after >= 1 && last - after < before - after - 2)
        #expect(kept?.line?.words == "Run saved. \(Int(before - after)) spent")
        // With no look before it began, what it took is not known, and it is not named later either.
        var late: LiveWhy?
        for hour in [7.5, 8, 9] { late = LiveWhy.next(late, made.live(hour)!, settings.live, now: at(hour)) }
        #expect(late?.line?.words.contains("saved") == false)
    }

    /// He lifts from 9 to 11:12 PM with a 10 PM bedtime, and the looks during it say what the hours up take. At the save
    /// those points are not counted again as the workout's.
    @Test func aWorkoutPastTheBedtimeLeavesOutWhatTheHoursUpTook() {
        let made = withWorkouts(
            Made(sleep: 84, events: [(23.2, 280, 10.5)]), [trained(21, 23.2, "Strength training")])
        var kept: LiveWhy?
        for hour in [20.5, 22, 22.5, 23, 23 + 10.0 / 60] {
            kept = LiveWhy.next(kept, made.live(hour)!, settings.live, now: at(hour))
        }
        #expect(kept?.line?.words == "Up 1 hour past your usual. 4 off")
        let saved = LiveWhy.next(kept, made.live(23.2)!, settings.live, now: at(23.2))
        var noLate = made.body
        noLate.live?.hoursAwake = nil
        noLate.live?.bedtime = nil
        let spent = made.live(21)!.shown - made.live(23.2, body: noLate)!.shown
        let whole = made.live(21)!.shown - made.live(23.2)!.shown
        #expect(spent >= 1 && whole >= spent + 4)
        #expect(saved.line?.words == "Lifting saved. \(Int(spent)) spent")
        // Looks kept before the two were: the line has the whole fall, as it did then.
        let bare = kept!.looks.map { LiveWhy.Look(at: $0.at, shown: $0.shown) }
        kept?.looks = bare
        let old = LiveWhy.next(kept, made.live(23.2)!, settings.live, now: at(23.2))
        #expect(old.line?.words == "Lifting saved. \(Int(whole)) spent")
    }

    /// His heart ran far over in the hours before he lifted, and counts as that from a look during the workout. What it
    /// takes is not the workout's.
    @Test(arguments: [false, true])
    func aWorkoutLeavesOutWhatTheHeartRateTook(newInputs: Bool) {
        var rules = settings
        rules.live.inputs.new = newInputs
        var made = withWorkouts(
            Made(sleep: 84, events: [(18, 280, 10.5)]), [trained(17.25, 18, "Strength training")])
        let calm = made
        made.over = [15: 5, 16: 5]
        var kept: LiveWhy?
        for hour in [16.5, 17.5] {
            kept = LiveWhy.next(kept, made.live(hour, rules: rules)!, rules.live, now: at(hour))
        }
        #expect(made.live(16.5, rules: rules)!.seen.heartHours == nil)
        #expect(kept?.line?.words == "Heart rate far over your usual for 2 hours")
        let saved = LiveWhy.next(kept, made.live(18, rules: rules)!, rules.live, now: at(18))
        let before = calm.live(16.5, rules: rules)!.shown
        let spent = before - calm.live(18, rules: rules)!.shown
        #expect(spent >= 1 && before - made.live(18, rules: rules)!.shown > spent)
        #expect(saved.line?.words == "Lifting saved. \(Int(spent)) spent")
    }

    /// A clock set back leaves the looks in order, and the day keeps no more of them than it may.
    @Test func theLooksOfADayStayInOrderAndFew() {
        let made = withWorkouts(lifting, [trained(17, 18, "Strength training")])
        var kept = LiveWhy.next(nil, made.live(17)!, settings.live, now: at(17))
        kept = LiveWhy.next(kept, made.live(18)!, settings.live, now: at(18))
        let back = LiveWhy.next(kept, made.live(18)!, settings.live, now: at(17.5))
        #expect(back.looks.map(\.at) == [ms(17), ms(17.5)])
        // The same number again adds nothing.
        #expect(LiveWhy.next(kept, made.live(18)!, settings.live, now: at(18.1)).looks == kept.looks)
        kept.looks = (0..<LiveWhy.most).map { .init(at: ms(6) + Double($0), shown: Double($0 % 2)) }
        let full = LiveWhy.next(kept, made.live(18)!, settings.live, now: at(18))
        #expect(full.looks.count == LiveWhy.most && full.looks.last?.at == ms(18))
    }

    /// Calories through the day lower the number and name nothing, and a workout is named once.
    @Test func whatHasNoNameLeavesTheLastLine() {
        let made = withWorkouts(lifting, [trained(17, 18, "Strength training")])
        var kept = LiveWhy.next(nil, made.live(17)!, settings.live, now: at(17))
        kept = LiveWhy.next(kept, made.live(18)!, settings.live, now: at(18))
        let later = LiveWhy.next(kept, made.live(22)!, settings.live, now: at(22))
        #expect(made.live(22)!.shown < made.live(18)!.shown && later.line == kept.line)
        #expect(later.looks.map(\.shown) == [17, 18, 22].map { made.live($0)!.shown })
    }

    /// The first look of a day knows no fall, so a workout before it has no line. What is still counted has one.
    @Test func theFirstLookOfADaySaysWhatItCanKnow() {
        let made = withWorkouts(lifting, [trained(17, 18, "Strength training")])
        #expect(LiveWhy.next(nil, made.live(20)!, settings.live, now: at(20)).line?.words == "Sleep near your usual")
        #expect(LiveWhy.next(nil, made.live(23.5)!, settings.live, now: at(23.5)).line?.words == "Up 1.5 hours past your usual. 6 off")
        #expect(LiveWhy.next(nil, shortNight.live(16)!, settings.live, now: at(16)).line?.words == "Nap, 1 hour. 15 back")
        #expect(
            LiveWhy.next(nil, ill.live(16)!, settings.live, now: at(16)).line?.words == "Heart rate far over your usual for 2 hours")
        var yesterday = LiveWhy.next(nil, made.live(18)!, settings.live, now: at(18))
        yesterday.day = "2029-12-31"
        #expect(LiveWhy.next(yesterday, made.live(18)!, settings.live, now: at(18)).line?.words == "Sleep near your usual")
    }

    @Test func theStartNamesThePartThatLeads() {
        var hard = lifting.body
        hard.live?.recentLoad = 20
        hard.load = .init(day: today, value: 0)
        let live = LiveReady(hard, lifting.day(6.5), now: at(6.5), settings: settings, calendar: calendar)!
        #expect(live.activity.mark == .lowering)
        #expect(LiveWhy.start(live, settings.live)?.words == "Hard days behind you. Activity leads")
        // Of two that lower it, the one that takes more.
        var both = ill
        both.sleep = 70
        let two = both.live(7)!
        #expect(two.sleep.mark == .lowering && two.vitals.mark == .lowering && two.vitals.number < two.sleep.number)
        #expect(LiveWhy.start(two, settings.live)?.words == "Night readings off. Vitals lead")
    }

    @Test func hoursAndPointsAreSaidInPlainWords() {
        #expect(LiveWhy.span(0.6).words == "35 min" && LiveWhy.span(0.6).spoken == "35 minutes")
        #expect(LiveWhy.span(0.99).words == "1 hour" && LiveWhy.span(1.4).words == "1 hour")
        #expect(LiveWhy.span(1.5).words == "1.5 hours" && LiveWhy.span(2.1).words == "2 hours")
        var one = Made(wake: 6)
        one.heart = false
        // 40 minutes up: 10 past the free half hour is a point.
        let line = LiveWhy.late(one.live(22 + 10.0 / 60)!)
        #expect(line?.words == "Up 40 min past your usual. 1 off")
        #expect(line?.spoken == "Up 40 minutes past your usual. 1 point off")
        // Under a point there is nothing to say.
        let soon = one.live(22 + 2.0 / 60)!
        #expect(LiveWhy.late(soon) == nil && soon.seen.lateHours > 0.5)
        #expect(LiveWhy.late(one.live(21)!) == nil && one.live(21)!.seen.lateHours == 0)
    }

    @Test func itIsKeptForTheAppAndTheFacePartAlike() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "why-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        let made = withWorkouts(lifting, [trained(17, 18, "Strength training")])
        #expect(LiveWhy.line(for: made.live(17), in: folder) == nil)
        LiveWhy.note(made.live(17), in: folder, settings: settings, now: at(17))
        LiveWhy.note(made.live(18), in: folder, settings: settings, now: at(18))
        #expect(LiveWhy.line(for: made.live(18), in: folder)?.words == "Lifting saved. 6 spent")
        // No live number, such as with no morning ATP, changes nothing that is kept and shows nothing.
        LiveWhy.note(nil, in: folder, settings: settings, now: at(19))
        #expect(LiveWhy.line(for: nil, in: folder) == nil)
        // The next day's number has no line until that day is looked at.
        let tomorrow = LiveReady(
            {
                var body = made.body
                (body.day, body.ready!.day, body.sleep!.day) = ("2030-01-02", "2030-01-02", "2030-01-02")
                body.live?.wake = ms(30.5)
                return body
            }(), nil, now: at(31), settings: settings, calendar: calendar)
        #expect(tomorrow != nil && LiveWhy.line(for: tomorrow, in: folder) == nil)
        LiveWhy.note(tomorrow, in: folder, settings: settings, now: at(31))
        #expect(LiveWhy.line(for: tomorrow, in: folder)?.words == "Sleep near your usual")
    }

    /// Only the watch says what kind a workout is, and a workout without one is kept as before.
    @Test func theKindOfAWorkoutRidesBesideItsName() throws {
        var read = BodyDays.Readings()
        read.workouts = [named(7, 8, "Run"), trained(18, 19, "Strength training")]
        let day = BodyDays.days(read, in: midnight..<at(24), calendar: calendar)[0]
        #expect(day.workouts.map(\.kind) == ["Run", nil] && day.workouts.map(\.name) == ["Workout", "Strength training"])
        let json = String(decoding: try JSONEncoder().encode(day.workouts[1]), as: UTF8.self)
        #expect(!json.contains("kind"))
    }
}
