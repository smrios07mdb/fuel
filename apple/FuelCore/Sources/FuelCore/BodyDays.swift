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

        public init(start: Date, end: Date, stage: Stage, source: String) {
            (self.start, self.end, self.stage, self.source) = (start, end, stage, source)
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

        public init(
            start: Date, end: Date, name: String, source: String, rated: Double? = nil, estimated: Double? = nil
        ) {
            (self.start, self.end, self.name, self.source) = (start, end, name, source)
            (self.rated, self.estimated) = (rated, estimated)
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
        /// The start of each day `moves` could not be read for. No steps there does not mean he was still.
        public var movesMissed: Set<Date> = []
        /// The active part of `energy`.
        public var active: [Date: Double] = [:]
        public var workouts: [Trained] = []

        public init() {}
    }

    /// Active and resting energy by the hour, added up. `missed` holds the start of each day that either of the two
    /// could not be read for. Such a day gets none: the other one alone would pass for its whole burn.
    public static func energy(
        _ totals: [(start: Date, value: Double)], missed: Set<Date>, calendar: Calendar
    ) -> [Date: Double] {
        let whole = totals.filter { !missed.contains(calendar.startOfDay(for: $0.start)) }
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
    }

    public struct Stretch: Codable, Equatable, Sendable {
        public var start, end: Double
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
    /// `fuel` when mTOR wrote the workout. Both are left out otherwise.
    public struct Workout: Codable, Equatable, Sendable {
        public var start, end: Double
        public var name: String
        public var effort: Double?
        public var estimated: Bool?
        public var fuel: Bool?
    }

    public struct Day: Codable, Equatable, Sendable {
        public var k: String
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

        init(k: String) { self.k = k }
    }

    /// The days from `days.lowerBound` up to `days.upperBound`, both the start of a day. A day with nothing is left out.
    /// The sleep readings must cover `nights(for:)`, or a night at either end is cut short.
    public static func days(_ read: Readings, in range: Range<Date>, calendar: Calendar) -> [Day] {
        var days: [String: Day] = [:]
        func put(_ date: Date, _ set: (inout Day) -> Void) {
            guard range.contains(date) else { return }
            let k = HealthDays.key(date, calendar)
            set(&days[k, default: Day(k: k)])
        }

        let blocks = blocks(read.sleep)
        for nap in blocks where isNap(nap, calendar) {
            put(nap.wake) {
                $0.naps.append(Nap(start: ms(nap.asleepAt), end: ms(nap.wake), asleep: nap.asleep.rounded()))
            }
        }
        for (_, parts) in nights(blocks.filter { !isNap($0, calendar) }, calendar) {
            put(parts[0].wake) {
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
            .filter { !read.movesMissed.contains(calendar.startOfDay(for: $0.at)) }
            .sorted { ($0.at, $0.ms) < ($1.at, $1.ms) }
        for (day, samples) in Dictionary(grouping: awake, by: { calendar.startOfDay(for: $0.at) }) {
            put(day) {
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
            put(sample.start) { $0.resting = round(sample.value) }
        }
        for sample in read.vo2max.sorted(by: { ($0.end, $0.start) < ($1.end, $1.start) })
        where HealthDays.isApple(sample.source) {
            put(sample.start) { $0.vo2max = round(sample.value) }
        }
        /// Each day's total and its 24 hours.
        func byDay(_ totals: [Date: Double]) -> [Date: (total: Double, hours: [Double])] {
            Dictionary(grouping: totals, by: { calendar.startOfDay(for: $0.key) }).mapValues { parts in
                var hours = [Double](repeating: 0, count: 24)
                for part in parts { hours[calendar.component(.hour, from: part.key)] += part.value }
                return (parts.reduce(0) { $0 + $1.value }.rounded(), hours.map { $0.rounded() })
            }
        }
        for (day, steps) in byDay(read.steps) { put(day) { ($0.steps, $0.stepsByHour) = steps } }
        for (day, active) in byDay(read.active) { put(day) { ($0.active, $0.activeByHour) = active } }
        for (day, burn) in byDay(read.energy) { put(day) { ($0.burn, $0.burnByHour) = burn } }

        for (day, beats) in Dictionary(grouping: read.heart, by: { calendar.startOfDay(for: $0.at) }) {
            let minutes = Dictionary(grouping: beats) { Int($0.at.timeIntervalSince(day) / 60) }
            let sorted = minutes.sorted { $0.key < $1.key }
            put(day) {
                $0.heart = Heart(minute: sorted.map(\.key), bpm: sorted.map { average($0.value.map(\.bpm), 10) ?? 0 })
            }
        }

        for workout in read.workouts.sorted(by: { ($0.start, $0.end) < ($1.start, $1.end) }) {
            put(workout.start) {
                $0.workouts.append(
                    Workout(
                        start: ms(workout.start), end: ms(workout.end), name: workout.name,
                        effort: workout.rated ?? workout.estimated,
                        estimated: workout.rated == nil && workout.estimated != nil ? true : nil,
                        fuel: HealthDays.isFuel(workout.source) ? true : nil))
            }
        }
        return days.values.sorted { $0.k < $1.k }
    }

    /// What sleep to read for these days: a night starts the day before, and one that ends the day after is not theirs.
    public static func nights(for days: Range<Date>, calendar: Calendar) -> Range<Date> {
        add(-1, to: days.lowerBound, calendar)..<add(1, to: days.upperBound, calendar)
    }

    static func add(_ days: Int, to date: Date, _ calendar: Calendar) -> Date {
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
        var asleepAt: Date { sleeping[0].lowerBound }
        var wake: Date { sleeping[sleeping.count - 1].upperBound }
        var isStaged: Bool { [Stage.core, .deep, .rem].contains { seconds[$0] != nil } }
    }

    /// iPhone, watch and sleep apps can all record the same night. One of them counts for each block: one with
    /// stages before one without, then Apple's own, then the longest sleep. So no minute counts twice.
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
        return groups.compactMap { group in
            Dictionary(grouping: group, by: \.source).compactMap { source, samples in
                block(samples).map { (source, $0) }
            }.max { a, b in
                func rank(_ one: (String, Block)) -> (Int, Int, Double, String) {
                    (one.1.isStaged ? 1 : 0, HealthDays.isApple(one.0) ? 1 : 0, one.1.asleep, one.0)
                }
                return rank(a) < rank(b)
            }?.1
        }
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
            seconds: seconds, asleep: seconds.filter { $0.key != .awake }.values.reduce(0, +))
    }

    /// Under 2 hours of sleep, all of it between 9 in the morning and 10 at night.
    private static func isNap(_ block: Block, _ calendar: Calendar) -> Bool {
        guard block.asleep < 2 * 3600,
            let morning = calendar.date(bySettingHour: 9, minute: 0, second: 0, of: block.asleepAt),
            let evening = calendar.date(bySettingHour: 22, minute: 0, second: 0, of: block.asleepAt)
        else { return false }
        return block.asleepAt >= morning && block.wake <= evening
    }

    /// The blocks of each day's sleep, the longest night first. Blocks up to 3 hours apart are one broken night, and
    /// belong to the day of the last wake-up. A long sleep in the afternoon is no nap, so it adds to its day.
    private static func nights(_ blocks: [Block], _ calendar: Calendar) -> [String: [Block]] {
        var nights: [Block] = []
        for block in blocks {
            guard let last = nights.last, block.asleepAt.timeIntervalSince(last.wake) <= 3 * 3600 else {
                nights.append(block)
                continue
            }
            nights[nights.count - 1] = Block(
                start: last.start, sleeping: last.sleeping + block.sleeping, recorded: last.recorded + block.recorded,
                seconds: last.seconds.merging(block.seconds, uniquingKeysWith: +), asleep: last.asleep + block.asleep)
        }
        return Dictionary(grouping: nights) { HealthDays.key($0.wake, calendar) }
            .mapValues { $0.sorted { $0.asleep > $1.asleep } }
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
            sleeping: main.sleeping.map { Stretch(start: ms($0.lowerBound), end: ms($0.upperBound)) })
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

    private static func ms(_ date: Date) -> Double { (date.timeIntervalSince1970 * 1000).rounded() }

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
