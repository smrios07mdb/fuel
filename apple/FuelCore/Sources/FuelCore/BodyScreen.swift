import Foundation

/// One day of Today, worked out here so that the page works out none of it (`docs/body.md`): the three
/// scores, each reading against its usual, what made Ready, and tonight's bedtime.
public enum BodyScreen {
    /// One reading against its usual. Values are rounded as they are shown, so the difference adds up on screen.
    /// Heart rate variability is ms, wrist temperature degrees C, sleep seconds, weight kg.
    public struct Number: Codable, Equatable, Sendable {
        public var id: String
        public var value, usual: Double?
        /// Value less usual. 0 is "same". Nil when either is not known, and for weight, which the page shows in its own
        /// unit.
        public var diff: Double?
        /// "good" or "look". Nil when the difference means nothing either way.
        public var tone: String?
        /// The day a reading that is not taken daily was measured, when it is not this one.
        public var measured: String?
        /// The nights behind "Sleep on time".
        public var nights: Int?
        /// True when resting heart rate is Apple's value for the day, as there was none from sleep.
        public var daily: Bool?
    }

    /// One bar of Ready opened: last night against the usual Ready judges it by, and the middle half of the 30 days
    /// before.
    public struct Part: Codable, Equatable, Sendable {
        public var id: String
        public var value: Double
        public var usual, low, high: Double?
        /// What it added to Ready or took from it, in whole points.
        public var points: Double?
        /// True when resting heart rate is Apple's value for the day, as there was none from sleep.
        public var daily: Bool?
    }

    /// Minutes. `bed` and `wake` are after midnight by the clock.
    public struct Tonight: Codable, Equatable, Sendable {
        public var bed, wake: Double
        /// The sleep needed without the Load of the day the night follows, and what that Load adds to it. The day is
        /// this one, or after midnight and before the night is in (`why` is `nightAhead`) the one before.
        public var base, fromLoad: Double
        /// True when a usual Load is counted, because the day's own is under it so far or there is none.
        public var usualLoad: Bool?
    }

    /// The 7 days up to the day, for ATP opened, with what stands out in them.
    public struct Week: Codable, Equatable, Sendable {
        /// Oldest first, with `ready` and `band` only. The last one is the day.
        public var marks: [BodyWeek.Mark]
        public var title: String
    }

    /// The newest record of the live ATP the watch sent (`docs/watch-sync.md`, "Why ATP is what it is"), as the page shows
    /// it. Each part is its mark, nil when nothing in it is known.
    public struct Live: Codable, Equatable, Sendable {
        /// Milliseconds, and the watch's date then.
        public var at: Int64
        /// When the watch last found the number unchanged. Nil from an older watch app.
        public var checked: Int64?
        public var day: String
        public var value: Double
        public var band: String?
        public var activity, vitals, sleep: String?

        /// The word is this app's own for the number: a watch app from before the four ranges sends the morning's.
        init(_ record: ReadyRecord, _ settings: ScoreSettings) {
            (at, checked, day, value) = (record.at, record.checked, record.day, record.value)
            band = settings.liveWord(record.value / 10)
            (activity, vitals, sleep) = (record.activity.mark, record.vitals.mark, record.sleep.mark)
        }
    }

    /// Why today can still be without its ATP: Apple Health is being read, or the last read of it failed.
    public enum Waits: String, Codable, Sendable { case reading, failed }

    /// The page (`index.html`) reads these exact field names. Nil is not known, never zero.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var k: String
        /// False when Health has nothing for the day.
        public var readings = false
        public var sleep, ready, load: Double?
        public var band: String?
        public var loadFrom, loadTo: Double?
        public var readyUsual, readyDiff: Double?
        /// The Ready of a night where every reading is usual, which the points are counted from.
        public var usualNight: Double?
        /// True while there are too few nights to judge one by, with how many there are and how many it takes.
        public var learning: Bool?
        public var nights, nightsNeeded: Int?
        /// Why there is no Ready, when learning is not why, with the night's readings of heart rate variability and how
        /// many it takes.
        public var why: BodyScores.Why?
        public var hrvReadings, hrvNeeded: Int?
        /// Which way heart rate variability has gone over the last week.
        public var trend: BodyScores.Trend?
        /// Readings far above usual, which Ready leaves out.
        public var warnings: [BodyScores.Warning]?
        public var asleep, needed, bed, wake: Double?
        /// The time zone the night was slept in, to write `bed` and `wake` by. Nil when not known.
        public var zone: String?
        public var workouts: [BodyScores.Workout] = []
        public var numbers: [Number] = []
        public var parts: [Part] = []
        /// Only for the day that is not over.
        public var tonight: Tonight?
        /// The 7 days up to `k`, or up to `of`.
        public var week: Week?
        /// Only for today, and nil when the watch has sent none that is still kept. It is not kept with the rest: it is
        /// read again each time.
        public var live: Live?
        /// Only for today: the live number that counts, this iPhone's own or the watch's. It is read again each time too.
        /// Today and ATP opened show it (`page/today.js`).
        public var liveNow: LiveNumber?
        /// True while the readings are read again after an update. The scores are then the last ones: from when, in
        /// milliseconds, and their day when it is not `k`. With nothing to show `readings` is false.
        public var updating: Bool?
        /// True with `updating` when Health gave nothing to read again (`BodyStore.Progress`).
        public var nothing: Bool?
        /// With `updating`, when no update but a read of Apple Health is why (`shown`).
        public var waits: Waits?
        public var at: Double?
        public var of: String?
        /// The date that was asked for, when `k` is the day before and still goes on past midnight (`LongDay`).
        public var still: String?

        public static func failed(_ day: String) -> Reply { Reply(ok: false, k: day) }

        /// What Today shows of this answer. Until last night is in, today has nothing to show. While Apple Health is still
        /// being read, or could not be, that is not an empty day: the last scores stand in, marked with their day.
        public func shown(while waits: Waits?, folder: URL, now: Date = .now, calendar: Calendar) -> Reply {
            guard let waits, ok, updating != true else { return self }
            var reply = self
            if still != nil {
                // Yesterday goes on, and its scores stand while the new night may be on its way.
                reply.at = BodyScreen.kept(in: folder).flatMap { $0.k == k ? $0.at : nil }
                (reply.updating, reply.waits) = (true, waits)
                return reply
            }
            guard ready == nil, asleep == nil, k == HealthDays.key(now, calendar) else { return self }
            if let last = BodyScreen.kept(in: folder), last.ready != nil, last.k <= k {
                reply = last
                if last.k != k { (reply.k, reply.of, reply.tonight) = (k, last.k, nil) }
                (reply.live, reply.liveNow) = (live, liveNow)
            }
            (reply.updating, reply.waits) = (true, waits)
            return reply
        }

        /// Beside the readings it comes from, as `PackBody` is.
        fileprivate func keep(in folder: URL) throws {
            let file = BodyScreen.file(folder)
            guard FileManager.default.fileExists(atPath: file.deletingLastPathComponent().path) else { return }
            try JSONEncoder().encode(self).write(to: file, options: [.atomic, .completeFileProtection])
        }
    }

    /// What the page gets when it asks for `day`. For today's date that is the day before while it goes on past midnight,
    /// with `still`.
    public static func asked(folder: URL, day: String, now: Date = .now, calendar: Calendar) throws -> Reply {
        let time = LongDay.now(folder: folder, now, calendar: calendar)
        let going = HealthDays.key(time, calendar)
        guard day == HealthDays.key(now, calendar), going != day else {
            return try reply(folder: folder, day: day, now: time, calendar: calendar)
        }
        var reply = try reply(folder: folder, day: going, now: time, calendar: calendar)
        reply.still = day
        return reply
    }

    /// The day `day`, yyyy-MM-dd, from the files in `folder`, the one `fuel.json` is in. Today's is kept there too, for
    /// when an update leaves records that no score can be worked out from.
    public static func reply(folder: URL, day: String, now: Date = .now, calendar: Calendar) throws -> Reply {
        guard let date = HealthDays.start(of: day, calendar: calendar) else { return .failed(day) }
        var reply = try scored(folder, day: day, date: date, now: now, calendar: calendar)
        if reply.ok, calendar.isDate(date, inSameDayAs: now) {
            let settings = try ScoreSettings.bundled()
            let (watch, mine) = ReadyLog.both(in: folder)
            reply.live = watch.map { Live($0, settings) }
            reply.liveNow = LiveNumber.counts(
                mine: mine, watch: watch, day: reply.k, morning: reply.ready, settings: settings)
        }
        return reply
    }

    private static func scored(_ folder: URL, day: String, date: Date, now: Date, calendar: Calendar) throws -> Reply {
        let store = BodyStore(folder: folder)
        let read = try store.progress(calendar: calendar)
        let isToday = calendar.isDate(date, inSameDayAs: now)
        guard read?.updating == true else {
            let reply = try worked(folder, date, now: now, calendar)
            if isToday, reply.ready != nil || kept(in: folder)?.ready == nil {
                var last = reply
                last.at = read?.at
                // Only for later: what was worked out is shown all the same.
                try? last.keep(in: folder)
            }
            return reply
        }
        /// The last scores of today or a day before, marked with their time and day.
        func marked(_ last: Reply) -> Reply {
            var reply = last
            (reply.k, reply.updating, reply.at) = (day, true, last.at ?? read?.at)
            reply.nothing = read?.nothing
            if last.k != day { (reply.of, reply.tonight) = (last.k, nil) }
            return reply
        }
        let last = kept(in: folder).flatMap { $0.k == day || isToday && $0.k < day ? $0 : nil }
        do {
            let reply = try worked(folder, date, now: now, calendar)
            guard isToday, reply.ready == nil else { return marked(reply) }
            // The old records may end before last night.
            if let last, last.ready != nil { return marked(last) }
            let until = try store.readUntil() ?? now
            let before = try worked(folder, min(until, BodyDays.add(-1, to: date, calendar)), now: now, calendar)
            return marked(before.ready == nil ? reply : before)
        } catch is BodyStore.Outdated {
            return marked(last ?? Reply(ok: true, k: day))
        }
    }

    private static func worked(_ folder: URL, _ date: Date, now: Date, _ calendar: Calendar) throws -> Reply {
        let settings = try ScoreSettings.bundled()
        let from = BodyDays.add(-settings.usual.days, to: date, calendar)
        let store = BodyStore(folder: folder)
        let days = try store.days(
            from: HealthDays.key(BodyScores.first(for: from, settings, calendar), calendar),
            through: BodyScores.lastRecord(for: date, calendar), calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return try reply(
            days, log, day: date, readUntil: store.readUntil(), now: now, settings: settings, calendar: calendar,
            zones: store.zones(calendar, now: now))
    }

    fileprivate static func file(_ folder: URL) -> URL { folder.appending(path: "Body").appending(path: "today.json") }

    /// Nil with none, or one that cannot be read.
    static func kept(in folder: URL) -> Reply? {
        (try? Files.read(file(folder))).flatMap { $0 }.flatMap { try? JSONDecoder().decode(Reply.self, from: $0) }
    }

    /// `days` should go back to 30 days before `day` and then `BodyScores.first(for:)`. `readUntil` is up to when
    /// Health has been read.
    public static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, day date: Date, readUntil: Date?, now: Date,
        settings: ScoreSettings, calendar: Calendar
    ) -> Reply {
        reply(
            days, log, day: date, readUntil: readUntil, now: now, settings: settings, calendar: calendar,
            zones: DayZones(calendar))
    }

    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, day date: Date, readUntil: Date?, now: Date,
        settings: ScoreSettings, calendar: Calendar, zones: DayZones
    ) -> Reply {
        let day = calendar.startOfDay(for: date)
        let window = settings.usual.days
        let dates = (-window...0).map { calendar.startOfDay(for: BodyDays.add($0, to: day, calendar)) }
        let (rows, minutes) = BodyScores.counted(
            days, log, from: dates[0], through: day, settings: settings, calendar: calendar)
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = dates.map {
            let k = HealthDays.key($0, calendar)
            return known[k] ?? BodyDays.Day(k: k)
        }
        let row = rows[window]
        let record = records[window]
        let over = day < calendar.startOfDay(for: now)

        var reply = Reply(ok: true, k: row.k)
        reply.readings =
            record.night != nil || !record.naps.isEmpty || record.heart != nil || !record.workouts.isEmpty
            || [record.hrv, record.resting, record.breathing, record.wrist, record.steps, record.burn]
                .contains { $0 != nil }
        (reply.sleep, reply.ready, reply.load) = (row.sleep, row.ready, row.load)
        (reply.band, reply.loadFrom, reply.loadTo) = (row.band, row.loadFrom, row.loadTo)
        (reply.asleep, reply.needed, reply.bed, reply.wake) = (row.asleep, row.needed, row.bed, row.wake)
        reply.zone = row.zone
        reply.workouts = BodyLoad.joined(row.workouts, minutes)
        for i in reply.workouts.indices { reply.workouts[i].zone = reply.workouts[i].start.map(zones.zone(at:)) }
        reply.usualNight = (100 / (1 + exp(-settings.ready.curveStart))).rounded()
        if row.learning == true {
            reply.learning = true
            reply.nights = row.usualNights
            reply.nightsNeeded = settings.usual.leastNights
        }
        if let why = row.why {
            (reply.why, reply.hrvReadings, reply.hrvNeeded) = (why, row.hrvReadings, settings.ready.hrvLeastReadings)
        }
        let nightAhead = !over && BodyScores.nightAhead(records, dates, now: now, settings.sleep, calendar)
        if nightAhead { reply.why = .nightAhead }
        (reply.trend, reply.warnings) = (row.trend, row.warnings)
        reply.week = week(Array(rows[(window - 6)...window]), over: over, settings, calendar)

        reply.readyUsual = usual(rows[..<window].compactMap(\.ready), settings.usual.leastNights)?.rounded()
        if let ready = row.ready, let usually = reply.readyUsual { reply.readyDiff = ready - usually }

        func past(_ reading: KeyPath<BodyScores.Row, Double?>) -> [Double] {
            rows[..<window].compactMap { $0[keyPath: reading] }
        }
        reply.numbers = tiles(
            rows, records, log.weights, over: over, asOf: asOf(day, readUntil: readUntil, now: now, calendar),
            settings: settings
        ).map(\.number)
        let restings = BodyScores.restingBefore(window, in: rows, days: settings.usual.days).values

        // The bars of Ready opened. With no Ready there is none of its usual, and the plain mean stands in.
        func bar(_ id: String, _ value: Double?, _ values: [Double]) {
            guard let value else { return }
            var bar = Part(
                id: id, value: value, points: row.points?[id]?.rounded(), daily: id == "resting" ? row.restingDaily : nil)
            if let usually = row.usuals?[id] ?? usual(values, settings.usual.leastNights) {
                bar.usual = usually
                if !values.isEmpty {
                    (bar.low, bar.high) = middleHalf(values)
                }
            }
            reply.parts.append(bar)
        }
        bar("hrv", row.hrv, past(\.hrv))
        bar("resting", row.resting, restings)
        bar("sleep", row.sleep, past(\.sleep))
        bar("breathing", row.breathing, past(\.breathing))

        if !over, let wake = BodyScores.usualWake(records, dates, settings.sleep, calendar) {
            // Tonight is the night after this day, or after midnight the one that still ends it.
            // Today's Load is still growing, and the bedtime does not move with it until it is over the usual one.
            let needed = BodyScores.needed(
                night: nightAhead ? window : rows.count, rows, records, settings, soFar: !nightAhead)
            // Rounded as the two parts the page names, so that they add up to the bedtime.
            let forLoad = (needed.fromLoad / 60).rounded()
            let base = (needed.seconds / 60).rounded() - forLoad
            let bed = (wake.rounded() - base - forLoad).truncatingRemainder(dividingBy: 1440)
            reply.tonight = Tonight(
                bed: bed < 0 ? bed + 1440 : bed, wake: wake.rounded(), base: base, fromLoad: forLoad,
                usualLoad: needed.countsUsual ? true : nil)
        }
        return reply
    }

    /// The 7 days up to the day, and what stands out, by the week view's rules.
    private static func week(
        _ rows: [BodyScores.Row], over: Bool, _ settings: ScoreSettings, _ calendar: Calendar
    ) -> Week {
        // The title needs the Loads to say that ATP dipped after hard days. The page gets the marks without them.
        var marks = rows.map { BodyWeek.Mark(k: $0.k, ready: $0.ready, load: $0.load, band: $0.band) }
        let before = marks.dropLast().filter { $0.ready != nil }.count
        var title = BodyWeek.title(marks, .week, settings, calendar, endsToday: !over)
        if marks.last?.ready == nil, before > 0 {
            let days = before == marks.count - 1 ? "six days before" : "days before"
            title = "No \(BodyScores.name) \(over ? "that day" : "today"). The \(days) are below."
        }
        for i in marks.indices { marks[i].load = nil }
        return Week(marks: marks, title: title)
    }

    // MARK: One reading

    /// One tile, with the earlier readings its usual is the mean of and how many of them it takes. `BodyReading` takes
    /// the normal range of the page behind the tile from the same ones.
    struct Tile {
        var number: Number
        var past: [Double]
        var least: Int
    }

    /// The mean of the earlier readings, once there are enough of them.
    static func usual(_ values: [Double], _ least: Int) -> Double? {
        values.count < least ? nil : BodyScores.mean(values)
    }

    /// The normal range: from the lower to the upper quarter. `values` is not empty.
    static func middleHalf(_ values: [Double]) -> (low: Double, high: Double) {
        let sorted = values.sorted()
        return (quantile(sorted, 0.25), quantile(sorted, 0.75))
    }

    /// A reading as it is shown: whole, to one decimal, or to the minute for hours of sleep. Weight stays in kg as it
    /// is, for the page to turn into its own unit.
    static func shown(_ value: Double, _ id: String) -> Double {
        switch id {
        case "weight": value
        // Divided by ten, so that 14.1 is 14.1 and not 14.100000000000001.
        case "breathing", "wrist", "vo2max", "load": (value / 0.1).rounded() / 10
        case "asleep": (value / 60).rounded() * 60
        default: value.rounded()
        }
    }

    /// The chip: a value against what it is set against, both as shown, and whether that is worth a look.
    static func number(_ id: String, _ value: Double?, _ usually: Double?, _ settings: ScoreSettings) -> Number {
        var number = Number(id: id, value: value.map { shown($0, id) }, usual: usually.map { shown($0, id) })
        guard id != "weight", let value = number.value, let usually = number.usual else { return number }
        var diff = shown(value - usually, id)
        if diff == 0 || id == "breathing" && abs(diff) < settings.numbers.breathingSame { diff = 0 }
        number.diff = diff
        /// What more than usual means, and what less means.
        let (up, down): (String?, String?) =
            switch id {
            case "hrv", "steps", "onTime", "vo2max", "asleep": ("good", "look")
            case "resting": ("look", "good")
            case "breathing": ("look", "look")
            default: (nil, nil)
            }
        number.tone = diff > 0 ? up : diff < 0 ? down : nil
        if id == "wrist", diff > settings.warning.wristDegrees { number.tone = "look" }
        return number
    }

    /// The time of day that steps and burn are counted up to on a day that is not over: the last read of Health.
    static func asOf(_ day: Date, readUntil: Date?, now: Date, _ calendar: Calendar) -> DateComponents {
        let asOf = readUntil.map { min($0, now) } ?? now
        return calendar.dateComponents([.hour, .minute], from: calendar.isDate(asOf, inSameDayAs: day) ? asOf : now)
    }

    /// Every tile of the last day in `rows`. `rows` and `records` are that day and the `usual.days` before it.
    static func tiles(
        _ rows: [BodyScores.Row], _ records: [BodyDays.Day], _ weights: [String: Double], over: Bool,
        asOf time: DateComponents, settings: ScoreSettings
    ) -> [Tile] {
        let window = settings.usual.days
        let row = rows[window]
        let record = records[window]
        let least = settings.usual.leastNights
        func past(_ reading: KeyPath<BodyScores.Row, Double?>) -> [Double] {
            rows[..<window].compactMap { $0[keyPath: reading] }
        }
        func tile(_ id: String, _ value: Double?, _ values: [Double], _ least: Int = least) -> Tile {
            Tile(number: number(id, value, usual(values, least), settings), past: values, least: least)
        }

        // Steps and burn grow through the day. Until it is over, each day before counts what it had by the same time.
        let hour = time.hour ?? 0
        let part = Double(time.minute ?? 0) / 60
        func soFar(_ total: KeyPath<BodyDays.Day, Double?>, _ hours: KeyPath<BodyDays.Day, [Double]?>) -> [Double] {
            records[..<window].compactMap { record in
                if over { return record[keyPath: total] }
                guard let hours = record[keyPath: hours], hours.count == 24 else { return nil }
                return hours[..<hour].reduce(0, +) + hours[hour] * part
            }
        }

        let week = rows[(window - 6)...window].compactMap(\.onTime)
        var onTime = tile("onTime", row.onTime == nil ? nil : BodyScores.mean(week), past(\.onTime))
        if onTime.number.value != nil { onTime.number.nights = week.count }

        // VO2 max and weight are not taken every day, so two readings make a usual.
        let measured = records.lastIndex { $0.vo2max != nil }
        var vo2max = tile(
            "vo2max", measured.flatMap { records[$0].vo2max },
            measured.map { records[..<$0].compactMap(\.vo2max) } ?? [], 2)
        if let measured, measured != window { vo2max.number.measured = records[measured].k }

        let restings = BodyScores.restingBefore(window, in: rows, days: settings.usual.days).values
        var resting = tile("resting", row.resting, restings)
        resting.number.daily = row.restingDaily

        return [
            tile("hrv", row.hrv, past(\.hrv)),
            resting,
            tile("breathing", row.breathing, past(\.breathing)),
            tile("steps", record.steps, soFar(\.steps, \.stepsByHour)),
            onTime,
            tile("burn", record.burn, soFar(\.burn, \.burnByHour)),
            tile("wrist", row.wrist, past(\.wrist)),
            vo2max,
            tile("weight", weights[row.k], records[..<window].compactMap { weights[$0.k] }, 2),
            tile("asleep", row.asleep, past(\.asleep)),
        ]
    }

    /// Between two values, a straight line. `sorted` is not empty.
    static func quantile(_ sorted: [Double], _ part: Double) -> Double {
        let at = Double(sorted.count - 1) * part
        let low = Int(at)
        let high = min(low + 1, sorted.count - 1)
        return sorted[low] + (sorted[high] - sorted[low]) * (at - Double(low))
    }
}
