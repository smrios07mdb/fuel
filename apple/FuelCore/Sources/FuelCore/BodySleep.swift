import Foundation

/// The Sleep page (`docs/today-pages.md`): what made the score of a day as points that add up to it, the night's
/// stages, why that many hours were needed and how the hours have moved. The parts and the need come from the code of
/// the score itself (`BodyScores`). The page draws it and works out none of it. The rules are in `docs/body.md`,
/// "What the Sleep page is given".
public enum BodySleep {
    /// One part of the score: the points it gave, of the points it could. Hours gives up to 100, and the other two only
    /// take away: theirs are 0 or below, of 0. Whole, and the points add up to the score.
    public struct Part: Codable, Equatable, Sendable {
        /// "hours", "late" or "broken".
        public var id: String
        public var points, of: Double
    }

    /// What one part cost: the points the score would gain if that part alone were perfect. Whole. For the hours that
    /// is the score with all the hours needed, less the score. For the two others it is what the part took, as in
    /// `Part`. The costs need not add up to what is missing from 100.
    public struct Cost: Codable, Equatable, Sendable {
        /// "hours", "late", "early" or "broken". "early" is the part "late" on a night he fell asleep before his usual.
        public var id: String
        public var points: Double
    }

    /// Something of the night that is in no score, for under the costs.
    public struct Also: Codable, Equatable, Sendable {
        /// "heart": the heart took long to settle.
        public var id: String
        /// The minutes it took, and the minutes it usually takes.
        public var minutes, usual: Double
    }

    /// Seconds in each stage. `other` is time asleep that was not told apart, and nil when all of it was.
    public struct Stages: Codable, Equatable, Sendable {
        public var deep, core, rem, awake: Double
        public var other: Double?
    }

    /// Each stage's usual share of the whole bar of a night, in whole percents that add up to 100. A share is of all
    /// five: the stages, time asleep that was not told apart, and time awake.
    public struct StageUsual: Codable, Equatable, Sendable {
        public var deep, core, rem, awake, other: Double
        /// The stages whose share this night was well above, and well below, his own spread: "deep", "core", "rem",
        /// "awake" or "other".
        public var above, below: [String]
    }

    /// The hours needed and why, in whole minutes: the rest adds up to `total`.
    public struct Need: Codable, Equatable, Sendable {
        /// Where it starts, what the Load of the day before and the shortfall of the night before add. `naps` is what naps
        /// took off, zero or below.
        public var total, start, load, short, naps: Double
        /// What the lower or upper limit changed. Nil when it changed nothing.
        public var held: Double?
        /// The Load of the day before and the usual it is set against. Nil when not known.
        public var yesterday, usualLoad: Double?
        /// Why more was needed, when one thing stands out: "hard" for a hard day before, "short" for a short night
        /// before. Nil on an ordinary day.
        public var reason: String?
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
        /// Seconds awake between falling asleep and the last waking.
        public var awake: Double?
        /// When he fell asleep, milliseconds since 1970.
        public var fell: Double?
        /// Milliseconds since 1970.
        public var bed, wake: Double?
        /// The time zone the night was slept in, to write both by. Nil when not known.
        public var zone: String?
        /// When he usually falls asleep, in minutes after midnight by the clock, and how far the night was from it:
        /// above zero is later.
        public var usualBed, bedOff: Double?
        /// How many nights before this one it takes for that usual.
        public var onTimeNeeded: Int?
        public var parts: [Part]?
        /// What cost the most points, the largest first: only costs of `cost.leastPoints` or more, and `cost.mostRows`
        /// at most. Empty when nothing cost much, and nil with no score. The page has the words for each id.
        public var costs: [Cost]?
        /// What else to say of the night. Empty when there is nothing, and nil with no score.
        public var also: [Also]?
        /// Only when what recorded the night tells the stages apart.
        public var stages: Stages?
        /// The usual of the stages. Nil with no stages, and while too few nights before have them.
        public var usualStages: StageUsual?
        /// While there is no usual of the stages, how many earlier nights with stages are in and how many it takes.
        public var stageNights, stageNightsNeeded: Int?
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
            let usually = BodyScores.usualFellAsleep(end, records, dates, settling, settings, calendar)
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
            (reply.awake, reply.fell) = (BodyScores.awake(night), BodyScores.fellAsleep(night))
            if let usually {
                let at = usually.rounded().truncatingRemainder(dividingBy: 1440)
                reply.usualBed = at < 0 ? at + 1440 : at
                reply.bedOff = (BodyScores.clock(reply.fell!, of: night, day, calendar) - usually).rounded()
            } else {
                reply.onTimeNeeded = settling[end] ?? settings.sleep.late.leastNights
            }
            let parts = BodyScores.SleepParts(
                hours: night.asleep / needed, late: row.late, broken: row.broken, settings.sleep)
            reply.parts = points(parts)
            reply.costs = costs(parts, early: (reply.bedOff ?? 0) < 0, settings.sleep.cost)
            reply.also = heartSettle(end, records, dates, settings).map { [$0] } ?? []
            reply.stages = stages(night)
            if let own = reply.stages {
                let before = records[max(0, end - window)..<end].compactMap { $0.night.flatMap(stages) }
                reply.usualStages = stageUsual(of: own, before, settings)
                if reply.usualStages == nil {
                    (reply.stageNights, reply.stageNightsNeeded) = (before.count, settings.usual.leastNights)
                }
            }
            var needs = need(BodyScores.needed(night: end, rows, records, settings), needed, settings.sleep.need)
            needs.reason = reason(needs, settings)
            reply.need = needs
        }

        reply.line = settings.sleep.need.startMinutes * 60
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
        let takes = [("late", parts.late), ("broken", parts.broken)].compactMap { id, share in
            share.map { (id: id, points: gives * $0) }
        }
        let taken = whole(takes.map(\.points), adding: gives.rounded() - parts.score)
        return [Part(id: "hours", points: gives.rounded(), of: 100)]
            + zip(takes, taken).map { Part(id: $0.id, points: 0 - $1, of: 0) }
    }

    /// The costs worth a row, the largest first. On a tie: hours, then bedtime, then time awake.
    static func costs(_ parts: BodyScores.SleepParts, early: Bool, _ rules: ScoreSettings.Sleep.Cost) -> [Cost] {
        var rested = parts
        rested.hours = 1
        let took = points(parts).dropFirst().map {
            Cost(id: $0.id == "late" && early ? "early" : $0.id, points: 0 - $0.points)
        }
        let all = [Cost(id: "hours", points: rested.score - parts.score)] + took
        return all.enumerated().filter { $0.element.points >= rules.leastPoints }
            .sorted { ($1.element.points, $0.offset) < ($0.element.points, $1.offset) }
            .prefix(rules.mostRows).map(\.element)
    }

    /// Why more sleep was needed than where the need starts: a hard day before, or a night before that added enough.
    /// When both hold, the one that added more minutes, and the hard day on a tie. With no Load of the day before a
    /// usual one was counted, and that is no reason.
    static func reason(_ need: Need, _ settings: ScoreSettings) -> String? {
        guard need.total > need.start else { return nil }
        let hard = need.yesterday.map { $0 >= settings.week.hardLoad } ?? false
        let short = need.short >= settings.sleep.need.reasonShortMinutes
        if hard && short { return need.load >= need.short ? "hard" : "short" }
        return hard ? "hard" : short ? "short" : nil
    }

    /// The heart line: how long the heart took to settle, when that was well over his usual of the nights before.
    private static func heartSettle(
        _ end: Int, _ records: [BodyDays.Day], _ dates: [Date], _ settings: ScoreSettings
    ) -> Also? {
        let starts = BodyScores.bounds(records, dates).starts
        // The first night has no record of the evening before it.
        let before = (max(1, end - settings.usual.days)..<max(1, end)).compactMap {
            BodyScores.heartSettle($0, records, starts, settings)
        }
        let rules = settings.sleep.heartSettle
        guard end > 0, let took = BodyScores.heartSettle(end, records, starts, settings),
            let usual = BodyScores.spread(before, settings.usual.leastNights)
        else { return nil }
        let over = took - usual.mean.rounded()
        guard over >= rules.overMinutes, took - usual.mean >= rules.overSpreads * usual.spread else { return nil }
        return Also(id: "heart", minutes: took, usual: usual.mean.rounded())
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

    static let stageIds = ["deep", "core", "rem", "awake", "other"]

    /// Each stage's share of the whole bar, in percent, in the order of `stageIds`. Nil for a night of no length.
    static func shares(_ stages: Stages) -> [Double]? {
        let seconds = [stages.deep, stages.core, stages.rem, stages.awake, stages.other ?? 0]
        let all = seconds.reduce(0, +)
        return all > 0 ? seconds.map { $0 * 100 / all } : nil
    }

    /// The usual of the stages: the mean of each night's own shares over the nights `before`, which are the ones with
    /// stages in the days of the usual. So the usual shares add up to 100 too. Nil with too few such nights.
    /// A stage is well away when its share this night is `sleep.stages.spreads` of its own spread from that mean, and
    /// `leastPoints` percent of the bar or more.
    static func stageUsual(of night: Stages, _ before: [Stages], _ settings: ScoreSettings) -> StageUsual? {
        let past = before.compactMap(shares)
        guard past.count >= settings.usual.leastNights, let own = shares(night) else { return nil }
        let usual = stageIds.indices.compactMap { i in BodyScores.spread(past.map { $0[i] }, settings.usual.leastNights) }
        guard usual.count == stageIds.count else { return nil }
        let whole = percents(usual.map(\.mean))
        let rules = settings.sleep.stages
        func away(_ side: Double) -> [String] {
            stageIds.indices.filter { i in
                let off = (own[i] - usual[i].mean) * side
                return off >= rules.leastPoints && off >= rules.spreads * usual[i].spread
            }.map { stageIds[$0] }
        }
        return StageUsual(
            deep: whole[0], core: whole[1], rem: whole[2], awake: whole[3], other: whole[4], above: away(1),
            below: away(-1))
    }

    /// Shares as whole percents that add up to 100, as the page rounds the night's own: rounded down, and what is
    /// left goes to the ones that lost most, the first of them on a tie. One under half a percent gets none of it.
    static func percents(_ shares: [Double]) -> [Double] {
        // A hair under a whole number is that number.
        var whole = shares.map { ($0 + 1e-9).rounded(.down) }
        let order = shares.indices.filter { shares[$0] >= 0.5 }
            .sorted { (shares[$1] - whole[$1], $0) < (shares[$0] - whole[$0], $1) }
        let left = max(0, Int(100 - whole.reduce(0, +)))
        guard !order.isEmpty else { return whole }
        for i in 0..<left { whole[order[i % order.count]] += 1 }
        return whole
    }

    /// The need as it is shown: whole minutes that add up. `seconds` is the row's own.
    private static func need(_ need: BodyScores.Need, _ seconds: Double, _ rules: ScoreSettings.Sleep.Need) -> Need {
        let (total, start) = ((seconds / 60).rounded(), rules.startMinutes.rounded())
        var (load, short, naps) = ((need.fromLoad / 60).rounded(), (need.fromShort / 60).rounded(), -(need.naps / 60).rounded())
        var held: Double?
        let over = total - start - load - short - naps
        if total == rules.leastMinutes || total == rules.mostMinutes, over != 0 {
            held = over
        } else if short > 0 {
            // Rounding alone can leave a minute.
            short += over
        } else if naps < 0 {
            naps += over
        } else {
            load += over
        }
        func tenth(_ load: Double) -> Double { (load * 10).rounded() / 10 }
        return Need(
            total: total, start: start, load: load, short: short, naps: naps, held: held, yesterday: need.load,
            usualLoad: need.usualLoad.map(tenth))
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
