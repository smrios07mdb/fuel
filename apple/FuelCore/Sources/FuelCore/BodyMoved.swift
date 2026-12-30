import Foundation

/// "What moved it" on a reading's page and on the Sleep page (`docs/today-pages.md`): what mTOR's own log says about
/// yesterday and last night, held against the 30 days before, and for a late bedtime the 90 before. The page draws it
/// and works out none of it. The rules and the reason for each limit are in `docs/body.md`, "What moved a reading".
/// The numbers are in `scores.json`, under `moved`. It is a pattern, not proof.
public enum BodyMoved {
    public struct Row: Codable, Equatable, Sendable {
        /// A pattern: "load", "hardDays", "meal", "asleep" or "bedtime". Not one: "night" for sleep on time, "hours"
        /// for steps and burn.
        public var id: String
        public var name, detail: String
        /// What it usually does to the reading, or how far these hours were from their usual, in the reading's unit.
        public var change: Double?
        /// "good" or "look". Nil when neither side is good.
        public var tone: String?
        /// Of a night, how on time it was. Of hours, their total.
        public var value: Double?
        /// How many days like this one and unlike it stand behind a pattern.
        public var with, without: Int?
        /// The name of a pattern above it that parts the days the same way: nothing here can tell the two apart.
        public var sameAs: String?
        /// The name of the late bedtime or the short night above it, when those were mostly the same nights.
        public var mostlyAs: String?
        /// The day of a night.
        public var k: String?
        /// Hours of the clock, from 0 up to 24.
        public var from, to: Int?
        /// When those hours began and ended, in milliseconds: the hours are by the clock the day was kept in.
        public var begins, ends: Double?

        init(id: String, name: String, detail: String) { (self.id, self.name, self.detail) = (id, name, detail) }
    }

    /// The page (`index.html`) will read these exact field names.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var id, k: String
        /// Nil when the page has no such card: a reading that has none, or a day without the reading.
        public var title: String?
        /// At most three.
        public var rows: [Row] = []
        /// Under the rows. Nil with none.
        public var note: String?
        /// True while the readings are read again after an update. There is no card until they are in.
        public var updating: Bool?

        public static func failed(_ id: String, _ day: String) -> Reply { Reply(ok: false, id: id, k: day) }
    }

    /// "sleep" is the score. The others are readings, by the ids of `BodyReading`.
    private static let ids = BodyReading.ids + ["sleep"]
    private static let tooFew = "Too few days to compare yet."
    private static let nothing = "Nothing stands out."
    private static let unexplained = "Nothing here explains it."

    /// The reading `id` on the day `day`, yyyy-MM-dd, from the files in `folder`, the one `fuel.json` is in.
    public static func reply(
        folder: URL, id: String, day: String, now: Date = .now, calendar: Calendar
    ) throws -> Reply {
        guard ids.contains(id), let date = HealthDays.start(of: day, calendar: calendar) else {
            return .failed(id, day)
        }
        let store = BodyStore(folder: folder)
        guard try store.progress(calendar: calendar)?.updating != true else {
            return Reply(ok: true, id: id, k: day, updating: true)
        }
        let settings = try ScoreSettings.bundled()
        let days = try store.days(
            from: HealthDays.key(
                BodyScores.first(for: first(date, id: id, settings, calendar), settings, calendar), calendar),
            through: HealthDays.key(date, calendar), calendar: calendar, now: now)
        let data = try Files.read(folder.appending(path: FileStore.dataFile))
        return try reply(
            days, data.map(TrainingLog.init) ?? TrainingLog(),
            data.map { try HabitLog($0, groups: settings.habits.muscleGroups) } ?? HabitLog(), id: id, day: date,
            readUntil: store.readUntil(), now: now, settings: settings, calendar: calendar,
            zones: store.zones(calendar, now: now))
    }

    /// The oldest day looked at: what led to the first of the 30 nights before. Where there is a bedtime row, the
    /// nights the usual bedtime of the first of its 90 nights is the mean of.
    private static func first(_ day: Date, id: String, _ settings: ScoreSettings, _ calendar: Calendar) -> Date {
        let usual = settings.usual.days + max(1, settings.moved.hardDays)
        let bedtime = bedtimeIds.contains(id) ? settings.moved.bedtimeDays + settings.usual.days : 0
        return BodyDays.add(-max(usual, bedtime), to: day, calendar)
    }

    /// The readings with a row for a late bedtime.
    private static let bedtimeIds = ["hrv", "resting"]

    /// `days` should go back to `BodyScores.first(for:)` of `first(_:id:)`. With no `zones` he was always where
    /// `calendar` is.
    static func reply(
        _ days: [BodyDays.Day], _ log: TrainingLog, _ habitLog: HabitLog, id: String, day date: Date, readUntil: Date?,
        now: Date, settings: ScoreSettings, calendar: Calendar, zones: DayZones? = nil
    ) -> Reply {
        let day = calendar.startOfDay(for: date)
        var (rows, minutes) = BodyScores.counted(
            days, log, from: first(day, id: id, settings, calendar), through: day, settings: settings,
            calendar: calendar)
        // The day shown has its workouts as My day does: two records of one are one, with the kind either app knows.
        rows[rows.count - 1].workouts = BodyLoad.joined(rows[rows.count - 1].workouts, minutes)
        let known = Dictionary(days.map { ($0.k, $0) }) { first, _ in first }
        let records = rows.map { known[$0.k] ?? BodyDays.Day(k: $0.k) }
        let over = day < calendar.startOfDay(for: now)
        return reply(
            rows, records, habitLog, id: id, over: over,
            asOf: BodyScreen.asOf(day, readUntil: readUntil, now: now, calendar), settings: settings,
            calendar: calendar, zones: zones)
    }

    /// `rows` and `records` are the same days, oldest first, and end with the day shown.
    static func reply(
        _ rows: [BodyScores.Row], _ records: [BodyDays.Day], _ log: HabitLog, id: String, over: Bool,
        asOf: DateComponents, settings: ScoreSettings, calendar: Calendar, zones: DayZones? = nil
    ) -> Reply {
        let day = Shown(
            rows: rows, records: records, log: log, id: id, over: over, asOf: asOf, settings: settings,
            calendar: calendar, zones: zones ?? DayZones(calendar))
        var reply = Reply(ok: true, id: id, k: day.rows[day.end].k)
        let card: Card? =
            switch id {
            case "hrv", "resting", "breathing", "sleep": day.patterns()
            case "onTime": day.nights()
            case "steps", "burn": day.hours()
            default: nil
            }
        guard let card else { return reply }
        (reply.title, reply.rows) = (card.title, card.rows)
        reply.note = card.rows.isEmpty ? nil : card.note
        return reply
    }

    private struct Card {
        var title: String
        var rows: [Row] = []
        var note: String?
    }

    /// Something that can move a reading, as it was for the day shown.
    private struct Cause {
        var id, name: String
        /// How the title names it, with its verb: "An easy day yesterday is".
        var subject: String
        /// What it was, as a sentence with a space after it, or nothing. Then the days or nights like it: "After days
        /// like it".
        var was, like: String
        var noun = "days"
        /// How many days before it counts, for its days and its usual change. Nil for the 30 of the others.
        var days: Int?
        /// Whether the night that ends on day `j` had the same. Nil when that is not known: it is then on neither side.
        var same: (Int) -> Bool?
    }

    private struct Shown {
        var rows: [BodyScores.Row]
        var records: [BodyDays.Day]
        var log: HabitLog
        var id: String
        var over: Bool
        var asOf: DateComponents
        var settings: ScoreSettings
        var calendar: Calendar
        var zones: DayZones

        var end: Int { rows.count - 1 }
        /// The 30 days before the one shown. That one is in no pattern: a far night would then be a reason for itself.
        var window: Range<Int> { max(0, end - settings.usual.days)..<end }
        var moved: ScoreSettings.Moved { settings.moved }

        // MARK: Patterns

        func patterns() -> Card? {
            let values: [Double?]
            switch id {
            case "hrv": values = rows.map(\.hrv)
            case "resting":
                // Never Apple's value for the day beside one from sleep, as on the rest of the page.
                let daily = BodyScores.restingBefore(end, in: rows, days: settings.usual.days).daily
                values = rows.map { daily ? $0.restingOfDay : $0.restingDaily == true ? nil : $0.resting }
            case "breathing": values = rows.map(\.breathing)
            default: values = rows.map(\.sleep)
            }
            guard let value = values[end] else { return nil }
            let before = window.compactMap { values[$0] }
            guard before.count >= 2 * moved.leastDays,
                let usualChange = BodyMoved.usualChange(window.map { values[$0] }, least: settings.usual.leastNights),
                let usual = BodyScores.mean(before)
            else { return Card(title: tooFew) }

            var found: [(row: Row, cause: Cause, gap: Double, with: [Int], without: [Int])] = []
            for cause in causes() {
                // A cause with days of its own has a usual change of its own, from those same days.
                let window = cause.days.map { max(0, end - $0)..<end } ?? window
                guard
                    let usualChange = cause.days == nil
                        ? usualChange
                        : BodyMoved.usualChange(window.map { values[$0] }, least: settings.usual.leastNights)
                else { continue }
                let with = window.filter { values[$0] != nil && cause.same($0) == true }
                let without = window.filter { values[$0] != nil && cause.same($0) == false }
                guard min(with.count, without.count) >= moved.leastDays,
                    let like = BodyScores.mean(with.compactMap { values[$0] }),
                    let unlike = BodyScores.mean(without.compactMap { values[$0] })
                else { continue }
                let gap = like - unlike
                guard abs(gap) > usualChange * moved.leastChanges,
                    // The same least gap as under "What helps, what hurts". Whole scores can add up to a hair under it.
                    id != "sleep" || abs(gap) + 1e-9 >= settings.habits.leastGap
                else { continue }
                let chip = chip(gap)
                guard let change = chip.diff, change != 0 else { continue }
                var row = Row(
                    id: cause.id, name: cause.name,
                    detail: "\(cause.was)\(cause.like): \(amount(abs(change))) \(change > 0 ? "higher" : "lower"), "
                        + "\(with.count) \(cause.noun) against \(without.count).")
                (row.change, row.tone, row.with, row.without) = (change, chip.tone, with.count, without.count)
                found.append((row, cause, gap, with, without))
            }
            guard !found.isEmpty else { return Card(title: nothing) }
            found = found.enumerated().sorted {
                let (a, b) = (abs($0.element.gap), abs($1.element.gap))
                return a == b ? $0.offset < $1.offset : a > b
            }.map(\.element)
            for i in found.indices {
                found[i].row.sameAs =
                    found[..<i].first { $0.with == found[i].with && $0.without == found[i].without }?.row.name
            }
            found = Array(found.prefix(moved.mostRows))
            // A late bedtime and a short night are often the same nights. The exact rule above cannot say so: the two
            // count different days.
            let pair = ["bedtime", "asleep"].compactMap { id in found.firstIndex { $0.cause.id == id } }.sorted()
            let twins = pair.count == 2 && found[pair[1]].row.sameAs == nil && mostlyTheSameNights()
            if twins { found[pair[1]].row.mostlyAs = found[pair[0]].row.name }
            // A reason has to have pushed the way the reading went.
            let off = diff(value, usual)
            let reason = found.first { $0.gap * off > 0 }
            let both = twins && pair[0] == 0 && pair.allSatisfy { found[$0].gap * off > 0 }
            let title =
                off == 0
                ? "It is at your usual."
                : both
                    ? "A late bedtime or a short night is the likely reason."
                    : reason.map { "\($0.cause.subject) the likely reason." } ?? unexplained
            let bedtime = found.contains { $0.cause.id == "bedtime" }
            let note =
                !bedtime
                ? "A pattern from the \(settings.usual.days) days before, not proof."
                : found.count == 1
                    ? "A pattern from the \(moved.bedtimeDays) days before, not proof."
                    : "Patterns from your own nights, not proof. Bedtime is counted over \(moved.bedtimeDays) days, "
                        + "the others over \(settings.usual.days)."
            return Card(title: title, rows: found.map(\.row), note: note)
        }

        /// Never a part of a score as its own cause. Sleep is worked out from the hours asleep, the bedtime and,
        /// through the hours needed, the Load of the day before, so only the last meal is left for it.
        private func causes() -> [Cause] {
            switch id {
            case "hrv", "resting": [load(), meal(), asleep(), bedtime()].compactMap { $0 }
            case "breathing": [hardDays()].compactMap { $0 }
            default: [meal()].compactMap { $0 }
            }
        }

        private var yesterday: String { over ? "the day before" : "yesterday" }

        /// An easy or a hard day before the night. An ordinary one is no reason for anything.
        private func load() -> Cause? {
            guard end > 0, let load = rows[end - 1].load,
                let usual = BodyScreen.usual(
                    rows[max(0, end - 1 - settings.usual.days)..<(end - 1)].compactMap(\.load),
                    settings.usual.leastNights)
            else { return nil }
            func kind(_ load: Double) -> String? {
                load >= settings.week.hardLoad ? "hard" : load <= usual - moved.easyUnder ? "easy" : nil
            }
            guard let was = kind(load) else { return nil }
            return Cause(
                id: "load", name: "\(was == "hard" ? "Hard" : "Easy") day \(yesterday)",
                subject: "\(was == "hard" ? "A hard" : "An easy") day \(yesterday) is",
                was: "Load \(one(load)), usual \(one(usual)). ", like: "After days like it"
            ) { j in j > 0 ? rows[j - 1].load.map { kind($0) == was } : nil }
        }

        /// A hard day in the few days before the night.
        private func hardDays() -> Cause? {
            func hard(_ j: Int) -> [Int]? {
                guard j >= moved.hardDays else { return nil }
                let before = Array(j - moved.hardDays..<j)
                let found = before.filter { (rows[$0].load ?? 0) >= settings.week.hardLoad }
                // A day with no Load may have been a hard one.
                return found.isEmpty && before.contains { rows[$0].load == nil } ? nil : found
            }
            guard let found = hard(end), !found.isEmpty else { return nil }
            let names = BodyMoved.list(found.map { BodyWeek.date(rows[$0].k, "EEEE", calendar) })
            let loads = BodyMoved.list(found.map { one(rows[$0].load ?? 0) })
            return Cause(
                id: "hardDays", name: "Hard day\(found.count == 1 ? "" : "s") on \(names)",
                subject: found.count == 1 ? "A hard day on \(names) is" : "Hard days on \(names) are",
                was: "Load \(loads). ",
                like: "After a hard day in the \(BodyWeek.word(moved.hardDays)) days before"
            ) { j in hard(j).map { !$0.isEmpty } }
        }

        private func meal() -> Cause? {
            func minute(_ j: Int) -> Double? {
                guard j > 0 else { return nil }
                return BodyHabits.lastMeal(
                    log, rows[j - 1].k, settings.habits, zones, inOneGoFrom: moved.mealBeforeHour)
            }
            func early(_ minute: Double) -> Bool { minute < Double(moved.mealBeforeHour * 60) }
            guard let last = minute(end) else { return nil }
            let hour = BodyHabits.hour(moved.mealBeforeHour)
            return Cause(
                id: "meal", name: "Last meal at \(BodyMoved.clock(last))",
                subject: early(last) ? "An early last meal is" : "A late last meal is", was: "",
                like: early(last) ? "After a last meal before \(hour)" : "After a last meal at \(hour) or later"
            ) { j in minute(j).map { early($0) == early(last) } }
        }

        private func asleep() -> Cause? {
            func short(_ asleep: Double) -> Bool { asleep < moved.shortNightHours * 3600 }
            guard let asleep = rows[end].asleep else { return nil }
            let hours = "\(Int(moved.shortNightHours)) hours"
            let minutes = Int((asleep / 60).rounded(.down))
            return Cause(
                id: "asleep", name: short(asleep) ? "A short night" : "A full night",
                subject: short(asleep) ? "A short night is" : "A full night is",
                was: "\(minutes / 60):\(String(format: "%02d", minutes % 60)) asleep. ",
                like: short(asleep) ? "On nights under \(hours)" : "On nights of \(hours) or more", noun: "nights"
            ) { j in rows[j].asleep.map { short($0) == short(asleep) } }
        }

        /// How many minutes after his usual he fell asleep, for each night. Below zero is before it. Nil when it is
        /// not known: no night, too few before it, or the first nights after a move. The same as on the Sleep page.
        private func bedOffs() -> [(off: Double, fell: Double, usual: Double)?] {
            let dates = rows.map { HealthDays.start(of: $0.k, calendar: calendar) ?? .distantPast }
            let settling = BodyScores.settling(records, settings.sleep)
            return rows.indices.map { j in
                guard let night = records[j].night,
                    let usual = BodyScores.usualFellAsleep(j, records, dates, settling, settings, calendar)
                else { return nil }
                let fell = BodyScores.clock(BodyScores.fellAsleep(night), of: night, dates[j], calendar)
                return ((fell - usual).rounded(), fell, usual.rounded())
            }
        }

        private func late(_ off: Double) -> Bool { off > moved.lateBedtimeMinutes }

        /// Asleep over an hour after his usual. Never an early night, and an ordinary one is no reason for anything.
        private func bedtime() -> Cause? {
            let offs = bedOffs()
            guard let night = offs[end], late(night.off) else { return nil }
            let by = Int(night.off)
            let after = "\(by / 60):\(String(format: "%02d", by % 60))"
            return Cause(
                id: "bedtime", name: "Asleep at \(BodyMoved.clock(night.fell))", subject: "A late bedtime is",
                was: "\(after) after your usual of \(BodyMoved.clock(night.usual)). ",
                like: "On nights over \(Int(moved.lateBedtimeMinutes)) minutes after your usual", noun: "nights",
                days: moved.bedtimeDays
            ) { j in offs[j].map { late($0.off) } }
        }

        /// Of the nights before that were late, short or both, whether enough were both. Both are counted over the
        /// days of the bedtime row. Never after a full night: its row is about the nights that were not short.
        private func mostlyTheSameNights() -> Bool {
            guard let last = rows[end].asleep, last < moved.shortNightHours * 3600 else { return false }
            let offs = bedOffs()
            var (either, both) = (0, 0)
            for j in max(0, end - moved.bedtimeDays)..<end {
                guard let off = offs[j]?.off, let asleep = rows[j].asleep else { continue }
                let (late, short) = (late(off), asleep < moved.shortNightHours * 3600)
                if late || short { either += 1 }
                if late && short { both += 1 }
            }
            return either > 0 && Double(both) + 1e-9 >= Double(either) * moved.sameNightsShare
        }

        // MARK: Sleep on time

        /// Not a pattern: the nights the mean is made of that were furthest off, and last night.
        func nights() -> Card? {
            guard rows[end].onTime != nil, let tile = tile() else { return nil }
            guard let usual = tile.number.usual else { return Card(title: tooFew) }
            let low = BodyScreen.shown(BodyScreen.middleHalf(tile.past).low, id)
            let far = (max(0, end - 6)...end).filter { j in rows[j].onTime.map { $0 < low } ?? false }
            guard !far.isEmpty else { return Card(title: "No night stands out.") }
            let worst = far.filter { $0 != end }.sorted {
                (rows[$0].onTime!, $0) < (rows[$1].onTime!, $1)
            }.prefix(moved.mostRows - 1).sorted()
            let list = (worst + [end]).map { j in
                let night = rows[j]
                let last = over ? "That night" : "Last night"
                var row = Row(
                    id: "night", name: j == end ? last : "To \(BodyWeek.date(night.k, "EEEE, MMM d", calendar))",
                    detail: "Bed \(time(night.bed, of: j)), up \(time(night.wake, of: j)).")
                (row.k, row.value) = (night.k, night.onTime)
                row.tone = far.contains(j) ? "look" : nil
                return row
            }
            var names = worst.map { BodyWeek.date(rows[$0].k, "EEEE", calendar) }
            if far.contains(end) { names.append(names.isEmpty ? list.last!.name : over ? "that night" : "last night") }
            let pulled = (tile.number.value ?? usual) < usual
            let verb = pulled ? "pulled it down" : "\(names.count == 1 ? "was" : "were") furthest off"
            return Card(
                title: "\(BodyMoved.list(names)) \(verb).", rows: list,
                note: "Each night is held against your usual times then, the mean of the "
                    + "\(settings.sleep.onTimeNights) nights before.")
        }

        // MARK: Steps and burn

        /// Not a pattern: the hours that alone were further from their usual than the whole day so far
        /// usually changes from one day to the next.
        func hours() -> Card? {
            func hours(_ record: BodyDays.Day) -> [Double]? {
                let steps = id == "steps"
                let (total, hours) = steps ? (record.steps, record.stepsByHour) : (record.burn, record.burnByHour)
                return total != nil && hours?.count == 24 ? hours : nil
            }
            guard let today = hours(records[end]), let tile = tile() else { return nil }
            let before = window.map { hours(records[$0]) }
            let known = before.compactMap { $0 }
            guard known.count >= moved.leastDays else { return Card(title: tooFew) }
            let usual = (0..<24).map { hour in known.reduce(0) { $0 + $1[hour] } / Double(known.count) }
            // An hour that is not over has no usual to be held against.
            let full = over ? 24 : asOf.hour ?? 0
            guard
                let usualChange = BodyMoved.usualChange(
                    before.map { $0.map { $0[..<full].reduce(0, +) } }, least: settings.usual.leastNights)
            else { return Card(title: tooFew) }

            var found: [(row: Row, gap: Double)] = []
            for run in runs((0..<full).map { today[$0] - usual[$0] }) {
                let value = today[run].reduce(0, +)
                let usually = usual[run].reduce(0, +)
                guard abs(value - usually) > usualChange * moved.leastChanges else { continue }
                let chip = BodyScreen.number(id, value, usually, settings)
                guard let off = chip.diff, off != 0, let usually = chip.usual else { continue }
                let during = rows[end].workouts.filter { workout in
                    guard workout.again != true, let start = workout.start, let end = workout.end else { return false }
                    // What began past the 24th hour of a longer day is in its last hour, as its burn is.
                    return min(hour(start), 23.99) < Double(run.upperBound) && hour(end) > Double(run.lowerBound)
                }
                var names: [String] = []
                for workout in during {
                    // With sets ticked in mTOR it is done there, whoever recorded it: the page puts the program day in.
                    let name =
                        workout.fuel == true || workout.sets != nil
                        ? "Your mTOR workout" : workout.kind ?? workout.name
                    if !names.contains(name) { names.append(name) }
                }
                let what =
                    names.isEmpty
                    ? "" : "\(BodyMoved.list(names)) \(names.count == 1 ? "was" : "were") in these hours. "
                var row = Row(
                    id: "hours", name: BodyMoved.span(run),
                    detail: "\(what)Your usual is \(BodyMoved.grouped(usually)).")
                (row.value, row.change, row.tone) = (chip.value, off, chip.tone)
                (row.from, row.to) = (run.lowerBound, run.upperBound)
                (row.begins, row.ends) = (time(ofHour: run.lowerBound), time(ofHour: run.upperBound))
                found.append((row, value - usually))
            }
            guard !found.isEmpty else { return Card(title: nothing) }
            found.sort { abs($0.gap) > abs($1.gap) }
            let off = tile.number.diff ?? 0
            let reason = found.first { $0.gap * off > 0 }
            return Card(
                title: off == 0
                    ? "It is at your usual."
                    : reason.map { "\($0.row.name) put you \(off > 0 ? "ahead" : "behind")." } ?? unexplained,
                rows: found.prefix(moved.mostRows).map(\.row),
                note: id == "steps"
                    ? "Steps are kept as one total an hour." : "Totals are by the hour, at rest included.")
        }

        /// The hours in a row that were all over their usual, or all under it. Hours at either end that add next to
        /// nothing are left out, or a quiet night would be part of every slow morning.
        private func runs(_ gaps: [Double]) -> [Range<Int>] {
            var runs: [Range<Int>] = []
            var start = 0
            while start < gaps.count {
                var end = start + 1
                while end < gaps.count, gaps[start] * gaps[end] > 0 { end += 1 }
                var run = start..<end
                start = end
                let least = abs(gaps[run].reduce(0, +)) * moved.hourEndShare
                while run.count > 1, abs(gaps[run.lowerBound]) < least { run = run.lowerBound + 1..<run.upperBound }
                while run.count > 1, abs(gaps[run.upperBound - 1]) < least { run = run.lowerBound..<run.upperBound - 1 }
                runs.append(run)
            }
            return runs
        }

        /// The hour of the day shown, by the clock its hours were kept by: 7.5 is 7:30 AM.
        private func hour(_ ms: Double) -> Double {
            let kept = zones.calendar(of: rows[end].k)
            return HealthDays.start(of: rows[end].k, calendar: kept).map { BodyScores.clock(ms, $0, kept) / 60 } ?? 0
        }

        /// When an hour of that clock began, in milliseconds. 24 is the end of the day.
        private func time(ofHour hour: Int) -> Double? {
            let k = rows[end].k
            let kept = zones.calendar(of: k)
            let at = hour == 24
                ? zones.start(of: zones.next(k))
                : HealthDays.start(of: k, calendar: kept).flatMap {
                    var parts = kept.dateComponents([.year, .month, .day], from: $0)
                    parts.hour = hour
                    return kept.date(from: parts)
                }
            return at.map { $0.timeIntervalSince1970 * 1000 }
        }

        // MARK: What they share

        /// The very tile of Today, so that the two cannot say different things. Nil with too few days in `rows`.
        private func tile() -> BodyScreen.Tile? {
            let count = settings.usual.days + 1
            guard rows.count >= count else { return nil }
            return BodyScreen.tiles(
                Array(rows.suffix(count)), Array(records.suffix(count)), [:], over: over, asOf: asOf, settings: settings
            ).first { $0.number.id == id }
        }

        /// The gap as the page shows it, with its good side. The Sleep score has the rule of sleep on time: whole, and
        /// more is good.
        private func chip(_ gap: Double) -> BodyScreen.Number {
            BodyScreen.number(id == "sleep" ? "onTime" : id, gap, 0, settings)
        }

        private func diff(_ value: Double, _ usual: Double) -> Double {
            BodyScreen.number(id == "sleep" ? "onTime" : id, value, usual, settings).diff ?? 0
        }

        private func amount(_ value: Double) -> String {
            switch id {
            case "hrv": "\(Int(value)) ms"
            case "resting": "\(Int(value)) bpm"
            case "breathing": "\(one(value)) a minute"
            default: "\(Int(value)) point\(value == 1 ? "" : "s")"
            }
        }

        private func one(_ value: Double) -> String { String(format: "%.1f", value) }

        /// By the clock where the night of day `j` was slept.
        private func time(_ ms: Double?, of j: Int) -> String {
            guard let ms, let day = HealthDays.start(of: rows[j].k, calendar: calendar) else { return "not known" }
            return BodyMoved.clock(
                records[j].night.map { BodyScores.clock(ms, of: $0, day, calendar) } ?? BodyScores.clock(ms, day, calendar))
        }
    }

    /// How much a reading usually changes from one day to the next: the mean of the changes, up or down. Only days that
    /// follow each other count. Nil with fewer than `least` of them. When good and bad days come in rows, each is close
    /// to the one before it and the change looks small, so it is never less than the mean difference of any two days.
    static func usualChange(_ values: [Double?], least: Int) -> Double? {
        let next = zip(values, values.dropFirst()).compactMap { a, b in a.flatMap { a in b.map { abs($0 - a) } } }
        let known = values.compactMap { $0 }
        let any = known.indices.flatMap { i in known[..<i].map { abs($0 - known[i]) } }
        return BodyScreen.usual(next, least).map { max($0, BodyScores.mean(any) ?? 0) }
    }

    /// Friday, Saturday and Sunday
    private static func list(_ words: [String]) -> String {
        words.count < 2 ? words.first ?? "" : words.dropLast().joined(separator: ", ") + " and " + words.last!
    }

    /// 7:40 PM, from minutes after midnight, also of the day before or after.
    private static func clock(_ minutes: Double) -> String {
        let at = ((Int(minutes) % 1440) + 1440) % 1440
        return "\((at / 60 + 11) % 12 + 1):\(String(format: "%02d", at % 60)) \(at < 720 ? "AM" : "PM")"
    }

    /// 7 to 9 AM, 9 AM to 12 PM, Midnight to 6 AM, 9 PM to midnight
    private static func span(_ hours: Range<Int>) -> String {
        let (from, to) = (hours.lowerBound, hours.upperBound)
        let end = to == 24 ? "midnight" : BodyHabits.hour(to)
        if from == 0 { return "Midnight to \(end)" }
        let start = BodyHabits.hour(from)
        return (from < 12) == (to < 12) && to != 24 ? "\(start.dropLast(3)) to \(end)" : "\(start) to \(end)"
    }

    private static func grouped(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(0)).locale(Locale(identifier: "en_US")))
    }
}
