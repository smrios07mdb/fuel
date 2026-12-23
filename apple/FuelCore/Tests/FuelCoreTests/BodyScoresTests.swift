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
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 5, 5, 55 - move * 2)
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

/// Top heart rate at 40 is 180 and resting is 60, so a quarter of the way is 90.
private func load(_ log: TrainingLog = TrainingLog(age: 40), _ change: (inout BodyDays.Day) -> Void) -> BodyScores.Row {
    judged(log: log) {
        $0.resting = 60
        $0.heart = nil
        change(&$0)
    }
}

@Suite struct ScoreSettingsTests {
    @Test func theFileHoldsTheWeightsOfTheDesign() {
        let (sleep, ready) = (settings.sleep, settings.ready.weights)
        #expect([sleep.hoursAsleepWeight, sleep.onTimeWeight, sleep.timeInBedWeight] == [0.6, 0.2, 0.2])
        #expect([ready.hrv, ready.resting, ready.sleep, ready.breathing] == [0.55, 0.25, 0.15, 0.05])
        #expect(settings.ready.bands.map(\.from) == [57, 38, 0])
    }

    @Test func aChangedSettingChangesTheScore() {
        var tuned = settings
        tuned.ready.curveStart = 1.5
        #expect(judged(tuned).ready! > judged().ready! + 10)
    }
}

@Suite struct SleepScoreTests {
    @Test func aFullNightOnTimeScoresHighAndIsMadeOfItsThreeParts() {
        let row = judged { $0.night = night(0, asleep: 7.75) }
        // The nights before are a little short, which asks for a little more than 7:45.
        #expect(row.needed! > 7.75 * 3600 && row.needed! < 8.25 * 3600)
        #expect(row.onTime == 100)
        let hours: Double = 60 * 7.75 * 3600 / row.needed!
        let inBed: Double = 20 * 7.75 / 8
        #expect(row.sleep == (hours + 20 + inBed).rounded())
    }

    @Test func aShortNightScoresLow() {
        let row = judged { $0.night = night(0, bed: 1.5, wake: 6, asleep: 4) }
        #expect(row.sleep! < 60)
        // Two and a half hours late to bed counts nothing, an hour early up counts half.
        #expect(row.onTime == 25)
    }

    @Test func onTimeIsNotKnownUnderThreeNightsAndLeavesItsWeightToTheRest() {
        let row = judged(nights: 2) { $0.night = night(0, wake: 7, asleep: 8) }
        #expect(row.onTime == nil)
        #expect(row.sleep! >= 97)
    }

    @Test func aHardDayAndShortNightsAskForMoreSleepUpToALimit() {
        let hard = judged(before: { if $0 == -1 { $1.heart = beats(from: 12, minutes: 60, bpm: 165) } })
        #expect(hard.needed! > judged().needed! + 0.5 * 3600)
        let short = judged(before: { if $0 > -4 { $1.night = night($0, bed: 1, wake: 5, asleep: 3) } })
        #expect(short.needed == 9.25 * 3600)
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
        #expect((57...61).contains(row.ready!))
        #expect(row.band == "Go")
    }

    @Test func aGreatNightIsGo() {
        let row = judged {
            ($0.hrv, $0.resting) = (60, 51)
            $0.night = night(0, asleep: 7.9)
        }
        #expect(row.ready! >= 80)
        #expect(row.band == "Go")
    }

    @Test func aShortNightWithLowReadingsIsRest() {
        let row = judged {
            ($0.hrv, $0.resting) = (40, 58)
            $0.night = night(0, bed: 2, wake: 6.5, asleep: 4)
        }
        #expect(row.ready! < 38)
        #expect(row.band == "Rest" && row.loadFrom == 0)
    }

    @Test func aSickNightLosesPointsForItsWristTemperature() {
        func sick(_ wrist: Double?) -> Double {
            judged {
                ($0.hrv, $0.resting, $0.breathing, $0.wrist) = (47, 56, 15.5, wrist)
            }.ready!
        }
        #expect(sick(36) < 38)
        // The first half degree is free, then 20 points a degree, up to 20. Both ways count.
        #expect(sick(34.9) == sick(nil))
        #expect(abs(sick(nil) - sick(35.5) - 10) <= 1)
        #expect(abs(sick(nil) - sick(33.5) - 10) <= 1)
        #expect(abs(sick(nil) - sick(38) - 20) <= 1)
    }

    @Test func breathingCountsAgainstBothWays() {
        let usual = judged().ready!
        #expect(judged { $0.breathing = 16 }.ready! < usual)
        #expect(judged { $0.breathing = 12 }.ready! < usual)
    }

    @Test func aMissingReadingLeavesItsWeightToTheOthersButNotWithoutHeartRateVariability() {
        let row = judged { ($0.resting, $0.breathing, $0.wrist) = (nil, nil, nil) }
        #expect((50...65).contains(row.ready!))
        let without = judged { $0.hrv = nil }
        #expect(without.ready == nil && without.learning == nil && without.band == nil)
        #expect(without.sleep != nil)
    }

    @Test func underSevenNightsItIsStillLearning() {
        let six = judged(nights: 6)
        #expect(six.ready == nil && six.learning == true && six.band == nil)
        let seven = judged(nights: 7)
        #expect(seven.ready != nil && seven.learning == nil)
    }

    @Test func onlyThe30DaysBeforeCount() {
        let changed = judged(before: { if $0 < -30 { ($1.hrv, $1.resting) = (90, 40) } })
        #expect(changed.ready == judged().ready)
    }

    @Test func anEvenMonthDoesNotMakeASmallChangeLarge() {
        let row = judged(before: { $1.hrv = 50 }) { $0.hrv = 49 }
        #expect((40...65).contains(row.ready!))
    }
}

@Suite struct LoadScoreTests {
    @Test func aHardHourIsNearSevenAndAnEasyWalkNearOne() {
        // 156 is 80% of the way from 60 to 180, 102 is 35%.
        let hard = load { $0.heart = beats(from: 12, minutes: 60, bpm: 156) }
        #expect((6.5...7.5).contains(hard.load!))
        let walk = load { $0.heart = beats(from: 12, minutes: 30, bpm: 102) }
        #expect((0.8...1.3).contains(walk.load!))
    }

    @Test func effortCountsForAWorkoutWithNoHeartRate() {
        let hard = load { $0.workouts = [workout(0, from: 12, minutes: 60, effort: 8)] }
        let walk = load { $0.workouts = [workout(0, from: 12, minutes: 30, "Walking", effort: 2)] }
        #expect(hard.load! > 3 && walk.load! < 1 && walk.load! > 0)
        #expect(walk.workouts == [
            .init(name: "Walking", load: walk.load!, sets: nil, effort: 2, start: ms(0, 12), end: ms(0, 12.5))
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
        // Three lifts and three runs of the last weeks have both, and heart rate runs far lower in the lifts.
        func like(_ name: String, _ bpm: Double) -> (heart: Double, effort: Double) {
            let before = { (n: Int, day: inout BodyDays.Day) in
                day.resting = 60
                for (name, bpm, days) in [("Strength training", 108.0, [-3, -6, -9]), ("Running", 150.0, [-4, -7, -10])]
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
        let (lift, run) = (like("Strength training", 108), like("Running", 150))
        #expect(abs(lift.heart - lift.effort) <= 0.1 && abs(run.heart - run.effort) <= 0.1)
        #expect(run.effort > lift.effort + 2)
        // With none to compare with it lands between the two.
        let plain = like("Rowing", 130)
        #expect(plain.effort > lift.effort && plain.effort < run.effort)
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
        #expect(load { $0.heart = beats(from: 0, minutes: 1440, bpm: 88) }.load == 0)
        #expect(load { _ in }.load == nil)
        #expect(load { $0.workouts = [workout(0, from: 12, minutes: 60)] }.load == nil)
    }

    @Test func eachFurtherPointIsHarderToEarnAndTenIsTheEnd() {
        func hours(_ n: Int) -> Double { load { $0.heart = beats(from: 6, minutes: 60 * n, bpm: 156) }.load! }
        #expect(hours(1) - 0 > hours(2) - hours(1) && hours(2) - hours(1) > hours(3) - hours(2))
        #expect(hours(14) == 10)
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

    @Test func hardSetsAddToTheirWorkoutAndTheDay() {
        let sets = (0..<18).map { TrainingLog.HardSet(day: key(0), at: ms(0, 17 + Double($0) * 0.05)) }
        let lifted = [
            workout(0, from: 12, minutes: 30, "Walking"),
            workout(0, from: 17, minutes: 60, "Strength training", fuel: true),
        ]
        let heart = beats(from: 17, minutes: 60, bpm: 100)
        let with = load(TrainingLog(sets: sets, age: 40)) { ($0.heart, $0.workouts) = (heart, lifted) }
        let without = load { ($0.heart, $0.workouts) = (heart, lifted) }
        #expect(with.load! > without.load! + 2)
        #expect(with.workouts.map(\.sets) == [nil, 18])
        #expect(with.workouts[1].load == with.load)
    }

    @Test func setsWithNoWorkoutInHealthStillCount() {
        let sets = Array(repeating: TrainingLog.HardSet(day: key(0)), count: 10)
        let row = load(TrainingLog(sets: sets, age: 40)) { _ in }
        #expect(row.workouts == [.init(name: "Sets in mTOR", load: row.load!, sets: 10, effort: nil, fuel: true)])
        #expect(row.load! > 1)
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
            (record.hrv, record.hrvReadings) = (BodyDays.middle(readings), readings.count)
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

@Suite struct BandTests {
    @Test func overAMadeUpYearAboutHalfTheDaysSayGoAndOneInTenRest() {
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
        #expect((0.45...0.6).contains(share["Go"]!), "\(share)")
        #expect((0.3...0.45).contains(share["Ease off"]!), "\(share)")
        #expect((0.07...0.13).contains(share["Rest"]!), "\(share)")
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
        #expect(easy.loadTo! < hard.loadTo! && easy.loadFrom! < hard.loadFrom!)
        // Go never asks for more than about his hard days, which are near 7 here, and starts at his usual, near 3.5.
        #expect(hard.loadFrom == 3.5 && (6.5...7.5).contains(hard.loadTo!))
    }

    @Test func theRangesMeetAndRestLeavesRoomForAWalk() {
        for bpm: Double? in [nil, 100, 130, 156, 178] {
            let (go, ease, rest) = (aim(bpm), aim(bpm, 45), aim(bpm, 25))
            #expect([go.band, ease.band, rest.band] == ["Go", "Ease off", "Rest"])
            #expect(rest.loadFrom == 0 && rest.loadTo! >= 1)
            #expect(rest.loadTo == ease.loadFrom)
            #expect(ease.loadTo == go.loadFrom)
            let ends: [Double] = [ease.loadFrom!, ease.loadTo!, go.loadTo!]
            #expect(ends[0] < ends[1] && ends[1] < ends[2] && ends[2] <= 10)
        }
    }

    @Test func withoutEnoughDaysOfLoadThereIsABandAndNoRange() {
        let row = judged(before: { if $0 < -3 { $1.heart = nil } })
        #expect(row.band == "Go" && row.loadFrom == nil && row.loadTo == nil)
    }
}

@Suite struct VariabilityTests {
    private func ready(_ hrv: Double, _ readings: Int = 5) -> BodyScores.Row {
        judged { ($0.hrv, $0.hrvReadings) = (hrv, readings) }
    }

    @Test func oneOddReadingBarelyMovesReady() {
        let night = [46.0, 48, 50, 51, 53, 55]
        func ready(_ readings: [Double]) -> Double {
            var read = BodyDays.Readings()
            read.sleep = [.init(start: date(0, -1), end: date(0, 7), stage: .core, source: "com.apple.health.made-up")]
            read.hrv = readings.enumerated().map { n, value in
                let at = date(0, Double(n))
                return .init(start: at, end: at.addingTimeInterval(60), value: value, source: "com.apple.health.made-up")
            }
            let made = BodyDays.days(read, in: today..<date(1), calendar: calendar)[0]
            #expect(made.hrvReadings == readings.count)
            return judged { ($0.hrv, $0.hrvReadings) = (made.hrv, made.hrvReadings) }.ready!
        }
        let plain = ready(night)
        for odd in [10.0, 20, 120, 250] {
            for n in night.indices {
                var readings = night
                readings[n] = odd
                #expect(abs(ready(readings) - plain) <= 4)
            }
        }
    }

    @Test func tooFewReadingsAreMissingAndNotZero() {
        let two = ready(50, 2)
        #expect(two.hrv == nil && two.hrvReadings == 2 && two.ready == nil && two.sleep != nil)
        #expect(ready(50, 3).ready != nil)
        // Such a night counts in no mean either.
        let few = judged(before: { if $0 == -2 { ($1.hrv, $1.hrvReadings) = (5, 2) } })
        #expect(abs(few.ready! - ready(50).ready!) <= 1)
    }

    @Test func theLastWeekCountsWithLastNight() {
        let lowWeek = judged(before: { if $0 > -7 { $1.hrv = 42 } })
        #expect(lowWeek.ready! < judged().ready! - 3)
        // A low night after a usual week costs less than one after a low week.
        #expect(ready(42).ready! > judged(before: { if $0 > -7 { $1.hrv = 42 } }) { $0.hrv = 42 }.ready!)
    }

    @Test func theLogMakesHalfAndDoubleTheSameSize() {
        var tuned = settings
        (tuned.ready.hrvLastNightShare, tuned.ready.leastSpread.hrv, tuned.ready.curveStart) = (1, 1, 0)
        func ready(_ hrv: Double) -> Double { judged(tuned, before: { $1.hrv = 50 }) { $0.hrv = hrv }.ready! }
        #expect(abs((ready(100) - ready(50)) - (ready(50) - ready(25))) <= 1)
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
        #expect(evening.load! > 5 && morning.load == 0)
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
