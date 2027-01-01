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
        ("Go", BodyFace.Band.go, Tor.Eyes.open), ("Ease off", .easeOff, .half), ("Rest", .rest, .down),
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
        #expect(part.eyes == .shut && part.asleep && part.z)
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
        #expect(!part.flexed && part.eyes == .down && part.state == .today(.rest) && !part.asleep)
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

/// Half full on Ease off and melted on Rest (`docs/three-cells.md`, "A bad Tor").
@Suite struct TorShapeTests {
    @Test func easeOffIsHalfFullAndNoOtherIs() {
        #expect(tor(48, "Ease off").fillFrom == 23)
        for part in [tor(72, "Go"), tor(31, "Rest"), tor(72, "Later"), tor(48, "Ease off", day: "2029-12-31"), tor(nil)] {
            #expect(part.fillFrom == nil)
        }
    }

    /// Only a score of today on Rest melts him: an old score and none keep the round body and the shut eyes.
    @Test func onlyRestMeltsHim() {
        let puddle = tor(31, "Rest")
        #expect(puddle.melted && puddle.eyes == .down && puddle.eyeHeight == 21.1 && puddle.baseline == 47)
        for part in [tor(72, "Go"), tor(48, "Ease off"), tor(31, "Rest", day: "2029-12-31"), tor(nil)] {
            #expect(!part.melted && part.body == Tor.outline() && part.eyeHeight == 14.5 && part.baseline == 40)
        }
        #expect(tor(31, "Rest", day: "2029-12-31").eyes == .shut && tor(nil).eyes == .shut)
    }

    /// Lower and wider on the same foot: 78% as high and 108% as wide.
    @Test func theMeltedBodyIsLowerAndWider() {
        let (round, low) = (Tor.outline(), tor(31, "Rest").body)
        func size(_ points: [Tor.Point], _ axis: (Tor.Point) -> Double) -> Double {
            points.map(axis).max()! - points.map(axis).min()!
        }
        #expect(abs(size(low, \.x) / size(round, \.x) - 1.08) < 1e-9)
        #expect(abs(size(low, \.y) / size(round, \.y) - 0.78) < 1e-9)
        #expect(abs((54 - low.map(\.y).max()!) - 0.78 * (54 - round.map(\.y).max()!)) < 1e-9)
    }

    /// The round watch face part is a circle, which a melted body is wider than.
    @Test func aMeltedTorIsNotCutByACircle() {
        let part = tor(31, "Rest")
        let reach = part.body.map { hypot($0.x - 28, $0.y - 28) }.max()!
        #expect(reach > 28 && reach * part.circleScale <= 28)
        #expect(abs(part.circleScale - 0.898) < 0.001)
        for other in [tor(72, "Go"), tor(48, "Ease off"), tor(nil)] { #expect(other.circleScale == 1) }
    }

    /// His number is inside his melted body, also three figures: the corners of the room it takes are within the
    /// outline. The widths are those of the display face, 0.65 of its size a figure at most.
    @Test(arguments: [31.0, 9, 100])
    func theNumberIsInsideTheMeltedBody(value: Double) {
        let part = tor(value, "Rest")
        #expect(part.numberSize == (value == 100 ? 16 : 20))
        let half = Double(part.number.count) * 0.65 * part.numberSize / 2
        let (top, foot) = (part.baseline - 0.72 * part.numberSize, part.baseline)
        for x in [28 - half, 28 + half] {
            for y in [top, foot] { #expect(inside(x, y, part.body), "\(value): \(x) \(y)") }
        }
        // And under the eyes and the lines under them.
        #expect(top > part.eyeHeight + DownEye.bagBelow + 1)
    }

    /// The tired eyes are inside the body too.
    @Test func theEyesAreInsideTheMeltedBody() {
        let part = tor(31, "Rest")
        for x in CellBox.eyes {
            for dx in [-DownEye.radius - 0.65, DownEye.radius + 0.65] {
                #expect(inside(x + dx, part.eyeHeight, part.body))
            }
            #expect(inside(x, part.eyeHeight - DownEye.radius - 0.65, part.body))
        }
    }

    private func inside(_ x: Double, _ y: Double, _ corners: [Tor.Point]) -> Bool {
        var within = false
        for (a, b) in zip(corners, corners.dropFirst() + corners.prefix(1))
        where (a.y > y) != (b.y > y) && x < a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y) {
            within.toggle()
        }
        return within
    }
}

/// Tor's arms: the pose follows his colour, and they are left off where there is no room.
@Suite struct TorArmsTests {
    @Test(arguments: [
        ("Go", Tor.Pose.flexing), ("Ease off", .onHips), ("Rest", .onGround),
    ])
    func thePoseFollowsTheBand(word: String, pose: Tor.Pose) {
        for value in [12.0, 48, 72] {
            // On the watch, and on a widget whether Load is inside its aim or not: the arms no longer wait for that.
            for part in [tor(value, word), widgetTor(value, word), widgetTor(value, word, load: 12.6)] {
                #expect(part.pose(at: .today) == pose && part.pose(at: .largeWidget) == pose)
                #expect(part.pose(at: .mediumWidget) == pose && part.pose(at: .smallWidget) == pose)
                #expect(part.pose(at: .watchBody) == nil && part.pose(at: .watchFace) == nil)
                #expect(part.pose(at: .lockScreen) == nil)
            }
        }
    }

    @Test func theArmsAreLeftOffOnTheWatchTheFaceAndTheLockScreen() {
        #expect(Tor.Place.allCases.filter(\.arms) == [.today, .largeWidget, .mediumWidget, .smallWidget])
        #expect(Tor.Place.allCases.filter { !$0.arms } == [.watchBody, .watchFace, .lockScreen])
    }

    /// An old score and no score have no arms, and neither has a band word this version does not know.
    @Test func noArmsWithoutABandOfToday() {
        for part in [tor(64, "Go", day: "2029-12-31"), tor(nil), tor(72, "Later"), widgetTor(72, "Go", days: 1)] {
            #expect(Tor.Place.allCases.allSatisfy { part.pose(at: $0) == nil })
        }
    }

    /// The left arm of each pose, as `POSES` in the drawing script has it, and the right one as its mirror.
    @Test func eachPoseHasItsCurve() {
        let up = Tor.Pose.flexing.arm
        #expect(up.from == .init(x: 5.5, y: 36) && up.to == .init(x: -2, y: 21) && up.fist == .init(x: -2.5, y: 19))
        #expect(up.handle1 == .init(x: -2.5, y: 36) && up.handle2 == .init(x: -5.5, y: 28))
        let hips = Tor.Pose.onHips.arm
        #expect(hips.from == .init(x: 5, y: 29.5) && hips.to == .init(x: 0.6, y: 41.2))
        #expect(hips.fist == .init(x: 1.6, y: 43.2) && hips.handle2 == .init(x: -6.5, y: 37))
        let down = Tor.Pose.onGround.arm
        #expect(down.from == .init(x: 6.5, y: 46) && down.to == .init(x: -1.4, y: 50))
        #expect(down.fist == .init(x: -2.6, y: 50.9) && down.handle1 == .init(x: 2, y: 46))
        #expect(Tor.fist == 4.2)
        // A fist beside each shoulder, hands at the hips, and hands on the ground.
        #expect(up.fist.y < 28 && hips.fist.y > 40 && down.fist.y > hips.fist.y)
        for pose in Tor.Pose.allCases {
            let (left, right) = (pose.arm, pose.arm.mirrored)
            #expect(right.from.x == 56 - left.from.x && right.fist.x == 56 - left.fist.x && right.to.y == left.to.y)
            #expect(abs(right.mirrored.fist.x - left.fist.x) < 1e-9 && right.handle1.y == left.handle1.y)
            // The arm leaves from inside the body, which hides its start.
            #expect(left.from.x > 4 && left.from.x < 28)
        }
        #expect(BodyFace.Band.allCases.map(Tor.Pose.init) == Tor.Pose.allCases)
    }

    /// How much room the arms need a side, at the width of each place (`docs/three-cells.md`, "Tor's arms").
    @Test(arguments: [
        (Tor.Pose.flexing, [12.486, 10.093, 15.836, 12.964, 7.820]), (.onHips, [6.779, 5.575, 8.465, 7.020, 4.431]),
        (.onGround, [12.657, 10.229, 16.057, 13.143, 7.921]),
    ])
    func theArmsNeedRoom(pose: Tor.Pose, needs: [Double]) {
        let widths = [96.0, 76, 124, 100, 57]
        for (width, need) in zip(widths, needs) { #expect(abs(pose.reach(width: width) - need) < 0.002) }
        // Today has 23 free a side, the large widget 32, and the arms need up to 13, 10, 16 and 13.
        #expect(pose.reach(width: 96) <= 13 && pose.reach(width: 76) <= 10.3)
        #expect(pose.reach(width: 124) <= 16.1 && pose.reach(width: 100) <= 13.2)
        // On the watch the three stand 6 apart at 57 wide. The arms need 4 to 8 a side, so they would touch.
        #expect(pose.reach(width: 57) > 4 && pose.reach(width: 57) < 8 && pose.reach(width: 57) > 3)
    }

    /// The iPhone widgets keep 6.8 of his 56 a side, and 1 more for the line, free of Sleep, Load and the food
    /// (`BodyView` and `MediumView` in `apple/PhoneWidget/Views.swift`). No pose reaches past that, at any of their
    /// widths, so nothing moves when he changes colour.
    @Test func noPoseLeavesTheRoomTheWidgetsKeep() {
        for pose in Tor.Pose.allCases {
            for width in [116.0, 107, 101, 124, 106] {
                #expect(pose.reach(width: width) <= width * 6.8 / Tor.box + 1.001, "\(pose) at \(width)")
            }
        }
        #expect(abs(Tor.Pose.onGround.reach(width: 116) - (116 * 6.8 / Tor.box + 1)) < 0.001)
    }

    /// Adding the arms changed nothing else of Tor: his eyes keep their rule.
    @Test func theEyesKeepTheirRule() {
        #expect(widgetTor(72, "Go", load: 12.6).eyes == .happy && widgetTor(72, "Go", load: 4.2).eyes == .open)
        #expect(widgetTor(48, "Ease off", load: 12.6).eyes == .happy && widgetTor(12, "Rest", load: 5).eyes == .down)
        #expect(tor(72, "Go").eyes == .open && !tor(72, "Go").flexed)
    }
}
