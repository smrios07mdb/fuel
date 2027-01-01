import Foundation

/// What the page gets of body age, from the files on the phone (`docs/body.md`, "What the body age screen is given").
extension BodyAge {
    /// His own fixed VO2 max, which the page keeps in `settings.ageLevel` of `fuel.json`, and the Whoop Age it is from.
    /// The Whoop Age and its day are what count: `worked` finds the VO2 max again from them.
    public struct Level: Codable, Equatable, Sendable {
        public var vo2max: Double
        /// The Sunday that Whoop Age is of, yyyy-MM-dd.
        public var day: String
        public var whoopAge: Double
        /// The age of that week with the watch's own VO2 max in place of a level. Nil with no VO2 max from the watch.
        public var read: Double?
    }

    /// Why there is no age, or no level.
    public enum Why: String, Codable, Sendable {
        /// Health gave no birth date: it was refused, or the Health app has none.
        case noBirthDate
        /// It was not asked for yet, or not read.
        case birthDateNotRead
        /// No Whoop Age has been typed yet.
        case noLevel
        /// Some of the 6 months are still to be read from Health.
        case reading
        /// An input that the age cannot do without has too few days: `missing` names it.
        case missingInputs
        /// The Whoop Age does not fit his readings: most likely a typing mistake.
        case outOfRange
        /// The day is not one, or is still to come.
        case badDay
    }

    public struct Number: Codable, Equatable, Sendable {
        public var id: Input
        /// The means over 6 months and over 30 days, in the units of `Input`. For VO2 max they are the watch's own: the
        /// age counts his level, and `levelYears` is the difference.
        public var half, month: Double?
        public var target: Double?
        /// What each of them adds to the age, or takes from it.
        public var years, monthYears: Double?
        /// The days of the 6 months that have a reading. VO2 max has none to count.
        public var days = 0
    }

    public struct Means: Codable, Equatable, Sendable {
        public var half, month: Double?
    }

    /// The page reads these exact field names. Nil is not known, never zero.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        /// The Sunday the numbers are of, yyyy-MM-dd. They hold until the next one.
        public var week: String?
        /// Body age and real age in years, and the one less the other: below zero is younger.
        public var age, real, diff: Double?
        /// Always true: the age is an estimate of Whoop Age, not Whoop's own.
        public var estimate = true
        /// From -1 to 3, where 1 is a year in a year. `paceUnproven` is always true: it is fitted to the
        /// numbers of one band, and nobody knows whether it holds for others.
        public var pace: Double?
        public var paceUnproven = true
        public var inputs: [Number] = []
        /// The inputs with too few days in the 6 months, and in the 30 days.
        public var missing, monthMissing: [Input]
        /// Empty when there is an age.
        public var why: [Why] = []
        /// The Sunday of the Whoop Age his level is from.
        public var levelDay: String?
        /// What his level adds to the age or takes from it, beside the watch's own VO2 max. The `years` of the inputs and
        /// this one add up to `diff`.
        public var levelYears: Double?
        /// The age that the last 30 days alone give. There with a pace.
        public var monthAge: Double?
        /// Heart rate variability, which the age does not count.
        public var hrv = Means()
        /// How many days an input needs, and the first Sunday an age can come on, with `missingInputs`.
        public var leastDays: Int?
        public var firstDay: String?

        public static let failed = Reply(ok: false)

        init(ok: Bool) { (self.ok, missing, monthMissing) = (ok, [], []) }
    }

    /// The page saves `level` when it is there.
    public struct LevelReply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var level: Level?
        public var why: Why?
        /// With `missingInputs`.
        public var missing: [Input]?

        public static let failed = LevelReply(ok: false)
    }

    /// Without one of these a number would be a guess. Lean mass is the exception, as at Whoop: with no scale it counts
    /// as on target and is named as missing. VO2 max is the level.
    static let needed: [Input] = [.sleep, .onTime, .steps, .easy, .hard, .lift, .resting]

    /// What body age takes from `fuel.json` beside the training log.
    struct Own: Decodable {
        struct Body: Decodable { var fat, lean: Double? }
        struct Profile: Decodable { var sex, birth: String? }
        struct Chosen: Decodable { var ageLevel: Level? }

        var body: [String: Body] = [:]
        var weights: [String: Double] = [:]
        var sex = Sex.m
        var level: Level?
        /// The birth date he typed in Settings, which counts while Health gives none.
        var birth: String?

        init() {}

        private enum Key: CodingKey { case body, weights, profile, settings }

        /// A part that does not read this way is left out, and the rest stands.
        init(from decoder: any Decoder) throws {
            let file = try decoder.container(keyedBy: Key.self)
            body = (try? file.decode([String: Body?].self, forKey: .body))?.compactMapValues { $0 } ?? [:]
            weights = (try? file.decode([String: Double].self, forKey: .weights)) ?? [:]
            let profile = try? file.decode(Profile.self, forKey: .profile)
            sex = profile?.sex.flatMap(Sex.init) ?? .m
            birth = profile?.birth
            level = (try? file.decode(Chosen.self, forKey: .settings))?.ageLevel
        }

        /// The percent of the weight that is not fat, by day.
        var lean: [String: Double] {
            body.reduce(into: [:]) { all, one in
                if let fat = one.value.fat {
                    all[one.key] = 100 - fat
                } else if let lean = one.value.lean, let weight = weights[one.key], weight > 0 {
                    all[one.key] = lean / weight * 100
                }
            }
        }
    }

    /// The Sunday on or before a time.
    static func sunday(_ date: Date, _ calendar: Calendar) -> Date {
        let day = calendar.startOfDay(for: date)
        // 1 is Sunday in the Gregorian calendar, wherever the week starts.
        return calendar.startOfDay(for: BodyDays.add(1 - calendar.component(.weekday, from: day), to: day, calendar))
    }

    /// The numbers of this week, which are of the days up to its Sunday, with that day. Until Health has been read on a
    /// new Sunday, those of the week before stand.
    public static func reply(folder: URL, now: Date = .now, calendar: Calendar) throws -> Reply {
        let week = try Week(folder, of: now, now: now, calendar)
        let level = try week.own.level.map { try worked($0, folder: folder, now: now, calendar) }
        return reply(
            half: week.half, month: week.month, level: level, sunday: week.sunday, real: week.real,
            sex: week.own.sex, waiting: week.why, watch: week.watch, hrv: week.hrv, days: week.days, calendar: calendar,
            settings: week.settings)
    }

    static func reply(
        half: [Input: Double], month: [Input: Double], level: Level?, sunday: Date, real: Double?, sex: Sex,
        waiting: [Why], watch: Means = Means(), hrv: Means = Means(), days: [Input: Int] = [:], calendar: Calendar,
        settings: Settings
    ) -> Reply {
        var (half, month) = (half, month)
        (half[.vo2max], month[.vo2max]) = (level?.vo2max, level?.vo2max)
        var reply = Reply(ok: true)
        reply.week = HealthDays.key(sunday, calendar)
        reply.levelDay = level?.day
        (reply.why, reply.real) = (waiting, real.map { shown($0) })
        reply.missing = Input.allCases.filter { half[$0] == nil }
        reply.monthMissing = Input.allCases.filter { month[$0] == nil }
        reply.inputs = Input.allCases.map { input in
            /// Hours to the minute or so, and the rest to one decimal.
            let parts = input == .sleep ? 100.0 : 10
            let means = input == .vo2max ? watch : Means(half: half[input], month: month[input])
            var number = Number(
                id: input, half: means.half.map { shown($0, parts) }, month: means.month.map { shown($0, parts) },
                days: days[input] ?? 0)
            guard let real else { return number }
            func years(_ value: Double?) -> Double? {
                value.map { shown(BodyAge.years(input, $0, age: real, sex: sex, settings)) }
            }
            number.target = shown(target(input, age: real, sex: sex, settings))
            (number.years, number.monthYears) = (years(means.half), years(means.month))
            return number
        }
        reply.hrv = Means(half: hrv.half.map { shown($0) }, month: hrv.month.map { shown($0) })
        if level == nil { reply.why.append(.noLevel) }
        if needed.contains(where: { half[$0] == nil }) {
            reply.why.append(.missingInputs)
            // The input that is furthest behind, and the weeks of readings it still needs.
            let behind = settings.leastDays - (needed.map { days[$0] ?? 0 }.min() ?? 0)
            let weeks = max((behind + 6) / 7, 1)
            reply.leastDays = settings.leastDays
            reply.firstDay = HealthDays.key(BodyDays.add(7 * weeks, to: sunday, calendar), calendar)
        }
        guard reply.why.isEmpty, let real else { return reply }
        let sum = years(half, age: real, sex: sex, settings)
        reply.age = shown(real + sum)
        // From the two as they are shown, so that they add up on screen.
        reply.diff = shown(shown(real + sum) - shown(real))
        add(up: &reply, half: half, watch: watch.half, age: real, sex: sex, settings)
        if needed.allSatisfy({ month[$0] != nil }) {
            // Lean mass with no reading in the 30 days counts as it was, and `monthMissing` names it.
            let recent = years(half.merging(month) { $1 }, age: real, sex: sex, settings)
            reply.pace = shown(pace(month: recent, half: sum, settings))
            reply.monthAge = shown(real + recent)
        }
        return reply
    }

    /// Makes the rows of an age add up to `diff`: the years of each input, with the watch's own VO2 max, and what his
    /// level adds to that.
    private static func add(
        up reply: inout Reply, half: [Input: Double], watch: Double?, age: Double, sex: Sex, _ settings: Settings
    ) {
        guard let diff = reply.diff else { return }
        var values = half
        values[.vo2max] = watch
        let rows = reply.inputs.indices.filter { values[reply.inputs[$0].id] != nil }
        var exact = rows.map { i in
            years(reply.inputs[i].id, values[reply.inputs[i].id] ?? 0, age: age, sex: sex, settings)
        }
        exact.append(years(half, age: age, sex: sex, settings) - exact.reduce(0, +))
        let parts = tenths(exact, adding: diff)
        for (i, part) in zip(rows, parts) { reply.inputs[i].years = part }
        reply.levelYears = parts.last
    }

    /// Each value to one decimal, so that they add up to `total`: all are rounded down, and those nearest the next tenth
    /// go up until the sum fits. None moves by more than a tenth.
    static func tenths(_ values: [Double], adding total: Double) -> [Double] {
        var parts = values.map { Int(($0 * 10).rounded(.down)) }
        var left = Int((total * 10).rounded()) - parts.reduce(0, +)
        let nearest = values.indices.sorted { values[$0] * 10 - Double(parts[$0]) > values[$1] * 10 - Double(parts[$1]) }
        for i in nearest where left > 0 { (parts[i], left) = (parts[i] + 1, left - 1) }
        // Fewer than none: the total was rounded down further than every part.
        for i in nearest.reversed() where left < 0 { (parts[i], left) = (parts[i] - 1, left + 1) }
        return parts.map { Double($0) / 10 }
    }

    private static func shown(_ value: Double, _ parts: Double = 10) -> Double {
        let whole = (value * parts).rounded()
        // Never minus nothing.
        return whole == 0 ? 0 : whole / parts
    }

    /// A kept level as today's rule works it out from its Whoop Age, so that the age of that week stays the one he typed
    /// when a number of the rule changes. Without the readings of that week, the VO2 max kept with it stands.
    private static func worked(_ kept: Level, folder: URL, now: Date, _ calendar: Calendar) throws -> Level {
        var level = kept
        let again = try self.level(folder: folder, whoopAge: kept.whoopAge, day: kept.day, now: now, calendar: calendar)
        if let found = again.level { level.vo2max = found.vo2max }
        return level
    }

    /// The level that gives `whoopAge` in the week `day` is in, from the watch's own readings of its 6 months.
    public static func level(
        folder: URL, whoopAge: Double, day: String, now: Date = .now, calendar: Calendar
    ) throws -> LevelReply {
        guard let date = HealthDays.start(of: day, calendar: calendar), HealthDays.key(date, calendar) == day,
            date <= now
        else { return LevelReply(ok: true, why: .badDay) }
        let week = try Week(folder, of: date, now: now, calendar)
        // Whoop's number of a new Sunday is for readings that are not all here yet.
        guard week.sunday == sunday(date, calendar) else { return LevelReply(ok: true, why: .reading) }
        if let why = week.why.first { return LevelReply(ok: true, why: why) }
        let missing = needed.filter { week.half[$0] == nil }
        guard missing.isEmpty, let real = week.real else {
            return LevelReply(ok: true, why: .missingInputs, missing: missing)
        }
        let vo2max = level(whoopAge: whoopAge, values: week.half, age: real, sex: week.own.sex, week.settings)
        guard whoopAge.isFinite, (week.settings.level.least...week.settings.level.most).contains(vo2max) else {
            return LevelReply(ok: true, why: .outOfRange)
        }
        var watched = week.half
        watched[.vo2max] = week.watch.half
        return LevelReply(
            ok: true,
            level: Level(
                vo2max: (vo2max * 100).rounded() / 100, day: HealthDays.key(week.sunday, calendar), whoopAge: whoopAge,
                read: week.watch.half.map { _ in shown(real + years(watched, age: real, sex: week.own.sex, week.settings)) }))
    }

    /// Everything of one Sunday, from the files in `folder`, the one `fuel.json` is in.
    private struct Week {
        var sunday: Date
        var real: Double?
        var own = Own()
        var half: [Input: Double] = [:]
        var month: [Input: Double] = [:]
        /// The watch's own VO2 max and heart rate variability, and the days each input has in the 6 months.
        var watch = Means()
        var hrv = Means()
        var days: [Input: Int] = [:]
        /// What stands between him and an age, whatever his readings are.
        var why: [Why] = []
        var settings: Settings

        init(_ folder: URL, of date: Date, now: Date, _ calendar: Calendar) throws {
            let all = try ScoreSettings.bundled()
            settings = all.age
            let store = BodyStore(folder: folder)
            let until = try store.readUntil()
            sunday = BodyAge.sunday(min(date, until ?? date), calendar)
            var log = TrainingLog()
            if let data = try Files.read(folder.appending(path: FileStore.dataFile)) {
                log = try TrainingLog(data)
                own = try JSONDecoder().decode(Own.self, from: data)
            }
            let birth = try store.birthDate()
            let typed = own.birth.map { BirthDate(day: $0) }
            real = birth?.age(on: sunday, calendar) ?? typed?.age(on: sunday, calendar)
            if real == nil { why.append(birth == nil || birth?.why == .notAsked ? .birthDateNotRead : .noBirthDate) }
            let first = BodyAge.first(for: sunday, settings, calendar)
            guard until != nil else {
                why.append(.reading)
                return
            }
            if let reached = try store.progress(calendar: calendar)?.reached, reached > HealthDays.key(first, calendar) {
                why.append(.reading)
            }
            do {
                let records = try store.days(
                    from: HealthDays.key(BodyScores.first(for: first, all, calendar), calendar),
                    through: HealthDays.key(sunday, calendar), calendar: calendar, now: now)
                let found = BodyAge.days(
                    records, log, lean: own.lean, through: sunday, until: until ?? now, age: real, settings: all,
                    calendar: calendar)
                let (long, short) = (Array(found.suffix(settings.halfYearDays)), Array(found.suffix(settings.monthDays)))
                half = means(long, settings)
                month = means(short, settings)
                days = Dictionary(uniqueKeysWithValues: Input.allCases.map { ($0, count(long, $0)) })
                // The watch writes a VO2 max only after some walks and runs, so one day is enough.
                watch = Means(
                    half: BodyScores.mean(long.compactMap(\.vo2max)), month: BodyScores.mean(short.compactMap(\.vo2max)))
                let (nights, late) = (long.compactMap(\.hrv), short.compactMap(\.hrv))
                hrv = Means(
                    half: nights.count >= settings.leastDays ? BodyScores.mean(nights) : nil,
                    month: late.count >= settings.leastDays ? BodyScores.mean(late) : nil)
            } catch is BodyStore.Outdated {
                // An update has the readings read again.
                if !why.contains(.reading) { why.append(.reading) }
            }
        }
    }
}
