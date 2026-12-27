import Foundation
import Testing

@testable import FuelCore

// Every number here is made up. Day 0 is Thursday, June 20, 2030, and 330 days come before it.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)
private let settings = try! ScoreSettings.bundled()
private let today = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20))!

private func date(_ day: Int, _ hour: Double = 0) -> Date {
    BodyDays.add(day, to: today, calendar).addingTimeInterval(hour * 3600)
}
private func ms(_ day: Int, _ hour: Double) -> Double { date(day, hour).timeIntervalSince1970 * 1000 }
private func key(_ day: Int) -> String { HealthDays.key(date(day), calendar) }

/// In bed from 11 PM to 7 AM, `asleep` hours of it asleep.
private func night(_ day: Int, bed: Double = -1, wake: Double = 7, asleep: Double = 7.75) -> BodyDays.Night {
    .init(bed: ms(day, bed), wake: ms(day, wake), inBed: (wake - bed) * 3600, asleep: asleep * 3600)
}

/// `days` nights before day 0, each as the one after it, and day 0 as `last` leaves it.
private struct Made {
    var days: [BodyDays.Day]

    init(
        nights: Int = 330, before: (Int, inout BodyDays.Day) -> Void = { _, _ in },
        last: (inout BodyDays.Day) -> Void = { _ in }
    ) {
        days = (-nights...0).map { n in
            var record = BodyDays.Day(k: key(n))
            record.night = night(n, asleep: 7.75)
            if n < 0 { before(n, &record) } else { last(&record) }
            return record
        }
    }

    func page(_ day: Int = 0, now: Date? = nil) -> BodySleep.Reply {
        BodySleep.reply(
            days, TrainingLog(age: 40), day: date(day), now: now ?? date(0, 12), settings: settings, calendar: calendar)
    }

    var screen: BodyScreen.Reply {
        BodyScreen.reply(
            days, TrainingLog(age: 40), day: today, readUntil: date(0, 12), now: date(0, 12), settings: settings,
            calendar: calendar)
    }
}

/// Numbers that look random and are the same on every run.
private struct Mixed: RandomNumberGenerator {
    var state: UInt64
    mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }
}

private func sum(_ parts: [BodySleep.Part]?, _ value: KeyPath<BodySleep.Part, Double>) -> Double {
    (parts ?? []).reduce(0) { total, part in total + part[keyPath: value] }
}

private func parts(_ values: [Double?]) -> [BodyScores.SleepPart] {
    let weights = [
        settings.sleep.hoursAsleepWeight, settings.sleep.onTimeWeight, settings.sleep.timeInBedWeight,
    ]
    return zip(["hours", "onTime", "inBed"], zip(values, weights)).map {
        BodyScores.SleepPart(id: $0, value: $1.0, weight: $1.1)
    }
}

private func expectAddsUp(_ values: [Double?], _ note: String = "") {
    let made = parts(values)
    let score = BodyScores.score(made)!
    let points = BodySleep.points(made, of: score)
    #expect(sum(points, \.points) == score, "\(note) \(values)")
    #expect(sum(points, \.of) == 100, "\(note) \(values)")
    #expect(points.map(\.id) == made.filter { $0.value != nil }.map(\.id))
    for part in points {
        #expect(part.points >= 0 && part.points <= part.of && part.points == part.points.rounded(), "\(note) \(values)")
    }
}

/// Two months of nights, as Apple Health gives them.
private actor Health: BodyStore.Source {
    var asleep = 7.0

    func updated() { asleep = 6.5 }
    func first(_ kind: BodyStore.Kind) -> Date? { kind == .sleep ? date(-60) : nil }
    func heart(day: Range<Date>) -> [BodyDays.Beat] { [] }

    func readings(days: [Range<Date>], nights: Range<Date>) -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        var read = BodyDays.Readings()
        for n in -60...0 {
            let wake = date(n, 7)
            let bed = wake.addingTimeInterval(-asleep * 3600)
            guard bed < nights.upperBound, wake > nights.lowerBound else { continue }
            read.sleep.append(.init(start: bed, end: wake, stage: .core, source: "com.apple.health.WATCH"))
        }
        return read
    }
}

@Suite struct BodySleepTests {
    @Test func thePageFromTheFilesAlsoWhileAnUpdateReadsThemAgain() async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "sleep-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        let (store, health, noon) = (BodyStore(folder: folder), Health(), date(0, 12))
        try await store.update(from: health, now: noon, calendar: calendar)
        func page() throws -> BodySleep.Reply {
            try BodySleep.reply(folder: folder, day: key(0), now: noon, calendar: calendar)
        }
        func screen() throws -> BodyScreen.Reply {
            try BodyScreen.reply(folder: folder, day: key(0), now: noon, calendar: calendar)
        }
        let before = try page()
        let shown = try screen()
        #expect(before.ok && before.updating == nil && before.score == shown.sleep && before.parts != nil)

        // As an older version of the rules would leave them.
        let file = folder.appending(path: "Body").appending(path: "read.json")
        var state = try #require(JSONSerialization.jsonObject(with: Data(contentsOf: file)) as? [String: Any])
        state["version"] = 5
        try JSONSerialization.data(withJSONObject: state).write(to: file)
        let during = try page()
        let tile = try screen()
        #expect(during.ok && during.updating == true && during.score == tile.sleep && during.asleep == tile.asleep)
        #expect(during.parts == before.parts && during.k == key(0))
    }

    @Test func thePartsAlwaysAddUpToTheScoreAfterRounding() {
        // Every whole percent of the three against each other, in steps, and the halves that round.
        let steps: [Double] = [0, 0.004, 0.005, 0.125, 0.3333, 0.5, 0.6667, 0.845, 0.875, 0.975, 0.995, 0.999_999, 1]
        for hours in steps {
            for inBed in steps {
                expectAddsUp([hours, nil, inBed])
                for onTime in steps { expectAddsUp([hours, onTime, inBed]) }
            }
        }
        var random = Mixed(state: 1)
        for _ in 0..<20_000 {
            let values = (0..<3).map { _ in Double.random(in: 0...1, using: &random) }
            expectAddsUp([values[0], values[1], values[2]])
            expectAddsUp([values[0], nil, values[2]])
        }
    }

    @Test func thePartsOfMadeNightsAddUpToTheScoreOfToday() {
        var random = Mixed(state: 2)
        for _ in 0..<60 {
            var nights = Mixed(state: random.next())
            func between(_ from: Double, _ to: Double) -> Double { Double.random(in: from...to, using: &nights) }
            func some(_ n: Int, _ off: Double, _ asleep: Double) -> BodyDays.Night {
                let bed: Double = -1 + between(-off, off)
                let wake: Double = 7 + between(-off, off)
                return night(n, bed: bed, wake: wake, asleep: asleep)
            }
            let count = Int.random(in: 0...12, using: &nights)
            let made = Made(
                nights: count, before: { n, record in record.night = some(n, 1.2, between(4, 8)) },
                last: { $0.night = some(0, 2, between(2.5, 7.5)) })
            let page = made.page()
            #expect(page.score == made.screen.sleep && page.score != nil)
            #expect(sum(page.parts, \.points) == page.score)
            #expect(sum(page.parts, \.of) == 100)
        }
    }

    @Test func aFullNightIsItsPartsAndItsNeed() {
        let lastNight = BodyDays.Night(
            bed: ms(0, -0.5), wake: ms(0, 7.15), inBed: 27_540, asleep: 24_480, awake: 3060, core: 13_800,
            deep: 3720, rem: 6960)
        let made = Made(
            before: { n, record in
                // The last three nights fell 30 minutes short of 7:45 each.
                if n >= -3 { record.night = night(n, asleep: 7.25) }
            },
            last: { $0.night = lastNight })
        let page = made.page()
        #expect(page.ok && page.k == key(0))
        #expect([page.asleep, page.inBed, page.line] == [24_480, 27_540, 27_900])
        #expect(page.parts?.map(\.id) == ["hours", "onTime", "inBed"])
        #expect(page.parts?.map(\.of) == [60, 20, 20])
        // A quarter of the three 30 minute shortfalls is 22.5 minutes, and there is no Load.
        let need = page.need!
        #expect([need.start, need.short, need.load, need.total] == [465, 23, 0, 488])
        #expect(need.shortNights == 3 && need.ofNights == 3 && need.limit == nil)
        // Half an hour later to bed than usual, and 9 minutes later up.
        #expect([page.usualBed, page.usualWake, page.bedOff, page.wakeOff] == [1380, 420, 30, 9])
        #expect(page.onTimeNeeded == nil)
        let stages = BodySleep.Stages(deep: 3720, core: 13_800, rem: 6960, awake: 3060, other: nil)
        #expect(page.stages == stages)
        #expect(page.usual != nil && page.low != nil && page.high != nil && page.nights == nil)
        let diff: Double = page.score! - page.usual!
        #expect(page.diff == diff)
        #expect(page.last7?.value != nil && page.last30?.value != nil)
        let counts: [Int] = [page.week!.marks.count, page.month!.marks.count, page.half!.marks.count]
        #expect(counts == [7, 30, 26])
        #expect(page.week?.marks.last?.value == 24_480)
    }

    @Test func loadGetsNoMinuteItDidNotAdd() {
        var random = Mixed(state: 7)
        for hard in [false, true] {
            for _ in 0..<60 {
                let nights = (0..<3).map { _ in Double.random(in: 4...8, using: &random) }
                let made = Made(nights: 45, before: { n, record in
                    if n >= -3 { record.night = night(n, asleep: nights[-n - 1]) }
                    // The same each day, so yesterday's Load is the usual.
                    if hard { record.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 130, count: 30)) }
                })
                let need = made.page().need!
                #expect(need.load == 0 && need.start + need.short == need.total, "\(nights)")
                #expect((need.usualLoad != nil) == hard)
            }
        }
    }

    @Test func aHardDayAndShortNightsReachTheLimit() {
        let made = Made(
            nights: 40,
            before: { n, record in
                record.heart = .init(minute: (0..<30).map { 720 + $0 }, bpm: Array(repeating: 100, count: 30))
                if n >= -3 { record.night = night(n, asleep: 4) }
                if n == -1 { record.heart = .init(minute: (0..<300).map { 600 + $0 }, bpm: Array(repeating: 170, count: 300)) }
            })
        let need = made.page().need!
        #expect(need.total == 465 + 90 && need.limit == 90)
        #expect(need.start + need.short + need.load == need.total)
        #expect(need.yesterday! > need.usualLoad!)
    }

    @Test func aNightWithoutStagesHasNone() {
        #expect(Made().page().stages == nil)
        // Time awake alone is not a stage.
        let page = Made(last: {
            $0.night = .init(bed: ms(0, -1), wake: ms(0, 7), inBed: 8 * 3600, asleep: 7 * 3600, awake: 3600)
        }).page()
        #expect(page.stages == nil && page.score != nil)
    }

    @Test func timeThatWasNotToldApartIsItsOwn() {
        let page = Made(last: {
            $0.night = .init(
                bed: ms(0, -1), wake: ms(0, 7), inBed: 8 * 3600, asleep: 7 * 3600, awake: 0, core: 4 * 3600,
                deep: 3600, rem: 3600)
        }).page()
        #expect(page.stages?.other == 3600)
    }

    @Test func noNightHasNoScoreAndKeepsTheNightsBefore() {
        let made = Made(last: { $0.night = nil })
        let page = made.page()
        #expect(page.ok && page.score == nil && page.parts == nil && page.need == nil && page.stages == nil)
        #expect(page.week?.marks.last?.value == nil && page.week?.marks.dropLast().allSatisfy { $0.value != nil } == true)
        #expect(page.week?.title == "No night to add. The six nights before are below.")
    }

    @Test func withNoNightAtAllThereIsNoChart() {
        let page = Made(nights: 10, before: { _, record in record.night = nil }, last: { $0.night = nil }).page()
        #expect(page.ok && page.week == nil && page.month == nil && page.half == nil && page.last7 == nil)
    }

    @Test func beforeThreeNightsOnTimeIsNotCountedAndTheRestSplitItsPoints() {
        let page = Made(nights: 2).page()
        #expect(page.parts?.map(\.id) == ["hours", "inBed"] && page.parts?.map(\.of) == [75, 25])
        #expect(page.onTimeNeeded == 3 && page.usualBed == nil && page.bedOff == nil)
        #expect(page.usual == nil && page.nights == 2 && page.nightsNeeded == 7)
    }

    @Test func theTitlesSayHowManyNightsWereUnderWhereTheNeedStarts() {
        #expect(Made().page().week?.title == "7:45 asleep or more on each of the last 7 nights.")
        let short = Made(before: { n, record in record.night = night(n, asleep: 7) }, last: { $0.night = night(0, asleep: 7) })
        #expect(short.page().week?.title == "Under 7:45 asleep on each of the last 7 nights.")
        #expect(short.page().month?.title == "Under 7:45 asleep on each of the last 30 nights.")
        #expect(short.page().half?.title == "Under 7:45 asleep in each of the last 26 weeks.")
        let some = Made(before: { n, record in if n >= -3 { record.night = night(n, asleep: 7) } })
        #expect(some.page().week?.title == "Under 7:45 asleep on 3 of the last 7 nights.")
        let gaps = Made(before: { n, record in
            if n == -1 || n == -2 { record.night = nil }
            if n == -3 { record.night = night(n, asleep: 7) }
        })
        #expect(gaps.page().week?.title == "Under 7:45 asleep on 1 of 5 nights with a reading.")
        // A day that is over is not "the last" 7.
        #expect(short.page(-1).week?.title == "Under 7:45 asleep on each of these 7 nights.")
    }
}
