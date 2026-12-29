import Foundation

/// The Sleep page (`docs/today-pages.md`): what made the score of a day as points that add up to it, the night's
/// stages, why that many hours were needed and how the hours have moved. The parts and the need come from the code of
/// the score itself (`BodyScores`). The page draws it and works out none of it. The rules are in `docs/body.md`,
/// "What the Sleep page is given".
public enum BodySleep {
    /// One part of the score: the points it gave, of the points it could. Hours gives up to 100, and the other two only
    /// take away: theirs are 0 or below, of 0. Whole, and the points add up to the score.
    public struct Part: Codable, Equatable, Sendable {
        /// "hours", "onTime" or "inBed".
        public var id: String
        public var points, of: Double
    }

    /// Seconds in each stage. `other` is time asleep that was not told apart, and nil when all of it was.
    public struct Stages: Codable, Equatable, Sendable {
        public var deep, core, rem, awake: Double
        public var other: Double?
    }

    /// The hours needed and why, in whole minutes: `start`, `short` and `load` add up to `total`.
    public struct Need: Codable, Equatable, Sendable {
        public var total, start, short, load: Double
        /// How many of the last nights fell short, and how many count.
        public var shortNights, ofNights: Int
        /// The Load of the day before and the usual it is set against. Nil when not known.
        public var yesterday, usualLoad: Double?
        /// The limit on what is added, in minutes, when this night reached it.
        public var limit: Double?
    }

    /// The page (`index.html`) reads these exact field names. Nil is not known, never zero.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var k: String
        /// Today's Sleep, with its usual and the middle half of the last 30 days. All nil with no night.
        public var score, usual, diff, low, high: Double?
        /// While there is no usual, how many earlier nights are in and how many it takes.
        public var nights, nightsNeeded: Int?
        /// Seconds asleep and in bed.
        public var asleep, inBed: Double?
        /// Milliseconds since 1970.
        public var bed, wake: Double?
        /// The time zone the night was slept in, to write both by. Nil when not known.
        public var zone: String?
        /// The times the night is on time by, in minutes after midnight by the clock, and how far the night was from
        /// them: above zero is later.
        public var usualBed, usualWake, bedOff, wakeOff: Double?
        /// How many nights before this one it takes to be judged on time.
        public var onTimeNeeded: Int?
        public var parts: [Part]?
        /// Only when what recorded the night tells the stages apart.
        public var stages: Stages?
        public var need: Need?
        /// Where the need starts, in seconds: the line of the chart.
        public var line: Double?
        /// Hours asleep, in seconds. None of the three with no night in 6 months.
        public var week, month, half: BodyReading.Span?
        /// The mean score of the last 7 days against the usual, and of the last 30 against the 30 before.
        public var last7, last30: BodyScreen.Number?
        /// As in `BodyScreen.Reply`: true while the readings are read again after an update.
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
        // While an update has the readings read again, Today's numbers may be of a day before, or kept from before
        // the update. The page follows them.
        let screen = try BodyScreen.reply(folder: folder, day: day, now: now, calendar: calendar)
        var reply = Reply(ok: true, k: day)
        (reply.score, reply.asleep, reply.bed, reply.wake) = (screen.sleep, screen.asleep, screen.bed, screen.wake)
        reply.zone = screen.zone
        if let shown = HealthDays.start(of: screen.of ?? day, calendar: calendar) {
            do {
                let history = try worked(folder, shown, now: now, calendar)
                // Parts that add up to another number than Today's would say something else than Today.
                if history.score == screen.sleep, history.asleep == screen.asleep {
                    (reply, reply.k) = (history, day)
                }
            } catch is BodyStore.Outdated {}
        }
        (reply.updating, reply.nothing, reply.at, reply.of) = (true, screen.nothing, screen.at, screen.of)
        return reply
    }

    private static func worked(_ folder: URL, _ date: Date, now: Date, _ calendar: Calendar) throws -> Reply {
        let settings = try ScoreSettings.bundled()
        let store = BodyStore(folder: folder)
        let first = BodyReading.first(date, settings, calendar)
        let days = try store.days(
            from: HealthDays.key(BodyScores.first(for: first, settings, calendar), calendar),
            through: HealthDays.key(date, calendar), calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return reply(days, log, day: date, now: now, settings: settings, calendar: calendar)
    }

    /// `days` should go back to `BodyScores.first(for:)` of `BodyReading.first(_:)`.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, day date: Date, now: Date, settings: ScoreSettings,
        calendar: Calendar
    ) -> Reply {
        let day = calendar.startOfDay(for: date)
        let rows = BodyScores.rows(
            days, log, from: BodyReading.first(day, settings, calendar), through: day, settings: settings,
            calendar: calendar)
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        let end = rows.count - 1
        let row = rows[end]
        let over = day < calendar.startOfDay(for: now)
        let window = settings.usual.days

        var reply = Reply(ok: true, k: row.k)
        let past = rows[max(0, end - window)..<end].compactMap(\.sleep)
        let usual = BodyScreen.usual(past, settings.usual.leastNights)?.rounded()
        if let night = records[end].night, let score = row.sleep, let needed = row.needed {
            let dates = rows.map { HealthDays.start(of: $0.k, calendar: calendar) ?? day }
            let settling = BodyScores.settling(records, settings.sleep)
            let times = BodyScores.usualTimes(end, records, dates, settling, settings, calendar)
            let tile = BodyScreen.number("sleep", score, usual, settings)
            (reply.score, reply.usual, reply.diff) = (tile.value, tile.usual, tile.diff)
            if usual != nil {
                let range = BodyScreen.middleHalf(past)
                (reply.low, reply.high) = (range.low.rounded(), range.high.rounded())
            } else {
                (reply.nights, reply.nightsNeeded) = (past.count, settings.usual.leastNights)
            }
            (reply.asleep, reply.inBed) = (night.asleep, night.inBed)
            (reply.bed, reply.wake, reply.zone) = (night.bed, night.wake, night.zone)
            if let times {
                func clock(_ minutes: Double) -> Double {
                    let at = minutes.rounded().truncatingRemainder(dividingBy: 1440)
                    return at < 0 ? at + 1440 : at
                }
                (reply.usualBed, reply.usualWake) = (clock(times.bed), clock(times.wake))
                reply.bedOff = (BodyScores.clock(night.bed, of: night, day, calendar) - times.bed).rounded()
                reply.wakeOff = (BodyScores.clock(night.wake, of: night, day, calendar) - times.wake).rounded()
            } else {
                reply.onTimeNeeded = settling[end] ?? settings.sleep.onTimeLeastNights
            }
            let onTime = times.map {
                BodyScores.onTimeShare(night, $0, day: day, settings.sleep, calendar)
            }
            reply.parts = points(BodyScores.sleepParts(night, needed: needed, onTime: onTime, settings.sleep))
            reply.stages = stages(night)
            reply.need = need(BodyScores.needed(night: end, rows, records, settings), needed, rows, end, settings)
        }

        reply.line = settings.sleep.hoursNeeded * 3600
        let hours = BodyReading.Marks(id: "asleep", keys: rows.map(\.k), values: rows.map(\.asleep))
        let halfDays = settings.week.halfYearWeeks * 7
        if rows.suffix(halfDays).contains(where: { $0.asleep != nil }) {
            func span(_ kind: BodyWeek.Span, _ marks: [BodyReading.Mark]) -> BodyReading.Span {
                BodyReading.Span(
                    marks: marks, title: title(kind, marks, line: reply.line!, over: over, calendar: calendar))
            }
            reply.week = span(.week, hours.daily(7))
            reply.month = span(.month, hours.daily(settings.week.monthDays))
            reply.half = span(.half, hours.weekly(halfDays, settings.week.weekLeastDays))
        }
        (reply.last7, reply.last30) = BodyReading.lately(
            "sleep", rows.map(\.sleep), usual, daysSoFar: false, settings)
        return reply
    }

    /// The parts that are known as whole points which add up to the score. What the two others take is rounded down, and
    /// the points left go to the one that lost most by that.
    static func points(_ parts: BodyScores.SleepParts) -> [Part] {
        let gives = parts.hours * 100
        let takes = [("onTime", parts.offTimes), ("inBed", parts.awake)].compactMap { id, share in
            share.map { (id: id, points: gives * $0) }
        }
        let taken = whole(takes.map(\.points), adding: gives.rounded() - parts.score)
        return [Part(id: "hours", points: gives.rounded(), of: 100)]
            + zip(takes, taken).map { Part(id: $0.id, points: 0 - $1, of: 0) }
    }

    private static func whole(_ exact: [Double], adding total: Double) -> [Double] {
        // A hair under a whole number is that number.
        var whole = exact.map { ($0 + 1e-9).rounded(.down) }
        let left = max(0, Int(total - whole.reduce(0, +)))
        for i in exact.indices.sorted(by: { exact[$0] - whole[$0] > exact[$1] - whole[$1] }).prefix(left) {
            whole[i] += 1
        }
        return whole
    }

    private static func stages(_ night: BodyDays.Night) -> Stages? {
        guard night.core != nil || night.deep != nil || night.rem != nil else { return nil }
        let (deep, core, rem) = (night.deep ?? 0, night.core ?? 0, night.rem ?? 0)
        // Under a minute is rounding.
        let other = night.asleep - deep - core - rem
        return Stages(deep: deep, core: core, rem: rem, awake: night.awake ?? 0, other: other < 60 ? nil : other)
    }

    /// The need as it is shown: whole minutes that add up. `seconds` is the row's own.
    private static func need(
        _ need: BodyScores.Need, _ seconds: Double, _ rows: [BodyScores.Row], _ end: Int, _ all: ScoreSettings
    ) -> Need {
        let total = (seconds / 60).rounded()
        let start = (all.sleep.hoursNeeded * 60).rounded()
        // Rounding alone can leave a minute over, which is Load's only when Load added something. Under a second is noise.
        let short = need.fromLoad < 1 ? total - start : min((need.fromShort / 60).rounded(), total - start)
        func tenth(_ load: Double) -> Double { (load * 10).rounded() / 10 }
        let limit = all.sleep.mostExtraHours * 60
        return Need(
            total: total, start: start, short: short, load: total - start - short, shortNights: need.shortNights,
            ofNights: all.sleep.shortfallNights, yesterday: need.load, usualLoad: need.usualLoad.map(tenth),
            limit: total >= start + limit.rounded() ? limit.rounded() : nil)
    }

    /// One plain sentence about the hours of a span against where the need starts.
    static func title(
        _ span: BodyWeek.Span, _ marks: [BodyReading.Mark], line: Double, over: Bool, calendar: Calendar
    ) -> String {
        let known = marks.compactMap(\.value)
        // With no night, or none yet on the day shown, a reading's page says it the same way.
        if known.isEmpty || span == .week && marks.last?.value == nil {
            let finding = BodyReading.Finding(
                id: "asleep", usual: line, low: nil, high: nil, over: over, calendar: calendar)
            return finding.title(span, marks, thin: span == .half)
        }
        let under = known.count { $0 < line }
        let hours = String(format: "%d:%02d", Int(line) / 3600, Int(line) % 3600 / 60)
        let each = span == .half ? "week" : "night"
        let count = "\(known.count) \(each)\(known.count == 1 ? "" : "s")"
        let of = known.count == marks.count ? "\(over ? "these" : "the last") \(count)" : "\(count) with a reading"
        let on = span == .half ? "in" : "on"
        if under == 0 { return "\(hours) asleep or more \(on) each of \(of)." }
        if under == known.count { return "Under \(hours) asleep \(on) each of \(of)." }
        return "Under \(hours) asleep \(on) \(under) of \(of)."
    }
}
