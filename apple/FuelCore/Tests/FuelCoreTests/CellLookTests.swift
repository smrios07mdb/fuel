import Foundation
import Testing

@testable import FuelCore

// The colours of the three cells and the two choices, held to the tables of `docs/three-cells.md`.

private func one(_ value: Double) -> Double { (value * 10).rounded() / 10 }

private let cells: [(String, CellColour, String, Double)] = [
    ("Sleep blue", CellLook.sleepBlue, "#8FB1FF", 8.7), ("Lime", CellLook.lime, "#C6F432", 14.4),
    ("Red", CellLook.red, "#FF3B52", 5.3), ("Lilac", CellLook.lilac, "#B5A1FF", 8.3),
    ("Sleep blue pale", CellLook.sleepBluePale, "#C9D9FF", 13.0), ("Lime pale", CellLook.limePale, "#ECFBB9", 16.7),
]

@Suite struct CellLookTests {
    /// The table "The cells": each colour, and how well the ink number reads on it.
    @Test func theCellsHaveTheColoursOfTheTable() {
        for (name, colour, text, reads) in cells {
            #expect(colour.text == text, "\(name)")
            #expect(one(colour.contrast(with: CellLook.ink)) == reads, "\(name)")
        }
        #expect(CellLook.ink.text == "#14102B" && CellLook.lightLine.text == "#F1ECFF")
        #expect(CellLook.dimBody.text == "#1B1638" && CellLook.dimLine.text == "#8C84B8")
        #expect(CellLook.dimDashes.text == "#C3BCE0")
    }

    /// Medium is half full of the good colour, and bad is red, on every cell.
    @Test func torIsLimeHalfLimeAndRed() {
        #expect(BodyFace.Band.allCases.map(CellLook.colour) == [CellLook.lime, CellLook.lime, CellLook.red])
        #expect(BodyFace.Band.allCases.map(CellLook.pale) == [nil, CellLook.limePale, nil])
        // The colour starts between the eyes and the number.
        #expect(CellLook.halfFrom == 23 && CellLook.halfFrom > CellBox.eyeHeight && CellLook.halfFrom < CellBox.baseline)
    }

    /// The table "Load's colour": the choice, its name, its colour, its pale tint and how the ink number reads on it.
    @Test(arguments: [
        ("grape", "Grape", "#BC5CFF", "#E8C8FF", 5.4), ("jade", "Jade", "#00B894", "#A8E7DB", 7.3),
        ("spring", "Spring green", "#3EE06A", "#BDF4CC", 10.6), ("sunny", "Sunny", "#FFD93D", "#FFF2BD", 13.4),
        ("turquoise", "Turquoise", "#22D3EE", "#B4F0F9", 10.2),
    ])
    func eachOfLoadsFiveColours(saved: String, name: String, colour: String, pale: String, reads: Double) throws {
        let choice = try #require(LoadColour(rawValue: saved))
        #expect(choice.name == name && choice.colour.text == colour && choice.pale.text == pale)
        #expect(one(choice.colour.contrast(with: CellLook.ink)) == reads)
        // Pale is 34 parts of the colour and 66 of white, and the number reads on it too.
        #expect(choice.pale.contrast(with: CellLook.ink) >= CellLook.reads)
    }

    /// The table "The card".
    @Test(arguments: [
        ("night", "Night blue", "#141B4D", "#FFFFFF", "#4B4180", "#F1ECFF", nil, nil),
        ("soft", "Soft light", "#F3EEFF", "#14102B", "#14102B", "#14102B", "#FFFFFF", "#14102B"),
        ("sunshine", "Sunshine", "#FFE680", "#14102B", "#14102B", "#14102B", "#FFFFFF", "#14102B"),
        ("violet", "Violet", "#5B2EFF", "#FFFFFF", "#14102B", "#14102B", "#FFFFFF", "#14102B"),
    ] as [(String, String, String, String, String, String, String?, String?)])
    func eachOfTheFourCards(
        saved: String, name: String, ground: String, text: String, edge: String, line: String, track: String?,
        aimEdge: String?
    ) throws {
        let card = try #require(ScoreCard(rawValue: saved))
        #expect(card.name == name && card.ground.text == ground && card.text.text == text)
        #expect(card.edge.text == edge && card.line.text == line)
        #expect(card.track?.text == track && card.aimEdge?.text == aimEdge)
        #expect(card.text.contrast(with: card.ground) >= CellLook.reads)
        #expect(card.dark == (saved == "night"))
    }

    @Test func theFaintColourOfAWidgetFollowsTheCard() {
        #expect(ScoreCard.allCases.map(\.faint.text) == ["#F1ECFF", "#5B2EFF", "#14102B", "#FFFFFF"])
        #expect(ScoreCard.allCases.map(\.faint.opacity) == [0.3, 0.38, 0.3, 0.6])
    }

    /// A new install has Grape on Night blue, and so has a choice saved by a version that had other words, or none.
    @Test func anOldSavedChoiceStillLoads() throws {
        #expect(LoadColour.first == .grape && ScoreCard.first == .night)
        for saved in [nil, "", "pink", "aqua", "candy", "Grape"] {
            #expect(LoadColour(saved: saved) == .grape && ScoreCard(saved: saved) == .night)
        }
        #expect(LoadColour.allCases.allSatisfy { LoadColour(saved: $0.rawValue) == $0 })
        #expect(ScoreCard.allCases.allSatisfy { ScoreCard(saved: $0.rawValue) == $0 })
        #expect(LoadColour.allCases.count == 5 && ScoreCard.allCases.count == 4)
        // Saved in the data as its word.
        #expect(try JSONEncoder().encode([LoadColour.spring]) == Data(#"["spring"]"#.utf8))
        #expect(try JSONDecoder().decode([ScoreCard].self, from: Data(#"["sunshine"]"#.utf8)) == [.sunshine])
    }

    @Test func coloursAreMeasuredAsTheDrawingScriptDoes() {
        #expect(abs(CellLook.lime.apart(from: CellLook.red) - 124.808) < 0.01)
        #expect(abs(CellLook.sleepBlue.apart(from: CellLook.sleepBluePale) - 26.699) < 0.01)
        #expect(abs(CellLook.ink.contrast(with: ScoreCard.violet.ground) - 2.88) < 0.01)
        #expect(CellColour(0x336699).parts == [51, 102, 153])
    }

    /// Every one of the 20 pairs has a line on its card. Where the line alone is not seen, on Violet, the cell is
    /// either far from the card or has the light edge.
    @Test func everyPairHasALineOnItsCard() {
        var pairs = 0
        for card in ScoreCard.allCases {
            for choice in LoadColour.allCases {
                pairs += 1
                let ground = CellGround.card(card)
                // Inside the aim, and the pale cell under it.
                for paint in [CellPaint(choice.colour, pale: choice.pale, on: ground)] {
                    let line = paint.line
                    #expect(line == card.line, "\(choice) on \(card)")
                    let seen = (line?.contrast(with: card.ground) ?? 0) >= CellLook.seen
                    let far = choice.colour.apart(from: card.ground) >= CellLook.edgeNear
                    let edged = (paint.edge?.contrast(with: card.ground) ?? 0) >= CellLook.seen
                    #expect(seen || far || edged, "\(choice) on \(card)")
                    #expect(paint.body == choice.colour && paint.pale == choice.pale && paint.ink == CellLook.ink)
                    #expect(!paint.dashed)
                }
            }
        }
        #expect(pairs == 20)
        // Sunny on Sunshine is the one pair near its card: there the ink line holds it apart.
        let near = ScoreCard.allCases.flatMap { card in
            LoadColour.allCases.filter { $0.colour.apart(from: card.ground) < 30 }.map { "\($0) on \(card)" }
        }
        #expect(near == ["sunny on sunshine"])
        #expect(CellLook.ink.contrast(with: ScoreCard.sunshine.ground) > 14)
    }

    /// On Violet a cell under 90 from the card gets the light edge: the blue Sleep, Grape and lilac. No other card has
    /// it.
    @Test func theLightEdgeIsOnlyRoundACellNearTheVioletCard() {
        let all = cells.filter { !$0.0.hasSuffix("pale") }.map(\.1) + LoadColour.allCases.map(\.colour)
        let edged = all.filter { ScoreCard.violet.lightEdge(round: $0) != nil }
        #expect(edged == [CellLook.sleepBlue, CellLook.lilac, LoadColour.grape.colour])
        #expect(edged.allSatisfy { ScoreCard.violet.lightEdge(round: $0) == CellLook.lightLine })
        for colour in all where !edged.contains(colour) {
            #expect(colour.apart(from: ScoreCard.violet.ground).rounded() >= 130)
        }
        for card in ScoreCard.allCases where card != .violet {
            #expect(all.allSatisfy { card.lightEdge(round: $0) == nil })
        }
        // The edge is seen on the card, where the ink line is not.
        #expect(CellLook.lightLine.contrast(with: ScoreCard.violet.ground) > 5.5)
        #expect(CellLook.edgeWidth == 1)
        let paint = CellPaint(LoadColour.grape.colour, pale: LoadColour.grape.pale, on: .card(.violet))
        #expect(paint.edge == CellLook.lightLine && paint.line == CellLook.ink)
        #expect(CellPaint(LoadColour.jade.colour, on: .card(.violet)).edge == nil)
    }

    /// Red still reads as over the aim: it is 30 or more from each of Load's colours and from each card. So are the
    /// blue and the lime, and lilac from each card. The pales are only ever part of a cell, in its line.
    @Test func redStaysApartFromEveryChoice() {
        for (name, fixed, _, _) in cells where !name.hasSuffix("pale") {
            for card in ScoreCard.allCases { #expect(fixed.apart(from: card.ground) >= 30, "\(name) on \(card)") }
            guard fixed != CellLook.lilac else { continue }
            for choice in LoadColour.allCases { #expect(fixed.apart(from: choice.colour) >= 30, "\(name), \(choice)") }
        }
        // Two of Load's choices are 20 or more apart.
        for (i, a) in LoadColour.allCases.enumerated() {
            for b in LoadColour.allCases.dropFirst(i + 1) { #expect(a.colour.apart(from: b.colour) >= 20) }
        }
    }

    /// The line of a cell: the card's on a card, ink on the watch's Light, none on Black. The nightcap is white, so
    /// its own line stays ink on Night blue.
    @Test func theLineFollowsTheGround() {
        let blue = CellLook.sleepBlue
        #expect(CellPaint(blue, on: .card(.night)).line == CellLook.lightLine)
        #expect(CellPaint(blue, on: .card(.night)).capLine == CellLook.ink)
        #expect(CellPaint(blue, on: .card(.night)).fistLine == CellLook.lightLine)
        #expect(CellPaint(blue, on: .card(.night)).fist == blue && CellPaint.old(on: .light).fist == CellLook.dimBody)
        #expect(CellPaint(blue, on: .card(.soft)).line == CellLook.ink)
        #expect(CellPaint(blue, on: .light).line == CellLook.ink && CellPaint(blue, on: .light).barCase == nil)
        let black = CellPaint(blue, on: .black)
        #expect(black.line == nil && black.capLine == nil && black.cap == .white)
        // On Black the bar is white, with a dark line where it crosses the body.
        #expect(black.bar == .white && black.barCase == CellLook.ink && black.ink == CellLook.ink)
    }

    /// An old score is the same on every card and for every choice. No score is white with a dashed ink line on a
    /// light ground, and the dim body on Night blue, as on Black.
    @Test func anOldScoreAndNoScoreNeedNoColour() {
        let grounds: [CellGround] = ScoreCard.allCases.map(CellGround.card) + [.light, .black]
        for ground in grounds {
            let old = CellPaint.old(on: ground)
            #expect(old.body == CellLook.dimBody && old.pale == old.body && old.cap == old.body)
            #expect(old.line == CellLook.dimLine && old.ink == CellLook.dimLine && old.capLine == CellLook.dimLine)
            #expect(!old.dashed && old.edge == nil && old.barCase == nil)

            let none = CellPaint.noScore(on: ground)
            let dark = ground == .black || ground == .card(.night)
            #expect(none.dashed && none.edge == nil)
            #expect(none.body == (dark ? CellLook.dimBody : .white) && none.cap == none.body)
            #expect(none.line == (dark ? CellLook.dimLine : CellLook.ink) && none.capLine == none.line)
            #expect(none.ink == (dark ? CellLook.dimDashes : CellLook.ink))
        }
    }

    /// In one colour the body is at 36%, what is not filled of Load at 16%, and the rest is white. Neither choice
    /// shows.
    @Test func oneColourKeepsOnlyHowSolidItIs() {
        let all = LoadColour.allCases.map { CellPaint($0.colour, pale: $0.pale, on: .tint) }
        #expect(Set(all.map(\.body)).count == 1)
        let paint = all[0]
        #expect(paint.body == CellColour(0xFFFFFF, opacity: 0.36) && paint.pale == CellColour(0xFFFFFF, opacity: 0.16))
        #expect(paint.ink == .white && paint.line == nil && paint.capLine == nil && paint.edge == nil)
        #expect(paint.bar.hex == 0xFFFFFF && paint.barCase?.hex == 0 && paint.fist == .white)
        #expect(CellPaint.old(on: .tint).body.opacity == 0.22 && CellPaint.noScore(on: .tint).body.opacity == 0.22)
    }
}

@Suite struct SleepStepsTests {
    /// Good is 67 and up, medium 34 to 66, bad 33 and under, and 75 adds the sparks. `scores.json` has them.
    @Test func theStepsAreInScoresJson() throws {
        let steps = try #require(try ScoreSettings.bundled().sleep.steps)
        #expect(steps == ScoreSettings.Sleep.Steps(good: 67, medium: 34, sparks: 75))
        #expect(steps == .first && ScoreSettings.Sleep.Steps.bundled == steps)
    }

    /// A settings file from before the steps still loads, with every other number as it was.
    @Test func oldSettingsStillLoad() throws {
        let url = URL(filePath: #filePath).appending(path: "../../../Sources/FuelCore/scores.json").standardized
        var all = try #require(try JSONSerialization.jsonObject(with: Data(contentsOf: url)) as? [String: Any])
        var sleep = try #require(all["sleep"] as? [String: Any])
        #expect(sleep.removeValue(forKey: "steps") != nil)
        sleep.removeValue(forKey: "stepsNote")
        all["sleep"] = sleep
        let old = try JSONDecoder().decode(ScoreSettings.self, from: JSONSerialization.data(withJSONObject: all))
        #expect(old.sleep.steps == nil && old.sleep.colourSteps == .first)
        var now = try ScoreSettings.bundled()
        now.sleep.steps = nil
        #expect(old == now)
    }
}
