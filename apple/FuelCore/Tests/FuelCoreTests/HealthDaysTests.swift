import Foundation
import Testing

@testable import FuelCore

private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)

private func at(_ day: String, _ hour: Int = 0) -> Date {
    calendar.date(byAdding: .hour, value: hour, to: HealthDays.start(of: day, calendar: calendar)!)!
}

private let scale = "com.example.scale"
private let fuel = "io.github.smrios07mdb.fuel"
private let fuelWatch = "io.github.smrios07mdb.fuel.watchkitapp"

@Suite struct HealthDaysTests {
    private func made() -> HealthDays.Readings {
        var read = HealthDays.Readings()
        read.active = [at("2030-01-14"): 612, at("2030-01-15"): 90]
        read.resting = [at("2030-01-14"): 1890, at("2030-01-15"): 700]
        read.weight = [
            .init(at: at("2030-01-15", 7), value: 82, source: scale),
            .init(at: at("2030-01-15", 6), value: 81.2, source: scale),
            .init(at: at("2030-01-15", 5), value: 99, source: fuel),
        ]
        read.fat = [
            .init(at: at("2030-01-15", 6), value: 18.2, source: scale),
            .init(at: at("2030-01-15", 7), value: 19, source: scale),
        ]
        read.lean = [
            .init(at: at("2030-01-15", 6), value: 66.4, source: scale),
            .init(at: at("2030-01-15", 6), value: 50, source: "com.example.other"),
        ]
        read.watchHours = [at("2030-01-14", 9), at("2030-01-14", 10), at("2030-01-14", 18), at("2030-01-15", 8)]
        read.workouts = [
            .init(start: at("2030-01-14", 18), name: "Running", seconds: 1920, kcal: 310, source: "com.apple.health"),
            .init(start: at("2030-01-14", 7), name: "Walking", seconds: 600, kcal: nil, source: "com.apple.health"),
            .init(start: at("2030-01-14", 12), name: "Strength", seconds: 3000, kcal: 250, source: fuelWatch),
        ]
        return read
    }

    @Test func burnIsForFinishedDaysAndTheFirstWeighInOfADayCounts() {
        let reply = HealthDays.reply(made(), now: at("2030-01-15", 12), calendar: calendar)
        #expect(reply.ok)
        #expect(
            reply.days == [
                HealthDays.Day(k: "2030-01-14", active: 612, resting: 1890, watchHours: 3),
                HealthDays.Day(
                    k: "2030-01-15", kg: 81.2, at: at("2030-01-15", 6).timeIntervalSince1970 * 1000, fat: 18.2,
                    lean: 66.4),
            ])
    }

    @Test func aDayWithoutTheWatchHasNoWatchHours() {
        var read = HealthDays.Readings()
        read.active = [at("2030-01-14"): 200]
        let reply = HealthDays.reply(read, now: at("2030-01-15", 12), calendar: calendar)
        #expect(reply.days == [HealthDays.Day(k: "2030-01-14", active: 200, watchHours: 0)])
    }

    @Test func aScaleAppIsNotAnAppleSource() {
        #expect(HealthDays.isApple("com.apple.health.11111111-2222-3333-4444-555555555555"))
        #expect(HealthDays.isApple("com.apple.Health"))
        #expect(!HealthDays.isApple(scale))
        #expect(!HealthDays.isApple(fuelWatch))
        #expect(!HealthDays.isApple("com.applesauce.scale"))
    }

    @Test func whatFuelWroteIsLeftOutOfTheWorkoutsAndTheyComeInOrder() {
        let reply = HealthDays.reply(made(), now: at("2030-01-15", 12), calendar: calendar)
        #expect(
            reply.workouts == [
                HealthDays.Done(day: "2030-01-14", name: "Walking", min: 10),
                HealthDays.Done(day: "2030-01-14", name: "Running", min: 32, kcal: 310),
            ])
    }

    @Test func nothingReadGivesNothing() {
        let reply = HealthDays.reply(.init(), now: at("2030-01-15", 12), calendar: calendar)
        #expect(reply == HealthDays.Reply(ok: true, days: [], workouts: []))
    }

    @Test func aDayFromThePageIsReadWhereThePhoneIs() {
        // The day the clocks go forward has 23 hours.
        #expect(HealthDays.key(at("2030-03-10", 22), calendar) == "2030-03-10")
        #expect(HealthDays.start(of: "yesterday", calendar: calendar) == nil)
    }

    @Test func onlyFuelsOwnIdsCountAsFuel() {
        #expect(HealthDays.isFuel(fuel))
        #expect(HealthDays.isFuel(fuelWatch))
        #expect(!HealthDays.isFuel("io.github.smrios07mdb.fuelother"))
        #expect(!HealthDays.isFuel(scale))
    }
}
