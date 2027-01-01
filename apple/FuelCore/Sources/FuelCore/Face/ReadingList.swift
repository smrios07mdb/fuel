import Foundation

/// The list on the watch's first screen, the iPhone's "Health today, against usual", as it reads at one time
/// (`docs/body.md`, "Watch"). The iPhone works out every number and its colour, and sends them in the pack. Here they
/// only get their words, which are the page's (`reading` in `page/today.js`).
public struct ReadingList: Equatable, Sendable {
    public struct Chip: Equatable, Sendable {
        /// Good is lime, worth a look is sun. Neither is the card colour.
        public enum Tone: Equatable, Sendable { case good, look, neither }

        /// How far from usual, "Same" or "No usual yet".
        public let text: String
        /// Which way the arrow points. Nil is no arrow.
        public let up: Bool?
        public let tone: Tone
    }

    public struct Row: Equatable, Sendable, Identifiable {
        public let id: String
        public let name: String
        /// Two dashes with no number.
        public let number: String
        public let unit: String?
        public let chip: Chip?
        /// The third line: a day, a time or a note.
        public let under: String?
        /// From before today: the number is in the old colour and the chip has none.
        public let old: Bool
        /// Read out in place of the row, with the third line last.
        public let spoken: String
    }

    /// The heading. Nil with no row.
    public let title: String?
    public let rows: [Row]
    /// In place of the list when none is ticked in Edit on the iPhone.
    public let note: String?

    public static let noNumber = "––"
    /// How long after they were counted steps and burn are still "so far".
    static let fresh: TimeInterval = 3600

    /// Nil with a pack from an iPhone app that sends no list: the screen then has its two tiles. Empty while Apple Health
    /// is not connected. `weight` is the newest one the watch knows, one that waits here too, and `slept` is that the
    /// watch has read the next night (`PackBody.day`).
    public init?(
        _ pack: Pack, weight: Pack.Weight?, slept: Bool = false, at date: Date, timeZone: TimeZone = .current,
        locale: Locale = .current
    ) {
        guard let chosen = pack.chosen else { return nil }
        let body = pack.body
        guard body?.off != true, !chosen.isEmpty else {
            (title, rows) = (nil, [])
            note =
                body?.off == true
                ? nil : "No readings are chosen. Choose some on your iPhone: Today, then Edit."
            return
        }
        let calendar = HealthDays.calendar(timeZone)
        let today = body?.day(at: date, slept: slept, timeZone: timeZone) ?? Day.name(date, timeZone: timeZone)
        let day = body?.day ?? today
        let old = day < today
        let numbers = Dictionary((body?.numbers ?? []).map { ($0.id, $0) }) { first, _ in first }
        // The time that steps and burn were counted to, when that is over an hour ago or the day is over.
        let counted = body?.counted.map { Date(timeIntervalSince1970: $0 / 1000) }
        let fresh = !old && counted.map { date.timeIntervalSince($0) <= Self.fresh } == true
        let upTo = fresh
            ? nil
            : counted.map { "by " + $0.formatted(Date.FormatStyle(locale: locale, timeZone: timeZone).hour().minute()) }

        rows = chosen.compactMap { id -> Row? in
            guard let kind = Kind(rawValue: id) else { return nil }
            var number = numbers[id]
            var faded = old
            var under: String?
            var unit = kind.unit
            var said = kind.spokenUnit
            if kind == .weight {
                (unit, said) = (pack.unit, pack.unit == "lb" ? "pounds" : "kilograms")
                if let weight, weight.day >= day {
                    let mine = BodyWeight.tenths(kg: weight.kg, unit: pack.unit)
                    let listed = number?.value.map { BodyWeight.tenths(kg: $0, unit: pack.unit) }
                    let todays = weight.day >= today
                    if todays {
                        faded = false
                        if old { under = "today" }
                    }
                    // Logged since the iPhone worked its list out, today or on the list's own day, which may be over by
                    // now: its distance from usual comes with the next sync.
                    if todays ? old || listed != mine : weight.day == day && listed != mine {
                        return Row(
                            kind, number: BodyWeight.text(tenths: mine), unit: unit, said: said, chip: nil,
                            under: under, old: faded)
                    }
                } else {
                    // With none here for that day, the one in the list was taken back.
                    number = nil
                }
            }
            guard let number, let value = number.value else {
                return Row(kind, number: Self.noNumber, unit: nil, said: nil, chip: nil, under: nil, old: faded)
            }
            let shown =
                kind == .weight
                ? BodyWeight.text(tenths: BodyWeight.tenths(kg: value, unit: pack.unit)) : kind.text(value)
            switch kind {
            case .steps:
                (unit, said, under) = (fresh ? "so far" : nil, fresh ? "so far" : nil, upTo)
            case .burn:
                if fresh { (unit, said) = ("kcal so far", "kilocalories so far") }
                under = upTo
            case .resting:
                if number.daily == true { under = "Apple’s value for the day" }
            case .vo2max:
                under = number.measured.flatMap { Self.date($0, calendar) }.map { "on " + Self.short($0, timeZone) }
            default: break
            }
            var chip: Chip?
            if let diff = number.diff {
                let tone: Chip.Tone = faded ? .neither : number.tone == "good" ? .good : number.tone == "look" ? .look : .neither
                chip = Chip(text: diff == 0 ? "Same" : kind.amount(abs(diff)), up: diff == 0 ? nil : diff > 0, tone: tone)
            } else if number.usual == nil {
                chip = Chip(text: "No usual yet", up: nil, tone: .neither)
            }
            return Row(kind, number: shown, unit: unit, said: said, chip: chip, under: under, old: faded)
        }
        note = nil
        title = rows.isEmpty ? nil : Self.title(day, today: today, calendar)
    }

    /// "Against usual", with the day of the numbers when it is not today.
    private static func title(_ day: String, today: String, _ calendar: Calendar) -> String {
        guard day < today, let then = date(day, calendar), let now = date(today, calendar) else { return "Against usual" }
        let back = calendar.dateComponents([.day], from: then, to: now).day ?? 0
        // A weekday alone names a day only within the week.
        let name =
            back == 1
            ? "Yesterday"
            : back < 7
                ? then.formatted(Date.FormatStyle(locale: english, timeZone: calendar.timeZone).weekday(.wide))
                : short(then, calendar.timeZone)
        return "\(name), against usual"
    }

    private static let english = Locale(identifier: "en_US")

    private static func date(_ day: String, _ calendar: Calendar) -> Date? {
        HealthDays.start(of: day, calendar: calendar)
    }

    /// "Dec 12".
    private static func short(_ date: Date, _ timeZone: TimeZone) -> String {
        date.formatted(Date.FormatStyle(locale: english, timeZone: timeZone).month(.abbreviated).day())
    }

    /// The ten readings, by their ids in the pack. One that is not known here is passed over.
    enum Kind: String {
        case hrv, resting, breathing, steps, onTime, burn, wrist, vo2max, weight, asleep

        var name: String {
            switch self {
            case .hrv: "Heart rate variability"
            case .resting: "Resting heart rate"
            case .breathing: "Breathing rate"
            case .steps: "Steps"
            case .onTime: "Sleep on time"
            case .burn: "Burn from your watch"
            case .wrist: "Wrist temperature"
            case .vo2max: "VO2 max"
            case .weight: "Weight"
            case .asleep: "Hours of sleep"
            }
        }

        /// Weight's is his own unit, and steps and burn say "so far" while they are fresh.
        var unit: String? {
            switch self {
            case .hrv: "ms"
            case .resting: "bpm"
            case .breathing: "a minute"
            case .onTime: "%"
            case .burn: "kcal"
            case .wrist: "°C"
            case .vo2max: "ml/kg/min"
            case .asleep: "h"
            case .steps, .weight: nil
            }
        }

        var spokenUnit: String? {
            switch self {
            case .hrv: "milliseconds"
            case .resting: "beats a minute"
            case .breathing: "breaths a minute"
            case .onTime: "percent"
            case .burn: "kilocalories"
            case .wrist: "degrees Celsius"
            case .vo2max: "millilitres a kilo a minute"
            // The number is said with its own words.
            case .steps, .weight, .asleep: nil
            }
        }

        private var decimals: Int {
            switch self {
            case .breathing, .wrist, .vo2max, .weight: 1
            default: 0
            }
        }

        /// The number as it shows. Hours of sleep come in seconds.
        func text(_ value: Double) -> String {
            if self == .asleep { return Self.clock(Int((value / 60).rounded())) }
            return value.formatted(.number.precision(.fractionLength(decimals)).locale(ReadingList.english))
        }

        /// How far from usual, as the chip says it.
        func amount(_ value: Double) -> String {
            guard self == .asleep else { return text(value) }
            let minutes = Int((value / 60).rounded())
            return minutes < 60 ? "\(minutes) min" : "\(Self.clock(minutes)) h"
        }

        /// "7:12".
        private static func clock(_ minutes: Int) -> String { "\(minutes / 60):\(minutes % 60 < 10 ? "0" : "")\(minutes % 60)" }

        /// Hours and minutes in words, as VoiceOver reads "7:12" as a time of day.
        static func spoken(_ text: String) -> String {
            let parts = text.replacingOccurrences(of: " h", with: "").replacingOccurrences(of: " min", with: "")
                .split(separator: ":").compactMap { Int($0) }
            func words(_ n: Int, _ unit: String) -> String { "\(n) \(unit)\(n == 1 ? "" : "s")" }
            if parts.count == 2 {
                return [words(parts[0], "hour"), parts[1] == 0 ? nil : words(parts[1], "minute")].compactMap { $0 }
                    .joined(separator: " ")
            }
            return parts.first.map { words($0, "minute") } ?? text
        }
    }
}

extension ReadingList.Row {
    fileprivate init(
        _ kind: ReadingList.Kind, number: String, unit: String?, said: String?, chip: ReadingList.Chip?, under: String?,
        old: Bool
    ) {
        (id, name, self.number, self.unit) = (kind.rawValue, kind.name, number, unit)
        (self.chip, self.under, self.old) = (chip, under, old)
        let known = number != ReadingList.noNumber
        func spoken(_ text: String) -> String { kind == .asleep ? ReadingList.Kind.spoken(text) : text }
        let value = known ? [spoken(number), said].compactMap { $0 }.joined(separator: " ") : "no number"
        let against = chip.map { chip in
            if let up = chip.up { "\(spoken(chip.text)) \(up ? "above" : "below") usual" } else {
                chip.text == "Same" ? "Same as usual" : chip.text
            }
        }
        self.spoken = [kind.name, value, against, under].compactMap { $0 }.joined(separator: ", ")
    }
}
