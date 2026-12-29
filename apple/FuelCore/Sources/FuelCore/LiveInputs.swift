import Foundation

/// The new inputs of the live ATP (`docs/body.md`, "New inputs for the live number"): nearer to what Apple's Readiness looks
/// at, and still mTOR's own sums. The phone works out the sleep score and the training percent, and the watch uses them while
/// `inputs.new` in `scores.json` is true.
enum LiveInputs {
    // MARK: Sleep

    /// The separate sleep score of each day, 0 to 100 and whole. Nil with no night. `records` are days in a row, oldest first.
    /// A part that is not known leaves its points to the others.
    static func sleepScores(
        _ records: [BodyDays.Day], _ rules: ScoreSettings.Live.Inputs.Sleep, _ calendar: Calendar
    ) -> [Double?] {
        /// When he fell asleep, in minutes from midnight of the day he woke up on, by the clock where he slept.
        let bedtimes = records.map { day -> Double? in
            guard let night = day.night, let woke = HealthDays.start(of: day.k, calendar: calendar) else { return nil }
            return BodyScores.clock(night.sleeping?.first?.start ?? night.bed, of: night, woke, calendar)
        }
        return records.indices.map { i in
            guard let night = records[i].night else { return nil }
            let before = bedtimes[max(0, i - rules.bedtimeNights)..<i].compactMap { $0 }
            let usual = before.count >= rules.bedtimeLeastNights ? BodyScores.mean(before) : nil
            let late = bedtimes[i].flatMap { mine in usual.map { mine - $0 } }
            return sleepScore(asleep: night.asleep, late: late, awake: awake(night), rules)
        }
    }

    /// `asleep` and `awake` are seconds, `late` is minutes after the usual bedtime, below zero for before it.
    static func sleepScore(
        asleep: Double, late: Double?, awake: Double?, _ rules: ScoreSettings.Live.Inputs.Sleep
    ) -> Double {
        let short = max(rules.fullHours - asleep / 3600, 0)
        let duration = (off: rules.perHourShortSquared * short * short, of: rules.durationPoints)
        let bedtime = late.map { late in
            (
                off: late > 0
                    ? rules.perMinuteLate * max(late - rules.lateSpare, 0)
                    : rules.perRootEarly * max(-late - rules.earlySpare, 0).squareRoot(),
                of: rules.bedtimePoints
            )
        }
        let interruptions = awake.map {
            (off: rules.perMinuteAwake * max($0 / 60 - rules.awakeSpare, 0), of: rules.interruptionPoints)
        }
        let known = [duration, bedtime, interruptions].compactMap { $0 }
        // Each part is a whole number of points, as the screens show them.
        let points = known.reduce(0) { $0 + max($1.of - $1.off, 0).rounded() }
        return (points / known.reduce(0) { $0 + $1.of } * 100).rounded()
    }

    /// Seconds awake between falling asleep and the last waking. Nil when what recorded the night has no stages.
    private static func awake(_ night: BodyDays.Night) -> Double? {
        guard let recorded = night.awake else { return nil }
        guard let sleeping = night.sleeping, !sleeping.isEmpty else { return recorded }
        let gaps = zip(sleeping, sleeping.dropFirst()).reduce(0) { $0 + max($1.1.start - $1.0.end, 0) } / 1000
        // `recorded` also has the minutes in bed before the first sleep, and a gap can be time with no record at all.
        return min(gaps, recorded)
    }

    // MARK: Activity

    /// Effort times minutes a day over the last days, against his usual, in percent. `records` are days in a row and end
    /// with today, which is not in it. Nil with too few days of readings, or with no effort in any of them.
    /// As in Load, a minute with two records counts once, by his own score before Apple's estimate, and a strength workout
    /// that is too long was never ended and does not count.
    static func training(_ records: [BodyDays.Day], _ all: ScoreSettings) -> Double? {
        let rules = all.live.inputs.training
        let past = records.dropLast()
        guard past.dropLast(rules.usualDays - 1).contains(where: { $0 != BodyDays.Day(k: $0.k) }) else { return nil }
        /// The effort of each minute, and the day it is of.
        var (rated, estimated): ([Int: (effort: Double, day: Int)], [Int: (effort: Double, day: Int)]) = ([:], [:])
        for (n, day) in past.suffix(rules.usualDays).enumerated() {
            for workout in day.workouts {
                let minutes = BodyScores.minutes(from: workout.start, to: workout.end)
                guard let effort = workout.effort,
                    !(BodyScores.isLifting(workout) && minutes.count > all.load.longestSessionMinutes)
                else { continue }
                for at in minutes {
                    if workout.estimated == true {
                        if effort > estimated[at]?.effort ?? 0 { estimated[at] = (effort, n) }
                    } else if effort > rated[at]?.effort ?? 0 {
                        rated[at] = (effort, n)
                    }
                }
            }
        }
        var days = [Double](repeating: 0, count: rules.usualDays)
        for one in estimated.merging(rated, uniquingKeysWith: { $1 }).values { days[one.day] += one.effort }
        guard let usual = BodyScores.mean(days), usual > 0, let last = BodyScores.mean(days.suffix(rules.days)) else { return nil }
        return ((last - usual) / max(usual, rules.leastUsual) * 100).rounded()
    }

    /// The part of the days before today: training by its percent, and yesterday's active calories. Where one is not there
    /// the old one of the same kind counts, and with neither the other kind counts alone.
    static func recentActivity(_ usual: PackBody.Live, _ all: ScoreSettings.Live) -> Double? {
        let (rules, new) = (all.activity, all.inputs.training)
        func away(_ value: Double?, _ normal: Double?, _ least: Double) -> Double? {
            value.flatMap { value in normal.map { (value - $0) / max($0, least) } }
        }
        let training =
            usual.inputs?.training.map { side($0 / 100, spare: new.spare, full: new.full) }
            ?? away(usual.recentLoad, usual.load, rules.leastLoad)
            .map { side($0, spare: rules.recentSpare, full: rules.recentFull) }
        let active = away(usual.inputs?.active ?? usual.recentActive, usual.active, rules.leastActive)
            .map { side($0, spare: rules.recentSpare, full: rules.recentFull) }
        let known = [(training, rules.loadWeight), (active, rules.activeWeight)]
            .compactMap { part in part.0.map { ($0, part.1) } }
        let weight = known.reduce(0) { $0 + $1.1 }
        return weight > 0 ? -known.reduce(0) { $0 + $1.0 * $1.1 } / weight : nil
    }

    /// How much a share over or under usual counts, from -1 to 1. Up to `spare` it is steady, and from `full` it counts in full.
    static func side(_ away: Double, spare: Double, full: Double) -> Double {
        let counts = min(max(abs(away) - spare, 0) / (full - spare), 1)
        return away > 0 ? counts : -counts
    }

    // MARK: Vitals

    /// The worst when one is off, and otherwise the best.
    static func worstOrBest(_ numbers: [Double]) -> Double {
        let worst = numbers.min() ?? 0
        return worst < 0 ? worst : numbers.max() ?? 0
    }

    /// The night and the day are judged apart and added. A night with no reading off raises by a set least, which is then
    /// among the readings as `typical`.
    static func vitals(
        night: [String: Double], day: [String: Double], _ all: ScoreSettings.Live
    ) -> LiveReady.Part {
        var night = night
        if !night.isEmpty, worstOrBest(Array(night.values)) >= 0 { night["typical"] = all.inputs.vitals.typicalRaises }
        let number = worstOrBest(Array(night.values)) + worstOrBest(Array(day.values))
        return LiveReady.Part(night.merging(day) { first, _ in first }, all, number: number)
    }
}
