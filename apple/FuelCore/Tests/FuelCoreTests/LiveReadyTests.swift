import Foundation
import Testing

@testable import FuelCore

// ATP through the day on the watch. Every number and every day here is made up.

private let utc = TimeZone(identifier: "UTC")!
private let calendar = HealthDays.calendar(utc)
private let settings = try! ScoreSettings.bundled()
/// Tuesday 2030-01-01, the day the fixture pack is about.
private let midnight = Date(timeIntervalSince1970: 1_893_456_000)
private let today = "2030-01-01"

private func at(_ hour: Double) -> Date { midnight + hour * 3600 }
private func ms(_ hour: Double) -> Double { at(hour).timeIntervalSince1970 * 1000 }

/// The morning and the usuals from the phone, everything at its usual: awake at 7, Load 9 and 500 active kcal a day, heart
/// rate at rest 66 and variability by day 40. Last night was a usual one too, with Sleep at 80.
private func morning(_ value: Double = 72, _ change: (inout PackBody.Live) -> Void = { _ in }) -> PackBody {
    var body = PackBody(day: today)
    body.ready = .init(day: today, value: value, band: "Go", from: 11.5, to: 14.5)
    body.loadTop = 21
    var live = PackBody.Live()
    (live.wake, live.resting, live.top) = (ms(7), 55, 180)
    (live.load, live.sleep, live.recentLoad, live.recentSleep) = (9, 80, 9, 80)
    (live.active, live.recentActive) = (500, 500)
    (live.heart, live.hrv) = (.init(mean: 66, spread: 4), .init(mean: 40, spread: 5))
    live.night = night()
    body.sleep = .init(day: today, value: 80)
    change(&live)
    body.live = live
    return body
}

/// Last night, each reading this many spreads above its usual.
private func night(hrv: Double = 0, resting: Double = 0, breathing: Double = 0, wrist: Double = 0) -> PackBody.Live.Night {
    var night = PackBody.Live.Night()
    night.hrv = .init(value: 60 + 6 * hrv, mean: 60, spread: 6)
    night.resting = .init(value: 50 + 2 * resting, mean: 50, spread: 2)
    night.breathing = .init(value: 14 + 0.5 * breathing, mean: 14, spread: 0.5)
    night.wrist = .init(value: 35 + 0.25 * wrist, mean: 35, spread: 0.25)
    return night
}

/// Heart rate variability at these hours.
private func variability(_ readings: [(hour: Double, ms: Double)]) -> [BodyDays.Sample] {
    readings.map { .init(start: at($0.hour), end: at($0.hour) + 60, value: $0.ms, source: "com.apple.health.made-up") }
}

private func near(_ a: Double?, _ b: Double) -> Bool { a.map { abs($0 - b) < 1e-6 } ?? false }

/// A reading every 5 minutes from 7 up to `hour`, but where `busy` has one each minute.
private func beats(to hour: Double, bpm: Double = 66, busy: [(from: Double, to: Double, bpm: Double)] = [])
    -> [BodyDays.Beat]
{
    stride(from: 7 * 60, to: hour * 60, by: 1).compactMap { minute in
        let clock = minute / 60
        if let one = busy.first(where: { $0.from <= clock && clock < $0.to }) { return .init(at: at(clock), bpm: one.bpm) }
        return minute.truncatingRemainder(dividingBy: 5) == 0 ? .init(at: at(clock), bpm: bpm) : nil
    }
}

private func slept(_ from: Double, _ to: Double) -> BodyDays.Sleep {
    .init(start: at(from), end: at(to), stage: .core, source: "com.apple.health.made-up")
}

private func trained(_ from: Double, _ to: Double, _ name: String) -> BodyDays.Trained {
    .init(start: at(from), end: at(to), name: name, source: "com.apple.health.made-up")
}

private func day(
    _ heart: [BodyDays.Beat]?, sleep: [BodyDays.Sleep]? = [], workouts: [BodyDays.Trained]? = [],
    hrv: [(hour: Double, ms: Double)]? = nil, active: Double? = nil, to hour: Double = 21
) -> LiveDay {
    var day = LiveDay(at(hour), calendar)
    day.take(
        heart: heart, from: midnight, sleep: sleep, workouts: workouts, hrv: hrv.map(variability), active: active,
        now: at(hour), calendar: calendar)
    return day
}

private func live(_ body: PackBody?, _ day: LiveDay?, own: WorkoutStore.Own = .init(), at hour: Double = 21) -> LiveReady? {
    LiveReady(body, day, own: own, now: at(hour), settings: settings, calendar: calendar)
}

private func value(_ body: PackBody?, _ day: LiveDay?, at hour: Double = 21) -> Double? { live(body, day, at: hour)?.value }

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

private func pottering(to hour: Double, bpm: Double = 66) -> [BodyDays.Beat] {
    beats(to: hour, bpm: bpm, busy: [(9, 9.5, 95)])
}

@Suite struct LiveReadyDays {
    /// The table in the pull request: the number at 7 AM, 1 PM and 9 PM, its band, and the marks at 9 PM.
    @Test(arguments: [
        ("usual day", [70.0, 68, 60], "Go", "= = ="),
        ("day of rest", [80, 80, 79], "Go", "+ = ="),
        ("hard lift", [70, 68, 42], "Ease off", "- = ="),
        ("nap", [70, 68, 66], "Go", "= = +"),
        ("very hard day, good vitals", [84, 54, 37], "Ease off", "- + ="),
        ("three hours of sleep, good vitals", [34, 32, 24], "Rest", "= + -"),
        ("bad vitals", [34, 18, 10], "Rest", "= - ="),
        ("great day", [100, 100, 100], "Go", "= + +"),
    ])
    func aMadeUpDay(name: String, values: [Double], band: String, marks: String) {
        var body = morning()
        /// Active kcal by 1 PM and by 9 PM, and heart rate variability all day.
        var (kcal, ms, bpm) = ((250.0, 500.0), 40.0, 66.0)
        // At 95 for a while, so that a usual day ends at about the usual Load.
        var busy = [(from: 9.0, to: 9.5, bpm: 95.0), (from: 19.0, to: 20.0, bpm: 118.0)]
        var workouts: [BodyDays.Trained] = []
        var sleep: [BodyDays.Sleep] = []
        switch name {
        case "day of rest":
            (kcal, busy) = ((60, 200), [])
            body.live?.recentLoad = 6
            body.live?.recentActive = 350
        case "hard lift":
            kcal.1 = 900
            busy[1] = (17, 18.25, 135)
            workouts = [trained(17, 18.25, "Strength training")]
        case "nap": sleep = [slept(14, 14.75)]
        case "very hard day, good vitals":
            (kcal, ms) = ((900, 1500), 46)
            busy = [(10, 12, 150), (17, 18.5, 145)]
            workouts = [trained(10, 12, "Running"), trained(17, 18.5, "Strength training")]
            body.live?.night = night(hrv: 3, resting: -1)
        case "three hours of sleep, good vitals":
            body.sleep?.value = 48
            body.live?.night = night(hrv: 3, resting: -1)
        case "bad vitals":
            (ms, bpm) = (30, 74)
            body.live?.night = night(hrv: -3, resting: 2.5, wrist: 2)
        case "great day":
            ms = 50
            body.sleep?.value = 95
            body.live?.night = night(hrv: 2.5, resting: -2)
            body.live?.recentLoad = 6
            body.live?.recentActive = 350
        default: break
        }
        let got = [7.0, 13, 21].compactMap { hour -> LiveReady? in
            live(
                body,
                day(
                    beats(to: hour, bpm: bpm, busy: busy), sleep: sleep.filter { $0.end <= at(hour) },
                    workouts: workouts.filter { $0.end <= at(hour) },
                    hrv: stride(from: 8.0, to: hour, by: 1).map { ($0, ms) },
                    active: hour == 7 ? 0 : hour == 13 ? kcal.0 : kcal.1, to: hour), at: hour)
        }
        let last = got.last!
        let signs: [LiveReady.Mark: String] = [.helping: "+", .neutral: "=", .pullingDown: "-"]
        #expect(got.map(\.value) == values, "\(name)")
        #expect(last.band == band, "\(name)")
        #expect([last.activity, last.vitals, last.sleep].map { signs[$0.mark]! }.joined(separator: " ") == marks, "\(name)")
        #expect(got.allSatisfy { $0.morning == 72 && $0.score >= 0 && $0.score <= 10 })
    }

    @Test func theWordsNameBothNumbers() {
        #expect(live(morning(), day([], active: 500))?.words == "This morning 72, now 60")
    }

    @Test func theScoreStaysOnItsScaleAndTheThreePartsAddUp() {
        let bad = morning(4) {
            ($0.recentLoad, $0.recentSleep) = (21, 10)
            $0.night = night(hrv: -9, resting: 9, breathing: 9, wrist: 9)
        }
        var body = bad
        body.sleep?.value = 10
        let low = live(body, day(beats(to: 21, bpm: 100, busy: [(9, 12, 170)]), active: 3000))!
        #expect(low.value == 0 && low.band == "Rest")
        #expect([low.activity, low.vitals, low.sleep].allSatisfy { $0.points == -5 && $0.mark == .pullingDown })
        body = morning { ($0.recentLoad, $0.recentActive, $0.night) = (1, 50, night(hrv: 9, resting: -9)) }
        body.sleep?.value = 100
        let high = live(body, day([], hrv: [(18, 90), (19, 90), (20, 90)]))!
        #expect(high.value == 100 && high.activity.points == 1 && high.vitals.points == 2 && high.sleep.points == 1.5)
        let middle = live(morning(), day(beats(to: 21, bpm: 72), active: 400))!
        #expect(near(middle.score, 7 + middle.activity.points + middle.vitals.points + middle.sleep.points))
    }

    /// One bad part is enough, with everything else at its best.
    @Test func aBadDayOrAShortNightPullsTheScoreLowWithGoodVitals() {
        var body = morning { $0.night = night(hrv: 9, resting: -9) }
        let hard = live(body, day(nil, active: 1500))!
        #expect(hard.vitals.mark == .helping && hard.activity.mark == .pullingDown && hard.value < 45)
        body.sleep?.value = 45
        let short = live(body, nil)!
        #expect(short.vitals.mark == .helping && short.sleep.mark == .pullingDown && short.value < 45)
    }

    @Test func theLiveNumberDoesNotStartAtTheMorningOne() {
        #expect([20, 50, 95].map { live(morning($0), nil, at: 7)?.value } == [70, 70, 70])
        #expect(live(morning(20), nil, at: 7)?.morning == 20)
    }
}

@Suite struct LiveReadyActivity {
    private func soFar(_ day: LiveDay?, _ change: (inout PackBody.Live) -> Void = { _ in }) -> Double? {
        live(morning(72, change), day)?.activity.readings["today"]
    }

    @Test func caloriesAndLoadCountAsSharesOfAUsualDay() {
        let calories = { soFar(day(nil, active: $0)) { $0.load = nil } }
        #expect(near(calories(0), 0) && near(calories(250), -0.25) && near(calories(500), -1) && near(calories(1000), -4))
        var body = morning()
        body.load = .init(day: "2030-01-01", value: 18)
        // Load at twice and calories at half of usual: 0.6 of the one and 0.4 of the other.
        #expect(near(live(body, day(nil, active: 250))?.activity.readings["today"], -1.96))
        // Alone, either has the whole weight.
        #expect(near(live(body, nil)?.activity.readings["today"], -4))
        // After easy weeks a walk does not cost a lot.
        #expect(near(soFar(day(nil, active: 100)) { ($0.load, $0.active) = (nil, 20) }, -0.25))
    }

    @Test func theDaysBeforeCountEitherWay() {
        let recent = { (load: Double?, active: Double?) in
            live(morning { ($0.recentLoad, $0.recentActive) = (load, active) }, nil)?.activity
        }
        #expect(near(recent(13.5, 750)?.points, -1.5) && recent(13.5, 750)?.mark == .pullingDown && recent(10.8, 600)?.mark == .neutral)
        #expect(near(recent(7.2, 400)?.points, 0.6) && recent(7.2, 400)?.mark == .helping)
        #expect(recent(9, 500)?.mark == .neutral && recent(9, 500)?.known == true)
        // One alone, and none.
        #expect(near(recent(nil, 750)?.points, -1.5) && near(recent(13.5, nil)?.points, -1.5))
        #expect(recent(nil, nil)?.known == false && recent(nil, nil)?.mark == .neutral && recent(nil, nil)?.text == "--")
        // A usual under the least one is taken as does not make a usual week look easy.
        #expect(near(live(morning { ($0.load, $0.recentLoad) = (3, 3) }, nil)?.activity.points, 0))
    }

    @Test func aWorkoutUnderWayCountsAsOne() {
        let heart = day(beats(to: 18, busy: [(17, 18, 135)]), to: 18)
        func points(_ day: LiveDay, _ own: WorkoutStore.Own = .init()) -> Double {
            live(morning(), day, own: own, at: 18)!.activity.points
        }
        #expect(points(heart, .init(underWay: ms(17))) < points(heart))
        let done = day(
            beats(to: 18, busy: [(17, 18, 135)]), workouts: [trained(17, 18, "Strength training")], to: 18)
        #expect(points(done) == points(heart, .init(underWay: ms(17))))
        // One left open for hours was never ended.
        #expect(points(heart, .init(underWay: ms(9))) == points(heart))
    }

    @Test func thePhonesLoadCountsWhenItIsHigher() {
        var body = morning()
        let small = day(pottering(to: 21))
        let own = live(body, small)!.activity.points
        body.load = .init(day: today, value: 9)
        #expect(near(live(body, small)?.activity.points, -1) && near(live(body, nil)?.activity.points, -1))
        body.load = .init(day: "2029-12-31", value: 18)
        #expect(live(body, small)?.activity.points == own && live(body, nil)?.activity.points == 0)
        body.load = .init(day: today, value: 0.1)
        #expect(live(body, small)?.activity.points == own)
    }
}

@Suite struct LiveReadyVitals {
    private func vitals(_ night: PackBody.Live.Night?, _ day: LiveDay? = nil) -> LiveReady.Part {
        live(morning { $0.night = night }, day)!.vitals
    }

    @Test func eachReadingOfTheNightCountsHighAndLow() {
        let points = { (night: PackBody.Live.Night, name: String) in vitals(night).readings[name] }
        #expect(near(points(night(hrv: 1.5), "hrv"), 0.6) && near(points(night(hrv: -1.5), "hrv"), -0.8))
        #expect(near(points(night(resting: 1.5), "resting"), -0.6) && near(points(night(resting: -1.5), "resting"), 0.3))
        #expect(near(points(night(breathing: 2), "breathing"), -0.4) && near(points(night(breathing: -2), "breathing"), -0.4))
        #expect(near(points(night(wrist: 2), "wrist"), -0.4) && near(points(night(wrist: -2), "wrist"), -0.4))
        // A little either way is a usual night.
        #expect(vitals(night(hrv: 0.5, resting: -0.5, breathing: 1, wrist: -1)).points == 0)
        #expect(vitals(night(hrv: 2)).mark == .helping && vitals(night(hrv: -2)).mark == .pullingDown)
        #expect(vitals(night()).mark == .neutral)
        // Each has a most.
        #expect(near(points(night(hrv: 20), "hrv"), 1.2) && near(points(night(hrv: -20), "hrv"), -2.5))
        #expect(near(points(night(breathing: 20), "breathing"), -1))
    }

    @Test func aVeryEvenMonthDoesNotMakeASmallChangeLarge() {
        var even = night()
        even.hrv = .init(value: 57, mean: 60, spread: 0.1)
        even.resting = .init(value: 51, mean: 50, spread: 0)
        #expect(near(vitals(even).readings["hrv"], -(3 / 3.6 - 0.5) * 0.8))
        #expect(near(vitals(even).readings["resting"], -0.3))
    }

    @Test func variabilityByDayIsSetAgainstItsUsualByDay() {
        func points(_ ms: Double) -> Double? {
            vitals(nil, day([], hrv: [(18, ms), (19, ms), (20, ms)])).readings["dayHRV"]
        }
        // The night's usual is 60: against that, 40 would be very low.
        #expect(near(points(40), 0) && near(points(50), 0.75) && near(points(30), -0.9))
        #expect(near(points(90), 1) && near(points(5), -1.5))
        // With no usual by day it counts for nothing, whatever the night's is.
        var body = morning { $0.hrv = nil }
        body.rmssd = .init(mean: 60, low: 55, high: 65)
        #expect(live(body, day([], hrv: [(18, 5), (19, 5), (20, 5)]))?.vitals.readings["dayHRV"] == nil)
    }

    private func atRest(
        _ hrv: [(hour: Double, ms: Double)], sleep: [BodyDays.Sleep] = [], workouts: [BodyDays.Trained] = [],
        at hour: Double = 21
    ) -> Double? {
        let read = day([], sleep: sleep, workouts: workouts, hrv: hrv).day
        return LiveReady.hrvAtRest(
            read, wake: ms(7), asleep: [], midnight: midnight, now: ms(hour), settings.live.atRest)
    }

    @Test func itIsTheMiddleOfTheRecentReadings() {
        #expect(atRest([(17, 40), (18, 90), (19, 42)]) == 42)
        // The last 5, and only of the last 6 hours.
        #expect(atRest([(15.5, 10), (16, 10), (17, 40), (18, 41), (19, 42), (20, 43), (20.5, 44)]) == 42)
        #expect(atRest([(10, 40), (11, 40), (12, 40), (20, 40)]) == nil)
        #expect(atRest([(19, 40), (20, 40)]) == nil && atRest([]) == nil)
        // One taken before he woke is the night's, and one later than now is not there yet.
        #expect(atRest([(6, 90), (8, 40), (9, 40)], at: 10) == nil)
        #expect(atRest([(8, 40), (9, 40), (11, 40)], at: 10) == nil)
    }

    @Test func workoutsTheHourAfterThemAndNapsAreLeftOut() {
        let calm = [(17.0, 40.0), (17.5, 40), (20.5, 40)]
        let during = calm + [(18.2, 8), (18.6, 8), (19.4, 9), (19.9, 9)]
        #expect(atRest(during, workouts: [trained(18, 19, "Running")]) == 40)
        #expect(atRest(during) == 9)
        #expect(atRest(during, sleep: [slept(18.1, 19.95)]) == 40)
        // Too few are left.
        #expect(atRest([(18.2, 8), (19.5, 9), (20.5, 40)], workouts: [trained(18, 19, "Running")]) == nil)
    }

    @Test func aHeartRateFarFromUsualCounts() {
        func points(_ bpm: Double) -> Double? { vitals(nil, day(beats(to: 21, bpm: bpm))).readings["dayHeart"] }
        #expect(near(points(68), 0) && near(points(72), -0.6) && near(points(60), 0.2) && near(points(100), -2))
        // Under an hour of readings says nothing yet.
        #expect(live(morning(), day(beats(to: 7.8, bpm: 90), to: 8), at: 8)?.vitals.readings["dayHeart"] == nil)
    }

    @Test func aWorkoutAndTheHourAfterItAreNotRest() {
        func points(_ day: LiveDay) -> Double? { live(morning(), day, at: 14)?.vitals.readings["dayHeart"] }
        // Calm to 10, a workout to 13, still high to 14, and seen at 14.
        let heart = beats(to: 14, busy: [(10, 13, 140), (13, 14, 95)])
        #expect(near(points(day(heart, workouts: [trained(10, 13, "Running")], to: 14)), 0))
        #expect(near(points(day(heart, to: 14)), 0))
        #expect(near(points(day(beats(to: 14, busy: [(7.5, 14, 95)]), to: 14)), -2))
    }
}

@Suite struct LiveReadySleep {
    @Test func lastNightTheNightsBeforeAndANapCount() {
        func sleep(_ night: Double?, recent: Double = 80, nap: Double = 0) -> LiveReady.Part {
            var body = morning { $0.recentSleep = recent }
            body.sleep = night.map { .init(day: today, value: $0) }
            return live(body, day([], sleep: nap > 0 ? [slept(14, 14 + nap)] : []))!.sleep
        }
        #expect(near(sleep(60).points, -3.4) && sleep(60).mark == .pullingDown)
        #expect(near(sleep(90).points, 1) && sleep(90).mark == .helping)
        #expect(sleep(80).points == 0 && sleep(80).mark == .neutral)
        #expect(near(sleep(80, recent: 65).points, -0.6) && near(sleep(80, recent: 90).points, 0.4))
        #expect(near(sleep(80, nap: 0.5).points, 0.4) && sleep(80, nap: 0.5).mark == .helping)
        #expect(near(sleep(60, nap: 0.5).points, -3))
        #expect(sleep(nil).readings["night"] == nil && sleep(nil).points == 0)
        #expect(sleep(60).text == "-3.4" && sleep(90).text == "+1.0" && sleep(80).text == "0.0")
    }

    @Test func yesterdaysSleepIsNotLastNights() {
        var body = morning()
        body.sleep = .init(day: "2029-12-31", value: 30)
        #expect(live(body, nil)?.sleep.points == 0)
    }

    @Test func aLongSleepInTheDaytimeIsNoNap() {
        #expect(live(morning(), day([], sleep: [slept(13, 15.5)]))?.sleep.readings["nap"] == nil)
    }
}

@Suite struct LiveReadyMissing {
    @Test func withNoMorningNumberThereIsNoLiveOne() {
        let full = day(pottering(to: 21))
        var body = morning()
        body.ready = nil
        #expect(live(nil, full) == nil && live(body, full) == nil)
        body = morning()
        body.ready?.day = "2029-12-31"
        #expect(live(body, full) == nil)
        #expect(live(morning().withoutScores, full) == nil)
    }

    @Test func aMissingReadingChangesNothing() {
        #expect(value(morning(), nil) == 70)
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil)) == 70)
        #expect(value(morning(), day([])) == 70)
        // Each goes by itself.
        #expect(value(morning(), day(nil, sleep: [slept(14, 14.75)], workouts: nil)) == 76)
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil, active: 500)) == 60)
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil, hrv: [(18, 50), (19, 50), (20, 50)])) == 78)
        #expect(value(morning(), day(beats(to: 21, bpm: 72), sleep: nil, workouts: nil))! < 70)
        // Of the night, too.
        for missing in [\PackBody.Live.Night.hrv, \.resting, \.breathing, \.wrist] {
            var part = night(hrv: -2, resting: 2, breathing: 3, wrist: 3)
            let all = live(morning { $0.night = part }, nil)!.vitals.readings
            part[keyPath: missing] = nil
            let left = live(morning { $0.night = part }, nil)!.vitals.readings
            #expect(left.count == 3 && left.allSatisfy { all[$0.key] == $0.value })
        }
    }

    @Test func aMissingUsualChangesNothing() {
        let full = day(beats(to: 21, bpm: 90, busy: [(9, 10, 150)]), hrv: [(18, 5), (19, 5), (20, 5)], active: 2000)
        func bare(_ change: (inout PackBody.Live) -> Void) -> LiveReady? {
            live(morning { $0 = .init(); $0.wake = ms(7); change(&$0) }, full)
        }
        #expect(bare { _ in }?.value == 70)
        #expect(bare { $0.load = 9 }?.activity.known == false)
        #expect(bare { ($0.recentLoad, $0.recentActive, $0.recentSleep) = (20, 2000, 10) }?.value == 70)
        // With no wake time, nothing of the day is known to be after it.
        #expect(live(morning { $0.wake = nil }, day(beats(to: 21, bpm: 90)))?.vitals.readings["dayHeart"] == nil)
    }

    @Test func withNothingKnownThereIsNoLiveNumber() {
        var body = morning { $0 = .init() }
        #expect(live(body, nil)?.sleep.known == true)
        body.sleep = nil
        #expect(live(body, nil) == nil && live(body, day(pottering(to: 21))) == nil)
        #expect(live(body, day([], sleep: [slept(14, 14.5)]))?.value == 74)
    }

    /// As the phone sent it before `night`, `hrv` and `active`.
    @Test func aPackWithTheOlderUsualsStillGivesANumber() throws {
        let json = """
            {"day":"2030-01-01","ready":{"day":"2030-01-01","value":72,"band":"Go"},"sleep":{"day":"2030-01-01","value":70},
            "live":{"wake":\(Int(ms(7))),"resting":55,"top":180,"load":9,"sleep":80,"recentLoad":9,"recentSleep":80,
            "heart":{"mean":66,"spread":4}}}
            """
        let old = try JSONDecoder().decode(PackBody.self, from: Data(json.utf8))
        let read = day(beats(to: 21, bpm: 72), hrv: [(18, 5), (19, 5), (20, 5)], active: 3000)
        let now = try #require(live(old, read))
        #expect(Set(now.vitals.readings.keys) == ["dayHeart"] && near(now.vitals.points, -0.6))
        #expect(near(now.sleep.points, -1.7))
        // Calories have no usual, so Load alone counts.
        #expect(now.activity == live(old, day(beats(to: 21, bpm: 72)))?.activity)
    }

    @Test func aPackFromAnOlderPhoneKeepsTheMorningNumber() throws {
        var old = morning()
        old.live = nil
        let data = try JSONEncoder().encode(old)
        #expect(!String(decoding: data, as: UTF8.self).contains("\"live\""))
        let read = try JSONDecoder().decode(PackBody.self, from: data)
        #expect(live(read, day(pottering(to: 21))) == nil)
        #expect(LiveDay(at(12), calendar).next(read, now: at(12), atOnce: true, calendar: calendar) == nil)
        #expect(BodyFace(read, live: nil, at: at(12), timeZone: utc).line == "ATP 72, Go · LOAD --")
    }

    @Test func anOlderWatchReadsTheNewPack() throws {
        /// The body as the watch app read it before `live`.
        struct Older: Decodable { var day: String, ready: PackBody.Ready?, loadTop: Double? }
        let older = try JSONDecoder().decode(Older.self, from: JSONEncoder().encode(morning()))
        #expect(older.ready == morning().ready && older.loadTop == 21)
        // And a field a newer phone adds is passed over.
        let newer = Data(#"{"day":"2030-01-01","live":{"wake":5,"later":{"a":1}}}"#.utf8)
        #expect(try JSONDecoder().decode(PackBody.self, from: newer).live?.wake == 5)
    }
}

@Suite struct LiveDayTests {
    @Test func atMidnightTheNumberIsTheOldMorningOne() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: at(21))
            try watch.receive(.pack(Wire.adding(morning(), to: Data(contentsOf: url))), now: at(21))
            let now = live(morning(), day(beats(to: 21, busy: [(17, 18.25, 135)])))
            let faces = BodyFace.timeline(folder: folder, live: now, now: at(21), timeZone: utc)
            #expect(faces.map(\.date) == [at(21), at(24)])
            #expect(faces[0].ready.text == "\(Int(now!.value))" && !faces[0].ready.old && faces[0].band?.rawValue == now?.band)
            #expect(now!.value != 72)
            #expect(faces[1].ready.text == "72" && faces[1].ready.old && faces[1].band == nil)
            #expect(faces[1].line == "ATP -- · LOAD --")
        }
        // Yesterday's morning number moves no more, and nothing is read for it.
        #expect(live(morning(), day(pottering(to: 21)), at: 24.1) == nil)
        #expect(LiveDay(at(24.1), calendar).next(morning(), now: at(24.1), atOnce: true, calendar: calendar) == nil)
    }

    @Test func yesterdaysReadingsAreNotTodays() throws {
        try withFolder { folder in
            let kept = day(pottering(to: 21))
            kept.keep(in: folder)
            #expect(LiveDay.kept(in: folder, now: at(22), calendar: calendar) == kept)
            #expect(LiveDay.kept(in: folder, now: at(25), calendar: calendar) == LiveDay(at(25), calendar))
            // Nor are they after a flight: the day began at another time there.
            let there = HealthDays.calendar(TimeZone(identifier: "Europe/Paris")!)
            #expect(LiveDay.kept(in: folder, now: at(21), calendar: there).day.heart == nil)
            #expect(LiveDay.kept(in: nil, now: at(21), calendar: calendar) == LiveDay(at(21), calendar))
        }
        var tomorrow = morning()
        tomorrow.day = "2030-01-02"
        tomorrow.ready?.day = "2030-01-02"
        let hard = day(beats(to: 21, busy: [(17, 18.25, 135)]))
        #expect(live(tomorrow, hard, at: 32)?.activity.readings["today"] == nil)
    }

    @Test func readsAreSmallAndNotTooOften() throws {
        var kept = LiveDay(at(12), calendar)
        let first = try #require(kept.next(morning(), now: at(12), atOnce: false, calendar: calendar))
        #expect(first.heart == midnight && first.sinceWaking == at(7) && first.workouts == midnight)
        kept.take(
            heart: beats(to: 12), from: first.heart, sleep: [], workouts: [], now: at(12), calendar: calendar)
        #expect(kept.next(morning(), now: at(12.05), atOnce: false, calendar: calendar) == nil)
        #expect(kept.next(morning(), now: at(12.05), atOnce: true, calendar: calendar)?.heart == at(10.05 - 0.05))
        #expect(kept.next(morning(), now: at(12.4), atOnce: false, calendar: calendar)?.heart == at(10))
        kept.take(
            heart: beats(to: 12), from: midnight, sleep: nil, workouts: nil, now: at(12) + 42, calendar: calendar)
        #expect(kept.next(morning(), now: at(13), atOnce: false, calendar: calendar)?.heart == at(10))
        // The watch's clock was set back since.
        #expect(kept.next(morning(), now: at(11), atOnce: false, calendar: calendar)?.heart == at(9))
    }

    @Test func aLaterReadTakesThePlaceOfItsStretchOnly() {
        var kept = day(beats(to: 12), to: 12)
        let before = kept.day.heart!
        kept.take(
            heart: beats(to: 13, bpm: 80).filter { $0.at >= at(10) }, from: at(10), sleep: nil, workouts: nil,
            now: at(13), calendar: calendar)
        let heart = kept.day.heart!
        #expect(heart.minute == Array(stride(from: 420, to: 780, by: 5)))
        #expect(Array(heart.bpm.prefix(36)) == Array(before.bpm.prefix(36)) && heart.bpm.suffix(36).allSatisfy { $0 == 80 })
        #expect(kept.heartTo == at(13))
    }

    @Test func aFailedOrEmptyReadLeavesWhatWasThere() {
        let full = day(
            pottering(to: 12), sleep: [slept(10, 10.75)], workouts: [trained(9, 9.5, "Walking")], to: 12)
        var kept = full
        kept.take(heart: nil, from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day == full.day && kept.heartTo == at(12) && kept.asked == at(13))
        kept.take(heart: [], from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day == full.day && kept.heartTo == at(12))
        // A nap or a workout deleted in Health goes.
        kept.take(heart: nil, from: at(10), sleep: [], workouts: [], now: at(13), calendar: calendar)
        // Readings of the other two that failed leave what was there, and an older file has neither.
        kept.take(
            heart: nil, from: at(10), sleep: nil, workouts: nil, hrv: variability([(9, 40), (6, 50)]), active: 210.4,
            now: at(13), calendar: calendar)
        kept.take(heart: nil, from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day.active == 210 && kept.day.hrvAwake == .init(minute: [360, 540], ms: [50, 40]))
        #expect(kept.day.naps.isEmpty && kept.day.workouts.isEmpty && kept.day.heart == full.day.heart)
    }

    @Test func mTORsOwnWorkoutsAreReadFromTheWatchsFiles() throws {
        try withFolder { folder in
            #expect(WorkoutStore.own(in: folder) == .init() && WorkoutStore.own(in: nil) == .init())
            func put(_ json: String) throws {
                try Files.write(Data(json.utf8), to: folder.appending(path: WorkoutStore.file))
            }
            func own() -> WorkoutStore.Own { WorkoutStore.own(in: folder, now: at(21)) }
            try put(#"{"id":"a","start":1893520800000}"#)
            #expect(own() == .init(underWay: ms(18)))
            // A save that has not worked yet.
            try put(#"{"id":"a","start":1893520800000,"saving":1893524400000}"#)
            #expect(own() == .init(finished: [.init(start: ms(18), end: ms(19))]))
            try put(#"{"id":"a"}"#)
            #expect(own() == .init())
            var entry = Entry(.workout, at: at(19), timeZone: utc)
            (entry.start, entry.end) = (Int64(ms(18)), Int64(ms(19)))
            try WatchStore(folder: folder, now: at(19)).log(entry)
            #expect(own() == .init(finished: [.init(start: ms(18), end: ms(19))]))
        }
    }

    @Test func aWorkoutSavedWithoutHealthStillCounts() {
        let heart = beats(to: 21, busy: [(17, 18.25, 135), (18.25, 19.25, 95)])
        let lift = trained(17, 18.25, "Strength training")
        let own = WorkoutStore.Own(finished: [.init(start: ms(17), end: ms(18.25))])
        let inHealth = live(morning(), day(heart, workouts: [lift]))
        #expect(live(morning(), day(heart), own: own) == inHealth)
        #expect(live(morning(), day(heart))!.activity.points > inHealth!.activity.points)
        // In both, it counts once. With no heart rate either, its minutes still do.
        let mine = BodyDays.Trained(
            start: at(17), end: at(18.25), name: "Strength training", source: "io.github.smrios07mdb.fuel.watchkitapp")
        #expect(live(morning(), day(heart, workouts: [mine]), own: own) == inHealth)
        #expect(live(morning(), nil, own: own)!.activity.points < -0.5)
        // The number does not jump up when the lift ends.
        let before = live(morning(), day(heart), own: .init(underWay: ms(17)), at: 18.25)!
        #expect(live(morning(), day(heart), own: own, at: 18.25)! == before)
        // Yesterday's is not today's.
        #expect(live(morning(), nil, own: .init(finished: [.init(start: ms(-6), end: ms(-5))]))?.activity.points == 0)
    }

    @Test func effortAfterMidnightIsInTheMorningNumberAlready() {
        let night = (0..<120).map { BodyDays.Beat(at: midnight + Double($0) * 60, bpm: 140) }
        let danced = day(night + pottering(to: 21), workouts: [trained(0, 2, "Dance")])
        var body = morning { $0.loadAtWake = 15 }
        body.load = .init(day: today, value: 15)
        #expect(live(body, day(night, workouts: [trained(0, 2, "Dance")], to: 7), at: 7)?.activity.points == 0)
        #expect(live(body, danced)?.activity == live(morning(), day(pottering(to: 21)))?.activity)
        // The phone's later Load costs what it would have after a quiet night.
        let rules = settings.load
        let points = 13 * (exp(15 / 4.9) - 1) + 13 * (exp(9 / 4.9) - 1)
        body.load?.value = BodyScores.squeeze(points, rules)
        #expect(abs(BodyScores.load(body.load!.value, without: 15, rules) - 9) <= 0.3)
        #expect(BodyScores.load(9, without: 0, rules) == 9 && BodyScores.load(9, without: 10, rules) == 0)
    }
}

@Suite struct LiveFaceTests {
    @Test func theFaceShowsTheLiveNumberAndItsBand() {
        let now = live(morning(), day(beats(to: 21, busy: [(16, 18.25, 140)])))!
        #expect(now.band == "Ease off")
        let (number, face) = (Int(now.value), BodyFace(morning(), live: now, at: at(21), timeZone: utc))
        #expect(face.ready.text == "\(number)" && face.ready.part == now.value / 100 && face.band == .easeOff)
        #expect(Tor(face).number == "\(number)" && Tor(face).eyes == .half)
        // The Load to aim for is the day's, and under another band's word it says it is from the morning.
        #expect(face.block == .init(title: "Ease off", line: "Morning aim 11.5 to 14.5"))
        let same = BodyFace(morning(), live: live(morning(), nil), at: at(21), timeZone: utc)
        #expect(same.block == .init(title: "Go", line: "Aim for Load 11.5 to 14.5"))
        #expect(face.bandLine == "ATP \(number), Ease off")
        #expect(BodyFace(nil, at: at(21), timeZone: utc).bandLine == "ATP -- · LOAD --")
        #expect(face.line == "ATP \(number), Ease off · LOAD --" && face.shortLine == "ATP \(number) · LOAD --")
        #expect(face.readyWords == "ATP, \(number) of 100, Ease off")
        // The Body screen gives none, and keeps the morning.
        let screen = BodyFace(morning(), at: at(21), timeZone: utc)
        #expect(screen.ready.text == "72" && screen.band == .go && screen.block.title == "Go")
    }
}

@Suite struct LiveUsualsTests {
    private func rows(_ change: (inout [BodyScores.Row]) -> Void = { _ in }) -> [BodyScores.Row] {
        var rows = (0...30).map { n in
            var row = BodyScores.Row(k: Day.name(at(12) + Double(n - 30) * 86_400, timeZone: utc))
            (row.sleep, row.ready, row.load) = (80, 60, 5)
            row.wake = ms(7) + Double(n - 30) * 86_400_000
            return row
        }
        change(&rows)
        return rows
    }

    /// A day of readings with the night before it, and the next night begun at 11 PM with a slow heart.
    private func record(_ row: BodyScores.Row, bpm: Double) -> BodyDays.Day {
        var day = BodyDays.Day(k: row.k)
        let wake = row.wake!
        day.night = .init(
            bed: wake - 8 * 3_600_000, wake: wake, inBed: 8 * 3600, asleep: 8 * 3600,
            sleeping: [.init(start: wake - 8 * 3_600_000, end: wake)])
        // Every hour from 8, by turns 5 under and over 40, with one at 5 AM that is the night's.
        day.hrvAwake = .init(minute: [300] + (8...20).map { $0 * 60 }, ms: [90] + (8...20).map { $0 % 2 == 0 ? 35 : 45 })
        day.active = 500
        let minutes = Array(stride(from: 0, to: 1440, by: 5))
        day.heart = .init(minute: minutes, bpm: minutes.map { $0 < 420 || $0 >= 1380 ? 48 : bpm })
        day.resting = 54
        return day
    }

    @Test func thePhoneSendsTheUsuals() throws {
        let rows = rows { rows in
            for n in 27..<30 { (rows[n].load, rows[n].sleep) = (11, 70) }
            rows[30].load = 20
        }
        let days = rows.enumerated().map { record($1, bpm: $0 % 2 == 0 ? 64 : 68) }
        let live = try #require(LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar))
        #expect(live.wake == ms(7) && live.resting == 54 && live.top == 180)
        #expect(live.load == 5.6 && live.recentLoad == 11 && live.sleep == 79 && live.recentSleep == 70)
        // The sleep before midnight, at 48, is not heart rate at rest.
        #expect(live.heart == .init(mean: 66, spread: 2))
        #expect(live.active == 500 && live.recentActive == 500)
        // By turns 35 and 45, from the third reading of each day on: the middle of 5 is one or the other.
        let hrv = try #require(live.hrv)
        #expect(abs(hrv.mean - 40) < 1 && hrv.spread > 2 && hrv.spread < 6)
    }

    @Test func thePhoneSendsLastNightWithItsUsuals() throws {
        let rows = rows { rows in
            for n in rows.indices {
                (rows[n].hrv, rows[n].resting) = (n % 2 == 0 ? 58 : 62, 50)
                (rows[n].breathing, rows[n].wrist) = (14, n > 25 ? 35 : nil)
            }
            (rows[30].hrv, rows[30].resting, rows[30].breathing) = (45, 58, nil)
            // Apple's value for the day, which is not of the night.
            (rows[3].resting, rows[3].restingDaily) = (70, true)
        }
        func sent(_ rows: [BodyScores.Row]) throws -> PackBody.Live.Night {
            let live = LiveReady.usuals(rows, [], TrainingLog(age: 40), settings: settings, calendar: calendar)
            return try #require(live?.night)
        }
        let night = try sent(rows)
        #expect(night.hrv == .init(value: 45, mean: 60, spread: 2.03) && night.resting == .init(value: 58, mean: 50, spread: 0))
        // Not read last night, and too few nights to have a usual.
        #expect(night.breathing == nil && night.wrist == nil)
        var daily = rows
        daily[30].restingDaily = true
        #expect(try sent(daily).resting == nil)
    }

    @Test func workoutsAndTheNextNightAreNotInTheUsualByDay() throws {
        let rows = rows()
        var days = rows.map { record($0, bpm: 66) }
        func usual() -> PackBody.Live.Normal? {
            LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar)?.hrv
        }
        let before = usual()
        for n in days.indices {
            let day = ms(0) + Double(n - 30) * 86_400_000
            days[n].hrvAwake?.minute += [21 * 60 + 5, 22 * 60, 23 * 60 + 30]
            days[n].hrvAwake?.ms += [5, 5, 99]
            days[n].workouts = [.init(start: day + 21 * 3_600_000, end: day + 21.5 * 3_600_000, name: "Running")]
        }
        #expect(before != nil && usual() == before)
        // From 7 days.
        for n in 6..<31 { days[n].hrvAwake = nil }
        #expect(usual() == nil)
    }

    @Test func withFewDaysTheUsualsAreLeftOut() throws {
        let rows = rows { rows in
            for n in 0..<28 { (rows[n].load, rows[n].sleep) = (nil, nil) }
            rows[28].sleep = nil
        }
        let live = try #require(
            LiveReady.usuals(rows, [record(rows[29], bpm: 64)], TrainingLog(), settings: settings, calendar: calendar))
        #expect(live.load == nil && live.sleep == nil && live.heart == nil && live.hrv == nil && live.active == nil)
        #expect(live.recentLoad == 5 && live.recentSleep == nil)
        #expect(live.resting == 54 && live.top == 208 - 0.7 * 35)
    }

    @Test func theWatchGetsTheSameLoadAsThePhone() {
        let rows = rows()
        var days = rows.map { record($0, bpm: 66) }
        let busy = beats(to: 21, busy: [(12, 13, 150)])
        var watch = LiveDay(at(21), calendar)
        watch.take(heart: busy, from: midnight, sleep: [], workouts: [], now: at(21), calendar: calendar)
        days[30].heart = watch.day.heart
        let phone = BodyScores.rows(
            days, TrainingLog(age: 40), from: midnight, through: midnight, settings: settings, calendar: calendar)[0]
        let live = LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar)!
        let own = BodyScores.load(
            ofLast: [watch.day], [midnight], resting: live.resting!, top: live.top!, settings)
        #expect(own != nil && own == phone.load)
    }
    @Test func thePhoneSendsTheLoadHeWokeWith() {
        let rows = rows()
        var days = rows.map { record($0, bpm: 66) }
        func atWake(_ log: TrainingLog = TrainingLog(age: 40)) -> Double? {
            LiveReady.usuals(rows, days, log, settings: settings, calendar: calendar)?.loadAtWake
        }
        #expect(atWake() == 0)
        let danced = (0..<120).map { ($0, 140.0) }
        let quiet = days[30].heart!
        let later = zip(quiet.minute, quiet.bpm).filter { $0.0 >= 120 }.map { ($0.0, $0.0 >= 1080 ? 150 : $0.1) }
        days[30].heart = .init(minute: (danced + later).map(\.0), bpm: (danced + later).map(\.1))
        let whole = BodyScores.rows(
            days, TrainingLog(age: 40), from: midnight, through: midnight, settings: settings, calendar: calendar)[0]
        let early = atWake()!
        #expect(early > 10 && early < whole.load!)
        // A lift logged in mTOR alone, before bed and after waking.
        days[30].heart = quiet
        let lift = { (from: Double, to: Double) in
            TrainingLog(
                sets: stride(from: from, through: to, by: 0.25).map { .init(day: today, at: ms($0)) },
                sessions: [.init(start: ms(from), end: ms(to))], age: 40)
        }
        #expect(atWake(lift(0.5, 1.5))! > 5 && atWake(lift(17, 18)) == 0)
    }
}
