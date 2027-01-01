import Foundation

/// ATP through the day, as the watch and the iPhone each work it out (`docs/body.md`, "ATP through the day"). Activity, Vitals and Sleep each
/// run from -1 to 1 against his usual, and the weakest part leads. It is mTOR's own estimate, not Apple's. Every number of
/// the rule is in `scores.json`, under `live`, so that fitting it changes no code.
public struct LiveReady: Equatable, Sendable {
    public enum Mark: String, Equatable, Sendable {
        case raising = "Raising"
        case neutral = "Neutral"
        case lowering = "Lowering"
    }

    public struct Part: Equatable, Sendable {
        /// From -1, his worst, to 1. 0 is his usual, and also what it is when nothing in it is known.
        public let number: Double
        /// Nil when nothing in it is known. Neutral is close to his usual. Apple shows no such mark: beside its two, a
        /// neutral one counts as raising, as Apple says of steady days.
        public let mark: Mark?
        /// What each reading gave. A reading that is missing, or has no usual, is not there and changes nothing.
        let readings: [String: Double]
        public var known: Bool { !readings.isEmpty }
        /// "+0.4" or "-1.0", and two dashes when nothing is known.
        public var text: String {
            guard known else { return "--" }
            let shown = (number * 10).rounded() / 10
            return (shown > 0 ? "+" : "")
                + (shown == 0 ? 0 : shown).formatted(
                    .number.precision(.fractionLength(1)).locale(Locale(identifier: "en_US")))
        }

        init(_ readings: [String: Double?], _ rules: ScoreSettings.Live, together: ([Double]) -> Double) {
            let known = readings.compactMapValues { $0 }
            // In order, so that the same readings always give the same number.
            self.init(known, rules, number: together(known.sorted { $0.key < $1.key }.map(\.value)))
        }

        init(_ readings: [String: Double], _ rules: ScoreSettings.Live, number exact: Double) {
            self.readings = readings
            number = min(max(exact, -1), 1)
            mark =
                readings.isEmpty
                ? nil : number <= -rules.loweringFrom ? .lowering : number >= rules.raisingFrom ? .raising : .neutral
        }
    }

    public let day: String
    /// The morning ATP as the phone sent it, a whole number. The live one does not start from it.
    public let morning: Double
    /// A whole number from 0 to 10, as Apple's is.
    public let score: Double
    /// The word of the range `score` is in, of the live number's own four. It is kept and sent as `band`.
    public let band: String?
    public let activity, vitals, sleep: Part
    /// What hours up past his usual take off the score, on its 0 to 10. 0 also when nothing about it is known.
    public let late: Double
    /// What the line under Tor goes by (`LiveWhy`).
    public let seen: Seen
    /// The minute of the newest heart rate in it, milliseconds since 1970. Nil with none since the day began.
    public let newest: Double?

    /// What has happened today that the line under Tor can name (`docs/body.md`, "Why the live number changed").
    public struct Seen: Equatable, Sendable {
        struct Trained: Equatable, Sendable {
            /// Milliseconds since 1970.
            var start, end: Double
            var name: String
        }

        /// The newest workout since he woke that is over, with what the line calls it. Nil with none.
        var trained: Trained?
        /// Hours asleep in today's naps, and the points of the watch's number they give back.
        var napped = 0.0
        var napBack = 0.0
        /// How many hours the day's heart rate has run far over his usual for, at least. Nil while it has not.
        var heartHours: Int?
        /// Hours up past his usual, with the free ones. 0 while they cost nothing.
        var lateHours = 0.0
    }

    /// The whole score times 10. It is what the records, the fit and the iPhone's card go by.
    public var value: Double { score * 10 }
    /// What the watch shows, from 0 to 100: the number before it was rounded, so that it says where in its range it
    /// sits, as 88 does where the whole score shows as 90. It never leaves the range of the whole score: 7.49 is 74 and
    /// 7.5 is 75, the lowest of the top range. With `showExact` off it is `value`.
    public let shown: Double

    /// The whole score and what is shown for it.
    static func rounded(_ exact: Double, _ rules: ScoreSettings.Live) -> (score: Double, shown: Double) {
        let score = min(max(exact, 0), 10).rounded()
        guard rules.showExact else { return (score, score * 10) }
        return (score, min(max((exact * 10).rounded(), score * 10 - 5, 0), score * 10 + 4, 100))
    }

    /// The line on the Body screen, under the live number that Tor shows.
    public var words: String { "This morning \(Int(morning))" }

    /// The morning ATP of the day that goes on, past midnight too, with the usuals for the live one and when that day began.
    /// Without them there is no live number, and nothing to read. `beforeWaking` is the last midnight here before he woke,
    /// which is earlier than `midnight` only after a flight west: a day already read from it goes on from it (`LiveDay.isOf`).
    static func start(
        _ body: PackBody?, now: Date, _ calendar: Calendar
    ) -> (day: String, midnight: Date, beforeWaking: Date, ready: Double, usual: PackBody.Live)? {
        guard let body, body.off != true, let ready = body.ready, let live = body.live,
            ready.day == body.day(at: now, timeZone: calendar.timeZone),
            let midnight = HealthDays.start(of: ready.day, calendar: calendar)
        else { return nil }
        // After a flight west the day can be a date ahead of the clock. Then it counts from the last midnight here: one still
        // to come is no time to read from.
        let woke = live.wake.map { Date(timeIntervalSince1970: $0 / 1000) } ?? midnight
        return (
            ready.day, calendar.startOfDay(for: min(midnight, now)), calendar.startOfDay(for: min(midnight, now, woke)),
            ready.value, live
        )
    }

    /// The weakest part leads: the largest penalty in full, and a share of the others. Not rounded.
    package static func score(
        activity: Double, vitals: Double, sleep: Double, late: Double = 0, _ rules: ScoreSettings.Live
    ) -> Double {
        let raised = [activity, vitals, sleep].reduce(0) { $0 + max($1, 0) } * rules.raise
        let penalties = [
            (activity, rules.penalties.activity), (vitals, rules.penalties.vitals), (sleep, rules.penalties.sleep),
        ].map { max(-$0.0, 0) * $0.1 }
        let worst = penalties.max() ?? 0
        let others = penalties.reduce(0, +) - worst
        return min(max(rules.base + raised - worst - rules.share * others - late, 0), 10)
    }

    /// Nil with no morning ATP for the day, once the next night has been read, from a phone app that does not send the
    /// usuals, or with nothing known in any part. `read` is what the watch has of the day, nil for nothing. `own` is mTOR's
    /// workouts from the watch's files: Health has one only once it is saved, and never when it may not be written there.
    public init?(
        _ body: PackBody?, _ read: LiveDay?, own: WorkoutStore.Own = .init(), now: Date = .now, settings: ScoreSettings,
        calendar: Calendar
    ) {
        guard let start = Self.start(body, now: now, calendar) else { return nil }
        let kept = read.flatMap { $0.isOf(start.day, start.midnight, start.beforeWaking) ? $0 : nil }
        let (today, midnight) = (start.day, kept?.midnight ?? start.midnight)
        guard kept?.slept != true else { return nil }
        let (rules, usual) = (settings.live, start.usual)
        var day = kept?.day ?? BodyDays.Day(k: today)
        let nowMs = now.timeIntervalSince1970 * 1000
        // Load counts up to here, also past midnight.
        day.end = nowMs
        var mine = own.finished
        let underWay = own.began(now: now, settings)
        if let underWay { mine.append(.init(start: underWay, end: nowMs)) }
        let inHealth = day.workouts.filter { $0.fuel == true }
        for one in mine where one.end > midnight.timeIntervalSince1970 * 1000 && one.start < one.end {
            if inHealth.contains(where: { $0.start < one.end && one.start < $0.end }) { continue }
            day.workouts.append(
                BodyDays.Workout(start: one.start, end: one.end, name: "Strength training", fuel: true))
        }

        newest = kept?.day.heart?.minute.last.map { midnight.timeIntervalSince1970 * 1000 + Double($0) * 60_000 }
        self.day = today
        morning = start.ready.rounded()
        activity = Self.activity(day, usual, midnight, until: underWay, settings)
        vitals = Self.vitals(day, usual, midnight, now: nowMs, rules)
        let night = body?.sleep.flatMap { $0.day == today ? $0.value : nil }
        sleep = Self.sleep(night, naps: day.naps, usual, rules)
        guard activity.known || vitals.known || sleep.known else { return nil }
        let up = Self.up(usual, now: now, midnight: midnight, rules.late, calendar)
        late = up.cost
        let (moved, read, cost, rested) = (activity.number, vitals.number, up.cost, sleep)
        /// What the watch would show with another Sleep part.
        func number(sleep: Double) -> Double {
            Self.rounded(Self.score(activity: moved, vitals: read, sleep: sleep, late: cost, rules), rules).shown
        }
        (score, shown) = Self.rounded(
            Self.score(activity: activity.number, vitals: vitals.number, sleep: sleep.number, late: late, rules), rules)
        band = settings.liveWord(score)

        var facts = Seen()
        // The one under way waits until it is saved, as its minutes do.
        let over = day.workouts.filter { $0.start != underWay && $0.end <= nowMs && $0.end > (usual.wake ?? 0) }
        facts.trained = over.max { $0.end < $1.end }.map {
            .init(start: $0.start, end: $0.end, name: $0.kind ?? (BodyScores.isLifting($0) ? "Weights" : "Workout"))
        }
        if rested.readings["nap"] != nil {
            facts.napped = day.naps.reduce(0) { $0 + $1.asleep } / 3600
            let without = rested.readings.filter { $0.key != "nap" }.sorted { $0.key < $1.key }.reduce(0) { $0 + $1.value }
            facts.napBack = number(sleep: rested.number) - number(sleep: min(max(without, -1), 1))
        }
        if (vitals.readings["dayHeart"] ?? 0) < 0 { facts.heartHours = rules.heartByHour.leastHours }
        if late > 0 { facts.lateHours = up.hours }
        seen = facts
    }

    /// What the watch would show now with the hours up taking `late`, and `dayHeart` as the day's heart rate reading.
    func shown(late: Double, dayHeart: Double, _ rules: ScoreSettings.Live) -> Double {
        var (awake, asleep) = (["dayHeart": dayHeart], vitals.readings)
        awake["dayHRV"] = asleep.removeValue(forKey: "dayHRV")
        asleep["dayHeart"] = nil
        // `LiveInputs.vitals` puts it back.
        asleep["typical"] = nil
        let read = Self.together(night: asleep, day: awake, rules).number
        let exact = Self.score(activity: activity.number, vitals: read, sleep: sleep.number, late: late, rules)
        return Self.rounded(exact, rules).shown
    }

    // MARK: The three parts

    /// Today only ever takes off, and more as the day goes on. The recent days go either way. `until` is when the workout
    /// under way began: Apple's score falls once one is saved, so its minutes wait for that.
    private static func activity(
        _ day: BodyDays.Day, _ usual: PackBody.Live, _ midnight: Date, until: Double?,
        _ settings: ScoreSettings
    ) -> Part {
        let rules = settings.live.activity
        // The day's effort points on the Load curve, without the quick start of the Load he sees.
        // The phone also knows late ticks and effort scores. Points only grow, so the higher ones are the newer.
        // Only what came since he woke counts: the night's readings show the rest.
        let own = usual.wake.flatMap { wake -> Double? in
            guard let resting = usual.resting, let top = usual.top else { return nil }
            return BodyScores.points(
                ofLast: [part(of: day, midnight, from: wake, to: until ?? .infinity)], [midnight], resting: resting,
                top: top, settings)
        }
        let sent = usual.wake == nil ? nil : usual.points.map { max(0, $0 - (usual.pointsAtWake ?? 0)) }
        let since = [own, sent].compactMap { $0 }.max().map { BodyScores.squeeze($0, settings.load) }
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
        let away = share(usual.recentLoad, usual.recentActive).flatMap { recent in normal.map { recent - $0 } }
        let recent =
            settings.live.inputs.new && usual.inputs != nil
            ? LiveInputs.recentActivity(usual, settings.live)
            : away.map { -LiveInputs.side($0, spare: rules.recentSpare, full: rules.recentFull) }
        return Part(
            [
                "today": share(since, day.active).map {
                    -min(pow($0 / rules.worstAtUsuals, rules.growth), 1)
                },
                "recent": recent,
            ], settings.live) { $0.reduce(0, +) }
    }

    /// The worst reading sets it. Only with none of them off does the best one raise it.
    private static func vitals(
        _ day: BodyDays.Day, _ usual: PackBody.Live, _ midnight: Date, now: Double, _ all: ScoreSettings.Live
    ) -> Part {
        enum Good { case above, below, near }
        /// `away` is in spreads.
        func number(_ away: Double?, _ good: Good, _ rules: ScoreSettings.Live.Vital) -> Double? {
            // With no weight, as heart rate variability by day, a reading is left out.
            guard let away, rules.low > 0 || rules.high > 0 else { return nil }
            let side = good == .above ? away : good == .below ? -away : -abs(away)
            if all.inputs.new, side < 0 {
                let new = all.inputs.vitals
                return -min(max(-side - new.typicalSpreads, 0) / new.offWidth, 1) * rules.low
            }
            let counts = min(max(abs(side) - rules.spare, 0) / (rules.full - rules.spare), 1)
            return side < 0 ? -counts * rules.low : counts * rules.high
        }
        func night(
            _ reading: PackBody.Live.Reading?, _ good: Good, _ rules: ScoreSettings.Live.Vital
        ) -> Double? {
            number(
                reading.flatMap { away($0.value, .init(mean: $0.mean, spread: $0.spread), rules) }, good, rules)
        }

        let rules = all.vitals
        var (hrv, heart): (Double?, Double?)
        if let wake = usual.wake {
            let asleep = day.night?.sleeping ?? []
            if let normal = usual.hrvByHour {
                let rest = hrvAtRest(day, wake: wake, asleep: asleep, midnight: midnight, all.atRest)
                hrv = recent(rest, against: normal, now: now, all)
            }
            if let normal = usual.heartByHour {
                let hours = heartByHour(day, wake: wake, asleep: asleep, midnight: midnight, all)
                let ended = Int((now - midnight.timeIntervalSince1970 * 1000) / 3_600_000)
                heart = heartOver(hours, against: normal, ended: ended, all)
            }
        }
        let asleep = [
            "hrv": night(usual.night?.hrv, .above, rules.hrv),
            "resting": night(usual.night?.resting, .below, rules.resting),
            "breathing": night(usual.night?.breathing, .near, rules.breathing),
            "wrist": night(usual.night?.wrist, .near, rules.wrist),
            "oxygen": night(usual.night?.oxygen, .above, rules.oxygen),
        ].compactMapValues { $0 }
        let awake = [
            "dayHRV": number(hrv, .above, rules.dayHRV),
            "dayHeart": number(heart, .below, rules.dayHeart),
        ].compactMapValues { $0 }
        return together(night: asleep, day: awake, all)
    }

    /// The Vitals part from what the night's readings and the day's gave.
    private static func together(
        night: [String: Double], day: [String: Double], _ all: ScoreSettings.Live
    ) -> Part {
        if all.inputs.new { return LiveInputs.vitals(night: night, day: day, all) }
        let number = LiveInputs.worstOrBest(Array(night.values) + day.values)
        return Part(night.merging(day) { first, _ in first }, all, number: number)
    }

    private static func sleep(
        _ night: Double?, naps: [BodyDays.Nap], _ usual: PackBody.Live, _ all: ScoreSettings.Live
    ) -> Part {
        let rules = all.sleep
        // All three of one score: the two are not on one level.
        let new = all.inputs.new ? usual.inputs.flatMap { $0.sleep != nil && $0.usualSleep != nil ? $0 : nil } : nil
        let (night, recent) = new.map { ($0.sleep, $0.recentSleep) } ?? (night, usual.recentSleep)
        let normal = new?.usualSleep ?? usual.sleep
        func number(_ sleep: Double?) -> Double? {
            guard let sleep, let normal else { return nil }
            let away = sleep - normal
            return min(max(away / (away < 0 ? rules.worstUnder : rules.bestOver), -1), 1)
        }
        return Part(
            [
                "night": number(night),
                "recent": number(recent).map { $0 * rules.recentWeight },
                "nap": naps.isEmpty ? nil : naps.reduce(0) { $0 + $1.asleep } / 3600 * rules.napPerHour,
            ], all) { $0.reduce(0, +) }
    }

    // MARK: Hours up past his usual

    /// What the hours up past his usual take off, on the number's 0 to 10: the larger of the hours awake over his usual
    /// hours awake, and the hours past his usual bedtime. Away from the time zone of that bedtime only the first counts.
    static func late(
        _ usual: PackBody.Live, now: Date, midnight: Date, _ rules: ScoreSettings.Live.Late, _ calendar: Calendar
    ) -> Double {
        up(usual, now: now, midnight: midnight, rules, calendar).cost
    }

    /// The same, with the hours it is worked out from: all of them, also the free ones.
    static func up(
        _ usual: PackBody.Live, now: Date, midnight: Date, _ rules: ScoreSettings.Live.Late, _ calendar: Calendar
    ) -> (hours: Double, cost: Double) {
        let ms = now.timeIntervalSince1970 * 1000
        let awake = usual.wake.flatMap { wake in usual.hoursAwake.map { (ms - wake) / 3_600_000 - $0 } }
        let home = usual.zone.flatMap(TimeZone.init(identifier:))
        let away = home.map { $0.secondsFromGMT(for: now) != calendar.timeZone.secondsFromGMT(for: now) } ?? false
        // Real minutes since the clock said his bedtime, so that a clock change in the night neither adds nor takes any.
        let clock = away ? nil : usual.bedtime.flatMap { bedtime -> Double? in
            let whole = Int((1440 + bedtime).rounded(.down))
            let day = BodyDays.add(whole / 1440, to: midnight, calendar)
            let at = calendar.date(bySettingHour: whole % 1440 / 60, minute: whole % 60, second: 0, of: day)
            return at.map { (now.timeIntervalSince($0) / 60).rounded(.down) - (1440 + bedtime - Double(whole)) }
        }.map { $0 / 60 }
        guard let over = [awake, clock].compactMap(\.self).max() else { return (0, 0) }
        return (over, min(max(over - rules.freeHours, 0) * rules.perHour, rules.most))
    }

    // MARK: Readings at rest

    /// How many spreads a reading is above its usual. Nil when there is no spread to go by.
    private static func away(
        _ value: Double, _ normal: PackBody.Live.Normal, _ rules: ScoreSettings.Live.Vital
    ) -> Double? {
        let spread = max(normal.spread, rules.leastSpread, rules.leastShare * normal.mean)
        return spread > 0 ? (value - normal.mean) / spread : nil
    }

    /// The naps, the other sleep, and the workouts with the time after them: no reading in these is one at rest.
    private static func notAtRest(
        _ day: BodyDays.Day, asleep: [BodyDays.Stretch], afterWorkoutMinutes: Double
    ) -> [Range<Double>] {
        let after = afterWorkoutMinutes * 60_000
        return (asleep.map { ($0.start, $0.end) } + day.naps.map { ($0.start, $0.end) }
            + day.workouts.map { ($0.start, $0.end + after) }).filter { $0.0 < $0.1 }.map { $0.0..<$0.1 }
    }

    struct Variability: Equatable {
        /// Milliseconds since 1970, and the hour of the day it was in.
        var at: Double
        var hour: Int
        var ms: Double
    }

    /// The day's readings of heart rate variability since `wake` that were taken at rest, oldest first. The phone's usuals
    /// and the watch's own number both come from here.
    static func hrvAtRest(
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date, _ rules: ScoreSettings.Live.AtRest
    ) -> [Variability] {
        guard let hrv = day.hrvAwake else { return [] }
        let start = midnight.timeIntervalSince1970 * 1000
        let left = notAtRest(day, asleep: asleep, afterWorkoutMinutes: rules.afterWorkoutMinutes)
        return hrv.minute.indices.compactMap { i in
            let at = start + Double(hrv.minute[i]) * 60_000
            guard at >= wake, hrv.steps[i] <= rules.mostSteps, !left.contains(where: { $0.contains(at) }) else {
                return nil
            }
            return Variability(at: at, hour: min(hrv.minute[i] / 60, 23), ms: hrv.ms[i])
        }
    }

    /// The middle of the last few, each in spreads from the usual of its own hour. One in an hour with no usual is passed
    /// over.
    static func recent(
        _ readings: [Variability], against normal: [PackBody.Live.Normal?], now: Double, _ all: ScoreSettings.Live
    ) -> Double? {
        let from = now - all.atRest.hrvHours * 3_600_000
        let kept = readings.filter { $0.at >= from && $0.at <= now }.compactMap { one in
            normal.indices.contains(one.hour) ? normal[one.hour].flatMap { away(one.ms, $0, all.vitals.dayHRV) } : nil
        }.suffix(all.atRest.hrvReadings)
        return kept.count >= all.atRest.hrvLeastReadings ? BodyDays.middle(Array(kept)) : nil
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
        let left = notAtRest(day, asleep: asleep, afterWorkoutMinutes: rules.afterWorkoutMinutes)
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

    /// The resting heart rate of each hour of the clock, from the minutes of `day`: nil for an hour that was not all at
    /// rest since `wake`, or has too few readings. The phone's usuals and the watch's own number both come from here.
    static func heartByHour(
        _ day: BodyDays.Day, wake: Double, asleep: [BodyDays.Stretch], midnight: Date, _ all: ScoreSettings.Live
    ) -> [Double?] {
        let rules = all.heartByHour
        var minutes = Array(repeating: [Double](), count: 24)
        for (minute, bpm) in zip(day.heart?.minute ?? [], day.heart?.bpm ?? []) where (0..<1440).contains(minute) {
            minutes[minute / 60].append(bpm)
        }
        let left = notAtRest(day, asleep: asleep, afterWorkoutMinutes: rules.afterWorkoutMinutes)
        let start = midnight.timeIntervalSince1970 * 1000
        return minutes.indices.map { hour in
            let from = start + Double(hour) * 3_600_000
            let whole = from..<(from + 3_600_000)
            guard minutes[hour].count >= rules.leastMinutes, from >= wake, !left.contains(where: { $0.overlaps(whole) })
            else { return nil }
            return BodyScreen.quantile(minutes[hour].sorted(), rules.share)
        }
    }

    /// The most that the day's heart rate has run over his usual, in spreads: the mean of the last few hours that count,
    /// as it stood at the end of each of the `ended` hours of the day. So once it has been far over, that holds for the
    /// day. Nil while it has never had enough hours.
    static func heartOver(
        _ hours: [Double?], against normal: [PackBody.Live.Normal?], ended: Int, _ all: ScoreSettings.Live
    ) -> Double? {
        let rules = all.heartByHour
        let spreads = hours.indices.map { hour -> Double? in
            guard let bpm = hours[hour], normal.indices.contains(hour), let usual = normal[hour] else { return nil }
            return away(bpm, usual, all.vitals.dayHeart)
        }
        return (0...min(max(ended, 0), spreads.count)).compactMap { end -> Double? in
            let last = spreads[max(0, end - rules.lookBack)..<end].compactMap(\.self).suffix(rules.hours)
            return last.count >= rules.leastHours ? BodyScores.mean(Array(last)) : nil
        }.max()
    }

    /// What the phone sends for this. `rows` are the days before today that count, then today. `days` are the readings of those.
    package static func usuals(
        _ rows: [BodyScores.Row], _ days: [BodyDays.Day], _ log: TrainingLog, settings: ScoreSettings,
        calendar: Calendar
    ) -> PackBody.Live? {
        guard let today = rows.last else { return nil }
        func shown(_ value: Double) -> Double { (value * 10).rounded() / 10 }
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        /// What the minutes of a day count from.
        func midnight(_ day: BodyDays.Day, _ wake: Double) -> Date {
            day.start.map { Date(timeIntervalSince1970: $0 / 1000) }
                ?? calendar.startOfDay(for: Date(timeIntervalSince1970: wake / 1000))
        }
        var live = PackBody.Live()
        live.wake = today.wake
        live.points = today.effortPoints

        let range = BodyScores.heartRange(
            records.count - 1, records, highest: records.map { $0.heart?.bpm.max() }, age: log.age, settings)
        (live.resting, live.top) = (range.resting, range.top)
        if let wake = today.wake {
            // By the same rule as the Load it is taken out of.
            let midnight = midnight(records[records.count - 1], wake)
            let dates = records.indices.map { BodyDays.add($0 - records.count + 1, to: midnight, calendar) }
            var early = log
            early.sets.removeAll { ($0.at ?? 0) >= wake }
            early.sessions = log.sessions.filter { $0.start < wake }.map {
                TrainingLog.Session(start: $0.start, end: min($0.end, wake), watch: $0.watch)
            }
            let part = part(of: records[records.count - 1], midnight, to: wake)
            live.pointsAtWake = BodyScores.points(
                ofLast: records.dropLast() + [part], dates, early, resting: range.resting, top: range.top, settings)
            live.loadAtWake = live.pointsAtWake.map { BodyScores.squeeze($0, settings.load) }
        }

        let (rules, least) = (settings.live, settings.live.usual.leastNights)
        /// The readings of the days before today. A night under the least hours counts in no usual.
        let past = Array(rows.indices.dropLast().suffix(rules.usual.days))
        let slept = past.filter { (rows[$0].asleep ?? 0) >= rules.usual.leastHoursAsleep * 3600 }
        func usual(_ values: [Double?]) -> Double? {
            let known = values.compactMap(\.self)
            return known.count >= least ? BodyScores.mean(known).map(shown) : nil
        }
        /// The mean of the last days, in which each counts for less than the one after it.
        func recent(_ value: (Int) -> Double?) -> Double? {
            let known = past.suffix(rules.recent.days).reversed().enumerated().compactMap { ago, i in
                value(i).map { (value: $0, weight: pow(rules.recent.keep, Double(ago))) }
            }
            guard known.count >= rules.recent.leastDays else { return nil }
            return shown(known.reduce(0) { $0 + $1.value * $1.weight } / known.reduce(0) { $0 + $1.weight })
        }
        // Without the quick start, as today's is.
        func effort(_ i: Int) -> Double? { rows[i].effortPoints.map { BodyScores.squeeze($0, settings.load) } }
        (live.load, live.recentLoad) = (usual(past.map(effort)), recent(effort))
        (live.active, live.recentActive) = (usual(past.map { records[$0].active }), recent { records[$0].active })
        // Every watch app counts how far Sleep is from these two in the points of an older, flatter Sleep. So they are sent
        // as near to last night's as they would have been then. With no night only the two are compared.
        let (usualSleep, recentSleep) = (usual(slept.map { rows[$0].sleep }), recent { rows[$0].sleep })
        func near(_ sleep: Double?) -> Double? {
            guard let sleep, let last = today.sleep ?? usualSleep else { return sleep }
            return shown(last + (sleep - last) / rules.sleep.sleepPointsAsOne)
        }
        (live.sleep, live.recentSleep) = (near(usualSleep), near(recentSleep))

        let nights = LiveInputs.sleepScores(records, rules.inputs.sleep, calendar)
        var inputs = PackBody.Live.Inputs()
        inputs.sleep = nights[rows.count - 1]
        (inputs.usualSleep, inputs.recentSleep) = (usual(slept.map { nights[$0] }), recent { nights[$0] })
        inputs.training = LiveInputs.training(records, settings)
        inputs.active = past.last.flatMap { records[$0].active }
        if inputs != .init() { live.inputs = inputs }

        func night(_ value: (BodyScores.Row) -> Double?) -> PackBody.Live.Reading? {
            guard let now = value(today), let usual = BodyScores.spread(slept.compactMap { value(rows[$0]) }, least) else {
                return nil
            }
            func shown(_ value: Double) -> Double { (value * 100).rounded() / 100 }
            return .init(value: shown(now), mean: shown(usual.mean), spread: shown(usual.spread))
        }
        var last = PackBody.Live.Night()
        last.hrv = night(\.hrv)
        // Apple's value for the day is not one of the night.
        last.resting = night { $0.restingDaily == true ? nil : $0.resting }
        last.breathing = night(\.breathing)
        last.wrist = night(\.wrist)
        last.oxygen = night(\.oxygen)
        live.night = last

        var hearts: [Double] = []
        var heartHours: [[Double?]] = []
        var variability: [[Variability]] = []
        for i in slept {
            guard let wake = records[i].night?.wake else { continue }
            // The next night can begin before midnight.
            let asleep = records[i + 1].night?.sleeping ?? []
            let midnight = midnight(records[i], wake)
            if let heart = heartAtRest(records[i], wake: wake, asleep: asleep, midnight: midnight, rules.atRest) {
                hearts.append(heart)
            }
            heartHours.append(heartByHour(records[i], wake: wake, asleep: asleep, midnight: midnight, rules))
            variability.append(hrvAtRest(records[i], wake: wake, asleep: asleep, midnight: midnight, rules.atRest))
        }
        func normal(_ values: [Double]) -> PackBody.Live.Normal? {
            BodyScores.spread(values, least).map { .init(mean: shown($0.mean), spread: shown($0.spread)) }
        }
        live.heart = normal(hearts)
        let heartNormals = (0..<24).map { hour in normal(heartHours.compactMap { $0[hour] }) }
        if heartNormals.contains(where: { $0 != nil }) { live.heartByHour = heartNormals }
        let hours = (0..<24).map { hour -> PackBody.Live.Normal? in
            let near = variability.map { day in
                day.filter { abs($0.hour - hour) <= rules.atRest.hourReach }.map(\.ms)
            }.filter { !$0.isEmpty }
            return near.count >= least ? normal(near.flatMap(\.self)) : nil
        }
        if hours.contains(where: { $0 != nil }) { live.hrvByHour = hours }

        // The days before today: the night that ends each day after the first of them was gone to the evening before.
        var awake: [Double] = []
        var bedtimes: [(minutes: Double, zone: String)] = []
        let late = rules.late
        for i in records.indices.suffix(late.days) {
            guard let night = records[i].night, let woke = HealthDays.start(of: records[i].k, calendar: calendar) else {
                continue
            }
            let bedtime = BodyScores.clock(night.bed, of: night, woke, calendar)
            if (late.earliestBedtime...late.latestBedtime).contains(bedtime) {
                bedtimes.append((bedtime, night.zone ?? calendar.timeZone.identifier))
            }
            guard i > 0, let last = records[i - 1].night else { continue }
            let hours = (night.bed - last.wake) / 3_600_000
            if hours > late.leastHoursAwake, hours < late.mostHoursAwake { awake.append(hours) }
        }
        if awake.count >= late.leastDays { live.hoursAwake = BodyScores.mean(awake).map(shown) }
        if bedtimes.count >= late.leastDays {
            live.bedtime = BodyScores.mean(bedtimes.map(\.minutes)).map(shown)
            // The one with most nights, and of two with as many the newer one.
            let nights = Dictionary(bedtimes.map { ($0.zone, 1) }, uniquingKeysWith: +)
            live.zone = bedtimes.reversed().map(\.zone).reduce(nil) { (best: String?, zone) in
                best.map { nights[zone]! > nights[$0]! ? zone : $0 } ?? zone
            }
        }
        return live
    }
}

/// What the watch has read of the day from its own Apple Health, also past its midnight while it goes on. Kept beside the
/// entries, so that each read is a small one, and for the times Health is closed.
public struct LiveDay: Codable, Equatable, Sendable {
    public static let file = "live.json"
    /// A read goes on this long before the end of the last one: some readings reach Health late.
    static let again: TimeInterval = 2 * 3600
    /// What was read this short ago is new enough for another face part.
    public static let fresh: TimeInterval = 5 * 60

    public let midnight: Date
    /// The date of the ATP this is read for, which after a flight west can be a date after the one of `midnight`. Nil with
    /// no ATP, and in a file from before this.
    private(set) var atp: String?
    /// When Health was last asked.
    public private(set) var asked: Date?
    /// Heart rate is read up to here.
    private(set) var heartTo: Date?
    /// Minutes count from `midnight`, so those after the next midnight are past the 1440th.
    private(set) var day: BodyDays.Day
    /// True once the next night's sleep is here: the day is over. Nil in a file from before this.
    public private(set) var slept: Bool?

    init(_ now: Date, _ calendar: Calendar) {
        midnight = calendar.startOfDay(for: now)
        day = BodyDays.Day(k: HealthDays.key(now, calendar))
    }

    /// Nothing read yet of the day that `body` has going on at `now`.
    init(_ body: PackBody?, now: Date, _ calendar: Calendar) {
        if let start = LiveReady.start(body, now: now, calendar) {
            // By the date here, which is what its readings are filed by.
            self.init(BodyDays.Day(k: HealthDays.key(start.midnight, calendar)), midnight: start.midnight)
            atp = start.day
        } else {
            self.init(now, calendar)
        }
    }

    /// A day as it stood at some minute, for `fuel-compare`.
    package init(_ day: BodyDays.Day, midnight: Date) { (self.day, self.midnight) = (day, midnight) }

    /// Whether this was read for the day of the ATP `day`, which begins at `start`. After a flight to the date before, one
    /// read from `beforeWaking` is that day too: its start stays when the date there moves on.
    func isOf(_ day: String, _ start: Date, _ beforeWaking: Date) -> Bool {
        midnight == start || (atp == day && midnight == beforeWaking)
    }

    /// What was kept of the day that `body` has going on, or an empty one: what was kept of another day, or by another time
    /// zone's midnight, is of no use.
    public static func kept(in folder: URL?, _ body: PackBody? = nil, now: Date = .now, calendar: Calendar) -> LiveDay {
        let kept = (try? folder.flatMap { try Files.read($0.appending(path: file)) })
            .flatMap { try? JSONDecoder().decode(LiveDay.self, from: $0) }
        return going(on: kept, body, now: now, calendar: calendar)
    }

    /// `kept`, if it is of the day that `body` has going on. The iPhone keeps it in memory only.
    static func going(on kept: LiveDay?, _ body: PackBody?, now: Date, calendar: Calendar) -> LiveDay {
        let new = LiveDay(body, now: now, calendar)
        guard let kept else { return new }
        if let start = LiveReady.start(body, now: now, calendar) {
            return kept.isOf(start.day, start.midnight, start.beforeWaking) ? kept : new
        }
        return kept.midnight == new.midnight ? kept : new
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
        guard let start = LiveReady.start(body, now: now, calendar) else { return nil }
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
        hrv: (samples: [BodyDays.Sample], steps: [Date: Double])? = nil, active: Double? = nil, now: Date = .now, calendar: Calendar
    ) {
        asked = now
        let end = calendar.date(byAdding: .day, value: 1, to: midnight) ?? midnight.addingTimeInterval(86_400)
        let next = HealthDays.key(end, calendar)
        /// The day, and what came after its midnight.
        func read(_ change: (inout BodyDays.Readings) -> Void) -> (day: BodyDays.Day?, after: BodyDays.Day?) {
            var read = BodyDays.Readings()
            change(&read)
            let days = BodyDays.days(read, in: midnight..<BodyDays.add(1, to: end, calendar), calendar: calendar)
            return (days.first { $0.k == day.k }, days.first { $0.k == next })
        }
        if let heart {
            let new = read { $0.heart = heart }
            let first = Int(from.timeIntervalSince(midnight) / 60)
            let length = Int(end.timeIntervalSince(midnight) / 60)
            func beats(_ heart: BodyDays.Heart?, from start: Int = 0) -> [(Int, Double)] {
                zip(heart?.minute ?? [], heart?.bpm ?? []).map { ($0 + start, $1) }
            }
            let got = beats(new.day?.heart) + beats(new.after?.heart, from: length)
            if !got.isEmpty {
                let all = beats(day.heart).filter { $0.0 < first } + got.filter { $0.0 >= first }
                day.heart = BodyDays.Heart(minute: all.map(\.0), bpm: all.map(\.1))
                heartTo = now
            }
        }
        if let sleep {
            let new = read { $0.sleep = sleep }
            (day.naps, day.night) = (new.day?.naps ?? [], new.day?.night)
            slept = (new.after?.night?.asleep ?? 0) >= LongDay.nightFrom ? true : nil
        }
        if let workouts {
            let new = read { $0.workouts = workouts }
            day.workouts = (new.day?.workouts ?? []) + (new.after?.workouts ?? [])
        }
        // All since he woke, each time. By day it weighs nothing, and past midnight there is no usual for it.
        if let hrv { day.hrvAwake = read { ($0.hrv, $0.moves) = (hrv.samples, hrv.steps) }.day?.hrvAwake }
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

        /// When the workout under way began. Nil for one longer than a workout can be: it was never ended, and says nothing
        /// about today.
        public func began(now: Date, _ settings: ScoreSettings) -> Double? {
            let nowMs = now.timeIntervalSince1970 * 1000
            return underWay.flatMap {
                $0 < nowMs && nowMs - $0 <= Double(settings.load.longestSessionMinutes) * 60_000 ? $0 : nil
            }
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
