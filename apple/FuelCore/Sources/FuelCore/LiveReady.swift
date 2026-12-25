import Foundation

/// ATP through the day, as the watch works it out: the morning's, less what today cost and more for a nap
/// (`docs/body.md`, "ATP through the day"). It is mTOR's own estimate, not Apple's. The numbers of the rule are in
/// `scores.json`, under `live`.
public struct LiveReady: Equatable, Sendable {
    public let day: String
    /// As the phone sent it, and as it stands now, both whole numbers.
    public let morning, value: Double
    /// The word of the band `value` is in.
    public let band: String?
    /// What each part added, in points. Below zero took off. Zero too when its reading or its usual is not known.
    let load, heart, nap, history: Double

    /// The line on the Body screen.
    public var words: String { "This morning \(Int(morning)), now \(Int(value))" }

    /// Today's morning ATP with the usuals to move it by. Without them there is no live number, and nothing to read.
    static func start(_ body: PackBody?, _ today: String) -> (ready: Double, usual: PackBody.Live)? {
        guard let body, body.off != true, let ready = body.ready, ready.day == today, let live = body.live else {
            return nil
        }
        return (ready.value, live)
    }

    /// Nil with no morning ATP for today, or from a phone app that does not send the usuals. `read` is what the watch
    /// has of today, nil for nothing. `own` is mTOR's workouts from the watch's files: Health has one only once it is saved,
    /// and never when it may not be written there.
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

        // The phone also knows late ticks and effort scores. Load only grows, so the higher one is the newer.
        // Only what came since he woke counts: the night's readings show the rest.
        let own = usual.wake.flatMap { wake -> Double? in
            guard let resting = usual.resting, let top = usual.top else { return nil }
            return BodyScores.load(
                ofLast: [Self.part(of: day, midnight, from: wake)], [midnight], resting: resting, top: top, settings)
        }
        let sent = body?.load.flatMap {
            $0.day == today && usual.wake != nil
                ? BodyScores.load($0.value, without: usual.loadAtWake ?? 0, settings.load) : nil
        }
        if let load = [own, sent].compactMap({ $0 }).max(), let normal = usual.load {
            let part = load / max(normal, rules.load.leastUsual)
            self.load = -min(rules.load.pointsAtUsual * pow(part, rules.load.growth), rules.load.most)
        } else {
            load = 0
        }

        if let normal = usual.heart, let wake = usual.wake,
            let heart = Self.heartAtRest(
                day, wake: wake, asleep: day.night?.sleeping ?? [], midnight: midnight, rules.heart)
        {
            let away = (heart - normal.mean) / max(normal.spread, rules.heart.leastSpread) - rules.heart.spareSpreads
            self.heart = -min(max(away, 0) * rules.heart.pointsPerSpread, rules.heart.most)
        } else {
            heart = 0
        }

        nap = min(day.naps.reduce(0) { $0 + $1.asleep } / 3600 * rules.nap.pointsPerHour, rules.nap.most)

        let awake = usual.wake.map { max(0, now.timeIntervalSince1970 - $0 / 1000) / 3600 } ?? 0
        func away(_ recent: Double?, _ normal: Double?) -> Double {
            recent.flatMap { recent in normal.map { recent - $0 } } ?? 0
        }
        let past =
            away(usual.recentSleep, usual.sleep) * rules.history.pointsPerSleep
            - away(usual.recentLoad, usual.load) * rules.history.pointsPerLoad
        history =
            min(max(past, -rules.history.most), rules.history.most) * min(awake / rules.history.fullAfterHours, 1)

        self.day = today
        morning = start.ready.rounded()
        let value = min(max((start.ready + load + heart + nap + history).rounded(), 0), 100)
        self.value = value
        band = settings.ready.bands.first { value >= Double($0.from) }?.word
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
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date, _ rules: ScoreSettings.Live.Heart
    ) -> Double? {
        guard let heart = day.heart else { return nil }
        let after = rules.afterWorkoutMinutes * 60_000
        let left =
            asleep.map { ($0.start, $0.end) } + day.naps.map { ($0.start, $0.end) }
            + day.workouts.map { ($0.start, $0.end + after) }
        let start = midnight.timeIntervalSince1970 * 1000
        var blocks: [Int: [Double]] = [:]
        for (minute, bpm) in zip(heart.minute, heart.bpm) {
            let at = start + Double(minute) * 60_000
            guard at >= wake, !left.contains(where: { $0.0 <= at && at < $0.1 }) else { continue }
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

        let (before, rules) = (rows.dropLast(), settings.live.history)
        func mean(_ score: KeyPath<BodyScores.Row, Double?>, of rows: ArraySlice<BodyScores.Row>, least: Int) -> Double? {
            let values = rows.compactMap { $0[keyPath: score] }
            return values.count >= least ? BodyScores.mean(values).map(shown) : nil
        }
        live.load = mean(\.load, of: before, least: settings.usual.leastNights)
        live.sleep = mean(\.sleep, of: before, least: settings.usual.leastNights)
        live.recentLoad = mean(\.load, of: before.suffix(rules.days), least: rules.leastDays)
        live.recentSleep = mean(\.sleep, of: before.suffix(rules.days), least: rules.leastDays)

        let hearts = records.indices.dropLast().compactMap { i -> Double? in
            guard let wake = records[i].night?.wake else { return nil }
            // The next night can begin before midnight.
            return heartAtRest(
                records[i], wake: wake, asleep: records[i + 1].night?.sleeping ?? [],
                midnight: calendar.startOfDay(for: Date(timeIntervalSince1970: wake / 1000)), settings.live.heart)
        }
        live.heart = BodyScores.spread(hearts, settings.usual.leastNights).map {
            PackBody.Live.Heart(mean: shown($0.mean), spread: shown($0.spread))
        }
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
    static let fresh: TimeInterval = 5 * 60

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

    /// What to read now, nil for nothing: with no morning ATP there is no number to move. `sleep` starts when he woke.
    public func next(
        _ body: PackBody?, now: Date = .now, atOnce: Bool, calendar: Calendar
    ) -> (heart: Date, sleep: Date?, workouts: Date)? {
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

    /// Adds what was read. Nil is a read that failed, which leaves what was there. `heart` begins at `from`. None at all
    /// says nothing: Health gives the same answer when reading is refused.
    public mutating func take(
        heart: [BodyDays.Beat]?, from: Date, sleep: [BodyDays.Sleep]?, workouts: [BodyDays.Trained]?, now: Date = .now,
        calendar: Calendar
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
