import Foundation

/// Turns sleep, heart, breathing, step and workout readings from Apple Health into one record a day, for the
/// scores in `docs/body.md`. `BodyStore.swift` keeps the records.
/// A reading that is not there is nil, never zero.
public enum BodyDays {
    public enum Stage: Sendable { case inBed, awake, core, deep, rem, unstaged }

    /// One stretch of sleep. `source` is the bundle id of what wrote it: each iPhone and watch has its own.
    public struct Sleep: Sendable {
        public var start, end: Date
        public var stage: Stage
        public var source: String
        /// The name of the time zone it was slept in, when Health has it.
        public var zone: String?

        public init(start: Date, end: Date, stage: Stage, source: String, zone: String? = nil) {
            (self.start, self.end, self.stage, self.source, self.zone) = (start, end, stage, source, zone)
        }
    }

    public struct Sample: Sendable {
        public var start, end: Date
        public var value: Double
        public var source: String

        public init(start: Date, end: Date, value: Double, source: String) {
            (self.start, self.end, self.value, self.source) = (start, end, value, source)
        }
    }

    public struct Beat: Sendable {
        public var at: Date
        public var bpm: Double

        public init(at: Date, bpm: Double) { (self.at, self.bpm) = (at, bpm) }
    }

    /// `rated` is the effort Sergio gave the workout, `estimated` is Apple's own guess. Both run from 1 to 10.
    public struct Trained: Sendable {
        public var start, end: Date
        public var name: String
        public var source: String
        public var rated, estimated: Double?
        /// The kind in words. The watch sets it for its line, such as "Run" (`LiveWhy`). The iPhone sets it when `name`
        /// says only "Workout" (`WorkoutKind`). `name` is what Load goes by.
        public var kind: String?

        public init(
            start: Date, end: Date, name: String, source: String, rated: Double? = nil, estimated: Double? = nil,
            kind: String? = nil
        ) {
            (self.start, self.end, self.name, self.source) = (start, end, name, source)
            (self.rated, self.estimated, self.kind) = (rated, estimated, kind)
        }
    }

    /// Everything read. Steps and energy burned (kcal, active and resting) are totals as Health works them out, one an
    /// hour, keyed by the start of the hour.
    /// Heart rate variability is RMSSD in ms, breathing is breaths a minute, wrist temperature is degrees C.
    public struct Readings: Sendable {
        public var sleep: [Sleep] = []
        public var hrv: [Sample] = []
        public var breathing: [Sample] = []
        public var wrist: [Sample] = []
        /// Blood oxygen, percent.
        public var oxygen: [Sample] = []
        public var resting: [Sample] = []
        public var vo2max: [Sample] = []
        public var heart: [Beat] = []
        public var steps: [Date: Double] = [:]
        public var energy: [Date: Double] = [:]
        /// Steps again, one total for each `stepMinutes`, keyed by its start: whether he moved around a reading.
        public var moves: [Date: Double] = [:]
        /// Each day `moves` could not be read for, from its start to its end. No steps there does not mean he was still.
        public var movesMissed: [Range<Date>] = []
        /// The active part of `energy`.
        public var active: [Date: Double] = [:]
        public var workouts: [Trained] = []

        public init() {}
    }

    /// Active and resting energy by the hour, added up. `missed` holds each day, from its start to its end, that
    /// either of the two could not be read for. Such a day gets none: the other one alone would pass for its whole burn.
    public static func energy(
        _ totals: [(start: Date, value: Double)], missed: [Range<Date>]
    ) -> [Date: Double] {
        let whole = totals.filter { total in !missed.contains { $0.contains(total.start) } }
        return Dictionary(whole.map { ($0.start, $0.value) }, uniquingKeysWith: +)
    }

    /// Times are milliseconds since 1970, lengths are seconds. `wake` is the end of the last sleep.
    /// The stages are nil when what recorded the night does not tell them apart.
    public struct Night: Codable, Equatable, Sendable {
        public var bed, wake: Double
        public var inBed, asleep: Double
        public var awake, core, deep, rem: Double?
        /// When he was asleep between `bed` and `wake`, oldest first.
        public var sleeping: [Stretch]?
        /// The name of the time zone he woke up in. Nil when Health does not say.
        public var zone: String?
    }

    public struct Stretch: Codable, Equatable, Sendable {
        public var start, end: Double

        package init(start: Double, end: Double) { (self.start, self.end) = (start, end) }
    }

    public struct Nap: Codable, Equatable, Sendable {
        public var start, end: Double
        public var asleep: Double
    }

    /// The mean heart rate of each minute that has one. `minute` counts from the start of the day.
    public struct Heart: Codable, Equatable, Sendable {
        public var minute: [Int]
        public var bpm: [Double]
    }

    /// Heart rate variability (RMSSD, ms) while awake, oldest first. `minute` counts from the start of the day.
    public struct Awake: Codable, Equatable, Sendable {
        public var minute: [Int]
        public var ms: [Double]
        /// The steps around each reading: in its own `stepMinutes` and the ones before.
        public var steps: [Double]
    }

    public static let stepMinutes = 5

    /// `effort` is nil when the workout has no score. `estimated` is true when the score is Apple's guess, and
    /// `fuel` when mTOR wrote the workout. Both are left out otherwise. So is `kind`: what the watch's line calls the
    /// workout, such as "Run" (`LiveWhy`), and on the iPhone the words for one whose `name` says only "Workout".
    public struct Workout: Codable, Equatable, Sendable {
        public var start, end: Double
        public var name: String
        public var effort: Double?
        public var estimated: Bool?
        public var fuel: Bool?
        /// On the iPhone, set when `name` says only "Workout" (`WorkoutKind`). Nil too in records from before it was
        /// kept, until `BodyStore` names them.
        public var kind: String?
    }

    public struct Day: Codable, Equatable, Sendable {
        public var k: String
        /// When the day began and ended, milliseconds since 1970, by the midnights it was filed by. What counts in minutes
        /// counts from `start`. Nil in records from before these were kept.
        public var start, end: Double?
        public var night: Night?
        public var naps: [Nap] = []
        /// `hrv` is the mean of the night's RMSSD readings. `resting` is Apple's value for the whole day, which it
        /// corrects as the day goes on.
        public var hrv, breathing, wrist, resting, vo2max, steps, burn: Double?
        /// How many readings `hrv` is from.
        public var hrvReadings: Int?
        /// The day's steps and burn by the clock, 24 totals: what a day had reached by some time of day.
        public var stepsByHour, burnByHour: [Double]?
        public var heart: Heart?
        /// The day's readings of heart rate variability that were not in any sleep. `hrv` is the night's. Nil too when
        /// the steps around them could not be read.
        public var hrvAwake: Awake?
        /// The mean of the night's blood oxygen, percent.
        public var oxygen: Double?
        /// Active calories, kcal, and the same by the clock, 24 totals. `burn` has the resting ones too.
        public var active: Double?
        public var activeByHour: [Double]?
        public var workouts: [Workout] = []

        package init(k: String) { self.k = k }
    }

    /// The days from `days.lowerBound` up to `days.upperBound`, both the start of a day. A day with nothing is left out.
    /// The sleep readings must cover `nights(for:)`, or a night at either end is cut short.
    public static func days(_ read: Readings, in range: Range<Date>, calendar: Calendar) -> [Day] {
        days(read, in: range, zones: DayZones(calendar))
    }

    static func days(_ read: Readings, in range: Range<Date>, zones: DayZones) -> [Day] {
        let spans = zones.days(in: range)
        var days: [String: Day] = [:]
        func put(_ n: Int, _ set: (inout Day) -> Void) {
            let span = spans[n]
            var day = days[span.k] ?? Day(k: span.k)
            (day.start, day.end) = (ms(span.time.lowerBound), ms(span.time.upperBound))
            set(&day)
            days[span.k] = day
        }
        /// The place in `spans` of the day a time is in. Nil outside `range`.
        func day(_ date: Date) -> Int? {
            guard range.contains(date) else { return nil }
            var (low, high) = (0, spans.count)
            while low < high {
                let middle = (low + high) / 2
                if spans[middle].time.upperBound <= date { low = middle + 1 } else { high = middle }
            }
            return low < spans.count ? low : nil
        }
        /// Sleep is of the day he woke up on by the clock where he slept, wherever the phone is by now.
        func wakeDay(_ block: Block) -> Int? {
            guard let zone = block.calendar else { return day(block.wake) }
            let k = HealthDays.key(block.wake, zone)
            return spans.firstIndex { $0.k == k }
        }
        /// What there is of each day.
        func byDay<Value>(_ values: [Value], _ at: (Value) -> Date) -> [Int: [Value]] {
            var all: [Int: [Value]] = [:]
            for value in values { if let n = day(at(value)) { all[n, default: []].append(value) } }
            return all
        }

        let blocks = blocks(read.sleep)
        func isNap(_ block: Block) -> Bool { Self.isNap(block, block.calendar ?? zones.calendar(of: zones.key(block.asleepAt))) }
        for nap in blocks where isNap(nap) {
            guard let n = wakeDay(nap) else { continue }
            put(n) {
                $0.naps.append(Nap(start: ms(nap.asleepAt), end: ms(nap.wake), asleep: nap.asleep.rounded()))
            }
        }
        let nights = nights(blocks.filter { !isNap($0) }).compactMap { night in wakeDay(night).map { ($0, night) } }
        for (n, all) in Dictionary(grouping: nights, by: \.0) {
            // The longest first.
            let parts = all.map(\.1).sorted { $0.asleep > $1.asleep }
            put(n) {
                $0.night = night(parts, inBed: read.sleep.filter { $0.stage == .inBed })
                let asleep = parts.flatMap(\.sleeping)
                func inSleep(_ samples: [Sample]) -> [Double] {
                    samples.filter { sample in
                        let middle = sample.start.addingTimeInterval(sample.end.timeIntervalSince(sample.start) / 2)
                        return HealthDays.isApple(sample.source) && asleep.contains { $0.contains(middle) }
                    }.map(\.value)
                }
                let hrv = inSleep(read.hrv)
                $0.hrv = average(hrv)
                $0.hrvReadings = hrv.isEmpty ? nil : hrv.count
                $0.breathing = average(inSleep(read.breathing))
                $0.oxygen = average(inSleep(read.oxygen))
                // One reading spans the whole night, awake minutes too.
                $0.wrist = average(
                    read.wrist.filter { sample in
                        HealthDays.isApple(sample.source)
                            && asleep.contains { $0.lowerBound < sample.end && sample.start < $0.upperBound }
                    }.map(\.value))
            }
        }

        let sleeping = blocks.flatMap(\.sleeping)
        let awake = read.hrv.filter { HealthDays.isApple($0.source) }
            .map { (at: $0.start.addingTimeInterval($0.end.timeIntervalSince($0.start) / 2), ms: $0.value) }
            .filter { one in !sleeping.contains { $0.contains(one.at) } }
            .filter { one in !read.movesMissed.contains { $0.contains(one.at) } }
            .sorted { ($0.at, $0.ms) < ($1.at, $1.ms) }
        for (n, samples) in byDay(awake, \.at) {
            let day = spans[n].time.lowerBound
            put(n) {
                let length = Double(stepMinutes * 60)
                $0.hrvAwake = Awake(
                    minute: samples.map { Int($0.at.timeIntervalSince(day) / 60) }, ms: samples.map { round($0.ms) },
                    steps: samples.map { one in
                        let block = day.addingTimeInterval((one.at.timeIntervalSince(day) / length).rounded(.down) * length)
                        return ((read.moves[block] ?? 0) + (read.moves[block.addingTimeInterval(-length)] ?? 0)).rounded()
                    })
            }
        }

        // The watch corrects both through the day, so the last one stands.
        for sample in read.resting.sorted(by: { ($0.end, $0.start) < ($1.end, $1.start) })
        where HealthDays.isApple(sample.source) {
            if let n = day(sample.start) { put(n) { $0.resting = round(sample.value) } }
        }
        for sample in read.vo2max.sorted(by: { ($0.end, $0.start) < ($1.end, $1.start) })
        where HealthDays.isApple(sample.source) {
            if let n = day(sample.start) { put(n) { $0.vo2max = round(sample.value) } }
        }
        /// Each day's total and its 24 hours. The hours past the 24th of a longer day are in the last one.
        func hourly(_ totals: [Date: Double]) -> [Int: (total: Double, hours: [Double])] {
            Dictionary(uniqueKeysWithValues: byDay(Array(totals), \.key).map { n, parts in
                let calendar = zones.calendar(of: spans[n].k)
                var hours = [Double](repeating: 0, count: 24)
                for part in parts {
                    let isLate = HealthDays.key(part.key, calendar) > spans[n].k
                    hours[isLate ? 23 : calendar.component(.hour, from: part.key)] += part.value
                }
                return (n, (parts.reduce(0) { $0 + $1.value }.rounded(), hours.map { $0.rounded() }))
            })
        }
        for (n, steps) in hourly(read.steps) { put(n) { ($0.steps, $0.stepsByHour) = steps } }
        for (n, active) in hourly(read.active) { put(n) { ($0.active, $0.activeByHour) = active } }
        for (n, burn) in hourly(read.energy) { put(n) { ($0.burn, $0.burnByHour) = burn } }

        for (n, beats) in byDay(read.heart, \.at) {
            let day = spans[n].time.lowerBound
            let minutes = Dictionary(grouping: beats) { Int($0.at.timeIntervalSince(day) / 60) }
            let sorted = minutes.sorted { $0.key < $1.key }
            put(n) {
                $0.heart = Heart(minute: sorted.map(\.key), bpm: sorted.map { average($0.value.map(\.bpm), 10) ?? 0 })
            }
        }

        for workout in read.workouts.sorted(by: { ($0.start, $0.end) < ($1.start, $1.end) }) {
            guard let n = day(workout.start) else { continue }
            put(n) {
                $0.workouts.append(
                    Workout(
                        start: ms(workout.start), end: ms(workout.end), name: workout.name,
                        effort: workout.rated ?? workout.estimated,
                        estimated: workout.rated == nil && workout.estimated != nil ? true : nil,
                        fuel: HealthDays.isFuel(workout.source) ? true : nil, kind: workout.kind))
            }
        }
        return days.values.sorted { $0.k < $1.k }
    }

    /// What sleep to read for these days: a night starts the day before, and one that ends the day after is not theirs.
    public static func nights(for days: Range<Date>, calendar: Calendar) -> Range<Date> {
        add(-1, to: days.lowerBound, calendar)..<add(1, to: days.upperBound, calendar)
    }

    package static func add(_ days: Int, to date: Date, _ calendar: Calendar) -> Date {
        calendar.date(byAdding: .day, value: days, to: date) ?? date.addingTimeInterval(Double(days) * 86400)
    }

    // MARK: Sleep

    /// Sleep with no gap over an hour, as one source recorded it.
    private struct Block {
        /// The source's first sample, which can be awake in bed.
        var start: Date
        var sleeping: [Range<Date>]
        var recorded: [Range<Date>]
        var seconds: [Stage: Double]
        var asleep: Double
        /// Where he woke up.
        var zone: String?
        /// The clock there. Nil when it is not known.
        var calendar: Calendar? { zone.flatMap(TimeZone.init(identifier:)).map(HealthDays.calendar) }
        var asleepAt: Date { sleeping[0].lowerBound }
        var wake: Date { sleeping[sleeping.count - 1].upperBound }
        var isStaged: Bool { [Stage.core, .deep, .rem].contains { seconds[$0] != nil } }
    }

    /// iPhone, watch and sleep apps can all record the same night. One of them counts for each block: one with
    /// stages before one without, then Apple's own, then the longest sleep. So no minute counts twice. In a night the
    /// watch has under half of the sleep an app recorded, such as when it died, that app's record counts instead.
    private static func blocks(_ sleep: [Sleep]) -> [Block] {
        var groups: [[Sleep]] = []
        var end = Date.distantPast
        for sample in sleep.filter({ $0.stage != .inBed && $0.start < $0.end }).sorted(by: { $0.start < $1.start }) {
            if sample.start.timeIntervalSince(end) <= 3600, !groups.isEmpty {
                groups[groups.count - 1].append(sample)
            } else {
                groups.append([sample])
            }
            end = max(end, sample.end)
        }
        /// What each source has of each block, gathered by the night, as `nights` joins them.
        var nights: [[[String: Block]]] = []
        var wake = Date.distantPast
        for group in groups {
            let records = Dictionary(grouping: group, by: \.source).compactMapValues(block)
            guard let asleepAt = records.values.map(\.asleepAt).min(), let last = records.values.map(\.wake).max()
            else { continue }
            if asleepAt.timeIntervalSince(wake) <= 3 * 3600, !nights.isEmpty {
                nights[nights.count - 1].append(records)
            } else {
                nights.append([records])
            }
            wake = last
        }
        func rank(_ one: (key: String, value: Block)) -> (Int, Int, Double, String) {
            (one.value.isStaged ? 1 : 0, HealthDays.isApple(one.key) ? 1 : 0, one.value.asleep, one.key)
        }
        return nights.flatMap { night in
            let longer = longer(night)
            return night.compactMap { records in
                longer.flatMap { records[$0] } ?? records.max { rank($0) < rank($1) }?.value
            }
        }
    }

    /// The app that counts in a night in place of the watch: the one with the most sleep, when the watch has some and
    /// under half as much. Nil when the watch has half or more, or none, so that the rule of `blocks` stands.
    private static func longer(_ night: [[String: Block]]) -> String? {
        var watch = 0.0
        var apps: [String: Double] = [:]
        for records in night {
            watch += records.filter { HealthDays.isApple($0.key) }.map(\.value.asleep).max() ?? 0
            for (source, record) in records where !HealthDays.isApple(source) { apps[source, default: 0] += record.asleep }
        }
        guard watch > 0, let most = apps.max(by: { ($0.value, $0.key) < ($1.value, $1.key) }), 2 * watch < most.value
        else { return nil }
        return most.key
    }

    /// Nil when there is no sleep in it.
    private static func block(_ samples: [Sleep]) -> Block? {
        // Where samples of one source overlap, the first of these counts.
        let order: [Stage] = [.awake, .rem, .deep, .core, .unstaged]
        var seconds: [Stage: Double] = [:]
        var sleeping: [Range<Date>] = []
        let edges = Set(samples.flatMap { [$0.start, $0.end] }).sorted()
        for (from, to) in zip(edges, edges.dropFirst()) {
            let here = samples.filter { $0.start <= from && $0.end >= to }.map(\.stage)
            guard let stage = order.first(where: here.contains) else { continue }
            seconds[stage, default: 0] += to.timeIntervalSince(from)
            if stage != .awake { sleeping.append(from..<to) }
        }
        guard !sleeping.isEmpty else { return nil }
        return Block(
            start: edges[0], sleeping: union(sleeping), recorded: union(samples.map { $0.start..<$0.end }),
            seconds: seconds, asleep: seconds.filter { $0.key != .awake }.values.reduce(0, +),
            zone: samples.filter { $0.zone.flatMap(TimeZone.init(identifier:)) != nil }.max { $0.end < $1.end }?.zone)
    }

    /// A nap is less sleep than this, in seconds.
    static let napUnder = 2.0 * 3600

    /// Under 2 hours of sleep, all of it between 9 in the morning and 10 at night.
    private static func isNap(_ block: Block, _ calendar: Calendar) -> Bool {
        guard block.asleep < napUnder,
            let morning = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: block.asleepAt),
            let evening = calendar.date(bySettingHour: 22, minute: 0, second: 0, of: block.asleepAt)
        else { return false }
        return block.asleepAt >= morning && block.wake <= evening
    }

    /// Blocks up to 3 hours apart are one broken night, and belong to the day of the last wake-up. A long sleep in the
    /// afternoon is no nap, so it adds to its day.
    private static func nights(_ blocks: [Block]) -> [Block] {
        var nights: [Block] = []
        for block in blocks {
            guard let last = nights.last, block.asleepAt.timeIntervalSince(last.wake) <= 3 * 3600 else {
                nights.append(block)
                continue
            }
            nights[nights.count - 1] = Block(
                start: last.start, sleeping: last.sleeping + block.sleeping, recorded: last.recorded + block.recorded,
                seconds: last.seconds.merging(block.seconds, uniquingKeysWith: +), asleep: last.asleep + block.asleep,
                zone: block.zone ?? last.zone)
        }
        return nights
    }

    /// Bed and wake time are those of the longest one. The iPhone may say only when he was in bed: that sets the
    /// bed time and the time in bed, and no sleep.
    private static func night(_ parts: [Block], inBed: [Sleep]) -> Night {
        func beds(_ part: Block) -> [Range<Date>] {
            inBed.filter { $0.start < part.wake && $0.end > part.asleepAt }.map { $0.start..<$0.end }
        }
        let main = parts[0]
        func total(_ stage: Stage) -> Double? {
            let all = parts.compactMap { $0.seconds[stage] }
            guard !all.isEmpty || parts.contains(where: \.isStaged) else { return nil }
            return all.reduce(0, +).rounded()
        }
        return Night(
            bed: ms(beds(main).map(\.lowerBound).reduce(main.start, min)), wake: ms(main.wake),
            inBed: union(parts.flatMap { $0.recorded + beds($0) })
                .reduce(0) { $0 + $1.upperBound.timeIntervalSince($1.lowerBound) }.rounded(),
            asleep: parts.map(\.asleep).reduce(0, +).rounded(),
            awake: total(.awake), core: total(.core), deep: total(.deep), rem: total(.rem),
            sleeping: main.sleeping.map { Stretch(start: ms($0.lowerBound), end: ms($0.upperBound)) },
            zone: main.zone)
    }

    private static func union(_ ranges: [Range<Date>]) -> [Range<Date>] {
        var all: [Range<Date>] = []
        for range in ranges.sorted(by: { $0.lowerBound < $1.lowerBound }) {
            if let last = all.last, range.lowerBound <= last.upperBound {
                all[all.count - 1] = last.lowerBound..<max(last.upperBound, range.upperBound)
            } else {
                all.append(range)
            }
        }
        return all
    }

    // MARK: Numbers

    static func ms(_ date: Date) -> Double { (date.timeIntervalSince1970 * 1000).rounded() }

    /// Rounded, so the same samples in another order give the same number.
    private static func round(_ value: Double, _ parts: Double = 100) -> Double { (value * parts).rounded() / parts }

    /// Half of the values are below it and half above.
    static func middle(_ values: [Double]) -> Double? {
        guard !values.isEmpty else { return nil }
        let sorted = values.sorted()
        return (sorted[(sorted.count - 1) / 2] + sorted[sorted.count / 2]) / 2
    }

    private static func average(_ values: [Double], _ parts: Double = 100) -> Double? {
        values.isEmpty ? nil : round(values.reduce(0, +) / Double(values.count), parts)
    }
}
