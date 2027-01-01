import Foundation

/// What the reads of Apple Health ask for. `HealthReads` holds every choice they make, and the phone answers with
/// HealthKit alone (`Phone/Health/HealthReader.swift`). A test answers with a made-up store.
public enum HealthRead {
    /// Apple Health, or a test's stand-in for it.
    public protocol Health: Sendable {
        /// What Health calls one app or device, to count only its readings.
        associatedtype Origin: Sendable
        /// Health's own workout, to ask for its effort.
        associatedtype Session: Sendable

        var isAvailable: Bool { get }
        /// Shows the permission sheet for what has not been answered yet.
        func ask() async throws
        /// Nil when the error is not one of Health's.
        func failure(_ error: any Error) -> Failure?
        /// False for a kind this iOS does not have.
        func has(_ kind: BodyStore.Kind) -> Bool
        /// When the oldest sample starts. `from` nil: whoever wrote it.
        func oldest(_ kind: BodyStore.Kind, from origins: [Origin]?) async throws -> Date?
        /// Everyone who wrote this, by bundle id.
        func origins(of written: Written) async throws -> [(id: String, origin: Origin)]
        /// Health's own totals, or means for heart rate, one for each interval counted from its start. Of all samples
        /// that touch the time, so it can give an interval outside it too.
        func totals(_ total: Total, in time: Range<Date>, every interval: DateComponents, only: Only<Origin>?)
            async throws -> [(start: Date, value: Double)]
        /// Active calories in one sum, kcal, as the watch asks for them (`Watch/Body/LiveReader.swift`): of the samples
        /// that touch the time from `start`, or with an `end` of those that are over by then. Nil with none.
        func burned(from start: Date, to end: Date?) async throws -> Double?
        /// The samples that touch the time, oldest first. `starting`: only those that start in it.
        func samples(_ measure: Measure, from start: Date, to end: Date?, starting: Bool) async throws -> [BodyDays.Sample]
        func sleep(in time: Range<Date>) async throws -> [BodyDays.Sleep]
        /// Each heart rate that touches the time, also those in a series.
        func heartRates(in time: Range<Date>, take: (RawHeart.Reading) -> Void) async throws
        /// The workouts that start in the time, oldest first.
        func workouts(from start: Date, to end: Date?) async throws -> [(session: Session, workout: Workout)]
        /// The scores tied to a workout, as Health orders them. `estimated`: Apple's own guess.
        func efforts(of session: Session, estimated: Bool) async throws -> [Double]
        /// The heart rate zones saved on a workout, which the Fitness app shows for it. Nil with none.
        func zones(of session: Session) async throws -> Zones?
        /// His heart rate zones as the Health app has them now. Nil with none, as before iOS 27.
        func zones() async throws -> Zones?
        /// His birth date. Nil with none, also when he refused it: Health does not say which.
        func birthDate() async throws -> DateComponents?
        func log(_ line: String, failed: Bool)
    }

    public struct Zones: Equatable, Sendable {
        /// Where each zone but the first starts, in beats a minute.
        public var limits: [Double]
        /// True when an app gave this one workout limits of its own, so they are not his.
        public var ofAnApp: Bool

        public init(limits: [Double], ofAnApp: Bool = false) { (self.limits, self.ofAnApp) = (limits, ofAnApp) }
    }

    public enum Failure: Sendable {
        /// The phone is locked, and so is Health.
        case locked
        /// He has not been asked for this kind yet.
        case notAsked
        /// Health fails on totals for some stretches with "Unable to invalidate interval: no data source available"
        /// (developer.apple.com/forums/thread/818327), and shorter ones work.
        case stretch
        case other
    }

    /// What it matters for who wrote it.
    public enum Written: Sendable { case basal, workouts }

    /// kcal, beats a minute, and a count of steps.
    public enum Total: String, Sendable { case active, basal, heart, steps }

    /// As Health keeps them: kg, a share of 1 for body fat and oxygen, ms, breaths and beats a minute, degrees C, and
    /// ml a kg a minute.
    public enum Measure: String, Sendable { case weight, fat, lean, hrv, breathing, wrist, oxygen, resting, vo2max }

    public enum Only<Origin: Sendable>: Sendable {
        /// What a watch measured, whoever wrote it.
        case watch
        case origins([Origin])
    }

    public struct Workout: Sendable {
        public var start, end: Date
        public var name: String
        /// Set when `name` says only "Workout" (`WorkoutKind`).
        public var kind: String?
        public var seconds: Double
        public var kcal: Double?
        public var source: String

        public init(
            start: Date, end: Date, name: String, kind: String? = nil, seconds: Double, kcal: Double?, source: String
        ) {
            (self.start, self.end, self.name, self.kind) = (start, end, name, kind)
            (self.seconds, self.kcal, self.source) = (seconds, kcal, source)
        }
    }
}

/// Every choice in a read of Apple Health: which stretch, whose readings, what is read again in parts, and what is
/// left out. Which readings count, and on which day, is in `HealthDays.swift` and `BodyDays.swift`.
public struct HealthReads<Health: HealthRead.Health>: Sendable {
    private typealias Totals = [(start: Date, value: Double)]

    let health: Health
    private let calendar: Calendar

    /// One calendar for the whole read, so its days stay the same days when the phone changes its time zone meanwhile.
    public init(_ health: Health, calendar: Calendar) {
        (self.health, self.calendar) = (health, calendar)
    }

    // MARK: The page's read

    /// Everything from the start of `since`, a day the page named. The first call asks for permission; later
    /// ones show nothing. Health does not say that reading was refused: it just gives nothing back.
    /// Each day starts at the midnight the body records in `folder` keep for it (`DayZones`), not at the midnight
    /// where the phone is now: after a flight, a day that was read stays as it was.
    public func page(since: String, in folder: URL, now: Date = .now) async -> HealthDays.Reply {
        guard health.isAvailable, HealthDays.start(of: since, calendar: calendar) != nil else { return .failed }
        do {
            let zones = try BodyStore(folder: folder).zones(calendar, now: now)
            let start = zones.start(of: since)
            // One sheet asks for reading and writing. It shows only for what has not been answered yet.
            try await health.ask()
            var readings = HealthDays.Readings()
            // Up to the end of today, or of the day asked for when the clock was set back since.
            let end = zones.start(of: zones.next(max(since, zones.key(now))))
            let stretches = stretches(zones.days(in: start..<end).map(\.time))
            var missed: [Range<Date>] = []
            /// One total for each day, or for each hour.
            func read(_ total: HealthRead.Total, hourly: Bool = false, only: HealthRead.Only<Health.Origin>? = nil)
                async throws -> Totals
            {
                var all: Totals = []
                for stretch in stretches {
                    all += try await totals(
                        total, in: stretch.days, every: hourly ? DateComponents(hour: 1) : stretch.day, only: only,
                        skipped: { missed.append($0) })
                }
                return all
            }
            let active = try await read(.active)
            var resting: Totals = []
            // From Apple's own sources only: a scale app can write its own resting number.
            if let apple = try await appleResting() {
                resting = try await read(.basal, only: apple)
            }
            // The start of each hour with active energy that a watch measured.
            readings.watchHours = try await read(.active, hourly: true, only: .watch).filter { $0.value > 0 }
                .map(\.start)
            // One of the three alone would pass for the whole burn, or for a day without the watch.
            readings.active = BodyDays.energy(active, missed: missed)
            readings.resting = BodyDays.energy(resting, missed: missed)
            readings.weight = try await samples(.weight, from: start)
            readings.fat = try await samples(.fat, from: start)
            readings.lean = try await samples(.lean, from: start)
            readings.workouts = try await done(from: start)
            return HealthDays.reply(readings, now: now, zones: zones)
        } catch {
            // Such as a phone locked in the middle of a read. The next open reads again.
            health.log("Health was not read: \(error.localizedDescription)", failed: true)
            return .failed
        }
    }

    /// The workouts alone from the start of `since`, for the page to name those it saved before a workout had its
    /// kind. No other reading of those days is taken, so no number of theirs changes.
    public func kinds(since: String, in folder: URL, now: Date = .now) async -> HealthDays.Reply {
        guard health.isAvailable, HealthDays.start(of: since, calendar: calendar) != nil else { return .failed }
        do {
            let zones = try BodyStore(folder: folder).zones(calendar, now: now)
            var readings = HealthDays.Readings()
            readings.workouts = try await done(from: zones.start(of: since))
            return HealthDays.reply(readings, now: now, zones: zones)
        } catch {
            health.log("Workouts were not named: \(error.localizedDescription)", failed: true)
            return .failed
        }
    }

    /// Where his heart rate zones 2 to 5 start for the workout that began at `start`, in milliseconds, and has this
    /// name in Health: the ones saved on it, so its page has the zones the Fitness app shows, else those he has now.
    /// Nil when Health gives none. It asks for no permission: these come with workouts and heart rate.
    public func zones(start: Double, name: String) async -> [Double]? {
        guard health.isAvailable else { return nil }
        let at = Date(timeIntervalSince1970: start / 1000)
        do {
            // A second to each side: the page's time is in whole milliseconds.
            let session = try await health.workouts(from: at.addingTimeInterval(-1), to: at.addingTimeInterval(1))
                .filter { $0.workout.name == name }
                .min { abs($0.workout.start.timeIntervalSince(at)) < abs($1.workout.start.timeIntervalSince(at)) }?
                .session
            if let session, let own = try await health.zones(of: session), !own.ofAnApp { return own.limits }
            return try await health.zones()?.limits
        } catch {
            health.log("Heart rate zones were not read: \(error.localizedDescription)", failed: true)
            return nil
        }
    }

    private func done(from start: Date) async throws -> [HealthDays.Workout] {
        try await health.workouts(from: start, to: nil).map(\.workout).map {
            HealthDays.Workout(
                start: $0.start, name: $0.name, kind: $0.kind, seconds: $0.seconds, kcal: $0.kcal, source: $0.source)
        }
    }

    /// Health counts its intervals from the first midnight it is given, a day at a time by the phone's clock. So days
    /// that start at other midnights, such as those before a flight and the day of it, are asked for apart from the
    /// rest, each stretch with the length of its days. With no flight it is all one stretch.
    private func stretches(_ days: [Range<Date>]) -> [(days: [Range<Date>], day: DateComponents)] {
        var stretches: [(days: [Range<Date>], day: DateComponents)] = []
        for time in days {
            let here = calendar.dateInterval(of: .day, for: time.lowerBound)
            let day =
                here?.start == time.lowerBound && here?.end == time.upperBound
                ? DateComponents(day: 1)
                : DateComponents(minute: Int(time.upperBound.timeIntervalSince(time.lowerBound) / 60))
            if stretches.last?.day == day {
                stretches[stretches.count - 1].days.append(time)
            } else {
                stretches.append(([time], day))
            }
        }
        return stretches
    }

    private func samples(_ measure: HealthRead.Measure, from start: Date) async throws -> [HealthDays.Sample] {
        try await health.samples(measure, from: start, to: nil, starting: true).map {
            HealthDays.Sample(at: $0.start, value: percent(measure, $0.value), source: $0.source)
        }
    }

    // MARK: Both reads

    /// Health keeps 18% as 0.18.
    private func percent(_ measure: HealthRead.Measure, _ value: Double) -> Double {
        [.fat, .oxygen].contains(measure) ? value * 100 : value
    }

    /// Health's own totals or means, so the same minutes counted by iPhone and watch count once. A sample that
    /// started before the first midnight counts too: Health gives each day its part of it. The interval before the
    /// first one then holds only that sample's other part, so it is not taken. A stretch that Health fails on is read
    /// in parts, and a day that still fails has none of these readings. `skipped` is told its start and end.
    private func totals(
        _ total: HealthRead.Total, in days: [Range<Date>], every interval: DateComponents,
        only: HealthRead.Only<Health.Origin>? = nil, skipped: (Range<Date>) -> Void = { _ in }
    ) async throws -> Totals {
        try await InParts.read(
            days, splits: { health.failure($0) == .stretch },
            skipped: { day, error in
                health.log("A day of \(total.rawValue) was not read: \(error.localizedDescription)", failed: true)
                skipped(day)
            }
        ) { time in
            try await health.totals(total, in: time, every: interval, only: only).filter { time.contains($0.start) }
        }
    }

    /// Picks Apple's own resting energy. Nil when there is none.
    private func appleResting() async throws -> HealthRead.Only<Health.Origin>? {
        let apple = try await health.origins(of: .basal).filter { HealthDays.isApple($0.id) }.map(\.origin)
        return apple.isEmpty ? nil : .origins(apple)
    }

    /// Nil while he has not been asked for it: a read in the background can come first after an update that reads
    /// something new. The next read after he is asked takes it from its start.
    private func unlessNotAsked<T: Sendable>(_ read: () async throws -> T?) async throws -> T? {
        do {
            return try await read()
        } catch where health.failure(error) == .notAsked {
            return nil
        }
    }

    /// Nil when Health will not give it. A locked phone is still an error, so nothing is saved without its scores.
    private func unlessRefused<T: Sendable>(_ read: () async throws -> T?) async throws -> T? {
        do {
            return try await read()
        } catch where isRefusal(error) {
            health.log("Estimated effort was not read: \(error.localizedDescription)", failed: true)
            return nil
        }
    }

    /// Any failure of Health's own, but for a locked phone.
    private func isRefusal(_ error: any Error) -> Bool { health.failure(error).map { $0 != .locked } ?? false }
}

extension HealthReads {
    /// The live ATP from this iPhone's Apple Health, by the watch's rule and the scores the watch is sent
    /// (`docs/watch-sync.md`, "Live ATP on the iPhone"). `last` is what the call before gave: it is used again when Health was asked
    /// under 5 minutes ago and it is not `atOnce`. Each read takes the whole day, as readings can come from the watch hours
    /// late. Throws when a read fails, such as on a locked phone: a number from a part of them would be wrong.
    /// `waiting` is the inbox, `underWay` when the workout under way on the watch began, and `folder` the one `fuel.json` is in.
    public func live(
        _ body: PackBody, after last: LiveDay?, in folder: URL, waiting: [String] = [], underWay: Int64? = nil,
        atOnce: Bool, now: Date = .now
    ) async throws -> (day: LiveDay?, live: LiveReady?) {
        let settings = try ScoreSettings.bundled()
        let own = try WorkoutStore.Own(onPhone: folder, waiting: waiting, underWay: underWay, now: now)
        var day = LiveDay.going(on: last, body, now: now, calendar: calendar)
        if let from = day.next(body, now: now, atOnce: atOnce, calendar: calendar) {
            try await read(&day, since: from.sinceWaking, until: own.began(now: now, settings), now: now)
        }
        return (day, LiveReady(body, day, own: own, now: now, settings: settings, calendar: calendar))
    }

    /// As `LiveReader` asks for them on the watch.
    private func read(_ day: inout LiveDay, since woke: Date?, until: Double?, now: Date) async throws {
        let whole = day.midnight..<max(now, day.midnight.addingTimeInterval(60))
        var failed: [Range<Date>] = []
        var heart = try await totals(
            .heart, in: [whole], every: DateComponents(minute: 1), skipped: { failed.append($0) }
        ).map { BodyDays.Beat(at: $0.start, bpm: $0.value) }
        for time in failed { heart += try await self.heart(day: time) }
        var (sleep, active): ([BodyDays.Sleep]?, Double?)
        var hrv: (samples: [BodyDays.Sample], steps: [Date: Double])?
        if let woke, woke < now {
            sleep = try await health.sleep(in: woke..<now).filter { $0.start >= woke && $0.stage != .inBed }
            active = try await health.burned(from: woke, to: until.map { Date(timeIntervalSince1970: $0 / 1000) })
            if health.has(.hrv),
                let samples = try await unlessNotAsked({
                    try await health.samples(.hrv, from: woke, to: nil, starting: true)
                })
            {
                let steps =
                    samples.isEmpty
                    ? [] : try await totals(.steps, in: [whole], every: DateComponents(minute: BodyDays.stepMinutes))
                hrv = (samples, Self.byStart(steps))
            }
        }
        let workouts = try await health.workouts(from: day.midnight, to: nil).map(\.workout).map {
            BodyDays.Trained(start: $0.start, end: $0.end, name: $0.name, source: $0.source, kind: $0.kind)
        }
        day.take(
            heart: heart, from: day.midnight, sleep: sleep, workouts: workouts, hrv: hrv, active: active, now: now,
            calendar: calendar)
    }
}

/// The readings for the body records. `BodyStore` asks for them one month at a time.
extension HealthReads: BodyStore.Source {
    /// Brings the records on the phone up to date. It shows no permission sheet: `page` has asked for these too.
    /// Throws such as when the phone is locked in the middle of it: the next one goes on from the last month saved.
    /// `recent` is called when older days are left, once the months today's scores need are in. `found` comes before
    /// that, when a read after an update has something to read.
    public func updateBody(
        in folder: URL, now: Date = .now, recent: @Sendable () async -> Void, found: @Sendable () async -> Void
    ) async throws {
        guard health.isAvailable else { return }
        let store = BodyStore(folder: folder)
        // First: the body records can take long, or fail. And after them, when there is a place to keep why it has none.
        await updateBirthDate(in: store)
        try await store.update(
            from: self, now: now, calendar: calendar, recent: recent, found: found)
        await updateBirthDate(in: store)
    }

    public func first(_ kind: BodyStore.Kind) async throws -> Date? {
        guard health.has(kind) else { return nil }
        return switch kind {
        case .hrv, .oxygen: try await unlessNotAsked { try await health.oldest(kind, from: nil) }
        case .estimatedEffort: try await unlessRefused { try await health.oldest(kind, from: nil) }
        case .workouts: try await oldestWorkout()
        default: try await health.oldest(kind, from: nil)
        }
    }

    /// Without mTOR's own: Health gives an app what it wrote itself also with all access taken away, and that must not
    /// pass for readings.
    private func oldestWorkout() async throws -> Date? {
        let others = try await health.origins(of: .workouts).filter { !HealthDays.isFuel($0.id) }.map(\.origin)
        return others.isEmpty ? nil : try await health.oldest(.workouts, from: others)
    }

    public func readings(days: [Range<Date>], nights: Range<Date>) async throws -> BodyDays.Readings {
        var read = BodyDays.Readings()
        guard let time = InParts.whole(days) else { return read }
        read.sleep = try await health.sleep(in: nights)
        if health.has(.hrv) { read.hrv = try await unlessNotAsked { try await samples(.hrv, in: nights) } ?? [] }
        read.breathing = try await samples(.breathing, in: nights)
        read.wrist = try await samples(.wrist, in: nights)
        // Some watches sold in the United States have no readings of it.
        read.oxygen = try await unlessNotAsked { try await samples(.oxygen, in: nights) } ?? []
        read.resting = try await samples(.resting, in: time)
        read.vo2max = try await samples(.vo2max, in: time)
        // One mean a minute from Health itself: a workout keeps many heart rates in one sample.
        var unmeant: [Range<Date>] = []
        read.heart = try await totals(
            .heart, in: days, every: DateComponents(minute: 1), skipped: { unmeant.append($0) }
        ).map { BodyDays.Beat(at: $0.start, bpm: $0.value) }
        for day in unmeant { read.heart += try await heart(day: day) }
        // By the hour: a day that is not over is judged against what earlier days had by the same time.
        let hour = DateComponents(hour: 1)
        read.steps = Self.byStart(try await totals(.steps, in: days, every: hour))
        read.moves = Self.byStart(
            try await totals(
                .steps, in: days, every: DateComponents(minute: BodyDays.stepMinutes),
                skipped: { read.movesMissed.append($0) }))
        var missed: [Range<Date>] = []
        var energy = try await totals(.active, in: days, every: hour, skipped: { missed.append($0) })
        read.active = BodyDays.energy(energy, missed: missed)
        if let apple = try await appleResting() {
            energy += try await totals(.basal, in: days, every: hour, only: apple, skipped: { missed.append($0) })
        }
        read.energy = BodyDays.energy(energy, missed: missed)
        read.workouts = try await trained(time)
        return read
    }

    /// A day's heart rate from the readings themselves, for a day Health has no means for. It is read an hour at a
    /// time, and a series, such as a workout's, heart rate by heart rate. None when Health fails on this too.
    public func heart(day: Range<Date>) async throws -> [BodyDays.Beat] {
        let beats = try await RawHeart.beats(
            day, leavesOut: isRefusal,
            failed: { health.log("A day's heart rates were not read: \($0.localizedDescription)", failed: true) },
            read: { try await health.heartRates(in: $0, take: $1) })
        health.log("A day's heart rate from its readings: \(beats.count) minutes", failed: false)
        return beats
    }

    private static func byStart(_ totals: Totals) -> [Date: Double] {
        Dictionary(totals.map { ($0.start, $0.value) }) { first, _ in first }
    }

    private func samples(_ measure: HealthRead.Measure, in time: Range<Date>) async throws -> [BodyDays.Sample] {
        try await health.samples(measure, from: time.lowerBound, to: time.upperBound, starting: false).map {
            BodyDays.Sample(start: $0.start, end: $0.end, value: percent(measure, $0.value), source: $0.source)
        }
    }

    public func kinds(in time: Range<Date>) async throws -> [(start: Date, end: Date, kind: String)] {
        try await health.workouts(from: time.lowerBound, to: time.upperBound).compactMap { _, workout in
            workout.kind.map { (workout.start, workout.end, $0) }
        }
    }

    private func trained(_ days: Range<Date>) async throws -> [BodyDays.Trained] {
        var all: [BodyDays.Trained] = []
        for (session, workout) in try await health.workouts(from: days.lowerBound, to: days.upperBound) {
            // A changed rating is a new sample, and there is no way to ask for the newest. Unsorted, the last one has
            // been the newest: sasq.ca/blog/2025/4/28/reading-writing-workout-effort-scores
            let rated = try await health.efforts(of: session, estimated: false).last
            // Apple does not say whether an app may read its estimate, so a refusal is the same as no estimate.
            let estimated =
                rated == nil
                ? try await unlessRefused { try await health.efforts(of: session, estimated: true).last } : nil
            all.append(
                BodyDays.Trained(
                    start: workout.start, end: workout.end, name: workout.name, source: workout.source,
                    rated: rated, estimated: estimated, kind: workout.kind))
        }
        if !all.isEmpty {
            let (rated, estimated) = (all.count { $0.rated != nil }, all.count { $0.estimated != nil })
            health.log("Effort of \(all.count) workouts: \(rated) rated, \(estimated) estimated", failed: false)
        }
        return all
    }
}
