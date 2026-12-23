import Foundation

/// Turns what was read from Apple Health into what the page takes: one row a day, and the workouts.
/// The page (`index.html`) reads these exact field names.
public enum HealthDays {
    /// One weight, body fat or lean mass reading. `source` is the bundle id of the app that wrote it.
    public struct Sample: Sendable {
        public var at: Date
        public var value: Double
        public var source: String

        public init(at: Date, value: Double, source: String) {
            (self.at, self.value, self.source) = (at, value, source)
        }
    }

    public struct Workout: Sendable {
        public var start: Date
        public var name: String
        public var seconds: Double
        public var kcal: Double?
        public var source: String

        public init(start: Date, name: String, seconds: Double, kcal: Double?, source: String) {
            (self.start, self.name, self.seconds, self.kcal, self.source) = (start, name, seconds, kcal, source)
        }
    }

    /// Everything read. Energy is already one total a day, as Health works it out, keyed by the start of the day.
    /// Weight and lean mass are kg, body fat is a percentage, energy is kcal.
    public struct Readings: Sendable {
        public var active: [Date: Double] = [:]
        public var resting: [Date: Double] = [:]
        public var weight: [Sample] = []
        public var fat: [Sample] = []
        public var lean: [Sample] = []
        public var workouts: [Workout] = []

        public init() {}
    }

    public struct Day: Codable, Equatable, Sendable {
        public var k: String
        public var active, resting, kg, fat, lean: Double?

        public init(
            k: String, active: Double? = nil, resting: Double? = nil, kg: Double? = nil, fat: Double? = nil,
            lean: Double? = nil
        ) {
            (self.k, self.active, self.resting) = (k, active, resting)
            (self.kg, self.fat, self.lean) = (kg, fat, lean)
        }
    }

    public struct Done: Codable, Equatable, Sendable {
        public var day: String
        public var name: String
        public var min: Double
        public var kcal: Double?

        public init(day: String, name: String, min: Double, kcal: Double? = nil) {
            (self.day, self.name, self.min, self.kcal) = (day, name, min, kcal)
        }
    }

    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var days: [Day]
        public var workouts: [Done]

        public static let failed = Reply(ok: false, days: [], workouts: [])

        public init(ok: Bool, days: [Day], workouts: [Done]) {
            (self.ok, self.days, self.workouts) = (ok, days, workouts)
        }
    }

    /// The page's days are Gregorian days where the phone is, whatever calendar the phone shows.
    public static func calendar(_ timeZone: TimeZone = .current) -> Calendar {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        return calendar
    }

    /// The start of the day the page named, yyyy-MM-dd. Nil when it is not a day.
    public static func start(of day: String, calendar: Calendar) -> Date? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        return calendar.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    static func key(_ date: Date, _ calendar: Calendar) -> String {
        let day = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", day.year ?? 0, day.month ?? 0, day.day ?? 0)
    }

    /// The phone app, the watch app and the watch face part.
    public static func isFuel(_ source: String) -> Bool {
        let id = "io.github.smrios07mdb.fuel"
        return source == id || source.hasPrefix(id + ".")
    }

    /// Burn is kept for finished days only. Weight, body fat and lean mass are the latest reading of
    /// each day. What Fuel wrote itself is left out of those and of the workouts. It is not taken out
    /// of the energy totals: energy the watch measured during a Fuel workout was still burned.
    public static func reply(_ read: Readings, now: Date, calendar: Calendar) -> Reply {
        var days: [String: Day] = [:]
        func put(_ date: Date, _ set: (inout Day) -> Void) {
            let k = key(date, calendar)
            set(&days[k, default: Day(k: k)])
        }
        let today = calendar.startOfDay(for: now)
        for (date, kcal) in read.active where date < today { put(date) { $0.active = kcal } }
        for (date, kcal) in read.resting where date < today { put(date) { $0.resting = kcal } }
        func latest(_ samples: [Sample], _ set: (inout Day, Double) -> Void) {
            for sample in samples.sorted(by: { $0.at < $1.at }) where !isFuel(sample.source) {
                put(sample.at) { set(&$0, sample.value) }
            }
        }
        latest(read.weight) { $0.kg = $1 }
        latest(read.fat) { $0.fat = $1 }
        latest(read.lean) { $0.lean = $1 }
        let workouts = read.workouts.filter { !isFuel($0.source) }.sorted { $0.start < $1.start }
        return Reply(
            ok: true,
            days: days.values.sorted { $0.k < $1.k },
            workouts: workouts.map {
                Done(day: key($0.start, calendar), name: $0.name, min: $0.seconds / 60, kcal: $0.kcal)
            })
    }
}
