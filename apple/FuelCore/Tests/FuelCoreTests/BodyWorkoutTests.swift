import Foundation
import Testing

@testable import FuelCore

// The page behind a walk or a workout. Every number here is made up. Day 0 is the day of the page. At 40 the top heart
// rate is 180, and with a resting one of 60 a minute counts from 90 bpm and is hard from 132. So mTOR's own zones start at
// 90, 108, 132 and 156.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int) -> Date { BodyDays.add(day, to: today, calendar) }
private func ms(_ day: Int, _ hour: Double) -> Double {
    date(day).addingTimeInterval(hour * 3600).timeIntervalSince1970 * 1000
}
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

private func workout(
    _ day: Int, from hour: Double, minutes: Double, _ name: String = "Walking", effort: Double? = nil,
    estimated: Bool? = nil, fuel: Bool? = nil
) -> BodyDays.Workout {
    .init(
        start: ms(day, hour), end: ms(day, hour + minutes / 60), name: name, effort: effort, estimated: estimated,
        fuel: fuel)
}

/// A day with these workouts, and heart rate as given: for each stretch, the minute of the day it starts, its rates.
private func record(
    _ day: Int, _ workouts: [BodyDays.Workout] = [], heart: [(at: Int, bpm: [Double])] = []
) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    record.resting = 60
    record.workouts = workouts
    if !heart.isEmpty {
        record.heart = .init(
            minute: heart.flatMap { part in part.bpm.indices.map { part.at + $0 } }, bpm: heart.flatMap(\.bpm))
    }
    return record
}

private func rates(_ stretches: (minutes: Int, bpm: Double)...) -> [Double] {
    stretches.flatMap { Array(repeating: $0.bpm, count: $0.minutes) }
}

private func page(
    _ days: [BodyDays.Day], _ start: Double, _ name: String = "Walking",
    log: TrainingLog = TrainingLog(age: 40), day: Int = 0, apple: [Double]? = nil
) -> BodyWorkout.Reply {
    BodyWorkout.reply(
        days, log, day: date(day), start: start, name: name, apple: apple, settings: settings, calendar: calendar)
}

private func minutes(_ reply: BodyWorkout.Reply) -> [Int]? { reply.zones?.map(\.minutes) }
private func counted(_ reply: BodyWorkout.Reply) -> [Int]? { reply.zones?.map(\.counted) }

/// What Today gives the same day, for the Load the page must agree with.
private func today(_ days: [BodyDays.Day], _ log: TrainingLog = TrainingLog(age: 40)) -> BodyScores.Row {
    BodyScores.rows(days, log, from: today, through: today, settings: settings, calendar: calendar)[0]
}

@Suite struct BodyWorkoutTests {
    @Test func aWalksMinutesAreSortedByEffortAndAddUp() {
        let walk = workout(0, from: 7.5, minutes: 35)
        let days = [record(0, [walk], heart: [(450, rates((6, 80), (29, 100)))])]
        let reply = page(days, walk.start)
        #expect(reply.ok && reply.k == key(0))
        #expect(reply.load == today(days).workouts[0].load && reply.load! > 0)
        #expect((reply.minutes, reply.covered) == (35, 35))
        #expect(minutes(reply) == [6, 29, 0, 0, 0] && counted(reply) == [0, 29, 0, 0, 0])
        #expect(reply.zones?.map(\.from) == [nil, 90, 108, 132, 156])
        #expect(reply.countsFrom == 90 && reply.hard == 0 && reply.appleZones == nil)
        #expect((reply.mean, reply.top) == (97, 100))
        #expect(reply.beats?.count == 35 && reply.beats?.first == 80 && reply.beats?.last == 100)
        #expect(reply.effort == nil && reply.lifting == 0 && reply.heartLoad == reply.load)
        #expect(reply.zones?.map { $0.points > 0 } == [false, true, false, false, false])
    }

    @Test func aMinuteAtTheLimitIsInTheZoneThatStartsThere() {
        let walk = workout(0, from: 12, minutes: 8)
        let days = [record(0, [walk], heart: [(720, [89, 90, 107, 108, 131, 132, 155, 156])])]
        let own = page(days, walk.start)
        #expect(minutes(own) == [1, 2, 2, 2, 1] && own.hard == 3)
        // The same minutes in zones of Apple's, whose limits are not whole beats.
        let apple = page(days, walk.start, apple: [106.8, 131.6, 154.6, 170.2])
        #expect(apple.zones?.map(\.from) == [nil, 107, 132, 155, 170])
        #expect(minutes(apple) == [2, 3, 1, 2, 0] && apple.appleZones == true)
        // Load starts to count inside the first of them.
        #expect(counted(apple) == [1, 3, 1, 2, 0] && apple.countsFrom == 90)
    }

    @Test func aGapIsInNoZone() {
        let run = workout(0, from: 12, minutes: 30, "Running")
        let days = [record(0, [run], heart: [(720, rates((10, 100))), (740, rates((10, 140)))])]
        for apple in [nil, [120.0, 135, 150, 165]] {
            let reply = page(days, run.start, "Running", apple: apple)
            #expect((reply.minutes, reply.covered) == (30, 20))
            #expect(minutes(reply)?.reduce(0, +) == 20)
            #expect(reply.beats?.filter { $0 == nil }.count == 10)
        }
    }

    @Test func aWorkoutOverMidnightHasZonesWhenItsFirstDayHasNoHeartRate() {
        let walk = workout(-1, from: 23.75, minutes: 35)
        // Fifteen minutes before midnight with none, then twenty of the next day.
        let days = [record(-1, [walk]), record(0, heart: [(0, rates((5, 80), (15, 140)))])]
        for apple in [nil, [120.0, 135, 150, 165]] {
            let reply = page(days, walk.start, day: -1, apple: apple)
            #expect(reply.ok && (reply.minutes, reply.covered) == (35, 20))
            #expect(minutes(reply) == (apple == nil ? [5, 0, 0, 15, 0] : [5, 0, 15, 0, 0]))
            #expect(counted(reply)?.reduce(0, +) == 15)
            #expect((reply.countsFrom, reply.hardFrom) == (90, 132) && reply.hard == 15)
        }
    }

    @Test func theZonesNeverMoveTheLoad() {
        let run = workout(0, from: 7.5, minutes: 35, "Running")
        let lift = workout(0, from: 12, minutes: 70, "Strength training", fuel: true)
        let days = [
            record(0, [run, lift], heart: [(450, rates((6, 80), (14, 118), (15, 151))), (720, rates((22, 80), (41, 110), (7, 140)))])
        ]
        // Worked out by hand from the rule in docs/body.md, "Load", which knows no zones.
        for (one, load) in [(run, 10.8), (lift, 12.3)] {
            for apple in [nil, [120.0, 135, 150, 165], [70, 75, 80, 85]] {
                let reply = page(days, one.start, one.name, apple: apple)
                #expect(reply.load == load && reply.load == today(days).workouts.first { $0.start == one.start }?.load)
                let own = page(days, one.start, one.name)
                #expect(reply.heartLoad == own.heartLoad && reply.hard == own.hard)
                #expect(counted(reply)?.reduce(0, +) == counted(own)?.reduce(0, +))
            }
        }
    }

    @Test func limitsThatDoNotMakeFiveZonesLeaveMtorsOwn() {
        let walk = workout(0, from: 7.5, minutes: 35)
        let days = [record(0, [walk], heart: [(450, rates((35, 100)))])]
        for odd in [[], [120, 140], [120, 130, 140, 150, 160], [120, 120.2, 140, 160], [160, 150, 140, 130]] {
            let reply = page(days, walk.start, apple: odd)
            #expect(reply == page(days, walk.start) && reply.zones?.count == 5)
            // By this the card says that they are mTOR's own.
            #expect(reply.appleZones == nil)
        }
    }

    @Test func mtorsOwnZonesStartWhereLoadCountsAndWhereAMinuteIsHard() {
        let own = settings.workoutPage.zoneFractions
        #expect(own.count == 4 && own == own.sorted())
        #expect(own[0] == settings.load.leastFraction && own[2] == settings.workoutPage.hardFraction)
    }

    @Test func liftingAddsToWhatHeartRateGave() {
        let own = workout(0, from: 12, minutes: 70, "Strength training", fuel: true)
        let days = [record(0, [own], heart: [(720, rates((22, 80), (41, 110), (7, 140)))])]
        let reply = page(days, own.start, "Strength training")
        #expect(minutes(reply) == [22, 0, 41, 7, 0] && reply.hard == 7)
        #expect(reply.lifting == 70 && reply.liftingPoints == 2.4)
        #expect(reply.load == today(days).workouts[0].load && reply.heartLoad! < reply.load!)
    }

    @Test func withTooLittleHeartRateTheEffortScoreSetsTheLoad() {
        for estimated in [true, nil] {
            let walk = workout(0, from: 7.5, minutes: 35, effort: 3, estimated: estimated)
            let days = [record(0, [walk], heart: [(450, [100])])]
            let reply = page(days, walk.start)
            #expect(reply.effort == 3 && reply.estimated == estimated)
            #expect((reply.minutes, reply.covered) == (35, 1))
            #expect(reply.load == today(days).workouts[0].load && reply.load! > 0)
        }
        let none = workout(0, from: 7.5, minutes: 35, effort: 3)
        let reply = page([record(0, [none])], none.start)
        #expect(reply.effort == 3 && reply.covered == 0 && reply.beats == nil && reply.mean == nil)
        #expect(reply.zones == nil && reply.appleZones == nil)
    }

    @Test func withNoHeartRateAndNoEffortThereIsNoLoadWhichIsNotZero() {
        let walk = workout(0, from: 7.5, minutes: 35)
        // Heart rate elsewhere in the day says nothing about the walk.
        let days = [record(0, [walk], heart: [(1200, rates((30, 100)))])]
        let reply = page(days, walk.start)
        #expect(reply.ok && reply.load == nil && reply.covered == 0 && reply.heartLoad == nil && reply.effort == nil)
        #expect(today(days).workouts[0].load == nil)
    }

    @Test func allEasyMinutesAreARealZero() {
        let walk = workout(0, from: 7.5, minutes: 20)
        let reply = page([record(0, [walk], heart: [(450, rates((20, 75)))])], walk.start)
        #expect(reply.load == 0 && minutes(reply) == [20, 0, 0, 0, 0] && counted(reply) == [0, 0, 0, 0, 0])
    }

    /// Walks of 35 minutes at 7:30, `bpm` all through, this many days before.
    private func walks(_ on: [(day: Int, bpm: Double)]) -> [BodyDays.Day] {
        on.map { record($0.day, [workout($0.day, from: 7.5, minutes: 35)], heart: [(450, rates((35, $0.bpm)))]) }
    }

    @Test func theUsualIsTheMeanOfTheLast30DaysAndTheLastThreeAreNewestFirst() {
        let days = walks([(-80, 130), (-31, 130), (-20, 95), (-9, 100), (-5, 105), (-2, 110), (-1, 98), (0, 100)])
        let target = days.last!.workouts[0]
        let reply = page(days, target.start)
        let all = BodyScores.rows(days, TrainingLog(age: 40), from: date(-90), through: today, settings: settings, calendar: calendar)
        func load(_ day: Int) -> Double { all.first { $0.k == key(day) }!.workouts[0].load! }
        let within = [-20, -9, -5, -2, -1].map(load)
        #expect(reply.usual == (within.reduce(0, +) / 5 * 10).rounded() / 10)
        #expect((reply.usualCount, reply.usualNeeded, reply.usualDays) == (5, 3, 30))
        #expect(reply.last == [-1, -2, -5].map { .init(k: key($0), load: load($0)) })
    }

    @Test func underThreeEarlierOnesThereIsNoUsual() {
        let days = walks([(-9, 100), (-2, 110), (0, 100)])
        let reply = page(days, days.last!.workouts[0].start)
        #expect(reply.usual == nil && reply.usualCount == 2 && reply.last?.count == 2)
        let first = walks([(0, 100)])
        let alone = page(first, first[0].workouts[0].start)
        #expect(alone.usualCount == 0 && alone.last == [])
    }

    @Test func otherNamesAndOtherRecordsOfTheSameOneDoNotCount() {
        var days = walks([(-3, 100), (0, 100)])
        // Another app's record of the walk of three days ago, and one of today's, started a minute sooner.
        days[0].workouts.append(workout(-3, from: 7.52, minutes: 30))
        days[1].workouts.append(workout(0, from: 7.49, minutes: 35))
        days.insert(record(-2, [workout(-2, from: 7.5, minutes: 35, "Running")], heart: [(450, rates((35, 100)))]), at: 1)
        // One with no Load is not one of the last three.
        days.insert(record(-1, [workout(-1, from: 7.5, minutes: 35)]), at: 2)
        let reply = page(days, days.last!.workouts[0].start)
        #expect(reply.last?.map(\.k) == [key(-3)])
    }

    /// mTOR's own file with a program of two days, and the ticks given: the day, the hour and the program day.
    private func file(_ ticks: [(day: Int, hour: Double, of: Int)]) throws -> TrainingLog {
        let sets = ticks.map { tick in
            #"{"done":true,"date":"\#(key(tick.day))","at":\#(Int(ms(tick.day, tick.hour))),"cycle":0,"day":\#(tick.of)}"#
        }
        let text = #"""
            {"profile":{"age":40},"training":{"blocks":{"made-up":{"sets":[\#(sets.joined(separator: ","))],
            "program":{"cycles":[{"plan":"usual"}],"plans":{"usual":[{"name":"Kettle day"},{"name":"Broom day"}]}}}}}}
            """#
        return try TrainingLog(Data(text.utf8))
    }

    @Test func aWorkoutDoneInMtorGoesByTheNameOfItsProgramDay() throws {
        func session(_ day: Int) -> BodyDays.Day {
            record(day, [workout(day, from: 12, minutes: 60, "Strength training", fuel: true)])
        }
        let days = [-9, -7, -4, -2, 0].map(session)
        // Kettle day, broom day and so on, two sets each.
        var ticks: [(day: Int, hour: Double, of: Int)] = []
        for (day, of) in [(-9, 0), (-7, 1), (-4, 0), (-2, 1), (0, 0)] {
            ticks.append((day, 12.2, of))
            ticks.append((day, 12.8, of))
        }
        let log = try file(ticks)
        let reply = page(days, days.last!.workouts[0].start, "Strength training", log: log)
        #expect(reply.ok && reply.last?.map(\.k) == [key(-4), key(-9)])
        #expect(reply.lifting! > 0 && reply.covered == 0 && reply.beats == nil && reply.heartLoad == nil)
    }

    @Test func theTicksInsideAWorkoutNameItBeforeALaterOne() throws {
        let log = try file([(0, 12.5, 1), (0, 18, 0)])
        #expect(log.dayName(on: key(0), from: ms(0, 12), to: ms(0, 13)) == "Broom day")
        #expect(log.dayName(on: key(0), from: nil, to: nil) == "Kettle day")
        #expect(log.dayName(on: key(-1), from: nil, to: nil) == nil)
    }

    @Test func aProgramThatCannotBeReadLeavesTheSetsAndNamesNone() throws {
        let text = #"{"training":{"blocks":{"made-up":{"sets":[{"done":true,"date":"2030-06-20","cycle":0,"day":0}],"program":{"cycles":"x"}}}}}"#
        let log = try TrainingLog(Data(text.utf8))
        #expect(log.sets.count == 1 && log.sets[0].name == nil)
    }

    @Test func aWorkoutThatIsNotThereFails() {
        let days = walks([(0, 100)])
        #expect(!page(days, days[0].workouts[0].start + 1).ok)
        #expect(!page(days, days[0].workouts[0].start, "Running").ok)
    }

    @Test func thePageFindsTheWorkoutInTheFilesOfThePhone() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let none = try BodyWorkout.reply(folder: folder, day: key(0), start: 0, name: "Walking", calendar: calendar)
        #expect(!none.ok)
        #expect(try !BodyWorkout.reply(folder: folder, day: "x", start: 0, name: "Walking", calendar: calendar).ok)
    }
}
