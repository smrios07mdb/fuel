import Foundation
import Testing

@testable import FuelCore

// Load as a cell with a barbell. The numbers it is checked against are what `load_cell` in
// `docs/three-cells/source/barbell.py` draws. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let yesterday = "2029-12-31"

private func cell(
    _ load: Double?, from: Double? = 11.5, to: Double? = 14.5, top: Double? = 21, loadDay: String = today
) -> LoadCell {
    var body = PackBody(day: today)
    body.load = load.map { .init(day: loadDay, value: $0) }
    body.loadTop = top
    body.ready = .init(day: today, value: 72, band: "Go", from: from, to: to)
    return LoadCell(BodyFace(body, at: noon, timeZone: utc))
}

private func near(_ a: Double?, _ b: Double, _ by: Double = 0.01) -> Bool { a.map { abs($0 - b) < by } ?? false }

/// The middles of the round corners of every plate, as the drawing script places them.
private func corners(_ cell: LoadCell) -> [LoadCell.Point] {
    cell.plates.flatMap { plate -> [LoadCell.Point] in
        let turn = plate.turn * Double.pi / 180
        return [(-1.0, -1.0), (-1, 1), (1, -1), (1, 1)].map { sx, sy in
            let (x, y) = (sx * (plate.width / 2 - plate.corner), sy * (plate.height / 2 - plate.corner))
            return .init(x: plate.x + x * cos(turn) - y * sin(turn), y: plate.y + x * sin(turn) + y * cos(turn))
        }
    }
}

private let everyState = [cell(4.2), cell(12.6), cell(17.3), cell(6.3, from: nil, to: nil), cell(9.2, loadDay: yesterday), cell(nil)]

@Suite struct LoadCellTests {
    /// Through a day with an aim of 11.5 to 14.5: where it is against the aim, and where the fill ends.
    @Test(arguments: [
        (0.0, LoadCell.Aim.under, 54.0), (0.4, .under, 53.3252), (4.2, .under, 46.9148), (11.2, .under, 35.1061),
        (11.4, .under, 34.7687), (11.5, .inside, nil), (12.6, .inside, nil), (14.5, .inside, nil), (14.6, .over, nil),
        (17.3, .over, nil), (20.0, .over, nil),
    ] as [(Double, LoadCell.Aim, Double?)])
    func eachLoadThroughADay(load: Double, aim: LoadCell.Aim, fill: Double?) {
        let lifter = cell(load)
        #expect(lifter.state == .today(aim))
        #expect(lifter.number == String(format: "%.1f", load))
        if let fill { #expect(near(lifter.fillFrom, fill)) } else { #expect(lifter.fillFrom == nil) }
        // The lines show while there is an aim.
        #expect(lifter.lines == LoadCell.fixedLines)
    }

    /// The Load and the aim are compared as they show, with one decimal.
    @Test func aLoadIsJudgedAsItIsRead() {
        #expect(cell(14.54).number == "14.5" && cell(14.54).state == .today(.inside))
        #expect(cell(14.56).state == .today(.over))
        #expect(cell(11.46).state == .today(.inside) && cell(11.44).state == .today(.under))
    }

    /// The face and the bar say the state too.
    @Test func eachStateHasItsEyesAndItsPlates() {
        let (under, inside, over) = (cell(4.2), cell(12.6), cell(17.3))
        #expect(under.eyes == .open && inside.eyes == .happy && over.eyes == .tight)
        // Small plates under the aim, large ones inside.
        #expect(under.plates == [
            .init(x: 6.2, y: 20, width: 3.6, height: 8, turn: 0, corner: 1.3),
            .init(x: 49.8, y: 20, width: 3.6, height: 8, turn: 0, corner: 1.3),
        ])
        #expect(inside.plates.map(\.width) == [4.4, 4.4] && inside.plates.map(\.height) == [10, 10])
        #expect(inside.plates.map(\.x) == [6.2, 49.8] && inside.plates.allSatisfy { $0.y == 20 && $0.turn == 0 })
        #expect(!under.bar.bent && !inside.bar.bent)
        #expect(inside.bar.from == .init(x: 3.4, y: 20) && near(inside.bar.to.x, 52.6) && inside.bar.to.y == 20)
        #expect(inside.bar.handle.y == 20)
        // Over the aim one more plate a side, inside the large one, and the bar bends: its ends drop by 1.2.
        #expect(over.plates.count == 4)
        #expect(over.plates.map(\.x) == [6.2, 10.5, 49.8, 45.5])
        #expect(zip(over.plates.map(\.y), [21.127, 20.927, 21.127, 20.927]).allSatisfy { near($0, $1, 0.001) })
        #expect(zip(over.plates.map(\.turn), [-4.8, -4.8, 4.8, 4.8]).allSatisfy { near($0, $1, 1e-9) })
        #expect(over.plates.map(\.width) == [4.4, 2.6, 4.4, 2.6] && over.plates.map(\.height) == [10, 6, 10, 6])
        #expect(over.bar.bent && near(over.bar.from.y, 21.2) && near(over.bar.handle.y, 18.8))
        #expect(near(over.bar.to.y, 21.2) && over.bar.handle.x == 28)
        // The hands ride the bar.
        #expect(inside.hands.map(\.centre) == [.init(x: 14.5, y: 20), .init(x: 41.5, y: 20)])
        #expect(inside.hands.allSatisfy { $0.radius == 2.1 } && near(over.hands[0].centre.y, 19.34))
    }

    /// With under 7 days of Load there is no aim: lilac, open eyes, collars only, no lines and no fill.
    @Test func noAimIsLilacWithCollarsOnly() {
        for load in [2.1, 6.3, 13.0, 20.0] {
            let lifter = cell(load, from: nil, to: nil)
            #expect(lifter.state == .today(nil) && lifter.eyes == .open)
            #expect(lifter.lines.isEmpty && lifter.fillFrom == nil && !lifter.bar.bent)
            #expect(lifter.plates.map(\.width) == [2.4, 2.4] && lifter.plates.map(\.height) == [5.2, 5.2])
            // A collar is narrower than two round corners.
            #expect(lifter.plates.allSatisfy { $0.corner == 1.2 })
            for choice in LoadColour.allCases {
                #expect(lifter.paint(choice, on: .card(.night)).body == CellLook.lilac)
            }
            #expect(!lifter.sweats(width: 96))
        }
        // No top of the scale to measure the aim on.
        #expect(cell(9, top: 0).state == .today(nil))
    }

    /// An old score keeps its number, in Tor's dim body. It has no fill and no lines.
    @Test func anOldScoreHasNoFillAndNoLines() {
        for load in [4.2, 12.6, 17.3] {
            let old = cell(load, loadDay: yesterday)
            #expect(old.state == .old && old.number == String(format: "%.1f", load))
            #expect(old.eyes == .shut && old.lines.isEmpty && old.fillFrom == nil && !old.bar.bent)
            #expect(old.plates.map(\.height) == [5.2, 5.2])
            #expect(LoadColour.allCases.allSatisfy { old.paint($0, on: .card(.soft)) == .old(on: .card(.soft)) })
        }
    }

    @Test func noScoreIsTwoDashesWithCollarsOnly() {
        for none in [cell(nil), LoadCell(BodyFace(nil, at: noon, timeZone: utc))] {
            #expect(none.state == .noScore && none.number == "--")
            #expect(none.eyes == .shut && none.lines.isEmpty && none.fillFrom == nil)
            #expect(none.plates.map(\.height) == [5.2, 5.2] && none.plates.count == 2)
            #expect(none.paint(on: .light).dashed && none.paint(on: .card(.night)).body == CellLook.dimBody)
        }
    }

    /// Its colour inside the aim, a pale tint of it under, red over, whatever the choice.
    @Test func theChoiceColoursInsideAndUnderOnly() {
        for choice in LoadColour.allCases {
            let ground = CellGround.card(.sunshine)
            let (under, inside, over) = (cell(4.2).paint(choice, on: ground), cell(12.6).paint(choice, on: ground),
                cell(17.3).paint(choice, on: ground))
            #expect(under.body == choice.colour && under.pale == choice.pale)
            #expect(inside.body == choice.colour && under == inside)
            #expect(over.body == CellLook.red && over.pale == CellLook.red)
            // The pale cell under its aim keeps its line on every card.
            #expect(ScoreCard.allCases.allSatisfy { cell(4.2).paint(choice, on: .card($0)).line == $0.line })
        }
        #expect(cell(12.6).paint(on: .light).body == LoadColour.grape.colour)
        #expect(cell(4.2).paint(.grape, on: .card(.violet)).edge == CellLook.lightLine)
    }

    /// An aim that starts at 0, as on a Rest day, has no under: the cell has its colour from the first minute.
    @Test func anAimThatStartsAtZeroHasNoUnder() {
        for load in [0.0, 0.4, 2.7, 5.5] {
            let lifter = cell(load, from: 0, to: 5.5)
            #expect(lifter.state == .today(.inside) && lifter.fillFrom == nil && lifter.eyes == .happy)
            #expect(lifter.lines.count == 4)
        }
        #expect(cell(5.6, from: 0, to: 5.5).state == .today(.over))
        // With no low end the range starts at nothing, as the words "under 8" do.
        #expect(cell(0, from: nil, to: 8).state == .today(.inside))
        #expect(cell(8.1, from: nil, to: 8).state == .today(.over))
    }

    /// An aim near the bottom of the scale and one near its top: the fill is measured against the aim's low end, and
    /// the lines stay where they are.
    @Test(arguments: [
        (1.9, 5.5, 8.0, LoadCell.Aim.under, 47.2982), (5.2, 5.5, 8.0, .under, 35.6582), (6.0, 5.5, 8.0, .inside, nil),
        (9.4, 5.5, 8.0, .over, nil), (0.5, 0.5, 2.0, .inside, nil), (0.2, 0.5, 2.0, .under, 46.24),
        (14.0, 16.5, 19.5, .under, 37.5394), (5.8, 16.5, 19.5, .under, 47.1806), (18.0, 16.5, 19.5, .inside, nil),
        (20.9, 16.5, 19.5, .over, nil), (20.5, 20.0, 21.0, .inside, nil), (21.0, 20.0, 21.0, .inside, nil),
        (19.0, 20.0, 21.0, .under, 35.57),
    ] as [(Double, Double, Double, LoadCell.Aim, Double?)])
    func anAimNearTheBottomAndNearTheTop(load: Double, from: Double, to: Double, aim: LoadCell.Aim, fill: Double?) {
        let lifter = cell(load, from: from, to: to)
        #expect(lifter.state == .today(aim))
        if let fill { #expect(near(lifter.fillFrom, fill)) } else { #expect(lifter.fillFrom == nil) }
        #expect(lifter.lines == cell(12.6).lines)
        // The fill never passes the lower lines, and never leaves the foot.
        if let level = lifter.fillFrom { #expect(level > LoadCell.lowLines && level <= CellBox.foot) }
    }

    /// A phone app from before Load ran to 21 sends no top, and its Load and aim run to 10.
    @Test func aPackOnTheOldScaleDrawsTheSame() {
        let old = cell(2, from: 5.5, to: 7, top: nil)
        let new = cell(4.2, from: 11.55, to: 14.7)
        #expect(old.number == "2.0" && old.state == new.state)
        #expect(near(old.fillFrom, new.fillFrom ?? 0, 0.1))
        #expect(cell(6, from: 5.5, to: 7, top: nil).state == .today(.inside))
    }

    /// An iPhone widget draws from its own face, and shows an old score as none.
    @Test func anIPhoneWidgetDrawsFromItsOwnFace() {
        var kept = WidgetRecord.Body(day: today, loadTop: 21)
        (kept.ready, kept.load, kept.band, kept.from, kept.to) = (72, 14.54, "Go", 11.5, 14.5)
        func widget(_ body: WidgetRecord.Body, days: Double = 0) -> LoadCell {
            LoadCell(WidgetFace(WidgetRecord(scores: true, body: body), at: noon + days * 86_400, timeZone: utc))
        }
        #expect(widget(kept) == cell(14.54) && widget(kept).state == .today(.inside))
        kept.load = 17.3
        #expect(widget(kept) == cell(17.3))
        kept.load = 4.2
        #expect(widget(kept) == cell(4.2) && near(widget(kept).fillFrom, 46.9148))
        #expect(widget(kept, days: 1) == cell(nil))
        // No band, so no aim.
        (kept.band, kept.from, kept.to) = (nil, nil, nil)
        #expect(widget(kept).state == .today(nil))
    }

    /// The body is Tor's outline with another start: his height and his width, and not his copy.
    @Test func theBodyIsTorsSiblingAndStaysInTheBox() {
        let body = LoadCell.outline
        #expect(body.count == 72 && body != Tor.outline())
        #expect(near(body[0].x, 54.63) && body[0].y == 28 && near(body[18].y, 54.46))
        #expect(body.allSatisfy { $0.x >= 0 && $0.x <= 56 && $0.y >= 0 && $0.y <= 56 })
        #expect(Tor.outline().allSatisfy { $0.x >= 0 && $0.x <= 56 && $0.y >= 0 && $0.y <= 56 })
        // Tor's own body is as it was.
        #expect(near(Tor.outline()[0].x, 28 + 26.2 + 1.1 * sin(0.6) + 0.6 * sin(1.2), 1e-9))
        #expect(near(Tor.outline(inset: 0.7)[0].x, Tor.outline()[0].x - 0.7, 1e-9))
    }

    /// Two lines a side across the wall, always at 29.0 and 34.6: from 1.2 outside the wall to 6.9 from the edge.
    @Test func theFourLinesAreFixedMarks() {
        let lines = LoadCell.fixedLines
        let drawn = [(1.201, 27.9, 5.699), (49.1, 27.9, 6.573), (2.71, 33.5, 4.19), (49.1, 33.5, 5.31)]
        #expect(lines.count == 4)
        for (line, (x, y, width)) in zip(lines, drawn) {
            #expect(near(line.x, x) && near(line.y, y, 1e-9) && near(line.width, width) && line.height == 2.2)
        }
        #expect(LoadCell.lineWidth == 2.2 && LoadCell.highLines == 29 && LoadCell.lowLines == 34.6)
        // Each is 4.2 to 6.6 long and crosses the wall.
        #expect(lines.allSatisfy { $0.width > 4.18 && $0.width <= 6.6 })
        let wall = LoadCell.wall(at: 29)
        #expect(near(wall.left, 2.401) && near(wall.right, 54.473))
        #expect(lines[0].x < wall.left && lines[0].x + lines[0].width > wall.left)
    }

    /// What the drawing script stops on: a line within 1 of a plate or of the widest number, two lines under 3 apart,
    /// and a line that leaves the box or the circle of the round watch part.
    @Test func theLinesStayClearOfThePlatesAndTheNumber() {
        let lowest = everyState.flatMap { state in corners(state).map { $0.y + 1.3 + 0.4 } }.max()!
        #expect(LoadCell.highLines - LoadCell.lineWidth / 2 - lowest >= 1)
        // The widest number, 20.0 at size 19, starts at 7.9.
        #expect(7.9 - (LoadCell.fixedLines[0].x + LoadCell.fixedLines[0].width) >= 1)
        #expect(LoadCell.fixedLines[1].x - (56 - 7.9) >= 1)
        #expect(LoadCell.lowLines - LoadCell.highLines - LoadCell.lineWidth >= 3)
        for line in LoadCell.fixedLines {
            #expect(line.x >= 0 && line.x + line.width <= 56)
            for x in [line.x, line.x + line.width] {
                for y in [line.y, line.y + line.height] { #expect(hypot(x - 28, y - 28) <= 28) }
            }
        }
    }

    /// The barbell fits the round watch part whole, with the dark line round it on Black, in every state.
    @Test func theBarbellStaysInTheCircle() {
        for state in everyState {
            let plates = corners(state).map { hypot($0.x - 28, $0.y - 28) + 1.3 }
            let end = hypot(state.bar.from.x - 28, state.bar.from.y - 28) + 1
            #expect(max(plates.max()!, end) + 0.4 <= 28)
            #expect(near(state.bar.from.x, 56 - state.bar.to.x, 1e-9) && state.bar.from.y == state.bar.to.y)
            // The plates are on the body, at its widest part.
            #expect(state.plates.allSatisfy { $0.x > LoadCell.wall(at: $0.y).left && $0.x < LoadCell.wall(at: $0.y).right })
        }
    }

    /// Over the aim a sweat drop falls. Under 44 wide it is left out.
    @Test func theSweatDropGoesUnder44Wide() {
        let over = cell(17.3)
        #expect(LoadCell.smallest == 44)
        #expect(over.sweats(width: 96) && over.sweats(width: 57) && over.sweats(width: 44))
        #expect(!over.sweats(width: 43.9) && !over.sweats(width: 22))
        for other in everyState where other.state != .today(.over) { #expect(!other.sweats(width: 96)) }
        // The drop is on the brow beside the right eye, inside the body.
        let drop = LoadCell.drop
        #expect(drop[0] == .init(x: 42.3, y: 8.4))
        #expect(near(drop.map(\.y).max()!, 15.4) && near(drop.map(\.x).min()!, 40.0) && near(drop.map(\.x).max()!, 44.6))
        #expect(drop.allSatisfy { hypot($0.x - 28, $0.y - 28) < 24.5 })
        #expect(LoadCell.outline.allSatisfy { hypot($0.x - 28, $0.y - 28) >= 24.5 })
    }

    /// Eyes shut tight: two corners that point at each other.
    @Test func theTightEyesPointAtEachOther() {
        #expect(LoadCell.tightEye(at: 21.5) == [.init(x: 19.5, y: 12.3), .init(x: 23.5, y: 14.5), .init(x: 19.5, y: 16.7)])
        #expect(LoadCell.tightEye(at: 34.5).map(\.x) == [36.5, 32.5, 36.5])
    }

    /// Load's number is 19, where Sleep and ATP have 22.
    @Test func theNumberIsSmallerThanTors() {
        #expect(LoadCell.numberSize == 19 && CellBox.numberSize == 22)
    }
}
