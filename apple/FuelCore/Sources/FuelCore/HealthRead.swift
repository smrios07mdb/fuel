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
        /// The samples that touch the time, oldest first. `starting`: only those that start in it.
        func samples(_ measure: Measure, from start: Date, to end: Date?, starting: Bool) async throws -> [BodyDays.Sample]
        func sleep(in time: Range<Date>) async throws -> [BodyDays.Sleep]
        /// Each heart rate that touches the time, also those in a series.
        func heartRates(in time: Range<Date>, take: (RawHeart.Reading) -> Void) async throws
        /// The workouts that start in the time, oldest first.
        func workouts(from start: Date, to end: Date?) async throws -> [(session: Session, workout: Workout)]
        /// The scores tied to a workout, as Health orders them. `estimated`: Apple's own guess.
        func efforts(of session: Session, estimated: Bool) async throws -> [Double]
        func log(_ line: String, failed: Bool)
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
        public var seconds: Double
        public var kcal: Double?
        public var source: String

        public init(start: Date, end: Date, name: String, seconds: Double, kcal: Double?, source: String) {
            (self.start, self.end, self.name) = (start, end, name)
            (self.seconds, self.kcal, self.source) = (seconds, kcal, source)
        }
    }
}

/// Every choice in a read of Apple Health: which stretch, whose readings, what is read again in parts, and what is
/// left out. Which readings count, and on which day, is in `HealthDays.swift` and `BodyDays.swift`.
public struct HealthReads<Health: HealthRead.Health>: Sendable {
    private typealias Totals = [(start: Date, value: Double)]

    private let health: Health
    private let calendar: Calendar

    /// One calendar for the whole read, so its days stay the same days when the phone changes its time zone meanwhile.
    public init(_ health: Health, calendar: Calendar) {
        (self.health, self.calendar) = (health, calendar)
    }

    // MARK: The page's read

    /// Everything from the start of `since`, a day the page named. The first call asks for permission; later
    /// ones show nothing. Health does not say that reading was refused: it just gives nothing back.
    public func page(since: String, now: Date = .now) async -> HealthDays.Reply {
        guard health.isAvailable, let start = HealthDays.start(of: since, calendar: calendar) else { return .failed }
        do {
            // One sheet asks for reading and writing. It shows only for what has not been answered yet.
            try await health.ask()
            var readings = HealthDays.Readings()
            // Up to the end of today, or of the day asked for when the clock was set back since.
            let days = start..<BodyDays.add(1, to: max(start, calendar.startOfDay(for: now)), calendar)
            var missed = Set<Date>()
            let day = DateComponents(day: 1)
            let active = try await totals(.active, in: days, every: day, skipped: { missed.insert($0) })
            var resting: Totals = []
            // From Apple's own sources only: a scale app can write its own resting number.
            if let apple = try await appleResting() {
                resting = try await totals(.basal, in: days, every: day, only: apple, skipped: { missed.insert($0) })
            }
            // The start of each hour with active energy that a watch measured.
            readings.watchHours = try await totals(
                .active, in: days, every: DateComponents(hour: 1), only: .watch, skipped: { missed.insert($0) }
            ).filter { $0.value > 0 }.map(\.start)
            // One of the three alone would pass for the whole burn, or for a day without the watch.
            readings.active = BodyDays.energy(active, missed: missed, calendar: calendar)
            readings.resting = BodyDays.energy(resting, missed: missed, calendar: calendar)
            readings.weight = try await samples(.weight, from: start)
            readings.fat = try await samples(.fat, from: start)
            readings.lean = try await samples(.lean, from: start)
            readings.workouts = try await health.workouts(from: start, to: nil).map(\.workout).map {
                HealthDays.Workout(start: $0.start, name: $0.name, seconds: $0.seconds, kcal: $0.kcal, source: $0.source)
            }
            return HealthDays.reply(readings, now: now, calendar: calendar)
        } catch {
            // Such as a phone locked in the middle of a read. The next open reads again.
            health.log("Health was not read: \(error.localizedDescription)", failed: true)
            return .failed
        }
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
    /// in parts, and a day that still fails has none of these readings. `skipped` is told its start.
    private func totals(
        _ total: HealthRead.Total, in days: Range<Date>, every interval: DateComponents,
        only: HealthRead.Only<Health.Origin>? = nil, skipped: (Date) -> Void = { _ in }
    ) async throws -> Totals {
        try await InParts.read(
            days, calendar: calendar, splits: { health.failure($0) == .stretch },
            skipped: { day, error in
                health.log("A day of \(total.rawValue) was not read: \(error.localizedDescription)", failed: true)
                skipped(day)
            }
        ) { days in
            try await health.totals(total, in: days, every: interval, only: only).filter { days.contains($0.start) }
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

/// The readings for the body records. `BodyStore` asks for them one month at a time.
extension HealthReads: BodyStore.Source {
    /// Brings the records on the phone up to date. It shows no permission sheet: `page` has asked for these too.
    /// Throws such as when the phone is locked in the middle of it: the next one goes on from the last month saved.
    /// `recent` is called once the months today's scores need are in, before the older ones. `found` comes before
    /// that, when a read after an update has something to read.
    public func updateBody(
        in folder: URL, now: Date = .now, recent: @Sendable () async -> Void, found: @Sendable () async -> Void
    ) async throws {
        guard health.isAvailable else { return }
        try await BodyStore(folder: folder).update(
            from: self, now: now, calendar: calendar, recent: recent, found: found)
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

    public func readings(days: Range<Date>, nights: Range<Date>) async throws -> BodyDays.Readings {
        var read = BodyDays.Readings()
        read.sleep = try await health.sleep(in: nights)
        if health.has(.hrv) { read.hrv = try await unlessNotAsked { try await samples(.hrv, in: nights) } ?? [] }
        read.breathing = try await samples(.breathing, in: nights)
        read.wrist = try await samples(.wrist, in: nights)
        // Some watches sold in the United States have no readings of it.
        read.oxygen = try await unlessNotAsked { try await samples(.oxygen, in: nights) } ?? []
        read.resting = try await samples(.resting, in: days)
        read.vo2max = try await samples(.vo2max, in: days)
        // One mean a minute from Health itself: a workout keeps many heart rates in one sample.
        var unmeant: [Date] = []
        read.heart = try await totals(
            .heart, in: days, every: DateComponents(minute: 1), skipped: { unmeant.append($0) }
        ).map { BodyDays.Beat(at: $0.start, bpm: $0.value) }
        for start in unmeant {
            guard let day = calendar.dateInterval(of: .day, for: start) else { continue }
            read.heart += try await heart(day: day.start..<day.end)
        }
        // By the hour: a day that is not over is judged against what earlier days had by the same time.
        let hour = DateComponents(hour: 1)
        read.steps = Self.byStart(try await totals(.steps, in: days, every: hour))
        read.moves = Self.byStart(
            try await totals(
                .steps, in: days, every: DateComponents(minute: BodyDays.stepMinutes),
                skipped: { read.movesMissed.insert($0) }))
        var missed = Set<Date>()
        var energy = try await totals(.active, in: days, every: hour, skipped: { missed.insert($0) })
        read.active = BodyDays.energy(energy, missed: missed, calendar: calendar)
        if let apple = try await appleResting() {
            energy += try await totals(.basal, in: days, every: hour, only: apple, skipped: { missed.insert($0) })
        }
        read.energy = BodyDays.energy(energy, missed: missed, calendar: calendar)
        read.workouts = try await trained(days)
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
                    start: workout.start, end: workout.end, name: workout.name, source: workout.source, rated: rated,
                    estimated: estimated))
        }
        if !all.isEmpty {
            let (rated, estimated) = (all.count { $0.rated != nil }, all.count { $0.estimated != nil })
            health.log("Effort of \(all.count) workouts: \(rated) rated, \(estimated) estimated", failed: false)
        }
        return all
    }
}
