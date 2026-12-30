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
        public var kind: String?
        public var seconds: Double
        public var kcal: Double?
        public var source: String

        public init(start: Date, name: String, kind: String? = nil, seconds: Double, kcal: Double?, source: String) {
            (self.start, self.name, self.kind) = (start, name, kind)
            (self.seconds, self.kcal, self.source) = (seconds, kcal, source)
        }
    }

    /// Everything read. Energy is already one total a day, as Health works it out, keyed by the start of the day.
    /// `watchHours` is the start of each hour that has active energy from a watch.
    /// Weight and lean mass are kg, body fat is a percentage, energy is kcal.
    public struct Readings: Sendable {
        public var active: [Date: Double] = [:]
        public var resting: [Date: Double] = [:]
        public var weight: [Sample] = []
        public var fat: [Sample] = []
        public var lean: [Sample] = []
        public var watchHours: [Date] = []
        public var workouts: [Workout] = []

        public init() {}
    }

    public struct Day: Codable, Equatable, Sendable {
        public var k: String
        public var active, resting, watchHours, kg, at, fat, lean: Double?

        public init(
            k: String, active: Double? = nil, resting: Double? = nil, watchHours: Double? = nil, kg: Double? = nil,
            at: Double? = nil, fat: Double? = nil, lean: Double? = nil
        ) {
            (self.k, self.active, self.resting, self.watchHours) = (k, active, resting, watchHours)
            (self.kg, self.at, self.fat, self.lean) = (kg, at, fat, lean)
        }
    }

    public struct Done: Codable, Equatable, Sendable {
        public var day: String
        public var name: String
        /// Set when `name` says only "Workout" (`WorkoutKind`).
        public var kind: String?
        public var min: Double
        public var kcal: Double?

        public init(day: String, name: String, kind: String? = nil, min: Double, kcal: Double? = nil) {
            (self.day, self.name, self.kind, self.min, self.kcal) = (day, name, kind, min, kcal)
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

    package static func key(_ date: Date, _ calendar: Calendar) -> String {
        let day = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", day.year ?? 0, day.month ?? 0, day.day ?? 0)
    }

    /// The phone app, the watch app and the watch face part.
    public static func isFuel(_ source: String) -> Bool {
        let id = "io.github.smrios07mdb.fuel"
        return source == id || source.hasPrefix(id + ".")
    }

    /// Apple's own sources, such as the iPhone, the watch and the Health app. Resting energy counts from these only:
    /// a scale app can write its own resting number.
    public static func isApple(_ source: String) -> Bool { source.hasPrefix("com.apple.") }

    /// Burn is kept for finished days only, each with the number of hours that have active energy from the watch.
    /// The weight of a day is its first weigh-in, with its time, and the body fat and lean mass of that weigh-in.
    /// What mTOR wrote itself is left out of those and of the workouts. It is not taken out of the energy
    /// totals: energy the watch measured during an mTOR workout was still burned.
    public static func reply(_ read: Readings, now: Date, calendar: Calendar) -> Reply {
        reply(read, now: now, zones: DayZones(calendar))
    }

    /// Each day by the midnights it is filed by, which after a flight are not those where the phone is.
    static func reply(_ read: Readings, now: Date, zones: DayZones) -> Reply {
        var days: [String: Day] = [:]
        func put(_ date: Date, _ set: (inout Day) -> Void) {
            let k = zones.key(date)
            set(&days[k, default: Day(k: k)])
        }
        let today = zones.startOfDay(now)
        for (date, kcal) in read.active where date < today { put(date) { $0.active = kcal } }
        for (date, kcal) in read.resting where date < today { put(date) { $0.resting = kcal } }
        // Only days with burn are here so far.
        var hours: [String: Int] = [:]
        for hour in read.watchHours { hours[zones.key(hour), default: 0] += 1 }
        for k in days.keys { days[k]?.watchHours = Double(hours[k] ?? 0) }
        /// The reading the same app made with this weigh-in.
        func beside(_ weighIn: Sample, _ samples: [Sample]) -> Double? {
            func apart(_ sample: Sample) -> TimeInterval { abs(sample.at.timeIntervalSince(weighIn.at)) }
            return samples.filter { $0.source == weighIn.source && apart($0) <= 300 }
                .min { apart($0) < apart($1) }?.value
        }
        for weighIn in read.weight.sorted(by: { $0.at < $1.at }) where !isFuel(weighIn.source) {
            put(weighIn.at) {
                guard $0.kg == nil else { return }
                $0.kg = weighIn.value
                $0.at = (weighIn.at.timeIntervalSince1970 * 1000).rounded()
                $0.fat = beside(weighIn, read.fat)
                $0.lean = beside(weighIn, read.lean)
            }
        }
        let workouts = read.workouts.filter { !isFuel($0.source) }.sorted { $0.start < $1.start }
        return Reply(
            ok: true,
            days: days.values.sorted { $0.k < $1.k },
            workouts: workouts.map {
                Done(day: zones.key($0.start), name: $0.name, kind: $0.kind, min: $0.seconds / 60, kcal: $0.kcal)
            })
    }
}
