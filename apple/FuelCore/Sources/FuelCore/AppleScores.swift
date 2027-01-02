import Foundation

/// Under which heading Apple's Readiness lists each of the three things it is made of. Nil is one he did not answer,
/// which says nothing about what Apple showed. `activity` is the part Apple calls Fitness.
public struct AppleMarks: Codable, Equatable, Sendable {
    public enum Mark: String, Codable, Equatable, Sendable {
        /// `notShown` is his answer that Apple does not list it.
        case raising, lowering, notShown
    }

    public var activity, vitals, sleep: Mark?

    public init(activity: Mark? = nil, vitals: Mark? = nil, sleep: Mark? = nil) {
        (self.activity, self.vitals, self.sleep) = (activity, vitals, sleep)
    }

    var lowering: Int { [activity, vitals, sleep].count { $0 == .lowering } }
}

/// Apple's own word for each part. Kept as text, so that the phone keeps one it does not know (`docs/watch-sync.md`,
/// "Apple's score").
public struct AppleWords: Codable, Equatable, Sendable {
    public var activity, vitals, sleep: String?

    public init(activity: String? = nil, vitals: String? = nil, sleep: String? = nil) {
        (self.activity, self.vitals, self.sleep) = (activity, vitals, sleep)
    }
}

/// The three parts, in the order the watch asks them.
public enum ApplePart: CaseIterable, Sendable {
    case fitness, vitals, sleep

    public struct Word: Equatable, Sendable {
        /// What is saved, and what is read on the watch.
        public let id, name: String
    }

    public var name: String {
        switch self {
        case .fitness: "Fitness"
        case .vitals: "Vitals"
        case .sleep: "Sleep"
        }
    }

    /// Apple's words for it, then Other. Their order, and which of them are assumed, is in `docs/body.md`, "Apple's
    /// words". Fitness and Sleep say how recent days compare with usual, so Sleep is not about last night.
    public var words: [Word] {
        let words: [(String, String)] =
            switch self {
            case .fitness: [("reduced", "Lower than usual"), ("steady", "Steady"), ("increased", "Higher than usual")]
            case .vitals:
                [
                    ("favorable", "Favorable"), ("typical", "Typical"), ("slightlyOff", "Slightly Off"),
                    ("notablyOff", "Notably Off"),
                ]
            // "veryHigh", "high", "ok", "low" and "veryLow" are `levels`, so no comparison takes one of those ids.
            case .sleep:
                [("aboveUsual", "Higher than usual"), ("aboutUsual", "About usual"), ("belowUsual", "Lower than usual")]
            }
        return (words + [("other", "Other")]).map { Word(id: $0.0, name: $0.1) }
    }

    /// Apple's levels of a sleep score, which its page can say under Sleep Score in place of a sentence. A picture saves
    /// them, and the watch's list has none. Scores typed before Jan 1, 2027 have them too.
    public var levels: [Word] {
        guard self == .sleep else { return [] }
        return [("veryHigh", "Very High"), ("high", "High"), ("ok", "OK"), ("low", "Low"), ("veryLow", "Very Low")]
            .map { Word(id: $0.0, name: $0.1) }
    }
}

/// What he has put in for the three parts. A word and a heading are apart: neither is worked out from the other.
public struct AppleAnswers: Equatable, Sendable {
    public var marks = AppleMarks()
    public var words = AppleWords()

    public init() {}

    public func mark(_ part: ApplePart) -> AppleMarks.Mark? { marks[keyPath: Self.path(part).mark] }
    public func word(_ part: ApplePart) -> String? { words[keyPath: Self.path(part).word] }

    /// Raising or Lowering, in one tap. The same one again takes it away.
    public mutating func tap(_ mark: AppleMarks.Mark, of part: ApplePart) {
        marks[keyPath: Self.path(part).mark] = self.mark(part) == mark ? nil : mark
    }

    /// The same word again takes it away. A word is of a part that Apple shows, so it ends "Not shown".
    public mutating func pick(_ word: String, of part: ApplePart) {
        let same = self.word(part) == word
        words[keyPath: Self.path(part).word] = same ? nil : word
        if !same, mark(part) == .notShown { marks[keyPath: Self.path(part).mark] = nil }
    }

    /// A part Apple does not list has no word and no heading. Again takes it back.
    public mutating func notShown(_ part: ApplePart) {
        let was = mark(part) == .notShown
        marks[keyPath: Self.path(part).mark] = was ? nil : .notShown
        if !was { words[keyPath: Self.path(part).word] = nil }
    }

    /// What the part's row says: the word, else the heading, else that there is nothing yet.
    public func said(_ part: ApplePart) -> String {
        if let word = word(part) { return (part.words + part.levels).first { $0.id == word }?.name ?? word }
        return switch mark(part) {
        case nil: "Add"
        case .raising: "Raising"
        case .lowering: "Lowering"
        case .notShown: "Not shown"
        }
    }

    /// What `read` has that these lack, and the parts where the two say something else: nothing is new in those.
    func missing(from read: AppleAnswers) -> (new: AppleAnswers, differ: [ApplePart]) {
        var new = AppleAnswers(), differ: [ApplePart] = []
        for part in ApplePart.allCases {
            let path = Self.path(part)
            let mark = read.mark(part), word = read.word(part)
            // The watch's list has no level, so his Other there can stand for one.
            let stands = self.word(part) == "other" && part.levels.contains { $0.id == word }
            let otherMark = mark != nil && self.mark(part) != nil && self.mark(part) != mark
            let otherWord = word != nil && self.word(part) != nil && self.word(part) != word && !stands
            if otherMark || otherWord {
                differ.append(part)
                continue
            }
            if self.mark(part) == nil { new.marks[keyPath: path.mark] = mark }
            if self.word(part) == nil { new.words[keyPath: path.word] = word }
        }
        return (new, differ)
    }

    mutating func put(_ new: AppleAnswers) {
        for part in ApplePart.allCases {
            let path = Self.path(part)
            if let mark = new.mark(part) { marks[keyPath: path.mark] = mark }
            if let word = new.word(part) { words[keyPath: path.word] = word }
        }
    }

    /// Takes away what is as `added` has it.
    mutating func take(_ added: AppleAnswers) {
        for part in ApplePart.allCases {
            let path = Self.path(part)
            if mark(part) == added.mark(part) { marks[keyPath: path.mark] = nil }
            if word(part) == added.word(part) { words[keyPath: path.word] = nil }
        }
    }

    private static func path(_ part: ApplePart) -> (
        mark: WritableKeyPath<AppleMarks, AppleMarks.Mark?>, word: WritableKeyPath<AppleWords, String?>
    ) {
        switch part {
        case .fitness: (\.activity, \.activity)
        case .vitals: (\.vitals, \.vitals)
        case .sleep: (\.sleep, \.sleep)
        }
    }
}

/// What a second picture put into a log (`docs/body.md`, "A double tap on the iPhone"). Undo takes back just this.
public struct AppleAdded: Codable, Equatable, Sendable {
    public var marks = AppleMarks()
    public var words = AppleWords()
    public var sleepScore: Int?

    public init() {}

    public var isEmpty: Bool { self == AppleAdded() }

    /// For the notice's buttons, which take text.
    public var text: String { (try? String(decoding: JSONEncoder().encode(self), as: UTF8.self)) ?? "" }

    public init?(text: String) {
        guard let added = try? JSONDecoder().decode(AppleAdded.self, from: Data(text.utf8)) else { return nil }
        self = added
    }

    var answers: AppleAnswers {
        var answers = AppleAnswers()
        (answers.marks, answers.words) = (marks, words)
        return answers
    }

    /// False once Undo has taken it all back.
    func isIn(_ entry: Entry) -> Bool {
        var left = entry.answers
        left.take(answers)
        return left != entry.answers || (sleepScore != nil && entry.sleepScore == sleepScore)
    }
}

/// mTOR's own number at the moment one of Apple's was saved: the live ATP, the morning one, and its three parts, each
/// from -1 to 1. A part with nothing known is left out, which is not 0.
public struct AppleOurs: Codable, Equatable, Sendable {
    public var value, morning: Double?
    public var activity, vitals, sleep: Double?
    /// The points of the four parts that the live ATP had before those three. Only in scores saved then.
    public var load, heart, nap, history: Double?

    public init() {}

    /// Nil with no ATP that day. With a morning one and no live number, only the morning one.
    public init?(_ live: LiveReady?, _ body: PackBody?, day: String) {
        if let live, live.day == day {
            func shown(_ part: LiveReady.Part) -> Double? { part.known ? (part.number * 100).rounded() / 100 : nil }
            (value, morning) = (live.value, live.morning)
            (activity, vitals, sleep) = (shown(live.activity), shown(live.vitals), shown(live.sleep))
        } else if let body, body.off != true, let ready = body.ready, ready.day == day {
            morning = ready.value.rounded()
        } else {
            return nil
        }
    }

    /// A live number this old is not the one of now.
    static let fresh: Int64 = 60 * 60_000

    /// The same on the iPhone, from the files in `folder`, the one `fuel.json` is in: the live number that counts there
    /// (`LiveNumber`), as the whole score, and as the screens show it.
    public static func now(
        in folder: URL, _ body: PackBody?, now: Date = .now, timeZone: TimeZone = .current
    ) -> (ours: AppleOurs, shown: Double?)? {
        guard let body, body.off != true else { return nil }
        let (watch, mine) = ReadyLog.both(in: folder), day = body.day(at: now, timeZone: timeZone)
        let morning = body.ready.flatMap { $0.day == day ? $0.value.rounded() : nil }
        var ours = AppleOurs()
        if let live = LiveNumber.counting(mine: mine, watch: watch, day: day, morning: morning)?.record,
            live.worked >= now.milliseconds - fresh
        {
            // Nothing known is left out, as on the watch.
            func known(_ part: ReadyRecord.Part) -> Double? {
                part.mark == nil ? nil : (part.number * 100).rounded() / 100
            }
            (ours.value, ours.morning) = (live.value, live.morning)
            (ours.activity, ours.vitals, ours.sleep) = (known(live.activity), known(live.vitals), known(live.sleep))
            return (ours, live.shown ?? live.value)
        }
        guard let morning else { return nil }
        ours.morning = morning
        return (ours, nil)
    }

    /// The live number as the watch shows it at that moment, which can sit between two whole scores: 88, where `value`
    /// is 90. It is for the line after Save only, and is never kept or sent.
    public static func shown(_ live: LiveReady?, day: String) -> Double? {
        live.flatMap { $0.day == day ? $0.shown : nil }
    }

    /// The line under "Saved" on the watch. `shown` is the live number as the Body screen and the face show it now, so
    /// that the screens agree. What is kept for the fit stays the whole score.
    public static func saved(_ ours: AppleOurs?, shown: Double?) -> String {
        if let value = ours?.value { return "\(BodyScores.name) now \(Int(shown ?? value)) of 100" }
        if let morning = ours?.morning { return "\(BodyScores.name) this morning \(Int(morning))" }
        return "No \(BodyScores.name) today"
    }
}

extension Entry {
    public static let appleScores = 0...10
    public static let sleepScores = 0...100

    /// Apple's Readiness as he read it off the watch. `sleepScore` is Apple's too, asked for once a day. With no score it
    /// is what a picture of the lower part of Apple's page says, which is never kept as a log.
    public static func apple(
        _ score: Int?, marks: AppleMarks = .init(), words: AppleWords = .init(), sleepScore: Int? = nil, ours: AppleOurs?,
        at date: Date = .now, timeZone: TimeZone = .current, id: String = Entry.newID()
    ) -> Entry {
        var entry = Entry(.apple, at: date, timeZone: timeZone, id: id)
        entry.score = score
        var answers = AppleAnswers()
        (answers.marks, answers.words) = (marks, words)
        entry.answers = answers
        entry.sleepScore = sleepScore
        entry.ours = ours
        return entry
    }

    /// The marks and words of one of Apple's scores.
    var answers: AppleAnswers {
        get {
            var answers = AppleAnswers()
            (answers.marks, answers.words) = (marks ?? AppleMarks(), words ?? AppleWords())
            return answers
        }
        set {
            marks = newValue.marks == AppleMarks() ? nil : newValue.marks
            words = newValue.words == AppleWords() ? nil : newValue.words
            // An iPhone app from before the words would take it without them.
            version = words == nil ? Entry.appleVersion : Entry.appleWordsVersion
        }
    }

    /// Takes one of them back. Not an `undo`, which is the page's: the page never sees Apple's scores. It has the
    /// version of what it takes back, so that no app takes the one without being able to take the other.
    public static func appleUndo(
        of score: Entry, at date: Date = .now, timeZone: TimeZone = .current, id: String = Entry.newID()
    ) -> Entry {
        var entry = Entry(.apple, at: date, timeZone: timeZone, id: id)
        entry.of = score.id
        entry.version = score.version
        return entry
    }
}

/// Apple's scores on the phone, in a file of their own beside `fuel.json`: that one goes to iCloud Drive each day, and
/// these hold numbers made from health readings (`docs/body.md`, "Apple's score beside ours").
public final class AppleScores: @unchecked Sendable {
    public static let file = "Apple/scores.json"
    /// The pack names an id this long after it last arrived, as the page does with the others.
    static let keepID: Int64 = 60 * 86_400_000

    /// One id that came. `score` is nil for one taken back, and for what took it back.
    private struct Kept: Codable, Equatable {
        var id: String
        /// When it last arrived.
        var came: Int64
        var score: Entry?
        /// True for one that the iPhone read from a picture. The watch never sent it, so no pack names it.
        var read: Bool?
        /// True for one typed on the watch whose score a picture has shown since: a picture with none may then fill it.
        var pictured: Bool?
    }

    /// Two logs no further apart than this, in milliseconds, count once.
    static let once: Int64 = 2 * 60_000

    /// A second picture this long after a log the iPhone read, or after a typed one that a picture has shown, fills in
    /// what that one lacks.
    static let more: Int64 = 5 * 60_000

    /// About this many days of scores settle the rule (`docs/body.md`).
    static let goalDays = 28

    /// What Settings on the phone says.
    public struct Summary: Codable, Equatable, Sendable {
        public var count = 0
        /// On how many days there is a score, and how many it takes.
        public var days = 0
        public var goal = AppleScores.goalDays
        /// How many scores have two or more marks lowering.
        public var twoLowering = 0
        /// How many of them have a live number of ours to compare with.
        public var compared = 0
        /// The mean distance between the two on Apple's 0 to 10. Nil with none to compare.
        public var off: Double?
        /// The days of the first and the last one, yyyy-MM-dd.
        public var first, last: String?
    }

    private let url: URL
    private let lock = NSLock()

    /// `folder` is the one `fuel.json` is in.
    public init(folder: URL) { url = folder.appending(path: Self.file) }

    /// Moves what the watch sent of these from the inbox to the file. True when there was any: the watch is owed a pack.
    /// The file is written before the inbox lets go, so a stop in between only has it done again.
    @discardableResult
    public func take(from inbox: Inbox, now: Date = .now) throws -> Bool {
        lock.lock()
        defer { lock.unlock() }
        let new = try inbox.waiting().compactMap(Self.entry)
        guard !new.isEmpty else { return false }
        var kept = try Files.list(Kept.self, at: url)
        let time = now.milliseconds
        func note(_ id: String, taken: Bool = false, score: Entry? = nil) {
            if let index = kept.firstIndex(where: { $0.id == id }) {
                kept[index].came = time
                if taken { kept[index].score = nil }
            } else {
                kept.append(Kept(id: id, came: time, score: score))
            }
        }
        // First what takes one back: its score may be behind it.
        for entry in new {
            guard let of = entry.of else { continue }
            note(of, taken: true)
            note(entry.id)
        }
        for entry in new where entry.of == nil { note(entry.id, score: entry) }
        kept.removeAll { $0.score == nil && $0.came < time - Self.keepID }
        try write(kept)
        try inbox.remove(Set(new.map(\.id)))
        return true
    }

    /// What became of a score that the iPhone read from a picture.
    public enum Added: Equatable, Sendable {
        case saved(Entry)
        /// Nothing was saved: this one, with another score, was typed on the watch within two minutes of it.
        case already(Entry)
        /// This one, saved a few minutes before, now has these too. With nothing to add, nothing changed. Where the
        /// picture says something else than this one is named, and is as it was.
        case filled(Entry, AppleAdded, differs: [String] = [])
        /// Nothing changed: the picture says something else than this one, about what is named here.
        case differs(Entry, [String])
        /// Nothing was saved: a picture with no score, and no log to add it to.
        case noScore
    }

    /// Keeps what the iPhone read from a picture (`docs/watch-sync.md`, "Apple's score"). Take in first what waits in the
    /// inbox. `entry` has no score when the picture has none.
    public func add(_ entry: Entry) throws -> Added {
        lock.lock()
        defer { lock.unlock() }
        var kept = try Files.list(Kept.self, at: url)
        let standing = Self.standing(kept)
        let read = Set(kept.filter { $0.read == true }.map(\.id))
        // One typed on the watch this near has the score of now. An older read one may not. With the same score, the
        // picture fills in what was not typed.
        if let score = entry.score,
            let near = standing.last(where: { !read.contains($0.id) && abs($0.at - entry.at) <= Self.once })
        {
            guard score == near.score else { return .already(near) }
            if let index = kept.firstIndex(where: { $0.id == near.id }), kept[index].pictured != true {
                kept[index].pictured = true
                try write(kept)
            }
            return try fill(near, with: entry, among: standing, &kept)
        }
        // A picture of the lower part of the page has no score. It can be of a typed one that a picture has shown.
        let shown = entry.score == nil ? Set(kept.filter { $0.pictured == true }.map(\.id)) : []
        let open = read.union(shown)
        if let near = standing.last(where: { open.contains($0.id) && abs($0.at - entry.at) <= Self.more }) {
            return try fill(near, with: entry, among: standing, &kept)
        }
        guard entry.score != nil else { return .noScore }
        if let near = standing.last(where: { abs($0.at - entry.at) <= Self.once }) { return .already(near) }
        var entry = entry
        if standing.contains(where: { $0.day == entry.day && $0.sleepScore != nil }) { entry.sleepScore = nil }
        kept.append(Kept(id: entry.id, came: entry.at, score: entry, read: true))
        try write(kept)
        return .saved(entry)
    }

    /// Puts into `one` what it lacks and `second` has. What was there first is never replaced.
    private func fill(_ one: Entry, with second: Entry, among standing: [Entry], _ kept: inout [Kept]) throws -> Added {
        let (new, parts) = one.answers.missing(from: second.answers)
        var differ = parts.map(\.name)
        // Another score is another reading: nothing is taken from it.
        if let score = second.score, score != one.score { return .differs(one, ["the score"] + differ) }
        if let sleep = second.sleepScore, let had = one.sleepScore, sleep != had { differ.append("the sleep score") }
        var added = AppleAdded()
        (added.marks, added.words) = (new.marks, new.words)
        // The sleep score is on one log of the day: the first that got one.
        let had = standing.contains { $0.day == one.day && $0.sleepScore != nil }
        if !had { added.sleepScore = second.sleepScore }
        guard !added.isEmpty, let index = kept.firstIndex(where: { $0.id == one.id }), var score = kept[index].score
        else { return differ.isEmpty ? .filled(one, AppleAdded()) : .differs(one, differ) }
        var answers = score.answers
        answers.put(new)
        score.answers = answers
        if let sleep = added.sleepScore { score.sleepScore = sleep }
        kept[index].score = score
        try write(kept)
        return .filled(Self.standing(kept).first { $0.id == one.id } ?? score, added, differs: differ)
    }

    /// Undo of what a second picture added. The score stays.
    public func takeBack(_ added: AppleAdded, from id: String) throws {
        lock.lock()
        defer { lock.unlock() }
        var kept = try Files.list(Kept.self, at: url)
        guard let index = kept.firstIndex(where: { $0.id == id }), var score = kept[index].score else { return }
        var answers = score.answers
        answers.take(added.answers)
        score.answers = answers
        if score.sleepScore == added.sleepScore { score.sleepScore = nil }
        kept[index].score = score
        try write(kept)
    }

    /// Undo of one of them.
    public func takeBack(_ id: String) throws {
        lock.lock()
        defer { lock.unlock() }
        var kept = try Files.list(Kept.self, at: url)
        guard let index = kept.firstIndex(where: { $0.id == id && $0.score != nil }) else { return }
        kept[index].score = nil
        try write(kept)
    }

    /// The ids for the pack: the watch stops sending these.
    public func added(now: Date = .now) throws -> [String] {
        try list().filter { $0.read != true && $0.came >= now.milliseconds - Self.keepID }.map(\.id)
    }

    /// The scores that stand, oldest first.
    public func scores() throws -> [Entry] {
        Self.standing(try list())
    }

    /// One typed on the watch can arrive after one the iPhone read within two minutes of it: then the typed one counts.
    /// The watch does not know what the iPhone read, and may ask for the sleep score again: then the day's first counts.
    private static func standing(_ kept: [Kept]) -> [Entry] {
        let typed = kept.filter { $0.read != true }.compactMap(\.score)
        let read = kept.filter { $0.read == true }.compactMap(\.score)
            .filter { one in !typed.contains { abs($0.at - one.at) <= once } }
        var asked: Set<String> = []
        return (typed + read).sorted { $0.at < $1.at }.map { one in
            var one = one
            if one.sleepScore != nil, !asked.insert(one.day).inserted { one.sleepScore = nil }
            return one
        }
    }

    /// The one with this id, if it still stands.
    public func score(_ id: String) throws -> Entry? { try scores().first { $0.id == id } }

    public func summary() throws -> Summary { Self.summary(try scores()) }

    static func summary(_ scores: [Entry]) -> Summary {
        // Ours counts as a tenth of itself, on Apple's scale.
        let off = scores.compactMap { one -> Double? in
            guard let score = one.score, let value = one.ours?.value else { return nil }
            return abs(value / 10 - Double(score))
        }
        return Summary(
            count: scores.count, days: Set(scores.map(\.day)).count,
            twoLowering: scores.count { ($0.marks?.lowering ?? 0) >= 2 }, compared: off.count, off: BodyScores.mean(off).map { ($0 * 10).rounded() / 10 },
            first: scores.map(\.day).min(), last: scores.map(\.day).max())
    }

    /// Nil for the page's entries, and for one this version cannot read: both stay in the inbox.
    private static func entry(_ text: String) -> Entry? {
        guard let entry = try? JSONDecoder().decode(Entry.self, from: Data(text.utf8)), entry.format == Entry.format,
            entry.kind == .apple, entry.version <= Entry.appleWordsVersion,
            entry.of != nil || entry.score.map(Entry.appleScores.contains) == true,
            entry.sleepScore.map(Entry.sleepScores.contains) != false
        else { return nil }
        return entry
    }

    private func list() throws -> [Kept] {
        lock.lock()
        defer { lock.unlock() }
        return try Files.list(Kept.self, at: url)
    }

    /// Not closed while the phone is locked: one may arrive then.
    private func write(_ kept: [Kept]) throws {
        var folder = url.deletingLastPathComponent()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try folder.setResourceValues(values)
        try Files.write(try JSONEncoder().encode(kept), to: url)
    }
}
