import Foundation
import ImageIO
import Testing

@testable import FuelCore
@testable import PictureWords

// From a picture to what is saved, through Vision, on made-up pictures of Apple's page.
@MainActor struct PictureTextTests {
    private func read(_ page: MadeUpPage) async throws -> AppleReading? {
        try await PictureText.readiness(in: page.png())
    }

    private func answers(_ parts: [(ApplePart, AppleMarks.Mark, String)]) -> AppleAnswers {
        var answers = AppleAnswers()
        for (part, mark, word) in parts {
            answers.tap(mark, of: part)
            answers.pick(word, of: part)
        }
        return answers
    }

    @Test func thePageIsRead() async throws {
        let all = answers([(.fitness, .raising, "reduced"), (.vitals, .raising, "typical"), (.sleep, .raising, "aboveUsual")])
        for (dark, stacked, size) in [(false, false, 1.0), (true, false, 1), (false, true, 1), (true, true, 1.2)] {
            var page = MadeUpPage()
            (page.dark, page.stacked, page.size) = (dark, stacked, size)
            let read = try await read(page)
            #expect(read?.score == 7 && read?.sleepScore == 68 && read?.answers == all, "\(dark) \(stacked) \(size)")
        }
    }

    /// A number may be missed, which saves nothing. It is never read as another.
    @Test(arguments: [0.9, 1, 1.3]) func everyScoreIsReadRight(size: Double) async throws {
        var missed: [Int] = []
        for stacked in [false, true] {
            for score in 0...10 {
                var page = MadeUpPage()
                let word = score < 2 ? "Recover" : score < 5 ? "Pace Yourself" : score < 8 ? "Ready" : "Go for It"
                (page.stacked, page.size, page.sleep) = (stacked, size, ("\(40 + score * 6)", "OK"))
                page.readiness = ("\(score)", word)
                guard let read = try await read(page) else {
                    missed.append(score)
                    continue
                }
                #expect(read.score == score && read.sleepScore == 40 + score * 6, "\(stacked) \(score)")
            }
        }
        #expect(missed.count <= 1, "\(missed)")
    }

    /// As on a phone or a Mac where Vision cannot use its first choice.
    @Test func theProcessorAloneReadsTheSame() async throws {
        for score in [1, 3, 7, 10] {
            var page = MadeUpPage()
            page.readiness = ("\(score)", "")
            let source = CGImageSourceCreateWithData(page.png() as CFData, nil)!
            let image = CGImageSourceCreateImageAtIndex(source, 0, nil)!
            let read = try await PictureText.readiness(in: image, onProcessor: true)
            #expect(read?.score == score && read?.sleepScore == 68 && read?.answers.word(.vitals) == "typical")
        }
    }

    @Test func partsUnderBothHeadingsAndCutOff() async throws {
        var page = MadeUpPage()
        page.raising = [.init(title: "Vitals", line: "Overnight vitals were favorable.")]
        page.lowering = [
            .init(title: "Fitness", line: "Your activity has been higher than usual over the past week."),
            .init(title: "Sleep Score", line: "You slept on the moon."),
        ]
        #expect(
            try await read(page)?.answers
                == answers([(.vitals, .raising, "favorable"), (.fitness, .lowering, "increased"), (.sleep, .lowering, "other")]))
        // Only the first part is on the picture.
        page = MadeUpPage()
        page.height = 385
        let cut = try #require(try await read(page))
        #expect(cut.score == 7 && cut.answers.mark(.fitness) == .raising && cut.answers.mark(.sleep) == nil)
        #expect(cut.answers.word(.sleep) == nil && cut.answers.mark(.vitals) == nil)
    }

    @Test func otherPicturesGiveNothing() async throws {
        var page = MadeUpPage()
        page.readiness = nil
        #expect(try await read(page) == nil)
        #expect(try await PictureText.readiness(in: Data("not a picture".utf8)) == nil)
    }
}
