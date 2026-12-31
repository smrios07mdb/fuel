import Foundation

/// Sleep, Ready and Load as the Body screen and the watch face show them at one time. The numbers come from the
/// phone's pack. A day changes what is shown: a score from before today is dimmed.
public struct BodyFace: Equatable, Sendable {
    /// The kinds of the parts. They never change (`docs/watch-sync.md`).
    public static let readyKind = "FuelReady"
    public static let loadKind = "FuelLoad"
    /// What a tap on a part opens: the Body screen.
    public static let link = URL(string: "fuel://body")!

    /// Whether the ATP parts have to be drawn again after the live number was worked out: when the number they show
    /// changed, its whole score, or the day. The number shown can move inside one whole score, as 74 to 66 does, and the
    /// Body screen shows that at once.
    public static func redraws(from old: LiveReady?, to new: LiveReady?) -> Bool {
        old?.shown != new?.shown || old?.value != new?.value || old?.day != new?.day
    }

    /// The word of each Ready band, as in `scores.json`.
    public enum Band: String, Equatable, Sendable, CaseIterable {
        case go = "Go"
        case easeOff = "Ease off"
        case rest = "Rest"
    }

    /// The word of each range of the live ATP, as in `scores.json` under `live`. They are the live number's own, on its 0
    /// to 10: the morning ATP keeps the three bands above.
    public enum Live: String, Equatable, Sendable, CaseIterable {
        case charged = "Charged"
        case steady = "Steady"
        case low = "Low"
        case empty = "Empty"

        /// The morning band it shares a colour with. The Load to aim for is the morning's, and under another colour it
        /// would read as that colour's.
        public var band: Band {
            switch self {
            case .charged, .steady: .go
            case .low: .easeOff
            case .empty: .rest
            }
        }
    }

    public struct Dial: Equatable, Sendable {
        /// Two dashes when there is no score.
        public let text: String
        /// How much of the ring is filled, from 0 to 1.
        public let part: Double
        /// From before today.
        public let old: Bool

        public static let unknown = Dial(text: "--", part: 0, old: false)

        init(text: String, part: Double, old: Bool) {
            (self.text, self.part, self.old) = (text, min(max(part, 0), 1), old)
        }
    }

    /// The title of the block and the line under it.
    public struct Block: Equatable, Sendable {
        public let title, line: String

        public init(title: String, line: String) { (self.title, self.line) = (title, line) }
    }

    /// The line under the drawings of the Body screen, "Load aim 11.5 to 14.5". The screen sets the range bold.
    public struct Aim: Equatable, Sendable {
        /// "Load aim". "Morning aim" once the live band is another one, as the range is the morning's.
        public let lead: String
        /// "11.5 to 14.5" or "under 8". Nil when `lead` says that there is no range.
        public let range: String?

        public init(_ lead: String, _ range: String?) { (self.lead, self.range) = (lead, range) }
    }

    /// From when it is shown.
    public let date: Date
    public let sleep, ready, load, resting: Dial
    /// True when `resting` is Apple's value for the day.
    public let restingDaily: Bool
    /// Only for today's Ready: the band whose colour Tor has. In a face made with a live number, `ready` is that number,
    /// and this is the band its range shares a colour with.
    public let band: Band?
    /// The range of the live number. Nil with none, when `band` is the morning's own.
    public let live: Live?
    /// The word beside the number: the live range's, else the morning band's.
    public let word: String?
    /// "7-day HRV up", which VoiceOver says after today's Ready. Nil with too few nights to say.
    public let trend: String?
    /// Today's Load to aim for, on the scale of `load.part`. Nil with no range, or no Ready of today.
    public let loadAim: ClosedRange<Double>?
    /// The words for `loadAim`. Nil with no Ready of today. A day with Ready and no range says so here.
    public let aim: Aim?
    /// "This morning 72", on the Body screen while `ready` is a live number. Nil with none.
    public let morningSays: String?
    /// Today's readings that are far above usual, such as "Wrist temp up". Nil when none is.
    public let warning: String?
    public let block: Block
    /// Load's colour, a choice in Settings on the iPhone (`docs/three-cells.md`). The Body screen and the round Load
    /// face part read it here and nowhere else. `coloured(by:)` takes it from the pack. With no pack, none in it or a
    /// word this version does not know, it is what a new install has.
    public var loadColour = LoadColour.first
    /// Today has a Ready, so `block` is the band's.
    private let saysBand: Bool

    /// With `live`, today's Ready is the live one, as the face parts and the Body screen show it. Today is the day he woke up
    /// on, also past midnight, until the watch has read the next night (`slept`) or the phone sends the next day.
    public init(
        _ body: PackBody?, live: LiveReady? = nil, slept: Bool = false, at date: Date, timeZone: TimeZone = .current
    ) {
        let today = body?.day(at: date, slept: slept, timeZone: timeZone) ?? Day.name(date, timeZone: timeZone)
        func whole(_ value: Double) -> String { String(Int(value.rounded())) }
        self.date = date
        sleep = body?.sleep.map { Dial(text: whole($0.value), part: $0.value / 100, old: $0.day < today) } ?? .unknown
        let now = body?.ready.flatMap { $0.day < today ? nil : $0 }
        let live = now == nil || live?.day != today ? nil : live
        ready =
            body?.ready.map {
                let value = live?.shown ?? $0.value
                return Dial(text: whole(value), part: value / 100, old: $0.day < today)
            } ?? .unknown
        // A phone app from before Load ran to 21 sends no top, and its Load runs to 10.
        let top = body?.loadTop ?? 10
        // The Load and the ends of its aim are as they show, with one decimal, so that a drawing compares what is read.
        func shown(_ value: Double) -> Double { Double(Self.one(value)) ?? value }
        load =
            body?.load.map { Dial(text: Self.one($0.value), part: shown($0.value) / top, old: $0.day < today) }
            ?? .unknown
        resting = body?.resting.map { Dial(text: whole($0.value), part: 0, old: $0.day < today) } ?? .unknown
        restingDaily = body?.resting?.daily == true

        let range = live?.band.flatMap(Live.init)
        let word = live?.band ?? now?.band
        let morning = now?.band.flatMap(Band.init)
        (self.live, self.word) = (range, word)
        // A word this version does not know has no colour, of either score.
        band = live == nil ? morning : range?.band
        morningSays = live?.words
        // The Load range is the morning's: under another band's colour it would read as that band's.
        let moved = live != nil && band != morning
        // With no low end the range starts at nothing, as the words "under 8" do.
        loadAim = now?.to.flatMap { to in
            guard top > 0 else { return nil }
            let low = min(max(shown(now?.from ?? 0) / top, 0), 1)
            return low...min(max(shown(to) / top, low), 1)
        }
        aim =
            if loadAim != nil, let to = now?.to {
                Aim(moved ? "Morning aim" : "Load aim", Self.range(now?.from, to))
            } else if now != nil, body?.off != true {
                Aim(Self.noRange, nil)
            } else {
                nil
            }
        saysBand = now != nil && body?.off != true
        trend = body?.off == true ? nil : now?.trend.map { "7-day HRV \($0)" }
        // A pack kept from a version that also warned of a reading far below usual may hold one: it is not shown.
        let far = (body.flatMap { $0.off == true || $0.day < today ? nil : $0.warnings } ?? []).filter { $0.diff > 0 }
        warning = far.isEmpty ? nil : far.map(\.short).joined(separator: ", ")
        block =
            if body?.off == true {
                Block(title: "No scores yet", line: "Connect Apple Health on your iPhone.")
            } else if let now {
                Block(
                    title: word ?? BodyScores.name,
                    line: Self.aim(now.from, now.to, moved ? "Morning aim" : "Aim for Load"))
            } else if let body, body.learning == true, body.day >= today {
                Block(title: "Learning your usual", line: "\(BodyScores.name) needs more nights.")
            } else if let body, body.day >= today, body.sleep == nil, body.ready == nil, body.load == nil {
                // Opened today, and Apple Health has nothing: opening it again would not help.
                Block(title: "No readings yet", line: "Wear your watch to bed.")
            } else if let body, body.day >= today {
                Block(title: "No \(BodyScores.name) today", line: Self.why(body.why))
            } else {
                // The phone has not been opened today, or never.
                Block(
                    title: body == nil ? "No scores yet" : "No \(BodyScores.name) today",
                    line: "Open mTOR on your iPhone.")
            }
    }

    /// The block as the Body screen draws it: only what is missing. Nil on a day with a Ready, when Tor says the band
    /// alone, by its colour and its eyes.
    public var screenBlock: Block? { saysBand ? nil : block }

    private static func why(_ why: String?) -> String {
        switch why.flatMap(BodyScores.Why.init) {
        case .noSleep: "No sleep was recorded."
        case .nightAhead: "It needs your night’s sleep."
        case .noHRV: "No variability readings."
        case .fewHRV: "Too few variability readings."
        case nil: "Needs last night’s readings."
        }
    }

    /// 6 is "6" and 6.5 is "6.5".
    private static func short(_ load: Double) -> String { load == load.rounded() ? String(Int(load)) : one(load) }

    private static func one(_ value: Double) -> String {
        value.formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "en_US")))
    }

    private static let noRange = "No Load range yet"

    /// The phone's words (`aimOf` in `page/today.js`).
    private static func aim(_ from: Double?, _ to: Double?, _ words: String) -> String {
        guard let to else { return noRange }
        return "\(words) \(range(from, to))"
    }

    private static func range(_ from: Double?, _ to: Double) -> String {
        guard let from, from > 0 else { return "under \(short(to))" }
        return "\(short(from)) to \(short(to))"
    }

    /// The one line beside the time. It has no colour. The face draws it, so it cannot be dimmed: an old number is two
    /// dashes there, or it would be read as today's.
    public var line: String { line(word) }
    /// For a face with less room: ATP and its word alone, as the word says that the range changed.
    public var bandLine: String { word.map { "\(BodyScores.name) \(ready.text), \($0)" } ?? line }
    /// For the least room.
    public var shortLine: String { line(nil) }

    private func line(_ word: String?) -> String {
        func now(_ dial: Dial) -> String { dial.old ? Dial.unknown.text : dial.text }
        return "\(BodyScores.name) \([now(ready), word].compactMap { $0 }.joined(separator: ", ")) · LOAD \(now(load))"
    }

    /// Sleep or Load under the range in the rectangle. Each has its own day, so each is dimmed by itself.
    public struct Under: Equatable, Sendable {
        public let text: String
        public let old: Bool
    }

    /// Nothing with neither score, which leaves the room to the words above.
    public var under: [Under] {
        guard sleep != .unknown || load != .unknown else { return [] }
        return [Under(text: "SLEEP \(sleep.text)", old: sleep.old), Under(text: "LOAD \(load.text)", old: load.old)]
    }

    /// Read out in place of the drawing.
    public var wideWords: String {
        // With a word, the title is that word, which the score's words already have.
        let words = [readyWords, word == nil ? block.title : nil, block.line]
        let under = under.isEmpty ? [] : [sleepWords, loadWords]
        return (words.compactMap { $0 } + under)
            .map { $0.hasSuffix(".") ? String($0.dropLast()) : $0 }
            .joined(separator: ". ")
    }

    /// "ATP, 72 of 100, Go", then the trend.
    public var readyWords: String {
        let number = ready == .unknown ? "no number yet" : "\(ready.text) of 100"
        return [BodyScores.name, number, word, ready.old ? "from an earlier day" : nil, trend]
            .compactMap { $0 }.joined(separator: ", ")
    }
    public var loadWords: String { Self.words("Load", load) }
    public var sleepWords: String { Self.words("Sleep", sleep) }

    private static func words(_ name: String, _ dial: Dial) -> String {
        dial == .unknown ? "\(name), no number yet"
            : [name + " " + dial.text, dial.old ? "from an earlier day" : nil].compactMap { $0 }.joined(separator: ", ")
    }

    /// Now, and when today's scores become old: the next midnight, or later while the day goes on. It only reads the folder.
    public static func timeline(
        folder: URL?, live: LiveReady? = nil, now: Date = .now, timeZone: TimeZone = .current
    ) -> [BodyFace] {
        let pack = folder.flatMap { try? WatchStore(folder: $0, now: now, readOnly: true) }?.pack
        let body = pack?.body
        let slept = LiveDay.kept(in: folder, body, now: now, calendar: HealthDays.calendar(timeZone)).slept == true
        let ends = body?.dayEnds(after: now, slept: slept, timeZone: timeZone) ?? Day.next(now, timeZone: timeZone)
        return [now, ends].map {
            BodyFace(body, live: live, slept: slept, at: $0, timeZone: timeZone).coloured(by: pack)
        }
    }

    /// The same face with Load's colour as the pack has it (`docs/watch-sync.md`, "The two colours in the pack"). The
    /// watch has no card, so it takes this choice only.
    public func coloured(by pack: Pack?) -> BodyFace {
        var face = self
        face.loadColour = pack?.loadColour ?? .first
        return face
    }
}
