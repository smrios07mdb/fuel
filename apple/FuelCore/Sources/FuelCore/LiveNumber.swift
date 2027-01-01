import Foundation

/// The live ATP that counts on the iPhone, when it and the watch both have one (`docs/watch-sync.md`, "Which live number
/// counts"). Both are mTOR's own estimate by the same rule.
public struct LiveNumber: Codable, Equatable, Sendable {
    public enum From: String, Codable, Sendable { case iphone, watch }

    /// Heart rates no further apart than this, in milliseconds, count as the same: the watch takes one about every 5 minutes at
    /// rest and hands them over in groups.
    static let near: Int64 = 10 * 60_000

    public var from: From
    /// The date of its morning ATP.
    public var day: String
    /// The whole score times 10, and the same before it is rounded, which is what the watch shows. The two are the same
    /// from an older watch app.
    public var value, shown: Double
    public var band: String?
    /// When it was worked out, or last found unchanged, milliseconds since 1970.
    public var at: Int64
    /// The time of its newest heart rate. Nil when there is none, or an older watch app did not say.
    public var read: Int64?
    /// The mark of each part. Nil when nothing in it is known.
    public var activity, vitals, sleep: String?

    private init(_ record: ReadyRecord, _ from: From, _ settings: ScoreSettings) {
        (self.from, day, value, shown) = (from, record.day, record.value, record.shown ?? record.value)
        (band, at, read) = (settings.liveWord(record.value / 10), record.worked, record.read)
        (activity, vitals, sleep) = (record.activity.mark, record.vitals.mark, record.sleep.mark)
    }

    /// How new its readings are. An older watch app says only when it looked, which was at readings just as new.
    private static func readings(_ record: ReadyRecord) -> Int64 {
        record.read ?? (record.shown == nil ? record.worked : .min / 2)
    }

    /// The one of `day`, whose morning ATP is `morning`. Nil when neither has one of that day.
    static func counts(
        mine: ReadyRecord?, watch: ReadyRecord?, day: String, morning: Double?, settings: ScoreSettings
    ) -> LiveNumber? {
        counting(mine: mine, watch: watch, day: day, morning: morning).map { LiveNumber($0.record, $0.from, settings) }
    }

    /// The same, as the record it is made from.
    static func counting(
        mine: ReadyRecord?, watch: ReadyRecord?, day: String, morning: Double?
    ) -> (record: ReadyRecord, from: From)? {
        let mine = mine.flatMap { $0.day == day ? $0 : nil }, watch = watch.flatMap { $0.day == day ? $0 : nil }
        guard let mine else { return watch.map { ($0, .watch) } }
        guard let watch else { return (mine, .iphone) }
        func first() -> Bool {
            // One that rests on another morning ATP than today's has older scores behind it.
            let right = [mine, watch].map { $0.morning == morning?.rounded() }
            if right[0] != right[1] { return right[0] }
            let (a, b) = (readings(mine), readings(watch))
            return abs(a - b) > near ? a > b : mine.worked >= watch.worked
        }
        return first() ? (mine, .iphone) : (watch, .watch)
    }
}

extension WorkoutStore.Own {
    /// The watch's workouts as the iPhone has them: the entries that wait in the inbox, and those the page has added.
    /// `underWay` is the watch's last word on the one under way. It counts as over once that workout is here.
    init(onPhone folder: URL, waiting: [String], underWay: Int64?, now: Date) throws {
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        let entries = waiting.compactMap { try? JSONDecoder().decode(Entry.self, from: Data($0.utf8)) }
        var all: [BodyDays.Stretch] = entries.compactMap { entry in
            guard entry.kind == .workout, let start = entry.start, let end = entry.end else { return nil }
            return .init(start: Double(start), end: Double(end))
        }
        // As the watch, which keeps its entries for 2 days.
        let from = (now.timeIntervalSince1970 - 2 * 86_400) * 1000
        for one in log.sessions where one.watch && one.end > from {
            // For a moment one can be in both.
            if !all.contains(where: { $0.start < one.end && one.start < $0.end }) {
                all.append(.init(start: one.start, end: one.end))
            }
        }
        let began = underWay.map(Double.init)
        self.init(underWay: began.flatMap { start in all.contains { $0.end > start } ? nil : start }, finished: all)
    }
}
