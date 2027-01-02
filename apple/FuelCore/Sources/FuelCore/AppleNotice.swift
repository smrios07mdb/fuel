import Foundation

/// The short notice after a double tap on the iPhone's back (`docs/body.md`, "A double tap on the iPhone").
public struct AppleNotice: Equatable, Sendable {
    public struct Row: Equatable, Sendable {
        public var name, said: String
    }

    public var title: String
    /// What was read, a row for each.
    public var rows: [Row] = []
    /// A line under it: mTOR's own number, or what to do.
    public var note: String
    /// One more line after the first picture, when a part is still missing.
    public var next: String?
    /// The id that Undo takes back. Nil with nothing to take back.
    public var undo: String?
    /// With `undo`, only this is taken back, and the log stays.
    public var added: AppleAdded?

    /// `shown` is the live number as the screens show it, as in `AppleOurs.saved`. `there` has the parts that were seen
    /// on the picture.
    public init(_ added: AppleScores.Added, shown: Double?, there: Set<ApplePart>) {
        let entry: Entry
        let score = { (one: Entry) in "Apple’s Readiness \(one.score ?? 0)" }
        let named = { (what: [String]) in what.formatted(.list(type: .and).locale(Locale(identifier: "en_US"))) }
        switch added {
        case .saved(let one):
            (entry, title, undo) = (one, "\(score(one)) saved", one.id)
            note = AppleOurs.saved(one.ours, shown: shown)
            next = Self.more(one)
        case .already(let one):
            (entry, title, undo) = (one, "Already saved: \(score(one))", one.id)
            note = "Two within two minutes count once."
        case .filled(let one, let new, _) where new.isEmpty:
            (entry, title) = (one, "Already saved: \(score(one))")
            note = "This picture had nothing to add."
        case .filled(let one, let new, let what):
            entry = one
            if new.isIn(one) {
                (title, note) = ("Added to \(score(one))", "Undo takes back only what was just added.")
                (undo, self.added) = (one.id, new)
                if !what.isEmpty {
                    let stay = what.count == 1 ? "stays" : "stay"
                    note += " This picture differs on \(named(what)), which \(stay) as saved."
                }
            } else {
                (title, note) = ("Undone", "\(score(one)) stays, without what was just added.")
            }
        case .differs(let one, let what):
            (entry, title) = (one, "Nothing changed")
            note = "This picture differs on \(named(what)). \(score(one)) stays as saved."
        case .noScore:
            self = .noScore
            return
        }
        let answers = entry.answers
        rows = ApplePart.allCases.map { Row(name: $0.name, said: Self.said($0, answers, seen: there.contains($0))) }
        if let sleep = entry.sleepScore { rows.append(Row(name: "Sleep score", said: "\(sleep)")) }
    }

    private init(title: String, note: String) { (self.title, self.note) = (title, note) }

    /// The page does not fit on one screen. Only after the first picture: Apple does not always list all three parts,
    /// and he would be told to scroll again for one that is not there. The sleep score is not asked for again: Apple's page may not have it.
    private static func more(_ entry: Entry) -> String? {
        let answers = entry.answers
        let whole = ApplePart.allCases.allSatisfy { answers.mark($0) != nil && answers.word($0) != nil }
        return whole ? nil : "Scroll down and double tap again."
    }

    /// "Lower than usual, raising".
    private static func said(_ part: ApplePart, _ answers: AppleAnswers, seen: Bool) -> String {
        guard answers.mark(part) != nil || answers.word(part) != nil else {
            return seen ? "Not read" : "Not on the screen"
        }
        let heading: String? =
            switch answers.mark(part) {
            case .raising: "raising"
            case .lowering: "lowering"
            default: nil
            }
        guard answers.word(part) != nil, let heading else { return answers.said(part) }
        return answers.said(part) + ", " + heading
    }

    public static let unread = AppleNotice(
        title: "Nothing saved",
        note: "Apple’s score could not be read. Open Readiness in Health, scroll to the top and double tap again.")
    public static let noScore = AppleNotice(
        title: "Nothing saved", note: "No score was read. Double tap at the top of Readiness first.")
    /// The file could not be written.
    public static let failed = AppleNotice(title: "Nothing saved", note: "mTOR could not save it. Double tap again.")
    public static let undone = AppleNotice(title: "Undone", note: "That score is no longer saved.")
}
