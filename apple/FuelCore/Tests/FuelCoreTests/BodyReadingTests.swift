import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is Thursday, June 20, 2030, and 330 days come before it.
private let newYork = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let tokyo = HealthDays.calendar(TimeZone(identifier: "Asia/Tokyo")!)
private let settings = try! ScoreSettings.bundled()
private let today = newYork.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0, in calendar: Calendar = newYork) -> Date {
    let noon = HealthDays.start(of: HealthDays.key(BodyDays.add(day, to: today, newYork), newYork), calendar: calendar)!
    return noon.addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), newYork) }
private func keys(_ days: ClosedRange<Int>) -> [String] { days.map(key) }

/// Up and down around a middle, so there is a range.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = .init(
        bed: ms(day, -1 + move * 0.25), wake: ms(day, 7), inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 6, 80, 55 - move * 3)
    (record.breathing, record.wrist) = (14 + move * 0.3, 34.5 + move * 0.1)
    // 1,000 steps and 100 kcal in each hour from 8 to 18, and a little more or less by the day.
    let each = 1000 + move * 100
    let hours = (0..<24).map { (8..<18).contains($0) ? each : 0 }
    (record.steps, record.stepsByHour) = (each * 10, hours)
    (record.burn, record.burnByHour) = (each, hours.map { $0 / 10 })
    if abs(day) % 3 == 0 { record.vo2max = 45 + Double(abs(day) % 2) * 0.4 }
    return record
}

private func weights(_ days: ClosedRange<Int>) -> [String: Double] {
    Dictionary(uniqueKeysWithValues: days.map { (key($0), 80 + Double(abs($0) % 3) * 0.2) })
}

/// Nothing was read that day.
private func empty(_ record: inout BodyDays.Day) { record = BodyDays.Day(k: record.k) }

private struct Made {
    var days: [BodyDays.Day]
    var log: TrainingLog

    init(nights: Int = 330, _ change: (Int, inout BodyDays.Day) -> Void = { _, _ in }) {
        days = (-nights...0).map { n in
            var day = usualDay(n)
            change(n, &day)
            return day
        }
        log = TrainingLog(age: 40, weights: weights(-nights...0))
    }

    func reading(
        _ id: String, _ day: Int = 0, now: Date? = nil, readUntil: Date? = nil, in calendar: Calendar = newYork
    ) -> BodyReading.Reply {
        BodyReading.reply(
            days, log, id: id, day: date(day, in: calendar), readUntil: readUntil ?? date(0, 12, in: calendar),
            now: now ?? date(0, 12, in: calendar), settings: settings, calendar: calendar)
    }

    func tile(
        _ id: String, _ day: Int = 0, now: Date? = nil, readUntil: Date? = nil, in calendar: Calendar = newYork
    ) -> BodyScreen.Number {
        BodyScreen.reply(
            days, log, day: date(day, in: calendar), readUntil: readUntil ?? date(0, 12, in: calendar),
            now: now ?? date(0, 12, in: calendar), settings: settings, calendar: calendar
        ).numbers.first { $0.id == id }!
    }
}

private let full = Made()

/// Weight has no chart, and VO2 max no week.
private let charted = BodyReading.ids.filter { $0 != "weight" }

@Suite struct BodyReadingTests {
    @Test(arguments: BodyReading.ids)
    func aFullSixMonths(_ id: String) {
        // The day before today, which is over, so that steps and burn have their whole day.
        let reply = full.reading(id, -1)
        #expect(reply.ok && reply.id == id && reply.k == key(-1))
        #expect(reply.now?.value != nil && reply.now?.usual != nil && reply.nights == nil)
        #expect(reply.now == full.tile(id, -1))
        guard id != "weight" else {
            #expect(reply.week == nil && reply.month == nil && reply.half == nil)
            #expect(reply.low == nil && reply.high == nil && reply.last7 == nil && reply.last30 == nil)
            return
        }
        #expect(reply.month?.marks.map(\.k) == keys(-30 ... -1))
        if id == "vo2max" {
            #expect(reply.week == nil && reply.low == nil && reply.high == nil)
            #expect(reply.last7 == nil && reply.last30 == nil)
            // June 19 and the five calendar months before it, each from its first day.
            #expect(reply.half?.marks.map(\.k).map { $0.prefix(7) } == ["2030-01", "2030-02", "2030-03", "2030-04", "2030-05", "2030-06"])
            #expect(reply.half?.marks.first?.k == "2030-01-01" && reply.half?.marks.last?.to == key(-1))
            #expect(reply.half?.marks.allSatisfy { $0.value != nil } == true)
            return
        }
        #expect(reply.week?.marks.map(\.k) == keys(-7 ... -1))
        #expect(reply.week?.marks.allSatisfy { $0.value != nil && $0.soFar == nil } == true)
        #expect(reply.month?.marks.suffix(7) == reply.week?.marks[...])
        let half = reply.half!.marks
        #expect(half.count == 26 && half.first?.k == key(-182) && half.last?.k == key(-7) && half.last?.to == key(-1))
        #expect(half.allSatisfy { $0.value != nil })
        #expect(reply.low! <= reply.high!)
        #expect(reply.last7?.value != nil && reply.last7?.diff != nil)
        #expect(reply.last30?.value != nil && reply.last30?.diff != nil)
        for span in [reply.week, reply.month, reply.half] { #expect(span?.title.hasSuffix(".") == true) }
    }

    @Test(arguments: charted)
    func aMissingDayIsAGapAndNeverZero(_ id: String) {
        // Day -3, and the whole of one 7 day mean of the 6 months.
        let made = Made { n, day in
            if n == -3 || (-20 ... -14).contains(n) { empty(&day) }
        }
        let reply = made.reading(id)
        let month = reply.month!.marks
        #expect(month.first { $0.k == key(-3) }!.value == nil)
        #expect(month.filter { $0.k >= key(-20) && $0.k <= key(-14) }.allSatisfy { $0.value == nil })
        #expect(month.allSatisfy { $0.value != 0 })
        if id != "vo2max" {
            #expect(reply.week?.marks.first { $0.k == key(-3) }?.value == nil)
            let half = reply.half!.marks
            #expect(half[23].k == key(-20) && half[23].value == nil && half[22].value != nil && half[24].value != nil)
        }
        #expect(reply.now == made.tile(id))
    }

    @Test func aMissingWeighInIsNoNumberAndNotPartOfTheUsual() {
        var made = Made()
        made.log.weights[key(0)] = nil
        for n in -20 ... -11 { made.log.weights[key(n)] = nil }
        let reply = made.reading("weight")
        #expect(reply.now?.value == nil && reply.now == made.tile("weight"))
        #expect(reply.now!.usual! >= 80 && reply.now!.usual! <= 80.4)
    }

    @Test(arguments: BodyReading.ids)
    func tooFewNights(_ id: String) {
        // VO2 max and weight make a usual from 2 readings, the others from 7 nights.
        let two = id == "vo2max" || id == "weight"
        let made = Made(nights: two ? 0 : 3)
        let reply = made.reading(id)
        #expect(reply.now?.usual == nil && reply.now?.diff == nil && reply.now == made.tile(id))
        // Sleep on time needs 3 nights before a night counts, so none of these 4 has it.
        #expect(reply.nightsNeeded == (two ? 2 : 7))
        #expect(reply.nights == (two || id == "onTime" ? 0 : 3))
        #expect(reply.low == nil && reply.high == nil && reply.full == nil)
        #expect(reply.last30 == nil && reply.last7?.diff == nil)
        if id == "weight" {
            #expect(reply.week == nil && reply.month == nil && reply.half == nil)
        } else if id == "onTime" {
            #expect(reply.week?.title == "One night so far.")
        } else if id == "vo2max" {
            #expect(reply.month?.title == "One reading in these 30 days.")
        } else {
            let each = id == "steps" || id == "burn" ? "days" : "nights"
            // Today is not full yet for steps and burn.
            let so = id == "steps" || id == "burn" ? "Three" : "Four"
            #expect(reply.week?.title == "\(so) \(each) so far.")
        }
    }

    @Test(arguments: BodyReading.ids)
    func aTimeZoneChangeKeepsEveryDay(_ id: String) {
        let reply = full.reading(id, -1, in: tokyo)
        #expect(reply.k == key(-1) && reply.now == full.tile(id, -1, in: tokyo))
        guard id != "weight" else { return }
        #expect(reply.month?.marks.map(\.k) == keys(-30 ... -1))
        #expect(reply.month?.marks.map(\.value) == full.reading(id, -1).month?.marks.map(\.value) || id == "onTime")
        if id != "vo2max" {
            // Clocks in New York changed in these 6 months, and in Tokyo never.
            #expect(reply.half?.marks.map(\.k) == full.reading(id, -1).half?.marks.map(\.k))
        }
    }

    @Test(arguments: BodyReading.ids)
    func theTileAndItsPageGiveTheSameUsualAndChip(_ id: String) {
        // Readings that move, so that the usual and the chip differ by the day.
        let made = Made { n, day in
            let step = Double((n * 7) % 13)
            day.hrv = 50 + step
            day.resting = 55 - step / 3
            day.breathing = 14 + step / 20
            day.wrist = 34.5 + step / 15
            day.night?.asleep = (7 + step / 20) * 3600
            day.night?.bed = ms(n, -1 + step / 10)
            day.stepsByHour = day.stepsByHour?.map { $0 + step * 10 }
            day.burnByHour = day.burnByHour?.map { $0 + step }
            day.vo2max = n % 4 == 0 ? 45 + step / 10 : nil
            if n == -2 { empty(&day) }
        }
        for day in [0, -1, -2, -40, -200] {
            let reply = made.reading(id, day, readUntil: date(0, 9.5))
            let tile = made.tile(id, day, readUntil: date(0, 9.5))
            #expect(reply.now == tile, "day \(day)")
        }
    }

    @Test(arguments: charted.filter { $0 != "vo2max" }, [1, 2])
    func sixMonthsWithTooFewForAWeeklyMeanSaysSo(_ id: String, _ readings: Int) {
        let grows = id == "steps" || id == "burn"
        // Today is not full yet for steps and burn, and sleep on time needs 3 nights before the first that counts.
        let nights = grows ? readings : id == "onTime" ? readings + 2 : readings - 1
        let half = Made(nights: nights).reading(id).half!
        #expect(half.marks.allSatisfy { $0.value == nil })
        #expect(half.title == "Too few \(grows ? "days" : "nights") for a weekly mean yet.")
    }

    @Test func theLastDaysAreSetAgainstTheTimeBefore() {
        let made = Made { n, day in
            day.hrv = n > -7 ? 44 : n > -30 ? 52 : 50
        }
        let reply = made.reading("hrv")
        // The usual is of the 30 days before: 6 of 44, then 23 of 52 and one of 50.
        #expect(reply.now?.usual == 50 && reply.now?.value == 44)
        #expect(reply.last7?.value == 44 && reply.last7?.usual == 50 && reply.last7?.diff == -6)
        #expect(reply.last7?.tone == "look")
        // 7 of 44 and 23 of 52 are 50, as were the 30 before.
        #expect(reply.last30?.value == 50 && reply.last30?.usual == 50 && reply.last30?.diff == 0)
    }

    @Test func stepsOfADayNotOverCountFullDaysAndKeepTheTile() {
        let made = Made { n, day in
            if n == 0 { (day.steps, day.stepsByHour) = (3900, (0..<24).map { (8..<12).contains($0) ? 975 : 0 }) }
        }
        let reply = made.reading("steps", now: date(0, 15), readUntil: date(0, 12.5))
        #expect(reply.now == made.tile("steps", now: date(0, 15), readUntil: date(0, 12.5)))
        // The tile's usual is by the same time of day, and the page's chart and range are of full days.
        #expect(reply.now?.usual == 4500 && reply.full == 10_000)
        #expect(reply.low == 9000 && reply.high == 11_000)
        let week = reply.week!.marks
        #expect(week.last?.value == 3900 && week.last?.soFar == true && week.dropLast().allSatisfy { $0.soFar == nil })
        // The 6 full days, and the last 30 full ones.
        #expect(reply.last7?.value == 10_000 && reply.last7?.diff == 0)
        #expect(reply.last30?.value == 10_000 && reply.last30?.usual == 10_000)
        #expect(reply.half?.marks.last?.value == 10_000)
        #expect(reply.week?.title == "Under your usual on 2 of the last 6 days.")
    }

    @Test func wristTemperatureHasTheBandThatNeverShowsANotice() {
        let reply = full.reading("wrist")
        #expect(reply.now?.usual == 34.5 && reply.low == 34.0 && reply.high == 35.0)
    }

    @Test func vo2MaxCountsItsReadingsAndNamesTheOneBefore() {
        let made = Made { n, day in
            day.vo2max = [-2: 46.2, -20: 45.8, -40: 45.0, -200: 44][n]
        }
        let reply = made.reading("vo2max")
        #expect(reply.now?.value == 46.2 && reply.now?.measured == key(-2) && reply.now?.usual == nil)
        #expect(reply.nights == 1 && reply.nightsNeeded == 2)
        // The reading of 200 days ago is in no month of the 6.
        #expect(reply.count == 3 && reply.before == .init(k: key(-20), value: 45.8))
        // May's mean is 45.4, and the months before it are gaps.
        #expect(reply.half?.marks.map(\.value) == [nil, nil, nil, nil, 45.4, 46.2])
        #expect(reply.half?.title == "Up 0.8 since May.")
        #expect(reply.month?.title == "Up 0.4 since May 31.")
    }

    @Test func restingHeartRateNeverMixesApplesWithOneFromSleep() {
        // The last 10 nights have a steady heart rate asleep, the ones before only Apple's value for the day.
        let made = Made { n, day in
            guard n > -10 else { return }
            day.night!.sleeping = [.init(start: ms(n, 0), end: ms(n, 6))]
            day.heart = .init(minute: Array(60..<120), bpm: Array(repeating: 48, count: 60))
        }
        let month = made.reading("resting").month!.marks
        #expect(month.suffix(10).allSatisfy { $0.value == 48 })
        #expect(month.dropLast(10).allSatisfy { $0.value == nil })
    }

    @Test func aDayWithNoReadingKeepsTheUsualAndTheDaysBefore() {
        let made = Made { n, day in
            if n == 0 { empty(&day) }
        }
        let reply = made.reading("hrv")
        #expect(reply.now?.value == nil && reply.now?.usual == 50 && reply.low != nil)
        #expect(reply.week?.title == "No reading today. The six days before are below.")
        #expect(made.reading("asleep").week?.title == "No night to add. The six nights before are below.")
    }

    @Test func nothingInSixMonthsLeavesOnlyTheTile() {
        let made = Made { _, day in day.hrv = nil }
        let reply = made.reading("hrv")
        #expect(reply.ok && reply.now?.value == nil)
        #expect(reply.week == nil && reply.month == nil && reply.half == nil && reply.last7 == nil)
    }

    @Test func thePageIsReadFromTheFilesAndAnUnknownReadingIsRefused() throws {
        let folder = URL.temporaryDirectory.appending(path: "reading-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        for (month, days) in Dictionary(grouping: full.days, by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        for id in BodyReading.ids {
            let reply = try BodyReading.reply(folder: folder, id: id, day: key(-1), now: date(0, 12), calendar: newYork)
            let tile = try BodyScreen.reply(folder: folder, day: key(-1), now: date(0, 12), calendar: newYork)
            #expect(reply.ok && reply.now == tile.numbers.first { $0.id == id })
        }
        #expect(try !BodyReading.reply(folder: folder, id: "mood", day: key(0), calendar: newYork).ok)
        #expect(try !BodyReading.reply(folder: folder, id: "hrv", day: "not a day", calendar: newYork).ok)
    }

    @Test func burnIsSaidAtRestAndFromMoving() {
        let made = Made { _, day in day.active = 400 }
        let burn = made.reading("burn", -1)
        #expect(burn.moving == 400 && burn.rest == burn.now!.value! - 400)
        // No active calories kept, more of them than the whole, or another reading: neither part.
        #expect(full.reading("burn", -1).rest == nil && full.reading("burn", -1).moving == nil)
        #expect(Made { _, day in day.active = 90_000 }.reading("burn", -1).rest == nil)
        #expect(made.reading("steps", -1).moving == nil)
    }

    // MARK: By the clock

    /// Every day the same: 100 steps in each hour from 8 to 18, and today 500 in each from 8 to 13 and 200 in 14.
    private func halfADay(_ change: (Int, inout BodyDays.Day) -> Void = { _, _ in }) -> Made {
        Made { n, day in
            var hours = (0..<24).map { (8..<18).contains($0) ? 100.0 : 0 }
            if n == 0 { hours = (0..<24).map { (8..<14).contains($0) ? 500 : $0 == 14 ? 200 : 0 } }
            let total = hours.reduce(0, +)
            (day.steps, day.stepsByHour, day.burn, day.burnByHour) = (total, hours, total / 10, hours.map { $0 / 10 })
            change(n, &day)
        }
    }

    /// The usual line at `minute`, as the page draws it: straight from one hour to the next.
    private func usual(_ clock: BodyReading.Clock, at minute: Int) -> Double {
        let (hour, part) = (minute / 60, Double(minute % 60) / 60)
        let line = clock.usual!
        return line[hour] + (line[min(hour + 1, 24)] - line[hour]) * part
    }

    @Test func todayStopsAtTheLastReadAndEndsInTheTilesNumber() throws {
        let read = date(0, 14.5)
        let reply = halfADay().reading("steps", now: read, readUntil: read)
        let clock = try #require(reply.clock)
        #expect(clock.upTo == 870)
        let line = try #require(clock.line)
        #expect(line.map(\.at) == Array(stride(from: 0, through: 840, by: 60)) + [870])
        #expect(line.map(\.value) == [0, 0, 0, 0, 0, 0, 0, 0, 0, 500, 1000, 1500, 2000, 2500, 3000, 3200])
        #expect(line.last?.value == reply.now?.value)
        // The usual line: the whole day, and at the last read the tile's own usual.
        #expect(clock.usual?.count == 25 && clock.usual?.last == reply.full && reply.full == 1000)
        #expect(usual(clock, at: 870) == reply.now?.usual && reply.now?.usual == 650)
        #expect(usual(clock, at: 8 * 60) == 0 && usual(clock, at: 9 * 60) == 100)
    }

    @Test func burnIsDrawnFromItsOwnHours() throws {
        let made = halfADay()
        let reply = made.reading("burn", now: date(0, 14.5), readUntil: date(0, 14.5))
        let clock = try #require(reply.clock)
        #expect(clock.line?.last == .init(at: 870, value: 320) && reply.now?.value == 320)
        #expect(clock.usual?.last == 100 && reply.full == 100)
        // Only steps and burn grow through the day.
        for id in BodyReading.ids where id != "steps" && id != "burn" {
            #expect(made.reading(id).clock == nil, "\(id)")
        }
    }

    @Test func aPastDayIsTheWholeDay() throws {
        let reply = halfADay().reading("steps", -1)
        let clock = try #require(reply.clock)
        #expect(clock.upTo == 1440)
        #expect(clock.line?.map(\.at) == Array(stride(from: 0, through: 1440, by: 60)))
        #expect(clock.line?.last?.value == 1000 && reply.now?.value == 1000)
        #expect(clock.usual?.last == 1000 && reply.now?.usual == 1000)
    }

    @Test func aGapIsNotPartOfTheUsualAndNeverZero() throws {
        // Three days with nothing read, and one with a total and no hours.
        let gap = halfADay { n, day in
            if (-3 ... -1).contains(n) { empty(&day) }
            if n == -4 { day.stepsByHour = nil }
        }
        let clock = try #require(gap.reading("steps").clock)
        #expect(clock.usual?.last == 1000 && clock.usual?[9] == 100)

        // Nothing read today: no line for today, and the usual one still shows.
        let reply = halfADay { n, day in if n == 0 { empty(&day) } }.reading("steps")
        #expect(reply.now?.value == nil && reply.clock?.line == nil)
        #expect(reply.clock?.usual?.last == 1000 && reply.clock?.upTo == 720)

        // A total with no hours cannot be drawn by the clock.
        let flat = halfADay { n, day in if n == 0 { day.stepsByHour = nil } }
        #expect(flat.reading("steps").clock?.line == nil)
    }

    @Test func aShortHistoryHasNoUsualLineAndSaysHowManyAreIn() throws {
        let six = Made(nights: 6).reading("steps")
        #expect(six.clock?.usual == nil && six.clock?.line?.last?.value == six.now?.value)
        #expect(six.nights == 6 && six.nightsNeeded == 7)
        let seven = Made(nights: 7).reading("steps")
        #expect(seven.clock?.usual?.count == 25 && seven.nights == nil)
        // Seven days with a total and only six with hours: no usual by the time of day, and no line for one.
        let thin = Made(nights: 7) { n, day in if n == -1 { day.stepsByHour = nil } }.reading("steps")
        #expect(thin.clock?.usual == nil && thin.nights == 6)
    }

    @Test func aTimeZoneChangeKeepsTheLineInsideTheDay() throws {
        // Records kept by one clock and read by another: the usual is at the same time on the clock.
        let noon = date(0, 12, in: tokyo)
        let reply = full.reading("steps", now: noon, readUntil: noon, in: tokyo)
        let clock = try #require(reply.clock)
        #expect(clock.upTo == 720 && usual(clock, at: 720) == reply.now?.usual)

        // Flown west: today's hours are still by the old clock, so some lie after the new time of day.
        let read = date(0, 11 + 1.0 / 6)
        let west = halfADay().reading("steps", now: read, readUntil: read)
        let line = try #require(west.clock?.line)
        #expect(west.clock?.upTo == 670 && line.last == .init(at: 670, value: 3200))
        #expect(line.map(\.at) == line.map(\.at).sorted() && line.map(\.value) == line.map(\.value).sorted())
    }

    @Test func theSameStepsFallInOtherHoursInAnotherTimeZone() {
        var read = BodyDays.Readings()
        // 09:00 to 10:00 in New York is 22:00 to 23:00 the same day in Tokyo.
        read.steps = [date(0, 9): 800]
        let range = date(-1)..<date(2)
        let home = BodyDays.days(read, in: range, calendar: newYork)
        let away = BodyDays.days(read, in: range, calendar: tokyo)
        #expect(home.map { $0.stepsByHour?.firstIndex(of: 800) } == [9])
        #expect(away.map { $0.stepsByHour?.firstIndex(of: 800) } == [22])
    }

    @Test func theRoundingOfTheHoursNeverTakesTheLinePastTheDay() throws {
        // Six hours of 1 where the day adds up to 3, as rounding each hour by itself can do.
        let made = halfADay { n, day in
            if n == 0 { (day.steps, day.stepsByHour) = (3, (0..<24).map { (8..<14).contains($0) ? 1 : 0 }) }
        }
        let read = date(0, 20)
        let line = try #require(made.reading("steps", now: read, readUntil: read).clock?.line)
        #expect(line.allSatisfy { $0.value <= 3 } && line.last?.value == 3)
    }

    // MARK: The titles, on the made-up numbers of the pictures in `docs/today-pages/`

    private func title(
        _ id: String, _ values: [Double?], usual: Double?, range: (Double, Double)? = nil,
        _ span: BodyWeek.Span = .week, over: Bool = false, soFar: Bool = false
    ) -> String {
        let marks = values.indices.map { i in
            BodyReading.Mark(
                k: key((i + 1 - values.count) * (span == .half ? 7 : 1) - (span == .half ? 6 : 0)), value: values[i],
                soFar: soFar && i == values.count - 1 ? true : nil)
        }
        return BodyReading.Finding(
            id: id, usual: usual, low: range?.0, high: range?.1, over: over, calendar: newYork
        ).title(span, marks)
    }

    @Test func theFindingsOfThePictures() {
        #expect(
            title("hrv", [58, 56, 50, 46, 55, 61, 62], usual: 58, range: (53, 64))
                == "Back above your usual after a low of 46 ms on Monday.")
        #expect(
            title("resting", [52, 53, 55, 57, 54, 52, 51], usual: 52, range: (50, 54))
                == "Back down to 51 bpm after a high of 57 on Monday.")
        #expect(
            title("breathing", [14.0, 14.2, 14.3, 14.4, 14.2, 14.1, 14.1], usual: 14.1, range: (13.8, 14.5))
                == "Level all week, between 14.0 and 14.4.")
        #expect(
            title("onTime", [83, 80, 58, 68, 83, 82, 78], usual: 81, range: (74, 88))
                == "Furthest off on Sunday, at 58%.")
        #expect(
            title("wrist", [36.3, 36.2, 36.4, 36.5, 36.3, 36.2, 36.4], usual: 36.3, range: (35.8, 36.8))
                == "Level all week, between 36.2 and 36.5 °C.")
        #expect(
            title("burn", [2600, 2900, 3050, 2300, 2400, 2800, 1600], usual: 2640, range: (2480, 2820), soFar: true)
                == "Highest on Sunday, at 3,050 kcal.")
        #expect(
            title("steps", [11_600, 12_300, 11_800, 6200, 7900, 10_400, 8420], usual: 11_200, range: (9300, 12_600), soFar: true)
                == "Under your usual on 3 of the last 6 days.")
        #expect(
            title("hrv", [58, 56, 50, 46, 55, 61, nil], usual: 58, range: (53, 64))
                == "No reading today. The six days before are below.")
        #expect(title("hrv", [nil, nil, nil, nil, 55, 61, 62], usual: nil) == "Three nights so far.")
    }

    @Test func aUsualOutsideTheNormalRangeIsNeverCalledWhatItIsNot() {
        // Below the range: no night was under the usual, so there is nothing to be back from.
        #expect(
            title("onTime", [91, 80, 91, 91, 91, 91, 84], usual: 78, range: (90, 92))
                == "Furthest off on Saturday, at 80%.")
        // A night under both is something to be back from.
        #expect(
            title("hrv", [61, 50, 61, 61, 61, 61, 61], usual: 56, range: (60, 62))
                == "Back above your usual after a low of 50 ms on Saturday.")
        // Above the range: the highest is named, not the one furthest from the usual.
        #expect(
            title("resting", [51, 51, 53, 51, 55, 51, 51], usual: 56, range: (50, 52))
                == "Highest on Tuesday, at 55 bpm.")
        #expect(
            title("hrv", [51, 47, 51, 49, 51, 51, 51], usual: 56, range: (50, 52))
                == "Lowest on Saturday, at 47 ms.")
    }

    @Test func stepsWithAGapAreNotCalledTheLastDays() {
        #expect(
            title("steps", [11_600, nil, 11_800, 6200, nil, 10_400], usual: 11_200, range: (9300, 12_600))
                == "Under your usual on 2 of 4 days with a reading.")
        #expect(
            title("steps", [11_600, nil, 12_300], usual: 11_200, range: (9300, 12_600))
                == "No day under your usual among the 2 days with a reading.")
    }

    @Test func theOtherWaysATitleGoes() {
        // Low and still low, high where high is good, and a past day.
        #expect(
            title("hrv", [58, 56, 55, 57, 58, 56, 40], usual: 58, range: (53, 64))
                == "Lowest today, at 40 ms.")
        #expect(
            title("hrv", [58, 56, 55, 57, 70, 56, 58], usual: 58, range: (53, 64))
                == "Highest on Tuesday, at 70 ms.")
        #expect(
            title("hrv", [58, 56, 55, 57, 58, 56, nil], usual: 58, range: (53, 64), over: true)
                == "No reading that day. The six days before are below.")
        #expect(
            title("hrv", [nil, 56, nil, 57, 58, 56, nil], usual: 58, range: (53, 64))
                == "No reading today. Four of the six days before are below.")
        #expect(title("asleep", [27_000, 27_000, 27_000, 27_000, 27_000, 27_000, 27_000], usual: 27_000, range: (26_000, 28_000))
            == "Level all week, at 7:30.")
        // Under the usual on some days, and on none.
        #expect(
            title("steps", [11_600, 12_300, 11_800, 6200, 7900, 10_400], usual: 11_200, range: (9300, 12_600))
                == "Under your usual on 3 of the last 6 days.")
        #expect(
            title("steps", [11_600, 12_300], usual: 11_200, range: (9300, 12_600))
                == "No day under your usual in the last 2 days.")
        // Over a month the way it went comes first.
        #expect(
            title("hrv", Array(repeating: 50, count: 10) + Array(repeating: 55, count: 10) + Array(repeating: 62, count: 10),
                usual: 55, range: (50, 62), .month)
                == "Up from about 50 to about 62 ms since May 22.")
        #expect(
            title("resting", Array(repeating: 55, count: 13) + Array(repeating: 49, count: 13), usual: 52,
                range: (50, 54), .half)
                == "Down from about 55 to about 49 bpm since Dec 21.")
        #expect(
            title("hrv", [58, 58, 58, 46] + Array(repeating: 58, count: 26), usual: 58, range: (53, 64), .month)
                == "Lowest on May 25, at 46 ms.")
        #expect(title("hrv", [nil, nil], usual: 58) == "No reading in these 7 days.")
        #expect(title("steps", [nil, nil], usual: 9000, .month) == "No full day in these 30 days yet.")
        // Worn for months, then not for one: there is no usual to hold the weeks against.
        #expect(
            title("hrv", Array(repeating: 58, count: 20) + [nil, nil], usual: nil, .half)
                == "No usual yet. Too few of the last 30 days have a reading.")
    }
}
