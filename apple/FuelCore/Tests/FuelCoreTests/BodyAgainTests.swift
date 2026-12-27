import Foundation
import Testing

@testable import FuelCore

// How far back a later read of the body records goes. Every number here is made up.
private let home = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)

private func at(_ day: String, _ hour: Int = 0, _ minute: Int = 0) -> Date {
    home.date(bySettingHour: hour, minute: minute, second: 0, of: HealthDays.start(of: day, calendar: home)!)!
}
/// Days from Thursday, June 20, 2030.
private func day(_ count: Int) -> String { DayZones.add(count, to: "2030-06-20") }

/// Apple Health with 10 steps in every hour, from 30 days before June 20 unless told otherwise, to 2 days after.
actor MadeUpSteps: BodyStore.Source {
    var steps: [Date: Double] = [:]
    var asked: [Range<Date>] = []
    var failAfter = Int.max

    init(since days: Int = 30) {
        let from = at(day(-days))
        for hour in 0..<((days + 3) * 24) { steps[from.addingTimeInterval(Double(hour) * 3600)] = 10 }
    }

    func add(_ value: Double, at time: Date) { steps[time, default: 0] += value }
    func fail(after count: Int) { failAfter = count }
    func forget() -> [Range<Date>] {
        defer { asked = [] }
        return asked
    }

    func first(_ kind: BodyStore.Kind) -> Date? { kind == .steps ? steps.keys.min() : nil }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }

    func readings(days: [Range<Date>], nights: Range<Date>) throws -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        if asked.count >= failAfter { throw CocoaError(.fileReadUnknown) }
        asked.append(days)
        var read = BodyDays.Readings()
        read.steps = steps.filter { days.contains($0.key) }
        return read
    }
}

private actor Count {
    var value = 0
    func add() { value += 1 }
}

@Suite struct BodyAgainTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "again-\(UUID().uuidString)")
    private var store: BodyStore { BodyStore(folder: folder) }
    private func clean() { try? FileManager.default.removeItem(at: folder) }

    private func update(_ health: MadeUpSteps, _ now: Date, _ calendar: Calendar = home) async throws {
        try await store.update(from: health, now: now, calendar: calendar)
    }
    private func steps(_ k: String) throws -> Double? { try store.days(from: k, through: k).first?.steps }

    @Test func theFirstReadOfADayGoesBackAWeekAndTheLaterOnes2Days() async throws {
        defer { clean() }
        let health = MadeUpSteps()
        try await update(health, at(day(-1), 12))
        _ = await health.forget()

        try await update(health, at(day(0), 7))
        #expect(await health.forget() == [at(day(-8))..<at(day(1))])
        for hour in [9, 18] {
            try await update(health, at(day(0), hour))
            #expect(await health.forget() == [at(day(-2))..<at(day(1))])
        }
    }

    @Test func aReadingThatArrives3DaysLateShowsAtTheNextDaysFirstRead() async throws {
        defer { clean() }
        let health = MadeUpSteps()
        try await update(health, at(day(0), 7))
        await health.add(500, at: at(day(-3), 14))
        try await update(health, at(day(0), 12))
        #expect(try steps(day(-3)) == 240)
        try await update(health, at(day(1), 7))
        #expect(try steps(day(-3)) == 740)
    }

    @Test func aReadJustAfterMidnightIsTheFirstOfItsDay() async throws {
        defer { clean() }
        let health = MadeUpSteps()
        try await update(health, at(day(-1), 12))
        try await update(health, at(day(0), 23, 50))
        _ = await health.forget()
        // Came in after the last read of the day before.
        await health.add(500, at: at(day(0), 23))

        try await update(health, at(day(1), 0, 10))
        #expect(await health.forget() == [at(day(-7))..<at(day(2))])
        #expect(try steps(day(0)) == 740)
        try await update(health, at(day(1), 0, 20))
        #expect(await health.forget() == [at(day(-1))..<at(day(2))])
    }

    /// June goes in by itself, and the read of today has not got there.
    @Test func aFirstReadThatWasCutOffBeforeTodayIsStillTheFirst() async throws {
        defer { clean() }
        let health = MadeUpSteps()
        try await update(health, at("2030-07-02", 12))
        _ = await health.forget()
        await health.fail(after: 1)
        await #expect(throws: CocoaError.self) { try await update(health, at("2030-07-03", 7)) }
        await health.fail(after: .max)
        _ = await health.forget()
        try await update(health, at("2030-07-03", 8))
        #expect(await health.forget().first?.lowerBound == at("2030-06-24"))
    }

    /// Read at 7 in New York, then at 1 PM there with the phone in the zone he landed in. In Tokyo that is the next
    /// day already.
    @Test(arguments: [("Europe/Madrid", -2), ("Pacific/Honolulu", -2), ("Asia/Tokyo", -7)])
    func aMoveToAnotherTimeZoneGoesByTheDaysAsTheyAreFiled(_ zone: String, _ back: Int) async throws {
        defer { clean() }
        let health = MadeUpSteps(), there = HealthDays.calendar(TimeZone(identifier: zone)!)
        try await update(health, at(day(0), 7))
        _ = await health.forget()

        try await update(health, at(day(0), 13), there)
        // The days before the move keep their midnights.
        #expect(await health.forget().first?.lowerBound == at(day(back)))
        try await update(health, at(day(1), 13), there)
        #expect(await health.forget().first?.lowerBound == at(day(-7 + (back == -7 ? 1 : 0))))

        // Each hour is in one day.
        let days = try store.days(from: day(-10), through: day(0))
        #expect(days.count == 11 && zip(days, days.dropFirst()).allSatisfy { $0.end == $1.start })
        #expect(days.allSatisfy { $0.steps == ($0.end! - $0.start!) / 360_000 })
    }

    /// 100 days go further back than today's scores, and 30 do not.
    @Test(arguments: [(30, 0), (200, 1)]) func theCallerIsToldEarlyOnlyWhileOlderDaysAreLeft(_ days: Int, _ told: Int)
        async throws
    {
        defer { clean() }
        let health = MadeUpSteps(since: days), count = Count()
        try await store.update(from: health, now: at(day(0), 12), calendar: home) { await count.add() }
        #expect(await count.value == told)
        // Then all of it is in.
        try await store.update(from: health, now: at(day(0), 13), calendar: home) { await count.add() }
        #expect(await count.value == told)
    }
}
