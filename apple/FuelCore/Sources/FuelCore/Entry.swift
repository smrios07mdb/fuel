import Foundation

/// One thing done on the watch (`docs/watch-sync.md`). The phone's page reads these exact field names.
/// A field a kind does not use is left out.
public struct Entry: Codable, Equatable, Sendable, Identifiable {
    public static let format = "fuel-entry"
    public static let version = 1

    /// The version of the kind `apple`. An iPhone app from before it keeps a newer entry until it is updated.
    static let appleVersion = 2
    /// One with Apple's words. An iPhone app from before them keeps it too, rather than take it without them.
    static let appleWordsVersion = 3
    /// The same for the kind `look`, a pick of the Load look. No watch app makes one any more, but one can still wait,
    /// and it must be read and sent with the entries beside it (`docs/watch-sync.md`, "The Load look").
    static let lookVersion = 2
    /// The same for the kind `warmup`, a warm-up set of an exercise.
    static let warmupVersion = 2
    /// The same for the kind `felt`, how hard a workout felt and whether he had caffeine before it.
    static let feltVersion = 2

    public enum Kind: String, Codable, Sendable {
        case meal, weight, set, unset, skip, undo, workout, apple, look, warmup, felt
    }

    /// One food of a meal, with its own numbers, so it can be added after the phone has deleted the food.
    public struct Item: Codable, Equatable, Sendable {
        public var foodId: String
        public var name: String
        public var g, kcal, p, c, f: Double
        public var amt: String?

        public init(
            foodId: String, name: String, g: Double, kcal: Double, p: Double, c: Double, f: Double, amt: String? = nil
        ) {
            (self.foodId, self.name, self.g, self.kcal) = (foodId, name, g, kcal)
            (self.p, self.c, self.f, self.amt) = (p, c, f, amt)
        }
    }

    /// Names a set (all fields but `warmup`), a warm-up set (`warmup` in place of `set`), an exercise's slot (no `set`, no `exercise`)
    /// or a workout (no `slot` either), which `workout` and `felt` name.
    /// `day` is the program's day, counted from 0, not a date.
    public struct Key: Codable, Equatable, Hashable, Sendable {
        public var block: String
        public var cycle, day: Int
        public var slot, set: Int?
        public var exercise: String?
        /// The number of a warm-up set, from 0. Not in `set`, so that one is never taken for a working set.
        public var warmup: Int?

        public init(
            block: String, cycle: Int, day: Int, slot: Int? = nil, set: Int? = nil, exercise: String? = nil,
            warmup: Int? = nil
        ) {
            (self.block, self.cycle, self.day) = (block, cycle, day)
            (self.slot, self.set, self.exercise, self.warmup) = (slot, set, exercise, warmup)
        }
    }

    public var format = Entry.format
    public var version = Entry.version
    public var id: String
    /// When it was done, in milliseconds since 1970.
    public var at: Int64
    /// The watch's own local date then, yyyy-MM-dd.
    public var day: String
    public var kind: Kind

    public var slot: String?
    public var group: String?
    public var items: [Item]?
    public var kg: Double?
    public var key: Key?
    public var name: String?
    public var weight: Double?
    public var reps: Double?
    /// Of a warm-up set. Its `weight` and `reps` are there only when he turned them.
    public var done: Bool?
    public var of: String?
    public var start: Int64?
    public var end: Int64?
    public var health: Bool?
    /// Of a workout: the minutes the watch's clock was ahead of UTC at Start.
    public var offset: Int?
    /// Of `felt`: how hard the workout was, 1 to 10, and caffeine before it. Nil means not touched, never "no".
    public var effort: Int?
    public var caffeine: Bool?
    /// Apple's Readiness, 0 to 10, with its marks, its words and what mTOR's own number was then (`AppleScores`).
    public var score: Int?
    public var marks: AppleMarks?
    public var words: AppleWords?
    public var sleepScore: Int?
    public var ours: AppleOurs?
    /// The word of a waiting `look` entry, sent on as it was saved.
    public var choice: String?

    public init(_ kind: Kind, at date: Date = .now, timeZone: TimeZone = .current, id: String = Entry.newID()) {
        self.id = id
        self.kind = kind
        version =
            switch kind {
            case .apple: Entry.appleVersion
            case .look: Entry.lookVersion
            case .warmup: Entry.warmupVersion
            case .felt: Entry.feltVersion
            default: Entry.version
            }
        at = date.milliseconds
        day = Day.name(date, timeZone: timeZone)
    }

    /// Letters and digits only, which is what the page takes as an id.
    public static func newID() -> String {
        UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
    }

    /// Sorted keys, so the same entry is always the same bytes.
    public func data() throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        return try encoder.encode(self)
    }
}

public enum Day {
    /// The local date, yyyy-MM-dd, as the page writes days.
    public static func name(_ date: Date, timeZone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    /// The next midnight.
    static func next(_ date: Date, timeZone: TimeZone = .current) -> Date {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: date) ?? date.addingTimeInterval(86_400)
        return calendar.startOfDay(for: tomorrow)
    }

    /// Food before this hour is a snack of the night: `NIGHT_ENDS` in `page/data.js`, and `dayEndsHour` in
    /// `scores.json`, up to which the last meal counts it with the evening before.
    static let nightEndsHour = 4

    /// The meal a food logged now belongs to: the same hours as `slotNow` in `page/foods.js`.
    public static func meal(_ date: Date, timeZone: TimeZone = .current) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        switch calendar.component(.hour, from: date) {
        case ..<nightEndsHour: return "Snacks"
        case ..<11: return "Breakfast"
        case ..<15: return "Lunch"
        case ..<17: return "Snacks"
        case ..<22: return "Dinner"
        default: return "Snacks"
        }
    }
}

extension Date {
    public var milliseconds: Int64 { Int64((timeIntervalSince1970 * 1000).rounded()) }
}
