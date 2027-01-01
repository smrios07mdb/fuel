import Foundation

/// The page behind the Load heart (`docs/today-pages.md`): the day's Load by the hour against a usual day, what made
/// it, why the aim is what it is, and how it has moved. The page draws it and works out none of it. The rules are in
/// `docs/body.md`, "What the Load page is given".
public enum BodyLoad {
    /// Load up to a time of the day, in minutes from its midnight. 1440 is the end of the day.
    public struct Point: Codable, Equatable, Sendable {
        public var at: Int
        public var load: Double
    }

    /// One session of a day, from all its records, such as mTOR's own and the watch's.
    public struct Session: Codable, Equatable, Sendable {
        /// The one record it is named after, mTOR's own before another, then the longest.
        public var name: String
        public var kind: String?
        public var start, end: Double
        public var fuel: Bool?
        /// Hard sets logged in mTOR, in all its records.
        public var sets: Int?
        /// The Load of the record it is named after, by itself.
        public var load: Double?
        /// How many minutes of the day it covers. Of lifting only those the Load trusts: not a long wait before a late
        /// tick. Nil when none can be trusted, and what it did is then in `rest`.
        public var minutes: Int?
        /// Its part of the day's effort, in whole percent. All of them and `rest` add up to 100.
        public var share: Int
        /// True when it did something, and that rounds to 0.
        public var trace: Bool?
    }

    /// When the day's Load first got to a mark: the end of that minute, in milliseconds, and the session under way.
    public struct Reached: Codable, Equatable, Sendable {
        public var at: Double
        /// The time zone he was in then, for the page to write it by.
        public var zone: String?
        public var during: Session?
    }

    /// One day, or in 6 months the mean of 7 days. Nil is not known, never zero.
    public struct Mark: Codable, Equatable, Sendable {
        public var k: String
        /// The last one of the mean.
        public var to: String?
        public var value: Double?
        /// True when the day's Load is over that day's aim.
        public var over: Bool?
        /// True for a day that is not over.
        public var soFar: Bool?
    }

    public struct Span: Codable, Equatable, Sendable {
        /// Oldest first. The last one is the day shown, or ends with it.
        public var marks: [Mark]
        public var title: String
    }

    /// The page (`index.html`) reads these exact field names.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var k: String
        /// Today's own numbers: the Load, the ATP word and the Load to aim for.
        public var load: Double?
        public var band: String?
        public var loadFrom, loadTo: Double?
        /// The mean Load of the full days among the 30 before, once there are `need` of them.
        public var usual: Double?
        /// How many of those days have a Load, and how many the aim and the usual take.
        public var days, need: Int?
        /// With an aim: one spread as the aim counts it, true when that is the least it can be, and true when the aim
        /// is the plain rule's, with no floor at work.
        public var spread: Double?
        public var floored, plain: Bool?
        /// The day's Load by the hour, and the mean of the days before by the hour. The last point of `line` is `load`.
        public var line, usualLine: [Point]?
        /// When Load got to the low end of the aim, and when it went over the top of it.
        public var reached, passed: Reached?
        /// Each session's part of the day's effort, biggest first, and the rest of the day's. None with no effort.
        public var sessions: [Session]?
        public var rest: Int?
        /// As in `Session`.
        public var restTrace: Bool?
        /// What an easy 30 minute walk, as hard as his own walks, would add to today's Load.
        public var walk: Double?
        /// How many minutes the Load adds to the sleep needed that night. Nil with no Load.
        public var sleepMinutes: Double?
        public var week, month, half: Span?
        /// The last 7 full days against the usual, and the last 30 against the 30 before.
        public var last7, last30: BodyScreen.Number?
        /// As in `BodyScreen.Reply`, while the readings are read again after an update.
        public var updating: Bool?
        public var nothing: Bool?
        public var at: Double?
        public var of: String?

        public static func failed(_ day: String) -> Reply { Reply(ok: false, k: day) }
    }

    /// The day `day`, yyyy-MM-dd, from the files in `folder`, the one `fuel.json` is in.
    public static func reply(folder: URL, day: String, now: Date = .now, calendar: Calendar) throws -> Reply {
        guard let date = HealthDays.start(of: day, calendar: calendar) else { return .failed(day) }
        guard try BodyStore(folder: folder).progress(calendar: calendar)?.updating == true else {
            return try worked(folder, date, now: now, calendar)
        }
        // While an update has the readings read again, Today's numbers may be of a day before, or kept from before the
        // update. The page follows them.
        let screen = try BodyScreen.reply(folder: folder, day: day, now: now, calendar: calendar)
        var reply = Reply(ok: true, k: day)
        if let shown = HealthDays.start(of: screen.of ?? day, calendar: calendar) {
            do {
                let history = try worked(folder, shown, now: now, calendar)
                // Charts that end in another number than Today's would say something else than Today.
                if history.load == screen.load, history.loadTo == screen.loadTo { (reply, reply.k) = (history, day) }
            } catch is BodyStore.Outdated {}
        }
        (reply.load, reply.band, reply.loadFrom, reply.loadTo) = (screen.load, screen.band, screen.loadFrom, screen.loadTo)
        (reply.updating, reply.nothing, reply.at, reply.of) = (true, screen.nothing, screen.at, screen.of)
        return reply
    }

    private static func worked(_ folder: URL, _ date: Date, now: Date, _ calendar: Calendar) throws -> Reply {
        let settings = try ScoreSettings.bundled()
        let store = BodyStore(folder: folder)
        let days = try store.days(
            from: HealthDays.key(BodyScores.first(for: first(date, settings, calendar), settings, calendar), calendar),
            through: BodyScores.lastRecord(for: date, calendar), calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return try reply(
            days, log, day: date, readUntil: store.readUntil(), now: now, settings: settings, calendar: calendar,
            zones: store.zones(calendar, now: now))
    }

    /// The first day a Load is needed for: the first one of the 6 months, which also covers the 30 days before the
    /// last 30.
    private static func first(_ day: Date, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        let back = max(settings.week.halfYearWeeks * 7, 2 * settings.week.monthDays + 1) - 1
        return calendar.startOfDay(for: BodyDays.add(-back, to: day, calendar))
    }

    /// `days` should go back to `BodyScores.first(for:)` of `first(_:)`. `readUntil` is up to when Health has been
    /// read. With no `zones` he was always where `calendar` is.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, day date: Date, readUntil: Date?, now: Date,
        settings: ScoreSettings, calendar: Calendar, zones: DayZones? = nil
    ) -> Reply {
        let zones = zones ?? DayZones(calendar)
        let day = calendar.startOfDay(for: date)
        let start = first(day, settings, calendar)
        let (rows, minutes) = BodyScores.counted(
            days, log, from: start, through: day, settings: settings, calendar: calendar)
        let end = rows.count - 1
        // By the midnights the Loads were added up by.
        let dates = rows.map { minutes.starts[$0.k] ?? day }
        let row = rows[end]
        let over = day < calendar.startOfDay(for: now)
        let effort = Effort(minutes: minutes, dates: dates, settings: settings.load)

        let window = settings.usual.days
        let least = settings.usual.leastNights
        let before = max(0, end - window)..<end
        let loads = before.compactMap { rows[$0].load }
        func shown(_ load: Double) -> Double { BodyScreen.shown(load, "load") }

        var reply = Reply(ok: true, k: row.k)
        (reply.load, reply.band, reply.loadFrom, reply.loadTo) = (row.load, row.band, row.loadFrom, row.loadTo)
        (reply.days, reply.need) = (loads.count, least)
        reply.usual = BodyScreen.usual(loads, least).map(shown)
        reply.sleepMinutes = row.load.map { (BodyScores.needed(for: $0, settings.sleep.need) / 60).rounded() }
        explain(&reply, loads, settings)

        // The day by the hour, and what made it.
        let dayEffort = effort.day(end)
        if row.load != nil {
            // Up to the last read of Health, and at least to the last minute that counts.
            var upTo = 1440
            if !over {
                let read = readUntil.map { min($0, now) } ?? now
                let asOf = calendar.isDate(read, inSameDayAs: day) ? read : now
                let last = dayEffort.last.map { $0.at - effort.start(end) + 1 } ?? 0
                upTo = min(1440, max(Int(asOf.timeIntervalSince(dates[end]) / 60), last, 0))
            }
            let hours = stride(from: 0, to: upTo, by: 60).map { $0 }
            reply.line = effort.line(end, at: hours)
            // Its last point is the whole day, so that it is the Load itself.
            reply.line?.append(Point(at: upTo, load: effort.load(dayEffort)))

            let sessions = sessions(end, rows, effort, calendar)
            if !sessions.parts.isEmpty || sessions.total > 0 {
                (reply.sessions, reply.rest) = sessions.total > 0 ? (sessions.parts, sessions.rest) : (nil, nil)
                reply.restTrace = sessions.restTrace
            }
            if let from = row.loadFrom, let to = row.loadTo {
                func crossed(_ done: (Double) -> Bool) -> Reached? {
                    effort.firstMinute(dayEffort, done).map { minute in
                        Reached(
                            at: Double((minute + 1) * 60_000), zone: zones.zone(at: Double(minute * 60_000)),
                            during: sessions.minutes.first { $0.own.contains(minute) }?.session)
                    }
                }
                if from > 0 { reply.reached = crossed { $0 >= from } }
                reply.passed = crossed { $0 > to }
            }
        }

        if reply.usual != nil {
            let full = before.filter { rows[$0].load != nil }
            let hours = stride(from: 0, to: 1440, by: 60).map { $0 }
            let lines = full.map { effort.line($0, at: hours) }
            reply.usualLine = hours.indices.map { h in
                Point(at: hours[h], load: shown(BodyScores.mean(lines.map { $0[h].load }) ?? 0))
            }
            // A whole day: the usual itself, as it is shown.
            reply.usualLine?.append(Point(at: 1440, load: reply.usual!))
        }

        if !over, row.load != nil {
            let walks = (max(0, end - window)...end).flatMap { i in
                rows[i].workouts.compactMap { effort.walk($0) }
            }
            if let points = BodyDays.middle(walks.map(\.points)), let soft = BodyDays.middle(walks.map(\.soft)) {
                let more = BodyScores.dayLoad(
                    effort.points(dayEffort) + points * 30, soft: effort.soft(dayEffort) + soft * 30, settings.load)
                reply.walk = shown(more - effort.load(dayEffort))
            }
        }

        trend(&reply, rows, over: over, settings: settings, calendar: calendar)
        return reply
    }

    /// Why the aim is what it is: the spread of his days as the aim counts it, and whether a floor moved the aim.
    private static func explain(_ reply: inout Reply, _ loads: [Double], _ settings: ScoreSettings) {
        let aim = settings.ready.aim
        guard let word = reply.band, let from = reply.loadFrom, let to = reply.loadTo,
            let band = settings.ready.bands.first(where: { $0.word == word }),
            let usual = BodyScores.spread(loads, settings.usual.leastNights)
        else { return }
        let spread = max(usual.spread, aim.leastSpread)
        reply.spread = BodyScreen.shown(spread, "load")
        reply.floored = usual.spread < aim.leastSpread ? true : nil
        func rounded(_ load: Double) -> Double {
            min((load / aim.step).rounded() * aim.step, settings.load.top)
        }
        // From one spread under this band's top to its top. The lowest band starts at nothing.
        let top = rounded(usual.mean + band.loadToSpreads * spread)
        let low = band == settings.ready.bands.last ? 0 : rounded(usual.mean + (band.loadToSpreads - 1) * spread)
        reply.plain = low == from && top == to
    }

    // MARK: By the minute

    /// The minutes of each day that count, in order.
    private struct Effort {
        var minutes: BodyScores.Minutes
        var dates: [Date]
        var settings: ScoreSettings.Load
        private var worked: [Int]
        private var eased: [Int]
        private var lifting: [Int]

        struct Minute {
            var at: Int
            var heart, soft: Double
            var lift: Bool
        }

        init(minutes: BodyScores.Minutes, dates: [Date], settings: ScoreSettings.Load) {
            (self.minutes, self.dates, self.settings) = (minutes, dates, settings)
            (worked, eased, lifting) = (
                minutes.worked.keys.sorted(), minutes.soft.keys.sorted(), minutes.lifting.sorted())
        }

        func start(_ i: Int) -> Int { BodyScores.minute(dates[i].timeIntervalSince1970 * 1000) }

        /// As the Load counts it.
        func range(_ i: Int) -> Range<Int> {
            start(i)..<(i + 1 < dates.count ? start(i + 1) : BodyScores.minute(minutes.end.timeIntervalSince1970 * 1000))
        }

        private func slice(_ sorted: [Int], _ range: Range<Int>) -> ArraySlice<Int> {
            func from(_ value: Int) -> Int {
                var (low, high) = (0, sorted.count)
                while low < high {
                    let middle = (low + high) / 2
                    if sorted[middle] < value { low = middle + 1 } else { high = middle }
                }
                return low
            }
            return sorted[from(range.lowerBound)..<from(range.upperBound)]
        }

        func day(_ i: Int) -> [Minute] {
            let range = range(i)
            let heart = slice(worked, range)
            let lift = slice(lifting, range)
            return Set(heart).union(lift).union(slice(eased, range)).sorted().map {
                Minute(
                    at: $0, heart: minutes.worked[$0] ?? 0, soft: minutes.soft[$0] ?? 0,
                    lift: minutes.lifting.contains($0))
            }
        }

        /// Added up in order, as the Load is, so that all of a day's minutes give its Load to the last digit.
        func points(_ day: [Minute]) -> Double {
            let heart = day.reduce(0) { $0 + $1.heart }
            return heart + Double(day.count { $0.lift }) * settings.pointsPerLiftingMinute
        }

        /// The same of the soft points, which lifting adds to as well.
        func soft(_ day: [Minute]) -> Double {
            let soft = day.reduce(0) { $0 + $1.soft }
            return soft + Double(day.count { $0.lift }) * settings.pointsPerLiftingMinute
        }

        func load(_ day: [Minute]) -> Double { BodyScores.dayLoad(points(day), soft: soft(day), settings) }

        /// What each part of a day's minutes did toward its Load: its part of the effort points, by how much their curve
        /// makes the Load, and of the soft points, by how much the quick start does. On any but a light day that is the
        /// effort points alone.
        func made(_ parts: [[Minute]], of day: [Minute]) -> [Double] {
            let (all, early) = (points(day), soft(day))
            let curves = BodyScores.curves(all, soft: early, settings)
            let blend = settings.quickStart.blend
            let (slow, quick) = (pow(curves.slow, blend), pow(curves.quick, blend))
            guard slow + quick > 0 else { return parts.map { _ in 0 } }
            return parts.map { part in
                (all > 0 ? slow / (slow + quick) * points(part) / all : 0)
                    + (early > 0 ? quick / (slow + quick) * soft(part) / early : 0)
            }
        }

        /// Load up to each of these minutes from the day's midnight, in order.
        func line(_ i: Int, at times: [Int]) -> [Point] {
            let day = day(i)
            let first = start(i)
            var next = 0
            var (heart, soft, lifted) = (0.0, 0.0, 0)
            return times.map { time in
                while next < day.count, day[next].at < first + time {
                    heart += day[next].heart
                    soft += day[next].soft
                    lifted += day[next].lift ? 1 : 0
                    next += 1
                }
                let lift = Double(lifted) * settings.pointsPerLiftingMinute
                return Point(at: time, load: BodyScores.dayLoad(heart + lift, soft: soft + lift, settings))
            }
        }

        /// The first minute by whose end the Load is `done`.
        func firstMinute(_ day: [Minute], _ done: (Double) -> Bool) -> Int? {
            var (heart, soft, lifted) = (0.0, 0.0, 0)
            for minute in day {
                heart += minute.heart
                soft += minute.soft
                lifted += minute.lift ? 1 : 0
                let lift = Double(lifted) * settings.pointsPerLiftingMinute
                if done(BodyScores.dayLoad(heart + lift, soft: soft + lift, settings)) { return minute.at }
            }
            return nil
        }

        /// The points and soft points a minute of a walk earned, or nil for another workout.
        func walk(_ workout: BodyScores.Workout) -> (points: Double, soft: Double)? {
            guard workout.name == "Walking", let from = workout.start, let to = workout.end else { return nil }
            let range = BodyScores.minutes(from: from, to: to)
            guard !range.isEmpty else { return nil }
            let count = Double(range.count)
            return (
                range.reduce(0) { $0 + (minutes.worked[$1] ?? 0) } / count,
                range.reduce(0) { $0 + (minutes.soft[$1] ?? 0) } / count
            )
        }
    }

    private struct Sessions {
        var parts: [Session] = []
        /// Each session's minutes, none of them in two.
        var minutes: [(own: Set<Int>, session: Session)] = []
        var rest = 100
        /// True when the rest is over nothing and rounds to 0.
        var restTrace: Bool?
        /// The day's effort points and soft points. Over nothing when anything made its Load.
        var total = 0.0
    }

    /// One workout of a day.
    private struct Record {
        var workout: BodyScores.Workout
        /// Its minutes that day. For lifting only those the Load trusts, which can be none.
        var minutes: Set<Int>
        /// From its start to its end.
        var recorded: Range<Int>
        /// Its place in the list it is from.
        var place: Int
        var isLifting: Bool { BodyScores.isLifting(workout.name, workout.fuel) }

        /// Nil with no time, or none of it `within`.
        init?(
            _ workout: BodyScores.Workout, place: Int = 0, within: Range<Int>? = nil, _ found: BodyScores.Minutes
        ) {
            guard let from = workout.start, let to = workout.end else { return nil }
            var range = BodyScores.minutes(from: from, to: to)
            if let within { range = range.clamped(to: within) }
            guard !range.isEmpty else { return nil }
            (self.workout, self.place, minutes, recorded) = (workout, place, Set(range), range)
            if isLifting {
                let lift = BodyScores.Lift(start: from, end: to, fuel: workout.fuel == true)
                minutes.formIntersection(found.trusted[lift] ?? [])
            }
        }

        /// Two records of one session: both lifting or of one name, and sharing half or more of the shorter one. One
        /// with no length to trust goes by its start and end.
        func isSame(as other: Record) -> Bool {
            guard isLifting && other.isLifting || workout.name == other.workout.name else { return false }
            let (mine, its) = (minutes.isEmpty ? Set(recorded) : minutes, other.minutes.isEmpty ? Set(other.recorded) : other.minutes)
            return 2 * mine.intersection(its).count >= min(mine.count, its.count)
        }
    }

    /// The records of each session.
    private static func groups(_ records: [Record]) -> [[Record]] {
        let records = records.sorted {
            ($0.recorded.lowerBound, $0.recorded.upperBound) < ($1.recorded.lowerBound, $1.recorded.upperBound)
        }
        var groups: [[Record]] = []
        for record in records where !record.minutes.isEmpty {
            // It can be what shows that two before it are one.
            let same = groups.filter { $0.contains(where: record.isSame) }
            groups.removeAll { $0.contains(where: record.isSame) }
            groups.append(same.flatMap(\.self) + [record])
        }
        // One with no length to trust says nothing of whether others are one, so it joins only the first it fits.
        for record in records where record.minutes.isEmpty {
            if let n = groups.firstIndex(where: { $0.contains(where: record.isSame) }) {
                groups[n].append(record)
            } else {
                groups.append([record])
            }
        }
        return groups
    }

    /// The record a session is named after, mTOR's own and then the longest, with the hard sets of all of them.
    private static func named(_ group: [Record]) -> (workout: BodyScores.Workout, place: Int) {
        let record = group.max { a, b in
            func rank(_ w: BodyScores.Workout) -> (Int, Double) {
                (w.fuel == true ? 1 : 0, (w.end ?? 0) - (w.start ?? 0))
            }
            return rank(a.workout) < rank(b.workout)
        }!
        var workout = record.workout
        let sets = group.compactMap(\.workout.sets).reduce(0, +)
        workout.sets = sets > 0 ? sets : nil
        // One app can know the kind of what another only calls a workout.
        workout.kind =
            workout.kind ?? group.first { $0.workout.name == workout.name && $0.workout.kind != nil }?.workout.kind
        return (workout, record.place)
    }

    /// The workouts of a day for My day, by the rule of the sessions here, so that two records of one workout are one
    /// row. The one it is named after has the sets of all of them, and the others are marked `again`, for the page to
    /// leave out. All stay: the page matches kcal to them by their order.
    static func joined(_ workouts: [BodyScores.Workout], _ found: BodyScores.Minutes) -> [BodyScores.Workout] {
        let records = workouts.enumerated().compactMap { Record($1, place: $0, found) }
        var all = workouts
        for group in groups(records) where group.count > 1 {
            let named = named(group)
            for record in group where record.place != named.place { all[record.place].again = true }
            all[named.place] = named.workout
        }
        return all
    }

    /// The day's workouts, two records of one session as one, with each one's part of the day's effort. A workout of the
    /// day before that runs past midnight has the minutes after it.
    private static func sessions(_ i: Int, _ rows: [BodyScores.Row], _ effort: Effort, _ calendar: Calendar) -> Sessions {
        let day = effort.range(i)
        func record(_ workout: BodyScores.Workout, dayBefore: Bool) -> Record? {
            let record = Record(workout, within: day, effort.minutes)
            // Only a late tick, or an end that never came, is past midnight.
            return dayBefore && record?.minutes.isEmpty == true ? nil : record
        }
        let groups = groups(
            (i > 0 ? rows[i - 1].workouts : []).compactMap { record($0, dayBefore: true) }
                + rows[i].workouts.compactMap { record($0, dayBefore: false) })

        // A minute in two sessions goes to the shorter one, which might have nothing left otherwise.
        let covered = groups.map { $0.reduce(into: Set<Int>()) { $0.formUnion($1.minutes) } }
        var own = covered
        var taken: Set<Int> = []
        for n in groups.indices.sorted(by: { (covered[$0].count, $0) < (covered[$1].count, $1) }) {
            own[n].subtract(taken)
            taken.formUnion(covered[n])
        }

        let minutes = effort.day(i)
        var result = Sessions()
        result.total = effort.points(minutes) + effort.soft(minutes)
        let parts = own.map { own in minutes.filter { own.contains($0.at) } }
        let made = effort.made(parts + [minutes.filter { !taken.contains($0.at) }], of: minutes)
        let shares = percents(made)
        result.rest = shares[groups.count]
        result.restTrace = made[groups.count] > 0 && result.rest == 0 ? true : nil
        for (n, group) in groups.enumerated() {
            let named = named(group).workout
            let session = Session(
                name: named.name, kind: named.kind, start: named.start!, end: named.end!, fuel: named.fuel,
                sets: named.sets, load: named.load, minutes: covered[n].isEmpty ? nil : covered[n].count,
                share: shares[n], trace: made[n] > 0 && shares[n] == 0 ? true : nil)
            result.parts.append(session)
            result.minutes.append((own[n], session))
        }
        result.parts.sort { ($0.share, $1.start) > ($1.share, $0.start) }
        return result
    }

    /// Whole percents that add up to 100: each rounded down, and the ones that lost the most get one more.
    static func percents(_ parts: [Double]) -> [Int] {
        let total = parts.reduce(0, +)
        guard total > 0 else { return parts.map { _ in 0 } }
        let exact = parts.map { $0 / total * 100 }
        var whole = exact.map { Int($0.rounded(.down)) }
        let order = parts.indices.sorted {
            (exact[$0] - Double(whole[$0]), -$0) > (exact[$1] - Double(whole[$1]), -$1)
        }
        for i in order.prefix(100 - whole.reduce(0, +)) { whole[i] += 1 }
        return whole
    }

    // MARK: How it has moved

    private static func trend(
        _ reply: inout Reply, _ rows: [BodyScores.Row], over: Bool, settings: ScoreSettings, calendar: Calendar
    ) {
        let end = rows.count - 1
        let values = rows.map(\.load)
        let halfDays = settings.week.halfYearWeeks * 7
        guard values[max(0, end - halfDays + 1)...end].contains(where: { $0 != nil }) else { return }
        func shown(_ load: Double) -> Double { BodyScreen.shown(load, "load") }
        /// A day that is not over is in no mean.
        let soFar = !over
        let skip = soFar ? 1 : 0
        func stretch(_ from: Int, _ to: Int) -> [Double] {
            values[max(0, end - from)...max(0, end - to)].compactMap { $0 }
        }
        let month = settings.week.monthDays
        if let mean = BodyScreen.usual(stretch(6, skip), settings.week.weekLeastDays) {
            reply.last7 = BodyScreen.number("load", mean, reply.usual, settings)
        }
        let least = settings.usual.leastNights
        if let mean = BodyScreen.usual(stretch(month - 1 + skip, skip), least) {
            reply.last30 = BodyScreen.number(
                "load", mean, BodyScreen.usual(stretch(2 * month - 1 + skip, month + skip), least), settings)
        }

        func daily(_ count: Int) -> [Mark] {
            (max(0, rows.count - count)..<rows.count).map { i in
                let load = values[i]
                let above = load.flatMap { load in rows[i].loadTo.map { load > $0 } } == true
                return Mark(
                    k: rows[i].k, value: load, over: above ? true : nil, soFar: soFar && i == end ? true : nil)
            }
        }
        let half = stride(from: rows.count - halfDays, to: rows.count, by: 7).map { from -> Mark in
            let days = max(0, from)..<max(0, from + 7)
            let full = days.compactMap { soFar && $0 == end ? nil : values[$0] }
            return Mark(
                k: rows[days.lowerBound].k, to: rows[days.upperBound - 1].k,
                value: BodyScreen.usual(full, settings.week.weekLeastDays).map(shown))
        }

        let known = reply.usual != nil
        let week = daily(7)
        let thirty = daily(month)
        let aimed = { (count: Int) in rows.suffix(count).count { $0.load != nil && $0.loadTo != nil } }
        reply.week = Span(marks: week, title: title(.week, week, aimed: aimed(7), usual: known, over: over, calendar))
        reply.month = Span(
            marks: thirty, title: title(.month, thirty, aimed: aimed(month), usual: known, over: over, calendar))
        reply.half = Span(marks: half, title: halfTitle(half, settings, calendar))
    }

    /// One plain sentence about the days of a week or a month, the first rule that fits. `aimed` is how many of them
    /// have both a Load and an aim.
    private static func title(
        _ span: BodyWeek.Span, _ marks: [Mark], aimed: Int, usual: Bool, over: Bool, _ calendar: Calendar
    ) -> String {
        let known = marks.compactMap(\.value).count
        let these = span == .week ? "7 days" : "30 days"
        if known == 0 { return "No Load in these \(these)." }
        if !usual {
            let word = BodyWeek.word(known)
            return "\(word.prefix(1).uppercased())\(word.dropFirst()) day\(known == 1 ? "" : "s") so far."
        }
        if span == .week, marks.last?.value == nil {
            let before = marks.count - 1
            let all = BodyWeek.word(before)
            let word = BodyWeek.word(known)
            let shownDays = known == before ? "The \(all)" : "\(word.prefix(1).uppercased())\(word.dropFirst()) of the \(all)"
            return "\(over ? "No Load that day." : "No Load today.") \(shownDays) days before \(known == 1 ? "is" : "are") below."
        }
        let last = over ? "these" : "the last"
        if aimed == 0 { return "No aim on any of these \(these), so none is marked over." }
        let above = marks.count { $0.over == true }
        return above == 0
            ? "Not over your aim on any of \(last) \(these)."
            : "Over your aim on \(above) of \(last) \(these)."
    }

    /// The first third against the last third of the weeks, each of 3 or more, apart by half the least spread the aim
    /// counts.
    private static func halfTitle(_ marks: [Mark], _ settings: ScoreSettings, _ calendar: Calendar) -> String {
        let known = marks.indices.compactMap { i in marks[i].value.map { (at: i, value: $0) } }
        guard let first = known.first else { return "Too few days for a weekly mean yet." }
        let part = max(3, known.count / 3)
        if known.count >= 2 * part,
            let early = BodyScores.mean(known.prefix(part).map(\.value)).map({ BodyScreen.shown($0, "load") }),
            let late = BodyScores.mean(known.suffix(part).map(\.value)).map({ BodyScreen.shown($0, "load") }),
            abs(late - early) >= settings.ready.aim.leastSpread / 2
        {
            let since = BodyWeek.date(marks[first.at].k, "MMM d", calendar)
            return String(
                format: "%@ from about %.1f to about %.1f since %@.", late > early ? "Up" : "Down", early, late, since)
        }
        return known.count < 2 * part ? "Too few weeks to say which way Load is going." : "Level over 6 months."
    }
}
