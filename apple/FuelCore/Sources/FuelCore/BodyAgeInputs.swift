import Foundation

/// What goes into body age, from the records of `BodyStore`, mTOR's own log and body fat. A day without a reading has
/// nil and is in no mean, never a zero.
extension BodyAge {
    /// One day. Easy, hard and lift are minutes of that day.
    struct Day: Equatable, Sendable {
        var k: String
        var sleep, onTime, steps, easy, hard, lift, resting, lean: Double?
        /// The watch's own VO2 max and heart rate variability. The age counts neither: its VO2 max is his level.
        var vo2max, hrv: Double?
    }

    /// The days in a window that have an input's reading.
    static func count(_ days: [Day], _ input: Input) -> Int {
        let reading: KeyPath<Day, Double?>? = switch input {
        case .sleep: \.sleep
        case .onTime: \.onTime
        case .steps: \.steps
        case .easy: \.easy
        case .hard: \.hard
        case .lift: \.lift
        case .resting: \.resting
        case .lean: \.lean
        case .vo2max: nil
        }
        return reading.map { path in days.count { $0[keyPath: path] != nil } } ?? 0
    }

    /// The means over a window, for the inputs that have enough days in it. VO2 max is his level and is not here.
    static func means(_ days: [Day], _ settings: Settings) -> [Input: Double] {
        var means: [Input: Double] = [:]
        func add(_ input: Input, _ reading: KeyPath<Day, Double?>, least: Int? = nil, times: Double = 1) {
            let values = days.compactMap { $0[keyPath: reading] }
            if values.count >= least ?? settings.leastDays { means[input] = BodyScores.mean(values).map { $0 * times } }
        }
        add(.sleep, \.sleep)
        add(.onTime, \.onTime)
        add(.steps, \.steps)
        // A week is seven mean days.
        add(.easy, \.easy, times: 7)
        add(.hard, \.hard, times: 7)
        add(.lift, \.lift, times: 7)
        add(.resting, \.resting)
        add(.lean, \.lean, least: 1)
        return means
    }

    /// The first day the records are needed from for a body age on `sunday`: before the 6 months, the nights that the
    /// first resting heart rate is from.
    static func first(for sunday: Date, _ settings: Settings, _ calendar: Calendar) -> Date {
        let nights = max(settings.zones.restingDays, settings.watch.onTimeNights)
        return calendar.startOfDay(for: BodyDays.add(1 - settings.halfYearDays - nights, to: sunday, calendar))
    }

    /// The days from `first(for:)` through `sunday`. Of a Sunday that was not over at `until`, when Health was last read,
    /// only the night counts: its steps and training would be those of a part of a day. `records` should go back to
    /// `BodyScores.first(for:)` of the first day, as for a Load: lifting and the top heart rate are those of the Load, by
    /// `age` in place of the typed one.
    static func days(
        _ records: [BodyDays.Day], _ log: TrainingLog, lean: [String: Double], through sunday: Date, until: Date,
        age: Double?, settings all: ScoreSettings, calendar: Calendar
    ) -> [Day] {
        let settings = all.age
        var log = log
        log.age = age ?? log.age
        let last = calendar.startOfDay(for: sunday)
        let unfinished = until < BodyDays.add(1, to: last, calendar) ? HealthDays.key(last, calendar) : nil
        let (rows, minutes) = BodyScores.counted(
            records, log, from: first(for: sunday, settings, calendar), through: last, settings: all, calendar: calendar)
        let known = Dictionary(records.map { ($0.k, $0) }) { first, _ in first }
        let hearts = Hearts(records, calendar)
        /// Hours from midnight of the wake day, by the clock where he slept.
        let nights = rows.map { row -> (asleep: Double, wake: Double)? in
            guard let night = known[row.k]?.night, night.asleep >= settings.watch.nightLeastHours * 3600,
                let day = HealthDays.start(of: row.k, calendar: calendar)
            else { return nil }
            func hours(_ ms: Double) -> Double { BodyScores.clock(ms, of: night, day, calendar) / 60 }
            return (hours(BodyScores.fellAsleep(night)), hours(night.wake))
        }
        return rows.indices.map { i in
            let row = rows[i]
            var day = Day(k: row.k, lean: lean[row.k])
            guard let record = known[row.k] else { return day }
            (day.vo2max, day.hrv) = (record.vo2max, record.hrv)
            if nights[i] != nil, let night = record.night {
                day.sleep = night.asleep / 3600 + settings.watch.sleepAddsHours
                day.resting = hearts.mean(from: BodyScores.fellAsleep(night), to: night.wake)
                    .map { $0 + settings.watch.restingAddsBeats }
                day.onTime = onTime(i, nights, settings.watch)
            }
            // Apple gives a resting heart rate on each day the watch was worn. On another day nobody knows what he did.
            guard record.resting != nil, row.k != unfinished else { return day }
            if let steps = record.steps, steps > settings.watch.stepsLeast { day.steps = steps }
            let lowest = rows[max(0, i - settings.zones.restingDays + 1)...i]
                .compactMap { $0.restingDaily == true ? nil : $0.resting }
            let range = minutes.ranges[row.k]
            let resting = lowest.count >= settings.zones.restingLeastNights ? BodyScores.mean(lowest) : range?.resting
            (day.easy, day.hard, day.lift) = trained(
                row, minutes, hearts, resting: resting, top: range?.top, settings.zones)
            return day
        }
    }

    /// 0 to 100: how alike the night was to each of the nights before it, as Whoop's Sleep Consistency compares them.
    private static func onTime(
        _ i: Int, _ nights: [(asleep: Double, wake: Double)?], _ settings: Settings.Watch
    ) -> Double? {
        guard let night = nights[i] else { return nil }
        let apart = nights[max(0, i - settings.onTimeNights)..<i].compactMap { $0 }.map { before in
            let both = max(0, min(night.wake, before.wake) - max(night.asleep, before.asleep))
            return night.wake - night.asleep + before.wake - before.asleep - 2 * both
        }
        guard apart.count >= settings.onTimeLeastNights, let mean = BodyScores.mean(apart) else { return nil }
        return min(max(settings.onTimeStart - settings.onTimePerHour * mean, 0), 100)
    }

    /// The day's minutes of easy and hard cardio and of lifting. By the minute, so two records of one workout, such as
    /// mTOR's and the watch's, count once. Lifting has its cardio minutes too, as at Whoop.
    private static func trained(
        _ row: BodyScores.Row, _ found: BodyScores.Minutes, _ hearts: Hearts, resting: Double?, top: Double?,
        _ settings: Settings.Zones
    ) -> (easy: Double, hard: Double, lift: Double) {
        var (zones, lift): ([Int: Double], Set<Int>) = ([:], [])
        func cardio(_ minutes: [Int]) {
            guard let resting, let top, top > resting else { return }
            for (minute, bpm) in hearts.during(minutes, settings) { zones[minute] = (bpm - resting) / (top - resting) }
        }
        for workout in row.workouts {
            guard let start = workout.start, let end = workout.end else { continue }
            var own = BodyScores.minutes(from: start, to: end).map { $0 }
            if BodyScores.isLifting(workout.name, workout.fuel) {
                // Without the long wait before a set ticked late, and none of a record never ended.
                let record = BodyScores.Lift(start: start, end: end, fuel: workout.fuel == true)
                own = (found.trusted[record] ?? []).sorted()
                lift.formUnion(own)
            } else if (settings.leastMinutes...settings.mostMinutes).contains(own.count) {
                let counts = settings.liftNames.contains(workout.name)
                    || workout.kind.map(settings.liftKinds.contains) == true
                if counts { lift.formUnion(own) }
            } else {
                continue
            }
            cardio(own)
        }
        // A session of mTOR's log that is not in the list, as another app's record of part of it stands for it.
        let unlisted = found.stoodFor[row.k] ?? []
        lift.formUnion(unlisted)
        cardio(unlisted.sorted())
        let hard = zones.values.count { $0 >= settings.hardFrom }
        let easy = zones.values.count { $0 >= settings.easyFrom } - hard
        return (Double(easy), Double(hard), Double(lift.count))
    }

    /// The heart rate of each minute since 1970 that has one, oldest first.
    private struct Hearts {
        private var at: [Int] = []
        private var bpm: [Double] = []

        init(_ records: [BodyDays.Day], _ calendar: Calendar) {
            for record in records {
                guard let heart = record.heart,
                    let start = record.start
                        ?? HealthDays.start(of: record.k, calendar: calendar).map({ $0.timeIntervalSince1970 * 1000 })
                else { continue }
                let midnight = BodyScores.minute(start)
                for (minute, value) in zip(heart.minute, heart.bpm) where midnight + minute > at.last ?? .min {
                    at.append(midnight + minute)
                    bpm.append(value)
                }
            }
        }

        /// The place of the first reading at this minute or later.
        private func from(_ minute: Int) -> Int {
            var (low, high) = (0, at.count)
            while low < high {
                let middle = (low + high) / 2
                if at[middle] < minute { low = middle + 1 } else { high = middle }
            }
            return low
        }

        func mean(from start: Double, to end: Double) -> Double? {
            BodyScores.mean(Array(bpm[from(BodyScores.minute(start))..<from(BodyScores.minute(end))]))
        }

        /// A heart rate for each of a workout's minutes, straight from one reading to the next. None with too few.
        func during(_ minutes: [Int], _ settings: Settings.Zones) -> [(Int, Double)] {
            guard let first = minutes.first, let last = minutes.last else { return [] }
            let range = from(first - settings.reachMinutes)..<from(last + settings.reachMinutes + 1)
            guard range.count >= settings.leastReadings else { return [] }
            return minutes.map { minute in
                let next = min(from(minute), range.upperBound)
                if next >= range.upperBound { return (minute, bpm[range.upperBound - 1]) }
                if next <= range.lowerBound || at[next] == minute { return (minute, bpm[max(next, range.lowerBound)]) }
                let part = Double(minute - at[next - 1]) / Double(at[next] - at[next - 1])
                return (minute, bpm[next - 1] + (bpm[next] - bpm[next - 1]) * part)
            }
        }
    }
}
