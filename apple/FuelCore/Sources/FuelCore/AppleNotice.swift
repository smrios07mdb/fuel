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
    /// The id that Undo takes back. Nil with nothing to take back.
    public var undo: String?

    /// `shown` is the live number as the screens show it, as in `AppleOurs.saved`. `there` has the parts that were seen
    /// on the picture.
    public init(_ added: AppleScores.Added, shown: Double?, there: Set<ApplePart>) {
        let entry: Entry
        switch added {
        case .saved(let one):
            (entry, title) = (one, "Apple’s Readiness \(one.score ?? 0) saved")
            note = AppleOurs.saved(one.ours, shown: shown)
        case .already(let one):
            (entry, title) = (one, "Already saved: Apple’s Readiness \(one.score ?? 0)")
            note = "Two within two minutes count once."
        }
        undo = entry.id
        var answers = AppleAnswers()
        (answers.marks, answers.words) = (entry.marks ?? AppleMarks(), entry.words ?? AppleWords())
        rows = ApplePart.allCases.map { Row(name: $0.name, said: Self.said($0, answers, seen: there.contains($0))) }
        if let sleep = entry.sleepScore { rows.append(Row(name: "Sleep score", said: "\(sleep)")) }
    }

    private init(title: String, note: String) { (self.title, self.note) = (title, note) }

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
    /// The file could not be written.
    public static let failed = AppleNotice(title: "Nothing saved", note: "mTOR could not save it. Double tap again.")
    public static let undone = AppleNotice(title: "Undone", note: "That score is no longer saved.")
}
