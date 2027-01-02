import Foundation
import Testing

@testable import FuelCore

// What the words on a picture of Apple's Readiness page say, and how the iPhone keeps it. Every number is made up.
// `PictureWordsTests` goes from a drawn picture through Vision.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

/// A line of words at a place, each letter half as wide as it is high.
private func line(_ text: String, _ x: Double, _ y: Double, _ height: Double = 0.05, sure: Double = 1) -> [PictureWord] {
    var x = x
    return text.split(separator: " ").map { word in
        defer { x += Double(word.count + 1) * height / 2 }
        return PictureWord(String(word), x: x, y: y, width: Double(word.count) * height / 2, height: height, sure: sure)
    }
}

/// Two cards side by side, as in the made-up pictures.
private func cards(_ readiness: String = "7", _ word: String = "Ready", sleep: String = "68", sure: Double = 1) -> [[PictureWord]] {
    [
        line("9:41", 0.08, 0.03), line("82", 0.84, 0.03), line("Readiness", 0.4, 0.12), line("Sleep", 0.08, 0.25),
        line(sleep, 0.08, 0.33, 0.1), line("OK", 0.08, 0.45), line("Readiness", 0.56, 0.25),
        line(readiness, 0.56, 0.33, 0.1, sure: sure), line(word, 0.56, 0.45),
    ]
}

private let list = [
    line("Raising Your Score", 0.04, 0.6), line("Fitness", 0.07, 0.72),
    line("Your activity has been lower than usual", 0.07, 0.78, 0.04), line("over the past few days", 0.07, 0.83, 0.04),
    line("Vitals", 0.07, 0.92), line("Overnight typical", 0.07, 0.98, 0.04), line("Sleep Score", 0.07, 1.1),
    line("Recent sleep score average has been", 0.07, 1.16, 0.04), line("higher than usual", 0.07, 1.21, 0.04),
]

/// The word and heading of a part under a heading with this line.
private func part(_ title: String, _ said: String, _ part: ApplePart) -> (AppleMarks.Mark?, String?) {
    let page = cards() + [line("Lowering Your Score", 0.04, 0.6), line(title, 0.07, 0.72), line(said, 0.07, 0.78, 0.02)]
    let answers = AppleReading(page)?.answers
    return (answers?.mark(part), answers?.word(part))
}

@Suite struct AppleReadingTests {
    @Test func theWholePage() throws {
        let read = try #require(AppleReading((cards() + list).reversed()))
        #expect(read.score == 7 && read.sleepScore == 68)
        #expect(read.answers.marks == AppleMarks(activity: .raising, vitals: .raising, sleep: .raising))
        #expect(read.answers.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "aboveUsual"))
    }

    @Test func aScoreIsNeverGuessed() {
        // No number, half a number, one past the scale, one Vision is not sure of.
        for bad in ["--", "7.5", "11", "7%", "l0"] { #expect(AppleReading(cards(bad)) == nil, "\(bad)") }
        #expect(AppleReading(cards(sure: 0.3)) == nil)
        // Apple's word is of another range than the number.
        #expect(AppleReading(cards("1")) == nil && AppleReading(cards("7", "Pace Yourself")) == nil)
        // Two numbers as large on the card.
        #expect(AppleReading(cards() + [line("4", 0.8, 0.33, 0.1)]) == nil)
        // A small one beside it is no score, and one with its scale is.
        #expect(AppleReading(cards() + [line("10", 0.8, 0.45, 0.04)])?.score == 7)
        #expect(AppleReading(cards("7/10"))?.score == 7 && AppleReading(cards("7 of 10"))?.score == 7)
        // A large 0 is read as an O, and counts only with Apple's word for it.
        #expect(AppleReading(cards("O", "Recover"))?.score == 0 && AppleReading(cards("O")) == nil)
        // Another page, or only the sleep card.
        #expect(AppleReading([]) == nil && AppleReading(Array(cards()[..<6])) == nil)
    }

    @Test func theLowerPartOfThePageHasNoScore() {
        let read = AppleReading([line("9:41", 0.08, 0.03), line("Readiness", 0.4, 0.12)] + list)
        #expect(read?.score == nil && read?.sleepScore == nil && read?.there == [.fitness, .vitals, .sleep])
        #expect(read?.answers.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "aboveUsual"))
        // A score that cannot be read is not guessed from the parts.
        #expect(AppleReading(cards("--") + list)?.score == nil && AppleReading(cards("--") + list) != nil)
        // It is Apple's page only with a heading and a part under it.
        #expect(AppleReading(Array(list.dropFirst())) == nil)
        #expect(AppleReading([list[0]]) == nil)
        #expect(AppleReading([line("Raising Your Score", 0.04, 0.6), line("Steps", 0.07, 0.72)]) == nil)
        #expect(AppleReading([line("Fitness", 0.07, 0.5), line("Raising Your Score", 0.04, 0.6)]) == nil)
    }

    /// The large digit was missed, and a small number is all that is left on the card.
    @Test func aSmallNumberIsNeverTheScore() {
        func without(_ large: String) -> [[PictureWord]] { cards().filter { $0[0].text != large } }
        for small in ["Jan 6", "last 6 days", "6"] {
            for height in [0.03, 0.05, 0.06] {
                #expect(AppleReading(without("7") + [line(small, 0.56, 0.52, height)]) == nil, "\(small)")
                let read = AppleReading(without("68") + [line(small, 0.08, 0.52, height)])
                #expect(read?.score == 7 && read?.sleepScore == nil, "\(small)")
            }
        }
        // The card's name can be read as lower than the small words under it.
        let low = without("7").map { $0.map { $0.text == "Readiness" ? line("Readiness", $0.x, $0.y, 0.036)[0] : $0 } }
        #expect(AppleReading(low + [line("Jan 6", 0.56, 0.52)]) == nil)
        // A date under the page's own title takes nothing away from the card.
        #expect(AppleReading(cards() + [line("Jan 6", 0.42, 0.18, 0.04)])?.score == 7)
    }

    @Test func aNumberNeedsExactlyOneOfApplesWords() {
        #expect(AppleReading(cards("1", "")) == nil && AppleReading(cards("7", "Reody")) == nil)
        #expect(AppleReading(cards() + [line("Recover", 0.56, 0.52, 0.04)]) == nil)
    }

    @Test func aSleepScoreThatCannotBeReadIsLeftOut() {
        for bad in ["--", "168", "6h"] {
            let read = AppleReading(cards(sleep: bad))
            #expect(read?.score == 7 && read?.sleepScore == nil, "\(bad)")
        }
    }

    @Test func cardsReadAsOneLine() {
        let page = [
            line("Sleep", 0.08, 0.25) + line("Readiness", 0.56, 0.25),
            line("68", 0.08, 0.33, 0.1) + line("7", 0.56, 0.33, 0.1), line("OK", 0.08, 0.45) + line("Ready", 0.56, 0.45),
        ]
        #expect(AppleReading(page)?.score == 7 && AppleReading(page)?.sleepScore == 68)
    }

    @Test func aPartThatIsNotThereIsUnanswered() {
        #expect(AppleReading(cards())?.answers == AppleAnswers())
        // The picture ends in the middle of Fitness's line: its heading is known, its word is not.
        let cut = AppleReading(cards() + [line("Raising Your Score", 0.04, 0.6), line("Fitness", 0.07, 0.72), line("Your activity has", 0.07, 0.78, 0.04)])
        #expect(cut?.answers.marks == AppleMarks(activity: .raising) && cut?.answers.words == AppleWords())
        // Under both headings is no answer.
        let twice = AppleReading(cards() + list + [line("Lowering Your Score", 0.04, 1.4), line("Vitals", 0.07, 1.5)])
        #expect(twice?.answers.mark(.vitals) == nil && twice?.answers.mark(.fitness) == .raising)
    }

    /// Each part's name has a round check mark before it and an arrow after it, which are read as signs or letters.
    @Test func aCheckMarkBeforeANameIsNotPartOfIt() {
        for (mark, arrow) in [("• ", " >"), ("✓ ", " ›"), ("O ", " y"), ("(✓) ", ""), ("©", ">"), ("", " >")] {
            let page = cards() + [
                line("Raising Your Score", 0.04, 0.6), line(mark + "Fitness" + arrow, 0.07, 0.72),
                line("Your activity has been steady", 0.07, 0.78, 0.04), line(mark + "Vitals, Overnight" + arrow, 0.07, 0.92),
                line("Typical", 0.07, 0.98, 0.04), line(mark + "Sleep Score" + arrow, 0.07, 1.1),
                line("Recent sleep score average has been about usual", 0.07, 1.16, 0.04),
            ]
            let read = AppleReading(page)
            #expect(read?.answers.words == AppleWords(activity: "steady", vitals: "typical", sleep: "aboutUsual"), "\(mark)")
            #expect(read?.there == [.fitness, .vitals, .sleep], "\(mark)")
        }
    }

    /// Health's tab bar floats over the foot of the page.
    @Test func whatIsUnderTheTabBarIsNotRead() {
        let tabs = [line("Insights", 0.2, 1.4, 0.025), line("Longevity", 0.45, 1.4, 0.025), line("Browse", 0.75, 1.4, 0.025)]
        func page(_ lines: [[PictureWord]]) -> AppleReading? {
            AppleReading(cards() + [line("Raising Your Score", 0.04, 0.6)] + lines + tabs)
        }
        // The end of a name shows beside the bar, and its line under it.
        let name = page([line("• Sleep", 0.07, 1.31, 0.04), line("Recent sleep score average has been about usual", 0.07, 1.44, 0.04)])
        #expect(name?.answers == AppleAnswers() && name?.there == [.sleep])
        // A name over the bar keeps its heading. No word is made of what shows of its line, or of the tabs.
        for said in ["Your activity has been", "Your recent days have"] {
            let cut = page([line("Fitness", 0.07, 1.14, 0.04), line(said, 0.07, 1.19, 0.04), line("lower than usual", 0.07, 1.37, 0.04)])
            #expect(cut?.answers.marks == AppleMarks(activity: .raising) && cut?.answers.words == AppleWords(), "\(said)")
        }
        // A word that is whole over the bar counts.
        let whole = page([line("Fitness", 0.07, 1.14, 0.04), line("Your activity has been steady", 0.07, 1.19, 0.04)])
        #expect(whole?.answers.word(.fitness) == "steady")
        // One tab read low on the picture is the bar too, so a half-hidden sentence is not Other.
        let low = AppleReading(cards() + [
            line("Raising Your Score", 0.04, 0.6), line("Fitness", 0.07, 1.74, 0.04),
            line("Your recent days have", 0.07, 1.8, 0.04), line("been much the same", 0.07, 1.87, 0.04),
            line("Browse", 0.75, 2, 0.025),
        ])
        #expect(low?.answers.marks == AppleMarks(activity: .raising) && low?.answers.words == AppleWords())
        // A tab read alone higher up is no bar, and no part of a line either.
        let one = AppleReading(cards() + [
            line("Raising Your Score", 0.04, 0.6), line("Vitals", 0.07, 0.72), line("Overnight", 0.07, 0.78, 0.04),
            line("Browse", 0.75, 0.83, 0.025),
        ])
        #expect(one?.answers.marks == AppleMarks(vitals: .raising) && one?.answers.words == AppleWords())
    }

    @Test func aPartIsSeenWithNoHeading() {
        let parts = [line("• Fitness >", 0.07, 0.72), line("• Vitals, Overnight >", 0.07, 0.92), line("• Sleep Score >", 0.07, 1.1)]
        let read = AppleReading(cards() + parts)
        #expect(read?.score == 7 && read?.answers == AppleAnswers() && read?.there == [.fitness, .vitals, .sleep])
        // The card of last night's sleep names no part, beside the score's card or over it.
        #expect(AppleReading(cards())?.there == [])
        let stacked = [
            line("Sleep", 0.08, 0.2), line("68", 0.7, 0.2, 0.1), line("Readiness", 0.08, 0.4), line("7", 0.7, 0.4, 0.1),
            line("Ready", 0.8, 0.43),
        ]
        let two = AppleReading(stacked)
        #expect(two?.score == 7 && two?.sleepScore == 68 && two?.there == [])
    }

    @Test func aPartIsSeenOverAMissedFirstHeading() {
        // "Raising Your Score" is not read, and "Lowering Your Score" is.
        let read = AppleReading(cards() + [
            line("• Fitness >", 0.07, 0.72), line("Your activity has been steady", 0.07, 0.78, 0.04),
            line("Lowering Your Score", 0.04, 0.9), line("• Vitals >", 0.07, 1.0), line("Overnight typical", 0.07, 1.06, 0.04),
        ])
        #expect(read?.there == [.fitness, .vitals])
        #expect(read?.answers.marks == AppleMarks(vitals: .lowering))
        #expect(read?.answers.words == AppleWords(vitals: "typical"))
    }

    /// The short answers of Jan 2, 2027, with a chart beside one and a ring beside the other.
    @Test func shortAnswersBesideAChartAndARing() throws {
        let page = cards() + [
            line("Raising Your Score", 0.04, 0.6), line("Fitness", 0.07, 0.72),
            line("Your activity has been lower than usual", 0.07, 0.78, 0.04), line("over the past week", 0.07, 0.83, 0.04),
            line("Vitals, Overnight", 0.07, 0.92), line("Typical", 0.07, 0.98, 0.04), line("ılıl", 0.8, 0.99, 0.02),
            // The small number in the ring is read first, and stands further under the name than twice its height.
            line("Sleep Score", 0.07, 1.1), line("64", 0.82, 1.19, 0.015), line("High", 0.07, 1.2, 0.04),
        ]
        let read = try #require(AppleReading(page))
        #expect(read.answers.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "high"))
        #expect(read.answers.marks == AppleMarks(activity: .raising, vitals: .raising, sleep: .raising))
        #expect(read.answers.said(.sleep) == "High")
    }

    @Test func theRingsNumberIsTheSleepScoreOnlyWhenItStandsApart() {
        func sleep(_ lines: [[PictureWord]]) -> Int? {
            AppleReading([line("Raising Your Score", 0.04, 0.6), line("Sleep Score", 0.07, 1.1)] + lines)?.sleepScore
        }
        let high = line("High", 0.07, 1.2, 0.04), number = line("64", 0.82, 1.19, 0.03), score = cards("7", sleep: "--")
        #expect(AppleReading(score + [line("Raising Your Score", 0.04, 0.6), line("Sleep Score", 0.07, 1.1), high, number])?.sleepScore == 64)
        #expect(sleep([high, number] + score) == 64)
        // On the same line as the word, and on the name's line.
        #expect(sleep(score + [line("High", 0.07, 1.2, 0.04) + number]) == 64)
        // One in a sentence, one on the left, one far below, one past the scale, one Vision is not sure of, and two.
        for bad in [
            [line("Your average for the past 7 days", 0.3, 1.2, 0.04)], [line("7", 0.07, 1.26, 0.04)],
            [line("7 days", 0.62, 1.2, 0.04)], [line("over the past", 0.36, 1.2, 0.04), line("7", 0.64, 1.2, 0.04)],
            [line("64", 0.82, 1.5, 0.03)], [line("640", 0.82, 1.19, 0.03)], [line("64", 0.82, 1.19, 0.03, sure: 0.3)],
            [number, line("71", 0.7, 1.19, 0.03)],
        ] { #expect(sleep(score + bad) == nil, "\(bad)") }
        // The card of last night's sleep counts over the ring.
        #expect(sleep(cards("7", sleep: "68") + [high, number]) == 68)
    }

    /// The estimate of where the tab bar starts is over words that are still in plain view beside it.
    @Test func aWholeAnswerBesideTheTabBarIsRead() {
        func read(_ answer: String, at y: Double, sure: Double = 1) -> AppleAnswers? {
            AppleReading(cards() + [
                line("Raising Your Score", 0.04, 1.6), line("Sleep Score", 0.07, 1.86, 0.04),
                line(answer, 0.07, y, 0.06, sure: sure), line("Insights", 0.29, 2.07, 0.03), line("Browse", 0.78, 2.07, 0.03),
            ])?.answers
        }
        // The bar is taken to start at 1.96.
        #expect(read("High", at: 1.93)?.word(.sleep) == "high")
        #expect(read("High", at: 1.99)?.word(.sleep) == "high")
        // Down at the bar's names, one Vision is not sure of, and one that is no word of Apple's.
        for other in [read("High", at: 2.05), read("High", at: 1.93, sure: 0.3), read("Hig", at: 1.93)] {
            #expect(other?.word(.sleep) == nil && other?.mark(.sleep) == .raising)
        }
    }

    @Test func aLineThatIsCutOffHasNoWord() {
        for said in ["lower", "lower than", "higher than", "higher th", "stead"] {
            #expect(part("Fitness", "Your activity has been " + said, .fitness) == (.lowering, nil), "\(said)")
        }
        for said in ["Overnight vitals", "Overnight vitals were", "Overnight vitals were slightly", "Overnight notably", "Overnight vitals were fav"] {
            #expect(part("Vitals", said, .vitals) == (.lowering, nil), "\(said)")
        }
        for said in ["lower than", "about", "about as", "higher than"] {
            #expect(part("Sleep Score", "Recent sleep score average has been " + said, .sleep) == (.lowering, nil), "\(said)")
        }
    }

    @Test func eachWordAndOther() {
        for (said, word) in [
            ("Your activity has been steady over the past week", "steady"),
            ("Your activity has been higher than usual", "increased"), ("You went to the moon", "other"),
            ("Your activity has not been lower than usual", "other"),
        ] { #expect(part("Fitness", said, .fitness) == (.lowering, word)) }
        for (said, word) in [
            ("Overnight vitals were Favorable", "favorable"), ("Slightly Off", "slightlyOff"), ("Notably off", "notablyOff"),
            ("Atypical", "other"), ("Typical or favorable", "other"),
        ] { #expect(part("Vitals", said, .vitals) == (.lowering, word)) }
        for (said, word) in [
            ("Your average has been about usual", "aboutUsual"), ("It is lower than usual", "belowUsual"),
            ("High", "high"), ("Very High", "veryHigh"), ("OK", "ok"), ("Low", "low"), ("Very Low", "veryLow"),
            ("High O", "high"), ("High today", "other"),
        ] { #expect(part("Sleep Score", said, .sleep) == (.lowering, word)) }
        // A level is Sleep's only.
        #expect(part("Fitness", "High", .fitness) == (.lowering, "other"))
        // A sentence names no part, and what stands far below is not about one.
        #expect(part("Sleep score has been odd", "lower than usual", .sleep) == (nil, nil))
        let far = AppleReading(cards() + list + [line("Typical days are steady and lower than usual", 0.04, 1.6, 0.04)])
        #expect(far?.answers.word(.sleep) == "aboveUsual")
    }
}

private func read(_ id: String, _ score: Int = 7, sleep: Int? = nil, at date: Date = noon) -> Entry {
    .apple(score, sleepScore: sleep, ours: nil, at: date, timeZone: utc, id: id)
}

private func withPhone(_ body: (URL, AppleScores, Inbox) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder, AppleScores(folder: folder), Inbox(folder: folder))
}

@Suite struct AppleReadScoresTests {
    /// What the iPhone makes of a picture, as `PhoneLink` does.
    private func picture(
        _ score: Int?, _ parts: [(ApplePart, AppleMarks.Mark, String?)] = [], sleep: Int? = nil, at date: Date = noon,
        id: String, ours: Double? = nil
    ) -> Entry {
        var answers = AppleAnswers(), mine = AppleOurs()
        for (part, mark, word) in parts {
            answers.tap(mark, of: part)
            if let word { answers.pick(word, of: part) }
        }
        mine.value = ours
        return .apple(
            score, marks: answers.marks, words: answers.words, sleepScore: sleep, ours: ours.map { _ in mine }, at: date,
            timeZone: utc, id: id)
    }

    private let top: [(ApplePart, AppleMarks.Mark, String?)] = [(.fitness, .raising, "reduced"), (.vitals, .raising, nil)]
    private let lower: [(ApplePart, AppleMarks.Mark, String?)] = [
        (.fitness, .raising, "reduced"), (.vitals, .raising, "typical"), (.sleep, .raising, "aboutUsual"),
    ]

    @Test func aSecondPictureFillsInWhatIsMissing() throws {
        // With the score on it or not, up to 5 minutes later.
        for (score, later) in [(7, 20.0), (nil, 20), (7, 300), (nil, 300)] as [(Int?, Double)] {
            try withPhone { _, scores, _ in
                _ = try scores.add(picture(7, top, id: "a", ours: 80))
                let second = try scores.add(picture(score, lower, sleep: 68, at: noon + later, id: "b", ours: 40))
                guard case .filled(let one, let added, _) = second else { return #expect(Bool(false), "\(second)") }
                // The first one's score, time and our number.
                #expect(one.id == "a" && one.score == 7 && one.at == noon.milliseconds && one.ours?.value == 80)
                #expect(one.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "aboutUsual"))
                #expect(one.marks == AppleMarks(activity: .raising, vitals: .raising, sleep: .raising))
                #expect(one.sleepScore == 68 && added.sleepScore == 68 && added.words.activity == nil)
                #expect(added.words.vitals == "typical" && added.marks.vitals == nil && added.marks.sleep == .raising)
                #expect(try scores.scores() == [one])
                // Once more adds nothing.
                #expect(try scores.add(picture(score, lower, sleep: 68, at: noon + later, id: "c")) == .filled(one, AppleAdded()))
                #expect(try scores.scores() == [one])
            }
        }
    }

    @Test func whatWasReadFirstIsNeverReplaced() throws {
        try withPhone { folder, scores, _ in
            let first = picture(7, top, sleep: 68, id: "a")
            _ = try scores.add(first)
            let file = folder.appending(path: AppleScores.file)
            let before = try Data(contentsOf: file)
            // With another score nothing new is taken, and neither is anything of a part that differs.
            for (second, what) in [
                (picture(8, lower, at: noon + 60, id: "b"), ["the score"]),
                (picture(7, [(.fitness, .raising, "steady")], at: noon + 240, id: "c"), ["Fitness"]),
                (picture(nil, [(.vitals, .lowering, "typical")], at: noon + 200, id: "d"), ["Vitals"]),
                (picture(nil, [], sleep: 71, at: noon + 200, id: "e"), ["the sleep score"]),
            ] {
                #expect(try scores.add(second) == .differs(first, what))
                #expect(try Data(contentsOf: file) == before)
            }
        }
    }

    /// One difference does not throw away the parts that are missing.
    @Test func theMissingPartsAreAddedBesideOneThatDiffers() throws {
        let other: [(ApplePart, AppleMarks.Mark, String?)] = [
            (.fitness, .raising, "steady"), (.vitals, .raising, "typical"), (.sleep, .raising, "aboutUsual"),
        ]
        // Another Fitness, and another number in the ring.
        for (second, sleep, what, said) in [
            (other, 68, ["Fitness"], "Fitness, which stays"),
            (lower, 71, ["the sleep score"], "the sleep score, which stays"),
            (other, 71, ["Fitness", "the sleep score"], "Fitness and the sleep score, which stay"),
        ] {
            try withPhone { _, scores, _ in
                _ = try scores.add(picture(7, top, sleep: 68, id: "a"))
                let result = try scores.add(picture(7, second, sleep: sleep, at: noon + 20, id: "b"))
                guard case .filled(let one, _, let differs) = result else { return #expect(Bool(false), "\(result)") }
                #expect(differs == what && one.sleepScore == 68)
                #expect(one.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "aboutUsual"))
                let note = AppleNotice(result, shown: nil, there: []).note
                #expect(note == "Undo takes back only what was just added. This picture differs on \(said) as saved.")
            }
        }
    }

    /// The watch's list has no "High", so Other typed for Sleep is not another answer.
    @Test func otherTypedForSleepStandsForALevel() throws {
        try withPhone { _, scores, inbox in
            var typed = AppleAnswers()
            typed.tap(.raising, of: .sleep)
            typed.pick("other", of: .sleep)
            let watch = Entry.apple(7, marks: typed.marks, words: typed.words, ours: nil, at: noon, timeZone: utc, id: "watch")
            try inbox.receive(try watch.data())
            try scores.take(from: inbox, now: noon)
            let parts = [(ApplePart.vitals, AppleMarks.Mark.raising, "typical"), (.sleep, .raising, "high")]
            let result = try scores.add(picture(7, parts, at: noon + 30, id: "a"))
            guard case .filled(let one, _, let differs) = result else { return #expect(Bool(false), "\(result)") }
            #expect(differs.isEmpty && one.words == AppleWords(vitals: "typical", sleep: "other"))
        }
    }

    /// Typed on the watch, then the top of the page, then the page scrolled down.
    @Test func aScrolledPictureFillsATypedLogThatAPictureHasShown() throws {
        try withPhone { _, scores, inbox in
            try inbox.receive(try read("watch", at: noon).data())
            try scores.take(from: inbox, now: noon)
            // No picture has shown its score yet, and one with another score does not count.
            #expect(try scores.add(picture(nil, lower, at: noon + 10, id: "a")) == .noScore)
            _ = try scores.add(picture(6, top, at: noon + 20, id: "b"))
            #expect(try scores.add(picture(nil, lower, at: noon + 30, id: "c")) == .noScore)
            _ = try scores.add(picture(7, top, at: noon + 40, id: "d"))
            let result = try scores.add(picture(nil, lower, sleep: 68, at: noon + 300, id: "e"))
            guard case .filled(let one, _, _) = result else { return #expect(Bool(false), "\(result)") }
            #expect(one.id == "watch" && one.sleepScore == 68)
            #expect(one.words == AppleWords(activity: "reduced", vitals: "typical", sleep: "aboutUsual"))
            #expect(try scores.scores() == [one])
            // Five minutes after it, the window is over.
            #expect(try scores.add(picture(nil, lower, at: noon + 301, id: "f")) == .noScore)
        }
    }

    @Test func thePartsAloneNeedALogOfTheLastFiveMinutes() throws {
        try withPhone { _, scores, inbox in
            #expect(try scores.add(picture(nil, lower, id: "a")) == .noScore)
            _ = try scores.add(picture(7, top, id: "b"))
            #expect(try scores.add(picture(nil, lower, at: noon + 301, id: "c")) == .noScore)
            try scores.takeBack("b")
            #expect(try scores.add(picture(nil, lower, at: noon + 60, id: "d")) == .noScore)
            // One typed on the watch is not one the iPhone read.
            try inbox.receive(try read("watch", at: noon + 400).data())
            try scores.take(from: inbox, now: noon + 400)
            #expect(try scores.add(picture(nil, lower, at: noon + 410, id: "e")) == .noScore)
            #expect(try scores.scores() == [read("watch", at: noon + 400)])
        }
    }

    /// A log typed on the watch still wins over one read within two minutes.
    @Test func theTypedOneStillWinsAfterASecondPicture() throws {
        try withPhone { _, scores, inbox in
            _ = try scores.add(picture(7, top, id: "a"))
            _ = try scores.add(picture(nil, lower, at: noon + 20, id: "b"))
            try inbox.receive(try read("watch", 6, at: noon + 90).data())
            try scores.take(from: inbox, now: noon + 100)
            #expect(try scores.scores() == [read("watch", 6, at: noon + 90)])
            #expect(try scores.add(picture(7, lower, at: noon + 110, id: "c")) == .already(read("watch", 6, at: noon + 90)))
        }
    }

    @Test func aPictureFillsInWhatWasNotTypedOnTheWatch() throws {
        try withPhone { _, scores, inbox in
            var typed = AppleAnswers()
            typed.tap(.raising, of: .fitness)
            typed.pick("steady", of: .fitness)
            let watch = Entry.apple(
                7, marks: typed.marks, words: typed.words, ours: nil, at: noon, timeZone: utc, id: "watch")
            try inbox.receive(try watch.data())
            try scores.take(from: inbox, now: noon)
            // Another Fitness than the typed one changes nothing of it.
            let fitness = picture(7, Array(lower.prefix(1)), at: noon + 30, id: "a")
            #expect(try scores.add(fitness) == .differs(watch, ["Fitness"]))
            let again = try scores.scores()
            #expect(again == [watch])
            let parts = [(ApplePart.vitals, AppleMarks.Mark.raising, "typical"), (.sleep, .raising, "high")]
            guard case .filled(let one, let added, _) = try scores.add(picture(7, parts, at: noon + 40, id: "b"))
            else { return #expect(Bool(false)) }
            #expect(one.id == "watch" && one.words == AppleWords(activity: "steady", vitals: "typical", sleep: "high"))
            #expect(added.words.activity == nil)
            #expect(try scores.scores() == [one])
            // The watch sends it once more, and what was added stays.
            try inbox.receive(try watch.data())
            try scores.take(from: inbox, now: noon + 60)
            #expect(try scores.scores() == [one])
            try scores.takeBack(added, from: "watch")
            #expect(try scores.scores() == [watch])
        }
    }

    /// The first picture has one part, the fuller one all three, and it is one log.
    @Test func aFullerPictureWithinTwoMinutesCompletesTheFirst() throws {
        try withPhone { _, scores, _ in
            _ = try scores.add(picture(7, Array(lower.prefix(1)), id: "a"))
            let second = try scores.add(picture(7, lower, at: noon + 90, id: "b"))
            guard case .filled(let one, _, _) = second else { return #expect(Bool(false), "\(second)") }
            let rows = AppleNotice(second, shown: nil, there: Set(ApplePart.allCases)).rows.map(\.said)
            #expect(rows == ["Lower than usual, raising", "Typical, raising", "About usual, raising"])
            #expect(try scores.scores() == [one])
            #expect(try scores.summary().count == 1)
        }
    }

    @Test func undoTakesBackOnlyWhatTheSecondAdded() throws {
        try withPhone { _, scores, _ in
            let first = picture(7, top, id: "a", ours: 80)
            _ = try scores.add(first)
            guard case .filled(let whole, let added, _) = try scores.add(picture(nil, lower, sleep: 68, at: noon + 20, id: "b"))
            else { return #expect(Bool(false)) }
            // The notice's button takes it as text.
            let back = try #require(AppleAdded(text: added.text))
            #expect(back == added && added.isIn(whole))
            try scores.takeBack(back, from: "a")
            #expect(try scores.scores() == [first])
            let left = try scores.scores()[0]
            #expect(!added.isIn(left))
            // And it can be added again.
            #expect(try scores.add(picture(nil, lower, sleep: 68, at: noon + 30, id: "c")) == .filled(whole, added))
        }
    }

    /// A day's sleep score is taken once, also when the day's first log could not get it.
    @Test func aSecondPictureKeepsOneSleepScoreADay() throws {
        try withPhone { _, scores, _ in
            _ = try scores.add(picture(7, id: "a"))
            _ = try scores.add(picture(6, id: "b"))
            _ = try scores.add(picture(5, at: noon + 3600, id: "c"))
            let filled = try scores.add(picture(nil, lower, sleep: 68, at: noon + 3620, id: "d"))
            guard case .filled(let one, let added, _) = filled else { return #expect(Bool(false)) }
            #expect(one.id == "c" && one.sleepScore == 68 && added.sleepScore == 68)
            // The day has one now.
            #expect(try scores.add(picture(5, sleep: 68, at: noon + 7200, id: "e")) == .saved(read("e", 5, at: noon + 7200)))
            #expect(try scores.scores().map(\.sleepScore) == [nil, 68, nil])
        }
    }

    /// Apple does not always list all three parts.
    @Test func aPageWithTwoPartsIsNotAskedForAgain() throws {
        try withPhone { _, scores, _ in
            let two = Array(lower.prefix(2))
            _ = try scores.add(picture(7, top, id: "a"))
            // The second picture adds, and one more adds nothing.
            for later in [20.0, 40] {
                let second = try scores.add(picture(nil, two, at: noon + later, id: "b"))
                let notice = AppleNotice(second, shown: nil, there: [.fitness, .vitals])
                #expect(notice.next == nil && notice.rows.map(\.said).last == "Not on the screen")
            }
        }
    }

    /// The typed one has the score of now, also when the read one is still within 5 minutes.
    @Test func aTypedLogWithinTwoMinutesIsAnsweredBeforeAnOlderReadOne() throws {
        try withPhone { folder, scores, inbox in
            _ = try scores.add(picture(7, top, id: "a"))
            try inbox.receive(try read("watch", 8, at: noon + 180).data())
            try scores.take(from: inbox, now: noon + 180)
            let file = folder.appending(path: AppleScores.file)
            guard case .filled(let one, _, _) = try scores.add(picture(8, lower, at: noon + 240, id: "b"))
            else { return #expect(Bool(false)) }
            #expect(one.id == "watch" && one.words?.sleep == "aboutUsual")
            // The read one is as it was.
            #expect(try scores.score("a")?.words?.vitals == nil)
            // With another score nothing is written.
            let before = try Data(contentsOf: file)
            #expect(try scores.add(picture(6, lower, at: noon + 250, id: "c")) == .already(one))
            #expect(try Data(contentsOf: file) == before)
        }
    }

    @Test func theNoticesOfTwoPictures() throws {
        let first = picture(7, top, id: "a")
        let saved = AppleNotice(.saved(first), shown: nil, there: [.fitness, .vitals])
        #expect(saved.next == "Scroll down and double tap again." && saved.undo == "a" && saved.added == nil)
        #expect(AppleNotice(.saved(picture(7, lower, id: "a")), shown: nil, there: []).next == nil)

        var added = AppleAdded()
        (added.words.vitals, added.marks.sleep, added.words.sleep) = ("typical", .raising, "aboutUsual")
        let whole = picture(7, lower, id: "a")
        let filled = AppleNotice(.filled(whole, added), shown: nil, there: [.sleep])
        #expect(filled.title == "Added to Apple’s Readiness 7" && filled.undo == "a" && filled.added == added)
        #expect(filled.next == nil && filled.note == "Undo takes back only what was just added.")
        #expect(filled.rows.map { "\($0.name): \($0.said)" } == [
            "Fitness: Lower than usual, raising", "Vitals: Typical, raising", "Sleep: About usual, raising",
        ])
        // After Undo the log no longer has them.
        var after = AppleAdded()
        after.words.sleep = "aboveUsual"
        let undone = AppleNotice(.filled(picture(7, top, id: "a"), after), shown: nil, there: [])
        #expect(undone.title == "Undone" && undone.undo == nil && undone.next == nil)
        #expect(undone.note == "Apple’s Readiness 7 stays, without what was just added.")

        let nothing = AppleNotice(.filled(first, AppleAdded()), shown: nil, there: [])
        #expect(nothing.title == "Already saved: Apple’s Readiness 7" && nothing.undo == nil && nothing.next == nil)
        let differs = AppleNotice(.differs(first, ["the score", "Vitals"]), shown: nil, there: [])
        #expect(differs.title == "Nothing changed" && differs.undo == nil && differs.next == nil)
        #expect(differs.note == "This picture differs on the score and Vitals. Apple’s Readiness 7 stays as saved.")
        let none = AppleNotice(.noScore, shown: nil, there: [.fitness])
        #expect(none == .noScore && none.rows.isEmpty && none.note.contains("Double tap at the top"))
    }

    @Test func twoWithinTwoMinutesCountOnce() throws {
        try withPhone { _, scores, _ in
            #expect(try scores.add(read("a")) == .saved(read("a")))
            #expect(try scores.add(read("b", at: noon + 120)) == .filled(read("a"), AppleAdded()))
            #expect(try scores.add(read("b", 8, at: noon + 300)) == .differs(read("a"), ["the score"]))
            #expect(try scores.add(read("c", 8, at: noon + 301)) == .saved(read("c", 8, at: noon + 301)))
            #expect(try scores.scores().map(\.id) == ["a", "c"])
            // After an Undo the same moment is free again.
            try scores.takeBack("c")
            #expect(try scores.add(read("d", 6, at: noon + 305)) == .saved(read("d", 6, at: noon + 305)))
            #expect(try scores.score("c") == nil && scores.score("d") != nil)
            try scores.takeBack("gone")
            #expect(try scores.summary().count == 2)
            // The watch never sent these, so no pack names them.
            #expect(try scores.added(now: noon + 400).isEmpty)
        }
    }

    @Test func oneTypedOnTheWatchCountsOverOneRead() throws {
        try withPhone { _, scores, inbox in
            _ = try scores.add(read("phone"))
            try inbox.receive(try read("watch", 6, at: noon + 90).data())
            try scores.take(from: inbox, now: noon + 100)
            #expect(try scores.scores().map(\.id) == ["watch"])
            #expect(try scores.added(now: noon + 100) == ["watch"])
            // Taken back on the watch, what was read counts again.
            let undo = Entry.appleUndo(of: read("watch"), at: noon + 110, timeZone: utc, id: "undo")
            try inbox.receive(try undo.data())
            try scores.take(from: inbox, now: noon + 120)
            #expect(try scores.scores().map(\.id) == ["phone"])
        }
    }

    @Test func theSleepScoreIsOnTheDaysFirstOnly() throws {
        try withPhone { _, scores, inbox in
            _ = try scores.add(read("a", sleep: 68))
            let second = try scores.add(read("b", sleep: 68, at: noon + 3600))
            #expect(second == .saved(read("b", at: noon + 3600)))
            // The watch does not know of these and asks again.
            try inbox.receive(try read("c", sleep: 67, at: noon + 7200).data())
            try scores.take(from: inbox, now: noon + 7200)
            _ = try scores.add(read("d", sleep: 71, at: noon + 86_400))
            #expect(try scores.scores().map(\.sleepScore) == [68, nil, nil, 71])
        }
    }

    @Test func withNoLiveNumberOnlyTheMorningOne() throws {
        try withPhone { folder, _, _ in
            var body = PackBody(day: "2030-01-01")
            body.ready = .init(day: "2030-01-01", value: 72)
            #expect(AppleOurs.now(in: folder, body, now: noon, timeZone: utc)?.ours.morning == 72)
            #expect(AppleOurs.now(in: folder, body, now: noon, timeZone: utc)?.ours.value == nil)
            #expect(AppleOurs.now(in: folder, nil, now: noon, timeZone: utc) == nil)
            body.off = true
            #expect(AppleOurs.now(in: folder, body, now: noon, timeZone: utc) == nil)
        }
    }

    @Test func theNotice() throws {
        var answers = AppleAnswers()
        answers.tap(.raising, of: .fitness)
        answers.pick("reduced", of: .fitness)
        answers.tap(.lowering, of: .vitals)
        var ours = AppleOurs()
        (ours.value, ours.morning) = (80, 72)
        let entry = Entry.apple(7, marks: answers.marks, words: answers.words, sleepScore: 68, ours: ours, id: "a")
        let notice = AppleNotice(.saved(entry), shown: 82, there: [.fitness, .vitals, .sleep])
        #expect(notice.title == "Apple’s Readiness 7 saved" && notice.note == "ATP now 82 of 100" && notice.undo == "a")
        #expect(notice.rows.map { "\($0.name): \($0.said)" } == [
            "Fitness: Lower than usual, raising", "Vitals: Lowering", "Sleep: Not read", "Sleep score: 68",
        ])
        // A part that was not seen on the picture is said to be so. One with an answer says it.
        let short = AppleNotice(.saved(entry), shown: 82, there: [.fitness])
        #expect(short.rows.map(\.said) == ["Lower than usual, raising", "Lowering", "Not on the screen", "68"])
        #expect(AppleNotice(.already(entry), shown: nil, there: []).title == "Already saved: Apple’s Readiness 7")
        #expect(AppleNotice.unread.undo == nil && AppleNotice.unread.rows.isEmpty)
    }
}
