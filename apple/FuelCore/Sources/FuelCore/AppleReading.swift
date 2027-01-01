import Foundation

/// A word on a picture and its place. All four are in widths of the picture, from its top left corner.
public struct PictureWord: Equatable, Sendable {
    public var text: String
    public var x, y, width, height: Double
    /// How sure the reader of the picture is, 0 to 1.
    public var sure: Double

    public init(_ text: String, x: Double, y: Double, width: Double, height: Double, sure: Double = 1) {
        (self.text, self.x, self.y, self.width, self.height, self.sure) = (text, x, y, width, height, sure)
    }

    var middle: Double { y + height / 2 }
}

/// What a picture of Apple's Readiness page says (`docs/body.md`, "A double tap on the iPhone"). Anything that is not
/// plainly there stays out: a number is never guessed.
public struct AppleReading: Equatable, Sendable {
    /// 0 to 10.
    public var score: Int
    /// Last night's, 0 to 100.
    public var sleepScore: Int?
    public var answers = AppleAnswers()

    /// Nil when the score cannot be read. `lines` are the lines of text on the picture, in any order.
    public init?(_ lines: [[PictureWord]]) {
        let lines = lines.filter { !$0.isEmpty }.map(Line.init).sorted { $0.middle < $1.middle }
        let headings = lines.filter { $0.heading != nil }
        // The two cards are over the first heading.
        let top = headings.first.map { first in lines.filter { $0.middle < first.middle } } ?? lines
        guard let score = Self.number("readiness", in: top, Entry.appleScores, agrees: Self.agrees) else { return nil }
        self.score = score
        sleepScore = Self.number("sleep", in: top, Entry.sleepScores) { _, _ in true }
        if let first = headings.first { answers = Self.parts(lines.filter { $0.middle >= first.middle }) }
    }

    private struct Line {
        let words: [PictureWord]
        init(_ words: [PictureWord]) { self.words = words }

        var text: String { words.map(\.text).joined(separator: " ") }
        var middle: Double { words.map(\.middle).reduce(0, +) / Double(words.count) }
        var height: Double { words.map(\.height).max() ?? 0 }
        var top: Double { words.map(\.y).min() ?? 0 }
        var foot: Double { words.map { $0.y + $0.height }.max() ?? 0 }

        var heading: AppleMarks.Mark? {
            let text = text.lowercased()
            return text.contains("raising your score") ? .raising : text.contains("lowering your score") ? .lowering : nil
        }
    }

    // MARK: The two cards

    /// Apple's words for the four ranges of Readiness (`docs/body.md`, "What Apple says its readiness score counts"). The
    /// card must have exactly one, and the number must be in its range: with none there is nothing to check it against.
    private static let ranges = [("recover", 0...1), ("pace yourself", 2...4), ("ready", 5...7), ("go for it", 8...10)]

    private static func agrees(_ score: Int, _ card: String) -> Bool {
        let said = ranges.filter { card.firstMatch(of: try! Regex("\\b\($0.0)\\b")) != nil }
        return said.count == 1 && said[0].1.contains(score)
    }

    /// The names of cards among the lines. One starts a line, after no more than an icon that was read as a sign, or stands
    /// well apart from the word before it: cards side by side can be read as one line.
    private static func names(_ lines: [Line]) -> [PictureWord] {
        lines.flatMap { line in
            line.words.indices.filter { i in
                guard ["readiness", "sleep"].contains(line.words[i].text.lowercased()) else { return false }
                let isText = { (word: PictureWord) in word.text.contains { $0.isLetter || $0.isNumber } }
                guard line.words[..<i].contains(where: isText) else { return true }
                let before = line.words[i - 1]
                return line.words[i].x - before.x - before.width > line.words[i].height
            }.map { line.words[$0] }
        }
    }

    /// The picture beside a card's name starts up to this much before the name.
    private static let icon = 0.08

    /// Where the card with this name can be: down to the next name or `foot`, and across to the card beside it.
    private static func place(_ own: PictureWord, among names: [PictureWord], foot: Double) -> Box {
        func beside(_ other: PictureWord) -> Bool { abs(other.middle - own.middle) < max(other.height, own.height) }
        let row = names.filter(beside), under = names.filter { !beside($0) && $0.middle > own.middle }
        return Box(
            left: row.contains { $0.x < own.x } ? own.x - icon : 0,
            right: (row.filter { $0.x > own.x }.map(\.x).min()).map { $0 - icon } ?? 1, top: own.middle - own.height,
            foot: under.map { $0.middle - $0.height }.min() ?? foot)
    }

    /// A part of the picture, in widths of it.
    public struct Box: Equatable, Sendable {
        public var left, right, top, foot: Double

        public func contains(_ word: PictureWord) -> Bool {
            let across = word.x + word.width / 2
            return across >= left && across < right && word.middle > top && word.middle < foot
        }
    }

    /// Where the score can be, for a second look at a picture on which it was not found: a digit that stands alone is
    /// easily missed. `under` is where the card's name ends.
    public static func cards(_ lines: [[PictureWord]]) -> [(place: Box, under: Double)] {
        let lines = lines.filter { !$0.isEmpty }.map(Line.init)
        let foot = lines.filter { $0.heading != nil }.map(\.top).min() ?? lines.map(\.foot).max() ?? 0
        let names = names(lines.filter { $0.middle < foot })
        return names.filter { $0.text.lowercased() == "readiness" }
            .map { (place($0, among: names, foot: foot), $0.y + $0.height) }
    }

    /// How much higher than all other lines on its card a score is. It was 1.34 times and more on the made-up pictures.
    private static let large = 1.3

    /// The number on the card with this name. Nil when there is none, or more than one that it could be.
    private static func number(
        _ name: String, in lines: [Line], _ range: ClosedRange<Int>, agrees: (Int, String) -> Bool
    ) -> Int? {
        let names = names(lines)
        var found: Set<Int> = []
        for own in names where own.text.lowercased() == name {
            let card = place(own, among: names, foot: .infinity)
            var numbers: [(word: PictureWord, value: Int?)] = []
            let said = lines.flatMap(\.words).filter { $0 != own && card.contains($0) }.map { $0.text.lowercased() }
            for line in lines {
                for (i, word) in line.words.enumerated() where word != own && card.contains(word) {
                    // The 10 of "7 of 10" or "7 / 10".
                    if i > 0, ["of", "/"].contains(line.words[i - 1].text.lowercased()) { continue }
                    // A large 0 that stands alone is read as an O. No other word on the card is one letter.
                    if word.text == "O", said.contains("recover") {
                        numbers.append((word, 0))
                        continue
                    }
                    guard word.text.contains(where: \.isNumber) else { continue }
                    let whole = word.text.hasSuffix("/10") ? String(word.text.dropLast(3)) : word.text
                    let plain = whole.allSatisfy { $0.isASCII && $0.isNumber }
                    numbers.append((word, plain && word.sure >= 0.5 ? Int(whole) : nil))
                }
            }
            // The score is the largest by far. A date or the ends of a scale are small.
            numbers.sort { $0.word.height > $1.word.height }
            guard let first = numbers.first else { continue }
            // With the score itself missed, a date or "last 6 days" can be all that is left. Words on one line have the
            // height of that line, so only the other lines tell how high small text is.
            let others = lines.filter { !$0.words.contains(first.word) }.flatMap(\.words).filter(card.contains)
            guard first.word.height >= large * (others + [own]).map(\.height).max()! else { continue }
            if numbers.count > 1, numbers[1].word.height * 1.4 > first.word.height { return nil }
            guard let value = first.value, range.contains(value), agrees(value, said.joined(separator: " ")) else {
                return nil
            }
            found.insert(value)
        }
        return found.count == 1 ? found.first : nil
    }

    // MARK: The three parts

    private static let titles: [(ApplePart, String)] = [
        (.fitness, "Fitness"), (.vitals, "Vitals"), (.sleep, "Sleep Score"), (.sleep, "Sleep"),
    ]

    /// The part a line names, with what else is on the line. "Sleep score has been" is a sentence and names none.
    private static func title(_ line: Line) -> (part: ApplePart, rest: String)? {
        for (part, title) in titles where line.text.hasPrefix(title) {
            let rest = line.text.dropFirst(title.count)
            guard rest.first?.isLetter != true else { continue }
            // Such as the arrow of a row that opens.
            let words = rest.drop { !$0.isLetter }
            if words.isEmpty { return (part, "") }
            if words.first?.isUppercase == true, words.count > 1 { return (part, String(words)) }
        }
        return nil
    }

    /// `lines` start at the first heading, from the top down.
    private static func parts(_ lines: [Line]) -> AppleAnswers {
        struct Found {
            var mark: AppleMarks.Mark, text: String
        }
        var found: [ApplePart: [Found]] = [:]
        var mark: AppleMarks.Mark?
        var open: (part: ApplePart, foot: Double)?
        for line in inReadingOrder(lines) {
            if let heading = line.heading {
                (mark, open) = (heading, nil)
            } else if let mark, let title = title(line) {
                found[title.part, default: []].append(Found(mark: mark, text: title.rest))
                open = (title.part, line.foot)
            } else if let now = open {
                // What stands far under a part is not about it.
                guard line.top - now.foot < 2 * line.height else {
                    open = nil
                    continue
                }
                found[now.part]![found[now.part]!.count - 1].text += " " + line.text
                open = (now.part, max(now.foot, line.foot))
            }
        }
        var answers = AppleAnswers()
        // One that is there twice, such as under both headings, says nothing for sure.
        for (part, all) in found where all.count == 1 {
            answers.tap(all[0].mark, of: part)
            if let word = word(all[0].text, of: part) { answers.pick(word, of: part) }
        }
        return answers
    }

    /// Lines side by side go from left to right.
    private static func inReadingOrder(_ lines: [Line]) -> [Line] {
        var rows: [[Line]] = []
        for line in lines {
            if let last = rows.last?.first, abs(last.middle - line.middle) < min(last.height, line.height) / 2 {
                rows[rows.count - 1].append(line)
            } else {
                rows.append([line])
            }
        }
        return rows.flatMap { $0.sorted { $0.words[0].x < $1.words[0].x } }
    }

    /// What each of Apple's words looks like in its line, and how a line can start before it (`docs/body.md`, "Apple's
    /// words").
    private static func known(_ part: ApplePart) -> (words: [(id: String, says: [String])], starts: [String]) {
        switch part {
        case .fitness:
            (
                [("reduced", ["lower than usual"]), ("steady", ["steady"]), ("increased", ["higher than usual"])],
                ["your activity has been "]
            )
        case .vitals:
            (
                [
                    ("favorable", ["favorable"]), ("typical", ["typical"]), ("slightlyOff", ["slightly off"]),
                    ("notablyOff", ["notably off"]),
                ], ["overnight ", "overnight vitals were "]
            )
        case .sleep:
            (
                [
                    ("aboveUsual", ["higher than usual"]), ("aboutUsual", ["about usual", "about as usual"]),
                    ("belowUsual", ["lower than usual"]),
                ], ["recent sleep score average has been "]
            )
        }
    }

    /// Nil with no line, or one that the foot of the picture cut off before its word was whole. A line that is not known
    /// is Other.
    private static func word(_ text: String, of part: ApplePart) -> String? {
        let said = text.lowercased().split { !$0.isLetter }.joined(separator: " ")
        guard !said.isEmpty else { return nil }
        let (words, starts) = known(part)
        // Vision sometimes leaves out a space.
        let found = words.filter { word in
            word.says.contains { said.firstMatch(of: try! Regex("\\b\($0.replacing(" ", with: " ?"))\\b")) != nil }
        }
        if found.count == 1, said.firstMatch(of: /\b(not|no longer)\b/) == nil { return found[0].id }
        let whole = starts.flatMap { start in words.flatMap(\.says).map { start + $0 } }
        return found.isEmpty && whole.contains { $0.hasPrefix(said) } ? nil : "other"
    }
}
