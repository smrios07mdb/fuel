import Foundation
import Testing

@testable import FuelCore

// The rules of Tor as the ATP score: the round ATP face part and the iPhone widgets. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func tor(_ value: Double?, _ band: String? = nil, day: String = "2030-01-01") -> Tor {
    var body = PackBody(day: "2030-01-01")
    body.ready = value.map { .init(day: day, value: $0, band: band) }
    return Tor(BodyFace(body, at: noon, timeZone: utc))
}

/// Tor on a widget, a number of days after the score was worked out.
private func widgetTor(
    _ value: Double?, _ band: String? = nil, load: Double = 4.2, to: Double = 14.5, days: Double = 0, arms: Bool = true
) -> Tor {
    var body = WidgetRecord.Body(day: "2030-01-01", loadTop: 21)
    (body.ready, body.band, body.load) = (value, band, load)
    (body.from, body.to) = (band == nil ? nil : min(11.5, to), band == nil ? nil : to)
    let record = WidgetRecord(scores: true, body: body, food: nil)
    return Tor(WidgetFace(record, at: noon.addingTimeInterval(days * 86_400), timeZone: utc), arms: arms)
}

@Suite struct TorTests {
    @Test(arguments: [
        ("Go", BodyFace.Band.go, Tor.Eyes.open), ("Ease off", .easeOff, .half), ("Rest", .rest, .shut),
    ])
    func todaysBandPicksTheEyes(word: String, band: BodyFace.Band, eyes: Tor.Eyes) {
        let part = tor(48, word)
        #expect(part.state == .today(band))
        #expect(part.eyes == eyes)
        // The spark is the live number's, and these are morning scores.
        #expect(part.number == "48" && !part.asleep && !part.spark)
    }

    @Test func anOldScoreSleepsAndHasNoBand() {
        let part = tor(64, "Go", day: "2029-12-31")
        #expect(part.state == .old)
        #expect(part.eyes == .shut && part.asleep)
        #expect(part.number == "64")
    }

    @Test func noScoreIsTwoDashesAsleep() {
        for part in [tor(nil), Tor(BodyFace(nil, at: noon, timeZone: utc))] {
            #expect(part.state == .noScore)
            #expect(part.eyes == .shut && part.asleep)
            #expect(part.number == "--")
        }
    }

    @Test func aBandWordThisVersionDoesNotKnowIsStillTodays() {
        let part = tor(72, "Later")
        #expect(part.state == .today(nil))
        #expect(part.eyes == .open && !part.asleep)
    }

    /// On a black face the sparks are ink on the body, so one that reached past the body would be lost.
    @Test func theSparksStayInsideTheBodyAndClearOfTheEyes() {
        let centre = Tor.box / 2
        let edge = Tor.outline(inset: 1)
        #expect(Tor.sparks.count == 2)
        for point in Tor.sparks.flatMap(\.self) {
            let turn = atan2(point.y - centre, point.x - centre)
            let at = Int(((turn < 0 ? turn + 2 * .pi : turn) / (2 * .pi) * 72).rounded()) % 72
            #expect(hypot(point.x - centre, point.y - centre) < hypot(edge[at].x - centre, edge[at].y - centre))
            // The eyes are 2.5 round (21.5, 14.5) and (34.5, 14.5).
            #expect([21.5, 34.5].allSatisfy { hypot(point.x - $0, point.y - 14.5) > 3.5 })
        }
    }

    @Test func aHundredIsWrittenSmaller() {
        #expect(tor(99, "Go").numberSize == 22)
        #expect(tor(100, "Go").numberSize == 22 * 0.8)
        #expect(tor(nil).numberSize == 22)
    }

    @Test(arguments: [("Go", Tor.Eyes.open), ("Ease off", .half)])
    func aWidgetsTorFlexesWithHappyEyesWhileLoadIsInsideTheAim(word: String, eyes: Tor.Eyes) {
        let before = widgetTor(72, word, load: 4.2)
        #expect(!before.flexed && before.eyes == eyes && before.number == "72")
        let inside = widgetTor(72, word, load: 12.6)
        #expect(inside.flexed && inside.eyes == .happy)
        let past = widgetTor(72, word, load: 15)
        #expect(!past.flexed && past.eyes == eyes)
        // The small widget and the lock screen have no room for arms.
        let armless = widgetTor(72, word, load: 12.6, arms: false)
        #expect(!armless.flexed && armless.eyes == eyes)
    }

    @Test func aWidgetsTorNeverFlexesOnRest() {
        // Inside its aim, which starts at 0.
        let part = widgetTor(31, "Rest", load: 2.4, to: 10.5)
        #expect(!part.flexed && part.eyes == .shut && part.state == .today(.rest) && !part.asleep)
    }

    @Test func aWidgetKeepsAnOldScoresNumberAndDashesNone() {
        let old = widgetTor(72, "Go", load: 12.6, days: 1)
        #expect(old.state == .old && old.number == "72" && old.eyes == .shut && !old.flexed)
        let none = widgetTor(nil)
        #expect(none.state == .noScore && none.number == "--" && none.eyes == .shut && !none.flexed)
        #expect(Tor(WidgetFace(nil, at: noon, timeZone: utc), arms: true) == none)
    }

    /// The farthest a corner is from the middle.
    private func reach(_ points: [Tor.Point]) -> Double {
        points.map { hypot($0.x - Tor.box / 2, $0.y - Tor.box / 2) }.max() ?? 0
    }

    @Test func theBlobIsTheDrawingsAndNothingOfItLeavesTheCircle() {
        let points = Tor.outline()
        #expect(points.count == 72)
        // The first and the nineteenth corner of `blob` in gen.py.
        #expect(abs(points[0].x - 55.38) < 0.005 && abs(points[0].y - 28) < 0.005)
        #expect(abs(points[18].x - 28) < 0.005 && abs(points[18].y - 53.51) < 0.005)
        #expect(reach(points) <= Tor.box / 2)
        #expect(reach(points) > Tor.box / 2 - 0.5)
        // Half of the line is outside the corners it is drawn through.
        #expect(reach(Tor.outline(inset: Tor.line / 2)) + Tor.line / 2 <= Tor.box / 2)
    }
}
