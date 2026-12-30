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

private func expectAddsUp(_ hours: Double, _ late: Double?, _ broken: Double) {
    let made = BodyScores.SleepParts(hours: hours, late: late, broken: broken, settings.sleep)
    let points = BodySleep.points(made)
    #expect(sum(points, \.points) == made.score, "\(hours) \(String(describing: late)) \(broken)")
    #expect(points.map(\.id) == (late == nil ? ["hours", "broken"] : ["hours", "late", "broken"]))
    #expect(points.map(\.of) == (late == nil ? [100, 0] : [100, 0, 0]))
    #expect((0...100).contains(points[0].points) && points.dropFirst().allSatisfy { (-30...0).contains($0.points) })
    #expect(points.allSatisfy { $0.points == $0.points.rounded() })
}

/// A morning of `docs/design/dec29-sleep-causes`: minutes asleep, minutes needed, minutes asleep after his usual (under
/// 0 is before) and minutes awake, then the score and the rows its card draws.
private struct Morning {
    var asleep, needed, off, awake: Double
    var counted = true
    var score: Double
    var rows: [BodySleep.Cost]

    var costs: [BodySleep.Cost] {
        let parts = BodyScores.SleepParts(
            hours: asleep / needed, late: counted ? BodyScores.late(off, settings.sleep.late) : nil,
            broken: BodyScores.broken(awake * 60, settings.sleep.broken), settings.sleep)
        #expect(parts.score == score)
        return BodySleep.costs(parts, early: off < 0, settings.sleep.cost)
    }

    /// The same night after a year of nights that needed 7:35 and began at 11 PM.
    var page: BodySleep.Reply {
        Made(last: {
            let bed: Double = -1 + off / 60
            $0.night = .init(bed: ms(0, bed), wake: ms(0, 7), inBed: (7 - bed) * 3600, asleep: asleep * 60, awake: awake * 60)
        }).page()
    }
}

private func cost(_ id: String, _ points: Double) -> BodySleep.Cost { .init(id: id, points: points) }

private let oneCause = Morning(asleep: 410, needed: 455, off: 10, awake: 20, score: 80, rows: [cost("hours", 18)])
private let quiet = Morning(asleep: 445, needed: 455, off: 5, awake: 12, score: 96, rows: [])
private let awakeFirst = Morning(
    asleep: 445, needed: 455, off: 55, awake: 65, score: 75, rows: [cost("broken", 13), cost("late", 8)])
private let early = Morning(asleep: 455, needed: 455, off: -190, awake: 12, score: 95, rows: [cost("early", 5)])

/// A need as the page is given it, in whole minutes.
private func need(load: Double, short: Double, yesterday: Double?, naps: Double = 0) -> BodySleep.Need {
    .init(
        total: 430 + load + short + naps, start: 430, load: load, short: short, naps: naps, held: nil,
        yesterday: yesterday, usualLoad: yesterday == nil ? nil : 11.6)
}

/// Nights from 11 PM to 7 AM with a heart rate each minute: 70, then 55 from the minute that makes the heart settle so
/// many minutes after falling asleep. `usual` is for the nights before day 0, and nil is a night with no heart rate.
private func heartNights(last: Int?, nights: Int = 60, usual: @escaping (Int) -> Int?) -> Made {
    func add(_ n: Int, _ record: inout BodyDays.Day) {
        record.night?.sleeping = [.init(start: ms(n, -1), end: ms(n, 7))]
        var (minutes, bpm): ([Int], [Double]) = ([], [])
        // The morning is of this night, and the last hour of the day is of the next one.
        let parts = [(n, 0..<420, 60), (n + 1, 1380..<1440, -1380)]
        for (night, range, since) in parts {
            guard night <= 0, let settle = night == 0 ? last : usual(night) else { continue }
            minutes += range
            // The middle value of a half hour is low from the one that starts 14 minutes before the drop, and the
            // middle of that half hour is a minute after it.
            bpm += range.map { $0 + since < settle - 1 ? 70 : 55 }
        }
        if !minutes.isEmpty { record.heart = .init(minute: minutes, bpm: bpm) }
    }
    return Made(nights: nights, before: add, last: { add(0, &$0) })
}

/// 40, 50 and 60 minutes in turn: 50 as a rule, and 10 apart.
private func about50(_ n: Int) -> Int? { [50, 40, 60][-n % 3] }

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
                expectAddsUp(hours, nil, inBed)
                for onTime in steps { expectAddsUp(hours, onTime, inBed) }
            }
        }
        var random = Mixed(state: 1)
        for _ in 0..<20_000 {
            let values = (0..<3).map { _ in Double.random(in: 0...1, using: &random) }
            expectAddsUp(values[0], values[1], values[2])
            expectAddsUp(values[0], nil, values[2])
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
            #expect(sum(page.parts, \.of) == 100 && page.parts!.dropFirst().allSatisfy { $0.points <= 0 })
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
        #expect([page.asleep, page.inBed, page.line] == [24_480, 27_540, 25_800])
        #expect(page.parts?.map(\.id) == ["hours", "late", "broken"])
        #expect(page.parts?.map(\.of) == [100, 0, 0])
        // 25 minutes for no Load, and a part of what the night before fell short.
        let need = page.need!
        #expect(need.start == 430 && need.load == 25 && need.short > 0 && need.naps == 0 && need.held == nil)
        #expect(need.start + need.load + need.short == need.total)
        // Half an hour later than usual.
        #expect([page.usualBed, page.bedOff] == [1380, 30] && page.fell == page.bed && page.awake == 3060)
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

    @Test func theNeedAlwaysAddsUp() {
        var random = Mixed(state: 7)
        for hard in [false, true] {
            for _ in 0..<60 {
                let asleep = Double.random(in: 3...8, using: &random)
                let nap = Double.random(in: 0...110, using: &random)
                let made = Made(nights: 45, before: { n, record in
                    if n == -1 {
                        record.night = night(n, asleep: asleep)
                        record.naps = [.init(start: ms(n, 14), end: ms(n, 16), asleep: nap * 60)]
                    }
                    if hard { record.heart = .init(minute: Array(720..<750), bpm: Array(repeating: 130, count: 30)) }
                })
                let need = made.page().need!
                #expect(need.start + need.load + need.short + need.naps + (need.held ?? 0) == need.total, "\(asleep) \(nap)")
                #expect(need.load > 0 && need.short >= 0 && need.naps <= 0 && (need.usualLoad != nil) == hard)
            }
        }
    }

    @Test func aHardDayAndAShortNightReachTheLimit() {
        let made = Made(
            nights: 40,
            before: { n, record in
                record.heart = .init(minute: (0..<30).map { 720 + $0 }, bpm: Array(repeating: 100, count: 30))
                if n >= -3 { record.night = night(n, asleep: 3) }
                if n == -1 { record.heart = .init(minute: (0..<300).map { 600 + $0 }, bpm: Array(repeating: 170, count: 300)) }
            })
        let need = made.page().need!
        #expect(need.total == 570 && need.held! < 0)
        #expect(need.start + need.load + need.short + need.held! == need.total)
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

    /// A night in stages, each in minutes: in bed from 11 PM for all of them.
    private func staged(_ day: Int, deep: Double, core: Double, rem: Double, awake: Double) -> BodyDays.Night {
        let asleep = (deep + core + rem) * 60
        return .init(
            bed: ms(day, -1), wake: ms(day, -1 + (asleep / 60 + awake) / 60), inBed: asleep + awake * 60, asleep: asleep,
            awake: awake * 60, core: core * 60, deep: deep * 60, rem: rem * 60)
    }

    @Test func theUsualOfTheStagesIsTheMeanOfTheSharesOfTheNightsBefore() {
        // Before: two kinds of night in turn, of 400 and 500 minutes. Deep is 20% and 10% of them, so 15% as a mean
        // of shares, and 14.4% of the minutes added up.
        let made = Made(
            nights: 60,
            before: { n, record in
                record.night = n % 2 == 0
                    ? self.staged(n, deep: 80, core: 180, rem: 120, awake: 20)
                    : self.staged(n, deep: 50, core: 300, rem: 100, awake: 50)
            },
            last: { $0.night = self.staged(0, deep: 30, core: 250, rem: 100, awake: 20) })
        let usual = made.page().usualStages!
        #expect([usual.deep, usual.core, usual.rem, usual.awake, usual.other] == [15, 53, 25, 7, 0])
        // Core and Awake both end in a half: the first of them takes the point that is left.
        // Deep was 7.5% of the night, and its spread is 5: not 2 of them away. Nothing else is far either.
        #expect(usual.above.isEmpty && usual.below.isEmpty)
        #expect(made.page().stageNights == nil && made.page().stageNightsNeeded == nil)
    }

    @Test func aStageWellAwayFromItsOwnSpreadIsNamed() {
        // Deep is 14 to 16% of each night before, and Core 54 to 56%.
        func before(_ n: Int, _ record: inout BodyDays.Day) {
            let deep = Double(56 + (abs(n) % 3) * 4)
            record.night = staged(n, deep: deep, core: 280 - deep, rem: 100, awake: 20)
        }
        let low = Made(nights: 40, before: before, last: { $0.night = self.staged(0, deep: 24, core: 256, rem: 100, awake: 20) })
        #expect(low.page().usualStages?.below == ["deep"] && low.page().usualStages?.above == ["core"])
        // 3 percent of the night off is outside the spread, and too little to name.
        let near = Made(nights: 40, before: before, last: { $0.night = self.staged(0, deep: 72, core: 208, rem: 100, awake: 20) })
        #expect(near.page().usualStages?.above == [] && near.page().usualStages?.below == [])
        let awake = Made(nights: 40, before: before, last: { $0.night = self.staged(0, deep: 54, core: 196, rem: 90, awake: 60) })
        #expect(awake.page().usualStages?.above == ["awake"])
    }

    @Test func theUsualOfTheStagesLeavesOutTheNightShownAndTheOnesTooFarBack() {
        let made = Made(
            nights: 60,
            before: { n, record in
                // Further back than 30 nights, another shape.
                record.night = n < -30
                    ? self.staged(n, deep: 200, core: 100, rem: 80, awake: 20)
                    : self.staged(n, deep: 40, core: 240, rem: 100, awake: 20)
            },
            last: { $0.night = self.staged(0, deep: 100, core: 100, rem: 100, awake: 100) })
        let usual = made.page().usualStages!
        #expect([usual.deep, usual.core, usual.rem, usual.awake, usual.other] == [10, 60, 25, 5, 0])
        // The day before day 0 has its own usual: 29 of these nights and one of the others.
        let before = made.page(-1).usualStages!
        #expect(before.deep == 11 && before.deep + before.core + before.rem + before.awake + before.other == 100)
    }

    @Test func theUsualOfTheStagesNeedsSevenNightsWithStages() {
        func made(_ staged: Int) -> BodySleep.Reply {
            Made(
                nights: 40,
                before: { n, record in
                    if n >= -staged { record.night = self.staged(n, deep: 60, core: 240, rem: 100, awake: 20) }
                },
                last: { $0.night = self.staged(0, deep: 60, core: 240, rem: 100, awake: 20) }
            ).page()
        }
        let six = made(6)
        #expect(six.stages != nil && six.usualStages == nil)
        #expect(six.stageNights == 6 && six.stageNightsNeeded == 7)
        #expect(made(0).stageNights == 0)
        let seven = made(7)
        #expect(seven.usualStages?.deep == 14 && seven.stageNights == nil && seven.stageNightsNeeded == nil)
        // A night without stages says nothing of them.
        let none = Made().page()
        #expect(none.usualStages == nil && none.stageNights == nil && none.stageNightsNeeded == nil)
    }

    @Test func theUsualPercentsAlwaysAddUpTo100() {
        var random = Mixed(state: 11)
        for _ in 0..<200 {
            let nights = (0..<9).map { _ in
                BodySleep.Stages(
                    deep: .random(in: 0...6000, using: &random), core: .random(in: 1...20_000, using: &random),
                    rem: .random(in: 0...9000, using: &random), awake: .random(in: 0...5000, using: &random),
                    other: Bool.random(using: &random) ? nil : .random(in: 60...3000, using: &random))
            }
            let usual = BodySleep.stageUsual(of: nights[0], Array(nights[1...]), settings)!
            #expect(usual.deep + usual.core + usual.rem + usual.awake + usual.other == 100)
        }
        #expect(BodySleep.percents([12.5, 50, 25, 12.5, 0]) == [13, 50, 25, 12, 0])
        // One under half a percent takes no point that is left.
        #expect(BodySleep.percents([33.4, 33.3, 32.9, 0.4]) == [34, 33, 33, 0])
        #expect(BodySleep.percents([0.4, 0.4, 0.4, 0.4, 98.4]) == [0, 0, 0, 0, 100])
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

    @Test func beforeThreeNightsBedtimeIsNotCounted() {
        let page = Made(nights: 2).page()
        #expect(page.parts?.map(\.id) == ["hours"] && page.parts?.map(\.of) == [100])
        #expect(page.onTimeNeeded == 3 && page.usualBed == nil && page.bedOff == nil)
        #expect(page.usual == nil && page.nights == 2 && page.nightsNeeded == 7)
    }

    @Test func theTitlesSayHowManyNightsWereUnderWhereTheNeedStarts() {
        #expect(Made().page().week?.title == "7:10 asleep or more on each of the last 7 nights.")
        let short = Made(before: { n, record in record.night = night(n, asleep: 7) }, last: { $0.night = night(0, asleep: 7) })
        #expect(short.page().week?.title == "Under 7:10 asleep on each of the last 7 nights.")
        #expect(short.page().month?.title == "Under 7:10 asleep on each of the last 30 nights.")
        #expect(short.page().half?.title == "Under 7:10 asleep in each of the last 26 weeks.")
        let some = Made(before: { n, record in if n >= -3 { record.night = night(n, asleep: 7) } })
        #expect(some.page().week?.title == "Under 7:10 asleep on 3 of the last 7 nights.")
        let gaps = Made(before: { n, record in
            if n == -1 || n == -2 { record.night = nil }
            if n == -3 { record.night = night(n, asleep: 7) }
        })
        #expect(gaps.page().week?.title == "Under 7:10 asleep on 1 of 5 nights with a reading.")
        // A day that is over is not "the last" 7.
        #expect(short.page(-1).week?.title == "Under 7:10 asleep on each of these 7 nights.")
    }

    // MARK: What cost the most (`docs/design/dec29-sleep-causes`)

    @Test func theCostsAreThoseOfTheDrawnMornings() {
        // 6:15 asleep of 8:10, 1:20 late and 40 minutes awake: time awake took 4, under the 5 of a row.
        let two = Morning(
            asleep: 375, needed: 490, off: 80, awake: 40, score: 45, rows: [cost("hours", 34), cost("late", 8)])
        // Bedtime is not counted yet, so it has no row.
        let missing = Morning(
            asleep: 410, needed: 455, off: 0, awake: 15, counted: false, score: 81, rows: [cost("hours", 18)])
        for morning in [two, oneCause, quiet, awakeFirst, early, missing] {
            #expect(morning.costs == morning.rows, "\(morning.score)")
        }
    }

    @Test func thePageHasTheCostsOfTheNightAndTheScoreOfToday() {
        for morning in [oneCause, quiet, awakeFirst, early] {
            let page = morning.page
            #expect(page.need?.total == morning.needed && page.bedOff == morning.off)
            #expect(page.score == morning.score && page.costs == morning.rows, "\(morning.score)")
            #expect(page.also == [] && page.need?.reason == nil)
        }
    }

    @Test func aCostUnderFivePointsHasNoRowAndThereAreTwoAtMost() {
        var random = Mixed(state: 11)
        for _ in 0..<20_000 {
            let values = (0..<3).map { _ in Double.random(in: 0...1, using: &random) }
            let parts = BodyScores.SleepParts(hours: values[0], late: values[1], broken: values[2], settings.sleep)
            let taken = BodySleep.points(parts)
            let all = [
                cost("hours", BodyScores.SleepParts(hours: 1, late: values[1], broken: values[2], settings.sleep).score - parts.score),
                cost("late", -taken[1].points), cost("broken", -taken[2].points),
            ]
            let rows = BodySleep.costs(parts, early: false, settings.sleep.cost)
            // The two largest of 5 or more: the sort keeps hours, bedtime, time awake on a tie.
            let wanted = all.enumerated().filter { $0.element.points >= 5 }
                .sorted { $0.element.points == $1.element.points ? $0.offset < $1.offset : $0.element.points > $1.element.points }
                .prefix(2).map(\.element)
            #expect(rows == wanted, "\(values)")
            #expect(rows.allSatisfy { $0.points >= 5 && $0.points == $0.points.rounded() })
        }
    }

    @Test func onATieBedtimeIsBeforeTimeAwakeAndFourPointsHaveNoRow() {
        // All the hours, and bedtime and time awake take 6 each.
        let tied = BodyScores.SleepParts(hours: 1, late: 0.2, broken: 0.3, settings.sleep)
        #expect(BodySleep.costs(tied, early: false, settings.sleep.cost) == [cost("late", 6), cost("broken", 6)])
        #expect(BodySleep.costs(tied, early: true, settings.sleep.cost) == [cost("early", 6), cost("broken", 6)])
        // 5 points is a row, 4 is none.
        let five = BodyScores.SleepParts(hours: 1, late: 0, broken: 0.25, settings.sleep)
        #expect(BodySleep.costs(five, early: false, settings.sleep.cost) == [cost("broken", 5)])
        let four = BodyScores.SleepParts(hours: 1, late: 0, broken: 0.2, settings.sleep)
        #expect(BodySleep.costs(four, early: false, settings.sleep.cost) == [])
    }

    @Test func theReasonForAHigherNeedFollowsTheTwoLimits() {
        func reason(load: Double, short: Double, yesterday: Double?, naps: Double = 0) -> String? {
            BodySleep.reason(need(load: load, short: short, yesterday: yesterday, naps: naps), settings)
        }
        // The drawn morning: a Load of 14.5 added 40 minutes and the night before 20.
        #expect(reason(load: 40, short: 20, yesterday: 14.5) == "hard")
        // An ordinary day names none: a usual Load already adds about 25 minutes.
        #expect(reason(load: 25, short: 0, yesterday: 11.6) == nil)
        #expect(reason(load: 31, short: 0, yesterday: 12.9) == nil)
        #expect(reason(load: 32, short: 0, yesterday: 13) == "hard")
        #expect(reason(load: 25, short: 19, yesterday: 11.6) == nil)
        #expect(reason(load: 25, short: 20, yesterday: 11.6) == "short")
        // Both hold: the one that added more minutes, and the hard day on a tie.
        #expect(reason(load: 40, short: 45, yesterday: 14.5) == "short")
        #expect(reason(load: 40, short: 40, yesterday: 14.5) == "hard")
        // With no Load yesterday a usual one is counted, and no reason is named.
        #expect(reason(load: 25, short: 0, yesterday: nil) == nil)
        #expect(reason(load: 25, short: 30, yesterday: nil) == "short")
        // Naps took off more than the day added: no more was needed than where the need starts.
        #expect(reason(load: 40, short: 0, yesterday: 14.5, naps: -60) == nil)
    }

    @Test func aShortNightBeforeIsNamedFromTwentyMinutes() {
        func page(short: Double) -> BodySleep.Reply {
            Made(before: { n, record in if n == -1 { record.night = night(n, asleep: (455 - short) / 60) } }).page()
        }
        // 44 minutes short adds 20, and 40 adds 18.
        let named = page(short: 44)
        #expect(named.need?.short == 20 && named.need?.reason == "short" && named.need?.yesterday == nil)
        let ordinary = page(short: 40)
        #expect(ordinary.need?.short == 18 && ordinary.need?.reason == nil)
    }

    @Test func aHardDayBeforeIsNamed() {
        func page(hard: Bool) -> BodySleep.Reply {
            Made(nights: 40, before: { n, record in
                record.heart = .init(minute: (0..<30).map { 720 + $0 }, bpm: Array(repeating: 100, count: 30))
                if hard, n == -1 {
                    record.heart = .init(minute: (0..<300).map { 600 + $0 }, bpm: Array(repeating: 170, count: 300))
                }
            }).page()
        }
        let need = page(hard: true).need!
        #expect(need.yesterday! >= settings.week.hardLoad && need.reason == "hard")
        let usual = page(hard: false).need!
        #expect(usual.yesterday! < settings.week.hardLoad && usual.reason == nil && usual.load > 0)
    }

    @Test func theHeartLineShowsWhenSettlingTookAnHourOverTheUsual() {
        // The drawn line: 2:10 to reach its low, against a usual of 50 minutes.
        let slow = heartNights(last: 130, usual: about50)
        let page = slow.page()
        #expect(page.also == [.init(id: "heart", minutes: 130, usual: 50)])
        // It can show on a morning when nothing cost much, and it is in no score.
        #expect(page.costs == [] && page.score == slow.screen.sleep)
        #expect(page.score == heartNights(last: 50, usual: about50).page().score)
        // An hour over it shows, a minute less does not.
        #expect(heartNights(last: 110, usual: about50).page().also?.map(\.minutes) == [110])
        #expect(heartNights(last: 109, usual: about50).page().also == [])
        #expect(heartNights(last: 50, usual: about50).page().also == [])
    }

    @Test func theHeartLineNeedsOneAndAHalfSpreadsToo() {
        // 15, 75 and 135 minutes in turn: 75 as a rule and 50 apart, so an hour over it is still his own spread.
        func wide(_ n: Int) -> Int? { [75, 15, 135][-n % 3] }
        let (mean, spread) = BodyScores.spread((1...30).map { Double(wide(-$0)!) }, 7)!
        #expect(mean == 75 && spread * 1.5 > 74 && spread * 1.5 < 75)
        #expect(heartNights(last: 149, usual: wide).page().also == [])
        #expect(heartNights(last: 150, usual: wide).page().also == [.init(id: "heart", minutes: 150, usual: 75)])
    }

    @Test func theHeartLineNeedsSevenNightsAndAHeartRate() {
        #expect(heartNights(last: 130) { $0 >= -6 ? about50($0) : nil }.page().also == [])
        #expect(heartNights(last: 130) { $0 >= -7 ? about50($0) : nil }.page().also?.count == 1)
        // Only the 30 nights before count.
        #expect(heartNights(last: 130) { $0 < -30 ? about50($0) : nil }.page().also == [])
        #expect(heartNights(last: nil, usual: about50).page().also == [])
        #expect(Made().page().also == [])
    }

    @Test func noNightHasNoCosts() {
        let page = Made(last: { $0.night = nil }).page()
        #expect(page.costs == nil && page.also == nil)
    }
}
