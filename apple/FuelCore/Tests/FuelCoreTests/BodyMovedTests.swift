import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is Thursday, June 20, 2030, and 32 days come before it: the 30 nights a pattern
// is from, and the two days that led to the first of them.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!
private let patterned = ["hrv", "resting", "breathing", "sleep"]

private func date(_ day: Int) -> Date { BodyDays.add(day, to: today, calendar) }
private func ms(_ day: Int, _ hour: Double) -> Double { date(day).timeIntervalSince1970 * 1000 + hour * 3_600_000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

/// Days that are all the same, to change. Load is 10, every night has 7:30 asleep and nothing is eaten.
private struct Made {
    var rows = (-32...0).map { day in
        var row = BodyScores.Row(k: key(day))
        (row.load, row.asleep, row.onTime) = (10, 7.5 * 3600, 80)
        (row.hrv, row.resting, row.breathing, row.sleep) = (50, 55, 14, 80)
        (row.bed, row.wake) = (ms(day, -1), ms(day, 7))
        return row
    }
    var records = (-32...0).map { BodyDays.Day(k: key($0)) }
    var log = HabitLog()

    mutating func change(_ day: Int, _ change: (inout BodyScores.Row) -> Void) { change(&rows[day + 32]) }
    mutating func eat(_ day: Int, at hour: Double) {
        log.food[key(day)] = [.init(slot: "Dinner", kcal: 800, protein: 40, at: ms(day, hour))]
    }
    mutating func set(_ id: String, _ day: Int, _ value: Double?) {
        change(day) {
            switch id {
            case "hrv": $0.hrv = value
            case "resting": $0.resting = value
            case "breathing": $0.breathing = value
            default: $0.sleep = value
            }
        }
    }
    /// The totals of a day by the hour, for steps and burn.
    mutating func hours(_ day: Int, _ hours: [Double]?) {
        let total = hours?.reduce(0, +)
        (records[day + 32].steps, records[day + 32].stepsByHour) = (total, hours)
        (records[day + 32].burn, records[day + 32].burnByHour) = (total, hours)
    }
    func reply(_ id: String, over: Bool = false, at hour: Int = 14, _ settings: ScoreSettings = settings) -> BodyMoved.Reply {
        BodyMoved.reply(
            rows, records, log, id: id, over: over, asOf: DateComponents(hour: hour, minute: 10), settings: settings,
            calendar: calendar)
    }
}

/// 125 days before day 0, each with its night: the 90 a late bedtime is counted from, the 30 the usual bedtime of the
/// first of them is the mean of, and what led to those. He falls asleep at 11:03 PM, and every `every` days `late`
/// minutes after 11:10 PM, which is then his usual to the minute: 12:30 AM. Day 0 is such a night.
private struct Nights {
    var rows = (-125...0).map { day in
        var row = BodyScores.Row(k: key(day))
        (row.load, row.asleep, row.onTime) = (10, 7.5 * 3600, 80)
        (row.hrv, row.resting, row.breathing, row.sleep) = (50, 55, 14, 80)
        return row
    }
    var records = (-125...0).map { BodyDays.Day(k: key($0)) }

    init(every: Int = 7, late: Double = 80) {
        for day in -125...0 { asleep(day, at: day % every == 0 ? -50 + late : -57) }
    }

    /// `minutes` from midnight of the day he woke.
    mutating func asleep(_ day: Int, at minutes: Double) {
        let bed = ms(day, minutes / 60)
        records[day + 125].night = .init(bed: bed, wake: ms(day, 7), inBed: 8 * 3600, asleep: 7.5 * 3600)
        (rows[day + 125].bed, rows[day + 125].wake) = (bed, ms(day, 7))
    }
    mutating func change(_ day: Int, _ change: (inout BodyScores.Row) -> Void) { change(&rows[day + 125]) }
    mutating func set(_ id: String, _ day: Int, _ value: Double?) {
        change(day) {
            switch id {
            case "hrv": $0.hrv = value
            case "resting": $0.resting = value
            case "breathing": $0.breathing = value
            default: $0.sleep = value
            }
        }
    }
    func reply(_ id: String, _ settings: ScoreSettings = settings) -> BodyMoved.Reply {
        BodyMoved.reply(
            rows, records, HabitLog(), id: id, over: false, asOf: DateComponents(hour: 14, minute: 10),
            settings: settings, calendar: calendar)
    }
}

/// Numbers that look like chance and are the same on every run (SplitMix64).
private struct Dice: RandomNumberGenerator {
    var state: UInt64
    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
    mutating func bell() -> Double {
        (-2 * log(Double.random(in: 1e-12..<1, using: &self))).squareRoot()
            * cos(2 * .pi * Double.random(in: 0..<1, using: &self))
    }
}

/// A month in which nothing has to do with anything. `keep` is how much of a night's distance from the usual the next
/// one keeps: 0 is a new throw each night, and at 0.5 good and bad nights come in rows. `habits` is the same for what
/// he did.
private func unrelated(_ dice: inout Dice, keep: Double, habits: Double) -> Made {
    var made = Made()
    func walk(_ dice: inout Dice, _ keep: Double) -> [Double] {
        var last = dice.bell()
        return (-32...0).map { _ in
            defer { last = keep * last + (1 - keep * keep).squareRoot() * dice.bell() }
            return last
        }
    }
    let readings = patterned.map { _ in walk(&dice, keep) }
    let (load, meal, asleep) = (walk(&dice, habits), walk(&dice, habits), walk(&dice, habits))
    for (i, day) in (-32...0).enumerated() {
        made.change(day) {
            $0.hrv = 50 + 8 * readings[0][i]
            $0.resting = 55 + 3 * readings[1][i]
            $0.breathing = 14 + 0.6 * readings[2][i]
            $0.sleep = min(100, (80 + 9 * readings[3][i]).rounded())
            $0.load = max(0, 11 + 3.5 * load[i])
            $0.asleep = (7 + 0.8 * asleep[i]) * 3600
        }
        made.eat(day, at: min(23.5, 20 + 1.2 * meal[i]))
    }
    return made
}

/// How many of 100 pages show a pattern, over the four readings and `months` made-up months.
private func falsePatterns(keep: Double, habits: Double, months: Int = 250, _ settings: ScoreSettings = settings)
    -> Double
{
    var dice = Dice(state: 7)
    var shown = 0
    for _ in 0..<months {
        let made = unrelated(&dice, keep: keep, habits: habits)
        shown += patterned.count { !made.reply($0, settings).rows.isEmpty }
    }
    return 100 * Double(shown) / Double(months * patterned.count)
}

@Suite struct BodyMovedTests {
    // MARK: The limits

    @Test func theLimitsAreTheOnesInTheDocs() {
        let moved = settings.moved
        #expect(moved.leastDays == 8 && moved.leastChanges == 1 && moved.mostRows == 3)
        #expect(moved.easyUnder == 2 && moved.hardDays == 2 && settings.week.hardLoad == 13)
        #expect(moved.mealBeforeHour == 20 && moved.shortNightHours == 7)
        #expect(moved.bedtimeDays == 90 && moved.lateBedtimeMinutes == 60 && moved.sameNightsShare == 0.6)
    }

    @Test func whereNothingIsRelatedFalsePatternsAreRare() {
        // Each night on its own, then good and bad nights in rows, then his habits in rows too.
        #expect(falsePatterns(keep: 0, habits: 0) < 1)
        #expect(falsePatterns(keep: 0.5, habits: 0) < 2)
        #expect(falsePatterns(keep: 0.5, habits: 0.5) < 3)
    }

    @Test func theLimitsAreWhatKeepsThemRare() {
        // The same months with 3 days a side and any gap: more than half the pages would claim something.
        var loose = settings
        (loose.moved.leastDays, loose.moved.leastChanges) = (3, 0)
        #expect(falsePatterns(keep: 0, habits: 0, months: 50, loose) > 50)
    }

    @Test(arguments: patterned) func aRealPatternIsStillFoundAmongTheChance(id: String) {
        // The last meal truly moves the reading, by two of its spreads. Otherwise the months are as above.
        var dice = Dice(state: 11)
        var found = 0
        var months = 0
        while months < 60 {
            var made = unrelated(&dice, keep: 0, habits: 0)
            for day in -31...0 where id != "breathing" {
                let early = made.log.food[key(day - 1)]![0].at! < ms(day - 1, 20)
                made.change(day) {
                    if early { $0.hrv! += 16; $0.resting! -= 6; $0.sleep! -= 18 }
                }
            }
            if id == "breathing" {
                for day in -30...0 where (1...2).contains(where: { made.rows[day + 32 - $0].load! >= 13 }) {
                    made.change(day) { $0.breathing! += 1.2 }
                }
                guard (1...2).contains(where: { made.rows[32 - $0].load! >= 13 }) else { continue }
            }
            months += 1
            if made.reply(id).rows.contains(where: { $0.id == (id == "breathing" ? "hardDays" : "meal") }) { found += 1 }
        }
        #expect(found > 45)
    }

    @Test func eightDaysOnEachSideAreEnoughAndSevenAreNot() {
        func made(_ early: Int) -> BodyMoved.Reply {
            var made = Made()
            for day in -31 ... -1 { made.eat(day, at: day >= -1 - early ? 19 : 21) }
            // Yesterday's meal led to the night shown, which is in no pattern.
            for day in -30...0 { made.set("hrv", day, day >= -early ? 60 : 50) }
            return made.reply("hrv")
        }
        #expect(made(8).rows.map(\.with) == [8] && made(8).rows.map(\.without) == [22])
        #expect(made(7).rows.isEmpty && made(7).title == "Nothing stands out.")
        #expect(made(22).rows.map(\.without) == [8])
        #expect(made(23).rows.isEmpty)
    }

    @Test func theGapHasToBeOverTheUsualChangeFromDayToDay() {
        // Up and down by 4 each day.
        #expect(BodyMoved.usualChange([50, 54, 50, 54], least: 3) == 4)
        // Only days that follow each other count: there are two changes here, not three.
        #expect(BodyMoved.usualChange([50, 54, nil, 50, 54], least: 3) == nil)
        // Good and bad days in rows: next to each other they differ by 8 once in 7, and any two by 8 in 16 of 28.
        #expect(abs(BodyMoved.usualChange([0, 0, 0, 0, 8, 8, 8, 8], least: 3)! - 8 * 16 / 28.0) < 1e-9)

        // The nights go up and down by 6 whatever he ate, so a gap of 5 is nothing and one of 9 is a pattern.
        func made(_ gap: Double) -> BodyMoved.Reply {
            var made = Made()
            for day in -31 ... -1 { made.eat(day, at: (day + 40) / 2 % 2 == 0 ? 19 : 21) }
            for day in -30...0 {
                let early = (day + 39) / 2 % 2 == 0
                made.set("hrv", day, 50 + (day % 2 == 0 ? 3 : -3) + (early ? gap : 0))
            }
            return made.reply("hrv")
        }
        #expect(made(5).title == "Nothing stands out.")
        #expect(made(12).rows.count == 1)
    }

    @Test func theNightShownIsNoReasonForItself() {
        var made = Made()
        for day in -31 ... -1 { made.eat(day, at: day % 2 == 0 ? 19 : 21) }
        made.set("hrv", 0, 500)
        #expect(made.reply("hrv").rows.isEmpty)
    }

    // MARK: A test for each reading

    /// Load by turns 6 and 12, so that the day before the night shown is an easy one and usual is about 9.
    private func easyDays(_ id: String, after easy: Double, after other: Double) -> Made {
        var made = Made()
        for day in -32 ... -1 { made.change(day) { $0.load = day % 3 == -1 ? 6 : 12 } }
        for day in -30...0 { made.set(id, day, (day - 1) % 3 == -1 ? easy : other) }
        return made
    }

    @Test func heartRateVariability() {
        let reply = easyDays("hrv", after: 62, after: 50).reply("hrv")
        #expect(reply.title == "An easy day yesterday is the likely reason.")
        #expect(reply.note == "A pattern from the 30 days before, not proof.")
        #expect(reply.rows.count == 1)
        let row = reply.rows[0]
        #expect(row.id == "load" && row.name == "Easy day yesterday")
        #expect(row.detail == "Load 6.0, usual 10.0. After days like it: 12 ms higher, 10 days against 20.")
        #expect(row.change == 12 && row.tone == "good" && row.with == 10 && row.without == 20)
        #expect(easyDays("hrv", after: 38, after: 50).reply("hrv").rows.map(\.tone) == ["look"])
    }

    @Test func restingHeartRate() {
        let reply = easyDays("resting", after: 50, after: 55).reply("resting", over: true)
        // On a day that is over it is not yesterday.
        #expect(reply.title == "An easy day the day before is the likely reason.")
        #expect(reply.rows.map(\.name) == ["Easy day the day before"])
        #expect(reply.rows[0].detail == "Load 6.0, usual 10.0. After days like it: 5 bpm lower, 10 days against 20.")
        #expect(reply.rows[0].change == -5 && reply.rows[0].tone == "good")

        // Apple's value for the day runs higher. The nights that only have that one are left out.
        var made = easyDays("resting", after: 50, after: 55)
        for day in -30 ... -28 { made.change(day) { ($0.resting, $0.restingDaily, $0.restingOfDay) = (90, true, 90) } }
        let row = made.reply("resting").rows.first
        #expect(row?.change == -5 && row?.with == 9 && row?.without == 18)
    }

    @Test func breathingRateLooksAtHardDaysBefore() {
        var made = Made()
        // Tuesday and Wednesday, the two days before, are hard, and so is every fifth day before them.
        let hard: Set = [-1, -2, -7, -12, -17, -22, -27, -32]
        for day in hard { made.change(day) { $0.load = 14.2 } }
        for day in -30...0 {
            made.set("breathing", day, hard.contains(day - 1) || hard.contains(day - 2) ? 14.9 : 14)
        }
        let reply = made.reply("breathing")
        #expect(reply.title == "Hard days on Tuesday and Wednesday are the likely reason.")
        #expect(reply.rows.map(\.name) == ["Hard days on Tuesday and Wednesday"])
        #expect(
            reply.rows[0].detail
                == "Load 14.2 and 14.2. After a hard day in the two days before: 0.9 a minute higher, "
                + "12 days against 18.")
        #expect(reply.rows[0].change == 0.9 && reply.rows[0].tone == "look")

        // An easy day is not held against it, however large the gap.
        #expect(easyDays("breathing", after: 16, after: 14).reply("breathing").rows.isEmpty)
        // A day with no Load may have been hard, so it says nothing about the two nights after it.
        made.change(-10) { $0.load = nil }
        #expect(made.reply("breathing").rows.map(\.without) == [16])
    }

    @Test func theLastMealAndTheHoursAsleep() {
        var made = Made()
        for day in -31 ... -1 { made.eat(day, at: day % 3 == -1 ? 19 + 2.0 / 3 : 21.5) }
        for day in -30...0 {
            let early = (day - 1) % 3 == -1
            made.change(day) {
                $0.asleep = (day % 3 == -1 ? 6 : 7.5) * 3600
                $0.hrv = early ? 62 : 50
            }
        }
        let reply = made.reply("hrv")
        #expect(reply.title == "An early last meal is the likely reason.")
        #expect(reply.rows.map(\.name) == ["Last meal at 7:40 PM"])
        #expect(reply.rows[0].detail == "After a last meal before 8 PM: 12 ms higher, 10 days against 20.")

        // A short night takes away, and the reading is under its usual.
        var short = Made()
        for day in -30...0 {
            short.change(day) { ($0.asleep, $0.hrv) = day % 3 == 0 ? (6.8 * 3600, 40) : (7.5 * 3600, 50) }
        }
        #expect(short.reply("hrv").title == "A short night is the likely reason.")
        #expect(
            short.reply("hrv").rows.map(\.detail)
                == ["6:48 asleep. On nights under 7 hours: 10 ms lower, 10 nights against 20."])
        // The same night with a high reading: it did not push that way, so it is no reason.
        short.set("hrv", 0, 60)
        #expect(short.reply("hrv").title == "Nothing here explains it." && short.reply("hrv").rows.count == 1)
        short.set("hrv", 0, 47)
        #expect(short.reply("hrv").title == "It is at your usual.")
    }

    @Test func aDayWrittenDownAfterEightHasNoLastMeal() {
        var made = Made()
        for day in -31 ... -1 { made.eat(day, at: day % 3 == -1 ? 19 : 21) }
        for day in -30...0 { made.set("hrv", day, (day - 1) % 3 == -1 ? 62 : 50) }
        /// Breakfast and dinner, both logged at the same time in the evening.
        func inOneGo(_ day: Int, at hour: Double) {
            made.log.food[key(day)] = ["Breakfast", "Dinner"].map {
                .init(slot: $0, kcal: 800, protein: 40, at: ms(day, hour))
            }
        }
        // One day that was early and one that was late are on neither side.
        inOneGo(-4, at: 20.5)
        inOneGo(-3, at: 20)
        #expect(
            made.reply("hrv").rows.map(\.detail) == ["After a last meal before 8 PM: 12 ms higher, 9 days against 19."])
        // Yesterday written down that way has no meal row, though the reading is low, as after a late meal.
        made.set("hrv", 0, 40)
        inOneGo(-1, at: 20.5)
        #expect(made.reply("hrv").rows.isEmpty)
    }

    @Test func aSnackAfterMidnightIsTheLastMealOfTheEveningBefore() {
        var made = Made()
        for day in -31 ... -1 { made.eat(day, at: day % 3 == -1 ? 19 : 21) }
        for day in -30...0 { made.set("hrv", day, (day - 1) % 3 == -1 ? 62 : 50) }
        made.set("hrv", 0, 40)
        // Dinner at 7 PM, then a snack at 12:20 AM, filed under today, which is still open.
        made.eat(-1, at: 19)
        made.log.logged[key(0)] = [.init(slot: "Snacks", kcal: 200, protein: 5, at: ms(0, 20.0 / 60))]
        let reply = made.reply("hrv")
        #expect(reply.title == "A late last meal is the likely reason.")
        #expect(reply.rows.map(\.name) == ["Last meal at 12:20 AM"])
        made.log.logged = [:]
        made.log.food[key(-1)]!.append(.init(slot: "Snacks", kcal: 200, protein: 5, at: ms(-1, 23 + 40.0 / 60)))
        #expect(made.reply("hrv").rows.map(\.name) == ["Last meal at 11:40 PM"])
    }

    @Test func twoReasonsOnTheSameDaysSaySo() {
        var made = easyDays("hrv", after: 62, after: 50)
        for day in -31 ... -1 { made.eat(day, at: day % 3 == -1 ? 19 : 21) }
        #expect(made.reply("hrv").rows.map(\.id) == ["load", "meal"])
        #expect(made.reply("hrv").rows.map(\.sameAs) == [nil, "Easy day yesterday"])
        made.eat(-10, at: 21)
        #expect(made.reply("hrv").rows.map(\.sameAs) == [nil, nil])
    }

    @Test func sleepIsNeverExplainedByAPartOfItself() {
        // Load is in the hours needed, and the hours asleep and the bedtime are in the score.
        var made = easyDays("sleep", after: 95, after: 70)
        for day in -30...0 {
            made.change(day) {
                let good = (day - 1) % 3 == -1
                $0.asleep = (good ? 8 : 6) * 3600
                $0.bed = ms(day, good ? -2 : 1)
            }
        }
        #expect(made.reply("sleep").rows.isEmpty && made.reply("sleep").title == "Nothing stands out.")
        for day in -31 ... -1 { made.eat(day, at: day % 3 == -1 ? 19 : 21) }
        let reply = made.reply("sleep")
        #expect(reply.rows.map(\.id) == ["meal"] && reply.title == "An early last meal is the likely reason.")
        #expect(reply.rows[0].detail == "After a last meal before 8 PM: 25 points higher, 10 days against 20.")
        // 4 points or more, as in "What helps, what hurts".
        for day in -30...0 { made.set("sleep", day, (day - 1) % 3 == -1 ? 83 : 80) }
        #expect(made.reply("sleep").rows.isEmpty)
        for day in -30...0 { made.set("sleep", day, (day - 1) % 3 == -1 ? 84 : 80) }
        #expect(made.reply("sleep").rows.map(\.change) == [4])
    }

    @Test func sleepOnTimeNamesTheNightsFurthestOff() {
        var made = Made()
        for day in -30 ... -7 { made.change(day) { $0.onTime = day % 2 == 0 ? 74 : 88 } }
        for (day, onTime) in zip(-6...0, [83.0, 80, 58, 68, 83, 82, 78]) { made.change(day) { $0.onTime = onTime } }
        made.change(-4) { ($0.bed, $0.wake) = (ms(-4, -0.2), ms(-4, 7.5)) }
        let reply = made.reply("onTime")
        #expect(reply.title == "Sunday and Monday pulled it down.")
        #expect(reply.rows.map(\.name) == ["To Sunday, Jun 16", "To Monday, Jun 17", "Last night"])
        #expect(reply.rows.map(\.value) == [58, 68, 78] && reply.rows.map(\.tone) == ["look", "look", nil])
        #expect(reply.rows[0].detail == "Bed 11:48 PM, up 7:30 AM.")
        #expect(reply.note?.contains("14 nights before") == true)

        made.change(0) { $0.onTime = 40 }
        #expect(made.reply("onTime").title == "Sunday, Monday and last night pulled it down.")
        // Three rows at most: of the earlier ones the two furthest off.
        made.change(-1) { $0.onTime = 50 }
        #expect(made.reply("onTime").rows.map(\.value) == [58, 50, 40])

        for day in -6...0 { made.change(day) { $0.onTime = 80 } }
        #expect(made.reply("onTime").title == "No night stands out." && made.reply("onTime").rows.isEmpty)
        made.change(0) { $0.onTime = nil }
        #expect(made.reply("onTime").title == nil)
    }

    /// 500 in each hour from 7 AM to 9 PM, and on every other day 20 more or less.
    private func usualHours(_ day: Int) -> [Double] {
        (0..<24).map { (7..<21).contains($0) ? 500 + Double(abs(day) % 3 - 1) * 20 : 0 }
    }

    @Test func stepsUseTheHoursOfTheDay() {
        var made = Made()
        for day in -30 ... -1 { made.hours(day, usualHours(day)) }
        var hours = (0..<24).map { (7..<14).contains($0) ? 500.0 : 0 }
        (hours[7], hours[8], hours[14]) = (2000, 1500, 90)
        for hour in 9..<12 { hours[hour] = 100 }
        made.hours(0, hours)
        made.change(0) {
            $0.workouts = [.init(name: "Walk", start: ms(0, 7.5), end: ms(0, 8.1))]
        }
        let reply = made.reply("steps")
        #expect(reply.rows.map(\.name) == ["7 to 9 AM", "9 AM to 12 PM"])
        #expect(
            reply.rows.map(\.detail)
                == ["Walk was in these hours. Your usual is 1,000.", "Your usual is 1,500."])
        #expect(reply.rows.map(\.value) == [3500, 300] && reply.rows.map(\.change) == [2500, -1200])
        #expect(reply.rows.map(\.tone) == ["good", "look"])
        #expect(reply.title == "7 to 9 AM put you ahead.")
        // The hour that is not over has 90 steps in 10 minutes. That is no quiet hour.
        #expect(reply.rows.allSatisfy { $0.to! <= 14 })
        // Once the day is over, the empty evening counts.
        #expect(made.reply("steps", over: true).title == "2 to 9 PM put you behind.")
    }

    @Test func burnHasNoGoodSide() {
        var made = Made()
        for day in -30 ... -1 { made.hours(day, usualHours(day).map { 60 + $0 / 5 }) }
        var hours = usualHours(-1).map { 60 + $0 / 5 }
        (hours[12], hours[13]) = (285, 285)
        made.hours(0, hours)
        made.change(0) {
            $0.workouts = [
                .init(name: "Traditional Strength Training", start: ms(0, 12.2), end: ms(0, 13.2), fuel: true),
                .init(name: "Walk", start: ms(0, 8), end: ms(0, 9)),
            ]
        }
        let reply = made.reply("burn")
        #expect(reply.title == "12 to 2 PM put you ahead.")
        #expect(reply.rows.map(\.detail) == ["Your mTOR workout was in these hours. Your usual is 320."])
        #expect(reply.rows.map(\.value) == [570] && reply.rows.map(\.tone) == [nil])
    }

    @Test func aWorkoutWithSetsIsMTORsWhoeverRecordedIt() {
        var made = Made()
        for day in -30 ... -1 { made.hours(day, usualHours(day).map { 60 + $0 / 5 }) }
        var hours = usualHours(-1).map { 60 + $0 / 5 }
        (hours[12], hours[13]) = (285, 285)
        made.hours(0, hours)
        made.change(0) {
            $0.workouts = [
                .init(name: "Traditional Strength Training", sets: 18, start: ms(0, 12.2), end: ms(0, 13.2))
            ]
        }
        #expect(
            made.reply("burn").rows.map(\.detail) == ["Your mTOR workout was in these hours. Your usual is 320."])
    }

    @Test func anOrdinaryDayOfStepsHasNoRow() {
        var made = Made()
        for day in -30...0 { made.hours(day, usualHours(day)) }
        #expect(made.reply("steps").title == "Nothing stands out." && made.reply("steps").note == nil)
        for day in -30 ... -8 { made.hours(day, nil) }
        #expect(made.reply("steps").title == "Too few days to compare yet.")
        made.hours(0, nil)
        #expect(made.reply("steps").title == nil)
    }

    @Test(arguments: ["wrist", "vo2max", "weight", "asleep"]) func theOthersHaveNoSuchCard(id: String) {
        let reply = Made().reply(id)
        #expect(reply.ok && reply.title == nil && reply.rows.isEmpty)
    }

    // MARK: When something is missing

    @Test(arguments: patterned) func withoutTheReadingThereIsNoCard(id: String) {
        var made = Made()
        made.set(id, 0, nil)
        #expect(made.reply(id).title == nil)
        // With it, and too few nights before.
        made.set(id, 0, 50)
        for day in -30 ... -15 { made.set(id, day, nil) }
        #expect(made.reply(id).title == "Too few days to compare yet.")
    }

    @Test func daysThatAreNotKnownAreOnNeitherSide() {
        var made = easyDays("hrv", after: 62, after: 50)
        made.change(-10) { $0.load = nil }
        made.set("hrv", -20, nil)
        let row = made.reply("hrv").rows[0]
        #expect(row.with! + row.without! == 28)
        // Yesterday with no Load, or an ordinary one, is no reason.
        made.change(-1) { $0.load = nil }
        #expect(made.reply("hrv").rows.isEmpty)
        made.change(-1) { $0.load = 10 }
        #expect(made.reply("hrv").rows.isEmpty)
    }

    // MARK: A late bedtime

    @Test func aLateBedtimeIsHeldAgainstTheNinetyDaysBefore() {
        // Asleep at 12:30 AM every seventh night, and after a hard day every ninth to seventh night.
        var made = Nights()
        for day in -125 ... -1 where hard(day) { made.change(day) { $0.load = 14.5 } }
        for day in -125...0 { made.change(day) { $0.hrv = 50 - (day % 7 == 0 ? 7 : 0) - (hard(day - 1) ? 5 : 0) } }
        let reply = made.reply("hrv")
        #expect(reply.title == "A late bedtime is the likely reason.")
        #expect(reply.rows.map(\.id) == ["bedtime", "load"])
        #expect(reply.rows.map(\.name) == ["Asleep at 12:30 AM", "Hard day yesterday"])
        #expect(
            reply.rows[0].detail
                == "1:20 after your usual of 11:10 PM. On nights over 60 minutes after your usual: 7 ms lower, "
                + "12 nights against 78.")
        #expect(reply.rows[0].change == -7 && reply.rows[0].tone == "look")
        #expect(reply.rows[0].with == 12 && reply.rows[0].without == 78)
        // The other row keeps its 30 days.
        #expect(reply.rows[1].change == -5 && reply.rows[1].with == 10 && reply.rows[1].without == 20)
        #expect(reply.rows.allSatisfy { $0.sameAs == nil && $0.mostlyAs == nil })
        #expect(
            reply.note == "Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.")

        // Alone, it says its own days.
        var alone = Nights()
        for day in -125...0 where day % 7 == 0 { alone.change(day) { $0.hrv = 43 } }
        #expect(alone.reply("hrv").rows.map(\.id) == ["bedtime"])
        #expect(alone.reply("hrv").note == "A pattern from the 90 days before, not proof.")
        // Breathing and Sleep have no such row.
        for id in ["breathing", "sleep"] {
            for day in -125...0 where day % 7 == 0 { alone.set(id, day, id == "sleep" ? 60 : 16) }
            #expect(alone.reply(id).rows.allSatisfy { $0.id != "bedtime" }, "\(id)")
        }
    }

    /// Three days in nine.
    private func hard(_ day: Int) -> Bool { (-2...0).contains(day % 9) }

    @Test func neverARowForAnEarlyNightOrAnOrdinaryOne() {
        var made = Nights()
        for day in -125...0 where day % 7 == 0 { made.change(day) { $0.hrv = 43 } }
        #expect(made.reply("hrv").rows.map(\.id) == ["bedtime"])
        // An hour after his usual of 11:10 PM is not over an hour.
        made.asleep(0, at: 11)
        #expect(made.reply("hrv").rows.map(\.name) == ["Asleep at 12:11 AM"])
        made.asleep(0, at: 10)
        #expect(made.reply("hrv").title == "Nothing stands out." && made.reply("hrv").rows.isEmpty)
        // Two hours early, with early nights that read low before it.
        var early = Nights(late: -120)
        for day in -125...0 where day % 7 == 0 { early.change(day) { $0.hrv = 43 } }
        #expect(early.reply("hrv").title == "Nothing stands out." && early.reply("hrv").rows.isEmpty)
        // With no night in the records, nothing is known of the bedtime.
        made.records[125].night = nil
        #expect(made.reply("hrv").rows.isEmpty)
    }

    @Test func underEightLateNightsInNinetyDaysThereIsNoRow() {
        func made(every days: Int) -> BodyMoved.Reply {
            var made = Nights(every: days)
            for day in -125...0 where day % days == 0 { made.change(day) { $0.hrv = 43 } }
            return made.reply("hrv")
        }
        #expect(made(every: 11).rows.map(\.with) == [8])
        let seven = made(every: 12)
        #expect(seven.rows.isEmpty && seven.title == "Nothing stands out." && seven.note == nil)
    }

    @Test func theBedtimeRowHasItsOwnUsualChange() {
        // Late nights read 3 ms lower. From night to night the reading changes by 6.
        var made = Nights()
        for day in -125...0 { made.change(day) { $0.hrv = (day % 2 == 0 ? 53 : 47) - (day % 7 == 0 ? 3 : 0) } }
        #expect(made.reply("hrv").rows.isEmpty)
        // It was quiet in the last 30 days only: the 90 still say a gap of 3 is no more than any night does.
        for day in -30...0 { made.change(day) { $0.hrv = 50 - (day % 7 == 0 ? 3 : 0) } }
        #expect(made.reply("hrv").rows.isEmpty)
        for day in -125 ... -31 { made.change(day) { $0.hrv = 50 - (day % 7 == 0 ? 3 : 0) } }
        #expect(made.reply("hrv").rows.map(\.change) == [-3])
    }

    /// Late nights are short ones, and `more` nights of the last 30 are short and not late.
    private func lateAndShort(_ more: [Int]) -> Nights {
        var made = Nights()
        for day in -125...0 where day % 7 == 0 { made.change(day) { ($0.asleep, $0.resting) = (6.25 * 3600, 59) } }
        for day in more { made.change(day) { ($0.asleep, $0.resting) = (6.5 * 3600, 58) } }
        return made
    }

    @Test func lateAndShortNightsThatAreMostlyTheSameSaySo() {
        // 12 late nights in 90, all short, and 5 more short ones: 12 of 17.
        let reply = lateAndShort(Array(-12 ... -8)).reply("resting")
        #expect(reply.title == "A late bedtime or a short night is the likely reason.")
        #expect(reply.rows.map(\.name) == ["Asleep at 12:30 AM", "A short night"])
        #expect(reply.rows.map(\.change) == [4, 3] && reply.rows.map(\.tone) == ["look", "look"])
        #expect(reply.rows.map(\.mostlyAs) == [nil, "Asleep at 12:30 AM"])
        #expect(reply.rows.map(\.sameAs) == [nil, nil])
        #expect(reply.rows[1].detail == "6:15 asleep. On nights under 7 hours: 3 bpm higher, 9 nights against 21.")

        // 12 of 20 is 6 in 10. 12 of 21 is not.
        let six = lateAndShort(Array(-12 ... -8) + [-19, -18, -17]).reply("resting")
        #expect(six.rows.map(\.mostlyAs) == [nil, "Asleep at 12:30 AM"])
        let under = lateAndShort(Array(-12 ... -8) + [-20, -19, -18, -17]).reply("resting")
        #expect(under.rows.map(\.id) == ["bedtime", "asleep"] && under.rows.map(\.mostlyAs) == [nil, nil])
        #expect(under.title == "A late bedtime is the likely reason.")
        var settings = settings
        settings.moved.sameNightsShare = 0.5
        #expect(lateAndShort(Array(-12 ... -8) + [-20, -19, -18, -17]).reply("resting", settings).rows[1].mostlyAs != nil)

        // The reading went the other way: neither is a reason, and the lower row still says they are the same nights.
        var low = lateAndShort(Array(-12 ... -8))
        low.set("resting", 0, 50)
        #expect(low.reply("resting").title == "Nothing here explains it.")
        #expect(low.reply("resting").rows.map(\.mostlyAs) == [nil, "Asleep at 12:30 AM"])
    }

    @Test func aLateButFullNightIsNotMarkedAsTheSameNights() {
        // The late nights before were short ones, 12 of 17. Last night was late, and 7:30 long.
        var made = lateAndShort(Array(-12 ... -8))
        made.change(0) { $0.asleep = 7.5 * 3600 }
        let reply = made.reply("resting")
        #expect(reply.rows.map(\.name) == ["Asleep at 12:30 AM", "A full night"])
        #expect(reply.rows.allSatisfy { $0.mostlyAs == nil && $0.sameAs == nil })
        #expect(reply.title == "A late bedtime is the likely reason.")
        // At 6:59 it is a short one again.
        made.change(0) { $0.asleep = 7 * 3600 - 60 }
        #expect(made.reply("resting").rows.map(\.mostlyAs) == [nil, "Asleep at 12:30 AM"])
        #expect(made.reply("resting").title == "A late bedtime or a short night is the likely reason.")
    }

    @Test func theTitleNamesBothOnlyWhenOneOfThemIsTheFirstRow() {
        // An easy day before moves it more than either.
        var made = Nights()
        for day in -125...0 where day % 7 == 0 { made.change(day) { ($0.asleep, $0.resting) = (6.25 * 3600, 63) } }
        for day in -12 ... -8 { made.change(day) { ($0.asleep, $0.resting) = (6.5 * 3600, 61) } }
        for day in -125 ... -1 where easy(day) { made.change(day) { $0.load = 6 } }
        for day in -125...0 where easy(day - 1) { made.change(day) { $0.resting = ($0.resting ?? 55) + 10 } }
        let reply = made.reply("resting")
        #expect(reply.rows.map(\.id) == ["load", "asleep", "bedtime"])
        #expect(reply.title == "An easy day yesterday is the likely reason.")
        // Here the short night has the larger gap, so the bedtime is the lower of the two and says it.
        #expect(reply.rows.map(\.mostlyAs) == [nil, nil, "A short night"])
    }

    private func easy(_ day: Int) -> Bool { (-3 ... -1).contains(day % 9) }

    // MARK: From the records

    @Test func itIsWorkedOutFromTheRecordsAndTheLog() throws {
        // Good nights after an early meal, from the records the phone keeps and mTOR's own file.
        let days = (-125...0).map { n in
            var day = BodyDays.Day(k: key(n))
            let early = (n - 1) % 3 == 0
            day.night = .init(bed: ms(n, -1), wake: ms(n, 7), inBed: 8 * 3600, asleep: 7.5 * 3600)
            (day.hrv, day.hrvReadings, day.breathing) = (early ? 62 : 50, 80, 14)
            return day
        }
        let entries = (-31 ... -1).map { n in
            #""\#(key(n))":{"complete":true,"entries":[{"slot":"Dinner","kcal":800,"p":40,"at":\#(Int(ms(n, n % 3 == 0 ? 19 : 21)))}]}"#
        }
        let data = Data("{\"log\":{\(entries.joined(separator: ","))}}".utf8)
        func reply(_ day: Int, log: HabitLog) -> BodyMoved.Reply {
            BodyMoved.reply(
                days, TrainingLog(age: 40), log, id: "hrv", day: date(day), readUntil: nil,
                now: Date(timeIntervalSince1970: ms(0, 12) / 1000), settings: settings, calendar: calendar)
        }
        let log = try HabitLog(data, groups: settings.habits.muscleGroups)
        // June 19: the meal of the 18th was at 9 PM.
        let shown = reply(-1, log: log)
        #expect(shown.k == "2030-06-19" && shown.title == "A late last meal is the likely reason.")
        #expect(shown.rows.map(\.name) == ["Last meal at 9:00 PM"] && shown.rows.map(\.change) == [-12])
        #expect(reply(0, log: HabitLog()).title == "Nothing stands out.")
    }

    @Test func theRecordsGoBackFarEnoughForALateBedtime() {
        // Every seventh night he is asleep at 12:30 AM and it reads low. 30 days hold 4 such nights, 90 hold 12.
        let days = (-250...0).map { n in
            var day = BodyDays.Day(k: key(n))
            let late = n % 7 == 0
            day.night = .init(bed: ms(n, late ? 0.5 : -57.0 / 60), wake: ms(n, 7), inBed: 8 * 3600, asleep: 7.5 * 3600)
            (day.hrv, day.hrvReadings, day.breathing) = (late ? 43 : 50, 80, late ? 16 : 14)
            return day
        }
        func reply(_ id: String, _ day: Int) -> BodyMoved.Reply {
            BodyMoved.reply(
                days, TrainingLog(age: 40), HabitLog(), id: id, day: date(day), readUntil: nil,
                now: Date(timeIntervalSince1970: ms(0, 12) / 1000), settings: settings, calendar: calendar)
        }
        let shown = reply("hrv", 0)
        #expect(shown.title == "A late bedtime is the likely reason.")
        #expect(shown.rows.map(\.name) == ["Asleep at 12:30 AM"])
        #expect(shown.rows.map(\.detail) == [
            "1:20 after your usual of 11:10 PM. On nights over 60 minutes after your usual: 7 ms lower, 12 nights against 78."
        ])
        #expect(reply("hrv", -1).title == "Nothing stands out.")
        #expect(reply("breathing", 0).title == "Nothing stands out.")
    }

    @Test func theFilesOfThePhoneAreEnough() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "moved-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        // Nothing read from Health yet.
        let reply = try BodyMoved.reply(folder: folder, id: "hrv", day: "2030-06-20", now: today, calendar: calendar)
        #expect(reply == BodyMoved.Reply(ok: true, id: "hrv", k: "2030-06-20"))
        #expect(try !BodyMoved.reply(folder: folder, id: "mood", day: "2030-06-20", calendar: calendar).ok)
        #expect(try !BodyMoved.reply(folder: folder, id: "hrv", day: "today", calendar: calendar).ok)
    }
}
