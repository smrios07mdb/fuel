import Foundation
import Testing

@testable import FuelCore

// The shape rules of Tor, the round ATP face part. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func tor(_ value: Double?, _ band: String? = nil, day: String = "2030-01-01") -> Tor {
    var body = PackBody(day: "2030-01-01")
    body.ready = value.map { .init(day: day, value: $0, band: band) }
    return Tor(BodyFace(body, at: noon, timeZone: utc))
}

@Suite struct TorTests {
    @Test(arguments: [
        ("Go", BodyFace.Band.go, Tor.Eyes.open), ("Ease off", .easeOff, .half), ("Rest", .rest, .shut),
    ])
    func todaysBandPicksTheEyes(word: String, band: BodyFace.Band, eyes: Tor.Eyes) {
        let part = tor(48, word)
        #expect(part.state == .today(band))
        #expect(part.eyes == eyes)
        #expect(part.number == "48" && !part.asleep)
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

    @Test func voiceOverCallsTheScoreATP() {
        var body = PackBody(day: "2030-01-01")
        body.ready = .init(day: "2030-01-01", value: 72, band: "Go")
        #expect(BodyFace(body, at: noon, timeZone: utc).atpWords == "ATP 72, Go")
        #expect(BodyFace(nil, at: noon, timeZone: utc).atpWords == "ATP, no number yet")
    }

    @Test func aBandWordThisVersionDoesNotKnowIsStillTodays() {
        let part = tor(72, "Later")
        #expect(part.state == .today(nil))
        #expect(part.eyes == .open && !part.asleep)
    }

    @Test func aHundredIsWrittenSmaller() {
        #expect(tor(99, "Go").numberSize == 22)
        #expect(tor(100, "Go").numberSize == 22 * 0.8)
        #expect(tor(nil).numberSize == 22)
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
