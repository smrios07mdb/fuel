import Foundation

/// What helps and what hurts (`docs/body.md`): days with a habit against days without it, by Ready the next morning
/// or Sleep that night. The cut-offs are in `scores.json`, under `habits`. It is a pattern, not proof.
public enum BodyHabits {
    /// The page (`index.html`) reads these exact field names.
    public struct Line: Codable, Equatable, Sendable {
        public var id: String
        /// The habit in words, with its cut-off.
        public var name: String
        /// "ready" or "sleep".
        public var outcome: String
        /// The mean on days with the habit less the mean on days without it, in whole points.
        public var points: Double
        public var with, without: Int
        /// The name of a habit shown above it that parts the days the same way: nothing here can tell the two apart.
        public var sameAs: String?
        /// True when it fell on exactly the days without that habit. Nil when it fell on the same days.
        public var opposite: Bool?
    }

    /// A habit that has too few days on a side, and how many more it needs there.
    public struct Short: Codable, Equatable, Sendable {
        public var id: String
        public var name: String
        public var with, without: Int
    }

    public struct Reply: Codable, Equatable, Sendable {
        /// Largest gap first.
        public var helps: [Line] = []
        public var hurts: [Line] = []
        /// How many habits have enough days on both sides.
        public var compared = 0
        /// Of the habits without enough days, the one that needs the fewest more.
        public var next: Short?
        /// When a line shows, for the note under the list.
        public var days, leastDays: Int
        public var leastGap: Double
    }

    private struct Habit {
        var id, name: String
        var outcomes: [Outcome] = [.ready, .sleep]
        /// Whether a day had it. Nil when that is not known: the day is then on neither side.
        var on: (Int) -> Bool?
    }

    private enum Outcome: String {
        case ready, sleep
        func value(_ row: BodyScores.Row) -> Double? { self == .ready ? row.ready : row.sleep }
    }

    private struct Compared {
        var outcome: Outcome
        var with: [Int] = []
        var without: [Int] = []
        var gap = 0.0
        func missing(_ least: Int) -> (with: Int, without: Int) {
            (max(0, least - with.count), max(0, least - without.count))
        }
    }

    /// `rows` and `records` are the same days, oldest first, and `dates` their starts. The last one is the day the
    /// newest night belongs to, so the habits are looked for on the `habits.days` days before it. With no `zones` he was
    /// always where `calendar` is.
    static func reply(
        _ rows: [BodyScores.Row], _ records: [BodyDays.Day], _ dates: [Date], _ log: HabitLog,
        _ settings: ScoreSettings.Habits, _ calendar: Calendar, zones: DayZones? = nil
    ) -> Reply {
        var reply = Reply(days: settings.days, leastDays: settings.leastDays, leastGap: settings.leastGap)
        let days = max(0, rows.count - 1 - settings.days)..<max(0, rows.count - 1)
        var lines: [(line: Line, with: Set<Int>, without: Set<Int>)] = []
        for habit in habits(days, rows, records, dates, log, settings, calendar, zones ?? DayZones(calendar)) {
            let all = habit.outcomes.map { compare(habit, $0, days, rows) }
            let enough = all.filter { $0.missing(settings.leastDays) == (0, 0) }
            guard !enough.isEmpty else {
                let missing = all.map { $0.missing(settings.leastDays) }
                    .min { $0.with + $0.without < $1.with + $1.without }!
                if reply.next.map({ missing.with + missing.without < $0.with + $0.without }) ?? true {
                    reply.next = Short(id: habit.id, name: habit.name, with: missing.with, without: missing.without)
                }
                continue
            }
            reply.compared += 1
            // One line a habit: the outcome with the larger gap, Ready when they are level.
            var best = enough[0]
            for other in enough.dropFirst() where abs(other.gap) > abs(best.gap) + 1e-9 { best = other }
            // The sum of whole scores can come out a hair under 4.
            guard abs(best.gap) + 1e-9 >= settings.leastGap else { continue }
            let line = Line(
                id: habit.id, name: habit.name, outcome: best.outcome.rawValue, points: best.gap.rounded(),
                with: best.with.count, without: best.without.count)
            lines.append((line, Set(best.with), Set(best.without)))
        }
        lines = lines.enumerated().sorted {
            let (a, b) = (abs($0.element.line.points), abs($1.element.line.points))
            return a == b ? $0.offset < $1.offset : a > b
        }.map(\.element)
        // In the order they are read: what helps, then what hurts.
        lines = lines.filter { $0.line.points > 0 } + lines.filter { $0.line.points < 0 }
        for i in lines.indices {
            let (with, without) = (lines[i].with, lines[i].without)
            if let same = lines[..<i].first(where: { $0.with == with && $0.without == without }) {
                lines[i].line.sameAs = same.line.name
            } else if let other = lines[..<i].first(where: { $0.with == without && $0.without == with }) {
                (lines[i].line.sameAs, lines[i].line.opposite) = (other.line.name, true)
            }
        }
        reply.helps = lines.map(\.line).filter { $0.points > 0 }
        reply.hurts = lines.map(\.line).filter { $0.points < 0 }
        return reply
    }

    /// The night after day `i` belongs to the day he woke up on, `i + 1`, as does that morning's Ready.
    private static func compare(
        _ habit: Habit, _ outcome: Outcome, _ days: Range<Int>, _ rows: [BodyScores.Row]
    ) -> Compared {
        var compared = Compared(outcome: outcome)
        for i in days where outcome.value(rows[i + 1]) != nil {
            switch habit.on(i) {
            case true?: compared.with.append(i)
            case false?: compared.without.append(i)
            case nil: break
            }
        }
        func mean(_ days: [Int]) -> Double? { BodyScores.mean(days.compactMap { outcome.value(rows[$0 + 1]) }) }
        if let with = mean(compared.with), let without = mean(compared.without) { compared.gap = with - without }
        return compared
    }

    private static func habits(
        _ days: Range<Int>, _ rows: [BodyScores.Row], _ records: [BodyDays.Day], _ dates: [Date], _ log: HabitLog,
        _ settings: ScoreSettings.Habits, _ calendar: Calendar, _ zones: DayZones
    ) -> [Habit] {
        func food(_ i: Int) -> [HabitLog.Food]? { log.food[rows[i].k] }
        func bigGroups(_ i: Int) -> Set<String> {
            Set((log.sets[rows[i].k] ?? [:]).filter { $0.value >= settings.muscleSets }.keys)
        }
        // Named when it was the same one each time.
        let big = days.map(bigGroups).filter { !$0.isEmpty }
        let shared = big.dropFirst().reduce(big.first ?? []) { $0.intersection($1) }
        return [
            Habit(id: "protein", name: "Protein target hit") { i in
                guard let target = log.proteinTarget(on: rows[i].k), target > 0, let food = food(i) else { return nil }
                // As whole grams, the way Today says it is met.
                return food.reduce(0) { $0 + $1.protein }.rounded() >= target.rounded()
            },
            Habit(id: "kcal", name: "Under \(grouped(settings.kcalUnder)) kcal") { i in
                food(i).map { $0.reduce(0) { $0 + $1.kcal }.rounded() < settings.kcalUnder }
            },
            Habit(id: "lateMeal", name: "Last meal after \(hour(settings.mealAfterHour))") { i in
                lateMeal(log, rows[i].k, settings, zones)
            },
            Habit(
                id: "sets",
                name: "\(settings.muscleSets) or more sets for \(shared.sorted().first ?? "one muscle group")"
            ) { i in !bigGroups(i).isEmpty },
            Habit(id: "steps", name: "\(grouped(settings.steps)) steps or more") { i in
                records[i].steps.map { $0 >= settings.steps }
            },
            // Sleep is worked out from the bedtime itself, so it is held against Ready only.
            Habit(id: "bedtime", name: "Asleep before \(hour(settings.asleepBeforeHour))", outcomes: [.ready]) { i in
                records[i + 1].night.map {
                    // From midnight of the day he woke up on.
                    let asleep = BodyScores.clock($0.sleeping?.first?.start ?? $0.bed, of: $0, dates[i + 1], calendar)
                    return asleep < Double((settings.asleepBeforeHour - 24) * 60)
                }
            },
        ]
    }

    /// Whether the last food was logged after the hour.
    private static func lateMeal(
        _ log: HabitLog, _ k: String, _ settings: ScoreSettings.Habits, _ zones: DayZones
    ) -> Bool? {
        lastMeal(log, k, settings, zones, inOneGoFrom: settings.mealAfterHour)
            .map { $0 >= Double(settings.mealAfterHour * 60) }
    }

    /// When the last food of a day was logged, in minutes from its midnight, by the clock where he was. For this alone
    /// a day runs to `dayEndsHour` the next morning: food logged before it counts with the evening before, also when
    /// mTOR files it under the new day. Calories and protein stay on the day it is filed under.
    ///
    /// A food copied from another day between this day's midnight and `dayEndsHour` was not eaten then, so it is
    /// left out.
    ///
    /// Not known when the day is not marked complete, when some food has no time or was filled in on another day,
    /// when dinner was only copied in after midnight or before `dinnerFromHour`, when breakfast or lunch was logged
    /// at `hour` or later, or when dinner or the last food was logged before `morningEndsHour`: the food was then not
    /// logged as it was eaten.
    /// `hour` is the one the caller splits days at, so a logging time is never taken as a late meal.
    static func lastMeal(
        _ log: HabitLog, _ k: String, _ settings: ScoreSettings.Habits, _ zones: DayZones, inOneGoFrom hour: Int
    ) -> Double? {
        guard let food = log.food[k] else { return nil }
        func clock(_ ms: Double) -> Double? {
            let there = zones.calendar(at: Date(timeIntervalSince1970: ms / 1000))
            return HealthDays.start(of: k, calendar: there).map { BodyScores.clock(ms, $0, there) }
        }
        let begins = Double(settings.dayEndsHour * 60)
        let ends = Double(24 * 60) + begins
        let night = Double(24 * 60)..<ends
        func inTheNight(_ one: HabitLog.Food) -> Bool { one.at.flatMap(clock).map(night.contains) ?? false }
        func copiedInTheNight(_ one: HabitLog.Food) -> Bool { one.copied && inTheNight(one) }
        // What was eaten after this day's midnight and filed under the next day, which may still be open.
        let afterMidnight = (log.logged[zones.next(k)] ?? []).filter(inTheNight)
        // A dinner only copied in then, or well before dinner time, was eaten at a time nobody wrote down.
        func copiedTooSoon(_ one: HabitLog.Food) -> Bool {
            one.copied && one.at.flatMap(clock).map { $0 < Double(settings.dinnerFromHour * 60) } == true
        }
        let dinners = food.filter { $0.slot == "Dinner" }
        if !dinners.isEmpty, dinners.allSatisfy({ copiedInTheNight($0) || copiedTooSoon($0) }) { return nil }
        var last: Double?
        for one in food + afterMidnight where !copiedInTheNight(one) {
            guard let minute = one.at.flatMap(clock), minute >= 0, minute < ends else { return nil }
            // A dinner filed under this day and logged before noon was not eaten then, also just after midnight.
            if one.slot == "Dinner", minute < Double(settings.morningEndsHour * 60) { return nil }
            // Else what was logged before this day began is the evening before's.
            if minute < begins { continue }
            if minute >= Double(hour * 60), ["Breakfast", "Lunch"].contains(one.slot) { return nil }
            last = max(last ?? 0, minute)
        }
        return last.flatMap { $0 < Double(settings.morningEndsHour * 60) ? nil : $0 }
    }

    /// 2,200
    private static func grouped(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0)).locale(Locale(identifier: "en_US")))
    }

    /// 9 PM
    static func hour(_ hour: Int) -> String { "\((hour + 11) % 12 + 1) \(hour % 24 < 12 ? "AM" : "PM")" }
}
