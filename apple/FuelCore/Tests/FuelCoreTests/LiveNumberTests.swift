import Foundation
import Testing

@testable import FuelCore

// The live ATP on the iPhone, and which one counts (`docs/watch-sync.md`, "Live ATP on the iPhone"). Every number and every
// day here is made up.

private let calendar = HealthDays.calendar(TimeZone(identifier: "UTC")!)
private let settings = try! ScoreSettings.bundled()
/// Tuesday 2030-01-01.
private let midnight = Date(timeIntervalSince1970: 1_893_456_000)
private let today = "2030-01-01"

private func at(_ hour: Double) -> Date { midnight + hour * 3600 }
private func ms(_ hour: Double) -> Int64 { at(hour).milliseconds }

/// The scores both sides go by: he woke at 6:30.
private let body: PackBody = {
    var body = PackBody(day: today)
    body.ready = .init(day: today, value: 70, band: "Go", from: 11.5, to: 14.5)
    body.loadTop = 21
    (body.sleep, body.load) = (.init(day: today, value: 78), .init(day: today, value: 1))
    var live = PackBody.Live()
    (live.wake, live.resting, live.top, live.loadAtWake) = (Double(ms(6.5)), 55, 180, 0)
    live.points = effortPoints(1)
    (live.load, live.recentLoad, live.active, live.recentActive) = (11, 11, 600, 600)
    (live.sleep, live.recentSleep) = (82, 82)
    live.heartByHour = Array(repeating: .init(mean: 60, spread: 5), count: 24)
    live.hrvByHour = Array(repeating: .init(mean: 50, spread: 8), count: 24)
    (live.hoursAwake, live.bedtime, live.zone) = (15.5, -120, "UTC")
    body.live = live
    return body
}()

/// A made-up day in Apple Health: a heart rate every 5 minutes, a nap at 1 PM, far over his usual from 2 to 5 PM, a run
/// at 6 PM.
private func health(to hour: Double) -> MadeUpHealth {
    let health = MadeUpHealth(calendar)
    var held = MadeUpHealth.Held()
    for i in 0..<Int(hour * 12) {
        let clock = Double(i) / 12
        let bpm: Double = (18..<19).contains(clock) ? 150 : (14..<17).contains(clock) ? 78 : clock < 6.5 ? 52 : 61
        held.totals[.heart, default: []].append(.init(start: at(clock), end: at(clock), value: bpm + Double(i % 3)))
        // One is under way as he wakes.
        held.totals[.active, default: []].append(
            .init(start: at(clock - 1 / 24), end: at(clock + 1 / 24), value: clock >= 18 && clock < 19 ? 35 : 2.5))
        held.totals[.steps, default: []].append(.init(start: at(clock), end: at(clock + 1 / 60), value: Double(i % 4) * 12))
        if i % 6 == 0 { held.samples[.hrv, default: []].append(.init(start: at(clock), end: at(clock + 1 / 60), value: 40 + Double(i % 9))) }
    }
    let phone = "com.apple.health.PHONE"
    held.sleep = [
        .init(start: at(-2), end: at(6.5), stage: .core, source: MadeUpHealth.watch),
        .init(start: at(13), end: at(14), stage: .core, source: MadeUpHealth.watch),
        .init(start: at(12.5), end: at(14), stage: .inBed, source: phone),
    ].filter { $0.end <= at(hour) }
    if hour >= 19 {
        held.sessions = [
            .init(workout: .init(start: at(18), end: at(19), name: "Running", seconds: 3600, kcal: 400, source: MadeUpHealth.watch))
        ]
    }
    health.held = held
    return health
}

/// The same readings as `LiveReader` takes them on the watch, in small reads through the day.
private func onTheWatch(_ health: MadeUpHealth, reads: [Double], own: WorkoutStore.Own = .init()) async throws -> LiveReady? {
    var day = LiveDay(body, now: at(reads[0]), calendar)
    let held = health.held
    for hour in reads {
        let now = at(hour)
        let from = try #require(day.next(body, now: now, atOnce: true, calendar: calendar))
        let woke = try #require(from.sinceWaking)
        let heart = try await health.totals(.heart, in: from.heart..<now, every: DateComponents(minute: 1), only: nil)
        let steps = try await health.totals(
            .steps, in: midnight..<now, every: DateComponents(minute: BodyDays.stepMinutes), only: nil)
        let until = own.began(now: now, settings).map { Date(timeIntervalSince1970: $0 / 1000) }
        day.take(
            heart: heart.map { .init(at: $0.start, bpm: $0.value) }, from: from.heart,
            sleep: held.sleep.filter { $0.start >= woke && $0.end <= now && $0.stage != .inBed },
            workouts: held.sessions.map(\.workout).filter { $0.end <= now }
                .map { .init(start: $0.start, end: $0.end, name: "Workout", source: $0.source) },
            hrv: (
                try await health.samples(.hrv, from: woke, to: nil, starting: true),
                Dictionary(uniqueKeysWithValues: steps.map { ($0.start, $0.value) })
            ), active: try await health.burned(from: woke, to: until), now: now, calendar: calendar)
    }
    return LiveReady(body, day, own: own, now: at(reads.last!), settings: settings, calendar: calendar)
}

private func temporary() -> URL { .temporaryDirectory.appending(path: "live-\(UUID().uuidString)") }

@Suite struct LiveOnThePhoneTests {
    private func read(
        _ health: MadeUpHealth, _ hour: Double, after: LiveDay? = nil, in folder: URL = temporary(), waiting: [String] = [],
        underWay: Int64? = nil, atOnce: Bool = true
    ) async throws -> (day: LiveDay?, live: LiveReady?) {
        try await HealthReads(health, calendar: calendar).live(
            body, after: after, in: folder, waiting: waiting, underWay: underWay, atOnce: atOnce, now: at(hour))
    }

    @Test(arguments: [7, 10.25, 13.5, 14.5, 17.5, 18.5, 19.25, 23.5])
    func theSameReadingsGiveTheSameNumberOnBoth(_ hour: Double) async throws {
        let health = health(to: hour)
        let mine = try #require(try await read(health, hour).live)
        let reads = stride(from: 6.75, to: hour, by: 1.5) + [hour]
        let watch = try #require(try await onTheWatch(health, reads: Array(reads)))
        #expect((mine.shown, mine.value, mine.band) == (watch.shown, watch.value, watch.band))
        #expect((mine.activity, mine.vitals, mine.sleep, mine.late) == (watch.activity, watch.vitals, watch.sleep, watch.late))
        #expect(mine.newest == watch.newest && mine.newest == Double(ms((hour * 12).rounded(.down) / 12 - 1 / 12)))
    }

    @Test func theDayMovesTheNumberInEachWay() async throws {
        func number(_ hour: Double) async throws -> LiveReady { try #require(try await read(health(to: hour), hour).live) }
        let (morning, napped, evening) = (try await number(10), try await number(14.5), try await number(23.5))
        #expect(napped.sleep.readings["nap"] != nil && morning.sleep.readings["nap"] == nil)
        #expect((evening.vitals.readings["dayHeart"] ?? 0) < 0 && evening.late > 0)
        #expect(evening.shown < morning.shown)
    }

    @Test func readingsThatCameHoursLateCountAtTheNextRead() async throws {
        let all = health(to: 17.5), late = health(to: 17.5)
        // With the watch away since noon.
        late.held.totals[.heart]?.removeAll { $0.start >= at(12) }
        let before = try await read(late, 17.4)
        #expect(before.live?.newest == Double(ms(12 - 1 / 12.0)))
        late.held = all.held
        let after = try await read(late, 17.5, after: before.day)
        #expect(after.live == (try await read(all, 17.5).live) && after.live != before.live)
    }

    @Test func aLockedPhoneGivesNoNumberRatherThanOneFromAPart() async throws {
        let health = health(to: 10)
        _ = try await read(health, 10)
        for answers in 0..<health.asked {
            health.forget()
            health.locksAfter = answers
            await #expect(throws: (any Error).self) { _ = try await read(health, 10) }
        }
    }

    @Test func healthIsNotAskedAgainWithin5MinutesUnlessAtOnce() async throws {
        let health = health(to: 10)
        let first = try await read(health, 10)
        health.forget()
        let soon = try await read(health, 10.05, after: first.day, atOnce: false)
        #expect(health.asked == 0 && soon.live?.newest == first.live?.newest)
        _ = try await read(health, 10.1, after: first.day, atOnce: false)
        #expect(health.asked > 0)
        health.forget()
        _ = try await read(health, 10.05, after: first.day)
        #expect(health.asked > 0)
    }

    @Test func aHeartRateOfHealthsThatCannotBeAddedUpIsReadByItself() async throws {
        let health = health(to: 10)
        let right = try await read(health, 10).live
        health.bad = [.heart: ([midnight], 60)]
        #expect(try await read(health, 10).live?.shown == right?.shown)
    }

    @Test func aWorkoutUnderWayOnTheWatchWaitsUntilItIsOver() async throws {
        let health = health(to: 18.75)
        let own = WorkoutStore.Own(underWay: Double(ms(18)))
        let mine = try #require(try await read(health, 18.75, underWay: ms(18)).live)
        let watch = try #require(try await onTheWatch(health, reads: [12, 18.75], own: own))
        #expect((mine.shown, mine.activity) == (watch.shown, watch.activity))
        let counted = try #require(try await read(health, 18.75).live)
        #expect(counted.shown < mine.shown)
        // Saved on the watch: its entry is here, Health does not have it, and the word of the end is still to come.
        let entry = #"{"format":"fuel-entry","version":1,"id":"w1","kind":"workout","at":\#(ms(18.7)),"day":"2030-01-01","start":\#(ms(18)),"end":\#(ms(18.7))}"#
        let saved = try #require(try await read(health, 18.75, waiting: [entry], underWay: ms(18)).live)
        #expect(saved.shown < mine.shown && saved.seen.trained != nil)
    }

    @Test func theWatchsWorkoutsAreFoundInTheInboxAndInThePagesData() throws {
        let folder = temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        func set(_ day: Int) -> String { #"{"done":true,"date":"2030-01-01","cycle":0,"day":\#(day)}"# }
        try Data(
            #"""
            {"training":{"blocks":{"made-up":{"sets":[\#(set(0)),\#(set(1)),\#(set(2))],"times":{
            "0|0":{"start":\#(ms(8)),"end":\#(ms(9)),"from":"w1"},"0|1":{"start":\#(ms(10)),"end":\#(ms(11))},
            "0|2":{"start":\#(ms(-60)),"end":\#(ms(-59)),"from":"w0"}}}}}}
            """#.utf8
        ).write(to: folder.appending(path: FileStore.dataFile))
        func entry(_ from: Double, _ to: Double) -> String {
            #"{"format":"fuel-entry","version":1,"id":"w\#(from)","kind":"workout","at":\#(ms(to)),"day":"2030-01-01","start":\#(ms(from)),"end":\#(ms(to))}"#
        }
        func own(_ waiting: [String], _ underWay: Int64? = nil) throws -> WorkoutStore.Own {
            try .init(onPhone: folder, waiting: waiting, underWay: underWay, now: at(13))
        }
        // Not the iPhone's own, which the watch does not know either, and not one from days ago.
        #expect(try own([]).finished == [.init(start: Double(ms(8)), end: Double(ms(9)))])
        // The page has added it and not yet said so.
        #expect(try own([entry(8, 9), "no entry"]).finished.count == 1)
        #expect(try own([entry(11.5, 12)]).finished.count == 2)
        #expect(try own([], ms(12.5)).underWay == Double(ms(12.5)))
        #expect(try own([entry(12.5, 12.9)], ms(12.5)).underWay == nil)
    }

    @Test func withTheNextNightReadOrNoMorningThereIsNone() async throws {
        let health = health(to: 24)
        health.held.sleep.append(.init(start: at(24.5), end: at(27), stage: .core, source: MadeUpHealth.watch))
        #expect(try await read(health, 24.4).live?.day == today)
        #expect(try await read(health, 27.1).live == nil)
        var none = body
        none.ready = nil
        let asked = health.asked
        let found = try await HealthReads(health, calendar: calendar).live(none, after: nil, in: temporary(), atOnce: true, now: at(10))
        #expect(found.live == nil && health.asked == asked)
    }
}

/// A number from this iPhone or the watch: worked out and read at these hours.
private func record(
    _ value: Double, at worked: Double, read: Double?, shown: Double? = nil, checked: Double? = nil, morning: Double = 70,
    day: String = today, old: Bool = false
) -> ReadyRecord {
    let live = LiveReady(body, nil, now: at(9), settings: settings, calendar: calendar)!
    var one = ReadyRecord(live, at: at(worked), watch: "1.0 (71)")
    (one.value, one.morning, one.day) = (value, morning, day)
    (one.shown, one.read, one.checked) = (old ? nil : shown ?? value, read.map(ms), checked.map(ms))
    return one
}

@Suite struct WhichLiveNumberCountsTests {
    private func counts(_ mine: ReadyRecord?, _ watch: ReadyRecord?, morning: Double? = 70.3) -> LiveNumber? {
        .counts(mine: mine, watch: watch, day: today, morning: morning, settings: settings)
    }

    @Test func theOneWithTheNewestReadingsCounts() {
        // The watch looked later, and has a heart rate half an hour newer.
        let watch = counts(record(70, at: 10, read: 9.9), record(50, at: 10.5, read: 10.45, shown: 52))
        #expect(watch?.from == .watch && watch?.value == 50 && watch?.shown == 52 && watch?.band == "Steady")
        #expect(watch?.at == ms(10.5) && watch?.read == ms(10.45))
        // Also when the iPhone worked its own out last: the watch's readings had not reached it.
        #expect(counts(record(70, at: 11, read: 9.9), record(50, at: 10.5, read: 10.45))?.from == .watch)
        #expect(counts(record(70, at: 11, read: 10.9), record(50, at: 10.5, read: 10.45))?.from == .iphone)
    }

    @Test func withReadingsAsNewTheLastOneWorkedOutCounts() {
        // 9 minutes apart is the same.
        let watch = record(50, at: 10, read: 9.95)
        #expect(counts(record(70, at: 10.1, read: 9.8), watch)?.from == .iphone)
        #expect(counts(record(70, at: 9.9, read: 9.8), watch)?.from == .watch)
        #expect(counts(record(70, at: 10.1, read: 9.75), watch)?.from == .watch)
        // The watch found its number unchanged later.
        let checked = record(50, at: 8, read: 9.95, checked: 10.2)
        #expect(counts(record(70, at: 10.1, read: 9.9), checked)?.at == ms(10.2))
        #expect(counts(record(70, at: 10.3, read: 9.9), checked)?.from == .iphone)
    }

    @Test func onlyTodaysAndTheOneWithTodaysMorningCount() {
        let old = record(50, at: 10, read: 10, day: "2029-12-31")
        #expect(counts(nil, nil) == nil && counts(nil, old) == nil)
        #expect(counts(record(70, at: 7, read: 6.9), old)?.from == .iphone)
        #expect(counts(nil, record(50, at: 7, read: 6.9))?.from == .watch)
        // The watch still goes by the morning ATP from before the night was read whole.
        #expect(counts(record(70, at: 9, read: 8.5), record(50, at: 10, read: 10, morning: 64))?.from == .iphone)
        #expect(counts(record(70, at: 10, read: 10, morning: 64), record(50, at: 9, read: 8.5))?.from == .watch)
        #expect(counts(nil, record(50, at: 10, read: 10, morning: 64))?.from == .watch)
    }

    @Test func anOlderWatchAppGoesByWhenItLooked() {
        let watch = record(50, at: 10, read: nil, old: true)
        #expect(counts(record(70, at: 10.1, read: 9.95), watch)?.from == .iphone)
        let counted = counts(record(70, at: 10.1, read: 9), watch)
        #expect(counted?.from == .watch && counted?.shown == 50 && counted?.read == nil)
        // A new one with no heart rate at all has nothing newer.
        #expect(counts(record(70, at: 9, read: 8.9), record(50, at: 10, read: nil))?.from == .iphone)
    }
}

@Suite struct LiveNumberFileTests {
    private func live(_ hour: Double) -> LiveReady {
        LiveReady(body, nil, now: at(hour), settings: settings, calendar: calendar)!
    }

    @Test func theFileKeepsTheIPhonesNewestBesideTheWatchsRecords() throws {
        let folder = temporary(), log = ReadyLog(folder: folder)
        try log.connected(true, now: at(7))
        try log.take([record(50, at: 8, read: 7.9)], connected: true, now: at(8))
        #expect(try log.keep(live(9), connected: true, now: at(9), phone: "1.0 (72)"))
        #expect(try log.keep(live(9), connected: true, now: at(9.5), phone: "1.0 (72)"))
        let both = ReadyLog.both(in: folder)
        #expect(both.mine?.at == ms(9.5) && both.mine?.phone == "1.0 (72)" && both.watch?.at == ms(8))
        // The Mac's script and the card go by the watch's alone.
        #expect(ReadyLog.newest(in: folder)?.at == ms(8))
        // No number now, as after the next night.
        #expect(try log.keep(nil, connected: true, now: at(10)))
        #expect(ReadyLog.both(in: folder).mine == nil && ReadyLog.both(in: folder).watch != nil)
    }

    @Test func aScoreReadFromAPictureKeepsTheLiveNumberOfThatMoment() throws {
        let folder = temporary(), log = ReadyLog(folder: folder), utc = TimeZone(identifier: "UTC")!
        try log.keep(live(9), connected: true, now: at(9))
        let now = AppleOurs.now(in: folder, body, now: at(9.1), timeZone: utc)
        // The same as the watch keeps beside one typed there.
        #expect(now?.ours == AppleOurs(live(9), body, day: today) && now?.ours.value != nil)
        #expect(now?.shown == live(9).shown)
        // One worked out over an hour ago is not of this moment.
        let old = AppleOurs.now(in: folder, body, now: at(10.1), timeZone: utc)
        #expect(old?.ours.value == nil && old?.ours.morning == 70 && old?.shown == nil)
    }

    @Test func eraseAndHealthOffClearItAndOffKeepsItOut() throws {
        let folder = temporary(), log = ReadyLog(folder: folder)
        #expect(try !log.keep(live(9), connected: false, now: at(9)))
        try log.keep(live(9), connected: true, now: at(9))
        try log.erase(now: at(9.1))
        #expect(ReadyLog.both(in: folder).mine == nil)
        try log.keep(live(9), connected: true, now: at(9.2))
        try log.connected(false, now: at(9.3))
        try log.keep(live(9), connected: true, now: at(9.4))
        #expect(ReadyLog.both(in: folder).mine == nil)
        try log.connected(true, now: at(9.5))
        try log.keep(live(9), connected: true, now: at(9.6))
        // It goes after 7 days, as the records do.
        try log.connected(true, now: at(9.5 + 8 * 24))
        #expect(ReadyLog.both(in: folder).mine == nil)
    }

    @Test func aCheckBringsTheWatchsFinerNumberAndItsNewestReading() throws {
        let folder = temporary(), log = ReadyLog(folder: folder)
        try log.take([record(70, at: 8, read: 7.9, shown: 74)], connected: true, now: at(8))
        try log.take(
            check: .init(at: ms(8), checked: ms(9), shown: 71, read: ms(8.9)), connected: true, now: at(9))
        #expect(ReadyLog.newest(in: folder)?.shown == 71 && ReadyLog.newest(in: folder)?.read == ms(8.9))
        // One from before is no news, and an older watch app says nothing of the two.
        try log.take(check: .init(at: ms(8), checked: ms(8.5), shown: 73, read: ms(8.4)), connected: true, now: at(9.1))
        try log.take(check: .init(at: ms(8), checked: ms(9.2)), connected: true, now: at(9.2))
        let now = ReadyLog.newest(in: folder)
        #expect(now?.shown == 71 && now?.read == ms(8.9) && now?.checked == ms(9.2))
    }

    @Test func theWordOfAWorkoutTravelsAndNothingElsePassesForIt() {
        #expect(Wire.began(in: Wire.workout(began: 5)) == 5)
        #expect(Wire.began(in: Wire.workout(began: nil)) == nil && Wire.began(in: [:]) == nil)
        #expect(PropertyListSerialization.propertyList(Wire.workout(began: 5), isValidFor: .binary))
        #expect(Wire.received(Wire.workout(began: 5)) == nil && Wire.entryData(in: Wire.workout(began: 5)) == nil)
    }
}

@MainActor private final class MadeUpPhone: LiveRuns.Phone {
    struct Locked: Error {}
    var (isUnlocked, isConnected, fails) = (true, true, false)
    var now = at(9)
    var runs: [Bool] = []
    var timeLeft = 0
    var outOfTime: (@MainActor () -> Void)?
    var held: CheckedContinuation<Void, Never>?
    var holds = false

    func takeTime(outOfTime: @escaping @MainActor () -> Void) -> @MainActor () -> Void {
        timeLeft += 1
        self.outOfTime = outOfTime
        return { self.timeLeft -= 1 }
    }

    func workOut(atOnce: Bool) async throws {
        runs.append(atOnce)
        if holds { await withCheckedContinuation { held = $0 } }
        if fails { throw Locked() }
    }

    var follows: [LiveRuns.Kind] = []
    var woken: [LiveRuns.Kind: @MainActor @Sendable (@escaping () -> Void) -> Void] = [:]
    var queryFailed: [LiveRuns.Kind: @MainActor @Sendable () -> Void] = [:]

    func follow(
        _ kind: LiveRuns.Kind, _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        follows.append(kind)
        (self.woken[kind], queryFailed[kind]) = (woken, failed)
    }

    func until(_ holds: () -> Bool, _ line: SourceLocation = #_sourceLocation) async {
        for _ in 0..<2000 where !holds() { try? await Task.sleep(for: .milliseconds(1)) }
        #expect(holds(), sourceLocation: line)
    }
}

@MainActor @Suite struct LiveRunsTests {
    private let phone = MadeUpPhone()
    private let runs: LiveRuns

    init() { runs = LiveRuns(phone: phone) { [phone] in MainActor.assumeIsolated { phone.now } } }

    @Test func aNewHeartRateCountsEvery5MinutesAndTheRestAtOnce() async {
        var done = 0
        for (after, why, count) in [(0.0, LiveRuns.Why.ifOld, 1), (240, .ifOld, 1), (241, .scores, 2), (242, .now, 3), (541, .ifOld, 3), (543, .ifOld, 4)] {
            phone.now = at(9) + after
            let before = done
            runs.run(why) { done += 1 }
            await phone.until { done == before + 1 && phone.timeLeft == 0 }
            #expect(phone.runs.count == count)
        }
        #expect(phone.runs == [false, false, true, false])
    }

    @Test func whatIsAskedForDuringARunIsOneMore() async {
        phone.holds = true
        var done = 0
        runs.run(.ifOld) { done += 1 }
        await phone.until { phone.held != nil }
        runs.run(.now) { done += 1 }
        runs.run(.scores) { done += 1 }
        phone.holds = false
        phone.held?.resume()
        await phone.until { done == 3 && phone.timeLeft == 0 }
        #expect(phone.runs == [false, true])
    }

    @Test func aLockedPhoneIsReadAtTheUnlockAndHealthIsStillAnswered() async {
        phone.isUnlocked = false
        var done = 0
        runs.run(.ifOld) { done += 1 }
        #expect(done == 1 && phone.runs.isEmpty && phone.timeLeft == 0)
        phone.isUnlocked = true
        runs.unlocked()
        await phone.until { phone.runs == [true] && phone.timeLeft == 0 }
        // Locked in the middle of one.
        phone.fails = true
        runs.run(.now)
        await phone.until { phone.runs.count == 2 && phone.timeLeft == 0 }
        phone.fails = false
        runs.unlocked()
        await phone.until { phone.runs.count == 3 && phone.timeLeft == 0 }
        runs.unlocked()
        #expect(phone.timeLeft == 0)
    }

    @Test func whenTheTimeIsUpItIsGivenBackOnce() async {
        phone.holds = true
        var done = 0
        runs.run(.now) { done += 1 }
        await phone.until { phone.held != nil }
        phone.outOfTime?()
        #expect(done == 1 && phone.timeLeft == 0)
        phone.holds = false
        phone.held?.resume()
        await phone.until { phone.runs.count == 1 }
        runs.run(.now) { done += 1 }
        await phone.until { done == 2 && phone.timeLeft == 0 }
    }

    @Test func aQueryThatHealthEndedIsFollowedAgainAtTheUnlockAndAtTheFront() async throws {
        runs.follow()
        runs.follow()
        #expect(phone.follows == [.heart, .workouts])
        // Only one of the two fails. Nothing is tried until the unlock, and the other one is left as it is.
        let heartFailed = try #require(phone.queryFailed[.heart])
        heartFailed()
        #expect(phone.follows == [.heart, .workouts])
        runs.unlocked()
        #expect(phone.follows == [.heart, .workouts, .heart])
        let workoutsFailed = try #require(phone.queryFailed[.workouts])
        workoutsFailed()
        runs.shown()
        #expect(phone.follows == [.heart, .workouts, .heart, .workouts])
        await phone.until { phone.runs == [true] && phone.timeLeft == 0 }
        // The one started again is heard.
        var done = 0
        let woken = try #require(phone.woken[.workouts])
        woken { done += 1 }
        await phone.until { done == 1 && phone.runs == [true, true] && phone.timeLeft == 0 }
    }

    @Test func nothingRunsBeforeHealthIsConnected() {
        phone.isConnected = false
        var done = 0
        runs.follow()
        runs.run(.now) { done += 1 }
        runs.shown()
        runs.unlocked()
        #expect(done == 1 && phone.runs.isEmpty && phone.follows.isEmpty)
    }
}
