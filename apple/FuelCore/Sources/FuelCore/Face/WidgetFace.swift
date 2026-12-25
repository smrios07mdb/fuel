import Foundation

/// What the iPhone widgets show at one time (`docs/widgets.md`), in words and parts of a ring. A day changes it: a score
/// from before today is dimmed and has no band, and food starts again from the full target.
public struct WidgetFace: Equatable, Sendable {
    /// The kinds of the widgets. They never change (`docs/watch-sync.md`).
    public enum Kind: String, CaseIterable, Sendable {
        case body = "FuelPhoneBody"
        case bodyFood = "FuelPhoneBodyFood"
        case large = "FuelPhoneLarge"
        case ready = "FuelPhoneReady"
        case food = "FuelPhoneFood"
        case lock = "FuelPhoneLock"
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
            let left = Remaining(target - eaten)
            (text, over, met) = (left.amount.formatted(.number.locale(english)), left.over, left.over || left.amount == 0)
            self.eaten = over ? 1 : Remaining.eaten(left: target - eaten, target: target)
        }

        /// "left", or "over" past the target.
        public var word: String { over ? "over" : "left" }
    }

    public static let beads = 12

    /// From when it is shown.
    public let date: Date
    /// Ready is dim when it is old or not known.
    public let ready, sleep, load: BodyFace.Dial
    /// Only for today's Ready.
    public let band: BodyFace.Band?
    public let mood: Mood
    public let asleep, loadReading, hrv, resting, breathing, burn: Reading
    public let hrvChip, restingChip, breathingChip, burnChip: Chip?
    /// "aim 11.5–14.5", beside today's Ready. Nil with too few days of Load.
    public let aim: String?
    /// Where the aim starts and ends on the Load ring, from 0 to 1.
    public let aimPart: ClosedRange<Double>?
    /// One short line from Tor.
    public let line: String
    /// Why there is no score of today, under "Open mTOR".
    public let noScore: String
    /// Nil with no targets saved.
    public let kcal, protein: Amount?
    /// How Load is drawn on the day of `date`: the look picked in Settings, or the day's own.
    public let loadLook: LoadLook

    public init(_ record: WidgetRecord?, at date: Date, timeZone: TimeZone = .current) {
        let today = Day.name(date, timeZone: timeZone)
        self.date = date
        loadLook = (record?.loadLook.flatMap(LoadChoice.init) ?? .daily).look(on: date, timeZone: timeZone)
        let kept = record?.body
        // A clock set back, or a flight west, leaves a day that is still ahead. It is not old.
        let body = kept.flatMap { $0.day < today ? nil : $0 }

        func dial(_ value: Double?, top: Double, _ text: (Double) -> String) -> BodyFace.Dial {
            value.map { .init(text: text($0), part: $0 / top, old: false) } ?? .unknown
        }
        ready =
            kept?.ready.map { .init(text: whole($0), part: $0 / 100, old: body == nil) } ?? .unknown
        sleep = dial(body?.sleep, top: 100, whole)
        load = dial(body?.load, top: body?.loadTop ?? 21, tenth)
        band = body?.ready == nil ? nil : body?.band.flatMap(BodyFace.Band.init)

        asleep = body?.asleep.map { Reading(text: Self.hours($0), unit: "h") } ?? .unknown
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

        // As shown, so that a Load of 14.5 on screen is not over an aim that ends there.
        let value = body?.load.map { ($0 * 10).rounded() / 10 }
        let ends: (from: Double, to: Double)? = band == nil ? nil : body?.to.map { (max(body?.from ?? 0, 0), $0) }
        if let ends, let top = body?.loadTop, ends.from <= ends.to, top > 0 {
            aim = "aim \(Self.short(ends.from))–\(Self.short(ends.to))"
            aimPart = min(ends.from / top, 1)...min(ends.to / top, 1)
        } else {
            (aim, aimPart) = (nil, nil)
        }
        let inside = if let value, let ends { value >= ends.from && value <= ends.to } else { false }
        let past = if let value, let ends { value > ends.to } else { false }
        mood =
            switch band {
            case nil, .rest: .asleep
            case .go, .easeOff: inside ? .proud : .awake
            }

        noScore = record?.scores == false ? "No scores yet" : ready.old ? "Old score" : "No score yet"

        let food = record?.food
        let now = food.flatMap { $0.day == today ? $0 : nil }
        line =
            switch band {
            case nil: Self.open
            case .rest: "Rest today."
            case .go, .easeOff:
                if inside {
                    "Load is on aim."
                } else if past {
                    "Load is over aim."
                } else if band == .easeOff {
                    "Keep it light."
                } else if let workout = now?.workout, workout.count <= 10 {
                    "\(workout) fits."
                } else {
                    // No workout to do, or a name too long for the line.
                    "Good to go."
                }
            }

        // A new day the app has not saved anything for is a rest day with nothing eaten.
        let target = food.map { now?.training == true ? $0.train : $0.rest }
        let eaten = now?.eaten ?? WidgetRecord.Amounts(kcal: 0, p: 0)
        kcal = target.map { Amount(target: $0.kcal, eaten: eaten.kcal) }
        protein = target.map { Amount(target: $0.p, eaten: eaten.p) }
    }

    /// The midnights that are given ahead, so that the Load look goes on changing when iOS is late with a new
    /// timeline.
    static let midnights = 7

    /// Now, then each of the next midnights. It only reads the folder.
    public static func timeline(folder: URL?, now: Date = .now, timeZone: TimeZone = .current) -> [WidgetFace] {
        let record = folder.flatMap(WidgetRecord.kept)
        var dates = [now]
        for _ in 0..<midnights { dates.append(Day.next(dates[dates.count - 1], timeZone: timeZone)) }
        return dates.map { WidgetFace(record, at: $0, timeZone: timeZone) }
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

    /// The line above the clock.
    public var lockLine: String {
        guard let band else { return Self.open }
        return "\(BodyScores.name) \(ready.text), \(band.rawValue)" + (load == .unknown ? "" : " · Load \(load.text)")
    }

    /// The lines beside Tor in the lock screen box. The number is inside Tor.
    public var lockBox: [String] {
        guard let band else { return [Self.open] }
        return ["\(BodyScores.name), \(band.rawValue)", load == .unknown ? nil : "Load \(load.text)", aim].compactMap { $0 }
    }

    /// "ATP, 72 of 100, Go", read out in place of Tor. Without today's score it is what the widget says instead.
    public var readyWords: String {
        band.map { "\(BodyScores.name), \(ready.text) of 100, \($0.rawValue)" } ?? Self.open
    }

    /// ATP and Load, read out in place of a drawing.
    public var scoreWords: String {
        Self.said(band == nil ? [readyWords, noScore] : [readyWords, loadWords])
    }

    private var loadWords: String? {
        load == .unknown
            ? nil : ["Load \(load.text)", aim?.replacingOccurrences(of: "–", with: " to ")].compactMap { $0 }
                .joined(separator: ", ")
    }

    public var bodyWords: String {
        Self.said([scoreWords, band == nil ? loadWords : nil, sleepWords, Self.words("HRV", hrv), Self.words("Burn", burn)])
    }

    public var bodyFoodWords: String {
        Self.said([scoreWords, band == nil ? loadWords : nil, sleepWords, kcal == nil && band == nil ? nil : foodWords])
    }

    public var largeWords: String {
        Self.said([
            bodyWords, Self.words("Resting heart rate", resting), Self.words("Breathing", breathing),
            band == nil ? nil : line,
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
