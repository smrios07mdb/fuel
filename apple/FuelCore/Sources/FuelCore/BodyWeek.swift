import Foundation

/// The week view behind Today (`docs/body.md`): Ready and Load over a week, a month or 6 months, one sentence
/// that says what stands out, and what helps or hurts. The page draws it and works out none of it.
public enum BodyWeek {
    public enum Span: String, Codable, Sendable { case week, month, half }

    /// One day, or in 6 months the mean of 7 days. Nil is not known, never zero.
    public struct Mark: Codable, Equatable, Sendable {
        /// The day, or the first of the 7.
        public var k: String
        /// The last of the 7.
        public var to: String?
        public var ready, load: Double?
        public var band: String?
        /// True for a day with a workout done in mTOR.
        public var lift: Bool?
    }

    /// The page (`index.html`) reads these exact field names.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var span: String
        /// Oldest first. The last one is today, or the 7 days up to it.
        public var marks: [Mark] = []
        public var title: String?
        public var habits: BodyHabits.Reply?

        public static func failed(_ span: String) -> Reply { Reply(ok: false, span: span) }
    }

    /// Up to today, from the files in `folder`, the one `fuel.json` is in.
    public static func reply(folder: URL, span: String, now: Date = .now, calendar: Calendar) throws -> Reply {
        guard let span = Span(rawValue: span) else { return .failed(span) }
        let settings = try ScoreSettings.bundled()
        let from = BodyScores.first(for: first(span, now, settings, calendar), settings, calendar)
        let store = BodyStore(folder: folder)
        let days = try store.days(
            from: HealthDays.key(from, calendar), through: HealthDays.key(now, calendar), calendar: calendar, now: now)
        let data = try Files.read(folder.appending(path: FileStore.dataFile))
        return try reply(
            days, data.map(TrainingLog.init) ?? TrainingLog(),
            data.map { try HabitLog($0, groups: settings.habits.muscleGroups) } ?? HabitLog(), span: span,
            now: now, settings: settings, calendar: calendar, zones: store.zones(calendar, now: now))
    }

    /// The first day a score is needed for: the first one drawn, or the first one looked at for the habits.
    private static func first(_ span: Span, _ now: Date, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        let back = max(count(span, settings) - 1, settings.habits.days)
        return calendar.startOfDay(for: BodyDays.add(-back, to: calendar.startOfDay(for: now), calendar))
    }

    private static func count(_ span: Span, _ settings: ScoreSettings) -> Int {
        switch span {
        case .week: 7
        case .month: settings.week.monthDays
        case .half: settings.week.halfYearWeeks * 7
        }
    }

    /// `days` should go back to `BodyScores.first(for:)` of the first day needed. With no `zones` he was always where
    /// `calendar` is.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, _ habitLog: HabitLog, span: Span, now: Date,
        settings: ScoreSettings, calendar: Calendar, zones: DayZones? = nil
    ) -> Reply {
        let rows = BodyScores.rows(
            days, log, from: first(span, now, settings, calendar), through: calendar.startOfDay(for: now),
            settings: settings, calendar: calendar)
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        let dates = rows.map { HealthDays.start(of: $0.k, calendar: calendar) ?? now }
        let drawn = Array(rows.suffix(count(span, settings)))
        let marks = span == .half ? weeks(drawn, settings) : drawn.map(mark)
        return Reply(
            ok: true, span: span.rawValue, marks: marks, title: title(marks, span, settings, calendar),
            habits: BodyHabits.reply(rows, records, dates, habitLog, settings.habits, calendar, zones: zones))
    }

    private static func mark(_ row: BodyScores.Row) -> Mark {
        let lift = row.workouts.contains { $0.fuel == true || $0.sets != nil }
        return Mark(k: row.k, ready: row.ready, load: row.load, band: row.band, lift: lift ? true : nil)
    }

    private static func weeks(_ rows: [BodyScores.Row], _ settings: ScoreSettings) -> [Mark] {
        stride(from: 0, to: rows.count, by: 7).map { start in
            let week = rows[start..<min(start + 7, rows.count)]
            func mean(_ values: [Double]) -> Double? {
                values.count < settings.week.weekLeastDays ? nil : BodyScores.mean(values)
            }
            let ready = mean(week.compactMap(\.ready))?.rounded()
            // The last row is today, which is not over: its Load is in no mean, as on the Load page.
            let full = week.endIndex == rows.endIndex ? week.dropLast() : week
            let load = mean(full.compactMap(\.load)).map { ($0 * 10).rounded() / 10 }
            let band = ready.flatMap { ready in settings.ready.bands.first { ready >= Double($0.from) }?.word }
            return Mark(k: week.first!.k, to: week.last!.k, ready: ready, load: load, band: band)
        }
    }

    // MARK: The title

    /// The first rule that fits, in the order that says most over that time. One hard day and one low morning are
    /// news in a week. In a month there is nearly always one, so the way Ready went comes first.
    /// `endsToday` is false when the last mark is a day that is over, which then goes by its own name.
    static func title(
        _ marks: [Mark], _ span: Span, _ settings: ScoreSettings, _ calendar: Calendar, endsToday: Bool = true
    ) -> String {
        let title = Title(marks: marks, span: span, settings: settings, calendar: calendar, endsToday: endsToday)
        switch span {
        case .week: return title.dip ?? title.trend ?? title.allGo ?? title.low ?? title.plain
        case .month: return title.trend ?? title.dip ?? title.low ?? title.plain
        case .half: return title.trend ?? title.low ?? title.plain
        }
    }

    private struct Title {
        var marks: [Mark]
        var span: Span
        var settings: ScoreSettings
        var calendar: Calendar
        var endsToday: Bool
        var known: [(at: Int, ready: Double)] {
            marks.enumerated().compactMap { i, mark in mark.ready.map { (i, $0) } }
        }

        /// Ready fell after hard days. It is measured from the morning of the first one, before any of the work, and
        /// it is back once it is where it was that morning.
        var dip: String? {
            let week = settings.week
            func hard(_ i: Int) -> Bool { (marks[i].load ?? 0) >= week.hardLoad }
            var best: (fall: Double, start: Int, low: Int, hardDays: Int)?
            for start in marks.indices where hard(start) && (start == 0 || !hard(start - 1)) {
                guard let before = marks[start].ready else { continue }
                var end = start
                while end + 1 < marks.count, hard(end + 1) { end += 1 }
                let after = (start + 1..<min(end + week.dipDays + 1, marks.count)).filter { marks[$0].ready != nil }
                guard let low = after.min(by: { marks[$0].ready! < marks[$1].ready! }) else { continue }
                let fall = before - marks[low].ready!
                if fall >= week.dipPoints, fall > best?.fall ?? 0 {
                    best = (fall, start, low, min(end, low - 1) - start + 1)
                }
            }
            guard let best else { return nil }
            let before = marks[best.start].ready!
            let later = marks.indices.filter { $0 > best.low && marks[$0].ready != nil }
            let back = later.first { marks[$0].ready! >= before }
            let ending =
                back.map { $0 == marks.count - 1 && endsToday ? " and is back today" : " and was back by \(day($0))" }
                ?? (later.isEmpty ? "" : endsToday ? " and is not back yet" : " and was not back")
            if span == .week {
                return "\(BodyScores.name) dipped after \(best.hardDays == 1 ? "a hard day" : "\(word(best.hardDays)) hard days")\(ending)."
            }
            return best.hardDays == 1
                ? "\(BodyScores.name) dipped most after a hard day on \(day(best.start))\(ending)."
                : "\(BodyScores.name) dipped most after \(word(best.hardDays)) hard days from \(day(best.start))\(ending)."
        }

        /// The first third against the last third, each of 3 marks or more.
        var trend: String? {
            let known = known
            let part = max(3, known.count / 3)
            guard known.count >= 2 * part, let first = BodyScores.mean(known.prefix(part).map(\.ready))?.rounded(),
                let last = BodyScores.mean(known.suffix(part).map(\.ready))?.rounded(),
                abs(last - first) >= settings.week.trendPoints
            else { return nil }
            let since = span == .week ? "over the week" : "since \(day(known[0].at))"
            return "\(BodyScores.name) \(last > first ? "rose" : "fell") from about \(Int(first)) to about \(Int(last)) \(since)."
        }

        var allGo: String? {
            guard let go = settings.ready.bands.first?.word, marks.allSatisfy({ $0.band == go }) else { return nil }
            return "\(BodyScores.name) said \(go) every morning \(endsToday ? "this" : "that") week."
        }

        var low: String? {
            let known = known
            guard known.count >= 4, let low = known.min(by: { $0.ready < $1.ready }),
                let others = BodyScores.mean(known.filter { $0.at != low.at }.map(\.ready)),
                others - low.ready >= settings.week.lowPoints
            else { return nil }
            let when = low.at == marks.count - 1 && endsToday ? (span == .half ? "this week" : "today")
                : span == .half ? "in the week of \(day(low.at))" : "on \(day(low.at))"
            let rest = span == .half ? "in the other weeks" : "on the other days"
            return "\(BodyScores.name) was lowest \(when), at \(Int(low.ready)), against about \(Int(others.rounded())) \(rest)."
        }

        /// Nothing stands out, or there is too little to say it from.
        var plain: String {
            let each = span == .half ? "week" : "day"
            let known = known
            guard let ready = BodyScores.mean(known.map(\.ready)) else {
                return "No \(BodyScores.name) yet for \(span == .half ? "these weeks" : "these days")."
            }
            if known.count < 4 { return "\(BodyScores.name) has a number on \(known.count) \(each)\(known.count == 1 ? "" : "s") so far." }
            // Today's Load is not all there yet, so it is in no mean, as on the Load page. In 6 months each mark is a
            // mean already.
            let full = endsToday && span != .half ? marks.dropLast() : marks[...]
            let load =
                BodyScores.mean(full.compactMap(\.load))
                .map { String(format: " and Load %.1f", BodyScreen.shown($0, "load")) } ?? ""
            return "\(BodyScores.name) averaged \(Int(ready.rounded()))\(load). No \(each) stands out."
        }

        /// Its weekday in a week, its date in anything longer.
        private func day(_ i: Int) -> String {
            BodyWeek.date(marks[i].k, span == .week ? "EEEE" : "MMM d", calendar)
        }
    }

    /// A number as a word, up to seven.
    static func word(_ count: Int) -> String {
        let words = ["one", "two", "three", "four", "five", "six", "seven"]
        return count >= 1 && count <= words.count ? words[count - 1] : String(count)
    }

    /// The day `k`, yyyy-MM-dd, written as `format` says.
    static func date(_ k: String, _ format: String, _ calendar: Calendar) -> String {
        guard let date = HealthDays.start(of: k, calendar: calendar) else { return k }
        let formatter = DateFormatter()
        formatter.calendar = calendar
        formatter.timeZone = calendar.timeZone
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = format
        return formatter.string(from: date)
    }
}
