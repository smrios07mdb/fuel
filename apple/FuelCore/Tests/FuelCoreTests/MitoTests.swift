import Foundation
import Testing

@testable import FuelCore

// Sleep as a mitochondrion. The numbers it is checked against are what `bean` in `docs/cell-looks/source/gen.py` draws.
// All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func mito(_ sleep: Double?, day: String = "2030-01-01") -> Mito {
    var body = PackBody(day: "2030-01-01")
    body.sleep = sleep.map { .init(day: day, value: $0) }
    return Mito(BodyFace(body, at: noon, timeZone: utc))
}

private func near(_ a: Double, _ b: Double) -> Bool { abs(a - b) < 0.001 }

@Suite struct MitoTests {
    /// The pink runs from the bean's left end, at 1.5, to that part of its 53.
    @Test(arguments: [(0.0, 1.5), (48, 26.94), (84, 46.02), (100, 54.5)])
    func thePinkIsTheScore(sleep: Double, litTo: Double) {
        let bean = mito(sleep)
        #expect(bean.state == .today && bean.number == String(Int(sleep)))
        #expect(near(bean.litTo, litTo))
    }

    @Test func anOldScoreKeepsItsNumberAndNoScoreLightsNothing() {
        let old = mito(84, day: "2029-12-31")
        #expect(old.state == .old && old.number == "84" && near(old.litTo, 46.02))
        let none = mito(nil)
        #expect(none.state == .noScore && none.number == "--" && near(none.litTo, 1.5))
    }

    /// An iPhone widget shows an old score as none.
    @Test func anIPhoneWidgetHasNoOldScore() {
        var kept = WidgetRecord.Body(day: "2030-01-01", loadTop: 21)
        kept.sleep = 84
        let record = WidgetRecord(scores: true, body: kept)
        #expect(Mito(WidgetFace(record, at: noon, timeZone: utc)) == mito(84))
        #expect(Mito(WidgetFace(record, at: noon + 86_400, timeZone: utc)) == mito(nil))
    }

    @Test func nineFoldsFromTheTopAndTheFootInTurnShortBehindTheNumber() {
        let folds = Mito.folds
        #expect(folds.map(\.x) == [8, 13, 18, 23, 28, 33, 38, 43, 48])
        // Down from the top wall, then up from the foot.
        #expect(folds.enumerated().allSatisfy { ($0.element.to > $0.element.from) == ($0.offset % 2 == 0) })
        #expect(near(folds[0].from, 18.0655) && near(folds[0].to, 31.5002))
        #expect(near(folds[4].from, 10.76) && near(folds[4].to, 17.52))
        // The three either side of the middle reach a fifth of the room, the outer ones well past half.
        let lengths = folds.map { abs($0.to - $0.from) - 1 }
        #expect(lengths[2...6].allSatisfy { $0 < 6 } && lengths[0] > 11 && lengths[8] > 11)
    }

    /// Tilted, with the line round it, the bean stays inside its box, so a canvas does not cut it.
    @Test func theTiltedBeanStaysInItsBox() {
        #expect(Mito.outer.count == 96 && Mito.inner.count == 96)
        #expect(near(Mito.outer[0].x, 54.5))
        let turn = Mito.tilt * Double.pi / 180
        let (middle, half) = (Mito.box / 2, 0.75)
        for point in Mito.outer {
            let (x, y) = (point.x - middle, point.y - middle)
            let across = middle + x * cos(turn) - y * sin(turn)
            let down = middle + x * sin(turn) + y * cos(turn)
            #expect(min(across, down) >= half && max(across, down) <= Mito.box - half)
        }
    }
}
