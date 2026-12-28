import Foundation

/// The file that Settings on the phone shares: Apple's scores and what is needed to fit the live ATP to them. It is made
/// at the tap and leaves the phone only by his choice.
public struct AppleShare: Encodable {
    static let format = "mtor-apple-scores"

    /// When he was lifting, which Load counts, in milliseconds since 1970.
    struct Lifting: Encodable {
        var start, end: Double
    }

    var format = AppleShare.format
    var version = 1
    var made: Int64
    var timeZone: String
    var scores: [Entry]
    /// The readings and the daily scores of each day with one of Apple's scores and of the days before it that its usuals come from.
    var days: [BodyDays.Day]
    var daily: [BodyScores.Row]
    /// Of the same days: mTOR's workouts, and when each set was ticked.
    var lifting: [Lifting]
    var sets: [Double]
    var age: Double?
    /// The rule that worked out our side.
    var rules: ScoreSettings

    /// Nil when nothing is saved. Throws while the phone is locked.
    public static func make(folder: URL, now: Date = .now, calendar: Calendar) throws -> AppleShare? {
        let scores = try AppleScores(folder: folder).scores()
        guard !scores.isEmpty else { return nil }
        let rules = try ScoreSettings.bundled()
        let dates = Set(scores.compactMap { HealthDays.start(of: $0.day, calendar: calendar) })
        let back = max(rules.usual.days, rules.live.usual.days)
        let wanted = Set(
            dates.flatMap { day in
                (0...back).map { HealthDays.key(BodyDays.add(-$0, to: day, calendar), calendar) }
            })
        guard let from = wanted.min(), let through = wanted.max(), let start = HealthDays.start(of: from, calendar: calendar),
            let end = HealthDays.start(of: through, calendar: calendar)
        else { return nil }
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        func on(_ ms: Double) -> Bool {
            wanted.contains(HealthDays.key(Date(timeIntervalSince1970: ms / 1000), calendar))
        }
        return AppleShare(
            made: now.milliseconds, timeZone: calendar.timeZone.identifier, scores: scores,
            days: try BodyStore(folder: folder).days(
                from: from, through: through, calendar: calendar, now: now
            ).filter { wanted.contains($0.k) },
            daily: try BodyScores.rows(
                folder: folder, from: start, through: end, settings: rules, now: now, calendar: calendar
            )
                .filter { wanted.contains($0.k) },
            lifting: log.sessions.filter { on($0.start) }.map { Lifting(start: $0.start, end: $0.end) },
            sets: log.sets.compactMap(\.at).filter(on).sorted(), age: log.age, rules: rules)
    }

    public func data() throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        return try encoder.encode(self)
    }

    public static func name(_ now: Date = .now, timeZone: TimeZone = .current) -> String {
        "mTOR and Apple scores \(Day.name(now, timeZone: timeZone)).json"
    }
}
