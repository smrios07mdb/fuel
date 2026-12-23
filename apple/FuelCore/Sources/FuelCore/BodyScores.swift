import Foundation

/// Sleep, Ready and Load for each day, from the records of `BodyStore` and the sets logged in mTOR.
/// The rules are in `docs/body.md`, the numbers in `scores.json`. The shapes of the Ready and Load curves follow
/// Pulsr (github.com/0xCodez/pulsr, MIT, copyright 2026 Pulsr contributors); none of its code is here.
public enum BodyScores {
    public struct Workout: Codable, Equatable, Sendable {
        public var name: String
        public var load: Double
        /// Hard sets logged in mTOR that count in it.
        public var sets: Int?
        /// The effort score its Load came from. Nil when it came from heart rate.
        public var effort: Double?
        /// When it began and ended. Nil for sets with no workout in Health.
        public var start, end: Double?
        /// True when it is one of mTOR's own.
        public var fuel: Bool?
    }

    /// One day. Nil is not known, never zero. Sleep and Ready are whole percents, Load has one decimal, times are
    /// milliseconds since 1970 and lengths seconds.
    public struct Row: Codable, Equatable, Sendable {
        public var k: String
        public var sleep, ready, load: Double?
        /// True when the night is there, and too few nights before it to judge it by: "Learning your usual".
        public var learning: Bool?
        /// The word of the Ready band, and the Load to aim for.
        public var band: String?
        public var loadFrom, loadTo: Double?
        public var asleep, needed, inBed, bed, wake: Double?
        /// 0 to 100.
        public var onTime: Double?
        public var hrv, resting, breathing, wrist: Double?
        public var workouts: [Workout] = []
        /// What each reading added to Ready or took from it, in points, against a night where it was usual.
        public var points: [String: Double]?

        init(k: String) { self.k = k }
    }

    /// The means of the 30 days before a day.
    public struct Usual: Codable, Equatable, Sendable {
        public var sleep, ready, load, asleep, hrv, resting, breathing, wrist: Double?
    }

    /// What Settings, Apple Health shows. The page reads these exact field names. Newest day first.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var days: [Row] = []
        public var usual: Usual?

        public static let failed = Reply(ok: false)
    }

    /// The last `count` days from the files in `folder`, the one `fuel.json` is in.
    public static func reply(folder: URL, count: Int = 30, now: Date = .now, calendar: Calendar) throws -> Reply {
        let today = calendar.startOfDay(for: now)
        let settings = try ScoreSettings.bundled()
        // One window more, so the first day shown and the usual under the table both have their days before.
        let all = try rows(
            folder: folder, from: BodyDays.add(-max(count - 1, settings.usual.days), to: today, calendar),
            through: today, settings: settings, calendar: calendar)
        return Reply(ok: true, days: all.suffix(count).reversed(), usual: usual(before: all.count - 1, in: all, settings))
    }

    /// A row for every day from one to another, both included, from the files in `folder`.
    public static func rows(
        folder: URL, from: Date, through: Date, settings: ScoreSettings, calendar: Calendar
    ) throws -> [Row] {
        let start = first(for: from, settings, calendar)
        let days = try BodyStore(folder: folder).days(
            from: HealthDays.key(start, calendar), through: HealthDays.key(through, calendar))
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return rows(days, log, from: from, through: through, settings: settings, calendar: calendar)
    }

    /// `days` should go back to `first(for:)`: earlier days are what the first ones are judged by.
    public static func rows(
        _ days: [BodyDays.Day], _ log: TrainingLog, from: Date, through: Date, settings: ScoreSettings,
        calendar: Calendar
    ) -> [Row] {
        var dates: [Date] = []
        var date = calendar.startOfDay(for: first(for: from, settings, calendar))
        while date <= through {
            dates.append(date)
            date = calendar.startOfDay(for: BodyDays.add(1, to: date, calendar))
        }
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = dates.map { day in
            let k = HealthDays.key(day, calendar)
            return known[k] ?? BodyDays.Day(k: k)
        }
        var rows = records.map { Row(k: $0.k) }
        for (i, day) in records.enumerated() {
            (rows[i].hrv, rows[i].resting) = (day.hrv, day.resting)
            (rows[i].breathing, rows[i].wrist) = (day.breathing, day.wrist)
        }
        addLoad(to: &rows, records, dates, log, settings)
        for i in rows.indices {
            guard let night = records[i].night else { continue }
            addSleep(to: &rows, i, night, records, dates, settings, calendar)
            addReady(to: &rows, i, settings.ready, settings.usual)
        }
        return Array(rows.suffix(dates.count { $0 >= calendar.startOfDay(for: from) }))
    }

    /// Ready looks at a month of Sleep, Sleep at the Load of the day before, and that Load at a month of its own.
    /// The month before that gives the oldest of them their resting and top heart rate.
    static func first(for day: Date, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        BodyDays.add(-(3 * settings.usual.days + 1), to: day, calendar)
    }

    static func usual(before i: Int, in rows: [Row], _ settings: ScoreSettings) -> Usual {
        let past = rows[max(0, i - settings.usual.days)..<i]
        func mean(_ reading: (Row) -> Double?, _ parts: Double) -> Double? {
            BodyScores.mean(past.compactMap(reading)).map { ($0 * parts).rounded() / parts }
        }
        return Usual(
            sleep: mean(\.sleep, 1), ready: mean(\.ready, 1), load: mean(\.load, 10), asleep: mean(\.asleep, 1),
            hrv: mean(\.hrv, 10), resting: mean(\.resting, 10), breathing: mean(\.breathing, 10),
            wrist: mean(\.wrist, 100))
    }

    // MARK: Sleep

    private static func addSleep(
        to rows: inout [Row], _ i: Int, _ night: BodyDays.Night, _ records: [BodyDays.Day], _ dates: [Date],
        _ all: ScoreSettings, _ calendar: Calendar
    ) {
        let settings = all.sleep

        let needed = needed(night: i, rows, records, all).seconds
        func clock(_ ms: Double, _ day: Date) -> Double { BodyScores.clock(ms, day, calendar) }
        let past = (max(0, i - all.usual.days)..<i).compactMap { j in records[j].night.map { ($0, dates[j]) } }
            .suffix(settings.onTimeNights)
        var onTime: Double?
        if past.count >= settings.onTimeLeastNights, let bed = mean(past.map { clock($0.0.bed, $0.1) }),
            let wake = mean(past.map { clock($0.0.wake, $0.1) })
        {
            func near(_ minutes: Double) -> Double { max(0, 1 - abs(minutes) / (settings.onTimeZeroAtHoursOff * 60)) }
            onTime = (near(clock(night.bed, dates[i]) - bed) + near(clock(night.wake, dates[i]) - wake)) / 2
        }

        let score = weighted([
            (min(1, night.asleep / needed), settings.hoursAsleepWeight),
            (onTime, settings.onTimeWeight),
            (night.inBed > 0 ? min(1, night.asleep / night.inBed) : nil, settings.timeInBedWeight),
        ])
        rows[i].sleep = score.map { ($0.value * 100).rounded() }
        (rows[i].asleep, rows[i].inBed, rows[i].needed) = (night.asleep, night.inBed, needed.rounded())
        (rows[i].bed, rows[i].wake) = (night.bed, night.wake)
        rows[i].onTime = onTime.map { ($0 * 100).rounded() }
    }

    /// The sleep needed in the night that ends on day `i`, and how much of it the Load of the day before asks for,
    /// both in seconds. `i` may be the day after the last one: that is tonight.
    static func needed(
        night i: Int, _ rows: [Row], _ records: [BodyDays.Day], _ all: ScoreSettings
    ) -> (seconds: Double, fromLoad: Double) {
        let settings = all.sleep
        var forLoad = 0.0
        if i > 0, let load = rows[i - 1].load {
            let before = rows[max(0, i - 1 - all.usual.days)..<(i - 1)].compactMap(\.load)
            if before.count >= all.usual.leastNights, let usual = mean(before) {
                forLoad = max(0, load - usual) * settings.extraHoursPerLoadPointAboveUsual
            }
        }
        // Short of the plain hours needed. Measured against the raised ones, one short night would feed on itself.
        var short = 0.0
        for past in records[max(0, i - settings.shortfallNights)..<i] {
            guard let asleep = past.night?.asleep else { continue }
            short += max(0, settings.hoursNeeded - asleep / 3600) * settings.shortfallShare
        }
        let extra = min(forLoad + short, settings.mostExtraHours)
        return ((settings.hoursNeeded + extra) * 3600, (extra - min(short, settings.mostExtraHours)) * 3600)
    }

    /// Minutes from midnight of the wake day by the clock on the wall. A bed time before midnight is below zero.
    static func clock(_ ms: Double, _ day: Date, _ calendar: Calendar) -> Double {
        let date = Date(timeIntervalSince1970: ms / 1000)
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        let days = calendar.dateComponents([.day], from: day, to: calendar.startOfDay(for: date)).day ?? 0
        return Double(days * 1440 + (parts.hour ?? 0) * 60 + (parts.minute ?? 0))
    }

    // MARK: Ready

    /// How many spreads each reading is on the good side of usual, weighted into one number, then put on 0 to 100 by
    /// an S curve: a usual night lands near 59, and the ends are hard to reach.
    private static func addReady(
        to rows: inout [Row], _ i: Int, _ settings: ScoreSettings.Ready, _ usual: ScoreSettings.Usual
    ) {
        let past = rows[max(0, i - usual.days)..<i]
        var waiting = 0.0
        func usually(_ reading: KeyPath<Row, Double?>) -> (mean: Double, spread: Double)? {
            let values = past.compactMap { $0[keyPath: reading] }
            guard values.count >= max(2, usual.leastNights), let mean = mean(values) else { return nil }
            let squares = values.reduce(0) { $0 + ($1 - mean) * ($1 - mean) }
            return (mean, (squares / Double(values.count - 1)).squareRoot())
        }
        /// Above zero is above usual.
        func spreads(_ reading: KeyPath<Row, Double?>, _ part: KeyPath<ScoreSettings.Parts, Double>) -> Double? {
            guard let value = rows[i][keyPath: reading] else { return nil }
            guard let usual = usually(reading) else {
                waiting += settings.weights[keyPath: part]
                return nil
            }
            let away = (value - usual.mean) / max(usual.spread, settings.leastSpread[keyPath: part])
            return min(max(away, -settings.mostSpreadsFromUsual), settings.mostSpreadsFromUsual)
        }
        let parts: [(value: Double?, weight: Double)] = [
            (spreads(\.hrv, \.hrv), settings.weights.hrv),
            (spreads(\.resting, \.resting).map { -$0 }, settings.weights.resting),
            (spreads(\.sleep, \.sleep), settings.weights.sleep),
            (spreads(\.breathing, \.breathing).map { -abs($0) }, settings.weights.breathing),
        ]
        guard let score = weighted(parts), score.known >= settings.leastWeightKnown else {
            let known = parts.reduce(0) { $0 + ($1.value == nil ? 0 : $1.weight) }
            if known + waiting >= settings.leastWeightKnown { rows[i].learning = true }
            return
        }
        func curve(_ value: Double) -> Double {
            100 / (1 + exp(-(settings.curveSteepness * value + settings.curveStart)))
        }
        var ready = curve(score.value)
        // Each reading gets its share of the way from a usual night to this one, so the shares add up to it.
        let usualNight = curve(0)
        let perSpread =
            abs(score.value) > 1e-9
            ? (ready - usualNight) / score.value : settings.curveSteepness * usualNight * (1 - usualNight / 100)
        var points: [String: Double] = [:]
        for (name, part) in zip(["hrv", "resting", "sleep", "breathing"], parts) {
            if let value = part.value { points[name] = perSpread * value * part.weight / score.known }
        }
        if let wrist = rows[i].wrist, let usual = usually(\.wrist) {
            let past = max(0, abs(wrist - usual.mean) - settings.wristFreeDegrees)
            let taken = min(past * settings.wristPointsPerDegree, settings.wristMostPoints)
            ready -= taken
            points["wrist"] = -taken
        }
        rows[i].points = points
        ready = max(0, ready).rounded()
        rows[i].ready = ready
        if let band = settings.bands.first(where: { ready >= Double($0.from) }) {
            (rows[i].band, rows[i].loadFrom, rows[i].loadTo) = (band.word, band.loadFrom, band.loadTo)
        }
    }

    // MARK: Load

    /// Points for a minute at this part of the way from resting to top heart rate: Banister's training impulse.
    static func points(_ fraction: Double, _ settings: ScoreSettings.Load) -> Double {
        fraction * settings.minuteScale * exp(settings.minuteGrowth * fraction)
    }

    /// Points on 0 to 10. Each further point closes the same share of what is left to 10, so it is harder to earn,
    /// 10 is never passed, and small amounts still add up nearly one for one.
    static func squeeze(_ points: Double, _ settings: ScoreSettings.Load) -> Double {
        (100 * (1 - exp(-points / settings.pointsFor63Percent))).rounded() / 10
    }

    /// Everything is kept as points for a minute since 1970, so two records of one workout count its minutes once.
    private static func addLoad(
        to rows: inout [Row], _ records: [BodyDays.Day], _ dates: [Date], _ log: TrainingLog, _ all: ScoreSettings
    ) {
        let settings = all.load
        func minute(_ ms: Double) -> Int { Int((ms / 60_000).rounded(.down)) }
        func minutes(_ workout: BodyDays.Workout) -> Range<Int> {
            let start = minute(workout.start)
            return start..<max(start, Int((workout.end / 60_000).rounded()))
        }

        var beaten: [Int: Double] = [:]
        let byAge = settings.topHeartAtBirth - settings.topHeartDropPerYear * (log.age ?? settings.ageIfNotSet)
        let highest = records.map { $0.heart?.bpm.max() }
        for (i, day) in records.enumerated() {
            guard let heart = day.heart else { continue }
            let window = max(0, i - all.usual.days)
            let resting =
                day.resting ?? mean(records[window..<i].compactMap(\.resting)) ?? settings.restingIfUnknown
            let top = highest[window...i].compactMap(\.self).reduce(byAge, max)
            guard top > resting else { continue }
            let midnight = minute(dates[i].timeIntervalSince1970 * 1000)
            func add(_ at: Int, _ bpm: Double) {
                let fraction = min(1, (bpm - resting) / (top - resting))
                if fraction >= settings.leastFraction { beaten[midnight + at] = points(fraction, settings) }
            }
            let beats = Array(zip(heart.minute, heart.bpm))
            for (n, (at, bpm)) in beats.enumerated() {
                add(at, bpm)
                // Outside a workout the watch looks every few minutes. A short gap runs straight from one to the next.
                guard n + 1 < beats.count else { continue }
                let (next, nextBpm) = beats[n + 1]
                guard next - at > 1, next - at <= settings.longestGapMinutes else { continue }
                for between in (at + 1)..<next {
                    add(between, bpm + (nextBpm - bpm) * Double(between - at) / Double(next - at))
                }
            }
        }

        // An effort score takes the place of heart rate for its minutes. Sergio's own wins over Apple's estimate.
        var (rated, estimated): ([Int: Double], [Int: Double]) = ([:], [:])
        for workout in records.flatMap(\.workouts) {
            guard let effort = workout.effort else { continue }
            let part = (min(max(effort, 1), 10) - 1) / 9
            let each = points(
                settings.effortLowFraction + part * (settings.effortHighFraction - settings.effortLowFraction), settings)
            for at in minutes(workout) {
                if workout.estimated == true {
                    estimated[at] = max(estimated[at] ?? 0, each)
                } else {
                    rated[at] = max(rated[at] ?? 0, each)
                }
            }
        }
        let worked = beaten.merging(estimated) { $1 }.merging(rated) { $1 }

        let logged = Dictionary(grouping: log.sets, by: \.day)
        for (i, day) in records.enumerated() {
            let sets = logged[day.k] ?? []
            var counts = [Int](repeating: 0, count: day.workouts.count)
            var alone = 0
            for set in sets {
                if let n = workout(of: set, in: day.workouts) { counts[n] += 1 } else { alone += 1 }
            }
            rows[i].workouts = day.workouts.enumerated().map { n, workout in
                let sum = minutes(workout).reduce(0) { $0 + (worked[$1] ?? 0) }
                return Workout(
                    name: workout.name, load: squeeze(sum + Double(counts[n]) * settings.pointsPerHardSet, settings),
                    sets: counts[n] > 0 ? counts[n] : nil, effort: workout.effort, start: workout.start,
                    end: workout.end, fuel: workout.fuel)
            }
            if alone > 0 {
                rows[i].workouts.append(
                    Workout(
                        name: "Sets in mTOR", load: squeeze(Double(alone) * settings.pointsPerHardSet, settings),
                        sets: alone, fuel: true))
            }
            let from = minute(dates[i].timeIntervalSince1970 * 1000)
            let to = i + 1 < dates.count ? minute(dates[i + 1].timeIntervalSince1970 * 1000) : from + 1500
            // Nothing measured and nothing logged is a day that is not known, not a day of rest.
            guard day.heart != nil || !sets.isEmpty || day.workouts.contains(where: { $0.effort != nil }) else {
                continue
            }
            let sum = (from..<to).reduce(0) { $0 + (worked[$1] ?? 0) }
            rows[i].load = squeeze(sum + Double(sets.count) * settings.pointsPerHardSet, settings)
        }
    }

    /// The workout a set was done in: one under way when it was ticked, mTOR's own first. A set with no such workout
    /// goes to the day's mTOR workout, then to its strength training. Nil when the day has neither.
    private static func workout(of set: TrainingLog.HardSet, in workouts: [BodyDays.Workout]) -> Int? {
        let order = workouts.indices.sorted { a, b in
            let (x, y) = (workouts[a].fuel == true ? 0 : 1, workouts[b].fuel == true ? 0 : 1)
            return (x, a) < (y, b)
        }
        if let at = set.at, let n = order.first(where: { workouts[$0].start <= at && at <= workouts[$0].end }) {
            return n
        }
        return order.first { workouts[$0].fuel == true }
            ?? order.first { workouts[$0].name.localizedCaseInsensitiveContains("strength") }
    }

    // MARK: Numbers

    static func mean(_ values: [Double]) -> Double? {
        values.isEmpty ? nil : values.reduce(0, +) / Double(values.count)
    }

    /// The mean of what is known, and how much of the weight that is. A missing part leaves its weight to the others.
    private static func weighted(_ parts: [(value: Double?, weight: Double)]) -> (value: Double, known: Double)? {
        let known = parts.compactMap { part in part.value.map { ($0, part.weight) } }
        let weight = known.reduce(0) { $0 + $1.1 }
        guard weight > 0 else { return nil }
        return (known.reduce(0) { $0 + $1.0 * $1.1 } / weight, weight)
    }
}
