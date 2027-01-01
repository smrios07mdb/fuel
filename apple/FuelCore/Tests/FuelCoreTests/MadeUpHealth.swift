import Foundation

@testable import FuelCore

/// A made-up Apple Health. It answers as Health does: totals share a sample out over the intervals it touches, access
/// taken away gives no error and nothing but mTOR's own workouts, and a locked phone or a stretch it cannot add up is an
/// error.
final class MadeUpHealth: HealthRead.Health, @unchecked Sendable {
    struct Broken: Error { var failure: HealthRead.Failure? }

    struct Sample {
        var start, end: Date
        var value: Double
        var source = MadeUpHealth.watch
    }

    struct Session {
        var workout: HealthRead.Workout
        var rated: [Double] = []
        var estimated: [Double] = []
        var zones: HealthRead.Zones?
    }

    struct Held {
        var totals: [HealthRead.Total: [Sample]] = [:]
        var samples: [HealthRead.Measure: [Sample]] = [:]
        var sleep: [BodyDays.Sleep] = []
        var sessions: [Session] = []
        /// His own, as the Health app has them.
        var zones: HealthRead.Zones?
    }

    static let watch = "com.apple.health.WATCH"
    static let mTOR = "io.github.smrios07mdb.fuel"
    static let iPhone = "com.apple.health.PHONE"

    let calendar: Calendar
    private let lock = NSLock()
    private var _held = Held()
    private var calls = 0

    /// Set these before a read, not during one.
    var isAvailable = true
    var refused = false
    /// How many questions are answered before the phone locks.
    var locksAfter = Int.max
    /// Days no total of an interval this long or shorter can be had for, in seconds.
    var bad: [HealthRead.Total: (days: [Date], interval: Double)] = [:]
    /// More days than this at once and no total works.
    var mostDays = Int.max
    var rawHeartFails = false
    var missing: Set<BodyStore.Kind> = []
    var notAsked: Set<BodyStore.Kind> = []
    var estimateFails: HealthRead.Failure?
    private(set) var asks = 0
    private(set) var totalsAsked: [(total: HealthRead.Total, time: Range<Date>, interval: Double)] = []
    private(set) var nights: [Range<Date>] = []

    init(_ calendar: Calendar) { self.calendar = calendar }

    /// What Health has as his birth date, or why it gives none.
    var birth: Result<DateComponents?, Broken> = .success(nil)

    func birthDate() async throws -> DateComponents? { try birth.get() }

    var held: Held {
        get { lock.withLock { _held } }
        set { lock.withLock { _held = newValue } }
    }
    /// An app without access still gets the workouts it wrote itself.
    private var sessions: [Session] { held.sessions.filter { !refused || HealthDays.isFuel($0.workout.source) } }
    var asked: Int { lock.withLock { calls } }

    func forget() {
        lock.withLock { (calls, totalsAsked, nights) = (0, [], []) }
    }

    private func question() throws {
        try lock.withLock {
            guard calls < locksAfter else { throw Broken(failure: .locked) }
            calls += 1
        }
    }

    func ask() async throws {
        asks += 1
        try question()
    }

    func failure(_ error: any Error) -> HealthRead.Failure? { (error as? Broken)?.failure }
    func has(_ kind: BodyStore.Kind) -> Bool { !missing.contains(kind) }
    func log(_ line: String, failed: Bool) {}

    func oldest(_ kind: BodyStore.Kind, from origins: [String]?) async throws -> Date? {
        try question()
        if notAsked.contains(kind) { throw Broken(failure: .notAsked) }
        if kind == .estimatedEffort, let estimateFails { throw Broken(failure: estimateFails) }
        if kind == .workouts {
            return sessions.map(\.workout).filter { origins?.contains($0.source) ?? true }.map(\.start).min()
        }
        if refused { return nil }
        let held = held
        func first(_ samples: [Sample]?) -> Date? { samples?.map(\.start).min() }
        return switch kind {
        case .sleep: held.sleep.map(\.start).min()
        case .hrv: first(held.samples[.hrv])
        case .breathing: first(held.samples[.breathing])
        case .wrist: first(held.samples[.wrist])
        case .resting: first(held.samples[.resting])
        case .oxygen: first(held.samples[.oxygen])
        case .vo2max: first(held.samples[.vo2max])
        case .heart: first(held.totals[.heart])
        case .steps: first(held.totals[.steps])
        case .energy: first(held.totals[.active])
        case .workouts: nil
        case .effort: held.sessions.filter { !$0.rated.isEmpty }.map(\.workout.start).min()
        case .estimatedEffort: held.sessions.filter { !$0.estimated.isEmpty }.map(\.workout.start).min()
        }
    }

    func origins(of written: HealthRead.Written) async throws -> [(id: String, origin: String)] {
        try question()
        let basal = refused ? [] : (held.totals[.basal] ?? []).map(\.source)
        return Set(written == .basal ? basal : sessions.map(\.workout.source)).sorted().map { ($0, $0) }
    }

    func totals(
        _ total: HealthRead.Total, in time: Range<Date>, every interval: DateComponents,
        only: HealthRead.Only<String>?
    ) async throws -> [(start: Date, value: Double)] {
        try question()
        let byDay = interval.day != nil
        let length: Double = byDay ? 86400 : interval.hour != nil ? 3600 : Double(interval.minute ?? 1) * 60
        lock.withLock { totalsAsked.append((total, time, length)) }
        let start = time.lowerBound
        if let bad = bad[total], length <= bad.interval, bad.days.contains(where: time.contains) {
            throw Broken(failure: .stretch)
        }
        if calendar.dateComponents([.day], from: start, to: time.upperBound).day ?? 0 > mostDays {
            throw Broken(failure: .stretch)
        }
        if refused { return [] }
        /// The interval a moment is in. Those of a day follow the clock, shorter ones do not.
        func whole(at date: Date) -> Range<Date> {
            if byDay {
                let day = calendar.dateInterval(of: .day, for: date)!
                return day.start..<day.end
            }
            let from = start.addingTimeInterval((date.timeIntervalSince(start) / length).rounded(.down) * length)
            return from..<from.addingTimeInterval(length)
        }
        var parts: [Date: [String: [Double]]] = [:]
        for one in held.totals[total] ?? [] where one.start < time.upperBound && (one.end > start || one.start >= start) {
            switch only {
            case .watch where one.source != Self.watch: continue
            case .origins(let whose) where !whose.contains(one.source): continue
            default: break
            }
            var at = one.start
            repeat {
                let part = whole(at: at)
                let share = one.end > one.start
                    ? min(one.end, part.upperBound).timeIntervalSince(at) / one.end.timeIntervalSince(one.start) : 1
                parts[part.lowerBound, default: [:]][one.source, default: []]
                    .append(total == .heart ? one.value : one.value * share)
                at = part.upperBound
            } while at < one.end
        }
        return parts.sorted { $0.key < $1.key }.map { start, sources in
            if total == .heart {
                let all = sources.values.flatMap(\.self)
                return (start, all.reduce(0, +) / Double(all.count))
            }
            // The same minutes from two devices count once.
            return (start, sources.values.map { $0.reduce(0, +) }.max() ?? 0)
        }
    }

    func burned(from start: Date, to end: Date?) async throws -> Double? {
        try question()
        let touching = refused ? [] : (held.totals[.active] ?? []).filter { one in
            (one.end > start || one.start >= start) && end.map { one.end <= $0 } ?? true
        }
        // The same minutes from two devices count once.
        return Dictionary(grouping: touching, by: \.source).values.map { $0.reduce(0) { $0 + $1.value } }.max()
    }

    func samples(_ measure: HealthRead.Measure, from start: Date, to end: Date?, starting: Bool) async throws
        -> [BodyDays.Sample]
    {
        try question()
        let kind = BodyStore.Kind(rawValue: measure.rawValue)
        if let kind, notAsked.contains(kind) { throw Broken(failure: .notAsked) }
        if refused { return [] }
        return (held.samples[measure] ?? [])
            .filter { $0.start < end ?? .distantFuture && (starting ? $0.start >= start : $0.end > start || $0.start >= start) }
            .sorted { $0.start < $1.start }
            .map { .init(start: $0.start, end: $0.end, value: $0.value, source: $0.source) }
    }

    func sleep(in time: Range<Date>) async throws -> [BodyDays.Sleep] {
        try question()
        lock.withLock { nights.append(time) }
        return refused ? [] : held.sleep.filter { $0.start < time.upperBound && $0.end > time.lowerBound }
    }

    func heartRates(in time: Range<Date>, take: (RawHeart.Reading) -> Void) async throws {
        try question()
        if rawHeartFails { throw Broken(failure: .other) }
        for one in held.totals[.heart] ?? [] where one.start < time.upperBound && one.end >= time.lowerBound {
            take(.init(start: one.start, end: one.end, bpm: one.value, source: one.source))
        }
    }

    func workouts(from start: Date, to end: Date?) async throws -> [(session: Session, workout: HealthRead.Workout)] {
        try question()
        return sessions.map { ($0, $0.workout) }
            .filter { $0.1.start >= start && $0.1.start < end ?? .distantFuture }
    }

    func zones(of session: Session) async throws -> HealthRead.Zones? {
        try question()
        return session.zones
    }

    func zones() async throws -> HealthRead.Zones? {
        try question()
        return held.zones
    }

    func efforts(of session: Session, estimated: Bool) async throws -> [Double] {
        try question()
        if estimated, let estimateFails { throw Broken(failure: estimateFails) }
        if refused { return [] }
        return estimated ? session.estimated : session.rated
    }
}
