import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is the day judged, and 40 even days come before it.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func night(_ day: Int, bed: Double = -1, wake: Double = 7, asleep: Double = 7.75) -> BodyDays.Night {
    .init(bed: ms(day, bed), wake: ms(day, wake), inBed: (wake - bed) * 3600, asleep: asleep * 3600)
}

/// A night like the others, with small moves up and down so there is a spread.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = night(day, asleep: 7.4 + move * 0.2)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 5, 80, 55 - move * 2)
    (record.breathing, record.wrist) = (14 + move * 0.4, 34.5 + move * 0.1)
    record.heart = beats(from: 12, minutes: 30, bpm: 60)
    return record
}

private func beats(from hour: Double, minutes: Int, bpm: Double) -> BodyDays.Heart {
    .init(minute: (0..<minutes).map { Int(hour * 60) + $0 }, bpm: Array(repeating: bpm, count: minutes))
}

private func workout(
    _ day: Int, from hour: Double, minutes: Double, _ name: String = "Running", effort: Double? = nil,
    estimated: Bool? = nil, fuel: Bool? = nil
) -> BodyDays.Workout {
    .init(
        start: ms(day, hour), end: ms(day, hour + minutes / 60), name: name, effort: effort, estimated: estimated,
        fuel: fuel)
}

/// The Load of a day's effort points without the quick start, as a workout's own Load is worked out.
private func slowly(_ row: BodyScores.Row) -> Double? {
    row.effortPoints.map { BodyScores.squeeze($0, settings.load) }
}

/// Day 0 after `change`, with `nights` even days before it.
private func judged(
    nights: Int = 40, log: TrainingLog = TrainingLog(age: 40), _ settings: ScoreSettings = settings,
    before: (Int, inout BodyDays.Day) -> Void, _ change: (inout BodyDays.Day) -> Void = { _ in }
) -> BodyScores.Row {
    var days = (0..<nights).map { n -> BodyDays.Day in
        var day = usualDay(n - nights)
        before(n - nights, &day)
        return day
    }
    var last = usualDay(0)
    (last.hrv, last.resting, last.breathing, last.wrist) = (50, 55, 14, 34.5)
    last.night = night(0, asleep: 7.4)
    change(&last)
    days.append(last)
    return BodyScores.rows(days, log, from: today, through: today, settings: settings, calendar: calendar)[0]
}

private func judged(
    nights: Int = 40, log: TrainingLog = TrainingLog(age: 40), _ settings: ScoreSettings = settings,
    _ change: (inout BodyDays.Day) -> Void = { _ in }
) -> BodyScores.Row {
    judged(nights: nights, log: log, settings, before: { _, _ in }, change)
}

/// Top heart rate at 40 is 180 and resting is 60, so a quarter of the way is 90. Resting is the mean of the days
/// before, so they have the 60. The day's own value is another one, which must change nothing.
private func load(_ log: TrainingLog = TrainingLog(age: 40), _ change: (inout BodyDays.Day) -> Void) -> BodyScores.Row {
    judged(log: log, before: { $1.resting = 60 }) {
        $0.resting = 72
        $0.heart = nil
        change(&$0)
    }
}

@Suite struct ScoreSettingsTests {
    @Test func theFileHoldsTheWeightsOfTheDesign() {
        let (sleep, ready) = (settings.sleep, settings.ready.weights)
        #expect([sleep.hoursZeroAt, sleep.lateTakes, sleep.brokenTakes] == [0.45, 0.3, 0.2])
        #expect([ready.hrv, ready.resting, ready.sleep, ready.breathing] == [0.70, 0.15, 0.10, 0.05])
        #expect(settings.ready.bands.map(\.from) == [57, 37, 0])
        #expect(settings.ready.hrvLeastReadings == 20 && settings.ready.usualNights == 21)
        #expect((settings.ready.curveSteepness, settings.ready.curveStart) == (1.1, 0.75))
    }

    @Test func aChangedSettingChangesTheScore() {
        var tuned = settings
        tuned.ready.curveStart = 1.5
        #expect(judged(tuned).ready! > judged().ready! + 10)
    }
}

@Suite struct SleepScoreTests {
    /// Sleep with 7:40 needed. 67 and up is good, 34 to 66 medium, 33 and under bad. `late` and `awake` are minutes.
    private func sleep(_ hours: Double, late: Double? = 0, awake: Double? = 0) -> Double {
        let rules = settings.sleep
        return BodyScores.SleepParts(
            hours: hours * 60 / 460, late: late.map { BodyScores.late($0, rules.late) },
            broken: awake.map { BodyScores.broken($0 * 60, rules.broken) }, rules
        ).score
    }

    @Test func hoursLead() {
        #expect([8, 7, 6, 5, 4].map { sleep($0) } == [100, 84, 60, 37, 13])
        #expect(sleep(3) == 0 && sleep(0) == 0)
    }

    @Test func aLateOrBrokenFullNightIsLowerAndNotBad() {
        let full = 460.0 / 60
        #expect(sleep(full, late: 120) == 77 && sleep(full, awake: 60) == 88 && sleep(full, late: 400, awake: 400) == 50)
        // What is free, and the ends.
        #expect(sleep(full, late: 17, awake: 12) == 100 && sleep(full, late: -40) == 100)
        #expect(sleep(full, late: 140) == 72 && sleep(full, late: 151) == 70 && sleep(full, awake: 92) == 80)
        #expect(sleep(full, late: -140) == 96)
        // Not known takes nothing.
        #expect(sleep(full, late: nil, awake: nil) == 100)
    }

    @Test func tenMinutesMoreSleepNeverMovesItByMuchAndNeverDown() {
        for minutes in 0...600 {
            for late in [nil, 0, 60, 200] as [Double?] {
                let step = sleep(Double(minutes + 10) / 60, late: late) - sleep(Double(minutes) / 60, late: late)
                #expect((0...5).contains(step))
            }
        }
    }

    @Test func aNightIsItsThreeParts() {
        // Every night before was from 11 PM. An hour late, with 30 minutes awake in the middle and 20 before he fell asleep.
        let row = judged {
            var night = night(0, bed: 0, wake: 7, asleep: 6)
            night.awake = 50 * 60
            night.sleeping = [.init(start: ms(0, 0), end: ms(0, 3)), .init(start: ms(0, 3.5), end: ms(0, 7))]
            $0.night = night
        }
        #expect(abs(row.late! - 0.0075 * 43) < 1e-9 && abs(row.broken! - 18.0 / 80) < 1e-9)
        let hours = (6 * 3600 / row.needed! - 0.45) / 0.55
        #expect(row.sleep == (100 * hours * (1 - 0.3 * row.late! - 0.2 * row.broken!)).rounded())
    }

    @Test func lateIsNotKnownUnderThreeNightsAndTakesNothing() {
        let row = judged(nights: 2) { $0.night = night(0, wake: 7, asleep: 8) }
        #expect(row.late == nil && row.broken == nil && row.onTime == nil && row.sleep == 100)
    }

    /// The need, in minutes.
    private func need(
        load: Double?, usual: [Double] = [], short: (needed: Double, asleep: Double)? = nil, nap: Double = 0, soFar: Bool = false
    ) -> BodyScores.Need {
        var rows = usual.enumerated().map { n, load in
            var row = BodyScores.Row(k: "\(n)")
            row.load = load
            return row
        }
        var last = BodyScores.Row(k: "last")
        last.load = load
        if let short { (last.needed, last.asleep) = (short.needed * 60, short.asleep * 60) }
        rows.append(last)
        var records = rows.map { BodyDays.Day(k: $0.k) }
        if nap > 0 { records[rows.count - 1].naps = [.init(start: 0, end: nap * 60_000, asleep: nap * 60)] }
        return BodyScores.needed(night: rows.count, rows, records, settings, soFar: soFar)
    }

    @Test func theNeedIsAStartTheLoadTheShortfallAndNaps() {
        func minutes(_ need: BodyScores.Need) -> Double { (need.seconds / 60).rounded() }
        // Half of the most at Load 17.3, and never quite nothing.
        #expect(minutes(need(load: 17.3)) == 430 + 59 && minutes(need(load: 0)) == 432 && minutes(need(load: 21)) == 430 + 82)
        #expect(minutes(need(load: 17.3, short: (500, 400))) == 534)
        #expect(minutes(need(load: 17.3, short: (400, 500))) == 489)
        #expect(minutes(need(load: 17.3, nap: 40)) == 449)
        // The ends.
        #expect(minutes(need(load: 21, short: (570, 200))) == 570 && minutes(need(load: 0, nap: 110)) == 360)
        // With no Load the usual one counts, and with under 7 days of it 25 minutes.
        #expect(minutes(need(load: nil, usual: Array(repeating: 17.3, count: 7))) == 489)
        #expect(minutes(need(load: nil, usual: Array(repeating: 17.3, count: 6))) == 455)
    }

    @Test func untilTheDayEndsItsLoadCountsAsAtLeastTheUsualOne() {
        let usual = Array(repeating: 12.0, count: 10)
        let day = [nil, 0, 5, 12, 18].map { need(load: $0, usual: usual, soFar: true) }
        #expect(day[0].seconds == day[3].seconds && day[1].seconds == day[3].seconds && day[2].seconds == day[3].seconds)
        #expect(day[4].seconds > day[3].seconds && day[1].countsUsual && !day[4].countsUsual)
        // Once it is over the Load is what it is.
        #expect(need(load: 5, usual: usual).seconds < day[2].seconds)
        #expect(need(load: 0, soFar: true).fromLoad == 25 * 60)
    }

    @Test func aShortNightIsCarriedOnAndFades() {
        let after = (0...4).map { ago in judged(before: { if $0 == -ago { $1.night = night($0, asleep: 3) } }).needed! }
        #expect(after[1] > after[2] && after[2] > after[3] && after[3] > after[4])
        #expect(judged(before: { if $0 > -4 { $1.night = night($0, bed: 1, wake: 5, asleep: 3) } }).needed == 9.5 * 3600)
    }

    @Test func aDayWithOnlyANapHasNoSleepScore() {
        let row = judged {
            $0.night = nil
            $0.naps = [.init(start: ms(0, 14), end: ms(0, 15), asleep: 3600)]
        }
        #expect(row.sleep == nil && row.ready == nil && row.learning == nil)
    }

    @Test func bedtimeGoesByTheClockAcrossAClockChange() {
        // The clocks went forward on March 10. Bed at 11 PM and up at 7 AM by the clock, every night.
        let change = calendar.date(from: DateComponents(year: 2030, month: 3, day: 10))!
        let days = (-10...0).map { n -> BodyDays.Day in
            let midnight = BodyDays.add(n, to: change, calendar)
            let bed = calendar.date(bySettingHour: 23, minute: 0, second: 0, of: BodyDays.add(-1, to: midnight, calendar))!
            let wake = calendar.date(bySettingHour: 7, minute: 0, second: 0, of: midnight)!
            var day = BodyDays.Day(k: HealthDays.key(midnight, calendar))
            day.night = .init(
                bed: bed.timeIntervalSince1970 * 1000, wake: wake.timeIntervalSince1970 * 1000,
                inBed: wake.timeIntervalSince(bed), asleep: 7 * 3600)
            return day
        }
        let row = BodyScores.rows(
            days, TrainingLog(), from: change, through: change, settings: settings, calendar: calendar)[0]
        #expect(row.onTime == 100)
    }
}

@Suite struct ReadyScoreTests {
    @Test func aUsualNightSaysGo() {
        let row = judged()
        #expect((66...70).contains(row.ready!))
        #expect(row.band == "Go" && row.why == nil && row.warnings == nil && row.trend == .level)
    }

    @Test func eachBandStartsAtItsCutOff() {
        // Every night between far below usual and far above it, so every whole number around the cut-offs shows up.
        let rows = stride(from: 30.0, through: 60, by: 0.1).map { hrv in judged { $0.hrv = hrv } }
        for row in rows {
            let ready = row.ready!
            #expect(row.band == (ready >= 57 ? "Go" : ready >= 37 ? "Ease off" : "Rest"))
        }
        let seen = Set(rows.compactMap(\.ready))
        #expect(seen.isSuperset(of: [36, 37, 56, 57]))
        #expect(Set(rows.compactMap(\.band)) == ["Go", "Ease off", "Rest"])
    }

    @Test func aGreatNightIsGo() {
        let row = judged {
            ($0.hrv, $0.resting) = (60, 51)
            $0.night = night(0, asleep: 7.9)
        }
        #expect(row.ready! >= 85)
        #expect(row.band == "Go")
    }

    @Test func aShortNightWithLowReadingsIsRest() {
        let row = judged {
            ($0.hrv, $0.resting) = (40, 58)
            $0.night = night(0, bed: 2, wake: 6.5, asleep: 4)
        }
        #expect(row.ready! < 37)
        #expect(row.band == "Rest" && row.loadFrom == 0)
    }

    @Test func heartRateVariabilityCountsMost() {
        let usual = judged().ready!
        #expect(usual - judged { $0.hrv = 42 }.ready! > 3 * (usual - judged { $0.resting = 59 }.ready!))
    }

    @Test func breathingCountsAgainstBothWays() {
        let usual = judged().ready!
        #expect(judged { $0.breathing = 16 }.ready! < usual)
        #expect(judged { $0.breathing = 12 }.ready! < usual)
    }

    @Test func wristTemperatureIsNotInTheNumber() {
        let usual = judged()
        for wrist: Double? in [nil, 33, 36, 38] {
            let row = judged { $0.wrist = wrist }
            #expect(row.ready == usual.ready && row.points == usual.points)
        }
    }

    @Test func anUnusualWristOrBreathingWarnsAndNamesTheReading() {
        #expect(judged { ($0.wrist, $0.breathing) = (34.6, 14.3) }.warnings == nil)
        let warm = judged { $0.wrist = 35.4 }
        #expect(warm.warnings == [.init(id: "wrist", diff: 0.9)] && warm.warnings?.first?.short == "Wrist temp up")
        let both = judged { ($0.wrist, $0.breathing) = (35.4, 16) }
        #expect(both.warnings?.map(\.short) == ["Wrist temp up", "Breathing up"])
        // Far in spreads but not in itself: a very even month would make a tenth of a degree look like much.
        #expect(judged(before: { $1.wrist = 34.5 }) { $0.wrist = 34.9 }.warnings == nil)
        // Far in itself but not in spreads: his wrist often moves that much.
        let uneven = judged(before: { $1.wrist = $0 % 2 == 0 ? 34 : 35 }) { $0.wrist = 35.4 }
        #expect(uneven.warnings == nil)
        // It does not wait for Ready.
        let without = judged { ($0.hrv, $0.hrvReadings, $0.wrist) = (nil, nil, 35.4) }
        #expect(without.ready == nil && without.warnings?.count == 1)
    }

    /// The names of the readings a night warns of.
    private func warned(
        nights: Int = 40, spread: Double? = nil, wrist: Double = 34.5, breathing: Double = 14
    ) -> [String] {
        // With a spread, the nights before are that far either side of 34.5 and 14 in turn, so it is their spread.
        let row = judged(nights: nights, before: { n, day in
            guard let spread else { return }
            let side: Double = abs(n) % 2 == 0 ? 1 : -1
            (day.wrist, day.breathing) = (34.5 + side * spread, 14 + side * spread * 2)
        }) { ($0.wrist, $0.breathing) = (wrist, breathing) }
        return row.warnings?.map(\.id) ?? []
    }

    @Test func aReadingWarnsJustOverItsOwnLimitAndNotJustUnder() {
        // The usual is 34.5 and 14.0, and the nights differ little: 2.5 spreads is under 0.3 degrees and 1 breath.
        #expect(settings.warning == .init(spreads: 2.5, wristDegrees: 0.5, breaths: 1))
        #expect(warned(wrist: 35.0) == [] && warned(wrist: 35.1) == ["wrist"])
        #expect(warned(breathing: 15.0) == [] && warned(breathing: 15.1) == ["breathing"])
    }

    @Test func aReadingWarnsJustOverTwoAndAHalfSpreadsAndNotJustUnder() {
        // The nights before are 0.3 degrees and 0.6 breaths either side of the usual: 2.5 spreads is near 0.76 and 1.5.
        #expect(warned(spread: 0.3, wrist: 35.2) == [] && warned(spread: 0.3, wrist: 35.3) == ["wrist"])
        #expect(warned(spread: 0.3, breathing: 15.4) == [] && warned(spread: 0.3, breathing: 15.6) == ["breathing"])
    }

    @Test func aReadingFarBelowUsualNeverWarns() {
        for (wrist, breathing) in [(34.0, 13.0), (33.5, 12.4), (31.0, 9.0)] {
            #expect(warned(wrist: wrist, breathing: breathing) == [])
            #expect(warned(spread: 0.3, wrist: wrist, breathing: breathing) == [])
        }
        // One far below does not hide the other far above.
        #expect(warned(wrist: 33.0, breathing: 16) == ["breathing"] && warned(wrist: 35.4, breathing: 12) == ["wrist"])
    }

    @Test func tooFewNightsToKnowTheUsualNeverWarn() {
        #expect(settings.usual.leastNights == 7)
        #expect(warned(nights: 6, wrist: 36.5, breathing: 18) == [])
        #expect(warned(nights: 7, wrist: 36.5, breathing: 18) == ["wrist", "breathing"])
    }

    @Test func theTrendIsTheLastSevenNightsAgainstThoseBefore() {
        func trend(_ week: Double) -> BodyScores.Trend? {
            judged(before: { if $0 > -7 { $1.hrv = week } }) { $0.hrv = week }.trend
        }
        #expect(trend(44) == .down && trend(50) == .level && trend(56) == .up)
        // One low night does not turn it.
        #expect(judged { $0.hrv = 40 }.trend == .level)
        // Three weeks low: Ready has got used to it, and the trend still says down.
        let long = judged(before: { if $0 > -21 { $1.hrv = 40 } }) { $0.hrv = 40 }
        #expect(long.ready! > 50 && judged(before: { if $0 > -7 { $1.hrv = 40 } }) { $0.hrv = 40 }.trend == .down)
        #expect(long.trend == .down)
        // Three nights of the week are too few to say.
        #expect(judged(before: { if $0 > -5 { ($1.hrv, $1.hrvReadings) = (nil, nil) } }).trend == nil)
    }

    @Test func theReadingsOfVariabilitySinceWakingAreCounted() {
        let plain = judged()
        #expect(plain.hrvByDay == 0)
        let read = judged { $0.hrvAwake = .init(minute: [30, 700, 800, 900], ms: [60, 40, 41, 42], steps: [0, 0, 0, 0]) }
        // The one just past midnight was before he woke. None of them changes the morning's scores.
        #expect(read.hrvByDay == 3 && read.ready == plain.ready && read.hrv == plain.hrv)
        #expect(judged { $0.heart = nil }.hrvByDay == nil)
    }

    @Test func aMissingReadingLeavesItsWeightToTheOthers() {
        let row = judged { ($0.resting, $0.breathing, $0.wrist) = (nil, nil, nil) }
        #expect((60...75).contains(row.ready!))
    }

    @Test func aNightWithoutHeartRateVariabilityHasNoNumberAndSaysWhy() {
        let without = judged { ($0.hrv, $0.hrvReadings) = (nil, nil) }
        #expect(without.ready == nil && without.learning == nil && without.band == nil && without.why == .noHRV)
        #expect(without.sleep != nil)
        let asleep = judged { $0.night = nil }
        #expect(asleep.ready == nil && asleep.why == .noSleep)
    }

    @Test func tooFewReadingsAreMissingAndNotZero() {
        func ready(_ readings: Int) -> BodyScores.Row { judged { ($0.hrv, $0.hrvReadings) = (50, readings) } }
        let few = ready(19)
        #expect(few.hrv == nil && few.hrvReadings == 19 && few.ready == nil && few.why == .fewHRV && few.sleep != nil)
        #expect(ready(20).ready != nil && ready(20).why == nil)
        // Such a night counts in no usual either.
        let past = judged(before: { if $0 == -2 { ($1.hrv, $1.hrvReadings) = (5, 19) } })
        #expect(abs(past.ready! - judged().ready!) <= 2)
    }

    @Test func underSevenNightsItIsStillLearning() {
        let six = judged(nights: 6)
        #expect(six.ready == nil && six.learning == true && six.usualNights == 6 && six.band == nil && six.why == nil)
        #expect(six.trend == nil)
        let seven = judged(nights: 7)
        #expect(seven.ready != nil && seven.learning == nil && seven.usualNights == nil)
        // Without a reading last night, that is what it says, not that it is learning.
        let without = judged(nights: 3) { ($0.hrv, $0.hrvReadings) = (nil, nil) }
        #expect(without.learning == nil && without.why == .noHRV)
    }

    @Test func recentNightsCountMoreAndOnlySixtyDaysCount() {
        let changed = judged(nights: 90, before: { if $0 < -60 { ($1.hrv, $1.resting) = (90, 40) } })
        #expect(changed.ready == judged(nights: 90).ready)
        // The same ten low nights cost a usual night more when they are the latest ones.
        let late = judged(before: { if $0 >= -10 { $1.hrv = 40 } })
        let early = judged(before: { if $0 < -30 { $1.hrv = 40 } })
        #expect(late.usuals!["hrv"]! < early.usuals!["hrv"]!)
        #expect(late.ready! > early.ready!)
    }

    @Test func theWeightedUsualIsTheStudys() {
        // Worked out by hand: span 3 halves the weight with each step back, so 1/4, 1/2 and 1.
        let usual = BodyScores.weightedSpread([10, 20, 40], nights: 3, least: 2)!
        #expect(abs(usual.mean - 30) < 1e-9)
        #expect(abs(usual.spread - (250.0 * 1.75 / (1.75 * 1.75 - 1.3125)).squareRoot()) < 1e-9)
        #expect(BodyScores.weightedSpread([10], nights: 21, least: 1) == nil)
    }

    @Test func anEvenMonthDoesNotMakeASmallChangeLarge() {
        let row = judged(before: { $1.hrv = 50 }) { $0.hrv = 49 }
        #expect((55...68).contains(row.ready!))
    }
}

@Suite struct LoadScoreTests {
    @Test func aHardHourIsNearSixteenAModerateOneNearTenAndAnEasyWalkNearFourAndAHalf() {
        // 156 is 80% of the way from 60 to 180, 120 is 50% and 102 is 35%.
        // 60 minutes of 0.8 * 0.64 * e^(4 * 0.8) are 753.6 points, and 4.0 * ln(1 + 753.6 / 13) is 16.3.
        #expect(load { $0.heart = beats(from: 12, minutes: 60, bpm: 156) }.load == 16.3)
        // 60 minutes of 0.5 * 0.64 * e^(4 * 0.5) are 141.9 points.
        #expect(load { $0.heart = beats(from: 12, minutes: 60, bpm: 120) }.load == 9.9)
        // 30 minutes of 0.35 * 0.64 * e^(4 * 0.35) are 27.3 points.
        let walk = load { $0.heart = beats(from: 12, minutes: 30, bpm: 102) }
        // The quick start adds a little to a day that is only this walk.
        #expect(slowly(walk) == 4.5 && walk.load == 4.8)
    }

    /// Day 0 with an hour at 102 bpm and this resting value of its own, after 40 days with the ones `before` gives.
    private func walked(own: Double?, _ before: (Int) -> Double?) -> Double? {
        slowly(
            judged(before: { $1.resting = before($0) }) {
                ($0.resting, $0.heart) = (own, beats(from: 12, minutes: 60, bpm: 102))
            })
    }

    @Test func restingIsTheMeanOfTheDaysBeforeAndNeverTheDaysOwnFirst() {
        // 102 is 35% of the way from 60 to 180: 60 minutes are 54.5 points, and 4.0 * ln(1 + 54.5 / 13) is 6.6.
        let usual = walked(own: 60) { _ in 60 }
        #expect(usual == 6.6)
        // The day's own value changes nothing, high, low or missing. At 75, 102 would be under a quarter of the way.
        #expect(walked(own: 75) { _ in 60 } == usual && walked(own: 45) { _ in 60 } == usual)
        #expect(walked(own: nil) { _ in 60 } == usual)
        // The mean: half of the days at 50 and half at 70.
        #expect(walked(own: 75) { $0 % 2 == 0 ? 50 : 70 } == usual)
        // Of the 30 days before, and no others.
        #expect(walked(own: 75) { $0 < -30 ? 90 : 60 } == usual)
        // 5 of them with a value are enough.
        #expect(walked(own: 75) { $0 >= -5 ? 60 : nil } == usual)
    }

    @Test func withFewDaysBeforeTheDaysOwnRestingCountsThenTheFewThenSixty() {
        let usual = walked(own: 60) { _ in 60 }
        // 4 days are too few, so the day's own value counts. From 80, 102 is under a quarter of the way to 180.
        #expect(walked(own: 60) { $0 >= -4 ? 80 : nil } == usual)
        #expect(walked(own: 80) { $0 >= -4 ? 60 : nil } == 0)
        // With none of its own, the mean of the few.
        #expect(walked(own: nil) { $0 >= -4 ? 60 : nil } == usual)
        #expect(walked(own: nil) { $0 >= -2 ? 80 : nil } == 0)
        // With no value at all, 60.
        #expect(walked(own: nil) { _ in nil } == usual)
    }

    @Test func theWatchWorksOutThePhonesLoadFromTheHeartRatesItIsSent() throws {
        var days = (-40..<0).map { n -> BodyDays.Day in
            var day = usualDay(n)
            day.resting = 60
            return day
        }
        // Apple's value for today is far from the usual, and the watch has no day but today.
        var last = usualDay(0)
        (last.resting, last.heart) = (75, beats(from: 12, minutes: 60, bpm: 102))
        days.append(last)
        let log = TrainingLog(age: 40)
        let rows = BodyScores.rows(days, log, from: date(-30), through: today, settings: settings, calendar: calendar)
        let sent = try #require(LiveReady.usuals(rows, days, log, settings: settings, calendar: calendar))
        #expect(sent.resting == 60 && sent.top == 180)
        #expect(rows.last?.load == 6.6)
        let points = try #require(BodyScores.points(ofLast: [last], [today], log, resting: 60, top: 180, settings))
        #expect(points == rows.last?.effortPoints && sent.points == points && BodyScores.squeeze(points, settings.load) == 6.6)
    }

    @Test func aMinuteUnderAQuarterOfTheWayEarnsNothing() {
        // The floor stays: 89 is just under a quarter of the way from 60 to 180, and 90 is on it.
        #expect(load { $0.heart = beats(from: 12, minutes: 60, bpm: 89) }.effortPoints == 0)
        #expect(load { $0.heart = beats(from: 12, minutes: 60, bpm: 90) }.effortPoints! > 0)
    }

    @Test func liftingAloneCountsItsMinutesFromEitherSource() {
        // 60 minutes at 2.4 are 144 points, and 4.0 * ln(1 + 144 / 13) is 10.0.
        let hour = TrainingLog.Session(start: ms(0, 17), end: ms(0, 18))
        let strength = workout(0, from: 17, minutes: 60, "Functional strength training")
        let fromLog = load(TrainingLog(sessions: [hour], age: 40)) { _ in }
        #expect(fromLog.load == 10.0)
        #expect(fromLog.workouts == [
            .init(name: "Sets in mTOR", load: 10.0, start: ms(0, 17), end: ms(0, 18), fuel: true)
        ])
        #expect(load { $0.workouts = [strength] }.load == 10.0)
        // On top of its heart rate: 60 minutes at 108 are 76.1 points more.
        let both = load { ($0.heart, $0.workouts) = (beats(from: 17, minutes: 60, bpm: 108), [strength]) }
        #expect(both.load == 11.5 && both.workouts[0].load == 11.5)
    }

    @Test func aSessionRecordedTwiceCountsItsMinutesOnce() {
        let hour = TrainingLog.Session(start: ms(0, 17), end: ms(0, 18))
        let strength = workout(0, from: 17, minutes: 60, "Strength training")
        let own = workout(0, from: 17, minutes: 60, "Strength training", fuel: true)
        let twice = load(TrainingLog(sessions: [hour], age: 40)) { $0.workouts = [strength] }
        #expect(twice.load == 10.0 && twice.workouts.count == 1)
        #expect(load(TrainingLog(sessions: [hour, hour], age: 40)) { $0.workouts = [strength, own] }.load == 10.0)
        // The watch started 6 minutes before the first tick and ran on: the hour and those minutes, not two hours.
        let around = workout(0, from: 16.9, minutes: 72, "Strength training")
        #expect(
            load(TrainingLog(sessions: [hour], age: 40)) { $0.workouts = [around] }.load
                == load { $0.workouts = [around] }.load)
        // One set ticked hours late stretches mTOR's session. The other record stands.
        let stretched = TrainingLog.Session(start: ms(0, 17), end: ms(0, 20.5))
        #expect(load(TrainingLog(sessions: [stretched], age: 40)) { $0.workouts = [strength] }.load == 10.0)
        #expect(
            load { $0.workouts = [strength, workout(0, from: 17, minutes: 210, "Strength training", fuel: true)] }.load == 10.0)
        // An older tracker could leave a session open for days. Its minutes are nobody's.
        let open = TrainingLog.Session(start: ms(0, 17), end: ms(3, 17))
        #expect(load(TrainingLog(sessions: [open], age: 40)) { $0.workouts = [strength] }.load == 10.0)
        #expect(load(TrainingLog(sessions: [open], age: 40)) { _ in }.load == nil)
        #expect(load(TrainingLog(sessions: [.init(start: ms(-2, 17), end: ms(1, 17))], age: 40)) { _ in }.load == nil)
        // A record that stopped after 5 minutes does not take the hour's place.
        let cut = workout(0, from: 17, minutes: 5, "Strength training")
        #expect(load(TrainingLog(sessions: [hour], age: 40)) { $0.workouts = [cut] }.load == 10.0)
        // Two sessions apart are two.
        let later = TrainingLog.Session(start: ms(0, 20), end: ms(0, 21))
        let two = load(TrainingLog(sessions: [hour, later], age: 40)) { $0.workouts = [strength] }
        #expect(two.load! > twice.load! + 2 && two.workouts.map(\.load) == [10.0, 10.0])
    }

    /// A set every 5 minutes for an hour from 5 PM, and those ticked at these hours too.
    private func ticked(_ late: [Double] = []) -> TrainingLog {
        let hours = (0...12).map { 17 + Double($0) / 12 } + late
        return TrainingLog(
            sets: hours.map { .init(day: key(0), at: ms(0, $0)) },
            sessions: [.init(start: ms(0, 17), end: ms(0, hours.max()!))], age: 40)
    }

    @Test func aRecordOfPartOfASessionIsJoinedWithItsTicks() {
        // Another app caught 20 minutes of the hour.
        let third = workout(0, from: 17.25, minutes: 20, "Strength training")
        let row = load(ticked()) { $0.workouts = [third] }
        #expect(row.load == 10.0)
        #expect(row.workouts.map(\.load) == [6.2, 10.0] && row.workouts.map(\.sets) == [nil, 13])
        // One that began 6 minutes before the first tick adds those.
        let early = load(ticked()) { $0.workouts = [workout(0, from: 16.9, minutes: 60, "Strength training")] }
        #expect(early.load == load { $0.workouts = [workout(0, from: 16.9, minutes: 66, "Strength training")] }.load)
        #expect(early.workouts.map(\.sets) == [13])
    }

    @Test func aSetTickedLateDoesNotStretchTheSession() {
        for late in [19.5, 20.9] {
            #expect(load(ticked([late])) { _ in }.load == 10.0)
            // The phone writes the stretched time to Health.
            let own = workout(0, from: 17, minutes: (late - 17) * 60, "Strength training", fuel: true)
            let row = load(ticked([late])) { $0.workouts = [own] }
            #expect(row.load == 10.0 && row.workouts.map(\.load) == [10.0] && row.workouts[0].sets == 14)
        }
    }

    /// A session from 5 PM with these sets ticked. The watch measured it unless `watch` is false.
    private func watched(to end: Double, ticks: [Double], watch: Bool = true) -> TrainingLog {
        TrainingLog(
            sets: ticks.map { .init(day: key(0), at: ms(0, $0)) },
            sessions: [.init(start: ms(0, 17), end: ms(0, end), watch: watch)], age: 40)
    }

    @Test func aWatchHourWithItsSetsTickedNearTheEndCountsInFull() {
        // Ten sets ticked together at about 5:55.
        let ticks = (0..<10).map { 17.91 + Double($0) / 1000 }
        let row = load(watched(to: 18, ticks: ticks)) { _ in }
        #expect(row.load == 10.0 && row.workouts.map(\.load) == [10.0])
        // With the watch's record in Health too, and then with one more set ticked on the phone an hour after.
        let own = workout(0, from: 17, minutes: 60, "Strength training", fuel: true)
        for log in [watched(to: 18, ticks: ticks), watched(to: 19, ticks: ticks + [19])] {
            let row = load(log) { $0.workouts = [own] }
            #expect(row.load == 10.0 && row.workouts.map(\.load) == [10.0])
        }
        // The same times not from the watch keep the pause rule.
        // The 6 minutes from the first tick to the end: 14.4 points are 3.0.
        #expect(slowly(load(watched(to: 18, ticks: ticks, watch: false)) { _ in })! <= 3)
    }

    @Test func aWatchSessionStillLeavesOutOtherLongPauses() {
        // Saved an hour and a half after the last set.
        let steady = (0...12).map { 17 + Double($0) / 12 }
        #expect(load(watched(to: 19.5, ticks: steady)) { _ in }.load == 10.0)
        // Every set ticked on the phone hours later: the end is that tick, not the watch's.
        #expect(load(watched(to: 19.501, ticks: [19.5, 19.501])) { _ in }.load == nil)
        // Longer than any session: it was never ended.
        #expect(slowly(load(watched(to: 21, ticks: [20.9])) { _ in })! <= 3)
    }

    @Test func aLongWaitAfterTheFirstSetCountsWhenTheRestAreTickedTogether() {
        // One set at 5 PM, and nine ticked together at 6.
        let ticks = [17] + (0..<9).map { 18 - Double($0) / 1000 }
        let phone = watched(to: 18, ticks: ticks, watch: false)
        #expect(load(phone) { _ in }.load == 10.0)
        let own = workout(0, from: 17, minutes: 60, "Strength training", fuel: true)
        #expect(load(phone) { $0.workouts = [own] }.load == 10.0)
        // One set alone after the wait is a late one.
        #expect(load(watched(to: 18, ticks: [17, 18], watch: false)) { _ in }.load == nil)
        // Over 3 hours is no session.
        #expect((load(watched(to: 20.51, ticks: [17, 20.5, 20.51], watch: false)) { _ in }.load ?? 0) < 3)
    }

    @Test func aRecordLeftRunningByAnotherAppCountsNoMinutes() {
        let running = workout(0, from: 15, minutes: 360, "Strength training")
        #expect(load(ticked()) { $0.workouts = [running] }.load == 10.0)
        let hour = TrainingLog(sessions: [.init(start: ms(0, 17), end: ms(0, 18))], age: 40)
        #expect(load(hour) { $0.workouts = [running] }.load == 10.0)
        let alone = load { $0.workouts = [running] }
        #expect(alone.load == nil && alone.workouts.map(\.load) == [nil])
    }

    @Test func aLiftOfUnknownLengthHasNoLoadAndNotZero() {
        let long = workout(0, from: 9, minutes: 300, "Strength training", fuel: true)
        // The day is known from its heart rate, and the lift is not.
        let row = load { ($0.heart, $0.workouts) = (beats(from: 20, minutes: 60, bpm: 156), [long]) }
        #expect(row.load == 16.3 && row.workouts.map(\.load) == [nil])
        // With heart rate or an effort score in it, that is its Load.
        let beaten = load { ($0.heart, $0.workouts) = (beats(from: 9, minutes: 300, bpm: 102), [long]) }
        #expect(beaten.workouts[0].load! > 0 && beaten.workouts[0].load == beaten.load)
        let rated = workout(0, from: 9, minutes: 300, "Strength training", effort: 5, fuel: true)
        #expect(load { $0.workouts = [rated] }.workouts[0].load! > 0)
    }

    @Test func aRunDuringALiftGetsNoLiftingPointsOfItsOwn() {
        let row = load {
            $0.workouts = [
                workout(0, from: 17, minutes: 60, "Strength training"), workout(0, from: 17, minutes: 60, "Running"),
            ]
        }
        // The run has no heart rate and no effort score, so its own Load is not known.
        #expect(row.load == 10.0 && row.workouts.map(\.load) == [10.0, nil])
    }

    @Test func aLiftAcrossMidnightIsSplitBetweenItsDays() {
        let late = TrainingLog(sessions: [.init(start: ms(-1, 23.5), end: ms(0, 0.5))], age: 40)
        // 72 points on each side.
        #expect(load(late) { _ in }.load == 7.5)
        #expect(load(late) { _ in }.workouts.isEmpty)
    }

    @Test func effortCountsForAWorkoutWithNoHeartRate() {
        let hard = load { $0.workouts = [workout(0, from: 12, minutes: 60, effort: 8)] }
        let walk = load { $0.workouts = [workout(0, from: 12, minutes: 30, "Walking", effort: 2)] }
        #expect(hard.load! > 7 && slowly(walk)! < 4 && slowly(walk)! > 0)
        // The walk by itself has no quick start. The day does.
        #expect(walk.load! > slowly(walk)!)
        #expect(walk.workouts == [
            .init(name: "Walking", load: slowly(walk), sets: nil, effort: 2, start: ms(0, 12), end: ms(0, 12.5))
        ])
    }

    @Test func theSameWorkoutHasTheSameLoadWithAndWithoutAnEffortScore() {
        func lift(_ effort: Double?, estimated: Bool? = nil) -> BodyScores.Row {
            load {
                $0.heart = beats(from: 12, minutes: 60, bpm: 108)
                $0.workouts = [workout(0, from: 12, minutes: 60, effort: effort, estimated: estimated)]
            }
        }
        #expect(lift(7) == lift(nil) && lift(10) == lift(nil) && lift(9, estimated: true) == lift(nil))
        #expect(lift(7).workouts[0].effort == nil && lift(7).load! > 1)
    }

    @Test func anEffortScoreIsPutOnTheScaleOfHisOwnWorkoutsOfThatName() {
        // Three climbs and three runs of the last weeks have both, and heart rate runs far lower in the climbs.
        func like(_ name: String, _ bpm: Double) -> (heart: Double, effort: Double) {
            let before = { (n: Int, day: inout BodyDays.Day) in
                day.resting = 60
                for (name, bpm, days) in [("Climbing", 108.0, [-3, -6, -9]), ("Running", 150.0, [-4, -7, -10])]
                where days.contains(n) {
                    day.workouts = [workout(n, from: 12, minutes: 60, name, effort: 7)]
                    day.heart = beats(from: 12, minutes: 60, bpm: bpm)
                }
            }
            let byHeart = judged(before: before) {
                ($0.resting, $0.heart) = (60, beats(from: 12, minutes: 60, bpm: bpm))
                $0.workouts = [workout(0, from: 12, minutes: 60, name)]
            }
            let byEffort = judged(before: before) {
                ($0.resting, $0.heart) = (60, nil)
                $0.workouts = [workout(0, from: 12, minutes: 60, name, effort: 7)]
            }
            #expect(byEffort.workouts[0].effort == 7)
            return (byHeart.load!, byEffort.load!)
        }
        let (climb, run) = (like("Climbing", 108), like("Running", 150))
        #expect(abs(climb.heart - climb.effort) <= 0.1 && abs(run.heart - run.effort) <= 0.1)
        #expect(run.effort > climb.effort + 2)
        // With none to compare with it lands between the two.
        let plain = like("Rowing", 130)
        #expect(plain.effort > climb.effort && plain.effort < run.effort)
    }

    @Test func oneReadingInAnHourLeavesTheWorkoutToItsEffortScore() {
        func swim(_ readings: Int, effort: Double? = 7) -> BodyScores.Row {
            load {
                $0.heart = beats(from: 12, minutes: readings, bpm: 100)
                $0.workouts = [workout(0, from: 12, minutes: 60, "Swimming", effort: effort)]
            }
        }
        let none = swim(0)
        #expect(none.load! > 3 && swim(1).load == none.load && swim(29).load == none.load)
        #expect(swim(1).workouts[0].effort == 7)
        // From half of its minutes on, heart rate sets it.
        #expect(swim(30) == swim(30, effort: nil))
        #expect(swim(30).workouts[0].effort == nil && swim(30).load! < none.load!)
    }

    /// The Load by effort alone of an hour on day 0, after these workouts of the same name.
    private func afterwards(_ past: [Int: (minutes: Int, workouts: [BodyDays.Workout])]) -> Double {
        judged(before: { n, day in
            day.resting = 60
            guard let made = past[n] else { return }
            day.heart = beats(from: 12, minutes: made.minutes, bpm: 108)
            day.workouts = made.workouts
        }) {
            ($0.resting, $0.heart) = (60, nil)
            $0.workouts = [workout(0, from: 12, minutes: 60, "Rowing", effort: 7)]
        }.load!
    }

    @Test func aWorkoutWithOneReadingIsNotComparedAndTwoRecordsOfOneCountOnce() {
        func row(_ day: Int, _ effort: Double = 7, estimated: Bool? = nil) -> BodyDays.Workout {
            workout(day, from: 12, minutes: 60, "Rowing", effort: effort, estimated: estimated)
        }
        let plain = afterwards([:])
        let three = afterwards([-3: (60, [row(-3)]), -5: (60, [row(-5)]), -7: (60, [row(-7)])])
        #expect(three < plain - 1)
        // One reading in each: nothing to learn from.
        #expect(afterwards([-3: (1, [row(-3)]), -5: (1, [row(-5)]), -7: (1, [row(-7)])]) == plain)
        // Two workouts, one of them recorded twice, are not three.
        #expect(afterwards([-3: (60, [row(-3), row(-3)]), -5: (60, [row(-5)])]) == plain)
        // Of two records, the one with his own score is compared, also when it comes second.
        let both = { (day: Int) in (60, [row(day, 2, estimated: true), row(day)]) }
        #expect(afterwards([-3: both(-3), -5: both(-5), -7: both(-7)]) == three)
    }

    @Test func anEffortScoreDoesNotReplaceTheHeartRateOfAnotherWorkout() {
        let run = workout(0, from: 12, minutes: 60)
        let long = workout(0, from: 12, minutes: 180, "Workout", effort: 10)
        let row = load { ($0.heart, $0.workouts) = (beats(from: 12, minutes: 60, bpm: 130), [run, long]) }
        let alone = load { ($0.heart, $0.workouts) = (beats(from: 12, minutes: 60, bpm: 130), [run]) }
        #expect(row.workouts[0] == alone.workouts[0] && row.load! > alone.load!)
    }

    @Test func aDayWithHeartRateElsewhereStillTakesTheEffortOfAWorkoutWithNone() {
        let row = load {
            $0.heart = beats(from: 18, minutes: 30, bpm: 62)
            $0.workouts = [workout(0, from: 12, minutes: 60, "Swimming", effort: 6)]
        }
        #expect(row.workouts[0].effort == 6 && row.load == row.workouts[0].load && row.load! > 1)
    }

    @Test func aWorkoutWithoutEffortGoesByItsHeartRate() {
        let row = load {
            $0.heart = beats(from: 12, minutes: 60, bpm: 156)
            $0.workouts = [workout(0, from: 12, minutes: 60)]
        }
        #expect(row.workouts[0].load == row.load && row.workouts[0].effort == nil)
    }

    @Test func aRestDayIsZeroAndADayWithNoReadingsIsNotKnown() {
        // 83 is just under a fifth of the way from 60 to 180, where the quick start begins.
        #expect(load { $0.heart = beats(from: 0, minutes: 1440, bpm: 83) }.load == 0)
        #expect(load { _ in }.load == nil)
        #expect(load { $0.workouts = [workout(0, from: 12, minutes: 60)] }.load == nil)
    }

    @Test func eachFurtherPointIsHarderToEarnAndTwentyOneIsTheEnd() {
        func hours(_ n: Int) -> Double { load { $0.heart = beats(from: 6, minutes: 60 * n, bpm: 156) }.load! }
        #expect(hours(1) - 0 > hours(2) - hours(1) && hours(2) - hours(1) > hours(3) - hours(2))
        // 21 takes about 2,460 points, and an hour this hard has 753.6.
        #expect(hours(3) < 21 && hours(4) == 21 && hours(16) == 21)
    }

    @Test func twoRecordsOfOneWorkoutCountOnceAndSergiosEffortWins() {
        let one = load { $0.workouts = [workout(0, from: 12, minutes: 60, effort: 5)] }
        let two = load {
            $0.workouts = [
                workout(0, from: 12, minutes: 60, effort: 9, estimated: true), workout(0, from: 12, minutes: 60, effort: 5),
            ]
        }
        #expect(two.load == one.load)
    }

    @Test func shortGapsBetweenReadingsAreFilledAndLongOnesAreNot() {
        func every(_ minutes: Int) -> Double {
            load { $0.heart = .init(minute: [720, 720 + minutes], bpm: [156, 156]) }.load!
        }
        #expect(every(10) > every(1))
        #expect(every(11) == every(1))
    }

    @Test func setsGoToTheirWorkoutAndTheirNumberDoesNotChangeLoad() {
        let sets = (0..<18).map { TrainingLog.HardSet(day: key(0), at: ms(0, 17 + Double($0) * 0.05)) }
        let lifted = [
            workout(0, from: 12, minutes: 30, "Walking"),
            workout(0, from: 17, minutes: 60, "Strength training", fuel: true),
        ]
        let heart = beats(from: 17, minutes: 60, bpm: 100)
        let with = load(TrainingLog(sets: sets, age: 40)) { ($0.heart, $0.workouts) = (heart, lifted) }
        let without = load { ($0.heart, $0.workouts) = (heart, lifted) }
        #expect(with.load == without.load)
        #expect(with.workouts.map(\.sets) == [nil, 18])
        #expect(with.workouts[1].load == with.load)
    }

    @Test func setsWithNoTimeShowWithoutALoad() {
        let sets = Array(repeating: TrainingLog.HardSet(day: key(0)), count: 10)
        let row = load(TrainingLog(sets: sets, age: 40)) { _ in }
        #expect(row.workouts == [.init(name: "Sets in mTOR", sets: 10, fuel: true)])
        // How long they took is not known, so neither is the day.
        #expect(row.load == nil)
    }

    @Test func setsOfASessionThatHealthLacksAreCountedInIt() {
        let sets = (0..<10).map { TrainingLog.HardSet(day: key(0), at: ms(0, 17 + Double($0) * 0.1)) }
        let hour = TrainingLog.Session(start: ms(0, 17), end: ms(0, 18))
        let row = load(TrainingLog(sets: sets, sessions: [hour], age: 40)) {
            $0.workouts = [workout(0, from: 9, minutes: 60, "Strength training", fuel: true)]
        }
        #expect(row.workouts.map(\.sets) == [nil, 10] && row.workouts.map(\.load) == [10.0, 10.0])
    }

    @Test func aWorkoutAcrossMidnightIsSplitBetweenItsDays() {
        let late = { (n: Int, day: inout BodyDays.Day) in
            if n == -1 { day.workouts = [workout(-1, from: 23.5, minutes: 60, effort: 8)] }
        }
        let after = judged(before: late) { $0.heart = nil }
        #expect(after.load == nil)
        let heart = judged(before: late) { $0.heart = beats(from: 3, minutes: 30, bpm: 60) }
        let half = load { $0.workouts = [workout(0, from: 12, minutes: 30, effort: 8)] }
        #expect(heart.load == half.load)
    }
}

// MARK: The four rules of Dec 23, on made-up data

/// Made-up nights with the ups and downs of a body: a common cause behind the readings, noise in each of them, a few
/// days ill, and training about every other day. The same seed gives the same days.
private struct MadeUp {
    var state: UInt64
    init(_ seed: UInt64) { state = seed }

    mutating func next() -> Double {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return Double((z ^ (z >> 31)) >> 11) / 9_007_199_254_740_992
    }
    /// Bell-shaped around 0 with a spread of 1.
    mutating func bell() -> Double { (-2 * log(1 - next())).squareRoot() * cos(2 * .pi * next()) }

    /// `count` days that end on day 0.
    mutating func days(_ count: Int) -> [BodyDays.Day] {
        var ill = 0
        return (0..<count).map { n in
            let day = n - count + 1
            if ill == 0, next() < 0.01 { ill = 4 }
            let form = bell() - (ill > 0 ? 1.5 : 0)
            ill = max(0, ill - 1)
            var record = BodyDays.Day(k: key(day))
            let asleep = 7.3 + 0.25 * form + 0.6 * bell()
            let (bed, wake) = (-1 + 0.4 * bell(), 7 + 0.3 * bell())
            record.night = night(day, bed: bed, wake: wake, asleep: min(asleep, wake - bed - 0.2))
            record.night!.sleeping = [.init(start: ms(day, bed), end: ms(day, wake))]
            let level = 50 * exp(0.05 * form + 0.09 * bell())
            let readings = (0..<6).map { _ in level * exp(0.25 * bell()) }
            (record.hrv, record.hrvReadings) = (readings.reduce(0, +) / 6, 60)
            record.breathing = 14 + 0.4 * bell()
            record.wrist = 34.5 + 0.2 * bell()
            let low = 50 - 0.8 * form + 1.2 * bell()
            var beats: [(Int, Double)] = stride(from: 5, to: 400, by: 5).map { ($0, low + 4 + 3 * bell()) }
            if next() < 0.5 {
                let bpm = 125 + 12 * bell()
                beats += (0..<50).map { (1080 + $0, bpm + 4 * bell()) }
            }
            record.heart = .init(minute: beats.map(\.0), bpm: beats.map(\.1))
            record.resting = low + 6
            return record
        }
    }
}

/// The quick start of a day's Load (`docs/body.md`, "Load"). Resting is 60 and the top 180: 84 is a fifth of the way.
@Suite struct QuickStartTests {
    private func walk(_ minutes: Int, _ bpm: Double, at hour: Double = 12) -> BodyScores.Row {
        load { $0.heart = beats(from: hour, minutes: minutes, bpm: bpm) }
    }

    @Test func aQuietDayStaysNearZero() {
        let quiet = load { $0.heart = beats(from: 7, minutes: 900, bpm: 80) }
        #expect(quiet.load == 0 && quiet.effortPoints == 0)
        // A few minutes just over a fifth of the way are almost nothing.
        #expect(walk(3, 86).load! < 0.5)
    }

    @Test func aFewBriskMinutesReachThreeToFour() {
        for row in [walk(5, 102), walk(5, 114), walk(10, 102)] {
            #expect(row.load! >= 3 && row.load! <= 4.2 && slowly(row)! < row.load!)
        }
    }

    @Test func aHardDayChangesLittle() {
        for row in [walk(60, 156), walk(45, 144), load { $0.heart = beats(from: 12, minutes: 150, bpm: 132) }] {
            #expect(row.load! >= slowly(row)! && row.load! - slowly(row)! <= 0.1)
        }
    }

    @Test func twentyOneIsStillTheEnd() {
        #expect(walk(900, 176, at: 6).load == 21)
    }

    @Test func aMinuteCountsEvenlyFromAFifthToThreeTenths() {
        // Half of the way up: half of its points. 90 is a quarter of the way.
        let points = BodyScores.points(0.25, settings.load) * 10
        let expected = BodyScores.dayLoad(points, soft: points / 2, settings.load)
        #expect(walk(10, 90).load == expected && walk(10, 90).effortPoints == points)
    }

    @Test func minutesOfANightOrANapCountOnlyWithoutTheQuickStart() {
        let awake = walk(10, 96, at: 12)
        // The night ends at 7 AM.
        let asleep = walk(10, 96, at: 2)
        #expect(asleep.load == slowly(asleep) && awake.load! > asleep.load!)
        let napped = load {
            $0.heart = beats(from: 13, minutes: 10, bpm: 96)
            $0.naps = [.init(start: ms(0, 12.9), end: ms(0, 13.5), asleep: 1800)]
        }
        #expect(napped.load == asleep.load)
    }

    @Test func thePackSendsTheDaysLoadAndThePhonesOwn() throws {
        let row = walk(5, 114)
        let body = try #require(PackBody.make([row], settings: settings))
        #expect(body.load?.value == row.load)
    }

    @Test func theLiveNumbersUsualHasNoQuickStart() throws {
        let days = (-40...0).map { n -> BodyDays.Day in
            var day = usualDay(n)
            (day.resting, day.heart) = (60, beats(from: 12, minutes: 5, bpm: 114))
            return day
        }
        let rows = BodyScores.rows(
            days, TrainingLog(age: 40), from: date(-30), through: today, settings: settings, calendar: calendar)
        let sent = try #require(
            LiveReady.usuals(rows, days, TrainingLog(age: 40), settings: settings, calendar: calendar))
        let row = try #require(rows.first)
        // The usual of the Load he sees is the higher one.
        #expect(sent.load == slowly(row) && sent.load! + 1 < row.load!)
    }

    @Test func aWorkoutsOwnLoadHasNoQuickStart() {
        let row = load {
            $0.heart = beats(from: 12, minutes: 10, bpm: 102)
            $0.workouts = [workout(0, from: 12, minutes: 10, "Walking")]
        }
        #expect(row.workouts[0].load == slowly(row) && row.load! > row.workouts[0].load!)
    }
}

@Suite struct BandTests {
    @Test func overAMadeUpYearAboutSevenDaysInTenSayGoAndUnderOneInTenRest() {
        var counts: [String: Int] = [:]
        for seed in 1...3 as ClosedRange<UInt64> {
            var made = MadeUp(seed)
            let rows = BodyScores.rows(
                made.days(456), TrainingLog(age: 40), from: date(-364), through: today, settings: settings,
                calendar: calendar)
            #expect(rows.count == 365 && rows.allSatisfy { $0.band != nil && $0.loadTo != nil })
            for row in rows { counts[row.band!, default: 0] += 1 }
        }
        let share = counts.mapValues { Double($0) / (3 * 365) }
        #expect((0.6...0.75).contains(share["Go"]!), "\(share)")
        #expect((0.2...0.35).contains(share["Ease off"]!), "\(share)")
        #expect((0.05...0.13).contains(share["Rest"]!), "\(share)")
    }

    /// Day 0 after a month in which every other day had an hour at this heart rate.
    private func aim(_ bpm: Double?, nights: Int = 40, _ hrv: Double = 50) -> BodyScores.Row {
        judged(nights: nights, before: {
            $1.resting = 60
            if let bpm, $0 % 2 == 0 { $1.heart = beats(from: 12, minutes: 60, bpm: bpm) }
        }) { ($0.hrv, $0.resting) = (hrv, 60) }
    }

    @Test func theLoadToAimForFollowsHisOwnDays() {
        let (easy, hard) = (aim(120), aim(156))
        #expect(easy.band == "Go" && hard.band == "Go")
        #expect(easy.loadTo! < hard.loadTo! && easy.loadFrom! <= hard.loadFrom!)
        // Go never asks for more than about his hard days, which are 16.3 here, and starts between those and the easy ones.
        #expect((7.5...8.5).contains(hard.loadFrom!) && (16...17).contains(hard.loadTo!))
    }

    @Test func theRangesMeetAndRestLeavesRoomForAWalk() {
        for bpm: Double? in [nil, 100, 130, 156, 178] {
            let (go, ease, rest) = (aim(bpm), aim(bpm, 45), aim(bpm, 25))
            #expect([go.band, ease.band, rest.band] == ["Go", "Ease off", "Rest"])
            #expect(rest.loadFrom == 0 && rest.loadTo! >= 6)
            #expect(rest.loadTo == ease.loadFrom)
            #expect(ease.loadTo == go.loadFrom)
            let ends: [Double] = [ease.loadFrom!, ease.loadTo!, go.loadTo!]
            #expect(ends[0] < ends[1] && ends[1] < ends[2] && ends[2] <= 21)
            #expect(ends[1] - ends[0] >= 2 && ends[2] - ends[1] >= 2)
        }
    }

    /// The bands of day 0 after 40 made-up days with these minutes of lifting, over and over.
    private func aims(_ lifting: [Double]) -> [BodyScores.Row] {
        [50, 45, 25].map { hrv in
            judged(before: { n, day in
                (day.resting, day.heart) = (60, beats(from: 12, minutes: 30, bpm: 60))
                let minutes = lifting[(n + 40) % lifting.count]
                if minutes > 0 { day.workouts = [workout(n, from: 9, minutes: minutes, "Strength training")] }
            }) { ($0.hrv, $0.resting) = (hrv, 60) }
        }
    }

    @Test func eachBandsAimFitsAnEasyMonthAndALiftingMonth() {
        func ranges(_ rows: [BodyScores.Row]) -> [[Double]] { rows.map { [$0.loadFrom!, $0.loadTo!] } }
        // Nothing but rest: the narrowest ranges, and a walk of 4.5 still fits in Rest.
        #expect(ranges(aims([0])) == [[8, 10], [6, 8], [0, 6]])
        // The same hour each day is 10.0 each day: the spread counts as 2.
        #expect(ranges(aims([60])) == [[10, 12], [8, 10], [0, 8]])
        #expect(aims([60]).map(\.band) == ["Go", "Ease off", "Rest"])
    }

    @Test func aMonthAtTheTopNeverAimsPastIt() {
        let row = judged(before: { ($1.resting, $1.heart) = (60, beats(from: 0, minutes: 1440, bpm: 170)) }) {
            ($0.hrv, $0.resting) = (50, 60)
        }
        #expect(row.band == "Go" && row.loadTo == 21)
    }

    @Test func withoutEnoughDaysOfLoadThereIsABandAndNoRange() {
        let row = judged(before: { if $0 < -3 { $1.heart = nil } })
        #expect(row.band == "Go" && row.loadFrom == nil && row.loadTo == nil)
    }
}

@Suite struct VariabilityTests {
    @Test func theNightsIsTheMeanOfItsReadingsWithTheirCount() {
        var read = BodyDays.Readings()
        read.sleep = [.init(start: date(0, -1), end: date(0, 7), stage: .core, source: "com.apple.health.made-up")]
        read.hrv = [40.0, 42, 44, 70].enumerated().map { n, value in
            let at = date(0, Double(n))
            return .init(start: at, end: at.addingTimeInterval(60), value: value, source: "com.apple.health.made-up")
        }
        let made = BodyDays.days(read, in: today..<date(1), calendar: calendar)[0]
        #expect(made.hrv == 49 && made.hrvReadings == 4)
    }
}

@Suite struct SleepingHeartTests {
    /// Heart rate every 5 minutes from midnight to 7, lowest between 3 and 4, and bed at 11 PM the day before.
    private func sleepy(_ day: Int, _ record: inout BodyDays.Day, low: Double) {
        record.night!.sleeping = [.init(start: ms(day, -1), end: ms(day, 7))]
        let minutes = Array(stride(from: 0, to: 420, by: 5))
        record.heart = .init(minute: minutes, bpm: minutes.map { (180..<240).contains($0) ? low : low + 6 })
    }
    private func slept(_ change: (inout BodyDays.Day) -> Void = { _ in }) -> BodyScores.Row {
        judged(before: { sleepy($0, &$1, low: 50 + Double(abs($0) % 3) - 1) }) {
            sleepy(0, &$0, low: 50)
            change(&$0)
        }
    }

    @Test func itIsTheLowestSteadyOneAsleep() {
        #expect(slept().resting == 50 && slept().restingDaily == nil)
        // One odd minute is not steady, and a low one while awake is not sleep.
        #expect(slept { $0.heart!.bpm[40] = 31 }.resting == 50)
        #expect(slept {
            $0.heart!.minute += Array(600..<660)
            $0.heart!.bpm += Array(repeating: 40, count: 60)
        }.resting == 50)
    }

    @Test func theHoursBeforeMidnightCount() {
        let row = judged(before: {
            guard $0 == -1 else { return }
            $1.heart = beats(from: 23, minutes: 50, bpm: 47)
        }) { sleepy(0, &$0, low: 50) }
        #expect(row.resting == 47)
    }

    @Test func readyIsFixedOnceHeWakes() {
        let morning = slept { $0.resting = nil }
        let evening = slept {
            // Apple has a value by now and corrects it, he trained, and sat still for an hour.
            $0.resting = 66
            $0.heart!.minute += Array(600..<660) + Array(1080..<1140)
            $0.heart!.bpm += Array(repeating: 45, count: 60) + Array(repeating: 160, count: 60)
            $0.workouts = [workout(0, from: 18, minutes: 60, effort: 9)]
            ($0.steps, $0.burn) = (14_000, 3000)
        }
        #expect(morning.ready != nil && morning.ready == evening.ready && morning.points == evening.points)
        #expect(morning.band == evening.band && morning.loadFrom == evening.loadFrom && morning.loadTo == evening.loadTo)
        #expect(evening.load! > 10 && morning.load == 0)
    }

    @Test func aCorrectionOfYesterdayMovesReadyByAPointAtMost() {
        // Yesterday had a hard hour, and Apple changes its resting heart rate after he wakes.
        func ready(_ yesterday: Double) -> Double {
            judged(before: {
                sleepy($0, &$1, low: 50 + Double(abs($0) % 3) - 1)
                guard $0 == -1 else { return }
                $1.resting = yesterday
                $1.heart!.minute += Array(1080..<1140)
                $1.heart!.bpm += Array(repeating: 156, count: 60)
            }) { sleepy(0, &$0, low: 50) }.ready!
        }
        #expect(abs(ready(55) - ready(60)) <= 1 && abs(ready(55) - ready(50)) <= 1)
    }

    @Test func withoutItApplesValueStandsInMarkedAndSetAgainstItsOwnUsual() {
        let row = slept {
            $0.heart = nil
            $0.resting = 55
        }
        #expect(row.resting == 55 && row.restingDaily == true)
        // Apple's usual here is 55 and the one from sleep 50. Against that it would cost many points.
        #expect(abs(row.points!["resting"]!) < 1)
        // Two readings in half an hour are not enough to call it steady.
        #expect(slept { $0.heart = .init(minute: [100, 110], bpm: [48, 48]) }.restingDaily == true)
        #expect(slept { ($0.heart, $0.resting) = (nil, nil) }.resting == nil)
    }
}

@Suite struct TrainingLogTests {
    @Test func tickedSetsOfEveryBlockCountAndNothingElse() throws {
        let log = try TrainingLog(
            Data(
                """
                {"profile":{"age":40},"training":{"blocks":{
                 "a":{"sets":[{"done":true,"date":"2030-06-19","at":5},{"done":false,"date":"2030-06-19"},
                              {"done":true,"date":null}],"warmTicks":{"0|0|0":[true]}},
                 "b":{"sets":[],"unfit":[{"done":true,"date":"2030-06-18"}]}}}}
                """.utf8))
        #expect(log.age == 40)
        #expect(log.sets.sorted { $0.day < $1.day } == [.init(day: "2030-06-18"), .init(day: "2030-06-19", at: 5)])
    }

    @Test func aSessionCountsOnceItHasATickedSet() throws {
        let log = try TrainingLog(
            Data(
                """
                {"training":{"blocks":{
                 "a":{"sets":[{"done":true,"date":"2030-06-19","cycle":0,"day":1},{"done":false,"cycle":0,"day":2}],
                      "times":{"0|1":{"start":1000,"end":5000},"0|2":{"start":6000,"end":9000},
                               "0|3":{"start":6000,"end":9000}}},
                 "b":{"sets":[],"unfit":[{"done":true,"cycle":4,"day":0},{"done":true,"cycle":5,"day":0}],
                      "times":{"4|0":{"start":100,"end":900,"health":true,"from":"x"},"5|0":{"start":7,"end":7}}}}}}
                """.utf8))
        // The one with the watch's entry is marked as measured by it.
        #expect(log.sessions == [.init(start: 100, end: 900, watch: true), .init(start: 1000, end: 5000)])
    }

    @Test func aClearedAgeAndNoTrainingAreFineAndOtherFilesAreNot() throws {
        #expect(try TrainingLog(Data(#"{"profile":{"age":""}}"#.utf8)).age == nil)
        #expect(throws: (any Error).self) { try TrainingLog(Data("not data".utf8)) }
    }
}

@Suite struct ScoresReplyTests {
    private func folder(_ days: [BodyDays.Day]) throws -> URL {
        let folder = URL.temporaryDirectory.appending(path: "scores-\(UUID().uuidString)")
        try FileManager.default.createDirectory(
            at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        for (month, days) in Dictionary(grouping: days, by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        return folder
    }

    @Test func thirtyDaysNewestFirstWithTheUsual() throws {
        let folder = try folder((-120...0).map(usualDay))
        defer { try? FileManager.default.removeItem(at: folder) }
        let reply = try BodyScores.reply(folder: folder, now: date(0, 12), calendar: calendar)
        #expect(reply.ok && reply.days.count == 30)
        #expect(reply.days.first?.k == key(0) && reply.days.last?.k == key(-29))
        #expect(reply.days.allSatisfy { $0.ready != nil && $0.sleep != nil && $0.load != nil })
        #expect(reply.usual?.hrv == 50 && reply.usual?.resting == 55 && reply.usual?.wrist == 34.5)
    }

    @Test func theUsualLeavesTodayOut() throws {
        var days = (-120...0).map(usualDay)
        days[120].hrv = 500
        let folder = try folder(days)
        defer { try? FileManager.default.removeItem(at: folder) }
        #expect(try BodyScores.reply(folder: folder, now: date(0, 12), calendar: calendar).usual?.hrv == 50)
    }

    @Test func noFilesGiveEmptyDays() throws {
        let folder = try folder([])
        defer { try? FileManager.default.removeItem(at: folder) }
        let reply = try BodyScores.reply(folder: folder, now: date(0, 12), calendar: calendar)
        #expect(reply.days.count == 30)
        #expect(reply.days.allSatisfy { $0.sleep == nil && $0.ready == nil && $0.load == nil && $0.learning == nil })
    }
}
