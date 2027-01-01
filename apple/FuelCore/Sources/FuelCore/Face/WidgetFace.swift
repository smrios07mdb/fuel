import Foundation

/// What the iPhone widgets show at one time (`docs/widgets.md`), in words and parts of a ring. A day changes it: a score
/// from before today is dimmed and has no band, and food starts again from the full target. Time changes it too: a live
/// number gets old.
public struct WidgetFace: Equatable, Sendable {
    /// The kinds of the widgets. They never change (`docs/watch-sync.md`).
    public enum Kind: String, CaseIterable, Sendable {
        case body = "FuelPhoneBody"
        case bodyFood = "FuelPhoneBodyFood"
        case large = "FuelPhoneLarge"
        case ready = "FuelPhoneReady"
        case food = "FuelPhoneFood"
        case lock = "FuelPhoneLock"
        case load = "FuelPhoneLoad"
    }

    /// What a tap opens. The page's own address is `fuel://app/`.
    public enum Link: String, CaseIterable, Sendable {
        case today, foods

        public var url: URL { URL(string: "fuel://\(rawValue)")! }

        public init?(_ url: URL) {
            guard let link = Self.allCases.first(where: { $0.url == url }) else { return nil }
            self = link
        }
    }

    /// In place of anything that is missing or old.
    public static let open = "Open mTOR"

    public enum Mood: Equatable, Sendable { case awake, proud, asleep }

    /// A reading as text, with its unit. Two dashes and no unit when it is not known.
    public struct Reading: Equatable, Sendable {
        public let text, unit: String

        public static let unknown = Reading(text: "--", unit: "")
    }

    /// The chip that sets a reading against its usual.
    public struct Chip: Equatable, Sendable {
        public enum Way: Equatable, Sendable { case up, down, same }
        public enum Tone: Equatable, Sendable { case good, look, plain }

        public let way: Way
        public let text: String
        public let tone: Tone
    }

    /// Kcal or protein.
    public struct Amount: Equatable, Sendable {
        /// The amount left, or the amount over.
        public let text: String
        public let over: Bool
        /// Nothing is left to eat.
        public let met: Bool
        /// The part of the target already eaten, from 0 to 1.
        public let eaten: Double

        init(target: Double, eaten: Double) {
            let left = Remaining(target: target, eaten: eaten)
            (text, over, met) = (left.amount.formatted(.number.locale(english)), left.over, left.over || left.amount == 0)
            self.eaten = over ? 1 : Remaining.eaten(left: target - eaten, target: target)
        }

        /// "left", or "over" past the target.
        public var word: String { over ? "over" : "left" }
    }

    public static let beads = 12

    /// The live ATP, which Tor shows in place of the morning's.
    public struct Live: Equatable, Sendable {
        public let range: BodyFace.Live
        /// Too old to say its range: Tor keeps the number and loses his colour.
        public let old: Bool
        /// When it was worked out, "2:05 PM".
        public let time: String
    }

    /// A widget's number is old from here on. Longer than on the pages: Health wakes a closed app once an hour at most,
    /// so at one hour a widget would lose its colour for some minutes of most hours.
    public static let liveFresh: TimeInterval = 2 * 3600

    /// From when it is shown.
    public let date: Date
    /// Ready is dim when it is old or not known. With a live number it is that one.
    public let ready, sleep, load: BodyFace.Dial
    /// Only for today's Ready: the morning's band, also beside a live number. The aim goes by it.
    public let band: BodyFace.Band?
    /// Only beside today's Ready. Nil with none yet today.
    public let live: Live?
    public let mood: Mood
    public let asleep, loadReading, hrv, resting, breathing, burn: Reading
    public let hrvChip, restingChip, breathingChip, burnChip: Chip?
    /// "aim 11.5–14.5", beside today's Ready. Nil with too few days of Load.
    public let aim: String?
    /// Where the aim starts and ends on the Load ring, from 0 to 1.
    public let aimPart: ClosedRange<Double>?
    /// The hours of sleep needed, "8:00". Only beside the hours slept, `asleep`.
    public let needed: String?
    /// How much of that was slept, from 0 to 1.
    public let sleptPart: Double?
    /// Why there is no score of today, under "Open mTOR".
    public let noScore: String
    /// Nil with no targets saved.
    public let kcal, protein: Amount?
    /// The two choices of `docs/three-cells.md`: the card the widgets stand on, and Load's colour. Every widget reads
    /// them here and nowhere else. They are the ones chosen in Settings on the iPhone, which the copy has from the pack.
    /// With no copy, or one from before the choices, they are what a new install has.
    public var card = ScoreCard.first
    public var loadColour = LoadColour.first

    public init(_ record: WidgetRecord?, at date: Date, timeZone: TimeZone = .current) {
        let today = Day.name(date, timeZone: timeZone)
        self.date = date
        card = ScoreCard(saved: record?.colours?.card)
        loadColour = LoadColour(saved: record?.colours?.load)
        let kept = record?.body
        // A clock set back, or a flight west, leaves a day that is still ahead. It is not old. Nor is yesterday while it
        // goes on past midnight.
        let body = kept.flatMap { $0.day < today && date >= $0.until ?? .distantPast ? nil : $0 }

        func dial(_ value: Double?, top: Double, _ text: (Double) -> String) -> BodyFace.Dial {
            value.map { .init(text: text($0), part: $0 / top, old: false) } ?? .unknown
        }
        let morning = body?.ready == nil ? nil : body?.band.flatMap(BodyFace.Band.init)
        // A live number is never set beside another day's, nor without a morning one.
        let now = record?.live.flatMap { one -> (Double, Live)? in
            guard morning != nil, one.day == body?.day, let range = BodyFace.Live(rawValue: one.word) else { return nil }
            let old = date >= Self.turnsOld(one.at)
            return (one.number, Live(range: range, old: old, time: Self.time(one.at, timeZone)))
        }
        live = now?.1
        ready =
            now.map { .init(text: whole($0.0), part: $0.0 / 100, old: $0.1.old) }
            ?? kept?.ready.map { .init(text: whole($0), part: $0 / 100, old: body == nil) } ?? .unknown
        sleep = dial(body?.sleep, top: 100, whole)
        // The Load and the ends of its aim are as they show, with one decimal: a Load of 14.5 on screen is not over an
        // aim that ends there.
        func shown(_ load: Double) -> Double { (load * 10).rounded() / 10 }
        let value = body?.load.map(shown)
        load = dial(value, top: body?.loadTop ?? 21, tenth)
        band = morning

        asleep = body?.asleep.map { Reading(text: Self.hours($0), unit: "h") } ?? .unknown
        if let slept = body?.asleep, let need = body?.needed, need > 0 {
            (needed, sleptPart) = (Self.hours(need), min(max(slept / need, 0), 1))
        } else {
            (needed, sleptPart) = (nil, nil)
        }
        loadReading = Reading(text: load.text, unit: "")
        func reading(_ value: WidgetRecord.Reading?, _ unit: String, _ text: (Double) -> String) -> Reading {
            value.map { Reading(text: text($0.value), unit: unit) } ?? .unknown
        }
        hrv = reading(body?.hrv, "ms", whole)
        resting = reading(body?.resting, "bpm", whole)
        breathing = reading(body?.breathing, "", tenth)
        burn = reading(body?.burn, "kcal", whole)
        hrvChip = Self.chip(body?.hrv, whole)
        restingChip = Self.chip(body?.resting, whole)
        breathingChip = Self.chip(body?.breathing, tenth)
        burnChip = Self.chip(body?.burn, whole)

        let ends: (from: Double, to: Double)? =
            band == nil ? nil : body?.to.map { (shown(max(body?.from ?? 0, 0)), shown($0)) }
        if let ends, let top = body?.loadTop, ends.from <= ends.to, top > 0 {
            aim = "aim \(Self.short(ends.from))–\(Self.short(ends.to))"
            aimPart = min(ends.from / top, 1)...min(ends.to / top, 1)
        } else {
            (aim, aimPart) = (nil, nil)
        }
        let inside = if let value, let ends { value >= ends.from && value <= ends.to } else { false }
        // Beside a live number the eyes go by its range: happy only where Tor is lime, and shut once it is old.
        mood =
            if let live {
                live.old || live.range.band == .rest ? .asleep : live.range.band == .go && inside ? .proud : .awake
            } else {
                switch morning {
                case nil, .rest: .asleep
                case .go, .easeOff: inside ? .proud : .awake
                }
            }

        noScore = record?.scores == false ? "No scores yet" : ready.old ? "Old score" : "No score yet"

        let food = record?.food
        let eatenToday = food.flatMap { $0.day == today ? $0 : nil }

        // A new day the app has not saved anything for is a rest day with nothing eaten, but for what came from the watch.
        let waiting = record?.waiting?[today]
        let training = eatenToday?.mark ?? (eatenToday?.training == true || waiting?.training == true)
        let target = food.map { training ? $0.train : $0.rest }
        let eaten = WidgetRecord.Amounts(
            kcal: (eatenToday?.eaten.kcal ?? 0) + (waiting?.eaten.kcal ?? 0),
            p: (eatenToday?.eaten.p ?? 0) + (waiting?.eaten.p ?? 0))
        kcal = target.map { Amount(target: $0.kcal, eaten: eaten.kcal) }
        protein = target.map { Amount(target: $0.p, eaten: eaten.p) }
    }

    /// What the system is handed: the pictures from now on, and when to ask for new ones.
    public struct Plan: Equatable, Sendable {
        public let faces: [WidgetFace]
        public let again: Date
    }

    /// Now, the next midnight, when the food starts again, and when the scores become old with nothing newer, which is that
    /// midnight or later. The system is asked again at the first of those. With a live number there is also the picture
    /// of it once it is old, which the system shows by itself and asks nothing for.
    public static func plan(_ record: WidgetRecord?, now: Date = .now, timeZone: TimeZone = .current) -> Plan {
        let midnight = Day.next(now, timeZone: timeZone)
        let ends = record?.body?.until.flatMap { $0 > now && $0 != midnight ? $0 : nil }
        let turns = record?.live.map { turnsOld($0.at) }.flatMap { $0 > now && $0 != midnight && $0 != ends ? $0 : nil }
        func face(_ date: Date) -> WidgetFace { WidgetFace(record, at: date, timeZone: timeZone) }
        let shows = face(now).live?.old == false
        let dates = [now, midnight, ends, shows ? turns : nil].compactMap(\.self).sorted()
        return Plan(faces: dates.map(face), again: min(midnight, ends ?? midnight))
    }

    /// The same for the copy in `folder`. It only reads the folder.
    public static func plan(folder: URL?, now: Date = .now, timeZone: TimeZone = .current) -> Plan {
        plan(folder.flatMap(WidgetRecord.kept), now: now, timeZone: timeZone)
    }

    /// Whether the widgets have to be drawn again: a picture they show, now or later, is another one. The time of a live
    /// number counts on every widget, as the old picture is planned from it.
    public static func redraws(
        from old: WidgetRecord?, to new: WidgetRecord, now: Date = .now, timeZone: TimeZone = .current
    ) -> Bool {
        plan(old, now: now, timeZone: timeZone) != plan(new, now: now, timeZone: timeZone)
    }

    /// By the minute, as the time is written: a number worked out twice in one minute is drawn once.
    private static func turnsOld(_ at: Date) -> Date {
        Date(timeIntervalSince1970: (at.timeIntervalSince1970 / 60).rounded(.down) * 60 + liveFresh)
    }

    /// "2:05 PM", as the pages write it, whatever the phone's own way.
    private static func time(_ date: Date, _ timeZone: TimeZone) -> String {
        let style = Date.FormatStyle(date: .omitted, time: .shortened, locale: english, timeZone: timeZone)
        return date.formatted(style).split(whereSeparator: \.isWhitespace).joined(separator: " ")
    }

    /// The protein beads that are filled. All of them only when the target is met.
    public var beadsFilled: Int {
        protein.map { $0.met ? Self.beads : min(Int($0.eaten * Double(Self.beads)), Self.beads - 1) } ?? 0
    }

    /// Beside Tor.
    public var kcalReading: Reading { kcal.map { Reading(text: $0.text, unit: $0.word) } ?? .unknown }
    public var proteinReading: Reading {
        protein.map { $0.met ? Reading(text: "Met", unit: "") : Reading(text: $0.text, unit: "g left") } ?? .unknown
    }

    // MARK: In words

    /// The word of Tor's colour and eyes: the live range's, else the morning band's. Nil with no score of today.
    private var word: String? { live?.range.rawValue ?? band?.rawValue }

    /// Under Tor on the Home Screen: when the live number was worked out, "2:05 PM", and "from 9:40 AM" once it is old.
    public var liveLine: String? { live.map { $0.old ? "from \($0.time)" : $0.time } }

    /// The line above the clock. An old number has its time in place of its word.
    public var lockLine: String {
        guard let word else { return Self.open }
        let score =
            if let live, live.old { "\(BodyScores.name) \(ready.text) at \(live.time)" } else {
                "\(BodyScores.name) \(ready.text), \(word)"
            }
        return score + (load == .unknown ? "" : " · Load \(load.text)")
    }

    /// The lines beside Tor in the lock screen box. The number is inside Tor.
    public var lockBox: [String] {
        guard let word else { return [Self.open] }
        let first = if let live, live.old { "At \(live.time)" } else { "\(BodyScores.name), \(word)" }
        return [first, load == .unknown ? nil : "Load \(load.text)", aim].compactMap { $0 }
    }

    /// "ATP, 72 of 100, Go", read out in place of Tor, and "ATP was 64 at 9:40 AM" of an old live number. Without today's
    /// score it is what the widget says instead.
    public var readyWords: String {
        guard let word else { return Self.open }
        if let live, live.old { return "\(BodyScores.name) was \(ready.text) at \(live.time)" }
        return "\(BodyScores.name), \(ready.text) of 100, \(word)"
    }

    /// What the small widget says. It writes "Open mTOR" under an old live number.
    public var smallWords: String { Self.said([scoreWords, live?.old == true ? Self.open : nil]) }

    /// The time a fresh live number has on the widgets that write it. An old one has it in `readyWords`.
    private var asOf: String? { live.flatMap { $0.old ? nil : "As of \($0.time)" } }

    /// Read out in place of the Load circle: the words of the watch's round Load part. With no score of today, what
    /// the other widgets say then.
    public var loadCircleWords: String { load == .unknown ? Self.open : "Load \(load.text)" }

    /// ATP and Load, read out in place of a drawing.
    public var scoreWords: String {
        Self.said(band == nil ? [readyWords, noScore] : [readyWords, loadWords])
    }

    private var loadWords: String? {
        load == .unknown
            ? nil : ["Load \(load.text)", aim?.replacingOccurrences(of: "–", with: " to ")].compactMap { $0 }
                .joined(separator: ", ")
    }

    /// What the medium "Body" widget shows: ATP, Sleep and Load.
    public var bodyWords: String { Self.said(bodyParts(sleep: sleepWords)) }

    private func bodyParts(sleep: String?) -> [String?] {
        [scoreWords, asOf, band == nil ? loadWords : nil, sleep]
    }

    /// What the medium "Body and food" widget shows: ATP and the food, with no Sleep or Load.
    public var bodyFoodWords: String {
        Self.said([readyWords, band == nil ? noScore : nil, kcal == nil && band == nil ? nil : foodWords])
    }

    public var largeWords: String {
        Self.said(
            bodyParts(sleep: needed.flatMap { need in sleepWords.map { "\($0) of \(need)" } } ?? sleepWords) + [
                Self.words("HRV", hrv), Self.words("Burn", burn), Self.words("Resting heart rate", resting),
                Self.words("Breathing", breathing),
            ])
    }

    public var foodWords: String {
        guard let kcal, let protein else { return "Food: " + Self.open }
        return Self.said([
            "\(kcal.text) kcal \(kcal.word)", protein.met ? "Protein met" : "\(protein.text) grams of protein left",
        ])
    }

    private var sleepWords: String? { asleep == .unknown ? nil : "Sleep \(asleep.text) hours" }

    private static func words(_ name: String, _ reading: Reading) -> String? {
        reading == .unknown ? nil : "\(name) \(reading.text) \(reading.unit)".trimmingCharacters(in: .whitespaces)
    }

    private static func said(_ words: [String?]) -> String {
        words.compactMap { $0 }.map { $0.hasSuffix(".") ? String($0.dropLast()) : $0 }.joined(separator: ". ")
    }

    // MARK: As text

    private static func hours(_ seconds: Double) -> String {
        let minutes = Int((seconds / 60).rounded())
        return "\(minutes / 60):" + (minutes % 60 < 10 ? "0" : "") + "\(minutes % 60)"
    }

    /// 6 is "6" and 6.5 is "6.5".
    private static func short(_ load: Double) -> String { load == load.rounded() ? whole(load) : tenth(load) }

    private static func chip(_ reading: WidgetRecord.Reading?, _ text: (Double) -> String) -> Chip? {
        guard let reading, let diff = reading.diff else { return nil }
        guard diff != 0 else { return Chip(way: .same, text: "Same", tone: .plain) }
        let tone: Chip.Tone = reading.tone == "good" ? .good : reading.tone == "look" ? .look : .plain
        return Chip(way: diff > 0 ? .up : .down, text: text(abs(diff)), tone: tone)
    }
}

private let english = Locale(identifier: "en_US")
private func whole(_ value: Double) -> String {
    value.formatted(.number.precision(.fractionLength(0)).rounded(rule: .toNearestOrAwayFromZero).locale(english))
}
private func tenth(_ value: Double) -> String {
    value.formatted(.number.precision(.fractionLength(1)).rounded(rule: .toNearestOrAwayFromZero).locale(english))
}
