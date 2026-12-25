import Foundation

/// ATP through the day, as the watch works it out (`docs/body.md`, "ATP through the day"): a start and three parts that add
/// to it or take from it, on 0 to 10, as Apple's readiness score has them. It is mTOR's own estimate, not Apple's. Every
/// number of the rule is in `scores.json`, under `live`, so that fitting it changes no code.
public struct LiveReady: Equatable, Sendable {
    public enum Mark: String, Equatable, Sendable {
        case helping = "Helping"
        case neutral = "Neutral"
        case pullingDown = "Pulling down"
    }

    public struct Part: Equatable, Sendable {
        /// On the scale of 0 to 10. Below zero took off. Zero too when nothing in it is known.
        public let points: Double
        public let mark: Mark
        /// What each reading in it gave, before the part's own limits. A reading that is missing, or has no usual, is not
        /// there and changes nothing.
        let readings: [String: Double]
        public var known: Bool { !readings.isEmpty }
        /// "+0.4" or "-1.2", and two dashes when nothing is known.
        public var text: String {
            guard known else { return "--" }
            let shown = (points * 10).rounded() / 10
            return (shown > 0 ? "+" : "")
                + (shown == 0 ? 0 : shown).formatted(
                    .number.precision(.fractionLength(1)).locale(Locale(identifier: "en_US")))
        }

        init(_ readings: [String: Double?], off: Double, on: Double, pulls: Double, helps: Double) {
            self.readings = readings.compactMapValues { $0 }
            // In order, so that the same readings always add up to the same number.
            points = min(max(self.readings.sorted { $0.key < $1.key }.reduce(0) { $0 + $1.value }, -off), on)
            mark = points >= helps ? .helping : points <= -pulls ? .pullingDown : .neutral
        }
    }

    public let day: String
    /// The morning ATP as the phone sent it, a whole number. The live one does not start from it.
    public let morning: Double
    /// From 0 to 10.
    public let score: Double
    /// The word of the band `value` is in.
    public let band: String?
    public let activity, vitals, sleep: Part

    /// The score as it is shown: a whole number from 0 to 100.
    public var value: Double { (score * 10).rounded() }

    /// The line on the Body screen.
    public var words: String { "This morning \(Int(morning)), now \(Int(value))" }

    /// Today's morning ATP with the usuals for the live one. Without them there is no live number, and nothing to read.
    static func start(_ body: PackBody?, _ today: String) -> (ready: Double, usual: PackBody.Live)? {
        guard let body, body.off != true, let ready = body.ready, ready.day == today, let live = body.live else {
            return nil
        }
        return (ready.value, live)
    }

    /// Nil with no morning ATP for today, from a phone app that does not send the usuals, or with nothing known in any
    /// part. `read` is what the watch has of today, nil for nothing. `own` is mTOR's workouts from the watch's files: Health
    /// has one only once it is saved, and never when it may not be written there.
    public init?(
        _ body: PackBody?, _ read: LiveDay?, own: WorkoutStore.Own = .init(), now: Date = .now, settings: ScoreSettings,
        calendar: Calendar
    ) {
        let midnight = calendar.startOfDay(for: now)
        let today = HealthDays.key(now, calendar)
        guard let start = Self.start(body, today) else { return nil }
        let (rules, usual) = (settings.live, start.usual)
        var day = read.flatMap { $0.midnight == midnight ? $0.day : nil } ?? BodyDays.Day(k: today)
        let nowMs = now.timeIntervalSince1970 * 1000
        var mine = own.finished
        // One longer than a workout can be was never ended, and says nothing about today.
        if let start = own.underWay, start < nowMs,
            nowMs - start <= Double(settings.load.longestSessionMinutes) * 60_000
        {
            mine.append(.init(start: start, end: nowMs))
        }
        let inHealth = day.workouts.filter { $0.fuel == true }
        for one in mine where one.end > midnight.timeIntervalSince1970 * 1000 && one.start < one.end {
            if inHealth.contains(where: { $0.start < one.end && one.start < $0.end }) { continue }
            day.workouts.append(
                BodyDays.Workout(start: one.start, end: one.end, name: "Strength training", fuel: true))
        }

        self.day = today
        morning = start.ready.rounded()
        activity = Self.activity(day, body, usual, midnight, settings)
        vitals = Self.vitals(day, usual, midnight, now: nowMs, rules)
        let night = body?.sleep.flatMap { $0.day == today ? $0.value : nil }
        sleep = Self.sleep(night, naps: day.naps, usual, rules)
        guard activity.known || vitals.known || sleep.known else { return nil }
        let score = min(max(rules.start + activity.points + vitals.points + sleep.points, 0), 10)
        self.score = score
        band = settings.ready.bands.first { (score * 10).rounded() >= Double($0.from) }?.word
    }

    // MARK: The three parts

    private static func activity(
        _ day: BodyDays.Day, _ body: PackBody?, _ usual: PackBody.Live, _ midnight: Date, _ settings: ScoreSettings
    ) -> Part {
        let rules = settings.live.activity
        // The phone also knows late ticks and effort scores. Load only grows, so the higher one is the newer.
        // Only what came since he woke counts: the night's readings show the rest.
        let own = usual.wake.flatMap { wake -> Double? in
            guard let resting = usual.resting, let top = usual.top else { return nil }
            return BodyScores.load(
                ofLast: [part(of: day, midnight, from: wake)], [midnight], resting: resting, top: top, settings)
        }
        let sent = body?.load.flatMap {
            $0.day == day.k && usual.wake != nil
                ? BodyScores.load($0.value, without: usual.loadAtWake ?? 0, settings.load) : nil
        }
        /// Load and active calories as one share of his usual day. One that is not known leaves its weight to the other.
        func share(_ load: Double?, _ active: Double?) -> Double? {
            var (sum, weight) = (0.0, 0.0)
            if let load, let normal = usual.load {
                sum += rules.loadWeight * load / max(normal, rules.leastLoad)
                weight += rules.loadWeight
            }
            if let active, let normal = usual.active {
                sum += rules.activeWeight * active / max(normal, rules.leastActive)
                weight += rules.activeWeight
            }
            return weight > 0 ? sum / weight : nil
        }
        // What a usual day itself comes to, which is under 1 when his usual is under the least it is taken as.
        let normal = share(usual.recentLoad == nil ? nil : usual.load, usual.recentActive == nil ? nil : usual.active)
        let recent = share(usual.recentLoad, usual.recentActive).flatMap { recent in normal.map { recent - $0 } }
        return Part(
            [
                "today": share([own, sent].compactMap { $0 }.max(), day.active).map {
                    -rules.pointsAtUsual * pow($0, rules.growth)
                },
                "recent": recent.map { -$0 * rules.recentPointsPerUsual },
            ], off: rules.mostOff, on: rules.mostOn, pulls: rules.pullsFrom, helps: rules.helpsFrom)
    }

    private static func vitals(
        _ day: BodyDays.Day, _ usual: PackBody.Live, _ midnight: Date, now: Double, _ all: ScoreSettings.Live
    ) -> Part {
        enum Good { case above, below, near }
        func points(
            _ value: Double?, _ mean: Double?, _ spread: Double?, _ good: Good, _ rules: ScoreSettings.Live.Vital
        ) -> Double? {
            guard let value, let mean, let spread else { return nil }
            let least = max(spread, rules.leastSpread, rules.leastShare * mean)
            guard least > 0 else { return nil }
            let away = (value - mean) / least
            let side = good == .above ? away : good == .below ? -away : -abs(away)
            let counts = max(abs(side) - rules.spare, 0)
            return side < 0 ? -min(counts * rules.off, rules.mostOff) : min(counts * rules.on, rules.mostOn)
        }
        func night(
            _ reading: PackBody.Live.Reading?, _ good: Good, _ rules: ScoreSettings.Live.Vital
        ) -> Double? { points(reading?.value, reading?.mean, reading?.spread, good, rules) }

        var (hrv, heart): (Double?, Double?)
        if let wake = usual.wake {
            let asleep = day.night?.sleeping ?? []
            hrv = hrvAtRest(day, wake: wake, asleep: asleep, midnight: midnight, now: now, all.atRest)
            heart = heartAtRest(day, wake: wake, asleep: asleep, midnight: midnight, all.atRest)
        }
        let rules = all.vitals
        return Part(
            [
                "hrv": night(usual.night?.hrv, .above, rules.hrv),
                "resting": night(usual.night?.resting, .below, rules.resting),
                "breathing": night(usual.night?.breathing, .near, rules.breathing),
                "wrist": night(usual.night?.wrist, .near, rules.wrist),
                "dayHRV": points(hrv, usual.hrv?.mean, usual.hrv?.spread, .above, rules.dayHRV),
                "dayHeart": points(heart, usual.heart?.mean, usual.heart?.spread, .below, rules.dayHeart),
            ], off: rules.mostOff, on: rules.mostOn, pulls: rules.pullsFrom, helps: rules.helpsFrom)
    }

    private static func sleep(
        _ night: Double?, naps: [BodyDays.Nap], _ usual: PackBody.Live, _ all: ScoreSettings.Live
    ) -> Part {
        let rules = all.sleep
        let recent = usual.recentSleep.flatMap { recent in usual.sleep.map { recent - $0 } }
        return Part(
            [
                "night": night.map {
                    ($0 - rules.level) * ($0 < rules.level ? rules.offPerPoint : rules.onPerPoint)
                },
                "recent": recent.map { $0 * rules.recentPerPoint },
                "nap": naps.isEmpty ? nil : naps.reduce(0) { $0 + $1.asleep } / 3600 * rules.napPerHour,
            ], off: rules.mostOff, on: rules.mostOn, pulls: rules.pullsFrom, helps: rules.helpsFrom)
    }

    // MARK: Readings at rest

    /// The naps, the other sleep, and the workouts with the time after them: no reading in these is one at rest.
    private static func notAtRest(
        _ day: BodyDays.Day, asleep: [BodyDays.Stretch], _ rules: ScoreSettings.Live.AtRest
    ) -> [Range<Double>] {
        let after = rules.afterWorkoutMinutes * 60_000
        return (asleep.map { ($0.start, $0.end) } + day.naps.map { ($0.start, $0.end) }
            + day.workouts.map { ($0.start, $0.end + after) }).filter { $0.0 < $0.1 }.map { $0.0..<$0.1 }
    }

    /// The middle one of the last few readings of heart rate variability at rest up to `now`, milliseconds since 1970.
    /// The phone's usual and the watch's own number both come from here.
    static func hrvAtRest(
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date, now: Double,
        _ rules: ScoreSettings.Live.AtRest
    ) -> Double? {
        recent(hrvReadings(day, wake: wake, asleep: asleep, midnight: midnight, rules), now: now, rules)
    }

    /// The day's readings of it at rest, oldest first.
    private static func hrvReadings(
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date,
        _ rules: ScoreSettings.Live.AtRest
    ) -> [(at: Double, ms: Double)] {
        guard let hrv = day.hrvAwake else { return [] }
        let (start, left) = (midnight.timeIntervalSince1970 * 1000, notAtRest(day, asleep: asleep, rules))
        return zip(hrv.minute, hrv.ms).map { (at: start + Double($0) * 60_000, ms: $1) }
            .filter { one in one.at >= wake && !left.contains { $0.contains(one.at) } }
    }

    private static func recent(
        _ readings: [(at: Double, ms: Double)], now: Double, _ rules: ScoreSettings.Live.AtRest
    ) -> Double? {
        let from = now - rules.hrvHours * 3_600_000
        let kept = readings.filter { $0.at >= from && $0.at <= now }.suffix(rules.hrvReadings).map(\.ms)
        return kept.count >= rules.hrvLeastReadings ? BodyDays.middle(kept) : nil
    }

    /// The heart rate and workouts of a day from one time to another, milliseconds since 1970.
    private static func part(
        of day: BodyDays.Day, _ midnight: Date, from: Double = -.infinity, to: Double = .infinity
    ) -> BodyDays.Day {
        var day = day
        let start = midnight.timeIntervalSince1970 * 1000
        day.heart = day.heart.map { heart in
            let kept = zip(heart.minute, heart.bpm).filter { (from..<to).contains(start + Double($0.0) * 60_000) }
            return BodyDays.Heart(minute: kept.map(\.0), bpm: kept.map(\.1))
        }
        day.workouts = day.workouts.compactMap {
            var workout = $0
            (workout.start, workout.end) = (max(workout.start, from), min(workout.end, to))
            return workout.start < workout.end ? workout : nil
        }
        return day
    }

    /// The heart rate that the quietest part of the day's waking time stays under. The phone's usual and the watch's own
    /// number both come from here. `asleep` is other sleep of the day than its naps.
    static func heartAtRest(
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date, _ rules: ScoreSettings.Live.AtRest
    ) -> Double? {
        guard let heart = day.heart else { return nil }
        let left = notAtRest(day, asleep: asleep, rules)
        let start = midnight.timeIntervalSince1970 * 1000
        var blocks: [Int: [Double]] = [:]
        for (minute, bpm) in zip(heart.minute, heart.bpm) {
            let at = start + Double(minute) * 60_000
            guard at >= wake, !left.contains(where: { $0.contains(at) }) else { continue }
            blocks[minute / rules.blockMinutes, default: []].append(bpm)
        }
        guard blocks.count >= rules.leastBlocks else { return nil }
        return BodyScreen.quantile(blocks.values.compactMap(BodyDays.middle).sorted(), rules.share)
    }

    /// What the phone sends for this. `rows` are the 30 days before today, then today. `days` are the readings of those.
    static func usuals(
        _ rows: [BodyScores.Row], _ days: [BodyDays.Day], _ log: TrainingLog, settings: ScoreSettings,
        calendar: Calendar
    ) -> PackBody.Live? {
        guard let today = rows.last else { return nil }
        func shown(_ value: Double) -> Double { (value * 10).rounded() / 10 }
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        var live = PackBody.Live()
        live.wake = today.wake

        let range = BodyScores.heartRange(
            records.count - 1, records, highest: records.map { $0.heart?.bpm.max() }, age: log.age, settings)
        (live.resting, live.top) = (range.resting, range.top)
        if let wake = today.wake {
            // By the same rule as the Load it is taken out of.
            let midnight = calendar.startOfDay(for: Date(timeIntervalSince1970: wake / 1000))
            let dates = records.indices.map { BodyDays.add($0 - records.count + 1, to: midnight, calendar) }
            var early = log
            early.sets.removeAll { ($0.at ?? 0) >= wake }
            early.sessions = log.sessions.filter { $0.start < wake }.map {
                TrainingLog.Session(start: $0.start, end: min($0.end, wake), watch: $0.watch)
            }
            let part = part(of: records[records.count - 1], midnight, to: wake)
            live.loadAtWake = BodyScores.load(
                ofLast: records.dropLast() + [part], dates, early, resting: range.resting, top: range.top, settings)
        }

        let (before, rules, least) = (rows.dropLast(), settings.live, settings.usual.leastNights)
        /// His usual, and the mean of the last days before today.
        func means(_ values: [Double?]) -> (usual: Double?, recent: Double?) {
            func mean(_ values: [Double?], least: Int) -> Double? {
                let known = values.compactMap(\.self)
                return known.count >= least ? BodyScores.mean(known).map(shown) : nil
            }
            return (mean(values, least: least), mean(values.suffix(rules.recent.days), least: rules.recent.leastDays))
        }
        (live.load, live.recentLoad) = means(before.map(\.load))
        (live.sleep, live.recentSleep) = means(before.map(\.sleep))
        (live.active, live.recentActive) = means(records.dropLast().map(\.active))

        func night(_ value: Double?, _ past: [Double?]) -> PackBody.Live.Reading? {
            guard let value, let usual = BodyScores.spread(past.compactMap(\.self), least) else { return nil }
            func shown(_ value: Double) -> Double { (value * 100).rounded() / 100 }
            return .init(value: shown(value), mean: shown(usual.mean), spread: shown(usual.spread))
        }
        /// Apple's value for the day is not one of the night.
        func asleep(_ row: BodyScores.Row) -> Double? { row.restingDaily == true ? nil : row.resting }
        var last = PackBody.Live.Night()
        last.hrv = night(today.hrv, before.map(\.hrv))
        last.resting = night(asleep(today), before.map(asleep))
        last.breathing = night(today.breathing, before.map(\.breathing))
        last.wrist = night(today.wrist, before.map(\.wrist))
        live.night = last

        var hearts: [Double] = []
        // Heart rate variability as the watch would have had it at each reading, day by day.
        var variability: [[Double]] = []
        for i in records.indices.dropLast() {
            guard let wake = records[i].night?.wake else { continue }
            // The next night can begin before midnight.
            let asleep = records[i + 1].night?.sleeping ?? []
            let midnight = calendar.startOfDay(for: Date(timeIntervalSince1970: wake / 1000))
            if let heart = heartAtRest(records[i], wake: wake, asleep: asleep, midnight: midnight, rules.atRest) {
                hearts.append(heart)
            }
            let rest = hrvReadings(records[i], wake: wake, asleep: asleep, midnight: midnight, rules.atRest)
            let each = rest.compactMap { recent(rest, now: $0.at, rules.atRest) }
            if !each.isEmpty { variability.append(each) }
        }
        func normal(_ values: [Double], _ days: Int) -> PackBody.Live.Normal? {
            guard days >= least, let usual = BodyScores.spread(values, least) else { return nil }
            return .init(mean: shown(usual.mean), spread: shown(usual.spread))
        }
        live.heart = normal(hearts, hearts.count)
        live.hrv = normal(variability.flatMap(\.self), variability.count)
        return live
    }
}

/// What the watch has read of today from its own Apple Health. Kept beside the entries, so that each read is a small
/// one, and for the times Health is closed.
public struct LiveDay: Codable, Equatable, Sendable {
    public static let file = "live.json"
    /// A read goes on this long before the end of the last one: some readings reach Health late.
    static let again: TimeInterval = 2 * 3600
    /// What was read this short ago is new enough for another face part.
    public static let fresh: TimeInterval = 5 * 60

    public let midnight: Date
    /// When Health was last asked.
    public private(set) var asked: Date?
    /// Heart rate is read up to here.
    private(set) var heartTo: Date?
    private(set) var day: BodyDays.Day

    init(_ now: Date, _ calendar: Calendar) {
        midnight = calendar.startOfDay(for: now)
        day = BodyDays.Day(k: HealthDays.key(now, calendar))
    }

    /// Today's, or an empty one: what was kept of another day, or by another time zone's midnight, is of no use.
    public static func kept(in folder: URL?, now: Date = .now, calendar: Calendar) -> LiveDay {
        let kept = (try? folder.flatMap { try Files.read($0.appending(path: file)) })
            .flatMap { try? JSONDecoder().decode(LiveDay.self, from: $0) }
        guard let kept, kept.midnight == calendar.startOfDay(for: now) else { return LiveDay(now, calendar) }
        return kept
    }

    public func keep(in folder: URL?) {
        guard let folder, let data = try? JSONEncoder().encode(self) else { return }
        try? Files.write(data, to: folder.appending(path: Self.file))
    }

    /// What to read now, nil for nothing: with no morning ATP there is no live number. `sinceWaking` is for sleep, active
    /// calories and heart rate variability.
    public func next(
        _ body: PackBody?, now: Date = .now, atOnce: Bool, calendar: Calendar
    ) -> (heart: Date, sinceWaking: Date?, workouts: Date)? {
        guard let start = LiveReady.start(body, HealthDays.key(now, calendar)) else { return nil }
        // A clock set back must not hold reads up.
        if !atOnce, let asked, asked <= now, now.timeIntervalSince(asked) < Self.fresh { return nil }
        // From a whole minute, or the first mean would be of a part of one.
        let heart =
            heartTo.map {
                let seconds = min($0, now).addingTimeInterval(-Self.again).timeIntervalSince(midnight)
                return midnight.addingTimeInterval((seconds / 60).rounded(.down) * 60)
            } ?? midnight
        return (
            max(midnight, heart), start.usual.wake.map { Date(timeIntervalSince1970: $0 / 1000) }, midnight
        )
    }

    /// Adds what was read. Nil is a read that failed, which leaves what was there. `heart` begins at `from`. No heart rate at all
    /// says nothing: Health gives the same answer when reading is refused.
    public mutating func take(
        heart: [BodyDays.Beat]?, from: Date, sleep: [BodyDays.Sleep]?, workouts: [BodyDays.Trained]?,
        hrv: [BodyDays.Sample]? = nil, active: Double? = nil, now: Date = .now, calendar: Calendar
    ) {
        asked = now
        let end = calendar.date(byAdding: .day, value: 1, to: midnight) ?? midnight.addingTimeInterval(86_400)
        func today(_ change: (inout BodyDays.Readings) -> Void) -> BodyDays.Day? {
            var read = BodyDays.Readings()
            change(&read)
            return BodyDays.days(read, in: midnight..<end, calendar: calendar).first
        }
        if let heart, let new = today({ $0.heart = heart })?.heart {
            let first = Int(from.timeIntervalSince(midnight) / 60)
            let old = zip(day.heart?.minute ?? [], day.heart?.bpm ?? []).filter { $0.0 < first }
            let all = old + zip(new.minute, new.bpm).filter { $0.0 >= first }
            day.heart = BodyDays.Heart(minute: all.map(\.0), bpm: all.map(\.1))
            heartTo = now
        }
        if let sleep {
            let new = today { $0.sleep = sleep }
            (day.naps, day.night) = (new?.naps ?? [], new?.night)
        }
        if let workouts { day.workouts = today { $0.workouts = workouts }?.workouts ?? [] }
        // All since he woke, each time.
        if let hrv { day.hrvAwake = today { $0.hrv = hrv }?.hrvAwake }
        if let active { day.active = active.rounded() }
    }
}

extension WorkoutStore {
    /// mTOR's workouts as the watch's files have them, milliseconds since 1970.
    public struct Own: Equatable, Sendable {
        /// When the workout under way began.
        public var underWay: Double?
        /// The ones that are over, also one whose save has not worked yet.
        public var finished: [BodyDays.Stretch]

        public init(underWay: Double? = nil, finished: [BodyDays.Stretch] = []) {
            (self.underWay, self.finished) = (underWay, finished)
        }
    }

    /// For the app and the face part, which has only the files. The entries of the last two days are there, also the
    /// ones the phone has.
    public static func own(in folder: URL?, now: Date = .now) -> Own {
        struct Kept: Decodable { var start, saving: Int64? }
        guard let folder else { return Own() }
        var own = Own()
        let entries = (try? WatchStore(folder: folder, now: now, readOnly: true))?.stored.map(\.entry) ?? []
        for entry in entries where entry.kind == .workout {
            guard let start = entry.start, let end = entry.end else { continue }
            own.finished.append(.init(start: Double(start), end: Double(end)))
        }
        if let data = try? Files.read(folder.appending(path: file)),
            let kept = try? JSONDecoder().decode(Kept.self, from: data), let start = kept.start
        {
            if let end = kept.saving {
                own.finished.append(.init(start: Double(start), end: Double(end)))
            } else {
                own.underWay = Double(start)
            }
        }
        return own
    }
}
