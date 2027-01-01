import Foundation

/// Today's readings as the watch face parts show them at one time (`docs/body.md`, "Watch"). The round part holds one
/// reading, the wide part the first two of his order in Edit. The numbers and their words are `ReadingList`'s, which is
/// the screen's. What differs on a face is decided here: there is no room for a unit, a day or a note, so a number that
/// is not of now is dim and has no arrow.
public struct ReadingFace: Equatable, Sendable {
    /// The kinds of the parts. They never change (`docs/watch-sync.md`).
    public static let roundKind = "FuelReading"
    public static let wideKind = "FuelReadings"

    /// The ten readings, by their ids in the pack, in the order the face's list offers their round parts. The ids never
    /// change: a part on the face keeps the one it was added with.
    public static let ids = [
        "hrv", "resting", "breathing", "onTime", "steps", "burn", "asleep", "weight", "wrist", "vo2max",
    ]

    /// A reading's whole name, which the face's list and VoiceOver say.
    public static func name(_ id: String) -> String { ReadingList.Kind(rawValue: id)?.name ?? id }

    public struct Item: Equatable, Sendable, Identifiable {
        public let id: String
        /// "HRV", "Resting HR": the wide part's name for it.
        public let short: String
        /// As the wide part has it, "6,240". Two dashes with no number.
        public let number: String
        /// As the round part has it, in four characters where it can be: "6.2k", and whole pounds from 100 up.
        public let small: String
        /// Which way the arrow points. Nil is no arrow.
        public let up: Bool?
        /// How far from usual, beside the arrow, or "Same" with none. The wide part alone has room for it.
        public let amount: String?
        /// The arrow's colour on a dark face.
        public let tone: ReadingList.Chip.Tone
        /// Not of now: from an earlier day, or a count over an hour old.
        public let dim: Bool
        /// When steps or burn were counted, in place of the arrow once that is over an hour ago.
        public let time: String?
        /// Read out in place of the drawing, with the unit.
        public let spoken: String
    }

    /// One reading. Two dashes with no pack, none from the iPhone, or an id that is not one of the ten.
    public static func item(
        _ id: String, _ pack: Pack?, weight: Pack.Weight?, slept: Bool = false, at date: Date,
        timeZone: TimeZone = .current, locale: Locale = .current
    ) -> Item {
        let kind = ReadingList.Kind(rawValue: id)
        let short = kind?.short ?? id
        var row: ReadingList.Row?
        if var asked = pack {
            // The list of this one alone, ticked in Edit or not.
            asked.chosen = [id]
            row = ReadingList(
                asked, weight: weight, slept: slept, at: date, timeZone: timeZone, locale: locale)?.rows.first
        }
        let none = ReadingList.noNumber
        guard let kind, let pack, let row, row.number != none, !(kind == .weight && row.old) else {
            // Weight is two dashes until it is logged today.
            return Item(
                id: id, short: short, number: none, small: none, up: nil, amount: nil, tone: .neither, dim: false,
                time: nil, spoken: "\(kind?.name ?? id), no number")
        }
        let sent = pack.body?.numbers?.first { $0.id == id }
        // VO2 max is not taken daily, so its last one counts as current.
        let old = row.old && kind != .vo2max
        var time: String?
        var dim = old
        if kind == .steps || kind == .burn, !old {
            let counted = pack.body?.counted.map { Date(timeIntervalSince1970: $0 / 1000) }
            if counted.map({ date.timeIntervalSince($0) <= ReadingList.fresh }) != true {
                dim = true
                time = counted.map { $0.formatted(Date.FormatStyle(locale: locale, timeZone: timeZone).hour().minute()) }
            }
        }
        // No arrow and no distance for a number that is not of now. The chip of the screen's row says whether there is a
        // distance: none without a usual, and none yet for a weight logged since the iPhone's list.
        let diff = dim || row.chip == nil ? nil : sent?.diff
        let up = diff.flatMap { $0 == 0 ? nil : $0 > 0 }
        let amount = diff.map { $0 == 0 ? "Same" : kind.amount(abs($0)) }
        let tone: ReadingList.Chip.Tone =
            up == nil ? .neither : sent?.tone == "good" ? .good : sent?.tone == "look" ? .look : .neither

        let unit = kind == .weight ? (pack.unit == "lb" ? "pounds" : "kilograms") : kind.spokenUnit
        var value = [kind == .asleep ? ReadingList.Kind.spoken(row.number) : row.number, unit]
            .compactMap { $0 }.joined(separator: " ")
        if (kind == .steps || kind == .burn), !dim { value += " so far" }
        let against: String? =
            if let up, let amount {
                "\(kind == .asleep ? ReadingList.Kind.spoken(amount) : amount) \(up ? "above" : "below") usual"
            } else if amount != nil {
                "Same as usual"
            } else if !dim {
                // "No usual yet", or nothing.
                row.chip?.text
            } else {
                nil
            }
        let note: String? =
            if old {
                "from an earlier day"
            } else if let time {
                "counted by \(time)"
            } else if kind == .resting || kind == .vo2max {
                // "Apple’s value for the day", or the day a VO2 max was measured.
                row.under
            } else {
                nil
            }
        return Item(
            id: id, short: short, number: row.number, small: small(kind, row.number, sent: sent, pack, weight),
            up: up, amount: amount, tone: tone, dim: dim, time: time,
            spoken: [kind.name, value, against, note].compactMap { $0 }.joined(separator: ", "))
    }

    /// The round part's number: "6.2k" for steps and burn from 1,000 up, and whole from 100 up for a weight.
    private static func small(
        _ kind: ReadingList.Kind, _ number: String, sent: BodyScreen.Number?, _ pack: Pack, _ weight: Pack.Weight?
    ) -> String {
        switch kind {
        case .steps, .burn:
            guard let value = sent?.value?.rounded(), value >= 1000 else { return number }
            let tenths = (value / 100).rounded()
            return tenths < 100 ? "\(Int(tenths) / 10).\(Int(tenths) % 10)k" : "\(Int((value / 1000).rounded()))k"
        case .weight:
            // The number on screen, in his unit, is what is rounded.
            guard let value = Double(number.replacingOccurrences(of: ",", with: "")), value >= 100 else { return number }
            return String(Int(value.rounded()))
        default: return number
        }
    }

    // MARK: The wide part

    public struct Wide: Equatable, Sendable {
        /// The first two of his order in Edit. None with a note.
        public let items: [Item]
        /// Why there is no number, and what to do.
        public let note: String?
        public var spoken: String { note ?? items.map(\.spoken).joined(separator: ". ") }
    }

    public static func wide(
        _ pack: Pack?, weight: Pack.Weight?, slept: Bool = false, at date: Date, timeZone: TimeZone = .current,
        locale: Locale = .current
    ) -> Wide {
        func note(_ words: String) -> Wide { Wide(items: [], note: words) }
        guard let pack else { return note("Open mTOR on your iPhone.") }
        if pack.body?.off == true { return note("Connect Apple Health on your iPhone.") }
        guard let chosen = pack.chosen else { return note("Update mTOR on your iPhone.") }
        let two = chosen.filter { ReadingList.Kind(rawValue: $0) != nil }.prefix(2)
        guard !two.isEmpty else { return note("Choose numbers on your iPhone: Today, then Edit.") }
        return Wide(
            items: two.map {
                item($0, pack, weight: weight, slept: slept, at: date, timeZone: timeZone, locale: locale)
            }, note: nil)
    }

    // MARK: What the parts read

    /// What the watch app keeps in the app group, read once for a part's timeline. It only reads.
    public struct Kept {
        private let pack: Pack?
        private let weight: Pack.Weight?
        private let slept: Bool
        private let timeZone: TimeZone
        /// The times to draw the part for (`ReadingFace.moments`).
        public let moments: [Date]

        public init(folder: URL?, now: Date = .now, timeZone: TimeZone = .current) {
            let store = folder.flatMap { try? WatchStore(folder: $0, now: now, readOnly: true) }
            (pack, weight, self.timeZone) = (store?.pack, store?.lastWeight, timeZone)
            let body = store?.pack?.body
            slept = LiveDay.kept(in: folder, body, now: now, calendar: HealthDays.calendar(timeZone)).slept == true
            moments = ReadingFace.moments(body, slept: slept, now: now, timeZone: timeZone)
        }

        public func item(_ id: String, at date: Date) -> Item {
            ReadingFace.item(id, pack, weight: weight, slept: slept, at: date, timeZone: timeZone)
        }

        public func wide(at date: Date) -> Wide {
            ReadingFace.wide(pack, weight: weight, slept: slept, at: date, timeZone: timeZone)
        }
    }

    // MARK: When they change

    /// What the parts are drawn from. While it is the same, there is nothing to draw again.
    public struct Source: Equatable, Sendable {
        let chosen: [String]?
        let numbers: [BodyScreen.Number]?
        let counted: Double?
        let day: String?
        let off: Bool?
        let unit: String?
        let weight: Pack.Weight?

        public init(_ pack: Pack?, weight: Pack.Weight?) {
            (chosen, unit, self.weight) = (pack?.chosen, pack?.unit, weight)
            let body = pack?.body
            (numbers, counted, day, off) = (body?.numbers, body?.counted, body?.day, body?.off)
        }
    }

    /// Now, the moment steps and burn turn an hour old, and when the day of the numbers ends. A part changes by itself at
    /// each, with no word from the iPhone.
    public static func moments(
        _ body: PackBody?, slept: Bool = false, now: Date = .now, timeZone: TimeZone = .current
    ) -> [Date] {
        let ends = body?.dayEnds(after: now, slept: slept, timeZone: timeZone) ?? Day.next(now, timeZone: timeZone)
        // A second past the hour: at the hour itself a count is still "so far".
        let stale = body?.counted.map { Date(timeIntervalSince1970: $0 / 1000 + ReadingList.fresh + 1) }
        return [now] + [stale].compactMap { $0 }.filter { $0 > now && $0 < ends } + [ends]
    }
}

extension ReadingList.Kind {
    /// The face's name for it.
    var short: String {
        switch self {
        case .hrv: "HRV"
        case .resting: "Resting HR"
        case .breathing: "Breathing"
        case .onTime: "On time"
        case .steps: "Steps"
        case .burn: "Burn"
        case .asleep: "Sleep"
        case .weight: "Weight"
        case .wrist: "Wrist temp"
        case .vo2max: "VO2 max"
        }
    }
}
