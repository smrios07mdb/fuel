import Foundation
import Testing

@testable import FuelCore

// Body age (docs/body.md, "Body age"). Everyone here is made up. Today is Thursday, June 20, 2030.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let all = try! ScoreSettings.bundled()
private let settings = all.age
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20, hour: 15))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: calendar.startOfDay(for: today), calendar).addingTimeInterval(hour * 3600)
}
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }
private func near(_ a: Double?, _ b: Double, _ most: Double = 0.006) -> Bool { a.map { abs($0 - b) <= most } ?? false }

/// The man of docs/body.md.
private let man: [BodyAge.Input: Double] = [
    .sleep: 6.5, .onTime: 65, .steps: 9000, .easy: 180, .hard: 20, .lift: 90, .vo2max: 44, .resting: 54, .lean: 82,
]

@Suite struct BodyAgeRuleTests {
    private func years(_ input: BodyAge.Input, _ value: Double, _ sex: BodyAge.Sex = .m, age: Double = 40) -> Double {
        BodyAge.years(input, value, age: age, sex: sex, settings)
    }

    @Test func theExampleInTheDocs() {
        let each: [(BodyAge.Input, Double)] = [
            (.sleep, 0.56), (.onTime, 0.71), (.steps, -0.18), (.easy, -0.69), (.hard, 0), (.lift, -1.18),
            (.vo2max, -1.14), (.resting, -0.72), (.lean, 0),
        ]
        for (input, expected) in each { #expect(near(years(input, man[input]!), expected), "\(input)") }
        #expect(near(40 + BodyAge.years(man, age: 40, sex: .m, settings), 37.37))
    }

    /// Made-up values, and the years the formula of the study gives for them. It is a script of its own, outside the
    /// repository, so a number that differs here differs from what was fitted.
    @Test func itGivesTheYearsOfTheStudysOwnFormula() {
        let study: [(BodyAge.Sex, Double, BodyAge.Input, [Double], [Double])] = [
            (.m, 35, .sleep, [5.5, 7.4, 8.5, 9.5], [1.6865, -0.0956, -0.239, 0]),
            (.m, 35, .onTime, [50, 65, 90], [2.82, 0.705, -3.04]),
            (.m, 35, .steps, [3000, 7000, 9500, 15000], [2.13, 0.426, -0.27, -0.72]),
            (.m, 35, .easy, [0, 60, 250, 700], [0.7238, 0.2618, -1.2012, -3.8962]),
            (.m, 35, .hard, [0, 5, 15, 40, 90], [0.128, 0.0599, 0, -0.176, -0.484]),
            (.m, 35, .lift, [0, 25, 60, 200], [1.4984, 0.5619, -0.5904, -1.5996]),
            (.m, 35, .vo2max, [30, 40, 50], [3.408, 0.568, -2.272]),
            (.m, 35, .resting, [48, 56, 70], [-1.44, -0.48, 1.2]),
            (.m, 35, .lean, [60, 70, 77, 90], [1.9598, 0.9548, 0.2513, 0]),
            (.f, 62, .steps, [3000, 7000, 9500, 15000], [1.9937, 0.2897, -0.3276, -0.72]),
            (.f, 62, .easy, [0, 60, 250, 700], [0.5991, 0.1371, -1.3259, -4.0209]),
            (.f, 62, .hard, [0, 5, 15, 40, 90], [0.128, 0.0457, 0, -0.176, -0.484]),
            (.f, 62, .vo2max, [30, 40, 50], [-0.8752, -3.4492, -6.0232]),
            (.f, 62, .resting, [48, 56, 70], [-1.92, -0.96, 0.72]),
            (.f, 62, .lean, [60, 70, 77, 90], [0.3819, 0, 0, 0]),
        ]
        for (sex, age, input, values, expected) in study {
            for (value, years) in zip(values, expected) {
                #expect(near(self.years(input, value, sex, age: age), years, 0.0001), "\(input) \(value)")
            }
        }
        // A month worse than the 6 months, by the same script.
        let month = man.merging([.sleep: 7.5, .steps: 7000, .lift: 20, .resting: 57]) { $1 }
        func sum(_ values: [BodyAge.Input: Double]) -> Double { BodyAge.years(values, age: 40, sex: .m, settings) }
        #expect(near(BodyAge.pace(month: sum(month), half: sum(man), settings), 1.275, 0.0001))
    }

    @Test func onTheTargetNothingIsAddedOrTaken() {
        for sex in [BodyAge.Sex.m, .f] {
            for age in [18.0, 25, 37.5, 62, 79, 104] {
                for input in BodyAge.Input.allCases {
                    let target = BodyAge.target(input, age: age, sex: sex, settings)
                    #expect(abs(years(input, target, sex, age: age)) < 1e-9)
                }
            }
        }
    }

    @Test func targetsMoveWithAgeAndStopAtTheEnds() {
        func target(_ input: BodyAge.Input, _ age: Double, _ sex: BodyAge.Sex = .m) -> Double {
            BodyAge.target(input, age: age, sex: sex, settings)
        }
        #expect([30, 67.5, 90].map { target(.steps, $0) } == [8000, 6800, 5600])
        #expect([20, 50, 90].map { target(.easy, $0) } == [100, 85, 70])
        #expect([18, 40, 42.5, 120].map { target(.vo2max, $0) } == [46, 40, 38.5, 21])
        #expect(target(.vo2max, 40, .f) == 34)
        #expect((target(.resting, 40), target(.resting, 40, .f)) == (60, 64))
        #expect((target(.lean, 55), target(.lean, 55, .f)) == (77.5, 64.5))
    }

    @Test func moreOfAGoodThingStopsCounting() {
        #expect(near(years(.sleep, 8), -0.24) && years(.sleep, 8) == years(.sleep, 9))
        #expect(years(.sleep, 9.1) == 0)
        #expect(years(.steps, 12_000) == years(.steps, 20_000))
        #expect(years(.easy, 600) == years(.easy, 900))
        #expect(years(.hard, 9.2) < 0.01 && years(.hard, 15) == 0 && years(.hard, 75) == years(.hard, 200))
        #expect(near(years(.lift, 120), -1.60) && years(.lift, 120) == years(.lift, 300))
        #expect(years(.lean, 82, age: 30) == 0 && years(.lean, 92) == 0)
    }

    @Test func noneOfItCosts() {
        #expect(near(years(.lift, 0), 1.50) && near(years(.hard, 0), 0.13) && near(years(.easy, 0), 0.70))
        #expect(near(years(.steps, 4000), 1.70) && near(years(.sleep, 5), 2.25))
    }

    @Test func aWhoopAgeGivesTheLevelThatGivesItBack() {
        for (sex, age) in [(BodyAge.Sex.m, 40.0), (.f, 61.3)] {
            let level = BodyAge.level(whoopAge: age - 2.4, values: man, age: age, sex: sex, settings)
            var values = man
            values[.vo2max] = level
            #expect(abs(age + BodyAge.years(values, age: age, sex: sex, settings) - (age - 2.4)) < 1e-9)
        }
    }

    @Test func thePaceStaysOnItsScale() {
        #expect(BodyAge.pace(month: -1, half: -1, settings) == 0.5)
        #expect(near(BodyAge.pace(month: -1.5, half: -1, settings), 0.325))
        #expect(near(BodyAge.pace(month: 1, half: -1, settings), 1.2))
        #expect(BodyAge.pace(month: -5, half: 0, settings) == -1)
        #expect(BodyAge.pace(month: 8, half: 0, settings) == 3)
    }

    @Test func anInputNeedsEnoughDays() {
        func means(_ count: Int) -> [BodyAge.Input: Double] {
            BodyAge.means((0..<30).map { .init(k: key($0), sleep: $0 < count ? 7 : nil, lift: 10) }, settings)
        }
        #expect(means(14)[.sleep] == nil)
        // The days without one are not zeros.
        #expect(means(15)[.sleep] == 7)
        #expect(means(0)[.lift] == 70)
        #expect(BodyAge.means([.init(k: key(0), lean: 80)], settings) == [.lean: 80])
    }
}

/// A year of the same week: asleep from 11:30 PM to 6:30 AM at a heart rate of 50, 9,000 steps, a walk of 30 minutes
/// each day and a run of 20 on Saturdays, and 45 minutes of lifting in mTOR on Mondays and Wednesdays.
private struct Person: BodyStore.Source {
    var days = 330
    /// Days counted from today.
    var worn: @Sendable (Int) -> Bool = { _ in true }
    /// The watch has the lifting of mTOR's log too, as its own workout.
    var watchLifts = true
    /// Workouts to add, by weekday.
    var more: [(weekday: Int, hour: Double, minutes: Double, name: String, kind: String?)] = []
    var walk = 30.0
    /// The hour the lifting starts, and the heart rate in it.
    var liftHour = 17.0
    var liftHeart = 90.0
    /// The minutes by which the watch started its record of the lifting late.
    var watchLate = 0.0
    /// The watch's own VO2 max, after each walk. Nil for a watch that writes none.
    var vo2max: Double?

    static let lifts: Set<Int> = [2, 4]

    func first(_ kind: BodyStore.Kind) async throws -> Date? { date(-days) }
    func heart(day: Range<Date>) async throws -> [BodyDays.Beat] { [] }

    func readings(days wanted: [Range<Date>], nights: Range<Date>) async throws -> BodyDays.Readings {
        var read = BodyDays.Readings()
        let watch = MadeUpHealth.watch
        for n in -days...0 where worn(n) {
            let day = date(n)
            guard nights.contains(day) else { continue }
            func at(_ hour: Double) -> Date { day.addingTimeInterval(hour * 3600) }
            read.sleep.append(.init(start: at(-0.5), end: at(6.5), stage: .core, source: watch))
            guard wanted.contains(where: { $0.contains(day) }) else { continue }
            read.resting.append(.init(start: at(8), end: at(8), value: 58, source: watch))
            read.steps[at(12)] = 9000
            if let vo2max { read.vo2max.append(.init(start: at(9), end: at(9), value: vo2max, source: watch)) }
            let weekday = calendar.component(.weekday, from: day)
            var workouts: [(Double, Double, String, String?, Double)] = [(8, walk, "Walking", nil, 120)]
            if weekday == 7 { workouts.append((10, 20, "Running", nil, 168)) }
            if Self.lifts.contains(weekday) { workouts.append((liftHour, 45, "Strength training", nil, liftHeart)) }
            for one in more where one.weekday == weekday { workouts.append((one.hour, one.minutes, one.name, one.kind, 90)) }
            func bpm(_ hour: Double) -> Double {
                if hour < 6.5 || hour >= 23.5 { return 50 }
                return workouts.first { hour >= $0.0 - 0.1 && hour <= $0.0 + $0.1 / 60 + 0.1 }?.4 ?? 75
            }
            for five in 0..<288 where at(Double(five) / 12) < today {
                read.heart.append(.init(at: at(Double(five) / 12), bpm: bpm(Double(five) / 12)))
            }
            for one in workouts where watchLifts || one.2 != "Strength training" {
                let late = one.2 == "Strength training" ? watchLate / 60 : 0
                read.workouts.append(
                    .init(
                        start: at(one.0 + late), end: at(one.0 + one.1 / 60), name: one.2, source: watch, kind: one.3))
            }
        }
        return read
    }

    /// What mTOR's own file holds. `late`: the last set of each workout was ticked this many hours after the rest.
    func file(
        level: BodyAge.Level? = nil, sex: String? = "m", fat: Double? = 20, late: Double = 0, lifts: Bool = true
    ) throws -> Data {
        var (sets, times): ([[String: Any]], [String: Any]) = ([], [:])
        for n in -days..<0 where lifts && Self.lifts.contains(calendar.component(.weekday, from: date(n))) {
            let start = date(n, liftHour).timeIntervalSince1970 * 1000
            var ticks = stride(from: 0.0, through: 45, by: 9).map { start + $0 * 60_000 }
            if late > 0 { ticks.append(start + late * 3_600_000) }
            for (i, tick) in ticks.enumerated() {
                sets.append(["done": true, "date": key(n), "at": tick, "cycle": n + days, "day": 0, "set": i])
            }
            times["\(n + days)|0"] = ["start": start, "end": ticks.max()!]
        }
        var file: [String: Any] = [
            "training": ["blocks": ["made-up": ["sets": sets, "times": times]]], "weights": [key(-20): 80.0],
            "profile": ["age": 20, "sex": sex as Any?].compactMapValues { $0 },
            "body": fat.map { [key(-20): ["fat": $0]] } ?? [:],
        ]
        if let level {
            file["settings"] = [
                "unit": "kg", "ageLevel": ["vo2max": level.vo2max, "day": level.day, "whoopAge": level.whoopAge],
            ]
        }
        return try JSONSerialization.data(withJSONObject: file)
    }

    /// The files of a phone that has read all of it.
    func phone(_ file: Data? = nil, born: BirthDate? = BirthDate(day: "1990-06-16"), read: Date = today) async throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appending(path: "age-\(UUID().uuidString)")
        let store = BodyStore(folder: folder)
        try await store.update(from: self, now: read, calendar: calendar)
        if let born { try store.keep(born) }
        try (file ?? self.file(level: made)).write(to: folder.appending(path: FileStore.dataFile))
        return folder
    }
}

/// Of a week before the watch had enough days, so it cannot be worked out again and its VO2 max stands.
private let made = BodyAge.Level(vo2max: 44, day: "2029-08-05", whoopAge: 38)
/// 45 minutes on 25 Mondays and 26 Wednesdays: the minutes a week in the 180 days up to Sunday, June 16, with it.
private let lifted = 89.3

private func reply(_ folder: URL, _ now: Date = today) throws -> BodyAge.Reply {
    try BodyAge.reply(folder: folder, now: now, calendar: calendar)
}

private func change(_ folder: URL, _ file: Data) throws { try file.write(to: folder.appending(path: FileStore.dataFile)) }

@Suite struct BodyAgeReplyTests {
    private func half(_ reply: BodyAge.Reply, _ input: BodyAge.Input) -> Double? {
        reply.inputs.first { $0.id == input }?.half
    }

    @Test func aYearOfReadingsGivesTheAgeThePaceAndEachInput() async throws {
        let folder = try await Person().phone()
        let reply = try reply(folder)
        #expect(reply.ok && reply.why.isEmpty && reply.missing.isEmpty)
        #expect(reply.week == "2030-06-16" && reply.real == 40 && reply.levelDay == made.day)
        // On time is a little under its most: the clocks changed in March. Seven hours and the watch's ten minutes, and its heart rate asleep with one beat.
        let expected: [(BodyAge.Input, Double, Double)] = [
            (.sleep, 7.16, 0), (.onTime, 91.5, -3.3), (.steps, 9000, -0.2), (.easy, 210, -0.9), (.hard, 20.2, 0),
            (.lift, lifted, -1.2), (.resting, 51, -1.1), (.lean, 80, -0.0),
        ]
        #expect(reply.inputs.map(\.id) == BodyAge.Input.allCases)
        // This watch writes no VO2 max, so the level carries all of it, as a row of its own.
        let vo2 = try #require(reply.inputs.first { $0.id == .vo2max })
        #expect(vo2.half == nil && vo2.years == nil && near(reply.levelYears, -1.1, 0.101))
        for (input, value, years) in expected {
            let number = try #require(reply.inputs.first { $0.id == input })
            #expect(near(number.half, value, input == .onTime ? 0.11 : 0.01), "\(input)")
            // A row may be a tenth off its own rounding, so that the rows add up.
            #expect(near(number.years, years, 0.101), "\(input)")
            if input != .lean { #expect(near(number.month, value, input == .hard ? 5 : 11), "\(input)") }
        }
        let age = try #require(reply.age)
        #expect(near(age, 40 - 7.8, 0.15) && reply.diff == ((age - 40) * 10).rounded() / 10)
        #expect(near(reply.pace, 0.5, 0.05)) // 30 days are not whole weeks
        #expect(near(reply.monthAge, age, 0.3))
        // The rows on the screen add up to how far the age is from the real one.
        let rows = reply.inputs.compactMap(\.years) + [try #require(reply.levelYears)]
        #expect(near(rows.reduce(0, +), try #require(reply.diff), 0.001))
        // What the screen has to say is in the answer.
        let json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(reply)) as? [String: Any]
        #expect(json?["estimate"] as? Bool == true && json?["paceUnproven"] as? Bool == true)
    }

    @Test func itMovesOnSundaysOnceHealthIsRead() async throws {
        let person = Person()
        let folder = try await person.phone()
        let thursday = try reply(folder)
        #expect(try reply(folder, date(2, 23)) == thursday)
        // On the new Sunday the last read is still Thursday's.
        #expect(try reply(folder, date(3, 9)) == thursday)
        let early = try await person.phone(read: date(-4, 9))
        #expect(try reply(early, date(-4, 9)).week == "2030-06-16")
        #expect(try reply(early, date(-5, 9)).week == "2030-06-09")
    }

    /// The night of the Sunday counts at once, and its training and steps once the day is over.
    @Test func theSundayItselfIsInTheWindows() async throws {
        var person = Person()
        person.more = [(1, 12, 30, "Yoga", nil)]
        // Read on Sunday morning: 51 lifts and 25 Sundays in 179 days. Read after it: 26 Sundays in 180.
        let morning = try reply(try await person.phone(read: date(-4, 9)), date(-4, 9))
        let after = try reply(try await person.phone(read: date(-3, 9)), date(-3, 9))
        #expect(morning.week == "2030-06-16" && after.week == "2030-06-16")
        #expect(half(morning, .lift) == 119.1 && half(after, .lift) == 119.6)
        // Its night is in both: with the watch on since June 2 there are 15 nights, and that Sunday's is the last.
        person.worn = { $0 >= -18 }
        let nights = try reply(try await person.phone(read: date(-4, 9)), date(-4, 9))
        #expect(half(nights, .sleep) != nil && half(nights, .steps) == nil)
    }

    @Test func thePaceFollowsTheLastThirtyDays() async throws {
        var still = Person()
        still.worn = { $0 < -45 }
        // The watch has been off for six weeks: the 6 months hold, and nobody knows the last 30 days.
        let off = try reply(try await still.phone())
        #expect(off.age != nil && off.pace == nil)
        #expect(off.monthMissing == [.sleep, .onTime, .steps, .easy, .hard, .lift, .resting])
        #expect(off.inputs.first { $0.id == .sleep }?.month == nil)
    }

    @Test func liftingCountsOnceWhoeverLoggedIt() async throws {
        let both = try await Person().phone()
        #expect(half(try reply(both), .lift) == lifted)
        // In mTOR's log alone, as when it never reached Health.
        var person = Person()
        person.watchLifts = false
        let log = try await person.phone()
        #expect(half(try reply(log), .lift) == lifted)
        // A set ticked four hours late does not make it a lift of four hours.
        try change(log, person.file(level: made, late: 4))
        #expect(half(try reply(log), .lift) == lifted)
        // On the watch alone.
        try change(both, person.file(level: made, lifts: false))
        #expect(half(try reply(both), .lift) == lifted)
    }

    /// The watch's record has 25 of the 45 minutes, which is enough to stand for the session of mTOR's log.
    @Test func aLiftTheWatchRecordedOnlyPartOfIsCountedWhole() async throws {
        var person = Person()
        person.liftHeart = 130
        let whole = try reply(try await person.phone())
        person.watchLate = 20
        let part = try await person.phone()
        #expect(half(try reply(part), .lift) == lifted)
        // The first 20 minutes have their cardio too.
        let easy = half(try reply(part), .easy)
        #expect(near(half(whole, .easy), 300, 1) && easy == half(whole, .easy))
        // With no log there is only the record.
        try change(part, person.file(level: made, lifts: false))
        #expect(half(try reply(part), .lift) == 49.6)
    }

    /// The session began before midnight and the watch's record after it, so each is on another day.
    @Test func aLateWatchRecordPastMidnightCountsNoMinuteTwice() async throws {
        var person = Person()
        (person.liftHour, person.watchLate) = (23.75, 20)
        #expect(half(try reply(try await person.phone()), .lift) == lifted)
    }

    @Test func yogaAndBarreAreLiftingAndTennisIsNot() async throws {
        var person = Person()
        person.more = [(1, 12, 30, "Yoga", nil), (3, 12, 30, "Workout", "Barre"), (5, 12, 30, "Tennis", nil)]
        #expect(half(try reply(try await person.phone()), .lift) == 148.8)
    }

    @Test func aWorkoutStartedByMistakeOrNeverEndedIsNone() async throws {
        var person = Person()
        person.more = [(1, 12, 3, "Yoga", nil), (3, 9, 400, "Pilates", nil)]
        #expect(half(try reply(try await person.phone()), .lift) == lifted)
    }

    @Test func withNoBirthDateThereIsNoAgeAndAReason() async throws {
        let folder = try await Person().phone(born: BirthDate(why: .nothing))
        let refused = try reply(folder)
        #expect(refused.why == [.noBirthDate] && refused.ok)
        #expect((refused.age, refused.real, refused.diff, refused.pace) == (nil, nil, nil, nil))
        // His readings are still his, without years.
        #expect(half(refused, .steps) == 9000 && refused.inputs.allSatisfy { $0.years == nil && $0.target == nil })
        try BodyStore(folder: folder).keep(BirthDate(why: .notAsked))
        #expect(try reply(folder).why == [.birthDateNotRead])
        #expect(try reply(try await Person().phone(born: nil)).why == [.birthDateNotRead])
        // Born after today.
        try BodyStore(folder: folder).keep(BirthDate(day: "2031-01-01"))
        #expect(try reply(folder).why == [.noBirthDate])
    }

    @Test func theWatchsVO2MaxIsShownAndTheLevelIsTheDifference() async throws {
        var person = Person()
        person.vo2max = 41
        let folder = try await person.phone(person.file(level: made))
        let found = try reply(folder)
        let vo2 = try #require(found.inputs.first { $0.id == .vo2max })
        #expect((vo2.half, vo2.month) == (41, 41))
        // 41 takes 0.3 years at 40, and the level of 44 takes 1.2, so the level row takes the other 0.9.
        #expect(near(vo2.years, -0.3, 0.101) && near(found.levelYears, -0.9, 0.101))
        let rows = found.inputs.compactMap(\.years) + [try #require(found.levelYears)]
        #expect(near(rows.reduce(0, +), try #require(found.diff), 0.001))
        // The age the watch's own VO2 max gives is kept with a new level, to say what it moved.
        let level = try #require(
            try BodyAge.level(folder: folder, whoopAge: 33.3, day: key(-1), now: today, calendar: calendar).level)
        #expect(near(level.read, try #require(found.age) + 0.9, 0.15))
    }

    @Test func partsAddUpToTheirTotal() {
        #expect(BodyAge.tenths([-1.16, 0.56, 0.48, 0], adding: -0.1) == [-1.2, 0.6, 0.5, 0])
        #expect(BodyAge.tenths([0.04, 0.04, 0.04], adding: 0.1) == [0.1, 0, 0])
        #expect(BodyAge.tenths([-1.2, 0.3], adding: -0.9) == [-1.2, 0.3])
        #expect(BodyAge.tenths([1, 2], adding: 2.9) == [1, 1.9])
    }

    @Test func aTypedBirthDateCountsWhileHealthGivesNone() async throws {
        let person = Person()
        func typed(_ birth: String) throws -> Data {
            var file = try #require(
                try JSONSerialization.jsonObject(with: person.file(level: made)) as? [String: Any])
            file["profile"] = ["sex": "m", "birth": birth]
            return try JSONSerialization.data(withJSONObject: file)
        }
        let folder = try await person.phone(try typed("1990-06-16"), born: BirthDate(why: .nothing))
        let found = try reply(folder)
        #expect(found.why.isEmpty && found.real == 40 && found.age != nil)
        // Health's own date wins once it has one, and an empty field is none.
        try BodyStore(folder: folder).keep(BirthDate(day: "1985-06-16"))
        #expect(try reply(folder).real == 45)
        try BodyStore(folder: folder).keep(BirthDate(why: .nothing))
        try change(folder, try typed(""))
        #expect(try reply(folder).why == [.noBirthDate])
    }

    @Test func withNoLevelThereIsNoAge() async throws {
        let folder = try await Person().phone(Person().file())
        let without = try reply(folder)
        #expect(without.why == [.noLevel] && without.age == nil && without.missing == [.vo2max])
        #expect(half(without, .vo2max) == nil)
        // Nor with one that cannot be read. The rest of the file stands.
        try change(
            folder, Data(#"{"settings":{"unit":"kg","ageLevel":{"vo2max":"x"}},"body":{"2030-06-01":{"fat":25},"2030-06-02":null}}"#.utf8))
        let odd = try reply(folder)
        #expect(odd.why == [.noLevel] && half(odd, .lean) == 75)
    }

    @Test func whatIsMissingIsNamedAndNeverGuessed() async throws {
        // No scale: lean mass is named, and the age is there without it.
        let folder = try await Person().phone(Person().file(level: made, fat: nil))
        let thin = try reply(folder)
        #expect(thin.age != nil && thin.missing == [.lean] && thin.why.isEmpty)
        // Ten days with the watch on.
        var person = Person()
        person.worn = { $0 > -15 }
        let few = try reply(try await person.phone())
        #expect(few.age == nil && few.why == [.missingInputs])
        #expect(few.missing == [.sleep, .onTime, .steps, .easy, .hard, .lift, .resting])
        // How far it is, and the first Sunday an age can come on: 15 days are needed.
        let days = try #require(few.inputs.first { $0.id == .resting }).days
        #expect(few.leastDays == 15 && days > 5 && days < 15)
        // Sleep on time is furthest behind, and Sunday's night counts, so one more week of nights is enough.
        #expect(few.firstDay == "2030-06-23")
    }

    @Test func leanMassStandsInForBodyFat() throws {
        let own = try JSONDecoder().decode(
            BodyAge.Own.self,
            from: Data(#"{"weights":{"2030-06-01":80},"body":{"2030-06-01":{"lean":60},"2030-06-02":{"lean":61},"2030-06-03":{"fat":22}},"profile":{"sex":"f"}}"#.utf8))
        #expect(own.lean == ["2030-06-01": 75, "2030-06-03": 78] && own.sex == .f)
    }

    @Test func nothingReadYetOrMonthsStillToComeSaySo() async throws {
        let empty = FileManager.default.temporaryDirectory.appending(path: "age-\(UUID().uuidString)")
        #expect(try reply(empty).why.contains(.reading))
        // The first read has today's months in, and was cut off before the older ones.
        struct Cut: BodyStore.Source {
            struct Stop: Error {}
            func first(_ kind: BodyStore.Kind) async throws -> Date? { date(-330) }
            func heart(day: Range<Date>) async throws -> [BodyDays.Beat] { [] }
            func readings(days: [Range<Date>], nights: Range<Date>) async throws -> BodyDays.Readings {
                if days[0].lowerBound < date(-130) { throw Stop() }
                return try await Person().readings(days: days, nights: nights)
            }
        }
        let folder = FileManager.default.temporaryDirectory.appending(path: "age-\(UUID().uuidString)")
        await #expect(throws: Cut.Stop.self) {
            try await BodyStore(folder: folder).update(from: Cut(), now: today, calendar: calendar)
        }
        try BodyStore(folder: folder).keep(BirthDate(day: "1990-06-16"))
        try change(folder, Person().file(level: made))
        let partly = try reply(folder)
        #expect(partly.why == [.reading] && partly.age == nil)
        let level = try BodyAge.level(folder: folder, whoopAge: 38, day: key(-1), now: today, calendar: calendar)
        #expect(level.why == .reading && level.level == nil)
    }
}

@Suite struct BodyAgeLevelTests {
    private func level(_ folder: URL, _ age: Double, _ day: String, _ now: Date = today) throws -> BodyAge.LevelReply {
        try BodyAge.level(folder: folder, whoopAge: age, day: day, now: now, calendar: calendar)
    }

    @Test func aNewWhoopAgeSetsItOnTheWatchsOwnReadings() async throws {
        let person = Person()
        let folder = try await person.phone(person.file())
        let found = try #require(try level(folder, 33.3, key(-2)).level)
        #expect(found.day == "2030-06-16" && found.whoopAge == 33.3)
        try change(folder, person.file(level: found))
        #expect(try reply(folder).age == 33.3)
        // It can be set again, also from an earlier week, and the level before plays no part.
        let again = try #require(try level(folder, 34.9, "2030-05-15").level)
        #expect(again.day == "2030-05-12")
        #expect(near(found.vo2max - again.vo2max, 1.6 / settings.years.vo2maxMen, 0.4))
    }

    /// As after an update that changes a number of the rule: the VO2 max kept with the level is that of the rule before.
    @Test func aKeptLevelFollowsTheRuleAndTheAgeStays() async throws {
        let person = Person()
        func kept(_ day: String) throws -> Data {
            try person.file(level: BodyAge.Level(vo2max: 60, day: day, whoopAge: 33.3))
        }
        let folder = try await person.phone(kept("2030-06-16"))
        let same = try reply(folder)
        #expect(same.age == 33.3 && same.levelDay == "2030-06-16")
        // Set five weeks ago. He did the same in them, so the age is the same too.
        try change(folder, kept("2030-05-12"))
        #expect(near(try reply(folder).age, 33.3, 0.15))
        // Without the readings of its week, what was kept stands: 16 points over the one of `made`.
        try change(folder, kept(made.day))
        let old = try #require(try reply(folder).age)
        try change(folder, person.file(level: made))
        #expect(near(try reply(folder).age, old + 16 * settings.years.vo2maxMen, 0.11))
    }

    @Test func aMistakeSetsNothing() async throws {
        let folder = try await Person().phone()
        for day in ["2030-06-21", "2030-02-31", "June", ""] { #expect(try level(folder, 35, day).why == .badDay, "\(day)") }
        #expect(try level(folder, 353, key(-1)).why == .outOfRange)
        #expect(try level(folder, 3, key(-1)).why == .outOfRange)
        #expect(try level(folder, .nan, key(-1)).why == .outOfRange)
        // Before the watch had enough days.
        let early = try level(folder, 35, key(-325))
        #expect(early.why == .missingInputs && early.missing?.contains(.sleep) == true && early.ok)
        // Sunday's Whoop Age, and Health was last read on Thursday.
        #expect(try level(folder, 35, key(3), date(3, 9)).why == .reading)
        try BodyStore(folder: folder).keep(BirthDate(why: .nothing))
        #expect(try level(folder, 35, key(-1)).why == .noBirthDate)
    }
}

@Suite struct BirthDateTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "birth-\(UUID().uuidString)")
    private var store: BodyStore { BodyStore(folder: folder) }

    private func read(_ birth: Result<DateComponents?, MadeUpHealth.Broken>) async throws -> BirthDate? {
        let health = MadeUpHealth(calendar)
        health.birth = birth
        await HealthReads(health, calendar: calendar).updateBirthDate(in: store)
        return try store.birthDate()
    }

    @Test func itIsKeptUntilHealthGivesAnother() async throws {
        #expect(try store.birthDate() == nil)
        // A reason alone makes no folder on a phone with no readings.
        #expect(try await read(.success(nil)) == nil)
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        #expect(try await read(.failure(.init(failure: .notAsked))) == BirthDate(why: .notAsked))
        #expect(try await read(.success(.init(year: 1988, month: 2, day: 9))) == BirthDate(day: "1988-02-09"))
        // A locked phone, or a fault of Health, says nothing about it.
        #expect(try await read(.failure(.init(failure: .locked))) == BirthDate(day: "1988-02-09"))
        #expect(try await read(.failure(.init(failure: .other))) == BirthDate(day: "1988-02-09"))
        #expect(try await read(.success(.init(year: 1989, month: 2, day: 9))) == BirthDate(day: "1989-02-09"))
        // Taken away again.
        #expect(try await read(.success(nil)) == BirthDate(why: .nothing))
        #expect(try await read(.success(.init(month: 2, day: 9))) == BirthDate(why: .nothing))
        // It is with the body records, which are in no backup.
        #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path) == ["Body"])
    }

    @Test func theReadOfTheBodyRecordsBringsIt() async throws {
        let health = MadeUpHealth(calendar)
        health.birth = .success(.init(year: 1988, month: 2, day: 9))
        try await HealthReads(health, calendar: calendar).updateBody(in: folder, now: today, recent: {}, found: {})
        #expect(try store.birthDate()?.day == "1988-02-09")
    }

    @Test func anAgeIsInPartsOfAYear() {
        #expect(near(BirthDate(day: "1990-06-20").age(on: today, calendar), 40, 0.01))
        #expect(near(BirthDate(day: "1989-12-20").age(on: today, calendar), 40.5, 0.01))
        #expect(BirthDate(day: "x").age(on: today, calendar) == nil)
    }
}
