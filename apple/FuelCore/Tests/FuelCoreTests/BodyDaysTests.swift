import Foundation
import Testing

@testable import FuelCore

// Every number here is made up.
private let calendar = HealthDays.calendar(TimeZone(identifier: "America/New_York")!)

private func at(_ day: String, _ hour: Int = 0, _ minute: Int = 0) -> Date {
    calendar.date(
        bySettingHour: hour, minute: minute, second: 0, of: HealthDays.start(of: day, calendar: calendar)!)!
}

private func ms(_ date: Date) -> Double { date.timeIntervalSince1970 * 1000 }

private let watch = "com.apple.health.WATCH"
private let phone = "com.apple.health.PHONE"
private let app = "com.example.sleep"
private let (sun, mon, tue, wed) = ("2030-01-13", "2030-01-14", "2030-01-15", "2030-01-16")

private func sleep(_ start: Date, _ end: Date, _ stage: BodyDays.Stage, _ source: String = watch) -> BodyDays.Sleep {
    .init(start: start, end: end, stage: stage, source: source)
}

private func sample(_ start: Date, _ value: Double, minutes: Double = 1, _ source: String = watch) -> BodyDays.Sample {
    .init(start: start, end: start.addingTimeInterval(minutes * 60), value: value, source: source)
}

/// 23:00 to 7:00 with half an hour awake, in stages.
private func watchNight() -> [BodyDays.Sleep] {
    [
        sleep(at(mon, 23), at(tue, 1), .core), sleep(at(tue, 1), at(tue, 2), .deep),
        sleep(at(tue, 2), at(tue, 2, 30), .awake), sleep(at(tue, 2, 30), at(tue, 4), .rem),
        sleep(at(tue, 4), at(tue, 7), .core),
    ]
}

private func days(_ read: BodyDays.Readings, _ from: String = sun, _ to: String = wed) -> [BodyDays.Day] {
    BodyDays.days(read, in: at(from)..<at(to), calendar: calendar)
}

private func days(sleep: [BodyDays.Sleep]) -> [BodyDays.Day] {
    var read = BodyDays.Readings()
    read.sleep = sleep
    return days(read)
}

private let hour = 3600.0

@Suite struct BodyDaysTests {
    @Test func aNightAcrossMidnightIsOnTheWakeDayWithItsStages() {
        let days = days(sleep: watchNight())
        #expect(days.map(\.k) == [tue])
        #expect(
            days.first?.night
                == BodyDays.Night(
                    bed: ms(at(mon, 23)), wake: ms(at(tue, 7)), inBed: 8 * hour, asleep: 7.5 * hour,
                    awake: 0.5 * hour, core: 5 * hour, deep: hour, rem: 1.5 * hour,
                    sleeping: [
                        .init(start: ms(at(mon, 23)), end: ms(at(tue, 2))),
                        .init(start: ms(at(tue, 2, 30)), end: ms(at(tue, 7))),
                    ]))
    }

    @Test func aNightAtTheEdgeOfTheDaysReadIsWholeOrLeftOut() {
        var read = BodyDays.Readings()
        read.sleep = watchNight()
        #expect(days(read, tue, wed).first?.night?.asleep == 7.5 * hour)
        #expect(days(read, sun, tue).isEmpty)
    }

    @Test func aNightRecordedByIPhoneWatchAndAnAppCountsOnce() {
        let others = [
            sleep(at(mon, 22, 30), at(tue, 7, 30), .inBed, phone),
            sleep(at(mon, 22, 30), at(tue, 7, 30), .unstaged, phone),
            sleep(at(mon, 22), at(tue, 8), .core, app),
        ]
        let night = days(sleep: others + watchNight()).first?.night
        #expect(night?.asleep == 7.5 * hour)
        #expect(night?.core == 5 * hour)
        #expect(night?.bed == ms(at(mon, 22, 30)))
        #expect(night?.inBed == 9 * hour)
        #expect(night?.wake == ms(at(tue, 7)))
    }

    @Test func theLongerRecordCountsWhenTheWatchHasUnderHalfOfIt() {
        // The watch stops at 1:30, and the app runs on to 7:00.
        let dead = sleep(at(mon, 23), at(tue, 1, 30), .core)
        let night = days(sleep: [dead, sleep(at(mon, 23), at(tue, 7), .unstaged, app)]).first?.night
        #expect(night?.asleep == 8 * hour)
        #expect(night?.wake == ms(at(tue, 7)))
        #expect(night?.core == nil)
        // Half of it or more is enough for the watch.
        let half = days(sleep: [sleep(at(mon, 23), at(tue, 3), .core), sleep(at(mon, 23), at(tue, 7), .unstaged, app)])
        #expect(half.first?.night?.asleep == 4 * hour)
        #expect(half.first?.night?.core == 4 * hour)
    }

    /// The watch's half is of the whole night, not of one stretch of it.
    @Test func theWatchsHalfIsCountedOverTheWholeNight() {
        let app = [sleep(at(mon, 23), at(tue, 2), .unstaged, app), sleep(at(tue, 3, 30), at(tue, 7), .unstaged, app)]
        let dead = days(sleep: [sleep(at(mon, 23), at(tue, 1, 30), .core)] + app)
        #expect(dead.first?.night?.asleep == 6.5 * hour)
        // Worn again after an hour and a half awake, it has most of the night.
        let worn = days(sleep: [sleep(at(mon, 23), at(tue, 1, 30), .core), sleep(at(tue, 3, 30), at(tue, 7), .core)] + app)
        #expect(worn.first?.night?.asleep == 6 * hour)
    }

    @Test func samplesOfOneSourceThatOverlapCountOnce() {
        #expect(days(sleep: watchNight() + watchNight()) == days(sleep: watchNight()))
    }

    @Test func aNightWithoutStagesSaysSo() {
        let night = days(sleep: [sleep(at(mon, 23), at(tue, 6), .unstaged, phone)]).first?.night
        #expect(night?.asleep == 7 * hour)
        #expect(night?.core == nil && night?.deep == nil && night?.rem == nil && night?.awake == nil)
    }

    @Test func aNapIsNotANight() {
        let nap = [sleep(at(tue, 14), at(tue, 15, 30), .core)]
        #expect(days(sleep: nap).first?.night == nil)
        let both = days(sleep: watchNight() + nap)
        #expect(both.first?.naps == [.init(start: ms(at(tue, 14)), end: ms(at(tue, 15, 30)), asleep: 1.5 * hour)])
        #expect(both.first?.night == days(sleep: watchNight()).first?.night)
    }

    @Test func twoHoursInTheAfternoonAreNoNapAndAddToTheDay() {
        let day = days(sleep: watchNight() + [sleep(at(tue, 14), at(tue, 16), .core)]).first
        #expect(day?.naps == [])
        #expect(day?.night?.asleep == 9.5 * hour)
        #expect(day?.night?.wake == ms(at(tue, 7)))
    }

    @Test func aShortSleepAtNightIsANight() {
        let day = days(sleep: [sleep(at(tue, 3), at(tue, 4), .core)]).first
        #expect(day?.naps == [])
        #expect(day?.night?.asleep == hour)
    }

    @Test func aBrokenNightIsOneNightOnTheLastWakeDay() {
        let days = days(sleep: [
            sleep(at(mon, 22), at(mon, 23, 30), .core), sleep(at(tue, 1, 30), at(tue, 7), .core),
        ])
        #expect(days.map(\.k) == [tue])
        #expect(days.first?.night?.asleep == 7 * hour)
        #expect(days.first?.night?.inBed == 7 * hour)
        #expect(days.first?.night?.bed == ms(at(mon, 22)))
    }

    @Test func variabilityWhileAwakeIsKeptApartFromTheNights() {
        var read = BodyDays.Readings()
        read.sleep = watchNight() + [
            sleep(at(tue, 14), at(tue, 15), .core), sleep(at(tue, 23), at(wed, 6), .core),
        ]
        read.hrv = [
            sample(at(tue, 16), 41.234), sample(at(tue, 9), 38), sample(at(tue, 14, 30), 99), sample(at(tue, 23, 30), 98),
            sample(at(tue, 3), 60), sample(at(tue, 10), 97, app),
        ]
        // In the 5 minutes of the reading at 9, in the 5 before, and earlier.
        read.moves = [at(tue, 9): 40, at(tue, 8, 55): 30, at(tue, 8, 50): 500]
        read.oxygen = [sample(at(tue, 3), 95), sample(at(tue, 4), 97), sample(at(tue, 12), 80)]
        let day = days(read).first { $0.k == tue }
        #expect(day?.oxygen == 96)
        #expect(day?.hrvAwake == .init(minute: [540, 960], ms: [38, 41.23], steps: [70, 0]))
        // The night's own number is as it was.
        #expect(day?.hrv == 60 && day?.hrvReadings == 1)
        read.hrv = []
        #expect(days(read).allSatisfy { $0.hrvAwake == nil })
    }

    @Test func activeCaloriesAreKeptBesideTheWholeBurn() {
        var read = BodyDays.Readings()
        read.active = [at(tue, 9): 200.4, at(tue, 18): 300]
        read.energy = [at(tue, 9): 280.4, at(tue, 18): 380]
        let day = days(read).first
        #expect(day?.active == 500 && day?.burn == 660)
        // By the hour too: the shared file has to say how many there were when a score was saved.
        #expect(day?.activeByHour?.count == 24 && day?.activeByHour?[9] == 200 && day?.activeByHour?[18] == 300)
        #expect(day?.activeByHour?.reduce(0, +) == 500 && day?.burnByHour?[9] == 280)
        read.active = [:]
        #expect(days(read).first?.active == nil && days(read).first?.activeByHour == nil)
    }

    @Test func onlyWhatWasMeasuredAsleepCountsForTheNight() {
        var read = BodyDays.Readings()
        read.sleep = watchNight()
        read.hrv = [
            sample(at(tue, 0), 50), sample(at(tue, 5), 61), sample(at(tue, 2, 10), 90), sample(at(tue, 12), 95),
            sample(at(tue, 5), 200, app),
        ]
        read.breathing = [sample(at(tue, 0), 14), sample(at(tue, 5), 15)]
        read.wrist = [sample(at(mon, 23), 35.5, minutes: 480)]
        let day = days(read).first
        #expect(day?.hrv == 55.5 && day?.hrvReadings == 2)
        #expect(day?.breathing == 14.5)
        #expect(day?.wrist == 35.5)
    }

    @Test func aDayWithNoWatchDataIsEmptyNotZero() throws {
        var read = BodyDays.Readings()
        #expect(days(read).isEmpty)
        read.steps = [at(mon): 4000]
        read.sleep = [sleep(at(sun, 23), at(mon, 7), .inBed, phone)]
        var expected = BodyDays.Day(k: mon)
        (expected.start, expected.end) = (at(mon).timeIntervalSince1970 * 1000, at(tue).timeIntervalSince1970 * 1000)
        expected.steps = 4000
        expected.stepsByHour = [4000] + Array(repeating: 0, count: 23)
        #expect(days(read) == [expected])
        let json = String(decoding: try JSONEncoder().encode(expected), as: UTF8.self)
        for field in ["night", "hrv", "resting", "heart", "breathing", "wrist", "vo2max"] {
            #expect(!json.contains(field))
        }
    }

    /// Active and resting energy are two reads, and Apple Health can fail on a day for one of them only.
    @Test(arguments: [true, false]) func aDayThatOneEnergyReadFailsOnHasNoBurn(activeFails: Bool) async throws {
        struct Broken: Error {}
        var missed: [Range<Date>] = []
        var totals: [(start: Date, value: Double)] = []
        for (value, fails) in [(30.0, activeFails), (70.0, !activeFails)] {
            totals += try await InParts.read(
                [at(sun)..<at(mon), at(mon)..<at(tue), at(tue)..<at(wed)], splits: { $0 is Broken },
                skipped: { day, _ in missed.append(day) }
            ) { part in
                if fails && part.contains(at(mon)) { throw Broken() }
                return [sun, mon, tue].map { (start: at($0, 9), value: value) }.filter { part.contains($0.start) }
            }
        }
        var read = BodyDays.Readings()
        read.energy = BodyDays.energy(totals, missed: missed)
        let got = days(read)
        #expect(got.map(\.k) == [sun, tue])
        #expect(got.map(\.burn) == [100, 100])
    }

    @Test func eachMinuteHasOneHeartRate() {
        var read = BodyDays.Readings()
        read.heart = [
            .init(at: at(mon, 0, 5), bpm: 60), .init(at: at(mon, 0, 5).addingTimeInterval(30), bpm: 70),
            .init(at: at(mon, 18), bpm: 150), .init(at: at(tue), bpm: 58),
        ]
        let days = days(read)
        #expect(days.map(\.k) == [mon, tue])
        #expect(days.first?.heart == .init(minute: [5, 18 * 60], bpm: [65, 150]))
        #expect(days.last?.heart == .init(minute: [0], bpm: [58]))
    }

    @Test func theLastRestingHeartRateAndVO2MaxOfADayStand() {
        var read = BodyDays.Readings()
        read.resting = [sample(at(mon), 57, minutes: 1200), sample(at(mon), 59, minutes: 600)]
        read.vo2max = [sample(at(mon, 18), 44), sample(at(mon, 8), 43), sample(at(mon, 20), 70, app)]
        #expect(days(read).first?.resting == 57)
        #expect(days(read).first?.vo2max == 44)
    }

    @Test func aWorkoutWithNoEffortScoreHasNone() throws {
        var read = BodyDays.Readings()
        read.workouts = [
            .init(start: at(mon, 18), end: at(mon, 19), name: "Running", source: watch, rated: 8, estimated: 6),
            .init(start: at(mon, 12), end: at(mon, 13), name: "Walking", source: watch, estimated: 3),
            .init(start: at(mon, 7), end: at(mon, 8), name: "Rowing", source: "io.github.smrios07mdb.fuel"),
        ]
        let workouts = try #require(days(read).first).workouts
        #expect(workouts.map(\.name) == ["Rowing", "Walking", "Running"])
        #expect(workouts.map(\.effort) == [nil, 3, 8])
        #expect(workouts.map(\.estimated) == [nil, true, nil])
        #expect(workouts.map(\.fuel) == [true, nil, nil])
        #expect(!String(decoding: try JSONEncoder().encode(workouts[0]), as: UTF8.self).contains("effort"))
    }
}

/// Stands in for Apple Health: gives back what falls in the time asked for.
private actor Fake: BodyStore.Source {
    var read = BodyDays.Readings()
    var asked: [Range<Date>] = []
    var failAfter = Int.max
    /// A month Health never gives, by its start.
    var broken: Date?
    /// What the raw heart read gives, by the start of the day, and the days it was asked for.
    var raw: [Date: [BodyDays.Beat]] = [:]
    var tried: [Date] = []
    var lockedAfter = Int.max

    init(_ read: BodyDays.Readings) { self.read = read }

    func set(_ change: @Sendable (inout BodyDays.Readings) -> Void) { change(&read) }
    func fail(after count: Int) { failAfter = count }
    func fail(month: Date?) { broken = month }
    func set(raw beats: [Date: [BodyDays.Beat]]) { raw = beats }
    func lock(after count: Int) { lockedAfter = count }
    func forget() -> [Range<Date>] {
        defer { asked = [] }
        return asked
    }

    func first(_ kind: BodyStore.Kind) -> Date? {
        switch kind {
        case .sleep: read.sleep.map(\.start).min()
        case .hrv: read.hrv.map(\.start).min()
        case .steps: read.steps.keys.min()
        case .heart: (read.heart.map(\.at) + raw.keys).min()
        default: nil
        }
    }

    func readings(days: [Range<Date>], nights: Range<Date>) throws -> BodyDays.Readings {
        guard let days = InParts.whole(days) else { return BodyDays.Readings() }
        if asked.count >= failAfter || broken.map(days.contains) == true { throw CocoaError(.fileReadUnknown) }
        asked.append(days)
        var part = BodyDays.Readings()
        part.sleep = read.sleep.filter { $0.start < nights.upperBound && $0.end > nights.lowerBound }
        part.hrv = read.hrv.filter { nights.contains($0.start) }
        part.steps = read.steps.filter { days.contains($0.key) }
        part.heart = read.heart.filter { days.contains($0.at) }
        return part
    }

    func heart(day: Range<Date>) throws -> [BodyDays.Beat] {
        if tried.count >= lockedAfter { throw CocoaError(.fileReadNoPermission) }
        tried.append(day.lowerBound)
        return raw[day.lowerBound] ?? []
    }
}

@Suite struct BodyStoreTests {
    private let folder = FileManager.default.temporaryDirectory.appending(path: "body-\(UUID().uuidString)")
    private var body: URL { folder.appending(path: "Body") }
    private var store: BodyStore { BodyStore(folder: folder) }

    private func made() -> BodyDays.Readings {
        var read = BodyDays.Readings()
        read.sleep = watchNight()
        read.steps = [at("2029-11-20"): 5000, at(mon): 6000, at(tue): 1200]
        return read
    }

    private func all() throws -> [BodyDays.Day] { try store.days(from: "2000-01-01", through: "2100-01-01") }

    private func files() throws -> [String: Data] {
        try Dictionary(
            uniqueKeysWithValues: FileManager.default.contentsOfDirectory(atPath: body.path).map {
                ($0, try Data(contentsOf: body.appending(path: $0)))
            })
    }

    @Test func theFirstReadGoesAllTheWayBackAndTheNextStartsAWeekBeforeIt() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        #expect(try all().map(\.k) == ["2029-11-20", mon, tue])
        #expect(try store.days(from: mon, through: mon).map(\.steps) == [6000])
        #expect(await health.forget().map(\.lowerBound) == [at("2029-11-20"), at("2029-12-01"), at("2030-01-01")])
        #expect(try body.resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup == true)

        try await store.update(from: health, now: at(wed, 12), calendar: calendar)
        #expect(await health.forget() == [at("2030-01-08")..<at("2030-01-17")])
        #expect(try all().map(\.k) == ["2029-11-20", mon, tue])
    }

    @Test func aSecondReadChangesNothing() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        let before = try files()
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        #expect(try files() == before)
        #expect(before.count == 3)
    }

    @Test func aReadThatWasCutOffGoesOn() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        await health.fail(after: 2)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        }
        #expect(try all().map(\.k) == ["2029-11-20"])
        await health.fail(after: .max)
        _ = await health.forget()
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        #expect(await health.forget().first?.lowerBound == at("2029-12-25"))
        #expect(try all().map(\.k) == ["2029-11-20", mon, tue])
    }

    @Test func aReadingAllowedLaterIsReadFromItsStart() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        var read = made()
        read.sleep = []
        let health = Fake(read)
        try await store.update(from: health, now: at("2030-02-20", 12), calendar: calendar)
        #expect(try store.days(from: tue, through: tue).first?.night == nil)
        await health.set { $0.sleep = watchNight() }
        try await store.update(from: health, now: at("2030-02-20", 13), calendar: calendar)
        #expect(try store.days(from: tue, through: tue).first?.night != nil)
    }

    @Test func whatIsTakenOutOfHealthGoesHereToo() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        await health.set { $0.steps[at(mon)] = nil }
        try await store.update(from: health, now: at(tue, 13), calendar: calendar)
        #expect(try all().map(\.k) == ["2029-11-20", tue])
    }

    @Test func nothingInHealthKeepsNothing() async throws {
        try await store.update(from: Fake(.init()), now: at(tue, 12), calendar: calendar)
        #expect(!FileManager.default.fileExists(atPath: folder.path))
        #expect(try all().isEmpty)
    }

    @Test func aLaterReadUpdatesTheRecordsAndTheTime() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        #expect(try store.progress(calendar: calendar) == nil)
        try await store.update(from: health, now: at(tue, 7), calendar: calendar)
        #expect(try store.progress(calendar: calendar) == .init(at: at(tue, 7).timeIntervalSince1970 * 1000))
        await health.set { $0.steps[at(tue)] = 4000 }
        try await store.update(from: health, now: at(tue, 9), calendar: calendar)
        #expect(try store.progress(calendar: calendar) == .init(at: at(tue, 9).timeIntervalSince1970 * 1000))
        #expect(try store.days(from: tue, through: tue).map(\.steps) == [4000])
    }

    /// Steps on the 10th of each of these months, and a night in January 2030.
    private func years() -> BodyDays.Readings {
        var read = made()
        for day in ["2029-06-10", "2029-07-10", "2029-08-10", "2029-09-10"] { read.steps[at(day)] = 3000 }
        return read
    }

    @Test func theMonthsTodaysScoresNeedComeFirstThenOlderOnesGoingBack() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(years()), store = store, tue = tue
        // 91 days before January 15 is in October.
        try await store.update(from: health, now: at(tue, 12), calendar: calendar) {
            #expect(await health.forget().map(\.lowerBound) == ["2029-10-01", "2029-11-01", "2029-12-01", "2030-01-01"].map { at($0) })
            #expect(try! store.days(from: tue, through: tue).first?.night != nil)
            #expect(
                try! store.progress(calendar: calendar)
                    == .init(at: at(tue, 12).timeIntervalSince1970 * 1000, reached: "2029-10-01"))
        }
        #expect(
            await health.forget() == [
                at("2029-09-01")..<at("2029-10-01"), at("2029-08-01")..<at("2029-09-01"),
                at("2029-07-01")..<at("2029-08-01"), at("2029-06-10")..<at("2029-07-01"),
            ])
        #expect(try all().map(\.k) == ["2029-06-10", "2029-07-10", "2029-08-10", "2029-09-10", "2029-11-20", mon, tue])
        #expect(try store.progress(calendar: calendar) == .init(at: at(tue, 12).timeIntervalSince1970 * 1000))
    }

    @Test func anOldMonthThatCannotBeReadStopsOnlyTheOlderOnes() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(years())
        await health.fail(month: at("2029-08-01"))
        for hour in [12, 13] {
            await #expect(throws: CocoaError.self) {
                try await store.update(from: health, now: at(tue, hour), calendar: calendar)
            }
            // Today is read again each time, and what is left stays as it was.
            #expect(
                try store.progress(calendar: calendar)
                    == .init(at: at(tue, hour).timeIntervalSince1970 * 1000, reached: "2029-09-01"))
            #expect(try all().map(\.k) == ["2029-09-10", "2029-11-20", mon, tue])
        }
        _ = await health.forget()
        await health.fail(month: nil)
        try await store.update(from: health, now: at(tue, 14), calendar: calendar)
        #expect(await health.forget().map(\.lowerBound) == ["2030-01-13", "2029-08-01", "2029-07-01", "2029-06-10"].map { at($0) })
        #expect(try store.progress(calendar: calendar) == .init(at: at(tue, 14).timeIntervalSince1970 * 1000))
    }

    /// Before, the first read went from the oldest day on. One that stopped years back must still reach today.
    @Test func aFirstReadThatStoppedYearsBackReadsTheRecentMonthsNext() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(years())
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        let until = at("2029-08-01").timeIntervalSinceReferenceDate
        try Data(#"{"found":["sleep","steps"],"until":\#(until),"version":3}"#.utf8).write(
            to: body.appending(path: "read.json"))
        try Data(#"[{"k":"2029-06-10","naps":[],"workouts":[],"steps":3000}]"#.utf8).write(
            to: body.appending(path: "2029-06.json"))
        await health.fail(month: at("2029-08-01"))
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        }
        #expect(try store.days(from: tue, through: tue).first?.night != nil)
        await health.fail(month: nil)
        try await store.update(from: health, now: at(tue, 13), calendar: calendar)
        #expect(try all().map(\.k).suffix(5) == ["2029-08-10", "2029-09-10", "2029-11-20", mon, tue])
        #expect(try store.progress(calendar: calendar) == .init(at: at(tue, 13).timeIntervalSince1970 * 1000))
    }

    /// Version 4 could save one of a day's two energy totals as its whole burn, long before the week read again.
    @Test func recordsFromBeforeTheBurnRuleChangedAreReadAgain() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        let until = at(tue, 12).timeIntervalSinceReferenceDate
        try Data(#"{"found":["sleep","steps"],"until":\#(until),"version":4}"#.utf8).write(
            to: body.appending(path: "read.json"))
        try Data(#"[{"k":"2029-11-20","naps":[],"workouts":[],"burn":1500}]"#.utf8).write(
            to: body.appending(path: "2029-11.json"))
        try await store.update(from: Fake(made()), now: at(wed, 12), calendar: calendar)
        let old = try store.days(from: "2029-11-20", through: "2029-11-20")
        #expect(old.map(\.steps) == [5000])
        #expect(old.map(\.burn) == [nil])
    }

    /// The week a later read starts with can cross into a new month, and that is no first read.
    @Test func aLaterReadThatWasCutOffKeepsTheTimeOfTheLastOne() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made()), first = at("2030-02-03", 12)
        try await store.update(from: health, now: first, calendar: calendar)
        _ = await health.forget()
        await health.fail(after: 1)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at("2030-02-04", 12), calendar: calendar)
        }
        #expect(try store.progress(calendar: calendar) == .init(at: first.timeIntervalSince1970 * 1000))
    }

    @Test func aReadingAllowedLaterSaysHowFarItsOlderDaysAre() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        var read = made()
        read.sleep = []
        let health = Fake(read), first = at("2030-06-20", 12)
        try await store.update(from: health, now: first, calendar: calendar)
        _ = await health.forget()
        await health.set { $0.sleep = watchNight() }
        await health.fail(after: 1)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at("2030-06-21", 12), calendar: calendar)
        }
        #expect(
            try store.progress(calendar: calendar)
                == .init(at: first.timeIntervalSince1970 * 1000, reached: "2030-03-01"))
    }

    /// Health refuses while the phone is locked, and so do the files, which keep what they have.
    @Test func aLockedPhoneKeepsTheOldRecordsAndTheNextReadGoesOn() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 7), calendar: calendar)
        let before = try files()
        _ = await health.forget()
        await health.set { $0.steps[at(tue)] = 4000 }
        await health.fail(after: 0)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at(tue, 8), calendar: calendar)
        }
        #expect(try files() == before)

        // Health still answers, and the files are shut.
        await health.fail(after: .max)
        let shut = try FileManager.default.contentsOfDirectory(at: body, includingPropertiesForKeys: nil)
        func open(_ mode: Int) throws {
            for file in shut { try FileManager.default.setAttributes([.posixPermissions: mode], ofItemAtPath: file.path) }
        }
        try open(0)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at(tue, 8), calendar: calendar)
        }
        #expect(throws: CocoaError.self) { try store.progress(calendar: calendar) }
        try open(0o600)
        #expect(try files() == before)

        try await store.update(from: health, now: at(tue, 9), calendar: calendar)
        #expect(try store.progress(calendar: calendar)?.at == at(tue, 9).timeIntervalSince1970 * 1000)
        #expect(try store.days(from: tue, through: tue).map(\.steps) == [4000])
    }

    /// Records as they were saved before a failed day was read from its heart rates: up to January 15.
    private func before() throws {
        try FileManager.default.createDirectory(at: body, withIntermediateDirectories: true)
        let until = at(tue, 12).timeIntervalSinceReferenceDate
        try Data(#"{"found":["sleep","steps","heart"],"until":\#(until),"version":8}"#.utf8).write(
            to: body.appending(path: "read.json"))
        try Data(#"[{"k":"2029-12-30","naps":[],"workouts":[],"steps":3000}]"#.utf8).write(
            to: body.appending(path: "2029-12.json"))
        try Data(
            #"[{"k":"2030-01-02","naps":[],"workouts":[],"heart":{"minute":[1],"bpm":[55]}}]"#.utf8
        ).write(to: body.appending(path: "2030-01.json"))
    }

    /// December 29 has no record yet, the 30th has one with steps, and January 2 has its heart rate.
    private func skipped() -> [Date: [BodyDays.Beat]] {
        Dictionary(
            uniqueKeysWithValues: ["2029-12-29", "2029-12-30", "2030-01-02"].map {
                (at($0), [BodyDays.Beat(at: at($0, 10, 5), bpm: 72)])
            })
    }

    /// Where the read starts, a week before January 15, the days are read the usual way.
    private let retried = ["2030-01-07", "2030-01-06", "2030-01-05", "2030-01-04", "2030-01-03", "2030-01-01",
        "2029-12-31", "2029-12-30", "2029-12-29"]

    @Test func theDaysLeftWithoutAHeartRateAreTriedOnceNewestFirst() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        try before()
        let health = Fake(.init())
        await health.set(raw: skipped())
        try await store.update(from: health, now: at(wed, 12), calendar: calendar)
        #expect(await health.tried == retried.map { at($0) })
        let days = try store.days(from: "2029-12-29", through: "2030-01-02")
        #expect(days.map(\.k) == ["2029-12-29", "2029-12-30", "2030-01-02"])
        #expect(days.map(\.heart?.minute) == [[605], [605], [1]])
        #expect(days.map(\.steps) == [nil, 3000, nil])
        // The days before were not read again.
        #expect(await health.forget().map(\.lowerBound) == [at("2030-01-08")])

        try await store.update(from: health, now: at(wed, 13), calendar: calendar)
        #expect(await health.tried.count == retried.count)
    }

    @Test func aRetryThatWasCutOffGoesOnAtTheDayItStoppedAt() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        try before()
        let health = Fake(.init())
        await health.set(raw: skipped())
        await health.lock(after: 8)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at(wed, 12), calendar: calendar)
        }
        #expect(try store.days(from: "2029-12-29", through: "2029-12-29").isEmpty)
        #expect(try store.days(from: "2029-12-30", through: "2029-12-30").first?.heart != nil)
        await health.lock(after: .max)
        try await store.update(from: health, now: at(wed, 13), calendar: calendar)
        #expect(await health.tried == retried.map { at($0) })
        #expect(try store.days(from: "2029-12-29", through: "2029-12-29").first?.heart != nil)
    }

    @Test func aFirstReadHasNoDaysToTryAgain() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        var read = made()
        read.heart = [.init(at: at("2029-11-20", 9), bpm: 60)]
        let health = Fake(read)
        for hour in [12, 13] { try await store.update(from: health, now: at(tue, hour), calendar: calendar) }
        #expect(await health.tried.isEmpty)
    }

    @Test func aFileThatCannotBeOpenedIsReadAgain() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        let before = try files()
        try Data("not json".utf8).write(to: body.appending(path: "2030-01.json"))
        await #expect(throws: DecodingError.self) {
            try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        }
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        #expect(try files() == before)
    }

    /// With access taken away Health does not fail: it gives nothing. What is kept stays, and once access is back no
    /// day since is left out.
    @Test func accessTakenAwayKeepsTheRecordsAndLeavesNoGapWhenItIsBack() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        let before = try files()
        await health.set { $0 = .init() }
        for day in ["2030-01-16", "2030-02-20"] {
            try await store.update(from: health, now: at(day, 12), calendar: calendar)
            #expect(try files() == before)
        }
        let back = made()
        await health.set {
            $0 = back
            $0.steps[at("2030-01-25")] = 7000
        }
        try await store.update(from: health, now: at("2030-02-20", 13), calendar: calendar)
        #expect(try store.days(from: "2030-01-25", through: "2030-01-25").map(\.steps) == [7000])
    }

    @Test func oneReadingTakenAwayAndGivenBackIsReadFromItsStart() async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        let health = Fake(made())
        try await store.update(from: health, now: at(tue, 12), calendar: calendar)
        await health.set { $0.steps = [:] }
        try await store.update(from: health, now: at("2030-02-20", 12), calendar: calendar)
        await health.set { $0.steps = [at("2029-11-20"): 5000, at("2030-01-25"): 7000] }
        try await store.update(from: health, now: at("2030-02-20", 13), calendar: calendar)
        #expect(try store.days(from: "2030-01-25", through: "2030-01-25").map(\.steps) == [7000])
    }

    /// The first read stops with older months to go, and goes on where midnight is at another time.
    @Test(arguments: ["Europe/Madrid", "Pacific/Honolulu"])
    func aFlightWhileOlderMonthsAreLeftGivesEachDayOnceAndWhole(_ zone: String) async throws {
        defer { try? FileManager.default.removeItem(at: folder) }
        var read = BodyDays.Readings()
        var hour = at("2029-10-01")
        while hour < at("2030-06-20", 12) {
            read.steps[hour] = 100
            hour += 3600
        }
        let health = Fake(read)
        await health.fail(after: 4)
        await #expect(throws: CocoaError.self) {
            try await store.update(from: health, now: at("2030-06-20", 12), calendar: calendar)
        }
        await health.fail(after: .max)
        let there = HealthDays.calendar(TimeZone(identifier: zone)!)
        try await store.update(from: health, now: at("2030-06-20", 13), calendar: there)
        let days = try store.days(from: "2029-10-02", through: "2030-02-28")
        #expect(days.count == 150 && Set(days.map(\.k)).count == 150)
        // These days keep the midnights of where he was, and the clocks went back there on November 4.
        #expect(days.filter { $0.steps != 2400 }.map(\.k) == ["2029-11-04"] && days.map(\.steps).contains(2500))
        #expect(try store.days(from: "2030-03-01", through: "2030-03-01").count == 1)
    }
}
