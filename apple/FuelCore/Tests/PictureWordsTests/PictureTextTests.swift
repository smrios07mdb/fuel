import Foundation
import ImageIO
import Testing

@testable import FuelCore
@testable import PictureWords

// From a made-up picture of Apple's page to what is saved. Vision cannot start on GitHub's virtual Macs (it ends with
// "e5rt_e5_compiler_compile call failed"), so words.json holds what it found on these pictures, and GitHub tests the
// rest with that. On a Mac of your own Vision runs too. After a change to a picture, or to where the reader looks,
// record again: RECORD=1 swift test --package-path apple/FuelCore --filter PictureText

private let onGitHub = ProcessInfo.processInfo.environment["GITHUB_ACTIONS"] != nil

/// A picture, and what it must be read as.
@MainActor private struct Case {
    var name: String
    var page = MadeUpPage()
    var score: Int?
    var sleep: Int? = 68
    var answers = AppleAnswers()
    /// The parts that must be seen on the picture. Nil where that is not checked.
    var there: Set<ApplePart>?
    /// A number can be missed, which saves nothing. It is never read as another.
    var canMiss = false

    static let all = Self.answers([
        (.fitness, .raising, "reduced"), (.vitals, .raising, "typical"), (.sleep, .raising, "aboveUsual"),
    ])

    static func answers(_ parts: [(ApplePart, AppleMarks.Mark, String)]) -> AppleAnswers {
        var answers = AppleAnswers()
        for (part, mark, word) in parts {
            answers.tap(mark, of: part)
            answers.pick(word, of: part)
        }
        return answers
    }

    static func scores(_ size: Double) -> [Case] {
        [false, true].flatMap { stacked in
            (0...10).map { score in
                var one = Case(name: "\(score) \(stacked ? "stacked" : "beside") \(size)", score: score, answers: all)
                let word = score < 2 ? "Recover" : score < 5 ? "Pace Yourself" : score < 8 ? "Ready" : "Go for It"
                (one.page.stacked, one.page.size, one.sleep, one.canMiss) = (stacked, size, 40 + score * 6, true)
                (one.page.sleep, one.page.readiness) = (("\(40 + score * 6)", "OK"), ("\(score)", word))
                return one
            }
        }
    }

    /// The page as the Health app laid it out on Jan 1, 2027, with no card of last night's sleep.
    static let health: [Case] = {
        let parts = [
            (ApplePart.fitness, AppleMarks.Mark.raising, "steady"), (.vitals, .raising, "typical"),
            (.sleep, .raising, "aboutUsual"),
        ]
        @MainActor func one(_ name: String, _ answers: AppleAnswers, _ change: (inout MadeUpPage) -> Void = { _ in }) -> Case {
            var one = Case(name: "health, " + name, score: 7, sleep: nil, answers: answers)
            (one.page.health, one.there) = (.init(), [.fitness, .vitals, .sleep])
            change(&one.page)
            return one
        }
        // The tab bar is over the end of the Sleep name and all of its line.
        let covered = one("Sleep under the tab bar", Self.answers(Array(parts.prefix(2)))) { $0.health!.lower = 150 }
        // The Vitals name is over the tab bar and its line under it.
        var half = Self.answers(Array(parts.prefix(1)))
        half.tap(.raising, of: .vitals)
        var cut = one("a line under the tab bar", half) { $0.health!.lower = 215 }
        // Sleep is wholly under the bar, and read as no word of Apple's.
        cut.there = [.fitness, .vitals]
        var two = one("no Sleep", Self.answers(Array(parts.prefix(2)))) { $0.health!.parts.removeLast() }
        two.there = [.fitness, .vitals]
        // The second picture of two: no score on it, and all three parts.
        var down = one("scrolled down", Self.answers(parts)) { $0.health!.scrolled = true }
        down.score = nil
        // Jan 2, 2027: one-word answers, a chart beside one and a number in a ring beside the other.
        let words = [
            (ApplePart.fitness, AppleMarks.Mark.raising, "reduced"), (.vitals, .raising, "typical"),
            (.sleep, .raising, "high"),
        ]
        let ring = [
            MadeUpPage.Health.Part(name: "Fitness", line: "Your activity has been lower than usual over the past week"),
            .init(name: "Vitals, Overnight", line: "Typical", chart: true),
            .init(name: "Sleep Score", line: "High", ring: "64"),
        ]
        // Then the same, moved down until the tab bar is close under Sleep's answer.
        @MainActor func short(_ name: String, _ answers: AppleAnswers, lower: Double = 0, size: Double = 1, sleep: Int? = 64) -> Case {
            var short = one("short answers" + name, answers) {
                ($0.health!.parts, $0.health!.lower, $0.size) = (ring, lower, size)
            }
            short.sleep = sleep
            return short
        }
        // Sleep is under the tab bar, then the page is scrolled down.
        var first = short(", Sleep under the tab bar", Self.answers(Array(words.prefix(2))), lower: 150, sleep: nil)
        first.there = nil
        var second = short(", scrolled down", Self.answers(words))
        (second.score, second.page.health!.scrolled) = (nil, true)
        return [
            one("all parts", Self.answers(parts)), one("dark and large", Self.answers(parts)) { ($0.dark, $0.size) = (true, 1.15) },
            covered, cut, two, down, first, second,
            // The word and the ring stand lower each time, until the word is beside the bar, under the estimate of its top.
            short("", Self.answers(words)), short(" near the tab bar", Self.answers(words), lower: 60),
            short(" beside the tab bar", Self.answers(words), lower: 80),
            short(" and large text", Self.answers(words), size: 1.15),
        ]
    }()

    static let others: [Case] = {
        var dark = Case(name: "dark", score: 7, answers: all)
        dark.page.dark = true
        var large = Case(name: "dark, stacked and large", score: 7, answers: all)
        (large.page.dark, large.page.stacked, large.page.size) = (true, true, 1.2)
        var both = Case(name: "both headings", score: 7)
        both.page.raising = [.init(title: "Vitals", line: "Overnight vitals were favorable.")]
        both.page.lowering = [
            .init(title: "Fitness", line: "Your activity has been higher than usual over the past week."),
            .init(title: "Sleep Score", line: "You slept on the moon."),
        ]
        both.answers = answers([
            (.vitals, .raising, "favorable"), (.fitness, .lowering, "increased"), (.sleep, .lowering, "other"),
        ])
        // Only the first part is on the picture.
        var cut = Case(name: "cut off", score: 7, answers: answers([(.fitness, .raising, "reduced")]))
        cut.page.height = 385
        var none = Case(name: "no score", score: nil)
        none.page.readiness = nil
        // The large number is not there, and a small one is.
        var small = Case(name: "only a small number", score: nil)
        (small.page.readiness, small.page.notes) = (("", "Ready"), ("Jan 6", "last 6 days"))
        var asleep = Case(name: "only a small sleep number", score: 7, sleep: nil, answers: all)
        (asleep.page.sleep, asleep.page.notes) = (("", "OK"), ("Jan 6", "last 6 days"))
        // Each line of the list stops before its word is whole.
        var short = Case(name: "cut lines", score: 7)
        short.page.raising = []
        short.page.lowering = [.init(title: "Sleep Score", line: "Recent sleep score average has been lower than")]
        short.answers.tap(.lowering, of: .sleep)
        return [dark, large, both, cut, none, small, asleep, short] + health
    }()

    /// Gives back whether the score was missed.
    func check(_ read: AppleReading?) -> Bool {
        // With the score missed, the parts under it are still read.
        if read?.score == nil, canMiss { return true }
        #expect(read?.score == score, "\(name)")
        if score != nil { #expect(read?.sleepScore == sleep && read?.answers == answers, "\(name)") }
        // The lower part of the page: its parts and no score.
        if score == nil, answers != AppleAnswers() {
            #expect(read?.answers == answers && read?.sleepScore == (page.health == nil ? nil : sleep), "\(name)")
        }
        if let there { #expect(read?.there == there, "\(name): \(read?.there ?? [])") }
        return false
    }
}

/// What Vision found: for each picture, for each look at it, the lines.
private typealias Recorded = [String: [String: [[PictureWord]]]]

extension PictureWord: Codable {
    public init(from decoder: any Decoder) throws {
        var list = try decoder.unkeyedContainer()
        try self.init(
            list.decode(String.self), x: list.decode(Double.self), y: list.decode(Double.self),
            width: list.decode(Double.self), height: list.decode(Double.self), sure: list.decode(Double.self))
    }

    public func encode(to encoder: any Encoder) throws {
        var list = encoder.unkeyedContainer()
        try list.encode(text)
        for number in [x, y, width, height, sure] { try list.encode((number * 10_000).rounded() / 10_000) }
    }
}

private func look(_ box: AppleReading.Box?, _ scale: Double) -> String {
    guard let box else { return "all" }
    // Recorded words are rounded, so a place can differ in the last digits.
    return ([box.left, box.right, box.top, box.foot].map { String(format: "%.2f", $0) } + ["\(scale)"]).joined(separator: " ")
}

@MainActor struct PictureTextTests {
    private struct NotRecorded: Error { var look: String }

    private func recorded(_ name: String) async throws -> AppleReading? {
        let url = try #require(Bundle.module.url(forResource: "words", withExtension: "json"))
        let recorded = try JSONDecoder().decode(Recorded.self, from: Data(contentsOf: url))
        let words = try #require(recorded[name], "record again: \(name)")
        return try await PictureText.readiness { box, scale in
            guard let lines = words[look(box, scale)] else { throw NotRecorded(look: name + ": " + look(box, scale)) }
            return lines
        }
    }

    @Test func theRecordedWordsAreRead() async throws {
        var missed = 0
        for one in Case.scores(1) + Case.others where one.check(try await recorded(one.name)) { missed += 1 }
        #expect(missed <= 1)
    }

    /// The top of the page with Sleep under the tab bar, then scrolled down.
    @Test(arguments: [
        (["health, Sleep under the tab bar", "health, scrolled down"], "steady", "aboutUsual", nil as Int?),
        (["health, short answers, Sleep under the tab bar", "health, short answers, scrolled down"], "reduced", "high", 64),
    ])
    func twoPicturesMakeOneLog(names: [String], fitness: String, sleep: String, number: Int?) async throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let scores = AppleScores(folder: folder)
        var last = AppleScores.Added.noScore
        for (second, name) in names.enumerated() {
            let read = try #require(try await recorded(name))
            last = try scores.add(
                .apple(
                    read.score, marks: read.answers.marks, words: read.answers.words, sleepScore: read.sleepScore,
                    ours: nil, at: Date(timeIntervalSince1970: 1_893_499_200 + Double(second) * 20)))
        }
        let all = try scores.scores()
        #expect(all.count == 1 && all[0].score == 7 && all[0].sleepScore == number)
        #expect(all[0].words == AppleWords(activity: fitness, vitals: "typical", sleep: sleep))
        #expect(all[0].marks == AppleMarks(activity: .raising, vitals: .raising, sleep: .raising))
        #expect(AppleNotice(last, shown: nil, there: Set(ApplePart.allCases)).next == nil)
    }

    /// With everything on one screen, no second double tap is asked for.
    @Test(arguments: ["health, short answers", "health, short answers beside the tab bar"])
    func onePictureIsEnough(name: String) async throws {
        let read = try #require(try await recorded(name))
        let entry = Entry.apple(
            read.score, marks: read.answers.marks, words: read.answers.words, sleepScore: read.sleepScore, ours: nil)
        let notice = AppleNotice(.saved(entry), shown: nil, there: read.there)
        #expect(notice.next == nil)
        #expect(notice.rows.map(\.said) == ["Lower than usual, raising", "Typical, raising", "High, raising", "64"])
    }

    @Test(.disabled(if: onGitHub, "Vision cannot start on a virtual Mac"), arguments: [0.9, 1, 1.3])
    func visionReadsEveryScore(size: Double) async throws {
        var missed = 0
        for one in Case.scores(size) where one.check(try await PictureText.readiness(in: one.page.png())) { missed += 1 }
        #expect(missed <= 1)
    }

    @Test(.disabled(if: onGitHub, "Vision cannot start on a virtual Mac"))
    func visionReadsTheOtherPages() async throws {
        for one in Case.others { _ = one.check(try await PictureText.readiness(in: one.page.png())) }
    }

    /// The closer look at the ring's place starts in the middle of a sentence, at its number.
    @Test(arguments: [["7", "days."], ["7"]])
    func theTailOfASentenceIsNotTheRingsNumber(tail: [String]) async throws {
        func line(_ text: String, _ x: Double, _ y: Double) -> [PictureWord] {
            var x = x
            let words: [Substring] = text.split(separator: " ")
            return words.map { word in
                defer { x += Double(word.count + 1) * 0.02 }
                return PictureWord(String(word), x: x, y: y, width: Double(word.count) * 0.02, height: 0.04)
            }
        }
        // "7" stands right of the crop's edge at 0.6, and "past" left of it.
        let page = [
            line("Raising Your Score", 0.04, 0.6), line("Sleep Score", 0.07, 1.1),
            line("high for the past 7 days.", 0.26, 1.2),
        ]
        var looked = false
        let read = try await PictureText.readiness { box, _ in
            guard box != nil else { return page }
            looked = true
            return [line(tail.joined(separator: " "), 0.62, 1.2)]
        }
        #expect(looked && read != nil && read?.sleepScore == nil)
    }

    @Test func whatIsNoPictureGivesNothing() async throws {
        #expect(try await PictureText.readiness(in: Data("not a picture".utf8)) == nil)
    }

    @Test(.enabled(if: ProcessInfo.processInfo.environment["RECORD"] != nil))
    func record() async throws {
        var recorded: Recorded = [:]
        for one in Case.scores(1) + Case.others {
            let source = try #require(CGImageSourceCreateWithData(one.page.png() as CFData, nil))
            let image = try #require(CGImageSourceCreateImageAtIndex(source, 0, nil))
            var words: [String: [[PictureWord]]] = [:]
            _ = try await PictureText.readiness { box, scale in
                let lines = try await PictureText.lines(in: image, box, scale: scale)
                words[look(box, scale)] = lines
                return lines
            }
            recorded[one.name] = words
        }
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        let file = URL(filePath: #filePath).deletingLastPathComponent().appending(path: "words.json")
        try encoder.encode(recorded).write(to: file)
    }
}
