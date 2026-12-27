import Foundation
import Testing

@testable import FuelCore

@Suite struct InPartsTests {
    private struct Broken: Error {}
    private struct Locked: Error {}

    private var calendar: Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "America/New_York")!
        return calendar
    }
    private func day(_ month: Int, _ day: Int) -> Date {
        calendar.date(from: DateComponents(year: 2030, month: month, day: day))!
    }

    /// Gives the days asked for. Fails on more than `most` of them at once, and always on `bad`.
    private func read(
        _ days: Range<Date>, most: Int = .max, bad: Date? = nil, error: any Error = Broken()
    ) async throws -> (days: [Date], skipped: [Date], asked: Int) {
        var (skipped, asked) = ([Date](), 0)
        let got = try await InParts.read(
            DayZones(calendar).days(in: days).map(\.time), splits: { $0 is Broken },
            skipped: { day, _ in skipped.append(day.lowerBound) }
        ) { part in
            asked += 1
            var (all, next) = ([Date](), part.lowerBound)
            while next < part.upperBound {
                all.append(next)
                next = BodyDays.add(1, to: next, calendar)
            }
            #expect(next == part.upperBound)
            if all.count > most || bad.map(part.contains) == true { throw error }
            return all
        }
        return (got, skipped, asked)
    }

    @Test func daysThatCanBeReadAreReadAtOnce() async throws {
        let got = try await read(day(1, 1)..<day(2, 1))
        #expect(got.days.count == 31 && got.skipped.isEmpty && got.asked == 1)
    }

    /// March has a day of 23 hours in New York.
    @Test func aMonthThatFailsIsReadInPartsWithEachDayOnce() async throws {
        let got = try await read(day(3, 1)..<day(4, 1), most: 5)
        #expect(got.days == (1...31).map { day(3, $0) })
        #expect(got.skipped.isEmpty)
    }

    @Test func onlyTheDayThatFailsIsLeftOut() async throws {
        let got = try await read(day(3, 1)..<day(4, 1), bad: day(3, 10))
        #expect(got.days == (1...31).filter { $0 != 10 }.map { day(3, $0) })
        #expect(got.skipped == [day(3, 10)])
    }

    @Test func aLockedPhoneIsStillAnError() async throws {
        await #expect(throws: Locked.self) { try await read(day(1, 1)..<day(2, 1), most: 5, error: Locked()) }
    }
}
