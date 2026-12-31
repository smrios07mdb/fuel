import Foundation

/// The page behind a walk or a workout in My day (`docs/today-pages.md`, "A row of My day"): its minutes by heart
/// rate zone, its heart rate, and how its Load compares with other workouts of its name. The page draws it and picks the words.
/// The Load is the one `BodyScores` gives Today, so the two cannot say different things. The rules are in
/// `docs/body.md`, "What a workout's page is given".
public enum BodyWorkout {
    public struct Earlier: Codable, Equatable, Sendable {
        public var k: String
        public var load: Double
    }

    public struct Zone: Codable, Equatable, Sendable {
        /// The heart rate it starts at, in whole beats. Nil for the first. It ends where the next one starts.
        public var from: Double?
        public var minutes: Int
        /// How many of its minutes count for Load, and the points of effort they earned.
        public var counted: Int
        public var points: Double
    }

    /// The page (`index.html`) reads these exact field names. Nil is not known, never zero.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        /// Which workout: its day, when it began in milliseconds, and its name in Health.
        public var k: String
        public var start: Double
        public var name: String
        /// True while the readings are read again after an update. Nothing else is then given.
        public var updating: Bool?
        public var load: Double?
        /// The effort score its Load came from. Nil when it came from heart rate, also if the workout has a score.
        public var effort: Double?
        /// True when that score is Apple's guess and not Sergio's own.
        public var estimated: Bool?
        /// How many minutes it took, and how many of them have a heart rate.
        public var minutes, covered: Int?
        /// One for each of its minutes, nil where there is no heart rate.
        public var beats: [Double?]?
        /// Over the minutes that have one.
        public var mean, top: Double?
        /// The heart rate from which a minute counts for Load.
        public var countsFrom: Double?
        /// The five heart rate zones, lowest first. Their minutes add up to `covered`. Nil with no heart rate.
        public var zones: [Zone]?
        /// True when the limits of the zones are Apple's, and nil when they are mTOR's own.
        public var appleZones: Bool?
        /// Minutes from `hardFraction` up, whatever their zone, and the heart rate that is.
        public var hard: Int?
        public var hardFrom: Double?
        /// The Load its heart rate alone would give.
        public var heartLoad: Double?
        /// Minutes of lifting that add to its Load, and the points each adds.
        public var lifting: Int?
        public var liftingPoints: Double?
        /// True when one of the earlier workouts it is set against is of another kind, so the page does not call them
        /// all by this one's.
        public var mixed: Bool?
        /// The mean Load of earlier workouts of its name in the last `usualDays`, once there are `usualNeeded`.
        public var usual: Double?
        public var usualCount, usualNeeded, usualDays: Int?
        /// The earlier ones of its name in the last `lastDays`, newest first.
        public var last: [Earlier]?
        public var lastDays: Int?

        public static func failed(_ day: String, _ start: Double, _ name: String) -> Reply {
            Reply(ok: false, k: day, start: start, name: name)
        }
    }

    /// The workout of the day `day`, yyyy-MM-dd, that began at `start` and has the name `name`, from the files in
    /// `folder`, the one `fuel.json` is in. `apple`: the limits of his zones in Apple Health (`HealthReads.zones`).
    public static func reply(
        folder: URL, day: String, start: Double, name: String, apple: [Double]? = nil, now: Date = .now,
        calendar: Calendar
    ) throws -> Reply {
        guard let date = HealthDays.start(of: day, calendar: calendar) else { return .failed(day, start, name) }
        let store = BodyStore(folder: folder)
        if try store.progress(calendar: calendar)?.updating == true {
            var reply = Reply(ok: true, k: day, start: start, name: name)
            reply.updating = true
            return reply
        }
        let settings = try ScoreSettings.bundled()
        let from = BodyDays.add(-settings.workoutPage.lastDays, to: date, calendar)
        let days = try store.days(
            from: HealthDays.key(BodyScores.first(for: from, settings, calendar), calendar),
            through: BodyScores.lastRecord(for: date, calendar), calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return reply(
            days, log, day: date, start: start, name: name, apple: apple, settings: settings, calendar: calendar)
    }

    /// `days` should go back to `BodyScores.first(for:)` of the day `workoutPage.lastDays` before `day`.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, day date: Date, start: Double, name: String,
        apple: [Double]? = nil, settings: ScoreSettings, calendar: Calendar
    ) -> Reply {
        let day = calendar.startOfDay(for: date)
        let k = HealthDays.key(day, calendar)
        let page = settings.workoutPage
        let worked = BodyScores.counted(
            days, log, from: BodyDays.add(-page.lastDays, to: day, calendar), through: day, settings: settings,
            calendar: calendar)
        guard let row = worked.rows.last, row.k == k,
            let workout = row.workouts.first(where: { $0.start == start && $0.name == name }), let end = workout.end
        else { return .failed(k, start, name) }

        var reply = Reply(ok: true, k: k, start: start, name: name)
        reply.load = workout.load
        reply.effort = workout.effort
        if workout.effort != nil {
            let record = days.first { $0.k == k }?.workouts.first { $0.start == start && $0.name == name }
            reply.estimated = record?.estimated
        }

        let found = worked.minutes
        let minutes = Int(((end - start) / 60_000).rounded())
        let own = (0..<minutes).map { BodyScores.minute(start) + $0 }
        let beats = own.map { found.beats[$0] }
        let known = beats.compactMap(\.self)
        reply.minutes = minutes
        reply.covered = known.count
        func tenth(_ value: Double) -> Double { (value * 10).rounded() / 10 }
        if !known.isEmpty {
            reply.beats = beats.map { $0.map { tenth($0.bpm) } }
            reply.mean = BodyScores.mean(known.map(\.bpm))?.rounded()
            reply.top = known.map(\.bpm).max()?.rounded()
        }
        func points(_ some: [(bpm: Double, fraction: Double)]) -> Double {
            some.reduce(0) { $0 + BodyScores.points($1.fraction, settings.load) }
        }
        reply.hard = known.count { $0.fraction >= page.hardFraction }
        // Past midnight the minutes are the next day's, and the first day can have no heart rate at all.
        let later = found.ranges.filter { $0.key > k }.min { $0.key < $1.key }?.value
        if let range = found.ranges[k] ?? (known.isEmpty ? nil : later) {
            func rate(_ fraction: Double) -> Double { (range.resting + fraction * (range.top - range.resting)).rounded() }
            (reply.countsFrom, reply.hardFrom) = (rate(settings.load.leastFraction), rate(page.hardFraction))
            if !known.isEmpty {
                // Apple's by the whole beats the page shows, mTOR's own by the very fractions Load goes by.
                let limits = apple.flatMap(whole)
                let sorted = Dictionary(grouping: known) { minute in
                    limits.map { $0.count { minute.bpm.rounded() >= $0 } }
                        ?? page.zoneFractions.count { minute.fraction >= $0 }
                }
                let starts = limits ?? page.zoneFractions.map(rate)
                reply.zones = (0...starts.count).map { n in
                    let minutes = sorted[n] ?? []
                    let counted = minutes.filter { $0.fraction >= settings.load.leastFraction }
                    return Zone(
                        from: n == 0 ? nil : starts[n - 1], minutes: minutes.count, counted: counted.count,
                        points: tenth(points(counted)))
                }
                reply.appleZones = limits == nil ? nil : true
            }
        }
        // Over the very minutes Load counts.
        let scored = BodyScores.minutes(from: start, to: end)
        let heart = scored.compactMap { found.beats[$0] }.filter { $0.fraction >= settings.load.leastFraction }
        if !known.isEmpty { reply.heartLoad = BodyScores.squeeze(points(heart), settings.load) }
        let lifts = BodyScores.isLifting(.init(start: start, end: end, name: name, fuel: workout.fuel))
        reply.lifting = lifts ? scored.count(where: found.lifting.contains) : 0
        reply.liftingPoints = settings.load.pointsPerLiftingMinute

        /// Apple's limits in whole beats, or nil when they do not make five zones.
        func whole(_ limits: [Double]) -> [Double]? {
            let limits = limits.map { $0.rounded() }
            guard limits.count == page.zoneFractions.count, zip(limits, limits.dropFirst()).allSatisfy({ $0 < $1 })
            else { return nil }
            return limits
        }

        /// The name workouts are compared by: a program day's, else the one in Health, whatever the kind.
        func called(_ one: BodyScores.Workout, on k: String) -> String {
            if one.fuel == true || one.sets != nil, let program = log.dayName(on: k, from: one.start, to: one.end) {
                return program
            }
            return one.name == "Walking" ? "Walk" : one.name
        }
        let title = called(workout, on: k)
        // Newest first. Two records of one workout count once, and one under way beside this one not at all.
        var earlier: [(k: String, start: Double, load: Double, kind: String?)] = []
        let before = worked.rows.flatMap { row in row.workouts.map { (k: row.k, workout: $0) } }
            .sorted { ($0.workout.start ?? 0, $0.workout.name) > ($1.workout.start ?? 0, $1.workout.name) }
        for (day, one) in before {
            guard let from = one.start, let to = one.end, from < start, to <= earlier.last?.start ?? start,
                let load = one.load, called(one, on: day) == title
            else { continue }
            earlier.append((day, from, load, one.kind))
        }
        let since = HealthDays.key(BodyDays.add(-settings.usual.days, to: day, calendar), calendar)
        let usual = earlier.filter { $0.k >= since }.map(\.load)
        reply.usual = BodyScreen.usual(usual, page.usualLeast).map(tenth)
        (reply.usualCount, reply.usualNeeded, reply.usualDays) = (usual.count, page.usualLeast, settings.usual.days)
        reply.last = earlier.prefix(page.lastCount).map { Earlier(k: $0.k, load: $0.load) }
        reply.lastDays = page.lastDays
        let shown = earlier.prefix(page.lastCount) + earlier.filter { $0.k >= since }
        reply.mixed = shown.contains { $0.kind != workout.kind } ? true : nil
        return reply
    }
}
