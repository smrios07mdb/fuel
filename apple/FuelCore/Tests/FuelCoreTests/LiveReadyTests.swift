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
/// The effort points behind a Load on the curve without the quick start.
func effortPoints(_ load: Double) -> Double { 13 * (exp(load / 4) - 1) }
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
    live.heart = .init(mean: 66, spread: 4)
    live.heartByHour = Array(repeating: .init(mean: 66, spread: 4), count: 24)
    live.hrvByHour = Array(repeating: .init(mean: 40, spread: 5), count: 24)
    live.night = night()
    body.sleep = .init(day: today, value: 80)
    change(&live)
    body.live = live
    return body
}

/// Last night, each reading this many spreads above its usual.
private func night(hrv: Double = 0, resting: Double = 0, breathing: Double = 0, wrist: Double = 0, oxygen: Double = 0)
    -> PackBody.Live.Night
{
    var night = PackBody.Live.Night()
    night.hrv = .init(value: 60 + 6 * hrv, mean: 60, spread: 6)
    night.resting = .init(value: 50 + 2 * resting, mean: 50, spread: 2)
    night.breathing = .init(value: 14 + 0.5 * breathing, mean: 14, spread: 0.5)
    night.wrist = .init(value: 35 + 0.25 * wrist, mean: 35, spread: 0.25)
    night.oxygen = .init(value: 96 + oxygen, mean: 96, spread: 1)
    return night
}

/// Heart rate variability at these hours.
private func variability(_ readings: [(hour: Double, ms: Double)], steps: [Date: Double] = [:])
    -> (samples: [BodyDays.Sample], steps: [Date: Double])
{
    (
        readings.map {
            .init(start: at($0.hour), end: at($0.hour) + 60, value: $0.ms, source: "com.apple.health.made-up")
        }, steps
    )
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
    hrv: [(hour: Double, ms: Double)]? = nil, active: Double? = nil, steps: [Date: Double] = [:], to hour: Double = 21
) -> LiveDay {
    var day = LiveDay(at(hour), calendar)
    day.take(
        heart: heart, from: midnight, sleep: sleep, workouts: workouts, hrv: hrv.map { variability($0, steps: steps) }, active: active,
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
    /// The table in the pull request: the number at 7 AM, 1 PM and 9 PM, the word of its range, and the marks at 9 PM.
    @Test(arguments: [
        ("usual day", [7.0, 7, 6], "Steady", "0 0 0"),
        ("day of rest", [7, 7, 7], "Steady", "+ 0 0"),
        ("hard lift", [7, 7, 5], "Steady", "- 0 0"),
        ("nap", [7, 7, 6], "Steady", "0 0 +"),
        ("short night", [3, 3, 2], "Low", "0 0 -"),
        ("short night and a nap", [3, 3, 4], "Low", "0 0 -"),
        ("very hard day, good vitals", [8, 5, 3], "Low", "- + 0"),
        ("three hours of sleep, good vitals", [3, 3, 3], "Low", "0 + -"),
        ("bad vitals", [2, 2, 2], "Low", "0 - 0"),
        ("short night and a hard lift", [3, 3, 2], "Low", "- 0 -"),
        ("great day", [9, 9, 9], "Charged", "0 + +"),
    ])
    func aMadeUpDay(name: String, values: [Double], band: String, marks: String) {
        var body = morning()
        /// Active kcal by 1 PM and by 9 PM, and heart rate variability all day.
        var (kcal, ms, bpm) = ((250.0, 500.0), 40.0, 66.0)
        // At 95 for a while, so that a usual day ends at about the usual Load.
        var busy = [(from: 9.0, to: 9.5, bpm: 95.0), (from: 19.0, to: 20.0, bpm: 118.0)]
        var workouts: [BodyDays.Trained] = []
        var walks = [trained(9, 9.5, "Walking"), trained(19, 20, "Walking")]
        var sleep: [BodyDays.Sleep] = []
        switch name {
        case "day of rest":
            (kcal, busy, walks) = ((60, 200), [], [])
            body.live?.recentLoad = 6
            body.live?.recentActive = 350
        case "hard lift":
            kcal.1 = 900
            busy[1] = (17, 18.25, 135)
            (workouts, walks) = ([trained(17, 18.25, "Strength training")], [walks[0]])
        case "nap": sleep = [slept(14, 14.75)]
        case "short night": body.sleep?.value = 63
        case "short night and a nap":
            body.sleep?.value = 63
            sleep = [slept(14, 15)]
        case "short night and a hard lift":
            body.sleep?.value = 63
            kcal.1 = 900
            busy[1] = (17, 18.25, 135)
            (workouts, walks) = ([trained(17, 18.25, "Strength training")], [walks[0]])
        case "very hard day, good vitals":
            (kcal, ms) = ((900, 1500), 46)
            busy = [(10, 12, 150), (17, 18.5, 145)]
            (workouts, walks) = ([trained(10, 12, "Running"), trained(17, 18.5, "Strength training")], [])
            body.live?.night = night(hrv: 3, resting: -1)
        case "three hours of sleep, good vitals":
            body.sleep?.value = 48
            body.live?.night = night(hrv: 3, resting: -1)
        case "bad vitals":
            (ms, bpm) = (30, 78)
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
                    workouts: (workouts + walks).filter { $0.end <= at(hour) },
                    hrv: stride(from: 8.0, to: hour, by: 1).map { ($0, ms) },
                    active: hour == 7 ? 0 : hour == 13 ? kcal.0 : kcal.1, to: hour), at: hour)
        }
        let last = got.last!
        let signs: [LiveReady.Mark: String] = [.raising: "+", .neutral: "0", .lowering: "-"]
        #expect(got.map(\.score) == values, "\(name)")
        #expect(last.band == band, "\(name)")
        #expect([last.activity, last.vitals, last.sleep].map { signs[$0.mark!]! }.joined(separator: " ") == marks, "\(name)")
        #expect(got.allSatisfy { $0.morning == 72 && $0.value == $0.score * 10 })
    }

    @Test func theWordsNameTheMorningNumber() {
        let got = live(morning(), day([], active: 500))
        #expect(got?.value == 60 && got?.words == "This morning 72")
    }

    private func score(_ activity: Double, _ vitals: Double, _ sleep: Double, share: Double? = nil) -> Double {
        var rules = settings.live
        rules.share = share ?? rules.share
        return LiveReady.score(activity: activity, vitals: vitals, sleep: sleep, rules)
    }

    @Test func theWeakestPartLeads() {
        #expect(score(0, 0, 0) == 7 && score(1, 0, 0) == 8 && score(1, 1, 1) == 10)
        // Each at its worst takes 5 alone, whichever it is.
        #expect([score(-1, 0, 0), score(0, -1, 0), score(0, 0, -1)] == [2, 2, 2])
        // The largest in full and 0.35 of the other two.
        #expect(near(score(-0.6, -0.2, -0.4), 7 - 3 - 0.35 * 3))
        // One part up does not hide another down.
        #expect(near(score(-1, 1, 0), 3))
        #expect(score(-1, -1, -1) == 0 && near(score(-0.5, 0.5, 0), 5))
    }

    /// The day that tells the rules apart: a bad night and then a hard workout.
    @Test func withTwoLowPartsTheShareSlidesFromTheWorstOneToASum() {
        #expect(near(score(-0.6, 0, -0.8, share: 0), 3) && score(-0.6, 0, -0.8, share: 1) == 0)
        #expect(near(score(-0.6, 0, -0.8), 1.95))
        // With one low part it makes no difference.
        #expect(score(0.5, 0, -0.8, share: 0) == score(0.5, 0, -0.8, share: 1))
        // The same through the whole rule.
        var body = morning()
        body.sleep?.value = 64
        let hard = day(nil, active: 1100)
        let got = [0, 0.35, 1].map { share -> Double? in
            var rules = settings
            rules.live.share = share
            return LiveReady(body, hard, now: at(21), settings: rules, calendar: calendar)?.score
        }
        #expect(got == [3, 2, 0])
    }

    @Test func theScoreIsAWholeNumberAndStaysOnItsScale() {
        var body = morning(4) {
            ($0.recentLoad, $0.recentSleep) = (21, 10)
            $0.night = night(hrv: -9, resting: 9, breathing: 9, wrist: 9, oxygen: -9)
        }
        body.sleep?.value = 10
        let low = live(body, day(beats(to: 21, bpm: 100, busy: [(9, 12, 170)]), active: 3000))!
        #expect(low.value == 0 && low.band == "Empty")
        #expect([low.activity, low.vitals, low.sleep].allSatisfy { $0.number == -1 && $0.mark == .lowering })
        body = morning { ($0.recentLoad, $0.recentActive, $0.night) = (1, 50, night(hrv: 9, resting: -9)) }
        body.sleep?.value = 100
        let high = live(body, nil)!
        #expect(high.value == 100 && [high.activity, high.vitals, high.sleep].allSatisfy { $0.number == 1 })
        #expect(live(morning(), day(nil, active: 900))?.value.truncatingRemainder(dividingBy: 10) == 0)
    }

    /// One bad part is enough, with the vitals at their best.
    @Test func aBadDayOrAShortNightPullsTheScoreLowWithGoodVitals() {
        var body = morning { $0.night = night(hrv: 9, resting: -9) }
        let hard = live(body, day(nil, active: 1500))!
        #expect(hard.vitals.mark == .raising && hard.activity.mark == .lowering && hard.score == 3)
        body.sleep?.value = 45
        let short = live(body, nil)!
        #expect(short.vitals.mark == .raising && short.sleep.mark == .lowering && short.score == 3)
    }

    /// Each mark on both sides of its limit. No part that takes points off is called raising.
    @Test func aPartCloseToUsualIsNeutral() {
        let rules = settings.live
        #expect(rules.loweringFrom > 0 && rules.raisingFrom > 0)
        func mark(_ number: Double) -> LiveReady.Mark? { LiveReady.Part(["one": number], rules) { $0[0] }.mark }
        #expect([-1, -0.21, -0.2].map(mark) == [.lowering, .lowering, .lowering])
        #expect([-0.19, -0.05, 0, 0.09].map(mark) == [.neutral, .neutral, .neutral, .neutral])
        #expect([0.1, 0.11, 1].map(mark) == [.raising, .raising, .raising])
        #expect(LiveReady.Part(["one": nil], rules) { _ in 0 }.mark == nil)
        // A usual day ends a little under 0. The row on the watch says so.
        let usual = live(morning(), day([], active: 500))!.activity
        #expect(near(usual.number, -0.16) && usual.mark?.rawValue == "Neutral" && usual.text == "-0.2")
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
        #expect(near(calories(0), 0) && near(calories(250), -0.04) && near(calories(500), -0.16))
        #expect(near(calories(1000), -0.64) && near(calories(1250), -1) && near(calories(5000), -1))
        var body = morning { $0.points = effortPoints(18) }
        // Load at twice and calories at half of usual: 0.6 of the one and 0.4 of the other.
        #expect(near(live(body, day(nil, active: 250))?.activity.readings["today"], -0.3136))
        // Alone, either has the whole weight.
        #expect(near(live(body, nil)?.activity.readings["today"], -0.64))
        // After easy weeks a walk does not cost a lot.
        #expect(near(soFar(day(nil, active: 100)) { ($0.load, $0.active) = (nil, 20) }, -0.04))
    }

    @Test func theDaysBeforeCountEitherWay() {
        let recent = { (load: Double?, active: Double?) in
            live(morning { ($0.recentLoad, $0.recentActive) = (load, active) }, nil)?.activity
        }
        #expect(near(recent(13.5, 750)?.number, -0.5) && recent(13.5, 750)?.mark == .lowering)
        #expect(near(recent(4.5, 250)?.number, 0.5) && recent(4.5, 250)?.mark == .raising)
        // Within a fifth of usual is steady, which is neutral.
        #expect(near(recent(10, 550)?.number, 0) && recent(10, 550)?.mark == .neutral)
        // One alone, and none.
        #expect(near(recent(nil, 750)?.number, -0.5) && near(recent(13.5, nil)?.number, -0.5))
        #expect(recent(nil, nil)?.known == false && recent(nil, nil)?.mark == nil && recent(nil, nil)?.text == "--")
        // A usual under the least one is taken as does not make a usual week look easy.
        #expect(near(live(morning { ($0.load, $0.recentLoad) = (3, 3) }, nil)?.activity.number, 0))
    }

    /// As Apple's does: down when the workout is saved, and no easier later that day.
    @Test func itFallsOnceAWorkoutIsSavedAndStaysDownThatDay() {
        let busy = [(from: 10.0, to: 11.5, bpm: 150.0)]
        func number(at hour: Double, kcal: Double, own: WorkoutStore.Own) -> Double {
            live(morning(), day(beats(to: hour, busy: busy), active: kcal, to: hour), own: own, at: hour)!.activity.number
        }
        let before = number(at: 10, kcal: 100, own: .init())
        // The watch reads no calories of the workout before it is over.
        let during = number(at: 11.4, kcal: 100, own: .init(underWay: ms(10)))
        let saved = WorkoutStore.Own(finished: [.init(start: ms(10), end: ms(11.5))])
        let after = number(at: 11.6, kcal: 900, own: saved)
        #expect(near(during, before) && after < before - 0.3)
        #expect(number(at: 16, kcal: 950, own: saved) <= after && number(at: 23, kcal: 1000, own: saved) <= after)
    }

    @Test func aWorkoutLeftOpenForHoursWasNeverEnded() {
        let heart = day(beats(to: 18, busy: [(17, 18, 135)]), to: 18)
        func number(_ own: WorkoutStore.Own) -> Double { live(morning(), heart, own: own, at: 18)!.activity.number }
        #expect(number(.init(underWay: ms(17))) > number(.init()) && number(.init(underWay: ms(9))) == number(.init()))
        #expect(WorkoutStore.Own(underWay: ms(17)).began(now: at(18), settings) == ms(17))
        #expect(WorkoutStore.Own(underWay: ms(19)).began(now: at(18), settings) == nil)
    }

    @Test func theQuickStartOfTheDaysLoadTakesNothingFromIt() {
        // 5 brisk minutes, which the Load he sees counts for more (`docs/body.md`, "Load").
        let points = BodyScores.points(0.48, settings.load) * 5
        let plain = BodyScores.squeeze(points, settings.load)
        let seen = BodyScores.dayLoad(points, soft: points, settings.load)
        #expect(seen > plain + 1)
        var body = morning { $0.points = points }
        body.load = .init(day: today, value: seen)
        #expect(near(live(body, nil)?.activity.readings["today"], -pow(plain / 9 / 2.5, 2)))
    }

    @Test func thePhonesLoadCountsWhenItIsHigher() {
        var body = morning()
        let small = day(pottering(to: 21))
        let own = live(body, small)!.activity.number
        body.live?.points = effortPoints(9)
        #expect(near(live(body, small)?.activity.number, -0.16) && near(live(body, nil)?.activity.number, -0.16))
        body.live?.points = effortPoints(0.1)
        #expect(live(body, small)?.activity.number == own)
        // The Load he sees has the quick start. It is never counted.
        body.live?.points = nil
        body.load = .init(day: today, value: 18)
        #expect(live(body, small)?.activity.number == own && live(body, nil)?.activity.number == 0)
    }
}

@Suite struct LiveReadyVitals {
    private func vitals(_ night: PackBody.Live.Night?, _ day: LiveDay? = nil) -> LiveReady.Part {
        live(morning { $0.night = night }, day)!.vitals
    }

    @Test func eachReadingOfTheNightCountsHighAndLow() {
        let number = { (night: PackBody.Live.Night, name: String) in vitals(night).readings[name] }
        #expect(near(number(night(hrv: 1.75), "hrv"), 0.5) && near(number(night(hrv: -1.75), "hrv"), -0.5))
        #expect(near(number(night(resting: 1.75), "resting"), -0.5) && near(number(night(resting: -1.75), "resting"), 0.25))
        #expect(near(number(night(breathing: 2.5), "breathing"), -0.3) && near(number(night(breathing: -2.5), "breathing"), -0.3))
        #expect(near(number(night(wrist: 2.5), "wrist"), -0.4) && near(number(night(wrist: -2.5), "wrist"), -0.4))
        #expect(near(number(night(oxygen: -2.5), "oxygen"), -0.3) && near(number(night(oxygen: 2.5), "oxygen"), 0))
        // A little either way is a usual night, which is neutral.
        let usual = vitals(night(hrv: 0.5, resting: -0.5, breathing: 1, wrist: -1, oxygen: -1))
        #expect(usual.number == 0 && usual.mark == .neutral)
        #expect(vitals(night(hrv: 2)).mark == .raising && vitals(night(hrv: -2)).mark == .lowering)
        // Each has a most.
        #expect(near(number(night(hrv: 20), "hrv"), 1) && near(number(night(breathing: 20), "breathing"), -0.6))
    }

    @Test func theWorstReadingSetsVitals() {
        #expect(near(vitals(night(hrv: -1.75, resting: 1.75, wrist: 2.5)).number, -0.5))
        // A good one does not hide one that is off.
        #expect(near(vitals(night(hrv: 9, wrist: 2.5)).number, -0.4))
        // With none off, the best one raises it.
        #expect(near(vitals(night(hrv: 1.75, resting: -3)).number, 0.5))
    }

    @Test func aVeryEvenMonthDoesNotMakeASmallChangeLarge() {
        var even = night()
        even.hrv = .init(value: 57, mean: 60, spread: 0.1)
        even.resting = .init(value: 51, mean: 50, spread: 0)
        #expect(near(vitals(even).readings["hrv"], -(3 / 3.6 - 0.5) / 2.5))
        #expect(near(vitals(even).readings["resting"], -0.2))
    }

    /// The middle of the readings at rest, in spreads from a usual of 40 with a spread of 5 in every hour.
    private func atRest(
        _ hrv: [(hour: Double, ms: Double)], sleep: [BodyDays.Sleep] = [], workouts: [BodyDays.Trained] = [],
        steps: [Date: Double] = [:], usual: [PackBody.Live.Normal?] = Array(repeating: .init(mean: 40, spread: 5), count: 24),
        at hour: Double = 21
    ) -> Double? {
        let read = day([], sleep: sleep, workouts: workouts, hrv: hrv, steps: steps).day
        let rest = LiveReady.hrvAtRest(read, wake: ms(7), asleep: [], midnight: midnight, settings.live.atRest)
        return LiveReady.recent(rest, against: usual, now: ms(hour), settings.live)
    }

    @Test func variabilityByDayWeighsNothing() {
        #expect(settings.live.vitals.dayHRV.low == 0 && settings.live.vitals.dayHRV.high == 0)
        for ms in [5.0, 40, 90] {
            #expect(vitals(nil, day([], hrv: [(18, ms), (19, ms), (20, ms)])).readings["dayHRV"] == nil)
        }
        #expect(value(morning(), day([], hrv: [(18, 5), (19, 5), (20, 5)])) == value(morning(), day([])))
        // A weight in scores.json brings it back, set against its own hour and never against the night's usual.
        var rules = settings
        (rules.live.vitals.dayHRV.low, rules.live.vitals.dayHRV.high) = (0.3, 0.3)
        func number(_ ms: Double) -> Double? {
            LiveReady(
                morning(), day([], hrv: [(18, ms), (19, ms), (20, ms)]), now: at(21), settings: rules,
                calendar: calendar)?.vitals.readings["dayHRV"]
        }
        // The night's usual is 60: against that, 40 would be very low.
        #expect(near(number(40), 0) && near(number(90), 0.3) && near(number(5), -0.3))
    }

    @Test func variabilityByDayIsSetAgainstItsOwnHour() {
        // Usually 60 in the morning and 30 from noon on.
        var usual = (0..<24).map { PackBody.Live.Normal?.some(.init(mean: $0 < 12 ? 60 : 30, spread: 10)) }
        #expect(near(atRest([(10, 60), (11, 60), (12, 30), (13, 30)], usual: usual, at: 14), 0))
        #expect(near(atRest([(12, 60), (13, 60), (14, 60)], usual: usual, at: 15), 3))
        #expect(near(atRest([(9, 30), (10, 30), (11, 30)], usual: usual, at: 12), -3))
        // An hour with no usual is passed over, and too few are left.
        usual[13] = nil
        #expect(near(atRest([(12, 30), (13, 99), (14, 30), (15, 30)], usual: usual, at: 16), 0))
        #expect(atRest([(12, 30), (13, 99), (14, 30)], usual: usual, at: 16) == nil)
    }

    @Test func itIsTheMiddleOfTheRecentReadings() {
        #expect(near(atRest([(17, 40), (18, 90), (19, 45)]), 1))
        // The last 5, and only of the last 6 hours.
        #expect(near(atRest([(15.5, 10), (16, 10), (17, 40), (18, 41), (19, 45), (20, 46), (20.5, 47)]), 1))
        #expect(atRest([(10, 40), (11, 40), (12, 40), (20, 40)]) == nil)
        #expect(atRest([(19, 40), (20, 40)]) == nil && atRest([]) == nil)
        // One taken before he woke is the night's, and one later than now is not there yet.
        #expect(atRest([(6, 90), (8, 40), (9, 40)], at: 10) == nil)
        #expect(atRest([(8, 40), (9, 40), (11, 40)], at: 10) == nil)
    }

    @Test func readingsTakenWhileMovingAreLeftOut() {
        let readings = [(17.0, 40.0), (18, 40), (19, 5), (19.5, 5), (20, 40)]
        // Steps in the 5 minutes of the one, and in the 5 before the other.
        let steps = [at(19): 200.0, at(19.5) - 300: 60, at(20): 20]
        #expect(near(atRest(readings, steps: steps), 0))
        #expect(atRest([(18, 40), (19, 5), (20, 40)], steps: steps) == nil)
    }

    @Test func workoutsTheHourAfterThemAndNapsAreLeftOut() {
        let calm = [(17.0, 40.0), (17.5, 40), (20.5, 40)]
        let during = calm + [(18.2, 8), (18.6, 8), (19.4, 9), (19.9, 9)]
        #expect(near(atRest(during, workouts: [trained(18, 19, "Running")]), 0))
        #expect(near(atRest(during), -6.2))
        #expect(near(atRest(during, sleep: [slept(18.1, 19.95)]), 0))
        // Too few are left.
        #expect(atRest([(18.2, 8), (19.5, 9), (20.5, 40)], workouts: [trained(18, 19, "Running")]) == nil)
    }

    /// Usually 66 with a spread of 4 in every hour: 74 is 2 spreads over, and 78 is 3.
    @Test func aHeartRateFarOverUsualCountsAndOneUnderItNeverRaises() {
        func points(_ bpm: Double) -> Double? { vitals(nil, day(beats(to: 21, bpm: bpm))).readings["dayHeart"] }
        #expect(near(points(68), 0) && near(points(74), 0) && near(points(76), -0.3) && near(points(78), -0.6))
        #expect(near(points(100), -0.6) && near(points(50), 0))
        // It takes 2 full hours.
        func at(_ hour: Double) -> Double? {
            live(morning(), day(beats(to: hour, bpm: 90), to: hour), at: hour)?.vitals.readings["dayHeart"]
        }
        #expect(at(8.9) == nil && near(at(9), -0.6))
    }

    @Test func aWorkoutAndTheTwoHoursAfterItAreNotRest() {
        func points(_ day: LiveDay, at hour: Double = 15) -> Double? {
            live(morning(), day, at: hour)?.vitals.readings["dayHeart"]
        }
        // Calm to 10, a workout to 12, still high to 14, and seen at 15.
        let heart = beats(to: 15, busy: [(10, 12, 140), (12, 14, 95)])
        #expect(near(points(day(heart, workouts: [trained(10, 12, "Running")], to: 15)), 0))
        #expect(near(points(day(heart, to: 15)), -0.6))
    }
}

@Suite struct LiveReadySleep {
    @Test func lastNightTheNightsBeforeAndANapCount() {
        func sleep(_ night: Double?, recent: Double = 80, nap: Double = 0) -> LiveReady.Part {
            var body = morning { $0.recentSleep = recent }
            body.sleep = night.map { .init(day: today, value: $0) }
            return live(body, day([], sleep: nap > 0 ? [slept(14, 14 + nap)] : []))!.sleep
        }
        #expect(near(sleep(70).number, -0.5) && sleep(70).mark == .lowering && sleep(40).number == -1)
        #expect(near(sleep(86).number, 0.4) && sleep(86).mark == .raising && sleep(100).number == 1)
        #expect(sleep(80).number == 0 && sleep(80).mark == .neutral)
        #expect(near(sleep(80, recent: 60).number, -0.3) && near(sleep(80, recent: 95).number, 0.3))
        // A nap raises it, also after a short night.
        #expect(near(sleep(80, nap: 0.5).number, 0.15) && near(sleep(70, nap: 0.5).number, -0.35))
        #expect(sleep(nil).readings["night"] == nil && sleep(nil).number == 0)
        #expect(sleep(70).text == "-0.5" && sleep(86).text == "+0.4" && sleep(80).text == "0.0")
    }

    @Test func yesterdaysSleepIsNotLastNights() {
        var body = morning()
        body.sleep = .init(day: "2029-12-31", value: 30)
        #expect(live(body, nil)?.sleep.number == 0)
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
        for nothing in [nil, day(nil, sleep: nil, workouts: nil), day([])] {
            #expect(value(morning(), nothing) == 70)
        }
        // Each goes by itself.
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil, active: 900)) == 40)
        #expect(value(morning(), day(beats(to: 21, bpm: 80), sleep: nil, workouts: nil)) == 40)
        #expect(value(morning(), day(nil, sleep: nil, workouts: nil, hrv: [(18, 5), (19, 5), (20, 5)])) == 70)
        // Of the night, too.
        for missing in [\PackBody.Live.Night.hrv, \.resting, \.breathing, \.wrist, \.oxygen] {
            var part = night(hrv: -2, resting: 2, breathing: 3, wrist: 3, oxygen: -3)
            let all = live(morning { $0.night = part }, nil)!.vitals.readings
            part[keyPath: missing] = nil
            let left = live(morning { $0.night = part }, nil)!.vitals.readings
            #expect(left.count == 4 && left.allSatisfy { all[$0.key] == $0.value })
        }
    }

    @Test func aMissingUsualChangesNothing() {
        let full = day(beats(to: 21, bpm: 90, busy: [(9, 10, 150)]), hrv: [(18, 5), (19, 5), (20, 5)], active: 2000)
        func bare(_ change: (inout PackBody.Live) -> Void) -> LiveReady? {
            live(morning { $0 = .init(); $0.wake = ms(7); change(&$0) }, full)
        }
        #expect(bare { _ in } == nil)
        #expect(bare { ($0.load, $0.recentSleep) = (9, 30) } == nil)
        #expect(bare { ($0.recentLoad, $0.recentActive, $0.sleep) = (20, 2000, 80) }?.value == 70)
        // With no wake time, nothing of the day is known to be after it.
        #expect(live(morning { $0.wake = nil }, day(beats(to: 21, bpm: 90)))?.vitals.readings["dayHeart"] == nil)
    }

    @Test func withNothingKnownThereIsNoLiveNumber() {
        var body = morning { $0 = .init() }
        #expect(live(body, nil) == nil && live(body, day(pottering(to: 21))) == nil)
        body.sleep = nil
        #expect(live(body, day([], sleep: [slept(14, 14.5)]))?.sleep.known == true)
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
        // Its heart usual is of the whole day, which this watch no longer counts.
        #expect(!now.vitals.known && now.late == 0)
        #expect(near(now.sleep.number, -0.5))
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
    @Test func whenTheDayIsOverTheNumberIsTheOldMorningOne() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: at(21))
            try watch.receive(.pack(Wire.adding(morning(), to: Data(contentsOf: url))), now: at(21))
            let now = live(morning(), day(beats(to: 21, busy: [(17, 18.25, 135)])))
            let faces = BodyFace.timeline(folder: folder, live: now, now: at(21), timeZone: utc)
            #expect(faces.map(\.date) == [at(21), at(31)])
            #expect(faces[0].ready.text == "\(Int(now!.shown))" && !faces[0].ready.old && faces[0].word == now?.band)
            #expect(now!.value != 72)
            #expect(faces[1].ready.text == "72" && faces[1].ready.old && faces[1].band == nil)
            #expect(faces[1].line == "ATP -- · LOAD --")
        }
        // Yesterday's morning number moves no more, and nothing is read for it.
        #expect(live(morning(), day(pottering(to: 21)), at: 31) == nil)
        #expect(LiveDay(at(31), calendar).next(morning(), now: at(31), atOnce: true, calendar: calendar) == nil)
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
            heart: nil, from: at(10), sleep: nil, workouts: nil, hrv: variability([(9, 40), (6, 50)], steps: [at(9): 30]),
            active: 210.4,
            now: at(13), calendar: calendar)
        kept.take(heart: nil, from: at(10), sleep: nil, workouts: nil, now: at(13), calendar: calendar)
        #expect(kept.day.active == 210 && kept.day.hrvAwake == .init(minute: [360, 540], ms: [50, 40], steps: [0, 30]))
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
        #expect(live(morning(), day(heart))!.activity.number > inHealth!.activity.number)
        // In both, it counts once. With no heart rate either, its minutes still do.
        let mine = BodyDays.Trained(
            start: at(17), end: at(18.25), name: "Strength training", source: "io.github.smrios07mdb.fuel.watchkitapp")
        #expect(live(morning(), day(heart, workouts: [mine]), own: own) == inHealth)
        #expect(live(morning(), nil, own: own)!.activity.number < 0)
        // Yesterday's is not today's.
        #expect(live(morning(), nil, own: .init(finished: [.init(start: ms(-6), end: ms(-5))]))?.activity.number == 0)
    }

    @Test func effortAfterMidnightIsInTheMorningNumberAlready() {
        let night = (0..<120).map { BodyDays.Beat(at: midnight + Double($0) * 60, bpm: 140) }
        let danced = day(night + pottering(to: 21), workouts: [trained(0, 2, "Dance")])
        var body = morning { ($0.points, $0.pointsAtWake) = (effortPoints(15), effortPoints(15)) }
        #expect(live(body, day(night, workouts: [trained(0, 2, "Dance")], to: 7), at: 7)?.activity.number == 0)
        #expect(live(body, danced)?.activity == live(morning(), day(pottering(to: 21)))?.activity)
        // The phone's later points cost what they would have after a quiet night.
        body.live?.points = effortPoints(15) + effortPoints(9)
        #expect(near(live(body, nil)?.activity.number, -0.16))
    }
}

@Suite struct LiveFaceTests {
    @Test func theFaceShowsTheLiveNumberAndItsBand() {
        let run = [trained(16, 18.25, "Running")]
        let now = live(morning(), day(beats(to: 21, busy: [(16, 18.25, 140)]), workouts: run, active: 1100))!
        #expect(now.score == 4 && now.band == "Low")
        let (number, face) = (Int(now.shown), BodyFace(morning(), live: now, at: at(21), timeZone: utc))
        #expect(face.ready.text == "\(number)" && face.ready.part == now.shown / 100 && face.band == .easeOff)
        #expect(Tor(face).number == "\(number)" && Tor(face).eyes == .half)
        // The Load to aim for is the day's, and under another band's colour it says it is from the morning.
        #expect(face.block == .init(title: "Low", line: "Morning aim 11.5 to 14.5"))
        let same = BodyFace(morning(), live: live(morning(), nil), at: at(21), timeZone: utc)
        #expect(same.block == .init(title: "Steady", line: "Aim for Load 11.5 to 14.5"))
        #expect(face.bandLine == "ATP \(number), Low")
        #expect(BodyFace(nil, at: at(21), timeZone: utc).bandLine == "ATP -- · LOAD --")
        #expect(face.line == "ATP \(number), Low · LOAD --" && face.shortLine == "ATP \(number) · LOAD --")
        #expect(face.readyWords == "ATP, \(number) of 100, Low")
    }

    // The Body screen and the block: what Tor and the words say (`docs/body.md`, "Watch").

    private func face(_ body: PackBody?, _ now: LiveReady?, at hour: Double = 21) -> BodyFace {
        BodyFace(body, live: now, at: at(hour), timeZone: utc)
    }

    /// Everything bad at once, so the live number is in Rest.
    private func worn(_ value: Double = 72) -> PackBody {
        var body = morning(value) {
            ($0.recentLoad, $0.recentSleep) = (21, 10)
            $0.night = night(hrv: -9, resting: 9, breathing: 9, wrist: 9, oxygen: -9)
        }
        body.sleep?.value = 10
        return body
    }

    @Test func liveAndMorningInTheSameBand() {
        let now = live(morning(), day([], active: 500))
        let face = face(morning(), now)
        #expect(now?.value == 60 && face.ready.text == "\(Int(now!.shown))" && face.band == .go && face.live == .steady)
        #expect(face.block.title == "Steady")
        #expect(face.morningSays == "This morning 72")
        #expect(face.aim == .init("Load aim", "11.5 to 14.5") && face.block.line == "Aim for Load 11.5 to 14.5")
        // The Body screen has no block for a band: Tor says it.
        #expect(face.screenBlock == nil)
        #expect(Tor(face).state == .today(.go) && Tor(face).number == face.ready.text && !Tor(face).flexed && !Tor(face).spark)
    }

    @Test func liveAndMorningInDifferentBands() {
        let body = worn()
        let now = live(body, day(beats(to: 21, bpm: 100, busy: [(9, 12, 170)]), active: 3000))
        let face = face(body, now)
        #expect(face.band == .rest && face.live == .empty && face.block.title == "Empty")
        #expect(Tor(face).state == .today(.rest))
        #expect(face.morningSays == "This morning 72")
        #expect(face.aim == .init("Morning aim", "11.5 to 14.5") && face.block.line == "Morning aim 11.5 to 14.5")
        #expect(face.screenBlock == nil)
        var under = body
        under.ready?.from = nil
        #expect(self.face(under, now).aim == .init("Morning aim", "under 14.5"))
    }

    /// One made-up morning for each number, by last night's Sleep (usual 80) and heart rate variability, in spreads from
    /// usual. They show that the weights leave no whole number from 0 to 10 out of reach, and which range each is in.
    @Test(arguments: [
        (0, 60.0, -3.0, "Empty"), (1, 60, -2, "Empty"), (2, 60, 0, "Low"), (3, 64, 0, "Low"), (4, 68, 0, "Low"),
        (5, 72, 0, "Steady"), (6, 76, 0, "Steady"), (7, 80, 0, "Steady"), (8, 95, 0, "Charged"), (9, 95, 3, "Charged"),
    ])
    func everyNumberCanBeReached(score: Int, sleep: Double, hrv: Double, word: String) {
        var body = morning { $0.night = night(hrv: hrv) }
        body.sleep?.value = sleep
        let now = live(body, nil, at: 7)
        #expect(now?.score == Double(score) && now?.band == word, "\(score)")
        #expect(settings.liveWord(Double(score)) == word)
    }

    /// 10 takes all three parts at their best: a great night after a week well under his usual.
    @Test func tenTakesAGreatNightAfterAnEasyWeek() {
        var body = morning { ($0.recentLoad, $0.recentActive, $0.night) = (1, 50, night(hrv: 3)) }
        body.sleep?.value = 95
        let now = live(body, nil, at: 7)
        #expect(now?.score == 10 && now?.band == "Charged")
        // A usual day takes 0.16 off and it still shows as 10. A hard one takes it out of reach.
        let walked = day(pottering(to: 21), workouts: [trained(9, 9.5, "Walking")], active: 500)
        #expect(live(body, walked)?.score == 10)
        #expect(live(body, day(beats(to: 21, busy: [(9, 12, 170)]), active: 3000))!.score < 10)
    }

    /// The watch shows where in its range the number sits, and the range is the whole number's.
    @Test(arguments: [
        (8.8, 9.0, 88.0, "Charged"), (9.2, 9, 92, "Charged"), (7.5, 8, 75, "Charged"), (7.49, 7, 74, "Steady"),
        (7.0, 7, 70, "Steady"), (4.5, 5, 45, "Steady"), (4.46, 4, 44, "Low"), (1.5, 2, 15, "Low"), (1.49, 1, 14, "Empty"),
        (0.0, 0, 0, "Empty"), (10.0, 10, 100, "Charged"), (9.96, 10, 100, "Charged"),
    ])
    func theNumberShownStaysInTheRangeOfTheWholeScore(exact: Double, score: Double, shown: Double, word: String) {
        let got = LiveReady.rounded(exact, settings.live)
        #expect(got.score == score && got.shown == shown && settings.liveWord(got.score) == word)
        // What is shown says the same range by itself: 75 and up, 45, 15.
        #expect(settings.liveWord((got.shown / 10).rounded()) == word)
        var whole = settings.live
        whole.showExact = false
        #expect(LiveReady.rounded(exact, whole).shown == score * 10)
    }

    @Test func aUsualDayShowsWhereInSteadyItSits() {
        let now = live(morning(), day([], active: 500))!
        // A usual day ends with Activity at -0.16, which takes 0.8 off 7.
        #expect(now.score == 6 && now.value == 60 && now.shown == 62 && now.band == "Steady")
        let face = face(morning(), now)
        #expect(face.ready.text == "62" && face.bandLine == "ATP 62, Steady" && Tor(face).number == "62")
        // The record for the iPhone and the fit keep the whole score.
        #expect(ReadyRecord(now).value == 60 && AppleOurs(now, morning(), day: today)?.value == 60)
    }

    @Test func theFacePartsAreDrawnAgainWhenTheNumberMovesInsideOneWholeScore() throws {
        // Made-up days that differ only in active kcal: some share a whole score and show another number.
        let days = stride(from: 300.0, through: 700, by: 25).compactMap { live(morning(), day([], active: $0)) }
        let first = try #require(days.first { one in days.contains { $0.value == one.value && $0.shown != one.shown } })
        let second = try #require(days.first { $0.value == first.value && $0.shown != first.shown })
        #expect(BodyFace.redraws(from: first, to: second) && !BodyFace.redraws(from: first, to: first))
        #expect(BodyFace.redraws(from: nil, to: first) && BodyFace.redraws(from: first, to: nil))
        #expect(!BodyFace.redraws(from: nil, to: nil))
    }

    @Test func theLineAfterSaveSaysTheNumberTheOtherScreensShow() throws {
        let now = try #require(live(morning(), day([], active: 500)))
        let ours = AppleOurs(now, morning(), day: today)
        // 62 on the Body screen and the face, and 60 kept for the fit.
        #expect(AppleOurs.shown(now, day: today) == 62 && ours?.value == 60)
        #expect(AppleOurs.saved(ours, shown: AppleOurs.shown(now, day: today)) == "ATP now 62 of 100")
        // An entry from before the finer number has only the whole score.
        #expect(AppleOurs.saved(ours, shown: nil) == "ATP now 60 of 100")
        // A live number of another day is not of now.
        #expect(AppleOurs.shown(now, day: "2029-12-31") == nil && AppleOurs.shown(nil, day: today) == nil)
        var early = AppleOurs()
        early.morning = 72
        #expect(AppleOurs.saved(early, shown: nil) == "ATP this morning 72")
        #expect(AppleOurs.saved(nil, shown: nil) == "No ATP today")
    }

    @Test func theFourRangesAreApplesCutOffsOnTheLiveNumbersOwnScale() {
        #expect(settings.live.ranges.map(\.from) == [8, 5, 2, 0])
        #expect(settings.live.ranges.map(\.word) == BodyFace.Live.allCases.map(\.rawValue))
        #expect((0...10).map { settings.liveWord(Double($0)) } == [
            "Empty", "Empty", "Low", "Low", "Low", "Steady", "Steady", "Steady", "Charged", "Charged", "Charged",
        ])
        // The morning ATP keeps its own three.
        #expect(settings.ready.bands.map(\.from) == [57, 37, 0])
    }

    /// Each range has a look: three colours, and a spark in the top one.
    @Test(arguments: [
        (95.0, 3.0, BodyFace.Live.charged, BodyFace.Band.go, Tor.Eyes.open, true, "Load aim"),
        (80, 0, .steady, .go, .open, false, "Load aim"), (64, 0, .low, .easeOff, .half, false, "Morning aim"),
        (60, -3, .empty, .rest, .down, false, "Morning aim"),
    ])
    func eachRangeHasItsLook(
        sleep: Double, hrv: Double, range: BodyFace.Live, band: BodyFace.Band, eyes: Tor.Eyes, spark: Bool, aim: String
    ) {
        var body = morning { $0.night = night(hrv: hrv) }
        body.sleep?.value = sleep
        let face = face(body, live(body, nil, at: 7), at: 7)
        let tor = Tor(face)
        #expect(face.live == range && face.band == band && face.word == range.rawValue)
        #expect(tor.state == .today(band) && tor.eyes == eyes && tor.spark == spark && !tor.flexed)
        // The morning said Go. The aim is its own until Tor has another colour.
        #expect(face.aim?.lead == aim && face.morningSays == "This morning 72")
        #expect(face.bandLine == "ATP \(face.ready.text), \(range.rawValue)")
    }

    /// A morning in Ease off and a live number in Steady: the colours differ, so the aim says whose it is.
    @Test func aLowMorningAndABetterDay() {
        var body = morning(48)
        body.ready?.band = "Ease off"
        let face = face(body, live(body, nil, at: 7), at: 7)
        #expect(face.ready.text == "70" && face.live == .steady && face.band == .go)
        #expect(face.aim?.lead == "Morning aim" && face.morningSays == "This morning 48")
    }

    @Test func withNoLiveNumberBothShowTheMorningATP() {
        let face = face(morning(), nil)
        #expect(face.ready.text == "72" && face.band == .go && face.live == nil && face.block.title == "Go")
        #expect(face.morningSays == nil && face.aim == .init("Load aim", "11.5 to 14.5") && face.screenBlock == nil)
        #expect(Tor(face).state == .today(.go) && Tor(face).number == "72")
    }

    @Test func anOldScoreHasNoMorningLine() {
        // Also with a live number left over from that day.
        let face = face(morning(), live(morning(), nil), at: 45)
        #expect(face.ready.text == "72" && face.ready.old && face.band == nil && Tor(face).state == .old)
        #expect(face.morningSays == nil && face.aim == nil && face.screenBlock?.title == "No ATP today")
    }

    @Test func withNoScoreThereIsNoMorningLine() {
        var body = morning()
        body.ready = nil
        for face in [face(nil, nil), face(body, live(morning(), nil))] {
            #expect(face.ready == .unknown && face.morningSays == nil && face.aim == nil)
            #expect(Tor(face).state == .noScore && Tor(face).number == "--")
        }
    }

    @Test func aHundredIsSetSmaller() {
        var body = morning { ($0.recentLoad, $0.recentActive, $0.night) = (1, 50, night(hrv: 9, resting: -9)) }
        body.sleep?.value = 100
        let face = face(body, live(body, nil))
        #expect(face.ready.text == "100" && face.ready.part == 1 && face.morningSays == "This morning 72")
        #expect(Tor(face).number == "100" && Tor(face).numberSize < 22)
    }
}

@Suite struct LiveUsualsTests {
    private func rows(_ change: (inout [BodyScores.Row]) -> Void = { _ in }) -> [BodyScores.Row] {
        var rows = (0...30).map { n in
            var row = BodyScores.Row(k: Day.name(at(12) + Double(n - 30) * 86_400, timeZone: utc))
            (row.sleep, row.ready, row.load, row.asleep) = (80, 60, 5, 7.5 * 3600)
            row.wake = ms(7) + Double(n - 30) * 86_400_000
            return row
        }
        change(&rows)
        for n in rows.indices { rows[n].effortPoints = rows[n].load.map(effortPoints) }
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
        day.hrvAwake = .init(minute: [300] + (8...20).map { $0 * 60 }, ms: [90] + (8...20).map { $0 < 13 ? 50 : 30 },
            steps: Array(repeating: 0, count: 14))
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
        // Sleep 79 and 72.8, sent nearer to last night's 80: 1 and 7.2 under it, divided by 2.2.
        #expect(live.load == 5.6 && live.sleep == 79.5)
        // The last 7 days, yesterday counting most: more than the plain 7.6 and 75.7.
        #expect(live.recentLoad == 9.3 && live.recentSleep == 76.7)
        #expect(live.heart == .init(mean: 66, spread: 2))
        #expect(live.active == 500 && live.recentActive == 500)
        let hours = try #require(live.hrvByHour)
        #expect(hours.count == 24 && hours[9] == .init(mean: 50, spread: 0) && hours[16] == .init(mean: 30, spread: 0))
        // With the hour before and after it. The one at 5 AM is the night's, and at 10 PM there is none near.
        #expect(hours[13]!.mean < 40 && hours[13]!.mean > 30 && hours[7]?.mean == 50 && hours[5] == nil && hours[22] == nil)
    }

    /// The watch divides by 20 and 15 in every version, so what the phone sends has to make up for a Sleep that moves
    /// further: 44 points under usual is the worst and 33 over the best.
    @Test func everyVersionOfTheWatchGetsTheSameSleep() throws {
        #expect([settings.live.sleep.worstUnder, settings.live.sleep.bestOver] == [20, 15])
        func away(_ sleep: Double) throws -> Double {
            let rows = rows { $0[30].sleep = sleep }
            let live = LiveReady.usuals(rows, [], TrainingLog(age: 40), settings: settings, calendar: calendar)
            return sleep - (try #require(live?.sleep))
        }
        // The usual is 80.
        #expect(try abs(away(36) + 20) < 0.06 && abs(away(80)) < 0.06 && abs(away(96.5) - 7.5) < 0.06)
        let none = LiveReady.usuals(rows { $0[30].sleep = nil }, [], TrainingLog(age: 40), settings: settings, calendar: calendar)
        #expect(none?.sleep == 80)
    }

    /// The study behind this: yesterday's effort counts most, and it eases over days.
    @Test func aHardDayEasesOverDays() throws {
        let after = try (1...8).map { ago -> Double in
            let rows = rows { $0[30 - ago].load = 15 }
            let live = LiveReady.usuals(rows, [], TrainingLog(age: 40), settings: settings, calendar: calendar)
            return try #require(live?.recentLoad)
        }
        #expect(zip(after, after.dropFirst()).allSatisfy { $0 > $1 } && after[7] == 5)
    }

    @Test func aNightUnderFourHoursIsInNoUsualAndTheWindowIs49Days() throws {
        var rows = (0...60).map { n in
            var row = BodyScores.Row(k: Day.name(at(12) + Double(n - 60) * 86_400, timeZone: utc))
            (row.sleep, row.load, row.asleep, row.hrv) = (80, 5, 7.5 * 3600, 60)
            row.wake = ms(7) + Double(n - 60) * 86_400_000
            return row
        }
        // Day 11 is 49 days before today, and day 10 is not looked at.
        (rows[10].load, rows[10].sleep, rows[10].hrv) = (21, 0, 900)
        (rows[40].asleep, rows[40].sleep, rows[40].hrv) = (3.9 * 3600, 10, 5)
        func usuals() -> PackBody.Live? {
            var counted = rows
            for n in counted.indices { counted[n].effortPoints = counted[n].load.map(effortPoints) }
            return LiveReady.usuals(counted, [], TrainingLog(age: 40), settings: settings, calendar: calendar)
        }
        let live = try #require(usuals())
        #expect(live.load == 5 && live.sleep == 80 && live.night?.hrv == .init(value: 60, mean: 60, spread: 0))
        rows[11].load = 21
        #expect(usuals()!.load! > 5)
        // From 7 nights of 4 hours.
        for n in 11..<54 { rows[n].asleep = 3 * 3600 }
        #expect(usuals()?.sleep == nil && usuals()?.night?.hrv == nil)
        rows[53].asleep = 4 * 3600
        #expect(usuals()?.sleep == 80 && usuals()?.night?.hrv != nil)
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
        func usual() -> [PackBody.Live.Normal?]? {
            LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar)?.hrvByHour
        }
        let before = usual()
        for n in days.indices {
            let day = ms(0) + Double(n - 30) * 86_400_000
            days[n].hrvAwake?.minute += [21 * 60 + 5, 22 * 60, 23 * 60 + 30]
            days[n].hrvAwake?.ms += [5, 5, 99]
            days[n].hrvAwake?.steps += [0, 0, 0]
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
        #expect(live.load == nil && live.sleep == nil && live.heart == nil && live.hrvByHour == nil && live.active == nil)
        #expect(live.recentLoad == nil && live.recentSleep == nil)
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
        let own = BodyScores.points(
            ofLast: [watch.day], [midnight], resting: live.resting!, top: live.top!, settings)
        #expect(own != nil && own == phone.effortPoints)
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
