import Foundation

/// Sleep, Ready and Load for each day, from the records of `BodyStore` and the sets logged in mTOR.
/// The rules are in `docs/body.md`, the numbers in `scores.json`. The shape of the Ready curve follows
/// Pulsr (github.com/0xCodez/pulsr, MIT, copyright 2026 Pulsr contributors); none of its code is here.
public enum BodyScores {
    /// What the week view's titles, the face parts and the widgets call the second score, `ready` in the code and the
    /// data. The page has its own in `SCORE` in `page/data.js`, and `test/today.test.mjs` keeps the two the same.
    public static let name = "ATP"

    public struct Workout: Codable, Equatable, Sendable {
        public var name: String
        /// Nil when nothing says how hard or how long it was: sets with no workout around them, or a lift that was never
        /// ended.
        public var load: Double?
        /// Hard sets logged in mTOR that count in it.
        public var sets: Int?
        /// The effort score its Load came from. Nil when it came from heart rate, also if the workout has a score.
        public var effort: Double?
        /// When it began and ended. Nil for sets with no workout around them.
        public var start, end: Double?
        /// True when it is one of mTOR's own.
        public var fuel: Bool?
        /// True for another record of a workout that has its row in My day already (`BodyLoad.joined`).
        public var again: Bool?
        /// The time zone he was in when it began, for the page to write its times by. Only `BodyScreen` gives it.
        public var zone: String?
        /// Set when `name` says only "Workout" (`WorkoutKind`). It is said and drawn: nothing is worked out by it.
        public var kind: String?
    }

    /// One day. Nil is not known, never zero. Sleep and Ready are whole percents, Load has one decimal, times are
    /// milliseconds since 1970 and lengths seconds.
    public struct Row: Codable, Equatable, Sendable {
        public var k: String
        public var sleep, ready, load: Double?
        /// True when the night is there, and too few nights before it to judge it by: "Learning your usual".
        public var learning: Bool?
        /// While learning, how many nights before it there are.
        public var usualNights: Int?
        /// Why there is no Ready, when learning is not why.
        public var why: Why?
        /// The word of the Ready band, and the Load to aim for.
        public var band: String?
        public var loadFrom, loadTo: Double?
        public var asleep, needed, inBed, bed, wake: Double?
        /// What takes away from Sleep, 0 to 1: how far from his usual time he fell asleep, and how long he was awake.
        public var late, broken: Double?
        /// The time zone the night was slept in, to write `bed` and `wake` by. Nil when not known.
        public var zone: String?
        /// 0 to 100.
        public var onTime: Double?
        /// Heart rate variability (RMSSD, ms) is nil when the night has too few readings of it.
        public var hrv, resting, breathing, wrist, oxygen: Double?
        public var hrvReadings: Int?
        /// How many readings of heart rate variability there are since he woke. Nil with no heart rate that day either:
        /// then the watch was not worn, or nothing was read.
        public var hrvByDay: Int?
        /// True when there was no heart rate from sleep, so that `resting` is Apple's value for the day.
        public var restingDaily: Bool?
        /// Apple's value for the day, whatever `resting` is.
        public var restingOfDay: Double?
        public var workouts: [Workout] = []
        /// What each reading added to Ready or took from it, in points, against a night where it was usual.
        public var points: [String: Double]?
        /// The day's points of effort, without the quick start of `load`. The live ATP goes by these (`LiveReady`).
        public var effortPoints: Double?
        /// The usual each of them was set against, as Ready weighs it.
        public var usuals: [String: Double]?
        /// Which way heart rate variability has gone over the last week. Nil with too few nights to say.
        public var trend: Trend?
        /// Readings far above usual. They are not in Ready.
        public var warnings: [Warning]?

        package init(k: String) { self.k = k }
    }

    /// What every Load is added up from, by the minute since 1970. `BodyLoad` draws a day from it and `BodyWorkout` one
    /// workout.
    /// One record of lifting, by its times in milliseconds and whether it is mTOR's own.
    struct Lift: Hashable {
        var start, end: Double
        var fuel: Bool
    }

    struct Minutes {
        /// The points of each minute that earned any, from heart rate or an effort score.
        var worked: [Int: Double] = [:]
        /// The soft points of each minute that earned any, for the quick start of a day's Load. Lifting is not in them.
        var soft: [Int: Double] = [:]
        /// Each minute since 1970 that has a heart rate, short gaps joined: the rate, and its part of the way from
        /// resting to top.
        var beats: [Int: (bpm: Double, fraction: Double)] = [:]
        var lifting: Set<Int> = []
        /// The minutes of each lifting record whose length can be trusted. Empty for one never ended.
        var trusted: [Lift: Set<Int>] = [:]
        /// The minutes of the mTOR sessions that another app's record stands for in the list, by the day each began.
        var stoodFor: [String: Set<Int>] = [:]
        /// The resting and top heart rate each day was measured between, by its yyyy-MM-dd.
        var ranges: [String: (resting: Double, top: Double)] = [:]
        /// When each day began, by its yyyy-MM-dd, and when the last one ends.
        var starts: [String: Date] = [:]
        var end = Date.distantFuture
    }

    /// Why a day has no Ready.
    public enum Why: String, Codable, Equatable, Sendable {
        /// No night's sleep.
        case noSleep
        /// No night's sleep yet, on a day that began too recently for one (`nightAhead`).
        case nightAhead
        /// Sleep, and no reading of heart rate variability in it.
        case noHRV
        /// Some readings, and fewer than it takes.
        case fewHRV
    }

    public enum Trend: String, Codable, Equatable, Sendable { case up, level, down }

    /// A reading of the night that is far above usual. It names the reading and says nothing about why.
    public struct Warning: Codable, Equatable, Sendable {
        /// "wrist" or "breathing".
        public var id: String
        /// The night's value less the usual, degrees C or breaths a minute, to one decimal. Above zero: one at or below
        /// it is from a version that also warned of a reading far below usual, and is not shown.
        public var diff: Double

        public init(id: String, diff: Double) { (self.id, self.diff) = (id, diff) }

        /// The short words of the watch.
        public var short: String { "\(id == "wrist" ? "Wrist temp" : "Breathing") up" }
    }

    /// The means of the 30 days before a day.
    public struct Usual: Codable, Equatable, Sendable {
        public var sleep, ready, load, asleep, hrv, resting, breathing, wrist: Double?
        public var restingDaily: Bool?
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
            through: today, settings: settings, now: now, calendar: calendar)
        return Reply(ok: true, days: all.suffix(count).reversed(), usual: usual(before: all.count - 1, in: all, settings))
    }

    /// A row for every day from one to another, both included, from the files in `folder`.
    public static func rows(
        folder: URL, from: Date, through: Date, settings: ScoreSettings, now: Date = .now, calendar: Calendar
    ) throws -> [Row] {
        let start = first(for: from, settings, calendar)
        let days = try BodyStore(folder: folder).days(
            from: HealthDays.key(start, calendar), through: lastRecord(for: through, calendar), calendar: calendar,
            now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return rows(days, log, from: from, through: through, settings: settings, calendar: calendar)
    }

    /// The minute since 1970 of a time in milliseconds.
    static func minute(_ ms: Double) -> Int { Int((ms / 60_000).rounded(.down)) }

    /// The minutes of a workout: from the one it began in, to its end rounded.
    static func minutes(from start: Double, to end: Double) -> Range<Int> {
        let first = minute(start)
        return first..<max(first, Int((end / 60_000).rounded()))
    }

    /// The last record to read for the rows up to `day`: the next one, for the heart rate after midnight.
    static func lastRecord(for day: Date, _ calendar: Calendar) -> String {
        HealthDays.key(BodyDays.add(1, to: day, calendar), calendar)
    }

    /// `days` should go back to `first(for:)`: earlier days are what the first ones are judged by. They should also
    /// have the day after `through`, when it is there.
    public static func rows(
        _ days: [BodyDays.Day], _ log: TrainingLog, from: Date, through: Date, settings: ScoreSettings,
        calendar: Calendar
    ) -> [Row] {
        counted(days, log, from: from, through: through, settings: settings, calendar: calendar).rows
    }

    /// The rows, and the minutes their Loads are added up from.
    static func counted(
        _ days: [BodyDays.Day], _ log: TrainingLog, from: Date, through: Date, settings: ScoreSettings,
        calendar: Calendar
    ) -> (rows: [Row], minutes: Minutes) {
        var dates: [Date] = []
        var date = calendar.startOfDay(for: first(for: from, settings, calendar))
        while date <= through {
            dates.append(date)
            date = calendar.startOfDay(for: BodyDays.add(1, to: date, calendar))
        }
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        var records = dates.map { day in
            let k = HealthDays.key(day, calendar)
            return known[k] ?? BodyDays.Day(k: k)
        }
        // A workout that runs past midnight is measured to its end, by the heart rate of the next day. Nothing else of
        // that day counts, and its row is dropped, so that a day's Load is the same however far the rows go.
        let wanted = records.count
        if let last = dates.last {
            let date = calendar.startOfDay(for: BodyDays.add(1, to: last, calendar))
            let k = HealthDays.key(date, calendar)
            var next = BodyDays.Day(k: k)
            if let record = known[k] {
                (next.start, next.end, next.heart, next.resting) = (record.start, record.end, record.heart, record.resting)
            }
            dates.append(date)
            records.append(next)
        }
        var (starts, end) = bounds(records, dates)
        let settling = settling(records, settings.sleep)
        var rows = records.map { Row(k: $0.k) }
        for (i, day) in records.enumerated() {
            let readings = day.hrvReadings ?? 0
            rows[i].hrv = readings >= settings.ready.hrvLeastReadings ? day.hrv : nil
            rows[i].hrvReadings = day.hrvReadings
            if day.heart != nil || day.hrvAwake != nil {
                let (midnight, wake) = (starts[i].timeIntervalSince1970 * 1000, day.night?.wake ?? 0)
                rows[i].hrvByDay = day.hrvAwake?.minute.count { midnight + Double($0) * 60_000 >= wake } ?? 0
            }
            let asleep = sleepingHeart(i, records, starts, settings.ready)
            (rows[i].resting, rows[i].restingOfDay) = (asleep ?? day.resting, day.resting)
            rows[i].restingDaily = asleep == nil && day.resting != nil ? true : nil
            (rows[i].breathing, rows[i].wrist, rows[i].oxygen) = (day.breathing, day.wrist, day.oxygen)
        }
        var minutes = addLoad(to: &rows, records, starts, end: end, log, asleepIn: days, settings)
        minutes.starts = Dictionary(uniqueKeysWithValues: zip(records.map(\.k), starts))
        if rows.count > wanted {
            end = starts[wanted]
            rows.removeLast()
        }
        minutes.end = end
        for i in rows.indices {
            guard let night = records[i].night else {
                rows[i].why = .noSleep
                continue
            }
            addSleep(to: &rows, i, night, records, dates, settling, settings, calendar)
            rows[i].warnings = warnings(i, rows, settings)
            addReady(to: &rows, i, settings.ready, settings.usual, topLoad: settings.load.top)
        }
        for i in rows.indices { rows[i].trend = trend(i, rows, settings) }
        return (Array(rows.suffix(dates.prefix(wanted).count { $0 >= calendar.startOfDay(for: from) })), minutes)
    }

    /// When each day began, and when the last one ends. A record knows by which midnight it was filed. A day without one
    /// begins at midnight here, and never before the day before it ends. The last one runs an hour more than a day, or
    /// to its own end when that is later.
    static func bounds(_ records: [BodyDays.Day], _ dates: [Date]) -> (starts: [Date], end: Date) {
        func date(_ ms: Double?) -> Date? { ms.map { Date(timeIntervalSince1970: $0 / 1000) } }
        let starts = records.indices.map { i in
            date(records[i].start) ?? max(dates[i], i > 0 ? date(records[i - 1].end) ?? dates[i] : dates[i])
        }
        let last = starts.last?.addingTimeInterval(25 * 3600) ?? .distantFuture
        return (starts, max(last, date(records.last?.end) ?? last))
    }

    /// Ready looks `usualDays` back at Sleep, Sleep at the Load of the day before, and that Load at a month of its
    /// own, which gives the oldest of them their resting and top heart rate.
    static func first(for day: Date, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        BodyDays.add(-(settings.ready.usualDays + settings.usual.days + 1), to: day, calendar)
    }

    static func usual(before i: Int, in rows: [Row], _ settings: ScoreSettings) -> Usual {
        let past = rows[max(0, i - settings.usual.days)..<i]
        func mean(_ reading: (Row) -> Double?, _ parts: Double) -> Double? {
            BodyScores.mean(past.compactMap(reading)).map { ($0 * parts).rounded() / parts }
        }
        let resting = restingBefore(i, in: rows, days: settings.usual.days)
        return Usual(
            sleep: mean(\.sleep, 1), ready: mean(\.ready, 1), load: mean(\.load, 10), asleep: mean(\.asleep, 1),
            hrv: mean(\.hrv, 10), resting: BodyScores.mean(resting.values).map { ($0 * 10).rounded() / 10 },
            breathing: mean(\.breathing, 10), wrist: mean(\.wrist, 100),
            restingDaily: resting.daily && !resting.values.isEmpty ? true : nil)
    }

    // MARK: Sleep

    private static func addSleep(
        to rows: inout [Row], _ i: Int, _ night: BodyDays.Night, _ records: [BodyDays.Day], _ dates: [Date],
        _ settling: [Int?], _ all: ScoreSettings, _ calendar: Calendar
    ) {
        let settings = all.sleep

        let needed = needed(night: i, rows, records, all).seconds.rounded()
        let onTime = usualTimes(i, records, dates, settling, all, calendar).map {
            onTimeShare(night, $0, day: dates[i], settings, calendar)
        }
        rows[i].late = usualFellAsleep(i, records, dates, settling, all, calendar).map {
            late(clock(fellAsleep(night), of: night, dates[i], calendar) - $0, settings.late)
        }
        rows[i].broken = awake(night).map { broken($0, settings.broken) }
        rows[i].sleep = SleepParts(
            hours: night.asleep / needed, late: rows[i].late, broken: rows[i].broken, settings).score
        (rows[i].asleep, rows[i].inBed, rows[i].needed) = (night.asleep, night.inBed, needed)
        (rows[i].bed, rows[i].wake, rows[i].zone) = (night.bed, night.wake, night.zone)
        rows[i].onTime = onTime.map { ($0 * 100).rounded() }
    }

    /// What Sleep is made of. The hours make the score, and the other two only take away from it. Those are nil when not
    /// known, and then take nothing.
    package struct SleepParts {
        /// What the hours asleep give, 0 to 1.
        var hours: Double
        /// The share of `hours` that falling asleep off his usual time, and time awake, take away.
        var late, broken: Double?

        /// `hours` is a share of the hours needed. `late` and `broken` are from 0 to 1.
        package init(hours: Double, late: Double?, broken: Double?, _ settings: ScoreSettings.Sleep) {
            self.hours = min(max((hours - settings.hoursZeroAt) / (1 - settings.hoursZeroAt), 0), 1)
            self.late = late.map { settings.lateTakes * $0 }
            self.broken = broken.map { settings.brokenTakes * $0 }
        }

        /// Sleep, 0 to 100 and whole.
        package var score: Double { (hours * (1 - (late ?? 0) - (broken ?? 0)) * 100).rounded() }
    }

    /// 0 to 1, from the minutes he fell asleep after his usual time. Below zero is before it.
    static func late(_ minutes: Double, _ settings: ScoreSettings.Sleep.Late) -> Double {
        let off =
            minutes > 0
            ? settings.perMinuteLate * max(minutes - settings.lateSpare, 0)
            : settings.perRootEarly * max(-minutes - settings.earlySpare, 0).squareRoot() / settings.earlyOf
        return min(off, 1)
    }

    /// 0 to 1, from the seconds awake.
    static func broken(_ awake: Double, _ settings: ScoreSettings.Sleep.Broken) -> Double {
        min(max((awake / 60 - settings.spareMinutes) / settings.fullAfterMinutes, 0), 1)
    }

    /// When he fell asleep, milliseconds since 1970.
    static func fellAsleep(_ night: BodyDays.Night) -> Double { night.sleeping?.first?.start ?? night.bed }

    /// Seconds awake between falling asleep and the last waking. Nil when what recorded the night has no stages.
    static func awake(_ night: BodyDays.Night) -> Double? {
        guard let recorded = night.awake else { return nil }
        guard let sleeping = night.sleeping, !sleeping.isEmpty else { return recorded }
        let gaps = zip(sleeping, sleeping.dropFirst()).reduce(0) { $0 + max($1.1.start - $1.0.end, 0) } / 1000
        // `recorded` also has the minutes in bed before the first sleep, and a gap can be time with no record at all.
        return min(gaps, recorded)
    }

    /// When he usually falls asleep, the mean of the nights before, in minutes from midnight of the wake day. Nil with too
    /// few of them, and in the first nights after a move, which are in no usual either.
    static func usualFellAsleep(
        _ i: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settling: [Int?], _ all: ScoreSettings,
        _ calendar: Calendar
    ) -> Double? {
        let past = (max(0, i - all.usual.days)..<i).filter { settling[$0] == nil }
            .compactMap { j in records[j].night.map { ($0, dates[j]) } }.suffix(all.sleep.late.nights)
        guard settling[i] == nil, past.count >= all.sleep.late.leastNights else { return nil }
        return mean(past.map { clock(fellAsleep($0.0), of: $0.0, $0.1, calendar) })
    }

    /// How on time a night was, 0 to 1: the mean of bed time and wake time, each against the usual one.
    static func onTimeShare(
        _ night: BodyDays.Night, _ usual: (bed: Double, wake: Double), day: Date, _ settings: ScoreSettings.Sleep,
        _ calendar: Calendar
    ) -> Double {
        func near(_ ms: Double, _ usually: Double) -> Double {
            max(0, 1 - abs(clock(ms, of: night, day, calendar) - usually) / (settings.onTimeZeroAtHoursOff * 60))
        }
        return (near(night.bed, usual.bed) + near(night.wake, usual.wake)) / 2
    }

    /// The bed and wake times a night is on time by, the means of the nights before it, in minutes from midnight of the
    /// wake day. Nil with too few of them, and in the first nights after a move, which are in no usual either.
    static func usualTimes(
        _ i: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settling: [Int?], _ all: ScoreSettings,
        _ calendar: Calendar
    ) -> (bed: Double, wake: Double)? {
        let past = (max(0, i - all.usual.days)..<i).filter { settling[$0] == nil }
            .compactMap { j in records[j].night.map { ($0, dates[j]) } }.suffix(all.sleep.onTimeNights)
        guard settling[i] == nil, past.count >= all.sleep.onTimeLeastNights,
            let bed = mean(past.map { clock($0.0.bed, of: $0.0, $0.1, calendar) }),
            let wake = mean(past.map { clock($0.0.wake, of: $0.0, $0.1, calendar) })
        else { return nil }
        return (bed, wake)
    }

    /// For each day, how many nights On time is left out for when he has just moved to another time zone, and nil
    /// otherwise. The body takes about a day for each hour, so it is one night for each, the short way round the clock.
    /// Both zones are asked at the same moment, so a change of the clock at home is no move.
    static func settling(_ records: [BodyDays.Day], _ settings: ScoreSettings.Sleep) -> [Int?] {
        var all = [Int?](repeating: nil, count: records.count)
        var last: TimeZone?
        for (i, day) in records.enumerated() {
            guard let night = day.night, let here = night.zone.flatMap(TimeZone.init(identifier:)) else { continue }
            defer { last = here }
            guard let last, last != here else { continue }
            let at = Date(timeIntervalSince1970: night.wake / 1000)
            let apart = abs(Double(here.secondsFromGMT(for: at) - last.secondsFromGMT(for: at))) / 3600
            let hours = min(apart, 24 - apart)
            guard hours >= settings.moveLeastHours else { continue }
            let nights = Int((hours * settings.moveNightsPerHour).rounded(.up))
            for n in i..<min(i + nights, records.count) { all[n] = nights }
        }
        return all
    }

    /// The mean wake time of the last nights of `records`, in minutes from midnight of the wake day, leaving out the
    /// first nights after a move, as for On time. Nil with too few of them. `dates` are the records' midnights.
    static func usualWake(
        _ records: [BodyDays.Day], _ dates: [Date], _ settings: ScoreSettings.Sleep, _ calendar: Calendar
    ) -> Double? {
        let settling = settling(records, settings)
        let nights = records.enumerated().filter { settling[$0.offset] == nil }.compactMap { i, record in
            record.night.map { clock($0.wake, of: $0, dates[i], calendar) }
        }.suffix(settings.onTimeNights)
        return nights.count < settings.onTimeLeastNights ? nil : mean(Array(nights))
    }

    /// True after midnight while the night that ends today is still to come: the last of `records`, which is today, has
    /// none, and it is not yet `lateWakeHours` past his usual wake time. Never with no night before, when nothing says
    /// that he wears the watch to bed.
    static func nightAhead(
        _ records: [BodyDays.Day], _ dates: [Date], now: Date, _ settings: ScoreSettings.Sleep, _ calendar: Calendar
    ) -> Bool {
        guard let today = dates.last, records.last?.night == nil, records.contains(where: { $0.night != nil })
        else { return false }
        let wake = usualWake(records, dates, settings, calendar) ?? settings.usualWakeIfUnknownHour * 60
        return clock(now.timeIntervalSince1970 * 1000, today, calendar) < wake + settings.lateWakeHours * 60
    }

    /// The sleep needed in one night and what it is made of. Lengths are seconds.
    struct Need {
        /// The parts added up and held to the limits.
        var seconds: Double
        /// What the Load of the day before and the shortfall of the night before add, and what naps take off.
        var fromLoad, fromShort, naps: Double
        /// The Load of the day before and the usual it is set against. Nil when not known.
        var load, usualLoad: Double?
        /// True when a usual Load was counted, as there was none or, during the day, less.
        var countsUsual: Bool
    }

    /// The seconds of sleep that the Load of a day adds to what the night after it needs.
    static func needed(for load: Double, _ rules: ScoreSettings.Sleep.Need) -> Double {
        rules.loadAddsMost / (1 + exp((rules.loadMiddle - load) / rules.loadWidth)) * 60
    }

    /// The sleep needed in the night that ends on day `i`. `i` may be the day after the last one: that is tonight.
    /// With `soFar` the day before is still going on, and its Load counts as at least the usual one.
    static func needed(
        night i: Int, _ rows: [Row], _ records: [BodyDays.Day], _ all: ScoreSettings, soFar: Bool = false
    ) -> Need {
        let rules = all.sleep.need
        func adds(_ load: Double) -> Double { needed(for: load, rules) }
        let load = i > 0 ? rows[i - 1].load : nil
        let before = i > 0 ? rows[max(0, i - 1 - all.usual.days)..<(i - 1)].compactMap(\.load) : []
        let usualLoad = before.count >= all.usual.leastNights ? mean(before) : nil
        let usually = usualLoad.map(adds) ?? rules.unknownLoadAdds * 60
        let countsUsual = load.map { soFar && adds($0) < usually } ?? true
        let fromLoad = countsUsual ? usually : adds(load!)

        var fromShort = 0.0
        if i > 0, let needed = rows[i - 1].needed, let asleep = rows[i - 1].asleep {
            fromShort = max(0, needed - asleep) * rules.shortfallShare
        }
        let naps = i > 0 ? records[i - 1].naps.reduce(0) { $0 + $1.asleep } : 0
        let sum = rules.startMinutes * 60 + fromLoad + fromShort - naps
        return Need(
            seconds: min(max(sum, rules.leastMinutes * 60), rules.mostMinutes * 60), fromLoad: fromLoad,
            fromShort: fromShort, naps: naps, load: load, usualLoad: usualLoad, countsUsual: countsUsual)
    }

    /// `clock` where the night was slept. When that is not known, by the clock here, from midnight of `day`.
    static func clock(_ ms: Double, of night: BodyDays.Night, _ day: Date, _ calendar: Calendar) -> Double {
        guard let zone = night.zone.flatMap(TimeZone.init(identifier:)) else { return clock(ms, day, calendar) }
        let there = zone == calendar.timeZone ? calendar : HealthDays.calendar(zone)
        return clock(ms, there.startOfDay(for: Date(timeIntervalSince1970: night.wake / 1000)), there)
    }

    /// Minutes from midnight of the wake day by the clock on the wall. A bed time before midnight is below zero.
    static func clock(_ ms: Double, _ day: Date, _ calendar: Calendar) -> Double {
        let date = Date(timeIntervalSince1970: ms / 1000)
        let parts = calendar.dateComponents([.hour, .minute], from: date)
        let days = calendar.dateComponents([.day], from: day, to: calendar.startOfDay(for: date)).day ?? 0
        return Double(days * 1440 + (parts.hour ?? 0) * 60 + (parts.minute ?? 0))
    }

    // MARK: Ready

    /// The lowest steady heart rate of the night that ends on day `i`: the lowest middle value of any half hour asleep.
    /// It is known when he wakes and does not change after. Nil when no half hour has enough readings.
    private static func sleepingHeart(
        _ i: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settings: ScoreSettings.Ready
    ) -> Double? {
        steadyHeart(i, records, dates, settings).map(\.bpm).min().map { ($0 * 10).rounded() / 10 }
    }

    /// The steady heart rate through the night that ends on day `i`: the middle value of each half hour asleep that has
    /// enough readings, by the minute since 1970 it starts at, oldest first. `dates` is when each day began.
    private static func steadyHeart(
        _ i: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settings: ScoreSettings.Ready
    ) -> [(at: Int, bpm: Double)] {
        guard let sleeping = records[i].night?.sleeping else { return [] }
        var beats: [(at: Int, bpm: Double)] = []
        for day in max(0, i - 1)...i {
            guard let heart = records[day].heart else { continue }
            let midnight = Int((dates[day].timeIntervalSince1970 / 60).rounded(.down))
            for (minute, bpm) in zip(heart.minute, heart.bpm) {
                let ms = Double(midnight + minute) * 60_000
                if sleeping.contains(where: { $0.start <= ms && ms < $0.end }) { beats.append((midnight + minute, bpm)) }
            }
        }
        return beats.indices.compactMap { n in
            let steady = beats[n...].prefix { $0.at < beats[n].at + settings.sleepingHeartMinutes }.map(\.bpm)
            guard steady.count >= settings.sleepingHeartLeastReadings, let middle = BodyDays.middle(steady) else {
                return nil
            }
            return (beats[n].at, middle)
        }
    }

    /// The minutes the heart took to settle in the night that ends on day `i`: from falling asleep to the middle of the
    /// first half hour whose steady rate is within a few beats of the night's lowest. It is in no score: the Sleep page
    /// says when it was long. Nil when the night has no steady heart rate. `dates` is when each day began.
    static func heartSettle(
        _ i: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settings: ScoreSettings
    ) -> Double? {
        let steady = steadyHeart(i, records, dates, settings.ready)
        guard let night = records[i].night, let lowest = steady.map(\.bpm).min(),
            let first = steady.first(where: { $0.bpm <= lowest + settings.sleep.heartSettle.withinBeats })
        else { return nil }
        let middle = Double(first.at) + Double(settings.ready.sleepingHeartMinutes) / 2
        return max(0, (middle - fellAsleep(night) / 60_000).rounded())
    }

    /// The resting heart rates day `i` is set against: those from sleep, or Apple's values when its own is one. Apple's
    /// is for the whole day and runs higher, so the two are never compared.
    static func restingBefore(_ i: Int, in rows: [Row], days: Int) -> (values: [Double], daily: Bool) {
        let past = rows[max(0, i - days)..<i]
        let asleep = past.compactMap { $0.restingDaily == true ? nil : $0.resting }
        let daily = rows[i].restingDaily == true || (rows[i].resting == nil && asleep.isEmpty)
        return (daily ? past.compactMap(\.restingOfDay) : asleep, daily)
    }

    static func spread(_ values: [Double], _ least: Int) -> (mean: Double, spread: Double)? {
        guard values.count >= max(2, least), let mean = mean(values) else { return nil }
        let squares = values.reduce(0) { $0 + ($1 - mean) * ($1 - mean) }
        return (mean, (squares / Double(values.count - 1)).squareRoot())
    }

    /// The Load to aim for in a band, from his own usual Load and how far his days spread around it. Nil when there
    /// are too few days to say.
    private static func aim(
        _ band: ScoreSettings.Band, _ loads: [Double], _ settings: ScoreSettings.Ready, _ least: Int, top: Double
    ) -> (from: Double, to: Double)? {
        guard let usual = spread(loads, least) else { return nil }
        let spread = max(usual.spread, settings.aim.leastSpread)
        func shown(_ load: Double) -> Double {
            min((load / settings.aim.step).rounded() * settings.aim.step, top)
        }
        var (from, room) = (0.0, settings.aim.leastTop)
        for one in settings.bands.reversed() {
            let to = max(usual.mean + one.loadToSpreads * spread, room)
            if one == band { return (shown(from), shown(to)) }
            (from, room) = (to, to + settings.aim.leastSpread)
        }
        return nil
    }

    /// A mean and spread in which each night counts for less than the one after it, as over `nights` of them: what the
    /// study behind Ready used (pandas `ewm(span:)`). `values` are oldest first.
    static func weightedSpread(_ values: [Double], nights: Int, least: Int) -> (mean: Double, spread: Double)? {
        guard values.count >= max(2, least) else { return nil }
        let keep = 1 - 2 / Double(nights + 1)
        var weights: [Double] = []
        var weight = 1.0
        for _ in values {
            weights.append(weight)
            weight *= keep
        }
        weights.reverse()
        let total = weights.reduce(0, +)
        let squares = weights.reduce(0) { $0 + $1 * $1 }
        let mean = zip(weights, values).reduce(0) { $0 + $1.0 * $1.1 } / total
        let around = zip(weights, values).reduce(0) { $0 + $1.0 * ($1.1 - mean) * ($1.1 - mean) }
        // Made up for the mean being taken from the same nights.
        return (mean, (around * total / (total * total - squares)).squareRoot())
    }

    /// How many spreads each reading of last night is on the good side of its usual, weighted into one number, then
    /// put on 0 to 100 by an S curve: a usual night lands near 68, and the ends are hard to reach. Without heart rate
    /// variability there is no number.
    private static func addReady(
        to rows: inout [Row], _ i: Int, _ settings: ScoreSettings.Ready, _ usual: ScoreSettings.Usual, topLoad: Double
    ) {
        guard rows[i].hrv != nil else {
            rows[i].why = (rows[i].hrvReadings ?? 0) > 0 ? .fewHRV : .noHRV
            return
        }
        let past = rows[max(0, i - settings.usualDays)..<i]
        var usuals: [String: Double] = [:]
        /// Above zero is above usual.
        func spreads(
            _ name: String, _ value: Double?, _ before: [Double], least floor: (Double) -> Double
        ) -> Double? {
            guard let value,
                let usual = weightedSpread(before, nights: settings.usualNights, least: usual.leastNights)
            else { return nil }
            usuals[name] = usual.mean
            let away = (value - usual.mean) / max(usual.spread, floor(usual.mean))
            return min(max(away, -settings.mostSpreadsFromUsual), settings.mostSpreadsFromUsual)
        }
        let least = settings.leastSpread
        let nights = past.compactMap(\.hrv)
        guard let hrv = spreads("hrv", rows[i].hrv, nights, least: { least.hrv * $0 }) else {
            (rows[i].learning, rows[i].usualNights) = (true, nights.count)
            return
        }
        let parts: [(name: String, value: Double?, weight: Double)] = [
            ("hrv", hrv, settings.weights.hrv),
            (
                "resting",
                spreads(
                    "resting", rows[i].resting, restingBefore(i, in: rows, days: settings.usualDays).values,
                    least: { _ in least.resting }
                ).map { -$0 }, settings.weights.resting
            ),
            (
                "sleep", spreads("sleep", rows[i].sleep, past.compactMap(\.sleep), least: { _ in least.sleep }),
                settings.weights.sleep
            ),
            (
                "breathing",
                spreads(
                    "breathing", rows[i].breathing, past.compactMap(\.breathing), least: { _ in least.breathing }
                ).map { -abs($0) }, settings.weights.breathing
            ),
        ]
        guard let score = weighted(parts.map { ($0.value, $0.weight) }) else { return }
        func curve(_ value: Double) -> Double {
            100 / (1 + exp(-(settings.curveSteepness * value + settings.curveStart)))
        }
        let ready = curve(score.value)
        // Each reading gets its share of the way from a usual night to this one, so the shares add up to it.
        let usualNight = curve(0)
        let perSpread =
            abs(score.value) > 1e-9
            ? (ready - usualNight) / score.value : settings.curveSteepness * usualNight * (1 - usualNight / 100)
        var points: [String: Double] = [:]
        for part in parts {
            if let value = part.value { points[part.name] = perSpread * value * part.weight / score.known }
        }
        (rows[i].points, rows[i].usuals) = (points, usuals)
        let shown = ready.rounded()
        rows[i].ready = shown
        if let band = settings.bands.first(where: { shown >= Double($0.from) }) {
            let loads = rows[max(0, i - usual.days)..<i].compactMap(\.load)
            let aim = aim(band, loads, settings, usual.leastNights, top: topLoad)
            (rows[i].band, rows[i].loadFrom, rows[i].loadTo) = (band.word, aim?.from, aim?.to)
        }
    }

    /// The last week of heart rate variability against the nights before that week. The earlier ones are not weighted:
    /// Ready's own usual gets used to a long low stretch, and this is there to still show it.
    private static func trend(_ i: Int, _ rows: [Row], _ all: ScoreSettings) -> Trend? {
        let settings = all.ready.trend
        let start = max(0, i - settings.nights + 1)
        let week = rows[start...i].compactMap(\.hrv)
        let before = rows[max(0, i - all.ready.usualDays)..<start].compactMap(\.hrv)
        guard week.count >= settings.leastNights, let last = mean(week),
            let usual = spread(before, all.usual.leastNights)
        else { return nil }
        let step = settings.spreads * max(usual.spread, all.ready.leastSpread.hrv * usual.mean)
        return last - usual.mean > step ? .up : usual.mean - last > step ? .down : .level
    }

    /// A night's wrist temperature or breathing rate that is far above the mean of the 30 days before: `Warning` in
    /// `ScoreSettings`. One night, each reading on its own, whatever the day before was.
    private static func warnings(_ i: Int, _ rows: [Row], _ all: ScoreSettings) -> [Warning]? {
        let settings = all.warning
        let past = rows[max(0, i - all.usual.days)..<i]
        let found = [
            ("wrist", \Row.wrist, settings.wristDegrees), ("breathing", \Row.breathing, settings.breaths),
        ].compactMap { name, reading, least -> Warning? in
            guard let value = rows[i][keyPath: reading],
                let usual = spread(past.compactMap { $0[keyPath: reading] }, all.usual.leastNights)
            else { return nil }
            // The very difference of the tile: both numbers as they are shown, then one from the other.
            guard let diff = BodyScreen.number(name, value, usual.mean, all).diff else { return nil }
            // Upward only: a night far below usual is no warning.
            return diff > least && diff > settings.spreads * usual.spread ? Warning(id: name, diff: diff) : nil
        }
        return found.isEmpty ? nil : found
    }

    // MARK: Load

    /// Points for a minute at this part of the way from resting to top heart rate. The shape is Banister's training
    /// impulse, with a growth that counts hard minutes for more than his.
    static func points(_ fraction: Double, _ settings: ScoreSettings.Load) -> Double {
        fraction * settings.minuteScale * exp(settings.minuteGrowth * fraction)
    }

    /// Points on 0 to `top`, 21, by a logarithm: Load climbs fast on small days and slowly after, close to the strain of
    /// the band Sergio wore before.
    static func squeeze(_ points: Double, _ settings: ScoreSettings.Load) -> Double {
        shown(curves(points, soft: 0, settings).slow, settings)
    }

    /// A day's Load, which starts faster than a workout's: the curve of `squeeze` joined to a quick one of the soft
    /// points, so that it is about the larger of the two (`docs/body.md`, "Load").
    static func dayLoad(_ points: Double, soft: Double, _ settings: ScoreSettings.Load) -> Double {
        let (slow, quick) = curves(points, soft: soft, settings)
        guard quick > 0 else { return shown(slow, settings) }
        let blend = settings.quickStart.blend
        return shown(pow(pow(slow, blend) + pow(quick, blend), 1 / blend), settings)
    }

    /// The two curves of a day's Load, before they are joined and rounded.
    static func curves(_ points: Double, soft: Double, _ settings: ScoreSettings.Load) -> (slow: Double, quick: Double) {
        let quick = settings.quickStart
        return (
            settings.curveScale * log(1 + points / settings.curvePoints),
            quick.top * (1 - exp(-soft / quick.points))
        )
    }

    private static func shown(_ load: Double, _ settings: ScoreSettings.Load) -> Double {
        min((load * 10).rounded() / 10, settings.top)
    }

    /// The resting and top heart rate that the Load of day `i` is measured between. `highest` is the top one of each day.
    ///
    /// Resting is the mean of Apple's values of the days before, never the day's own first: that one moves by several
    /// beats from day to day, and through the day itself, which moves the least heart rate that counts with it. With
    /// too few days before, the day's own value stands in, then the mean of the few, then a fixed one.
    static func heartRange(
        _ i: Int, _ records: [BodyDays.Day], highest: [Double?], age: Double?, _ all: ScoreSettings
    ) -> (resting: Double, top: Double) {
        let window = max(0, i - all.usual.days)
        let byAge = all.load.topHeartAtBirth - all.load.topHeartDropPerYear * (age ?? all.load.ageIfNotSet)
        let before = records[window..<i].compactMap(\.resting)
        let usual = before.count >= all.load.restingLeastDays ? mean(before) : nil
        return (
            usual ?? records[i].resting ?? mean(before) ?? all.load.restingIfUnknown,
            highest[window...i].compactMap(\.self).reduce(byAge, max)
        )
    }

    /// The effort points of the last day, between heart rates worked out before. The watch gives that day alone. The
    /// days before it tell only how effort scores compare with heart rate.
    package static func points(
        ofLast days: [BodyDays.Day], _ dates: [Date], _ log: TrainingLog = TrainingLog(), resting: Double, top: Double,
        _ all: ScoreSettings
    ) -> Double? {
        guard !days.isEmpty else { return nil }
        var all = all
        (all.load.topHeartAtBirth, all.load.topHeartDropPerYear) = (top, 0)
        var rows = days.map { Row(k: $0.k) }
        let (starts, end) = bounds(days, dates)
        addLoad(to: &rows, days, starts, end: end, log, restingOfLast: resting, all)
        return rows[rows.count - 1].effortPoints
    }

    /// Everything is kept as points for a minute since 1970, so two records of one workout count its minutes once.
    @discardableResult
    private static func addLoad(
        to rows: inout [Row], _ records: [BodyDays.Day], _ dates: [Date], end: Date, _ log: TrainingLog,
        asleepIn: [BodyDays.Day] = [], restingOfLast: Double? = nil, _ all: ScoreSettings
    ) -> Minutes {
        let settings = all.load
        func minutes(_ workout: BodyDays.Workout) -> Range<Int> { Self.minutes(from: workout.start, to: workout.end) }
        var found = Minutes()

        // The quick start counts no minute of a night or a nap.
        var asleep: Set<Int> = []
        for day in asleepIn {
            let night = day.night.map { [($0.bed, $0.wake)] } ?? []
            for (from, to) in night + day.naps.map({ ($0.start, $0.end) }) {
                asleep.formUnion(Self.minutes(from: from, to: to))
            }
        }

        var beaten: [Int: Double] = [:]
        var eased: [Int: Double] = [:]
        // Also the minutes too easy to earn points.
        var measured: Set<Int> = []
        let highest = records.map { $0.heart?.bpm.max() }
        for (i, day) in records.enumerated() {
            guard let heart = day.heart else { continue }
            var (resting, top) = heartRange(i, records, highest: highest, age: log.age, all)
            // Worked out before, where all the days before were known.
            if i == records.count - 1, let restingOfLast { resting = restingOfLast }
            guard top > resting else { continue }
            found.ranges[day.k] = (resting, top)
            let midnight = minute(dates[i].timeIntervalSince1970 * 1000)
            func add(_ at: Int, _ bpm: Double) {
                measured.insert(midnight + at)
                let fraction = min(1, (bpm - resting) / (top - resting))
                found.beats[midnight + at] = (bpm, fraction)
                if fraction >= settings.leastFraction { beaten[midnight + at] = points(fraction, settings) }
                let quick = settings.quickStart
                let part = (fraction - quick.from) / (quick.full - quick.from)
                if part > 0, !asleep.contains(midnight + at) {
                    eased[midnight + at] = min(1, part) * points(fraction, settings)
                }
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

        /// Points for a minute at this effort, before they are put on the scale of heart rate.
        func effortPoints(_ effort: Double) -> Double {
            let part = (min(max(effort, 1), 10) - 1) / 9
            return points(
                settings.effortLowFraction + part * (settings.effortHighFraction - settings.effortLowFraction), settings)
        }
        func hasHeart(_ workout: BodyDays.Workout) -> Bool {
            let all = minutes(workout)
            let known = all.count(where: measured.contains)
            return known > 0 && Double(known) >= settings.leastHeartShare * Double(all.count)
        }
        // Heart rate sets a workout's Load. The effort score counts only in a workout with too little of it.
        func byEffort(_ workout: BodyDays.Workout) -> Double? { hasHeart(workout) ? nil : workout.effort }
        // How heart rate compared with effort in the workouts that have both. Two records of one workout count once,
        // the one with Sergio's own score first.
        var compared: [(day: Int, workout: BodyDays.Workout, scale: Double)] = []
        // Minutes that heart rate sets, whatever other record covers them too.
        var byHeart: Set<Int> = []
        for (i, day) in records.enumerated() {
            let ownFirst = day.workouts.filter { $0.estimated != true } + day.workouts.filter { $0.estimated == true }
            for workout in ownFirst where hasHeart(workout) {
                byHeart.formUnion(minutes(workout))
                let again = compared.contains {
                    $0.workout.name == workout.name && $0.workout.start < workout.end && workout.start < $0.workout.end
                }
                guard let effort = workout.effort, !again else { continue }
                let both = minutes(workout).filter(measured.contains)
                let heart = both.reduce(0) { $0 + (beaten[$1] ?? 0) }
                compared.append((i, workout, heart / (Double(both.count) * effortPoints(effort))))
            }
        }
        // Sergio's own score wins over Apple's estimate.
        var (rated, estimated): ([Int: Double], [Int: Double]) = ([:], [:])
        for (i, day) in records.enumerated() {
            for workout in day.workouts {
                guard let effort = byEffort(workout) else { continue }
                let alike = compared.filter { $0.workout.name == workout.name && (i - all.usual.days..<i).contains($0.day) }
                let own = alike.count >= settings.effortLeastWorkouts ? BodyDays.middle(alike.map(\.scale)) : nil
                let each = effortPoints(effort) * (own ?? settings.effortScale)
                for at in minutes(workout) where !byHeart.contains(at) {
                    if workout.estimated == true {
                        estimated[at] = max(estimated[at] ?? 0, each)
                    } else {
                        rated[at] = max(rated[at] ?? 0, each)
                    }
                }
            }
        }
        let worked = beaten.merging(estimated) { $1 }.merging(rated) { $1 }
        // An effort score's minutes count in full.
        let soft = eased.merging(estimated) { $1 }.merging(rated) { $1 }

        // Kept as minutes too, so one session with two records counts once. A record far too long was never ended, so its
        // length says nothing, whichever app made it.
        let lifts = records.flatMap(\.workouts).filter(isLifting)
        func isTooLong(_ workout: BodyDays.Workout) -> Bool { minutes(workout).count > settings.longestSessionMinutes }
        let others = lifts.filter { $0.fuel != true && !isTooLong($0) }
            .reduce(into: Set<Int>()) { $0.formUnion(minutes($1)) }
        let ticks = log.sets.compactMap(\.at).sorted()
        /// The parts of one of mTOR's own sessions in which sets were done. A set ticked hours late stretches the session,
        /// and the long pause before that tick is left out.
        func parts(_ own: BodyDays.Workout) -> [Range<Int>] {
            let inside = ticks.filter { own.start <= $0 && $0 <= own.end }
            guard !inside.isEmpty else {
                // No tick times, as from an older tracker: a stretched session looks like any other, so another record
                // of a good part of it is trusted more.
                let all = minutes(own)
                let both = all.count(where: others.contains)
                let hasOther = both > 0 && Double(both) >= settings.leastRecordShare * Double(all.count)
                return isTooLong(own) || hasOther ? [] : [all]
            }
            let marks = ([own.start] + inside + [own.end]).map(minute)
            // The watch measured its start and end, so the wait for the first tick is not a late tick. An end no later
            // than the last tick came from a tick, which may be a late one.
            let byWatch =
                !isTooLong(own) && inside.allSatisfy { own.end - $0 >= 1000 }
                && log.sessions.contains { $0.watch && $0.start - 1000 <= own.start && own.end <= $0.end + 1000 }
            // One set ticked, a long wait, then two or more: most sets were ticked together, so the wait was lifting too.
            // With only one set after it, that one is a late one.
            let afterFirst = !isTooLong(own) && inside.count > 2
            return zip(marks, marks.dropFirst()).enumerated()
                .filter { n, gap in
                    gap.1 > gap.0
                        && (gap.1 - gap.0 <= settings.longestPauseMinutes || byWatch && n == 0 || afterFirst && n == 1)
                }
                .map { $0.element.0..<$0.element.1 }
        }
        var lifting = others
        for lift in lifts {
            let trusted = lift.fuel == true ? parts(lift) : isTooLong(lift) ? [] : [minutes(lift)]
            trusted.forEach { lifting.formUnion($0) }
            found.trusted[Lift(start: lift.start, end: lift.end, fuel: lift.fuel == true)] = Set(trusted.joined())
        }
        /// mTOR's own sessions that Health does not have, on the day each began.
        var unrecorded: [String: [BodyDays.Workout]] = [:]
        for (i, day) in records.enumerated() {
            let start = dates[i].timeIntervalSince1970 * 1000
            let next = (i + 1 < dates.count ? dates[i + 1] : end).timeIntervalSince1970 * 1000
            for session in log.sessions where start <= session.start && session.start < next {
                var own = BodyDays.Workout(start: session.start, end: session.end, name: "Sets in mTOR", fuel: true)
                let parts = parts(own)
                guard let from = parts.first, let to = parts.last else { continue }
                parts.forEach { lifting.formUnion($0) }
                // One that began before midnight is with the day before.
                let recorded = (i > 0 ? records[i - 1].workouts : []) + day.workouts
                if recorded.contains(where: { $0.fuel == true && $0.start < own.end && own.start < $0.end }) { continue }
                // Another app's record of most of it stands for it in the list.
                let all = parts.flatMap { Array($0) }
                if 2 * all.count(where: others.contains) >= all.count {
                    // Body age counts by the list, so it needs what only the log has. A record that began on the other
                    // side of midnight counts its minutes on its own day.
                    let beside = [i - 1, i + 1].filter(records.indices.contains).flatMap { records[$0].workouts }
                        .filter { isLifting($0) && !isTooLong($0) }
                    found.stoodFor[day.k, default: []].formUnion(Set(all).subtracting(beside.flatMap { minutes($0) }))
                    continue
                }
                // Without a late tick at either end.
                own.start = max(own.start, Double(from.lowerBound) * 60_000)
                own.end = min(own.end, Double(to.upperBound + 1) * 60_000)
                unrecorded[day.k, default: []].append(own)
                found.trusted[Lift(start: own.start, end: own.end, fuel: true)] = Set(parts.joined())
            }
        }

        // Each day's points, from the minutes that have any: most of a day has none. In order, so that the same minutes
        // always add up to the same number.
        let ends = dates.indices.map { i in
            minute((i + 1 < dates.count ? dates[i + 1] : end).timeIntervalSince1970 * 1000)
        }
        let first = dates.first.map { minute($0.timeIntervalSince1970 * 1000) } ?? 0
        func eachDay(_ minutes: [Int], _ add: (Int, Int) -> Void) {
            var i = 0
            for at in minutes.sorted() where at >= first {
                while i < ends.count, at >= ends[i] { i += 1 }
                guard i < ends.count else { return }
                add(i, at)
            }
        }
        var (heartPoints, lifted) = ([Double](repeating: 0, count: ends.count), [Int](repeating: 0, count: ends.count))
        eachDay(Array(worked.keys)) { heartPoints[$0] += worked[$1] ?? 0 }
        var softPoints = [Double](repeating: 0, count: ends.count)
        eachDay(Array(soft.keys)) { softPoints[$0] += soft[$1] ?? 0 }
        eachDay(Array(lifting)) { day, _ in lifted[day] += 1 }

        let logged = Dictionary(grouping: log.sets, by: \.day)
        for (i, day) in records.enumerated() {
            let sets = logged[day.k] ?? []
            let workouts = day.workouts + (unrecorded[day.k] ?? [])
            var counts = [Int](repeating: 0, count: workouts.count)
            var alone = 0
            for set in sets {
                if let n = workout(of: set, in: workouts) { counts[n] += 1 } else { alone += 1 }
            }
            rows[i].workouts = workouts.enumerated().map { n, workout in
                let own = minutes(workout)
                let heart = own.reduce(0) { $0 + (worked[$1] ?? 0) }
                let lifted = isLifting(workout) ? own.count(where: lifting.contains) : 0
                // A lift with no heart rate or effort and no length to trust is not known, which is not a Load of 0.
                // Nor is any other workout with no heart rate and no effort score.
                let known =
                    isLifting(workout)
                    ? lifted > 0 || heart > 0
                    : heart > 0 || own.contains(where: measured.contains) || byEffort(workout) != nil
                return Workout(
                    name: workout.name,
                    load: known ? squeeze(heart + Double(lifted) * settings.pointsPerLiftingMinute, settings) : nil,
                    sets: counts[n] > 0 ? counts[n] : nil, effort: byEffort(workout), start: workout.start,
                    end: workout.end, fuel: workout.fuel, kind: workout.kind)
            }
            if alone > 0 {
                rows[i].workouts.append(Workout(name: "Sets in mTOR", sets: alone, fuel: true))
            }
            // Nothing measured and no lifting is a day that is not known, not a day of rest.
            guard day.heart != nil || lifted[i] > 0 || day.workouts.contains(where: { byEffort($0) != nil }) else {
                continue
            }
            let lift = Double(lifted[i]) * settings.pointsPerLiftingMinute
            rows[i].effortPoints = heartPoints[i] + lift
            rows[i].load = dayLoad(heartPoints[i] + lift, soft: softPoints[i] + lift, settings)
        }
        (found.worked, found.soft, found.lifting) = (worked, soft, lifting)
        return found
    }

    /// mTOR's own, or strength training by any app in Health.
    static func isLifting(_ workout: BodyDays.Workout) -> Bool { isLifting(workout.name, workout.fuel) }

    static func isLifting(_ name: String, _ fuel: Bool?) -> Bool {
        fuel == true || name.localizedCaseInsensitiveContains("strength")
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
            ?? order.first { isLifting(workouts[$0]) }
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
