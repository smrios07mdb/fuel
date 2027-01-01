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

/// Stretches of even heart rate, each as the hour it begins, its minutes and its beats a minute.
private func heart(_ stretches: [(Double, Int, Double)]) -> BodyDays.Heart {
    let minutes = stretches.flatMap { from, count, bpm in (0..<count).map { (Int(from * 60) + $0, bpm) } }
    return .init(minute: minutes.map(\.0), bpm: minutes.map(\.1))
}

private func workout(
    _ day: Int, from hour: Double, minutes: Int, _ name: String, fuel: Bool? = nil, effort: Double? = nil
) -> BodyDays.Workout {
    .init(
        start: ms(day, hour), end: ms(day, hour) + Double(minutes) * 60_000, name: name, effort: effort,
        estimated: nil, fuel: fuel)
}

/// The made-up day of the pictures: a walk at 7:30, lifting at noon and a little in the evening.
private let walking = (7.5, 35, 105.0)
private let lifting = (12.0, 70, 128.0)
private let evening = (17.0, 20, 112.0)

/// A night like the others and a day with a walk and some lifting, a little more or less by the day.
private func usualDay(_ day: Int) -> BodyDays.Day {
    var record = BodyDays.Day(k: key(day))
    let move = Double(abs(day) % 3) - 1
    record.night = .init(
        bed: ms(day, -1), wake: ms(day, 7), inBed: 8 * 3600, asleep: (7.4 + move * 0.2) * 3600)
    (record.hrv, record.hrvReadings, record.resting) = (50 + move * 5, 80, 55)
    (record.breathing, record.wrist) = (14 + move * 0.3, 34.5 + move * 0.1)
    record.heart = heart([(7.5, 30, 105), (12, 40 + Int(move) * 15, 125)])
    record.workouts = [
        workout(day, from: 7.5, minutes: 30, "Walking"), workout(day, from: 12, minutes: 60, "Strength training"),
    ]
    return record
}

private func pictured(_ record: inout BodyDays.Day) {
    record.heart = heart([walking, lifting, evening])
    record.workouts = [
        workout(0, from: 7.5, minutes: 35, "Walking"), workout(0, from: 12, minutes: 70, "Strength training", fuel: true),
    ]
}

/// The points of one minute at `bpm`, for a resting 55 and a top of 180 at age 40.
private func points(_ bpm: Double) -> Double {
    let x = (bpm - 55) / 125
    return x < 0.25 ? 0 : x * 0.64 * exp(4 * x)
}
private func load(_ points: Double) -> Double { min((4.0 * log(1 + points / 13) * 10).rounded() / 10, 21) }
/// What a minute of lifting adds.
private let lifted = 2.4

private struct Made {
    var days: [BodyDays.Day]
    var log = TrainingLog(age: 40)

    init(nights: Int = 330, _ change: (Int, inout BodyDays.Day) -> Void = { _, _ in }) {
        days = (-nights...0).map { n in
            var day = usualDay(n)
            change(n, &day)
            return day
        }
    }

    /// The page of `day`, seen at `now`. Without one, the day after, when the day is over.
    func page(_ day: Int = 0, now: Date? = nil, readUntil: Date? = nil) -> BodyLoad.Reply {
        let now = now ?? date(day + 1, 12)
        return BodyLoad.reply(
            days, log, day: date(day), readUntil: readUntil ?? now, now: now, settings: settings, calendar: calendar)
    }

    func screen(_ day: Int = 0, now: Date? = nil) -> BodyScreen.Reply {
        let now = now ?? date(day + 1, 12)
        return BodyScreen.reply(
            days, log, day: date(day), readUntil: now, now: now, settings: settings, calendar: calendar)
    }
}

/// Days that are not all alike: walks, lifting by ticked sets, an effort score alone and hard evenings.
private let mixed: Made = {
    var made = Made { n, day in
        switch abs(n) % 5 {
        case 1: day.heart = heart([(6.25, 45, 135), (18.5, 55, 150)])
        case 2:
            day.heart = heart([(13, 5, 90)])
            day.workouts = [workout(n, from: 9, minutes: 40, "Cycling", effort: 6)]
        case 3: day.workouts = [workout(n, from: 17, minutes: 65, "Strength training", fuel: true)]
        case 4: day.heart = heart([(0.5, 30, 125), (23.2, 48, 140)])
        default: break
        }
    }
    made.log.sets = (-40...0).flatMap { n in
        (0..<6).map { TrainingLog.HardSet(day: key(n), at: ms(n, 17 + Double($0) * 0.15)) }
    }
    return made
}()

@Suite struct BodyLoadTests {
    @Test(arguments: [0, -1, -2, -3, -4, -5, -13, -100])
    func theLastPointOfTheLineIsTheDaysLoad(_ day: Int) throws {
        let page = mixed.page(day)
        let line = try #require(page.line)
        #expect(page.load != nil && line.last?.load == page.load)
        // The number on Today too.
        #expect(page.load == mixed.screen(day).load)
        #expect(line.first == .init(at: 0, load: 0))
        #expect(line.map(\.at) == line.map(\.at).sorted() && line.last?.at == 1440)
        #expect(zip(line, line.dropFirst()).allSatisfy { $0.load <= $1.load })
        // By the hour.
        #expect(line.dropLast().allSatisfy { $0.at % 60 == 0 })
    }

    @Test func aLightWalkMakesTheDaysLoadAndHasItsShare() throws {
        // 85 is 24% of the way from 55 to 180: too easy for effort points, and enough for the quick start.
        let made = Made { n, day in
            guard n == 0 else { return }
            day.heart = heart([(9, 30, 85)])
            day.workouts = [workout(0, from: 9, minutes: 30, "Walking")]
        }
        let page = made.page()
        let line = try #require(page.line)
        #expect(page.load! > 0.5 && line.last?.load == page.load && line[9].load == 0 && line[10].load == page.load)
        #expect(zip(line, line.dropFirst()).allSatisfy { $0.load <= $1.load })
        #expect(page.load == made.screen().load)
        let session = try #require(page.sessions?.first)
        // Its own Load has no quick start.
        #expect(session.load == 0 && session.share == 100 && page.rest == 0)
    }

    @Test func thePartsOfALightDayAddUpWithWhatEachDidToItsLoad() throws {
        let made = Made { n, day in
            guard n == 0 else { return }
            day.heart = heart([(9, 10, 105), (15, 20, 85)])
            day.workouts = [workout(0, from: 9, minutes: 10, "Walking")]
        }
        let page = made.page()
        let walk = try #require(page.sessions?.first)
        #expect(walk.share + page.rest! == 100)
        // The easy minutes after it are part of the Load, so the walk is not all of it.
        #expect(walk.share > 50 && walk.share < 100 && page.rest! > 0)
    }

    @Test func aDayThatIsNotOverStopsAtTheLastReadOfHealth() throws {
        let made = Made { n, day in if n == 0 { pictured(&day) } }
        // The evening has not happened yet at 2:10 PM.
        var sofar = made
        sofar.days[sofar.days.count - 1].heart = heart([walking, lifting])
        let page = sofar.page(now: date(0, 14 + 10.0 / 60))
        let line = try #require(page.line)
        #expect(line.last == .init(at: 850, load: page.load!))
        #expect(line.dropLast().last?.at == 840 && line.count == 16)
        // A read before the last minute that counts still reaches it.
        let early = sofar.page(now: date(0, 14), readUntil: date(0, 9))
        #expect(early.line?.last?.at == 13 * 60 + 10 && early.line?.last?.load == early.load)
    }

    @Test(arguments: [0, -1, -2, -3, -4, -5, -13])
    func theSharesAddUpToTheWhole(_ day: Int) throws {
        let page = mixed.page(day)
        let sessions = try #require(page.sessions)
        #expect(sessions.map(\.share).reduce(0, +) + page.rest! == 100)
        #expect(sessions.allSatisfy { $0.share >= 0 } && page.rest! >= 0)
        #expect(sessions.map(\.share) == sessions.map(\.share).sorted(by: >))
    }

    @Test func aShareIsASessionsPointsOfTheDaysAndNeverOneLoadByAnother() throws {
        let page = Made { n, day in if n == 0 { pictured(&day) } }.page()
        let walk = 35 * points(walking.2)
        let lift = 70 * points(lifting.2) + 70 * lifted
        let rest = 20 * points(evening.2)
        let total = walk + lift + rest
        #expect(page.load == load(total))
        let sessions = try #require(page.sessions)
        #expect(sessions.map(\.name) == ["Strength training", "Walking"])
        #expect(sessions.map(\.minutes) == [70, 35])
        #expect(sessions.map(\.load) == [load(lift), load(walk)])
        let exact = BodyLoad.percents([lift, walk, rest])
        #expect(sessions.map(\.share) + [page.rest!] == exact)
        #expect(sessions.map(\.fuel) == [true, nil])
        for (session, mine) in zip(sessions, [lift, walk]) {
            #expect(abs(Double(session.share) - mine / total * 100) < 1)
            // The walk's Load is far more of the day's Load than its effort is of the day's.
            #expect(abs(Double(session.share) - session.load! / page.load! * 100) > 10)
        }
    }

    @Test func percentsAlwaysAddUpTo100() {
        #expect(BodyLoad.percents([1, 1, 1]) == [34, 33, 33])
        #expect(BodyLoad.percents([2, 1]) == [67, 33])
        #expect(BodyLoad.percents([5, 0]) == [100, 0])
        #expect(BodyLoad.percents([0, 0]) == [0, 0])
        for n in 1...9 {
            let parts = (1...n).map { Double($0 * $0 + 3) / 7 }
            #expect(BodyLoad.percents(parts).reduce(0, +) == 100)
        }
    }

    @Test func twoRecordsOfOneSessionAreOne() throws {
        var made = Made { n, day in
            guard n == 0 else { return }
            pictured(&day)
            // The watch's own record of the lifting begins earlier and ends later than mTOR's.
            day.workouts.append(workout(0, from: 11.9, minutes: 90, "Strength training"))
        }
        made.log.sets = [TrainingLog.HardSet(day: key(0), at: ms(0, 12.5))]
        let sessions = try #require(made.page().sessions)
        #expect(sessions.map(\.name) == ["Strength training", "Walking"])
        #expect(sessions[0].fuel == true && sessions[0].minutes == 90 && sessions[0].sets == 1)
        let page = made.page()
        #expect(sessions.map(\.share).reduce(0, +) + page.rest! == 100)
    }

    /// Day 0 with these workouts and this heart rate. The ticks are hours of the day.
    private func sessions(
        _ workouts: [BodyDays.Workout], _ beats: [(Double, Int, Double)], ticks: [Double] = []
    ) throws -> (list: [BodyLoad.Session], page: BodyLoad.Reply) {
        var made = Made { n, day in if n == 0 { (day.workouts, day.heart) = (workouts, heart(beats)) } }
        made.log.sets = ticks.map { TrainingLog.HardSet(day: key(0), at: ms(0, $0)) }
        let page = made.page()
        let list = try #require(page.sessions)
        #expect(list.map(\.share).reduce(0, +) + page.rest! == 100)
        return (list.sorted { $0.start < $1.start }, page)
    }

    @Test(arguments: [1, 6]) func aWalkThatRunsIntoLiftingStaysItself(_ shared: Int) throws {
        let (list, page) = try sessions(
            [
                workout(0, from: 11.5, minutes: 30 + shared, "Walking"),
                workout(0, from: 12, minutes: 70, "Strength training", fuel: true),
            ], [(11.5, 30, 105), lifting])
        #expect(list.map(\.name) == ["Walking", "Strength training"])
        #expect(list.map(\.minutes) == [30 + shared, 70])
        // The minutes they share are the walk's, and are counted once.
        let both = points(lifting.2) + lifted
        let walk = 30 * points(105) + Double(shared) * both
        #expect(list.map(\.share) + [page.rest!] == BodyLoad.percents([walk, Double(70 - shared) * both, 0]))
        #expect(page.rest == 0 && page.restTrace == nil)
    }

    @Test func aLateTickAddsNoMinutesAndAWalkInTheWaitStaysItself() throws {
        // The last set is ticked at 6 PM. The walk at 3 PM is in the wait before it.
        let (list, page) = try sessions(
            [
                workout(0, from: 12, minutes: 360, "Strength training", fuel: true),
                workout(0, from: 15, minutes: 35, "Walking"),
            ], [(12, 60, 128), (15, 35, 105), evening], ticks: [12.5, 13, 18])
        #expect(list.map(\.name) == ["Strength training", "Walking"])
        #expect(list.map(\.minutes) == [60, 35] && list[0].sets == 3)
        let parts = [60 * (points(128) + lifted), 35 * points(105), 20 * points(112)]
        #expect(list.map(\.share) + [page.rest!] == BodyLoad.percents(parts))
    }

    @Test(arguments: [true, nil]) func aLiftOverThreeHoursHasNoLengthAndItsWorkIsInTheRest(_ fuel: Bool?) throws {
        let (list, page) = try sessions(
            [workout(0, from: 12, minutes: 300, "Strength training", fuel: fuel), workout(0, from: 7.5, minutes: 35, "Walking")],
            [walking, lifting])
        #expect(list.map(\.minutes) == [35, nil] && list[1].share == 0 && list[1].trace == nil)
        #expect([list[0].share, page.rest!] == BodyLoad.percents([35 * points(105), 70 * points(128)]))
        #expect(page.reached?.during == nil)
    }

    @Test func anotherRecordGivesALiftThatWasNeverEndedItsLength() throws {
        let (list, _) = try sessions(
            [
                workout(0, from: 12, minutes: 300, "Strength training", fuel: true),
                workout(0, from: 12, minutes: 70, "Functional strength training"),
            ], [lifting])
        #expect(list.count == 1 && list[0].fuel == true && list[0].minutes == 70 && list[0].share == 100)
    }

    @Test func aLongWalkKeepsItsLength() throws {
        let (list, _) = try sessions([workout(0, from: 9, minutes: 240, "Walking")], [(9, 240, 105)])
        #expect(list.map(\.minutes) == [240] && list[0].share == 100)
    }

    @Test func twoLiftsThatOnlyTouchAreTwo() throws {
        let (list, _) = try sessions(
            [workout(0, from: 12, minutes: 41, "Strength training"), workout(0, from: 12 + 40.0 / 60, minutes: 40, "Strength training")],
            [(12, 80, 128)])
        #expect(list.map(\.minutes) == [41, 40])
    }

    @Test func aTraceIsNotNothing() throws {
        // Two easy minutes against hours of hard ones, and a walk with no minute that counts.
        let (list, page) = try sessions(
            [workout(0, from: 9, minutes: 120, "Cycling"), workout(0, from: 14, minutes: 30, "Walking")],
            [(9, 120, 160), (14, 30, 60), (17, 2, 90)])
        #expect(list.map(\.share) == [100, 0] && list[1].trace == nil)
        #expect(page.rest == 0 && page.restTrace == true)
    }

    @Test func aWorkoutPastMidnightGivesTheNextDayItsMinutes() throws {
        let made = Made { n, day in
            if n == -1 {
                day.workouts = [workout(-1, from: 23.5, minutes: 60, "Dance")]
                day.heart = heart([(23.5, 30, 140)])
            }
            if n == 0 {
                (day.workouts, day.heart) = ([], heart([(0, 30, 140)]))
            }
        }
        let sessions = try #require(made.page().sessions)
        #expect(sessions.map(\.name) == ["Dance"] && sessions[0].minutes == 30 && sessions[0].share == 100)
        #expect(made.page().rest == 0 && made.page().line?[1].load == made.page().load)
    }

    @Test func theUsualDayEndsAtTheUsual() throws {
        let page = Made { n, day in if n == 0 { pictured(&day) } }.page()
        let usual = try #require(page.usualLine)
        #expect(page.usual != nil && usual.count == 25)
        #expect(usual.first == .init(at: 0, load: 0) && usual.last == .init(at: 1440, load: page.usual!))
        #expect(zip(usual, usual.dropFirst()).allSatisfy { $0.load <= $1.load })
        // Every earlier day had nothing before 7 and its walk by 9.
        #expect(usual[7].load == 0 && usual[9].load > 0)
        #expect(page.days == 30 && page.need == 7)
    }

    /// Nights enough for ATP, and heart rate on the last `full` days before day 0 and on day 0.
    private func since(_ full: Int) -> Made {
        Made { n, day in
            if n < -full {
                day.heart = nil
                day.workouts = []
            }
        }
    }

    @Test func theAimStartsAfterSevenFullDays() {
        for full in [0, 2, 6] {
            let page = since(full).page()
            #expect(page.load != nil && page.days == full && page.need == 7)
            #expect(page.loadTo == nil && page.usual == nil && page.usualLine == nil && page.spread == nil)
            // The ATP word is there: what is missing is the days.
            #expect(page.band != nil && page.line != nil && page.sessions != nil)
        }
        let page = since(7).page()
        #expect(page.days == 7 && page.loadTo != nil && page.usual != nil && page.usualLine != nil)
        // Today's own Load is in none of it.
        var bigger = since(6)
        bigger.days[bigger.days.count - 1].heart = heart([(10, 90, 170)])
        #expect(bigger.page().days == 6 && bigger.page().loadTo == nil)
    }

    @Test func noATPThisMorningMeansNoAimAndTheUsualStays() {
        let page = Made { n, day in if n == 0 { day.night = nil } }.page()
        #expect(page.band == nil && page.loadTo == nil && page.spread == nil && page.reached == nil)
        #expect(page.usual != nil && page.days == 30 && page.line != nil && page.usualLine != nil)
    }

    @Test func aDayWithNothingReadHasNoLineAndNoShares() {
        let made = Made { n, day in if n == 0 { (day.heart, day.workouts) = (nil, []) } }
        let page = made.page()
        #expect(page.ok && page.load == nil && page.line == nil && page.sessions == nil && page.rest == nil)
        #expect(page.walk == nil && page.reached == nil && page.passed == nil)
        #expect(page.loadTo != nil && page.usual != nil)
        #expect(page.week?.title == "No Load that day. The six days before are below.")
        #expect(made.page(now: date(0, 12)).week?.title == "No Load today. The six days before are below.")
    }

    @Test func aDayWithOnlyEasyMinutesHasALoadOfZeroAndNoShares() {
        let page = Made { n, day in
            if n == 0 { (day.heart, day.workouts) = (heart([(9, 60, 60)]), []) }
        }.page()
        #expect(page.load == 0 && page.line?.last?.load == 0)
        #expect(page.sessions == nil && page.rest == nil)
    }

    @Test func whenTheLoadGotToItsAim() throws {
        let made = Made { n, day in if n == 0 { pictured(&day) } }
        let page = made.page()
        let from = try #require(page.loadFrom)
        let reached = try #require(page.reached)
        // The first minute by whose end the Load is in the aim.
        let walk = 35 * points(walking.2)
        var at = 0
        while load(walk + Double(at) * (points(lifting.2) + lifted)) < from { at += 1 }
        #expect(reached.at == ms(0, 12) + Double(at) * 60_000)
        #expect(reached.during?.name == "Strength training")
        #expect((page.passed != nil) == (page.load! > page.loadTo!))
    }

    @Test func theAimNamesTheSpreadItWasWorkedOutFrom() throws {
        let page = Made().page(now: date(0, 12))
        let spread = try #require(page.spread)
        #expect(spread >= 2 && page.plain != nil)
        // Days far under what a walk brings: a floor holds the aim up.
        let light = Made { n, day in
            (day.heart, day.workouts) = (heart([(9, 4, 110)]), [])
        }.page()
        #expect(light.plain == false && light.floored == true && light.spread == 2)
        #expect(light.loadTo! >= 6)
    }

    @Test func anEasyWalkAddsWhatLoadsRuleSays() throws {
        let page = Made { n, day in if n == 0 { pictured(&day) } }.page(now: date(0, 23))
        // His walks of the last 30 days are all at 105 bpm: 30 more minutes of one.
        let total = 35 * points(105) + 70 * (points(128) + lifted) + 20 * points(112)
        #expect(page.walk == ((load(total + 30 * points(105)) - page.load!) * 10).rounded() / 10)
        #expect(Made { _, day in day.workouts = [] }.page(now: date(0, 23)).walk == nil)
        // Only for the day that is not over.
        #expect(Made().page().walk == nil)
    }

    @Test func howItHasMoved() throws {
        let made = Made { n, day in
            // Two hard days this week, and a day with nothing.
            if n == -5 || n == -4 { day.heart = heart([(10, 90, 165)]) }
            if n == -3 { (day.heart, day.workouts) = (nil, []) }
        }
        let page = made.page(now: date(0, 12))
        let week = try #require(page.week)
        #expect(week.marks.map(\.k) == (-6...0).map(key))
        #expect(week.marks[1].over == true && week.marks[2].over == true && week.marks[3].value == nil)
        #expect(week.marks.last?.soFar == true && week.marks.dropLast().allSatisfy { $0.soFar == nil })
        #expect(week.title.hasPrefix("Over your aim on 2 of the last 7 days") || week.title.hasPrefix("Over your aim on 3 of"))
        #expect(page.month?.marks.count == 30 && page.month?.title.contains("30 days") == true)
        let half = try #require(page.half)
        #expect(half.marks.count == 26 && half.marks.last?.to == key(0) && half.marks.first?.k == key(-181))
        // Full days only: today is left out, and so is the day with nothing.
        let full = (-6 ... -1).compactMap { n in made.screen(n).load }
        #expect(full.count == 5)
        #expect(page.last7?.value == ((full.reduce(0, +) / 5) * 10).rounded() / 10)
        #expect(page.last7?.usual == page.usual && page.last7?.diff != nil && page.last30?.diff != nil)
    }

    @Test func theTitlesOfAShortStart() {
        #expect(since(2).page().week?.title == "Three days so far.")
        #expect(since(0).page().week?.title == "One day so far.")
        let none = Made { _, day in (day.heart, day.workouts) = (nil, []) }.page()
        #expect(none.ok && none.load == nil && none.week == nil && none.month == nil && none.half == nil)
    }

    @Test func thePageIsReadFromTheFiles() throws {
        let folder = URL.temporaryDirectory.appending(path: "load-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder.appending(path: "Body"), withIntermediateDirectories: true)
        for (month, days) in Dictionary(grouping: Made().days, by: { $0.k.prefix(7) }) {
            try JSONEncoder().encode(days).write(to: folder.appending(path: "Body/\(month).json"))
        }
        let page = try BodyLoad.reply(folder: folder, day: key(-1), now: date(0, 12), calendar: calendar)
        let screen = try BodyScreen.reply(folder: folder, day: key(-1), now: date(0, 12), calendar: calendar)
        #expect(page.ok && page.load == screen.load && page.loadTo == screen.loadTo)
        #expect(page.line?.last?.load == screen.load)
        #expect(try !BodyLoad.reply(folder: folder, day: "not a day", calendar: calendar).ok)
    }
}
