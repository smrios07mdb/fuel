import Foundation
import Testing

@testable import FuelCore

// Whole reads of a made-up Apple Health, from the question to the record. Every number here is made up.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let (watch, iPhone) = (MadeUpHealth.watch, MadeUpHealth.iPhone)

private func at(_ day: String, _ hour: Int = 0, _ minute: Int = 0) -> Date {
    HealthDays.start(of: day, calendar: calendar)!.addingTimeInterval(Double(hour * 3600 + minute * 60))
}

private func add(_ count: Int, _ day: String) -> Date { BodyDays.add(count, to: at(day), calendar) }

private func one(_ start: Date, _ value: Double, minutes: Double = 1, _ source: String = watch) -> MadeUpHealth.Sample {
    .init(start: start, end: start.addingTimeInterval(minutes * 60), value: value, source: source)
}

/// Each of these days has steps, energy, heart rate, a night and a workout, on the watch.
private func made(_ from: String, _ count: Int) -> MadeUpHealth {
    let health = MadeUpHealth(calendar)
    var held = MadeUpHealth.Held()
    for i in 0..<count {
        let day = add(i, from)
        func at(_ hour: Double) -> Date { day.addingTimeInterval(hour * 3600) }
        held.totals[.steps, default: []] += [one(at(10), 3000 + Double(i)), one(at(15), 1000)]
        held.totals[.active, default: []].append(one(at(10), 400, minutes: 60))
        held.totals[.basal, default: []].append(one(at(10), 100, minutes: 60))
        held.totals[.heart, default: []] += [one(at(3), 50 + Double(i % 5)), one(at(10), 90)]
        held.samples[.hrv, default: []] += [one(at(2), 60), one(at(12), 40)]
        held.samples[.resting, default: []].append(one(at(8), 55))
        held.samples[.oxygen, default: []].append(one(at(2), 0.97))
        held.samples[.weight, default: []].append(one(at(7), 80, minutes: 0, "com.example.scale"))
        held.samples[.fat, default: []].append(one(at(7), 0.18, minutes: 0, "com.example.scale"))
        held.sleep.append(.init(start: at(-1), end: at(6), stage: .core, source: watch))
        held.sessions.append(
            .init(
                workout: .init(
                    start: at(17), end: at(18), name: "Running", seconds: 3600, kcal: 300, source: watch),
                rated: [4, 6]))
    }
    health.held = held
    return health
}

private func reads(_ health: MadeUpHealth) -> HealthReads<MadeUpHealth> { HealthReads(health, calendar: calendar) }

/// A folder with no body records yet.
private func noRecords() -> URL { FileManager.default.temporaryDirectory.appending(path: "page-\(UUID().uuidString)") }

private func records(_ health: MadeUpHealth, _ from: String, _ to: String) async throws -> [BodyDays.Day] {
    let days = at(from)..<at(to)
    let read = try await reads(health).readings(
        days: DayZones(calendar).days(in: days).map(\.time), nights: BodyDays.nights(for: days, calendar: calendar))
    return BodyDays.days(read, in: days, calendar: calendar)
}

/// The page's read after a flight, with the midnights the body records keep. Every number here is made up.
@Suite struct PageReadAfterAFlightTests {
    /// The first day read, and the days: seven at home, the day of the flight and two away.
    private static let since = "2030-12-22"
    private static let days = (22...31).map { "2030-12-\($0)" }

    /// On the clock in New York, on a day the clocks stay as they are.
    private func time(_ day: String, _ hour: Double) -> Date { at(day).addingTimeInterval(hour * 3600) }

    /// A weigh-in, a dance class and some active energy on one day, at this time on the clock of this zone.
    private func add(_ n: Int, at hour: Double, _ zone: Calendar, to held: inout MadeUpHealth.Held) {
        let start = HealthDays.start(of: Self.days[n], calendar: zone)!.addingTimeInterval(hour * 3600)
        held.samples[.weight, default: []].append(one(start, 70 + Double(n), minutes: 0, "com.example.scale"))
        held.totals[.active, default: []].append(one(start, 100 + Double(n), minutes: 30))
        held.totals[.basal, default: []].append(one(start, 50, minutes: 30))
        held.sessions.append(
            .init(
                workout: .init(
                    start: start, end: start.addingTimeInterval(3600), name: "Dance", seconds: 3600, kcal: 200,
                    source: "com.example.dance")))
    }

    /// What opening mTOR does there and then: the page's read, and after it the body records.
    private func open(_ held: MadeUpHealth.Held, _ zone: Calendar, _ now: Date, _ folder: URL) async throws
        -> HealthDays.Reply
    {
        let health = MadeUpHealth(zone)
        health.held = held
        let reads = HealthReads(health, calendar: zone)
        let reply = await reads.page(since: Self.since, in: folder, now: now)
        try await reads.updateBody(in: folder, now: now, recent: {}, found: {})
        // Once the move is in the records, the same read again.
        #expect(await reads.page(since: Self.since, in: folder, now: now) == reply)
        return reply
    }

    /// Each day has its own weigh-in and its own one class, and its own burn once it is over.
    private func expect(_ reply: HealthDays.Reply, days: Int, finished: Int, _ comment: Comment) {
        let kg = Dictionary(reply.days.compactMap { day in day.kg.map { (day.k, $0) } }) { first, _ in first }
        let active = Dictionary(reply.days.compactMap { day in day.active.map { (day.k, $0) } }) { first, _ in first }
        func each(_ count: Int, _ base: Double) -> [String: Double] {
            Dictionary(uniqueKeysWithValues: (0..<count).map { (Self.days[$0], base + Double($0)) })
        }
        #expect(kg == each(days, 70), comment)
        #expect(active == each(finished, 100), comment)
        #expect(reply.workouts.map(\.day) == Array(Self.days.prefix(days)), comment)
    }

    /// East, his readings are in the evening, which is the next day in Madrid. West, they are just after midnight,
    /// which is the day before in Los Angeles. Away it is the other way round, for the return.
    @Test(arguments: [("Europe/Madrid", 21.0, 1.0 / 3), ("America/Los_Angeles", 1.0 / 3, 21.5)])
    func eachReadingStaysOnItsDay(_ zone: String, _ atHome: Double, _ there: Double) async throws {
        let away = HealthDays.calendar(TimeZone(identifier: zone)!)
        let folder = noRecords()
        defer { try? FileManager.default.removeItem(at: folder) }
        var held = MadeUpHealth.Held()
        for n in 0..<7 { add(n, at: atHome, calendar, to: &held) }
        let before = try await open(held, calendar, at("2030-12-28", 23), folder)
        expect(before, days: 7, finished: 6, "at home")
        // The day of the flight, then a day after it.
        add(7, at: 12, calendar, to: &held)
        add(8, at: there, away, to: &held)
        func clock(_ day: String, _ hour: Double) -> Date {
            HealthDays.start(of: day, calendar: away)!.addingTimeInterval(hour * 3600)
        }
        expect(try await open(held, away, clock("2030-12-30", 23), folder), days: 9, finished: 8, "landed")
        add(9, at: there, away, to: &held)
        expect(try await open(held, away, clock("2030-12-31", 23), folder), days: 10, finished: 9, "away")
        // Home again.
        let home = try await open(held, calendar, at("2031-01-02", 12), folder)
        expect(home, days: 10, finished: 10, "home again")
        #expect(home.days.prefix(6) == before.days.prefix(6))
    }

    /// From Madrid, mTOR is first opened at 8 PM in New York on the 28th, when Madrid has the 29th. The evening's
    /// reading is on the 28th all the same, and the next morning's on the 29th. The last read in Madrid was at 2 PM on
    /// the 28th there, or at 12:30 AM on the 29th, which is 6:30 PM in New York.
    @Test(arguments: [8, 18.5]) func aLateLandingWestKeepsTheEveningOnItsDate(_ lastRead: Double) async throws {
        let madrid = HealthDays.calendar(TimeZone(identifier: "Europe/Madrid")!)
        let folder = noRecords()
        defer { try? FileManager.default.removeItem(at: folder) }
        var held = MadeUpHealth.Held()
        for n in 0..<6 { add(n, at: 9, madrid, to: &held) }
        _ = try await open(held, madrid, time("2030-12-28", lastRead), folder)
        add(6, at: 19.75, calendar, to: &held)
        expect(try await open(held, calendar, at("2030-12-28", 20), folder), days: 7, finished: 6, "that evening")
        add(7, at: 7, calendar, to: &held)
        expect(try await open(held, calendar, at("2030-12-29", 9), folder), days: 8, finished: 7, "next morning")
    }

    /// The read at 12:30 AM in Madrid began a day with a class at 12:15, which is 6:15 PM in New York. After landing,
    /// that day is still to come, and the class is once in the records, on the day before. Also over the new year, when
    /// the two days are in two files.
    @Test(arguments: [("2030-12-28", "2030-12-29"), ("2030-12-31", "2031-01-01")])
    func aDayTakenBackLeavesNoRecord(_ evening: String, _ begun: String) async throws {
        let madrid = HealthDays.calendar(TimeZone(identifier: "Europe/Madrid")!)
        let folder = noRecords()
        defer { try? FileManager.default.removeItem(at: folder) }
        var held = MadeUpHealth.Held()
        func dance(_ day: String, _ hour: Double) {
            let start = time(day, hour)
            held.sessions.append(
                .init(
                    workout: .init(
                        start: start, end: start.addingTimeInterval(600), name: "Dance", seconds: 600, kcal: 50,
                        source: "com.example.dance")))
        }
        /// The day of each class in the records, and each day that has a record.
        func records() throws -> (classes: [String], days: [String]) {
            let days = try BodyStore(folder: folder).days(from: Self.since, through: "2031-01-02")
            return (days.flatMap { day in day.workouts.map { _ in day.k } }, days.map(\.k))
        }
        dance(evening, 3)
        dance(evening, 18.25)
        _ = try await open(held, madrid, time(evening, 18.5), folder)
        #expect(try records().classes == [evening, begun])

        _ = try await open(held, calendar, at(evening, 20), folder)
        #expect(try records().classes == [evening, evening])
        #expect(try records().days.last == evening)

        dance(begun, 7)
        _ = try await open(held, calendar, at(begun, 9), folder)
        #expect(try records().classes == [evening, evening, begun])
    }

    /// The records are read again after an update of the app, or when a month of them does not open. The trip's days
    /// keep their midnights through it.
    @Test(arguments: [true, false]) func readingTheRecordsAgainKeepsTheDaysOfATrip(_ updated: Bool) async throws {
        let madrid = HealthDays.calendar(TimeZone(identifier: "Europe/Madrid")!)
        let folder = noRecords()
        defer { try? FileManager.default.removeItem(at: folder) }
        var held = MadeUpHealth.Held()
        for n in 0..<7 { add(n, at: 21, calendar, to: &held) }
        _ = try await open(held, calendar, at("2030-12-28", 23), folder)
        add(8, at: 1.0 / 3, madrid, to: &held)
        _ = try await open(held, madrid, at("2030-12-30", 23), folder)
        let before = try await open(held, calendar, at("2031-01-02", 12), folder)

        let health = MadeUpHealth(calendar)
        health.held = held
        let reads = HealthReads(health, calendar: calendar)
        func update() async throws {
            try await reads.updateBody(in: folder, now: at("2031-01-02", 13), recent: {}, found: {})
        }
        if updated {
            let file = folder.appending(path: "Body/read.json")
            var state = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
            state["version"] = 5
            try JSONSerialization.data(withJSONObject: state).write(to: file)
        } else {
            try Data("not json".utf8).write(to: folder.appending(path: "Body/2030-12.json"))
            await #expect(throws: DecodingError.self) { try await update() }
        }
        let store = BodyStore(folder: folder)
        #expect(try store.updating())
        #expect(await reads.page(since: Self.since, in: folder, now: at("2031-01-02", 13)) == before)
        try await update()
        #expect(try !store.updating())
        #expect(await reads.page(since: Self.since, in: folder, now: at("2031-01-02", 13)) == before)
        #expect(try store.days(from: Self.since, through: "2030-12-31").map(\.k) == before.workouts.map(\.day))
    }

    /// Also over the night the clocks go forward.
    @Test func withNoFlightItAsksAndReadsAsBefore() async throws {
        let folder = noRecords()
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = made("2030-03-07", 6)
        func page(_ folder: URL) async -> HealthDays.Reply {
            health.forget()
            return await reads(health).page(since: "2030-03-08", in: folder, now: at("2030-03-13", 12))
        }
        let fresh = await page(noRecords())
        try await reads(health).updateBody(in: folder, now: at("2030-03-12", 22), recent: {}, found: {})
        #expect(await page(folder) == fresh)
        // Active energy and resting energy by the day, and the watch's hours.
        #expect(health.totalsAsked.map(\.interval) == [86400, 86400, 3600])
        #expect(Set(health.totalsAsked.map(\.time)) == [at("2030-03-08")..<at("2030-03-14")])
    }
}

@Suite struct PageReadTests {
    private func page(_ health: MadeUpHealth, since: String = "2030-01-10", now: Date = at("2030-01-15", 12)) async
        -> HealthDays.Reply
    {
        await reads(health).page(since: since, in: noRecords(), now: now)
    }

    @Test func eachDayHasItsBurnItsWeightAndItsWorkout() async {
        let health = made("2030-01-08", 7)
        let reply = await page(health)
        #expect(reply.ok && health.asks == 1)
        #expect(reply.days.map(\.k) == (10...14).map { "2030-01-\($0)" })
        for day in reply.days {
            #expect(day.active == 400 && day.resting == 100 && day.watchHours == 1)
            // 0.18 in Health is 18 percent here.
            #expect(day.kg == 80 && day.fat == 18)
        }
        #expect(reply.workouts.count == 5 && reply.workouts.allSatisfy { $0.min == 60 && $0.kcal == 300 })
    }

    @Test func restingEnergyIsApplesAndWatchHoursAreTheWatchs() async {
        let health = made("2030-01-14", 1)
        health.held.totals[.basal]!.append(one(at("2030-01-14", 11), 900, "com.example.scale"))
        health.held.totals[.active]!.append(one(at("2030-01-14", 20), 50, iPhone))
        let day = await page(health).days.first
        #expect(day?.resting == 100 && day?.active == 400 && day?.watchHours == 1)
        // Another app alone gives no resting energy at all.
        health.held.totals[.basal] = [one(at("2030-01-14", 11), 900, "com.example.scale")]
        #expect(await page(health).days.first?.resting == nil)
    }

    /// Energy across the first midnight counts for each day by its part, and the day before is not given.
    @Test func whatStartedBeforeTheFirstMidnightCountsByItsPart() async {
        let health = MadeUpHealth(calendar)
        health.held.totals[.active] = [one(at("2030-01-09", 23), 100, minutes: 120)]
        let reply = await page(health)
        #expect(reply.days.map(\.k) == ["2030-01-10"] && reply.days.first?.active == 50)
        #expect(reply.days.first?.watchHours == 1)
    }

    @Test func aPhoneThatLocksAtAnyPointGivesNoPartOfTheRead() async {
        let health = made("2030-01-08", 7)
        let whole = await page(health), questions = health.asked
        #expect(questions > 5)
        for count in 0..<questions {
            health.forget()
            health.locksAfter = count
            #expect(await page(health) == .failed)
        }
        health.forget()
        health.locksAfter = questions
        #expect(await page(health) == whole)
    }

    /// Health cannot add this day up, by the day or by the hour. The rest comes in, and the day has no burn: a part
    /// would pass for all of it.
    @Test(arguments: [(HealthRead.Total.active, 86400.0), (.active, 3600), (.basal, 86400)])
    func aDayThatAlwaysFailsLeavesTheOthersAsTheyWere(_ total: HealthRead.Total, _ interval: Double) async {
        let health = made("2030-01-08", 7)
        let whole = await page(health)
        health.bad = [total: ([at("2030-01-12")], interval)]
        let reply = await page(health)
        #expect(reply.ok && reply.workouts == whole.workouts)
        #expect(reply.days.filter { $0.k != "2030-01-12" } == whole.days.filter { $0.k != "2030-01-12" })
        let day = reply.days.first { $0.k == "2030-01-12" }
        #expect(day?.kg == 80 && day?.active == nil && day?.resting == nil && day?.watchHours == nil)
    }

    @Test func withNoAccessOrNothingInHealthItWorksAndIsEmpty() async {
        let health = made("2030-01-08", 7)
        health.refused = true
        #expect(await page(health) == .init(ok: true, days: [], workouts: []))
        #expect(await page(MadeUpHealth(calendar)) == .init(ok: true, days: [], workouts: []))
    }

    @Test func aDayThatIsNoneOrAnIPadWithoutHealthIsNotAsked() async {
        let health = made("2030-01-08", 7)
        #expect(await page(health, since: "soon") == .failed)
        // The clock was set back since the last read.
        #expect(await page(health, since: "2031-01-01").ok)
        health.isAvailable = false
        #expect(await page(health) == .failed)
        #expect(health.asks == 1)
    }

    /// March 10, 2030 has 23 hours in New York and November 3 has 25.
    @Test(arguments: [("2030-03-10", 23.0), ("2030-11-03", 25.0)])
    func theDayTheClocksChangeHasAllItsHours(_ day: String, _ hours: Double) async {
        let health = MadeUpHealth(calendar)
        health.held.totals[.active] = (0..<Int(hours) + 24).map { one(at(day, $0, 5), 10) }
        let reply = await page(health, since: day, now: add(5, day))
        #expect(reply.days.map(\.active) == [hours * 10, 240])
        #expect(reply.days.map(\.watchHours) == [hours, 24])
    }
}

@Suite struct BodyReadTests {
    @Test func aDayHasAllThatWasMeasured() async throws {
        let day = try #require(try await records(made("2030-01-10", 1), "2030-01-10", "2030-01-11").first)
        #expect(day.steps == 4000 && day.active == 400 && day.burn == 500)
        #expect(day.stepsByHour?[10] == 3000 && day.stepsByHour?[15] == 1000)
        #expect(day.heart?.minute == [180, 600] && day.heart?.bpm == [50, 90])
        #expect(day.hrv == 60 && day.oxygen == 97 && day.resting == 55)
        #expect(day.hrvAwake?.ms == [40])
        #expect(day.night?.asleep == 25_200.0)
        // The rating he changed last.
        #expect(day.workouts.map(\.effort) == [6])
    }

    /// The parts of a month that fails give the same records as the month at once, with no day twice.
    @Test(arguments: [1, 4, 15]) func aMonthReadInPartsIsTheSame(_ most: Int) async throws {
        // March has the night the clocks go forward.
        let health = made("2030-02-27", 40)
        let whole = try await records(health, "2030-03-01", "2030-04-01")
        #expect(whole.count == 31)
        health.forget()
        health.mostDays = most
        #expect(try await records(health, "2030-03-01", "2030-04-01") == whole)
        let good = health.totalsAsked.filter { $0.total == .heart }.filter {
            calendar.dateComponents([.day], from: $0.time.lowerBound, to: $0.time.upperBound).day! <= most
        }
        #expect(good.first?.time.lowerBound == at("2030-03-01") && good.last?.time.upperBound == at("2030-04-01"))
        #expect(zip(good, good.dropFirst()).allSatisfy { $0.time.upperBound == $1.time.lowerBound })
    }

    @Test func aDayThatAlwaysFailsLeavesTheOthersAsTheyWere() async throws {
        let health = made("2030-01-01", 31)
        let whole = try await records(health, "2030-01-01", "2030-02-01")
        for total in [HealthRead.Total.active, .basal] {
            health.bad = [total: ([at("2030-01-10")], 3600)]
            let days = try await records(health, "2030-01-01", "2030-02-01")
            #expect(days.filter { $0.k != "2030-01-10" } == whole.filter { $0.k != "2030-01-10" })
            let day = try #require(days.first { $0.k == "2030-01-10" })
            // One of the two alone would pass for the whole burn.
            #expect(day.burn == nil && day.active == (total == .active ? nil : 400))
            #expect(day.steps == whole[9].steps && day.heart == whole[9].heart)
        }
    }

    /// With no steps known, nobody can say he was still, and a reading taken on a walk would lower his ATP.
    @Test func variabilityByDayIsLeftOutWhenTheStepsAroundItFail() async throws {
        let health = made("2030-01-01", 31)
        let whole = try await records(health, "2030-01-01", "2030-02-01")
        health.bad = [.steps: ([at("2030-01-10")], 300)]
        let days = try await records(health, "2030-01-01", "2030-02-01")
        #expect(days.filter { $0.k != "2030-01-10" } == whole.filter { $0.k != "2030-01-10" })
        #expect(days[9].hrvAwake == nil && days[9].hrv == 60 && days[9].steps == whole[9].steps)
    }

    @Test func aDayWithNoMeansHasItsHeartRateFromTheReadingsThemselves() async throws {
        let health = made("2030-01-01", 31)
        let whole = try await records(health, "2030-01-01", "2030-02-01")
        health.bad = [.heart: ([at("2030-01-10")], 60)]
        #expect(try await records(health, "2030-01-01", "2030-02-01") == whole)
        health.rawHeartFails = true
        let days = try await records(health, "2030-01-01", "2030-02-01")
        #expect(days.filter { $0.heart == nil }.map(\.k) == ["2030-01-10"])
    }

    @Test func theSameNightFromWatchAndIPhoneCountsOnce() async throws {
        let health = made("2030-01-10", 1)
        let alone = try await records(health, "2030-01-10", "2030-01-11")
        health.held.sleep.append(
            .init(start: at("2030-01-09", 22), end: at("2030-01-10", 7), stage: .unstaged, source: iPhone))
        health.held.totals[.steps]!.append(one(at("2030-01-10", 10), 2900, iPhone))
        let both = try await records(health, "2030-01-10", "2030-01-11")
        #expect(both.first?.night?.asleep == 25_200.0 && both.first?.steps == 4000)
        #expect(both == alone)
    }

    /// The night before the first day is that day's, so its sleep is asked for too.
    @Test func sleepIsReadFromTheDayBeforeToTheDayAfter() async throws {
        let health = made("2030-01-10", 3)
        #expect(try await records(health, "2030-01-10", "2030-01-13").allSatisfy { $0.night != nil })
        #expect(health.nights == [at("2030-01-09")..<at("2030-01-14")])
    }

    @Test(arguments: [("2030-03-10", 23), ("2030-11-03", 25)])
    func theDayTheClocksChangeIsWhole(_ day: String, _ hours: Int) async throws {
        let health = MadeUpHealth(calendar)
        health.held.totals[.steps] = (-24..<hours + 24).map { one(at(day, $0, 5), 10) }
        health.held.totals[.heart] = (0..<hours).map { one(at(day, $0, 5), 60) }
        let end = HealthDays.key(add(1, day), calendar)
        for bad in [[:], [HealthRead.Total.heart: ([at(day)], 60.0)]] {
            health.bad = bad
            let days = try await records(health, day, end)
            #expect(days.map(\.steps) == [Double(hours) * 10])
            #expect(days.first?.heart?.minute == (0..<hours).map { $0 * 60 + 5 })
        }
    }

    @Test func hisRatingComesBeforeApplesEstimateWhichHealthMayRefuse() async throws {
        let health = made("2030-01-10", 1)
        health.held.sessions[0].estimated = [3]
        func effort() async throws -> BodyDays.Workout? {
            try await records(health, "2030-01-10", "2030-01-11").first?.workouts.first
        }
        health.estimateFails = .other
        #expect(try await effort()?.effort == 6)
        health.held.sessions[0].rated = []
        #expect(try await effort()?.effort == nil)
        #expect(try await reads(health).first(.estimatedEffort) == nil)
        health.estimateFails = nil
        #expect(try await effort()?.effort == 3)
        #expect(try await effort()?.estimated == true)
        // A locked phone is no refusal: nothing may be saved without the score.
        health.estimateFails = .locked
        await #expect(throws: MadeUpHealth.Broken.self) { try await effort() }
        await #expect(throws: MadeUpHealth.Broken.self) { try await reads(health).first(.estimatedEffort) }
    }

    @Test func aKindHeWasNotAskedForOrThisIOSLacksLeavesTheRest() async throws {
        let health = made("2030-01-10", 1)
        health.notAsked = [.hrv, .oxygen]
        #expect(try await reads(health).first(.hrv) == nil)
        #expect(try await reads(health).first(.oxygen) == nil)
        let day = try await records(health, "2030-01-10", "2030-01-11").first
        #expect(day?.hrv == nil && day?.oxygen == nil && day?.steps == 4000)

        health.notAsked = []
        health.missing = [.hrv]
        #expect(try await reads(health).first(.hrv) == nil)
        #expect(try await records(health, "2030-01-10", "2030-01-11").first?.hrv == nil)

        health.notAsked = [.steps]
        await #expect(throws: MadeUpHealth.Broken.self) { try await reads(health).first(.steps) }
    }
}

/// From Apple Health to the files on the phone.
@Suite struct BodyReadAndKeepTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "reads-\(UUID().uuidString)")
    private var store: BodyStore { BodyStore(folder: folder) }
    private func clean() { try? FileManager.default.removeItem(at: folder) }
    private let now = at("2030-06-20", 12)

    private func update(_ health: MadeUpHealth, _ now: Date? = nil) async throws {
        try await reads(health).updateBody(in: folder, now: now ?? self.now, recent: {}, found: {})
    }
    private func kept() throws -> [BodyDays.Day] { try store.days(from: "2000-01-01", through: "2100-01-01") }

    @Test func theFirstReadTakesTheMonthsTodayNeedsAndThenGoesBackMonthByMonth() async throws {
        defer { clean() }
        // From January 5 to June 20.
        let health = made("2030-01-05", 167)
        try await update(health)
        let asked = health.totalsAsked.filter { $0.total == .heart }
        #expect(
            asked.map { [$0.time.lowerBound, $0.time.upperBound] } == [
                ["2030-03-01", "2030-04-01"], ["2030-04-01", "2030-05-01"], ["2030-05-01", "2030-06-01"],
                ["2030-06-01", "2030-06-21"], ["2030-02-01", "2030-03-01"], ["2030-01-04", "2030-02-01"],
            ].map { $0.map { at($0) } })
        let days = try kept()
        #expect(days.count == 167 && days.map(\.steps) == (0..<167).map { 4000 + Double($0) })
        #expect(days.allSatisfy { $0.night != nil && $0.burn == 500 && $0.hrv == 60 && $0.workouts.count == 1 })
    }

    /// Whatever question the phone locks at, no part of a month is kept, and the next read ends with the same records.
    /// Each case takes every third question, so they run beside each other.
    @Test(arguments: 0..<3) func aPhoneThatLocksAtAnyPointLosesAndDoublesNothing(_ first: Int) async throws {
        defer { clean() }
        let health = made("2030-02-10", 131)
        try await update(health)
        let (whole, questions) = (try kept(), health.asked)
        #expect(whole.count == 131)
        for count in stride(from: first, to: questions, by: 3) {
            clean()
            health.forget()
            health.locksAfter = count
            await #expect(throws: MadeUpHealth.Broken.self) { try await update(health) }
            #expect(try kept().allSatisfy(whole.contains))
            health.locksAfter = .max
            try await update(health, now.addingTimeInterval(60))
            #expect(try kept() == whole)
        }
    }

    @Test func aDayThatAlwaysFailsDoesNotStopTheRead() async throws {
        defer { clean() }
        let health = made("2030-05-01", 51)
        health.bad = [.heart: ([at("2030-06-10")], 60), .active: ([at("2030-06-10")], 3600)]
        health.rawHeartFails = true
        try await update(health)
        let days = try kept()
        #expect(days.count == 51)
        #expect(days.filter { $0.heart == nil || $0.burn == nil }.map(\.k) == ["2030-06-10"])
        #expect(try store.progress(calendar: calendar)?.at == now.timeIntervalSince1970 * 1000)
    }

    @Test func accessTakenAwayAndGivenBackLeavesNoGap() async throws {
        defer { clean() }
        let health = made("2030-05-01", 80)
        try await update(health)
        let before = try kept()
        health.refused = true
        try await update(health, at("2030-07-15", 12))
        #expect(try kept() == before)
        health.refused = false
        try await update(health, at("2030-07-20", 12))
        #expect(try kept().count == 80)
    }

    /// A workout saved by mTOR itself, which Health gives back also without access.
    private func own(_ day: String) -> MadeUpHealth.Session {
        .init(
            workout: .init(
                start: at(day, 19), end: at(day, 20), name: "Strength training", seconds: 3600, kcal: nil,
                source: MadeUpHealth.mTOR))
    }

    /// `version` 5 has the records read again after an update, which must not put mTOR's workouts in their place.
    @Test(arguments: [8, 5]) func mTORsOwnWorkoutsDoNotPassForAccess(_ version: Int) async throws {
        defer { clean() }
        let health = made("2030-05-01", 51)
        health.held.sessions += [own("2030-05-02"), own("2030-06-19")]
        try await update(health)
        let before = try kept()
        #expect(before.count == 51 && before[49].workouts.count == 2)
        let file = folder.appending(path: "Body/read.json")
        var state = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        state["version"] = version
        try JSONSerialization.data(withJSONObject: state).write(to: file)
        health.refused = true
        #expect(try await reads(health).first(.workouts) == nil)
        try await update(health, now.addingTimeInterval(3600))
        #expect(try kept() == before)
        #expect(try store.progress(calendar: calendar)?.nothing == (version == 5 ? true : nil))
        health.refused = false
        try await update(health, now.addingTimeInterval(7200))
        #expect(try kept() == before)
    }

    @Test func noReadingsAtAllLeaveNothingBehind() async throws {
        defer { clean() }
        try await update(MadeUpHealth(calendar))
        let none = made("2030-05-01", 5)
        none.isAvailable = false
        try await update(none)
        #expect(none.asked == 0)
        #expect(try kept().isEmpty && store.progress(calendar: calendar) == nil)
        #expect(!FileManager.default.fileExists(atPath: folder.path))
    }

    /// docs/body.md, "Where the readings are kept": only a lost `read.json` is noticed.
    @Test func aLostMonthIsNotNoticedAndALostStateHasAllReadAgain() async throws {
        defer { clean() }
        let health = made("2030-04-10", 72)
        try await update(health)
        let whole = try kept()
        try FileManager.default.removeItem(at: folder.appending(path: "Body/2030-04.json"))
        try await update(health)
        #expect(try kept() == whole.filter { $0.k >= "2030-05-01" })
        try FileManager.default.removeItem(at: folder.appending(path: "Body/read.json"))
        try await update(health)
        #expect(try kept() == whole)
    }

    /// The months today's scores need are read oldest first, so one that fails stops those after it too.
    @Test func aRecentMonthThatCannotBeReadStopsTheRead() async throws {
        defer { clean() }
        let health = made("2030-03-05", 108)
        try await update(health)
        let questions = health.asked
        clean()
        health.forget()
        health.locksAfter = questions / 2
        await #expect(throws: MadeUpHealth.Broken.self) { try await update(health) }
        let last = try #require(try kept().last)
        #expect(last.k < "2030-06-01")
        #expect(try store.progress(calendar: calendar)?.at == nil)
    }

    @Test func anUpdateThatChangesTheRecordsReadsThemAgainAlsoAfterALock() async throws {
        defer { clean() }
        let health = made("2030-02-10", 131)
        try await update(health)
        let old = try kept()
        let file = folder.appending(path: "Body/read.json")
        var state = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        state["version"] = 5
        try JSONSerialization.data(withJSONObject: state).write(to: file)
        health.held.totals[.steps] = health.held.totals[.steps]!.map { one($0.start, $0.value * 2) }

        health.forget()
        // In the third month.
        health.locksAfter = 50
        await #expect(throws: MadeUpHealth.Broken.self) { try await update(health) }
        #expect(try kept() == old && store.updating())
        health.locksAfter = .max
        try await update(health, now.addingTimeInterval(60))
        #expect(try kept().map(\.steps) == old.map { $0.steps! * 2 })
        #expect(try !store.updating())
    }

    /// The page's read stops the other one, which then goes on from the last month saved.
    @Test func twoReadsAtOnceEndWithEachDayOnce() async throws {
        defer { clean() }
        let health = made("2030-01-05", 167), turns = ReadTurns()
        let body = Task { try await turns.body { try await update(health) } }
        while health.asked < 40 { await Task.yield() }
        let reply = await turns.page { await reads(health).page(since: "2030-06-01", in: noRecords(), now: now) }
        #expect(reply.ok && reply.days.count == 20)
        _ = await body.result
        async let again: Void = turns.body { try await update(health) }
        async let more: Void = turns.body(newReadings: true) { try await update(health) }
        _ = try await (again, more)
        let days = try kept()
        #expect(days.count == 167 && Set(days.map(\.k)).count == 167)
        #expect(days.map(\.steps) == (0..<167).map { 4000 + Double($0) })
    }
}

// The heart rate zones of a workout's page.
@Suite struct ZonesReadTests {
    private let start = at("2030-06-20", 17)
    private func zones(_ health: MadeUpHealth, name: String = "Running") async -> [Double]? {
        await HealthReads(health, calendar: calendar)
            .zones(start: (start.timeIntervalSince1970 * 1000).rounded(), name: name)
    }
    private func health(saved: HealthRead.Zones?, now: HealthRead.Zones?) -> MadeUpHealth {
        let health = made("2030-06-20", 1)
        var held = health.held
        (held.sessions[0].zones, held.zones) = (saved, now)
        health.held = held
        return health
    }
    private let then = [130.0, 140, 150, 160]
    private let now = [131.0, 141, 151, 161]

    @Test func theOnesSavedOnTheWorkoutComeBeforeTheOnesHeHasNow() async {
        let both = health(saved: .init(limits: then), now: .init(limits: now))
        #expect(await zones(both) == then)
        #expect(await zones(both, name: "Walking") == now, "another workout's are not taken")
        #expect(both.asks == 0, "no permission is asked for")
    }

    @Test func aWorkoutWithNoneOrWithAnAppsOwnHasTheOnesHeHasNow() async {
        #expect(await zones(health(saved: nil, now: .init(limits: now))) == now)
        #expect(await zones(health(saved: .init(limits: then, ofAnApp: true), now: .init(limits: now))) == now)
    }

    @Test func withNoneInHealthOrALockedPhoneThereAreNone() async {
        #expect(await zones(health(saved: nil, now: nil)) == nil)
        let locked = health(saved: .init(limits: then), now: nil)
        locked.locksAfter = 0
        #expect(await zones(locked) == nil)
    }
}
