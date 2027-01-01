import Foundation

/// Sleep, Ready and Load as the watch gets them in the pack (`docs/watch-sync.md`, "Body in the pack"). The phone
/// works them out. Nil is not known, never zero.
public struct PackBody: Codable, Equatable, Sendable {
    /// Each has its own day: on some days one is there and another is not.
    public struct Score: Codable, Equatable, Sendable {
        public var day: String
        public var value: Double

        public init(day: String, value: Double) { (self.day, self.value) = (day, value) }
    }

    public struct Ready: Codable, Equatable, Sendable {
        public var day: String
        public var value: Double
        /// The word of the band.
        public var band: String?
        /// The Load to aim for. Nil with too few days of Load.
        public var from, to: Double?
        /// "up", "level" or "down": heart rate variability over the week up to that day.
        public var trend: String?

        public init(
            day: String, value: Double, band: String? = nil, from: Double? = nil, to: Double? = nil, trend: String? = nil
        ) {
            (self.day, self.value, self.band, self.from, self.to, self.trend) = (day, value, band, from, to, trend)
        }
    }

    /// The mean of the 30 days before, and their middle half.
    public struct Usual: Codable, Equatable, Sendable {
        public var mean, low, high: Double

        public init(mean: Double, low: Double, high: Double) { (self.mean, self.low, self.high) = (mean, low, high) }
    }

    public struct Resting: Codable, Equatable, Sendable {
        public var day: String
        public var value: Double
        /// True when it is Apple's value for the day, as there was none from sleep.
        public var daily: Bool?

        public init(day: String, value: Double, daily: Bool? = nil) {
            (self.day, self.value, self.daily) = (day, value, daily)
        }
    }

    /// What the watch needs to move ATP through the day (`LiveReady`). A part with a field missing changes nothing.
    public struct Live: Codable, Equatable, Sendable {
        public struct Normal: Codable, Equatable, Sendable {
            public var mean, spread: Double

            public init(mean: Double, spread: Double) { (self.mean, self.spread) = (mean, spread) }
        }

        /// A reading of last night and the usual it is set against.
        public struct Reading: Codable, Equatable, Sendable {
            public var value, mean, spread: Double

            public init(value: Double, mean: Double, spread: Double) {
                (self.value, self.mean, self.spread) = (value, mean, spread)
            }
        }

        /// Heart rate variability (RMSSD, ms), heart rate asleep, breaths a minute, wrist temperature in degrees C and
        /// blood oxygen in percent.
        public struct Night: Codable, Equatable, Sendable {
            public var hrv, resting, breathing, wrist, oxygen: Reading?

            public init() {}
        }

        /// The new inputs (`LiveInputs`). The watch app's own switch says whether they count.
        public struct Inputs: Codable, Equatable, Sendable {
            /// The separate sleep score of last night, 0 to 100, his usual and the mean of the last nights.
            public var sleep, usualSleep, recentSleep: Double?
            /// Training of the last days against usual, in percent: -35 is 35% below.
            public var training: Double?
            /// Yesterday's active calories, kcal.
            public var active: Double?

            public init() {}
        }

        /// When he woke, milliseconds since 1970.
        public var wake: Double?
        /// The heart rates that Load is measured between today.
        public var resting, top: Double?
        /// Today's effort points so far, and what they were when he woke: those are in the night's readings already.
        public var points, pointsAtWake: Double?
        /// `pointsAtWake` on the Load curve. Only older watch apps count it.
        public var loadAtWake: Double?
        /// His usual Load and Sleep, and their means over the last days before `day`. Neither Load has the quick start.
        public var load, sleep, recentLoad, recentSleep: Double?
        /// The same of active calories, kcal.
        public var active, recentActive: Double?
        /// His usual heart rate at rest by day, the whole day as one. Only older watch apps count it.
        public var heart: Normal?
        /// His usual heart rate at rest for each hour of the clock: 24, nil for an hour with too few days.
        public var heartByHour: [Normal?]?
        /// His usual hours from waking to going to bed.
        public var hoursAwake: Double?
        /// His usual bedtime, in minutes from midnight of the day he wakes up on: below zero for before it.
        public var bedtime: Double?
        /// The name of the time zone that most of the nights behind `bedtime` were slept in.
        public var zone: String?
        /// His usual heart rate variability (RMSSD) by day, for each hour of the clock: 24, nil for an hour with too few
        /// days. The night's is `PackBody.rmssd`.
        public var hrvByHour: [Normal?]?
        /// Nil from a phone app before it sent this.
        public var night: Night?
        /// Nil from a phone app before it sent this.
        public var inputs: Inputs?

        public init() {}
    }

    /// The phone's date when this was worked out.
    public var day: String
    public var sleep, load: Score?
    /// The top of the scale that Load and the Load to aim for are on. Nil is 10, from a phone app before Load ran to 21.
    public var loadTop: Double?
    public var ready: Ready?
    public var learning: Bool?
    /// Why `day` has no Ready, when learning is not why: a `BodyScores.Why`.
    public var why: String?
    /// The readings of `day` that are far above usual.
    public var warnings: [BodyScores.Warning]?
    /// His usual heart rate variability (RMSSD).
    public var rmssd: Usual?
    public var resting: Resting?
    /// Only when `day` has a Ready. `day` stays yesterday past midnight until the new night is in (`LongDay`).
    public var live: Live?
    /// The ten readings of `day` against usual, as Today gets them (`docs/watch-sync.md`, "Today's readings in the
    /// pack"). Weight's `diff` is in his unit. Nil from an older phone app.
    public var numbers: [BodyScreen.Number]?
    /// The time that steps and burn were counted up to, milliseconds since 1970.
    public var counted: Double?
    /// True while Apple Health is not connected on the phone.
    public var off: Bool?

    public init(day: String) { self.day = day }

    /// What goes in a pack. `last` is the last one worked out, nil before the first. While there are no scores the watch is
    /// always told so, also with nothing worked out yet.
    public static func sent(
        _ last: PackBody?, scores: Bool, now: Date = .now, timeZone: TimeZone = .current
    ) -> PackBody? {
        scores ? last : (last ?? PackBody(day: Day.name(now, timeZone: timeZone))).withoutScores
    }

    /// The same without the scores, for while Apple Health is not connected.
    public var withoutScores: PackBody {
        var body = self
        (body.sleep, body.ready, body.load, body.learning, body.off) = (nil, nil, nil, nil, true)
        (body.why, body.warnings, body.loadTop, body.live) = (nil, nil, nil, nil)
        (body.numbers, body.counted) = (nil, nil)
        return body
    }

    /// The same without Today's readings, which change at every read of Apple Health. The ATP, Load and heart rate
    /// variability parts do not show them. The parts of Today's readings do, and `WatchModel.refresh` redraws those.
    public var withoutReadings: PackBody {
        var body = self
        (body.numbers, body.counted) = (nil, nil)
        return body
    }

    /// How far back a score is still sent.
    static let days = 7

    /// The one to send after `last`. While the readings are read again after an update that is `last` itself: what is
    /// kept of them may end before last night. With no `last` it is the one kept in the folder: an app that was started
    /// while the phone was locked could not read that. Throws while the phone is locked, and then the last one stands.
    public static func next(
        after last: PackBody?, folder: URL, now: Date = .now, calendar: Calendar
    ) throws -> PackBody {
        if let last = last ?? kept(in: folder), last.sleep != nil || last.ready != nil || last.load != nil,
            try BodyStore(folder: folder).updating()
        {
            return last
        }
        return try make(folder: folder, now: now, calendar: calendar)
    }

    /// From the files in `folder`, the one `fuel.json` is in. With no readings it holds only the day, which tells the watch
    /// that the phone was opened.
    public static func make(folder: URL, now: Date = .now, calendar: Calendar) throws -> PackBody {
        let settings = try ScoreSettings.bundled()
        let now = LongDay.now(folder: folder, now, calendar: calendar)
        let today = calendar.startOfDay(for: now)
        // The live ATP looks further back than the rest, which gets no more days than before.
        let back = max(settings.usual.days, settings.live.usual.days)
        let rows = try BodyScores.rows(
            folder: folder, from: BodyDays.add(-back, to: today, calendar), through: today,
            settings: settings, now: now, calendar: calendar)
        guard let first = rows.first else { return PackBody(day: HealthDays.key(today, calendar)) }
        let recent = Array(rows.suffix(settings.usual.days + 1))
        var body = make(recent, settings: settings) ?? PackBody(day: HealthDays.key(today, calendar))
        let store = BodyStore(folder: folder)
        let days = try store.days(from: first.k, through: body.day, calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        let readUntil = try store.readUntil()
        let readings = numbers(
            recent, days, log, asOf: BodyScreen.asOf(today, readUntil: readUntil, now: now, calendar), settings: settings)
        body.numbers = readings.contains { $0.value != nil } ? readings : nil
        body.counted = readUntil.map { min($0, now) }.flatMap {
            calendar.isDate($0, inSameDayAs: today) ? ($0.timeIntervalSince1970 * 1000).rounded() : nil
        }
        if rows.last?.ready != nil {
            body.live = LiveReady.usuals(
                rows, days, log,
                settings: settings, calendar: calendar)
        } else if body.why == BodyScores.Why.noSleep.rawValue {
            // The night may only be still to come: the watch then says no sleep was missed.
            let dates = (-settings.usual.days...0).map { BodyDays.add($0, to: today, calendar) }
            let known = Dictionary(
                try BodyStore(folder: folder).days(
                    from: HealthDays.key(dates[0], calendar), through: body.day, calendar: calendar, now: now)
                    .map { ($0.k, $0) }
            ) { first, _ in first }
            let records = dates.map { date in
                let k = HealthDays.key(date, calendar)
                return known[k] ?? BodyDays.Day(k: k)
            }
            if BodyScores.nightAhead(records, dates, now: now, settings.sleep, calendar) {
                body.why = BodyScores.Why.nightAhead.rawValue
            }
        }
        return body
    }

    /// `rows` are the 30 days before today, then today. Nil when none of them has a reading.
    static func make(_ rows: [BodyScores.Row], settings: ScoreSettings) -> PackBody? {
        guard let today = rows.last,
            rows.contains(where: { $0.sleep != nil || $0.load != nil || $0.hrv != nil || $0.resting != nil })
        else { return nil }
        var body = PackBody(day: today.k)
        let newest = rows.suffix(days).reversed()
        func score(_ reading: KeyPath<BodyScores.Row, Double?>) -> Score? {
            newest.lazy.compactMap { row in row[keyPath: reading].map { Score(day: row.k, value: $0) } }.first
        }
        (body.sleep, body.load) = (score(\.sleep), score(\.load))
        body.loadTop = settings.load.top
        body.ready = newest.first { $0.ready != nil }.flatMap { row in
            row.ready.map {
                Ready(
                    day: row.k, value: $0, band: row.band, from: row.loadFrom, to: row.loadTo,
                    trend: row.trend?.rawValue)
            }
        }
        body.learning = today.learning
        (body.why, body.warnings) = (today.why?.rawValue, today.warnings)
        body.resting = newest.first { $0.resting != nil }.flatMap { row in
            row.resting.map { Resting(day: row.k, value: $0, daily: row.restingDaily) }
        }
        let nights = rows.dropLast().compactMap(\.hrv).sorted()
        if nights.count >= settings.usual.leastNights, let mean = BodyScores.mean(nights) {
            func shown(_ value: Double) -> Double { (value * 10).rounded() / 10 }
            body.rmssd = Usual(
                mean: shown(mean), low: shown(BodyScreen.quantile(nights, 0.25)),
                high: shown(BodyScreen.quantile(nights, 0.75)))
        }
        return body
    }

    /// Today's readings of the last day in `rows`, which is not over. `rows` are that day and the `usual.days` before
    /// it, and `days` holds their records.
    static func numbers(
        _ rows: [BodyScores.Row], _ days: [BodyDays.Day], _ log: TrainingLog, asOf: DateComponents,
        settings: ScoreSettings
    ) -> [BodyScreen.Number] {
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        return BodyScreen.tiles(
            rows, records, log.weights, over: false, asOf: asOf, settings: settings
        ).map { tile in
            var number = tile.number
            if number.id == "weight", let value = number.value, let usual = number.usual {
                number.diff = weightDiff(value, usual, pounds: log.pounds)
            }
            return number
        }
    }

    /// Weight's distance from usual in his unit: each side turned into it and rounded to one decimal, as the page does
    /// for Today (`reading` in `page/today.js`).
    static func weightDiff(_ value: Double, _ usual: Double, pounds: Bool) -> Double {
        func shown(_ kg: Double) -> Double { ((pounds ? kg / BodyWeight.kgPerLb : kg) * 10).rounded() / 10 }
        return ((shown(value) - shown(usual)) * 10).rounded() / 10
    }

    // MARK: The last one sent

    static func file(_ folder: URL) -> URL { folder.appending(path: "Body").appending(path: "watch.json") }

    /// The last one worked out, for a pack that goes out before a new one is ready.
    public static func kept(in folder: URL) -> PackBody? {
        (try? Files.read(file(folder))).flatMap { $0 }.flatMap { try? JSONDecoder().decode(PackBody.self, from: $0) }
    }

    /// Beside the readings it comes from: out of backups, and closed while the phone is locked.
    /// With no readings there is no such folder, and nothing worth keeping.
    public func keep(in folder: URL) throws {
        guard FileManager.default.fileExists(atPath: Self.file(folder).deletingLastPathComponent().path) else { return }
        try JSONEncoder().encode(self).write(to: Self.file(folder), options: [.atomic, .completeFileProtection])
    }
}
