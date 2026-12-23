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
    (record.hrv, record.resting) = (50 + move * 5, 55 - move * 2)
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
        #expect(settings.ready.bands.map(\.from) == [70, 40, 0])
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
        let hard = judged(before: { if $0 == -1 { $1.workouts = [workout(-1, from: 12, minutes: 60, effort: 9)] } })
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
    @Test func aUsualNightIsInTheMiddleBand() {
        let row = judged()
        #expect((50...65).contains(row.ready!))
        #expect(row.band == "Ease off" && row.loadFrom == 4 && row.loadTo == 6)
    }

    @Test func aGreatNightIsGo() {
        let row = judged {
            ($0.hrv, $0.resting) = (60, 51)
            $0.night = night(0, asleep: 7.9)
        }
        #expect(row.ready! >= 80)
        #expect(row.band == "Go" && row.loadFrom == 6 && row.loadTo == 8)
    }

    @Test func aShortNightWithLowReadingsIsRest() {
        let row = judged {
            ($0.hrv, $0.resting) = (43, 58)
            $0.night = night(0, bed: 2, wake: 6.5, asleep: 4)
        }
        #expect(row.ready! < 40)
        #expect(row.band == "Rest" && row.loadTo == 4)
    }

    @Test func aSickNightLosesPointsForItsWristTemperature() {
        func sick(_ wrist: Double?) -> Double {
            judged {
                ($0.hrv, $0.resting, $0.breathing, $0.wrist) = (47, 56, 15.5, wrist)
            }.ready!
        }
        #expect(sick(36) < 40)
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

    @Test func effortGivesTheSameSizes() {
        let hard = load { $0.workouts = [workout(0, from: 12, minutes: 60, effort: 8)] }
        #expect((6.5...7.5).contains(hard.load!))
        let walk = load { $0.workouts = [workout(0, from: 12, minutes: 30, "Walking", effort: 2)] }
        #expect((0.8...1.3).contains(walk.load!))
        #expect(walk.workouts == [
            .init(name: "Walking", load: walk.load!, sets: nil, effort: 2, start: ms(0, 12), end: ms(0, 12.5))
        ])
    }

    @Test func effortTakesThePlaceOfHeartRateForItsMinutesOnly() {
        let heart = beats(from: 12, minutes: 90, bpm: 156)
        let effort = [workout(0, from: 12, minutes: 60, effort: 1)]
        let both = load { ($0.heart, $0.workouts) = (heart, effort) }
        let rest = load { $0.heart = beats(from: 13, minutes: 30, bpm: 156) }
        #expect(both.load! > rest.load! && both.load! < load { $0.heart = heart }.load!)
        #expect(both.workouts[0].load == load { $0.workouts = effort }.load)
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
        let heart = judged(before: late) { $0.heart = beats(from: 0, minutes: 30, bpm: 60) }
        let half = load { $0.workouts = [workout(0, from: 12, minutes: 30, effort: 8)] }
        #expect(heart.load == half.load)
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
