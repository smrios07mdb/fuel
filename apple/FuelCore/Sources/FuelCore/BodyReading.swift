import Foundation

/// The page behind one health tile (`docs/today-pages.md`): the reading of a day against its usual and its normal
/// range, over a week, a month and 6 months, with a finding for each. The page draws it and works out none of it. The
/// rules are in `docs/body.md`, "What a reading's page is given".
public enum BodyReading {
    /// One day, or in 6 months the mean of 7 days, of a calendar month for VO2 max. Nil is not known, never zero.
    public struct Mark: Codable, Equatable, Sendable {
        /// The day, or the first one of the mean.
        public var k: String
        /// The last one of the mean.
        public var to: String?
        public var value: Double?
        /// True for steps and burn of a day that is not over.
        public var soFar: Bool?
    }

    public struct Span: Codable, Equatable, Sendable {
        /// Oldest first. The last one is the day shown, or ends with it.
        public var marks: [Mark]
        public var title: String
    }

    public struct Earlier: Codable, Equatable, Sendable {
        public var k: String
        public var value: Double
    }

    /// A running total at a time of day, in minutes from midnight by the clock.
    public struct Point: Codable, Equatable, Sendable {
        public var at: Int
        public var value: Double
    }

    /// Steps and burn only: the day by the clock, from the hourly totals. Nothing finer is kept.
    public struct Clock: Codable, Equatable, Sendable {
        /// How far the day goes: the time of the last read of Health, or 1440 once it is over.
        public var upTo: Int
        /// The day shown, from midnight: at the end of each full hour, and last its number at `upTo`. Nil with none.
        public var line: [Point]?
        /// A usual day at the end of each hour, 25 values from midnight to midnight: the mean of what the days before
        /// had by then. The last one is the usual of a full day. Nil while there are too few days.
        public var usual: [Double]?
    }

    /// The page (`index.html`) reads these exact field names. Units are those of `BodyScreen.Number`.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        /// The reading, by the id of its tile, and the day.
        public var id, k: String
        /// The tile itself: its number, usual and chip.
        public var now: BodyScreen.Number?
        /// The normal range, the middle half of the last 30 days. For wrist temperature, half a degree either side of
        /// the usual, where Today never shows a notice. Below it there is none either. VO2 max and weight have none.
        public var low, high: Double?
        /// Steps and burn only: the usual of a full day, which `low`, `high` and the chart are about. The tile's is by
        /// the same time of day.
        public var full: Double?
        /// Burn only: the day's kcal at rest and from moving, which add up to the tile's number.
        public var rest, moving: Double?
        /// Steps and burn only.
        public var clock: Clock?
        /// While there is no usual, how many earlier readings are in and how many it takes.
        public var nights, nightsNeeded: Int?
        /// None of the three for weight, nor for a reading with nothing in 6 months. VO2 max has no week.
        public var week, month, half: Span?
        /// The last 7 days against the usual. For sleep on time, whose number is already those 7, the last night.
        public var last7: BodyScreen.Number?
        /// The last 30 days against the 30 before, which stand in `usual`.
        public var last30: BodyScreen.Number?
        /// VO2 max only: how many readings the 6 months hold, and the one before the tile's.
        public var count: Int?
        public var before: Earlier?
        /// As in `BodyScreen.Reply`: true while the readings are read again after an update. `now` is then the tile
        /// Today shows, from the last scores: from when, in milliseconds, and their day when it is not `k`, which the
        /// marks end with. `nothing` is true when Health gave nothing to read again.
        public var updating: Bool?
        public var nothing: Bool?
        public var at: Double?
        public var of: String?

        public static func failed(_ id: String, _ day: String) -> Reply { Reply(ok: false, id: id, k: day) }
    }

    static let ids = [
        "hrv", "resting", "breathing", "steps", "onTime", "burn", "wrist", "vo2max", "weight", "asleep",
    ]

    /// The reading `id` for the day `day`, yyyy-MM-dd, from the files in `folder`, the one `fuel.json` is in.
    public static func reply(folder: URL, id: String, day: String, now: Date = .now, calendar: Calendar) throws -> Reply {
        guard ids.contains(id), let date = HealthDays.start(of: day, calendar: calendar) else { return .failed(id, day) }
        guard try BodyStore(folder: folder).progress(calendar: calendar)?.updating == true else {
            return try worked(folder, id, date, now: now, calendar)
        }
        // While an update has the readings read again, Today's tiles may be of a day before, or kept from before the
        // update. The page follows them.
        let screen = try BodyScreen.reply(folder: folder, day: day, now: now, calendar: calendar)
        let tile = screen.numbers.first { $0.id == id }
        var reply = Reply(ok: true, id: id, k: day)
        if let shown = HealthDays.start(of: screen.of ?? day, calendar: calendar) {
            do {
                let history = try worked(folder, id, shown, now: now, calendar)
                // A chart that ends in another number than the tile's would say something else than Today.
                if history.now == tile { (reply, reply.k) = (history, day) }
            } catch is BodyStore.Outdated {}
        }
        reply.now = tile
        (reply.updating, reply.nothing, reply.at, reply.of) = (true, screen.nothing, screen.at, screen.of)
        return reply
    }

    /// The reading of `date` from the records.
    private static func worked(
        _ folder: URL, _ id: String, _ date: Date, now: Date, _ calendar: Calendar
    ) throws -> Reply {
        let settings = try ScoreSettings.bundled()
        let store = BodyStore(folder: folder)
        let days = try store.days(
            from: HealthDays.key(BodyScores.first(for: first(date, settings, calendar), settings, calendar), calendar),
            through: HealthDays.key(date, calendar), calendar: calendar, now: now)
        let log = try Files.read(folder.appending(path: FileStore.dataFile)).map(TrainingLog.init) ?? TrainingLog()
        return try reply(
            days, log, id: id, day: date, readUntil: store.readUntil(), now: now, settings: settings,
            calendar: calendar)
    }

    /// The first day of the 6th calendar month up to `day`, for VO2 max.
    private static func firstMonth(_ day: Date, _ calendar: Calendar) -> Date {
        let month = calendar.dateInterval(of: .month, for: day)?.start ?? day
        return calendar.startOfDay(for: calendar.date(byAdding: .month, value: -5, to: month) ?? month)
    }

    /// The first day a reading is needed for: the first one drawn, or the first of the 30 before the last 30.
    static func first(_ day: Date, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        let back = max(settings.week.halfYearWeeks * 7, 2 * settings.week.monthDays + 1) - 1
        return min(
            calendar.startOfDay(for: BodyDays.add(-back, to: day, calendar)), firstMonth(day, calendar))
    }

    /// `days` should go back to `BodyScores.first(for:)` of `first(_:)`. `readUntil` is up to when Health has been
    /// read.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, id: String, day date: Date, readUntil: Date?, now: Date,
        settings: ScoreSettings, calendar: Calendar
    ) -> Reply {
        let day = calendar.startOfDay(for: date)
        guard ids.contains(id) else { return .failed(id, HealthDays.key(day, calendar)) }
        let rows = BodyScores.rows(
            days, log, from: first(day, settings, calendar), through: day, settings: settings, calendar: calendar)
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        let window = settings.usual.days
        let recent = Array(rows.suffix(window + 1))
        let over = day < calendar.startOfDay(for: now)
        let time = BodyScreen.asOf(day, readUntil: readUntil, now: now, calendar)
        // The very tile of Today, so that the two cannot say different things.
        let tile = BodyScreen.tiles(
            recent, Array(records.suffix(window + 1)), log.weights, over: over, asOf: time, settings: settings
        ).first { $0.number.id == id }!

        let end = rows.count - 1
        var reply = Reply(ok: true, id: id, k: rows[end].k)
        reply.now = tile.number
        if id == "burn", let total = tile.number.value, let active = records[end].active.map({ $0.rounded() }),
            active <= total
        {
            (reply.rest, reply.moving) = (total - active, active)
        }
        let grows = id == "steps" || id == "burn"
        let daysSoFar = grows && !over
        if grows {
            reply.clock = clock(
                Array(records.suffix(window + 1)), id: id, upTo: over ? 1440 : (time.hour ?? 0) * 60 + (time.minute ?? 0),
                least: tile.least, hasUsual: tile.number.usual != nil)
        }

        let values: [Double?]
        switch id {
        case "hrv": values = rows.map(\.hrv)
        case "resting":
            // Apple's value for the day runs higher than one from sleep, so one chart never has both.
            let daily = BodyScores.restingBefore(window, in: recent, days: window).daily
            values = rows.map { daily ? $0.restingOfDay : $0.restingDaily == true ? nil : $0.resting }
        case "breathing": values = rows.map(\.breathing)
        case "wrist": values = rows.map(\.wrist)
        case "onTime": values = rows.map(\.onTime)
        case "asleep": values = rows.map(\.asleep)
        case "steps": values = records.map(\.steps)
        case "burn": values = records.map(\.burn)
        case "vo2max": values = records.map(\.vo2max)
        default: values = rows.map { log.weights[$0.k] }
        }

        /// The values of `from` to `to` days before the day shown, without the gaps.
        func stretch(_ from: Int, _ to: Int) -> [Double] {
            values[max(0, end - from)...max(0, end - to)].compactMap { $0 }
        }
        func shown(_ value: Double) -> Double { BodyScreen.shown(value, id) }

        // What the chart and the range are set against: the tile's usual, or for steps and burn that of full days.
        var usual = tile.number.usual
        var past = tile.past
        if grows {
            past = stretch(window, 1)
            usual = BodyScreen.usual(past, tile.least).map(shown)
            reply.full = usual
        }
        if tile.number.usual == nil { (reply.nights, reply.nightsNeeded) = (tile.past.count, tile.least) }
        if id == "wrist", let usual {
            let notice = settings.warning.wristDegrees
            (reply.low, reply.high) = (shown(usual - notice), shown(usual + notice))
        } else if id != "vo2max", id != "weight", usual != nil {
            let range = BodyScreen.middleHalf(past)
            (reply.low, reply.high) = (shown(range.low), shown(range.high))
        }

        // Weight has no chart: Progress draws it.
        if id == "weight" { return reply }

        if id == "vo2max" {
            let measured = tile.number.measured ?? reply.k
            let start = HealthDays.key(firstMonth(day, calendar), calendar)
            let readings = rows.indices.compactMap { i in
                rows[i].k < start ? nil : values[i].map { Earlier(k: rows[i].k, value: shown($0)) }
            }
            reply.count = readings.count
            reply.before = readings.last { tile.number.value == nil || $0.k < measured }
        } else {
            (reply.last7, reply.last30) = lately(id, values, usual, daysSoFar: daysSoFar, settings)
            // Sleep on time's number is already the last 7 nights.
            if id == "onTime" { reply.last7 = values[end].map { BodyScreen.number(id, $0, usual, settings) } }
        }

        let halfDays = settings.week.halfYearWeeks * 7
        let firstDrawn = id == "vo2max" ? HealthDays.key(firstMonth(day, calendar), calendar) : rows[end - halfDays + 1].k
        guard rows.indices.contains(where: { rows[$0].k >= firstDrawn && values[$0] != nil }) else { return reply }

        let marks = Marks(id: id, keys: rows.map(\.k), values: values, daysSoFar: daysSoFar)
        let half: [Mark]
        if id == "vo2max" {
            let months = Dictionary(grouping: rows.indices.filter { rows[$0].k >= firstDrawn }) { rows[$0].k.prefix(7) }
            half = months.keys.sorted().map { marks.mean(months[$0]!, 1) }
        } else {
            half = marks.weekly(halfDays, settings.week.weekLeastDays)
        }

        let finding = Finding(
            id: id, usual: usual, low: reply.low, high: reply.high, over: over, calendar: calendar)
        func span(_ kind: BodyWeek.Span, _ marks: [Mark], thin: Bool = false) -> Span {
            Span(marks: marks, title: finding.title(kind, marks, thin: thin))
        }
        if id != "vo2max" { reply.week = span(.week, marks.daily(7)) }
        reply.month = span(.month, marks.daily(settings.week.monthDays))
        // A week with too few readings has no mean, so there can be readings and no mark.
        let full = rows.count - halfDays..<rows.count - (daysSoFar ? 1 : 0)
        reply.half = span(.half, half, thin: full.contains { values[$0] != nil })
        return reply
    }

    // MARK: Marks and means, which the Sleep page uses too

    /// The marks of a chart: one value a day, oldest first, by the days `keys`. The last one is the day shown.
    struct Marks {
        var id: String
        var keys: [String]
        var values: [Double?]
        /// True for steps and burn of a day that is not over.
        var daysSoFar = false

        func daily(_ count: Int) -> [Mark] {
            (keys.count - count..<keys.count).map { i in
                Mark(
                    k: keys[i], value: values[i].map { BodyScreen.shown($0, id) },
                    soFar: daysSoFar && i == keys.count - 1 ? true : nil)
            }
        }

        /// The mean of some days, once there are `least` of them. A day that is not over is in no mean.
        func mean(_ some: [Int], _ least: Int) -> Mark {
            let full = some.compactMap { daysSoFar && $0 == keys.count - 1 ? nil : values[$0] }
            return Mark(
                k: keys[some[0]], to: keys[some.last!],
                value: BodyScreen.usual(full, least).map { BodyScreen.shown($0, id) })
        }

        /// The mean of each 7 days of the last `days`.
        func weekly(_ days: Int, _ least: Int) -> [Mark] {
            stride(from: keys.count - days, to: keys.count, by: 7).map { mean(Array($0..<$0 + 7), least) }
        }
    }

    /// The last 7 days against `usual`, and the last 30 against the 30 before them. `values` ends with the day shown.
    /// Of a day that is not over, steps and burn have only the full days.
    static func lately(
        _ id: String, _ values: [Double?], _ usual: Double?, daysSoFar: Bool, _ settings: ScoreSettings
    ) -> (last7: BodyScreen.Number?, last30: BodyScreen.Number?) {
        let end = values.count - 1
        /// The values of `from` to `to` days before the day shown, without the gaps.
        func stretch(_ from: Int, _ to: Int) -> [Double] {
            values[max(0, end - from)...max(0, end - to)].compactMap { $0 }
        }
        let (month, skip) = (settings.week.monthDays, daysSoFar ? 1 : 0)
        let least = settings.usual.leastNights
        return (
            BodyScreen.usual(stretch(6, skip), settings.week.weekLeastDays)
                .map { BodyScreen.number(id, $0, usual, settings) },
            BodyScreen.usual(stretch(month - 1 + skip, skip), least).map {
                BodyScreen.number(
                    id, $0, BodyScreen.usual(stretch(2 * month - 1 + skip, month + skip), least), settings)
            })
    }

    // MARK: By the clock

    /// The running total of the last day in `records` and of a usual one among those before it. A day counts only with
    /// its total and all its hours. `hasUsual` is false when the tile has no usual: then there is no usual line either.
    static func clock(
        _ records: [BodyDays.Day], id: String, upTo: Int, least: Int, hasUsual: Bool
    ) -> Clock {
        let steps = id == "steps"
        func day(_ record: BodyDays.Day) -> (total: Double, hours: [Double])? {
            guard let total = steps ? record.steps : record.burn,
                let hours = steps ? record.stepsByHour : record.burnByHour, hours.count == 24
            else { return nil }
            return (total, hours)
        }
        var clock = Clock(upTo: upTo)
        if let shown = records.last.flatMap(day) {
            var points = [Point(at: 0, value: 0)]
            var sum = 0.0
            for hour in 0..<24 where (hour + 1) * 60 < upTo {
                sum += shown.hours[hour]
                // Each hour is rounded by itself, so their sum can pass the total by a little. The line never does.
                points.append(Point(at: (hour + 1) * 60, value: min(sum, shown.total).rounded()))
            }
            points.append(Point(at: upTo, value: shown.total.rounded()))
            clock.line = points
        }
        let before = records.dropLast().compactMap(day)
        if hasUsual, before.count >= least {
            clock.usual = (0...24).map { hour in
                // A full day is its total, so that the line ends at the usual full day.
                let reached = before.map { hour == 24 ? $0.total : $0.hours[..<hour].reduce(0, +) }
                return (reached.reduce(0, +) / Double(reached.count)).rounded()
            }
        }
        return clock
    }

    // MARK: The title

    /// One plain sentence about the marks of a span, the first rule that fits.
    struct Finding {
        var id: String
        var usual, low, high: Double?
        var over: Bool
        var calendar: Calendar

        /// The side of the usual that is good. Nil when it is near it, or neither.
        private var goodAbove: Bool? {
            switch id {
            case "hrv", "onTime", "asleep", "steps": true
            case "resting": false
            default: nil
            }
        }

        /// `thin` is true when the span has readings, which counts only when they are too few for any mark.
        func title(_ span: BodyWeek.Span, _ marks: [Mark], thin: Bool = false) -> String {
            // A day that is not over says nothing yet.
            let known = marks.enumerated().compactMap { i, mark in
                mark.soFar == true ? nil : mark.value.map { (at: i, value: $0) }
            }
            let these =
                switch span {
                case .week: "these 7 days"
                case .month: "these 30 days"
                case .half: "these 6 months"
                }
            guard let first = known.first, let latest = known.last else {
                if thin { return "Too few \(id == "steps" || id == "burn" ? "days" : "nights") for a weekly mean yet." }
                return id == "steps" || id == "burn" ? "No full day in \(these) yet." : "No reading in \(these)."
            }

            if id == "vo2max" {
                guard known.count > 1 else { return "One reading in \(these)." }
                let change = BodyScreen.shown(latest.value - first.value, id)
                let since = BodyWeek.date(marks[first.at].k, span == .half ? "MMMM" : "MMM d", calendar)
                if change == 0 { return "Level since \(since), at \(number(latest.value))." }
                return "\(change > 0 ? "Up" : "Down") \(number(abs(change))) since \(since)."
            }

            guard let usual else {
                // Many marks and no usual: they are older than the 30 days a usual comes from.
                if known.count > 7 { return "No usual yet. Too few of the last 30 days have a reading." }
                let noun = id == "steps" || id == "burn" ? "day" : "night"
                let each = span == .half ? "week" : noun
                return "\(capital(BodyWeek.word(known.count))) \(each)\(known.count == 1 ? "" : "s") so far."
            }

            if span == .week, marks.last?.value == nil {
                let before = marks.count - 1
                let all = BodyWeek.word(before)
                let shown = known.count == before ? "The \(all)" : "\(capital(BodyWeek.word(known.count))) of the \(all)"
                let noun = id == "asleep" ? "nights" : "days"
                let lead = id == "asleep" ? "No night to add." : over ? "No reading that day." : "No reading today."
                return "\(lead) \(shown) \(noun) before \(known.count == 1 ? "is" : "are") below."
            }

            if id == "steps" {
                let under = known.count { $0.value < usual }
                let each = span == .half ? "week" : "day"
                let of = "\(known.count) \(each)\(known.count == 1 ? "" : "s")"
                let on = span == .half ? "in" : "on"
                // With a gap, the ones that are counted are not the last ones.
                if known.count < marks.count(where: { $0.soFar != true }) {
                    return under == 0
                        ? "No \(each) under your usual among the \(of) with a reading."
                        : "Under your usual \(on) \(under) of \(of) with a reading."
                }
                let last = over ? "these" : "the last"
                return under == 0
                    ? "No \(each) under your usual in \(last) \(of)."
                    : "Under your usual \(on) \(under) of \(last) \(of)."
            }

            if span != .week, let moved = trend(marks, known.map { (at: $0.at, value: $0.value) }) { return moved }

            // Burn has no good side and nothing unusual to point at, so it names the most.
            if id == "burn" {
                let most = known.max { $0.value < $1.value }!
                return "Highest \(when(span, marks, most.at)), at \(amount(most.value))."
            }

            let low = low ?? usual
            let high = high ?? usual
            let outside = known.filter { $0.value < low || $0.value > high }
            guard !outside.isEmpty else {
                let least = known.map(\.value).min()!
                let most = known.map(\.value).max()!
                let time =
                    switch span {
                    case .week: "all week"
                    case .month: "all month"
                    case .half: "over 6 months"
                    }
                if least == most { return "Level \(time), at \(amount(most))." }
                // The unit once, at the end. A percent goes with each.
                return "Level \(time), between \(id == "onTime" ? amount(least) : number(least)) and \(amount(most))."
            }

            // The usual is a mean and the range the middle half, so a few far nights can put the usual outside the range.
            if span == .week, let goodAbove {
                let bad = outside.filter {
                    goodAbove ? $0.value < min(low, usual) : $0.value > max(high, usual)
                }
                let worst = goodAbove ? bad.min { $0.value < $1.value } : bad.max { $0.value < $1.value }
                if let worst, worst.at != latest.at, goodAbove ? latest.value >= usual : latest.value <= usual {
                    let after = "after a \(goodAbove ? "low" : "high") of"
                    let day = when(span, marks, worst.at)
                    if !goodAbove {
                        return "Back down to \(amount(latest.value)) \(after) \(number(worst.value)) \(day)."
                    }
                    let back = latest.value > usual ? "above" : "to"
                    return "Back \(back) your usual \(after) \(amount(worst.value)) \(day)."
                }
            }

            // The true highest or lowest, and of the two the one further from the usual.
            let highest = outside.filter { $0.value > high }.max { $0.value < $1.value }
            let lowest = outside.filter { $0.value < low }.min { $0.value < $1.value }
            let far = [highest, lowest].compactMap { $0 }.max { abs($0.value - usual) < abs($1.value - usual) }!
            let which = far.value > high ? "Highest" : id == "onTime" ? "Furthest off" : "Lowest"
            return "\(which) \(when(span, marks, far.at)), at \(amount(far.value))."
        }

        /// The first third against the last third, each of 3 marks or more, apart by half the normal range or more.
        private func trend(_ marks: [Mark], _ known: [(at: Int, value: Double)]) -> String? {
            let part = max(3, known.count / 3)
            guard known.count >= 2 * part, let low, let high,
                let first = BodyScores.mean(known.prefix(part).map(\.value)).map({ BodyScreen.shown($0, id) }),
                let last = BodyScores.mean(known.suffix(part).map(\.value)).map({ BodyScreen.shown($0, id) }),
                first != last, abs(last - first) >= (high - low) / 2
            else { return nil }
            let from = id == "onTime" ? amount(first) : number(first)
            let since = BodyWeek.date(marks[known[0].at].k, "MMM d", calendar)
            return "\(last > first ? "Up" : "Down") from about \(from) to about \(amount(last)) since \(since)."
        }

        private func when(_ span: BodyWeek.Span, _ marks: [Mark], _ i: Int) -> String {
            let latest = i == marks.count - 1
            switch span {
            case .week:
                return latest && !over ? "today" : "on \(BodyWeek.date(marks[i].k, "EEEE", calendar))"
            case .month:
                return latest && !over ? "today" : "on \(BodyWeek.date(marks[i].k, "MMM d", calendar))"
            case .half:
                return latest && !over ? "this week" : "in the week of \(BodyWeek.date(marks[i].k, "MMM d", calendar))"
            }
        }

        private func capital(_ word: String) -> String { word.prefix(1).uppercased() + word.dropFirst() }

        /// A value without its unit: 14.0, 3,050, or 6:18 for hours of sleep.
        private func number(_ value: Double) -> String {
            switch id {
            case "breathing", "wrist", "vo2max": String(format: "%.1f", value)
            case "asleep": String(format: "%d:%02d", Int(value) / 3600, Int(value) % 3600 / 60)
            default: Int(value.rounded()).formatted(.number.locale(Locale(identifier: "en_US")))
            }
        }

        private func amount(_ value: Double) -> String {
            let unit =
                switch id {
                case "hrv": " ms"
                case "resting": " bpm"
                case "onTime": "%"
                case "steps": " steps"
                case "burn": " kcal"
                case "wrist": " °C"
                default: ""
                }
            return number(value) + unit
        }
    }
}
