import Foundation
import Testing

@testable import FuelCore

/// Every heart rate here is made up.
@Suite struct RawHeartTests {
    private struct Broken: Error {}
    private struct Locked: Error {}

    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "America/New_York")!
        return calendar
    }
    private func at(_ hour: Int, _ minute: Int = 0, _ second: Int = 0, day: Int = 14) -> Date {
        calendar.date(
            from: DateComponents(year: 2030, month: 1, day: day, hour: hour, minute: minute, second: second))!
    }
    private var monday: Range<Date> { at(0)..<at(0, day: 15) }

    private func reading(_ start: Date, _ bpm: Double, _ source: String = "watch", seconds: Double = 0)
        -> RawHeart.Reading
    {
        .init(start: start, end: start.addingTimeInterval(seconds), bpm: bpm, source: source)
    }

    /// Gives each stretch what touches it, as Health does. The stretch that holds `bad` fails.
    private func read(
        _ readings: [RawHeart.Reading], _ day: Range<Date>? = nil, bad: Date? = nil, error: any Error = Broken()
    ) async throws -> (beats: [BodyDays.Beat], asked: [Range<Date>], failed: Int) {
        var (asked, failed) = ([Range<Date>](), 0)
        let beats = try await RawHeart.beats(
            day ?? monday, leavesOut: { $0 is Broken }, failed: { _ in failed += 1 }
        ) { time, take in
            asked.append(time)
            readings.filter { $0.start < time.upperBound && $0.end >= time.lowerBound }.forEach(take)
            // After a part has come in.
            if bad.map(time.contains) == true { throw error }
        }
        return (beats, asked, failed)
    }

    private func minutes(_ beats: [BodyDays.Beat]) -> [Int] {
        beats.map { Int($0.at.timeIntervalSince(at(0)) / 60) }
    }

    @Test func aNormalDayHasTheMeanOfEachMinuteAndIsReadAnHourAtATime() async throws {
        let got = try await read([
            reading(at(0), 52), reading(at(7, 30, 5), 60), reading(at(7, 30, 50), 70),
            reading(at(18), 140), reading(at(23, 59, 59), 58), reading(at(0, day: 15), 90),
        ])
        #expect(minutes(got.beats) == [0, 450, 1080, 1439])
        #expect(got.beats.map(\.bpm) == [52, 65, 140, 58])
        #expect(got.asked.count == 24 && got.asked.first?.lowerBound == at(0))
        #expect(got.asked.last?.upperBound == at(0, day: 15))
    }

    @Test func aDayOf23HoursIsReadWhole() async throws {
        let day = { (day: Int) in calendar.date(from: DateComponents(year: 2030, month: 3, day: day))! }
        let got = try await read([], day(10)..<day(11))
        #expect(got.asked.count == 23 && got.asked.last?.upperBound == day(11))
    }

    @Test func minutesWithNoReadingAreNotThere() async throws {
        let got = try await read([reading(at(3, 10), 50), reading(at(9, 45), 80)])
        #expect(minutes(got.beats) == [190, 585])
    }

    /// The watch measures twelve times in the minute and the strap once: each counts for half.
    @Test func twoSourcesThatOverlapCountOnceEach() async throws {
        let watch = (0..<12).map { reading(at(8, 0, $0 * 5), 120) }
        let got = try await read(watch + [reading(at(8, 0, 2), 100, "strap"), reading(at(8, 1), 90, "strap")])
        #expect(got.beats.map(\.bpm) == [110, 90])
    }

    /// From 8:59 to 9:01 is in two stretches, and each minute takes it once.
    @Test func aReadingThatLastsCountsInEachMinuteItTouches() async throws {
        let got = try await read([reading(at(8, 59), 64, seconds: 120), reading(at(9, 0, 30), 68)])
        #expect(minutes(got.beats) == [539, 540])
        #expect(got.beats.map(\.bpm) == [64, 66])
    }

    @Test func anEmptyDayHasNoBeats() async throws {
        let got = try await read([])
        #expect(got.beats.isEmpty && got.failed == 0 && got.asked.count == 24)
    }

    @Test func aRawReadThatFailsPartWayGivesNoneOfTheDay() async throws {
        let got = try await read([reading(at(1), 55), reading(at(12), 66)], bad: at(12))
        #expect(got.beats.isEmpty)
        #expect(got.failed == 1 && got.asked.count == 13)
    }

    @Test func aLockedPhoneIsStillAnError() async throws {
        await #expect(throws: Locked.self) { try await read([reading(at(1), 55)], bad: at(12), error: Locked()) }
    }
}
