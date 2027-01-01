import Foundation
import Testing

@testable import FuelCore

// Sleep as a cell asleep. The numbers it is checked against are what `sleep_cell` in
// `docs/three-cells/source/barbell.py` draws. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func cell(_ sleep: Double?, day: String = "2030-01-01") -> SleepCell {
    var body = PackBody(day: "2030-01-01")
    body.sleep = sleep.map { .init(day: day, value: $0) }
    return SleepCell(BodyFace(body, at: noon, timeZone: utc))
}

private func near(_ a: Double, _ b: Double, _ by: Double = 0.01) -> Bool { abs(a - b) < by }

@Suite struct SleepCellTests {
    /// Good is 67 and up, medium 34 to 66, bad 33 and under. From 75 a good night has two sparks.
    @Test(arguments: [
        (100.0, SleepCell.Range.good, true), (84, .good, true), (75, .good, true), (74, .good, false),
        (67, .good, false), (66, .medium, false), (48, .medium, false), (34, .medium, false), (33, .bad, false),
        (20, .bad, false), (0, .bad, false),
    ])
    func theScorePicksTheRange(sleep: Double, range: SleepCell.Range, sparks: Bool) {
        let bean = cell(sleep)
        #expect(bean.state == .today(range) && bean.sparks == sparks)
        #expect(bean.number == String(Int(sleep)))
    }

    /// The steps are held against the score as it shows.
    @Test func aScoreIsJudgedAsItIsRead() {
        #expect(cell(66.6).number == "67" && cell(66.6).state == .today(.good))
        #expect(cell(66.4).number == "66" && cell(66.4).state == .today(.medium))
        #expect(cell(33.5).state == .today(.medium) && cell(33.4).state == .today(.bad))
        #expect(cell(74.5).sparks && !cell(74.4).sparks)
    }

    /// Colour follows the number, and the face says it too: asleep, eyes half covered, wide awake. A medium night is
    /// half full of the blue.
    @Test func eachRangeHasItsColourAndItsEyes() {
        let (good, medium, bad) = (cell(84), cell(48), cell(20))
        #expect(good.colour == CellLook.sleepBlue && good.eyes == .shut)
        #expect(medium.colour == CellLook.sleepBlue && medium.eyes == .half)
        #expect(medium.fillFrom == 23 && good.fillFrom == nil && bad.fillFrom == nil)
        #expect(bad.colour == CellLook.red && bad.eyes == .awake)
        // A sleeper with shut eyes is never red.
        for score in stride(from: 0.0, through: 100, by: 1) {
            let bean = cell(score)
            #expect((bean.eyes == .shut) == (bean.state == .today(.good)))
            #expect((bean.eyes == .half) == (bean.fillFrom != nil))
        }
        for ground in [CellGround.card(.night), .card(.violet), .light, .black] {
            #expect(good.paint(on: ground).body == CellLook.sleepBlue)
            #expect(medium.paint(on: ground).body == CellLook.sleepBlue && bad.paint(on: ground).body == CellLook.red)
            #expect(medium.paint(on: ground).pale == CellLook.sleepBluePale)
            // The number, the eyes and the sparks are ink on every colour, and the cap is white.
            #expect(good.paint(on: ground).ink == CellLook.ink && good.paint(on: ground).cap == .white)
        }
        #expect(good.paint(on: .card(.violet)).edge == CellLook.lightLine)
        // Blue is near the Violet card, half full or full.
        #expect(medium.paint(on: .card(.violet)).edge == CellLook.lightLine && bad.paint(on: .card(.violet)).edge == nil)
        // In one colour the upper half is dimmer.
        #expect(medium.paint(on: .tint).body.opacity == 0.36 && medium.paint(on: .tint).pale.opacity == 0.16)
    }

    /// An old score: the dim body, and the number stays. The cap stays too, and there are no sparks.
    @Test func anOldScoreIsDimAndKeepsItsNumber() {
        let old = cell(84, day: "2029-12-31")
        #expect(old.state == .old && old.number == "84" && !old.sparks)
        #expect(old.eyes == .shut && old.colour == nil && old.fillFrom == nil)
        #expect(old.paint(on: .card(.soft)) == .old(on: .card(.soft)))
        #expect(old.paint(on: .light).cap == CellLook.dimBody)
    }

    /// No score: a dashed line and two dashes.
    @Test func noScoreIsTwoDashes() {
        for none in [cell(nil), SleepCell(BodyFace(nil, at: noon, timeZone: utc))] {
            #expect(none.state == .noScore && none.number == "--" && !none.sparks)
            #expect(none.eyes == .shut && none.colour == nil)
            #expect(none.paint(on: .light).dashed && none.paint(on: .light).body == .white)
            #expect(none.paint(on: .black).body == CellLook.dimBody)
        }
    }

    /// An iPhone widget shows an old score as none.
    @Test func anIPhoneWidgetHasNoOldScore() {
        var kept = WidgetRecord.Body(day: "2030-01-01", loadTop: 21)
        kept.sleep = 84
        let record = WidgetRecord(scores: true, body: kept)
        #expect(SleepCell(WidgetFace(record, at: noon, timeZone: utc)) == cell(84))
        #expect(SleepCell(WidgetFace(record, at: noon + 86_400, timeZone: utc)) == cell(nil))
        kept.sleep = 20
        let bad = SleepCell(WidgetFace(WidgetRecord(scores: true, body: kept), at: noon, timeZone: utc))
        #expect(bad.state == .today(.bad))
    }

    /// Other steps move the colours, so a new pick is an edit of `scores.json`.
    @Test func theStepsComeFromTheSettings() {
        var body = PackBody(day: "2030-01-01")
        body.sleep = .init(day: "2030-01-01", value: 50)
        let face = BodyFace(body, at: noon, timeZone: utc)
        #expect(SleepCell(face).state == .today(.medium))
        #expect(SleepCell(face, steps: .init(good: 45, medium: 15, sparks: 75)).state == .today(.good))
        // Sparks are of a good night only.
        #expect(!SleepCell(face, steps: .init(good: 60, medium: 15, sparks: 40)).sparks)
    }

    @Test func theNumberIsTorsAndSmallerFor100() {
        #expect(cell(84).numberSize == 22 && near(cell(100).numberSize, 17.6) && cell(nil).numberSize == 22)
        #expect(CellBox.baseline == 40 && CellBox.eyes == [21.5, 34.5] && CellBox.eyeHeight == 14.5)
    }

    /// The bean is as tall as Tor, from 2 to 54, and stays inside the box of 56.
    @Test func theBeanStaysInTheBox() {
        let bean = SleepCell.outline
        #expect(bean.count == 120)
        let (xs, ys) = (bean.map(\.x), bean.map(\.y))
        #expect(near(ys.min()!, 2, 1e-9) && near(ys.max()!, 54, 1e-9))
        #expect(xs.min()! >= 0 && xs.max()! <= 56)
        // As drawn, but for 0.04 on each side.
        #expect(near(xs.min()!, 0, 1e-9) && near(xs.max()!, 56, 1e-9))
        #expect(near(bean[0].x, 55.36, 0.05) && near(bean[0].y, 28.62))
        #expect(near(bean[30].x, 31.31, 0.02) && near(bean[30].y, 51.99))
    }

    /// The cap stands out of the bean, but its ink line too stays in the box: 2 thick where the cell is 57 wide.
    @Test func theCapAndItsLineStayInTheBox() {
        let half = 1.0 * 56 / 57
        let bobble = SleepCell.capBobble
        let rim = (0..<60).map { i -> SleepCell.Point in
            let turn = 2 * Double.pi * Double(i) / 60
            return .init(x: bobble.centre.x + bobble.radius * cos(turn), y: bobble.centre.y + bobble.radius * sin(turn))
        }
        let all = SleepCell.capCloth + SleepCell.capBand + rim
        let top = all.map(\.y).min()!
        #expect(near(top, 1.2425, 0.005))
        #expect(top - half >= 0.1)
        #expect(all.allSatisfy { $0.x - half >= 0.1 && $0.x + half <= 56 && $0.y + half <= 56 })
        // The cloth starts on the brow and ends there.
        #expect(near(SleepCell.capCloth[0].x, 8.789) && near(SleepCell.capCloth[0].y, 12.268))
        #expect(near(bobble.radius, 2.272) && SleepCell.capBand.count == 48)
        // It sits on the bean: the band's middle is inside the body.
        #expect(SleepCell.capBand.map(\.y).max()! > 10)
    }

    /// Two sparks on a good night, as Tor's: right of the cap, each four points, inside the box.
    @Test func theSparksAreFourPointedAndInTheBox() {
        #expect(SleepCell.sparkShapes.map(\.count) == [8, 8])
        #expect(SleepCell.sparkShapes[0][0] == .init(x: 43, y: 11.5 - 3.6))
        #expect(SleepCell.sparkShapes.joined().allSatisfy { $0.x > 0 && $0.x < 56 && $0.y > 0 && $0.y < 56 })
    }

    /// Wide awake, with bags: a white eye with a pupil, and a line under it.
    @Test func theAwakeEyeHasABagUnderIt() {
        #expect(SleepCell.awakeEye.radius == 2.7 && SleepCell.awakeEye.pupil == 1.15)
        let bag = SleepCell.bag(under: 21.5)
        #expect(bag.first == .init(x: 18.9, y: 18.7) && near(bag.last!.x, 24.1) && near(bag[4].y, 19.7))
    }
}
