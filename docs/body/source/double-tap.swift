import FuelCore
import ImageIO
import SwiftUI

/// The notices beside each other: after the first picture, after the second, a picture that differs, and the lower part
/// with no log. Run by double-tap.sh.
@main struct Draw {
    @MainActor static func main() {
        // Sleep was not on the picture.
        var answers = AppleAnswers()
        for (part, word) in [(ApplePart.fitness, "reduced"), (.vitals, "typical")] {
            answers.tap(.raising, of: part)
            answers.pick(word, of: part)
        }
        var ours = AppleOurs()
        (ours.value, ours.morning) = (80, 72)
        let entry = Entry.apple(7, marks: answers.marks, words: answers.words, sleepScore: 68, ours: ours, id: "a")
        let saved = AppleNotice(.saved(entry), shown: 82, there: [.fitness, .vitals])
        var added = AppleAdded()
        (added.marks.sleep, added.words.sleep) = (.raising, "aboutUsual")
        answers.tap(.raising, of: .sleep)
        answers.pick("aboutUsual", of: .sleep)
        let whole = Entry.apple(7, marks: answers.marks, words: answers.words, sleepScore: 68, ours: ours, id: "a")
        let second = AppleNotice(.filled(whole, added), shown: 82, there: [.fitness, .vitals, .sleep])
        let differs = AppleNotice(.differs(whole, ["Vitals"]), shown: 82, there: [.fitness, .vitals, .sleep])
        let notices = [saved, second, differs, .noScore]
        let sheet = HStack(alignment: .top, spacing: 16) {
            ForEach(notices, id: \.title) { notice in
                ReadinessNotice(notice: notice).font(.system(size: 17))
                    .frame(width: 340).background(.white, in: RoundedRectangle(cornerRadius: 24))
            }
        }
        .padding(20).background(Color(white: 0.9)).environment(\.colorScheme, .light)
        let renderer = ImageRenderer(content: sheet)
        renderer.scale = 2
        let url = URL(filePath: "docs/body/double-tap.png") as CFURL
        let file = CGImageDestinationCreateWithURL(url, "public.png" as CFString, 1, nil)!
        CGImageDestinationAddImage(file, renderer.cgImage!, nil)
        guard CGImageDestinationFinalize(file) else { fatalError("the picture was not written") }
    }
}
