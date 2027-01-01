// Draws the three cells from the app's own shapes and colours in apple/FuelCore, as SVG, for built.sh beside it. It prints one
// JSON line for each drawing: what it shows, and the drawing. Made-up numbers only.
import Foundation

@testable import FuelCore

private let utc = TimeZone(identifier: "UTC")!
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let (today, yesterday) = ("2030-01-01", "2029-12-31")
private typealias Point = Tor.Point

private func css(_ colour: CellColour) -> String {
    let p = colour.parts.map { Int($0) }
    return colour.opacity < 1 ? "rgba(\(p[0]),\(p[1]),\(p[2]),\(colour.opacity))" : colour.text
}
private func n(_ value: Double) -> String { String(format: "%.3f", value) }
private func closed(_ points: [Point]) -> String {
    "M" + points.map { "\(n($0.x)) \(n($0.y))" }.joined(separator: "L") + "Z"
}
private func open(_ points: [Point]) -> String { "M" + points.map { "\(n($0.x)) \(n($0.y))" }.joined(separator: "L") }
private let fixed = "vector-effect=\"non-scaling-stroke\""
private func stroke(_ colour: CellColour?, _ width: Double, scaled: Bool = false, dash: Bool = false) -> String {
    guard let colour else { return "" }
    return " stroke=\"\(css(colour))\" stroke-width=\"\(n(width))\" stroke-linejoin=\"round\" stroke-linecap=\"round\""
        + (dash ? " stroke-dasharray=\"4 4\"" : "") + (scaled ? "" : " \(fixed)")
}
private func circle(_ x: Double, _ y: Double, _ r: Double, _ fill: CellColour?, _ more: String = "") -> String {
    "<circle cx=\"\(n(x))\" cy=\"\(n(y))\" r=\"\(n(r))\" fill=\"\(fill.map(css) ?? "none")\"\(more)/>"
}
private func path(_ d: String, _ fill: CellColour?, _ more: String = "") -> String {
    "<path d=\"\(d)\" fill=\"\(fill.map(css) ?? "none")\"\(more)/>"
}
nonisolated(unsafe) private var keys = 0

/// The body in its line. `fillFrom`: pale above it and the body's colour from there down. The two never overlap.
private func body(_ outline: [Point], _ paint: CellPaint, line: Double, fillFrom: Double? = nil) -> String {
    let d = closed(outline)
    var out = ""
    // Under the body and its line, so that it shows only outside them.
    if let edge = paint.edge { out += path(d, nil, stroke(edge, line + 2 * CellLook.edgeWidth)) }
    if let fillFrom {
        keys += 1
        out += "<defs><clipPath id=\"b\(keys)\"><path d=\"\(d)\"/></clipPath></defs><g clip-path=\"url(#b\(keys))\">"
        // The pale part ends where the fill starts. In one colour both are see-through, and one over the other would be
        // more solid than the body.
        out += "<rect x=\"-10\" y=\"-10\" width=\"76\" height=\"\(n(fillFrom + 10))\" fill=\"\(css(paint.pale))\"/>"
        out += "<rect x=\"-10\" y=\"\(n(fillFrom))\" width=\"76\" height=\"80\" fill=\"\(css(paint.body))\"/></g>"
    } else {
        out += path(d, paint.body)
    }
    return out + path(d, nil, stroke(paint.line, line, dash: paint.dashed))
}

private func number(_ text: String, _ size: Double, _ paint: CellPaint, baseline: Double = CellBox.baseline) -> String {
    "<text x=\"28\" y=\"\(n(baseline))\" text-anchor=\"middle\" style=\"font-family:'Bricolage Grotesque';"
        + "font-weight:800;font-size:\(n(size))px\" fill=\"\(css(paint.ink))\">\(text)</text>"
}

/// The lower half of a circle, and the lid across the top of it.
private func underLid(_ x: Double, _ y: Double, _ r: Double) -> String { "M\(n(x - r)) \(n(y))A\(r) \(r) 0 0 0 \(n(x + r)) \(n(y))Z" }
private func lid(_ x: Double, _ y: Double, _ width: Double, _ paint: CellPaint) -> String {
    path("M\(n(x - LidEye.lidReach)) \(n(y))h\(n(2 * LidEye.lidReach))", nil, stroke(paint.ink, width, scaled: true))
}

/// Tor's eyes, as apple/Widget/TorPart.swift draws them.
private func eye(_ kind: Tor.Eyes, _ x: Double, _ paint: CellPaint, tint: Bool, y: Double = CellBox.eyeHeight) -> String {
    switch kind {
    case .open:
        return circle(x, y, 2.5, paint.ink) + (tint ? "" : circle(x + 0.9, y - 0.9, 0.8, .white))
    case .half:
        let sizes = LidEye.tor
        return path(underLid(x, y, LidEye.radius), paint.ink) + circle(x + sizes.glintAt.x, y + sizes.glintAt.y, sizes.glint, .white)
            + lid(x, y, sizes.lid, paint)
    case .down:
        return circle(x, y, DownEye.radius, tint ? nil : .white, stroke(paint.ink, DownEye.line, scaled: true))
            + circle(x, y + DownEye.pupilDrop, DownEye.pupil, paint.ink)
            + path(open(DownEye.bag(x: x, y: y)), nil, stroke(paint.ink, DownEye.bagWidth, scaled: true))
    case .shut:
        return path("M\(n(x - 2.6)) \(n(y - 0.4))Q\(n(x)) \(n(y + 2.4)) \(n(x + 2.6)) \(n(y - 0.4))", nil, stroke(paint.ink, 1.5, scaled: true))
    case .happy:
        return path("M\(n(x - 2.6)) \(n(y + 1))Q\(n(x)) \(n(y - 2.4)) \(n(x + 2.6)) \(n(y + 1))", nil, stroke(paint.ink, 1.6, scaled: true))
    }
}

private func sleep(_ cell: SleepCell, _ ground: CellGround, line: Double) -> String {
    let paint = cell.paint(on: ground)
    var out = body(SleepCell.outline, paint, line: line, fillFrom: cell.fillFrom)
    let cap = stroke(paint.capLine, line)
    out += path(closed(SleepCell.capCloth), paint.cap, cap) + path(closed(SleepCell.capBand), paint.cap, cap)
    out += circle(SleepCell.capBobble.centre.x, SleepCell.capBobble.centre.y, SleepCell.capBobble.radius, paint.cap, cap)
    for x in CellBox.eyes {
        switch cell.eyes {
        case .shut: out += eye(.shut, x, paint, tint: ground == .tint)
        case .half:
            let (y, sizes) = (CellBox.eyeHeight, LidEye.sleep)
            out += path(underLid(x, y, LidEye.radius), ground == .tint ? nil : .white, stroke(paint.ink, sizes.line, scaled: true))
            out += path(underLid(x, y + sizes.pupilDrop, sizes.pupil), paint.ink) + lid(x, y, sizes.lid, paint)
        case .awake:
            let awake = SleepCell.awakeEye
            out += circle(x, CellBox.eyeHeight, awake.radius, ground == .tint ? nil : .white, stroke(paint.ink, awake.line, scaled: true))
            out += circle(x, CellBox.eyeHeight, awake.pupil, paint.ink)
            out += path(open(SleepCell.bag(under: x)), nil, stroke(paint.ink, 1, scaled: true))
        }
    }
    if cell.sparks { out += SleepCell.sparkShapes.map { path(closed($0), paint.ink) }.joined() }
    return out + number(cell.number, cell.numberSize, paint)
}

private func load(_ cell: LoadCell, _ choice: LoadColour, _ ground: CellGround, line: Double, width: Double) -> String {
    let paint = cell.paint(choice, on: ground)
    var out = body(LoadCell.outline, paint, line: line, fillFrom: cell.fillFrom)
    for mark in cell.lines {
        out += "<rect x=\"\(n(mark.x))\" y=\"\(n(mark.y))\" width=\"\(n(mark.width))\" height=\"\(n(mark.height))\" rx=\".5\" fill=\"\(css(paint.ink))\"/>"
    }
    for x in CellBox.eyes {
        switch cell.eyes {
        case .open: out += eye(.open, x, paint, tint: ground == .tint)
        case .happy: out += eye(.happy, x, paint, tint: ground == .tint)
        case .shut: out += eye(.shut, x, paint, tint: ground == .tint)
        case .tight:
            let d = open(LoadCell.tightEye(at: x))
            if ground == .tint { out += path(d, nil, stroke(paint.barCase, 3.6, scaled: true)) }
            out += path(d, nil, stroke(paint.ink, 1.6, scaled: true))
        }
    }
    let bar = cell.bar
    let d = "M\(n(bar.from.x)) \(n(bar.from.y))Q\(n(bar.handle.x)) \(n(bar.handle.y)) \(n(bar.to.x)) \(n(bar.to.y))"
    out += path(d, nil, stroke(paint.barCase, LoadCell.barCaseWidth, scaled: true))
    out += path(d, nil, stroke(paint.bar, LoadCell.barWidth, scaled: true))
    for plate in cell.plates {
        out += "<rect x=\"\(n(plate.x - plate.width / 2))\" y=\"\(n(plate.y - plate.height / 2))\" width=\"\(n(plate.width))\" "
            + "height=\"\(n(plate.height))\" rx=\"\(n(plate.corner))\" fill=\"\(css(paint.bar))\"\(stroke(paint.barCase, LoadCell.plateCaseWidth, scaled: true)) "
            + "transform=\"rotate(\(n(plate.turn)) \(n(plate.x)) \(n(plate.y)))\"/>"
    }
    for hand in cell.hands {
        out += circle(hand.centre.x, hand.centre.y, hand.radius, paint.fist, stroke(paint.fistLine, LoadCell.fistLineWidth, scaled: true))
    }
    if cell.sweats(width: width) {
        out += path(closed(LoadCell.drop), .white, stroke(ground == .tint ? CellColour(0, opacity: 0.6) : paint.ink, 1, scaled: true))
    }
    return out + number(cell.number, LoadCell.numberSize, paint)
}

/// Tor's body as it is, in the cells' colours, with his arms where the place has room.
private func tor(_ tor: Tor, _ place: Tor.Place, _ ground: CellGround, line: Double) -> String {
    guard case .today(let band?) = tor.state else { return "" }
    let paint = CellPaint(CellLook.colour(band), pale: CellLook.pale(band), on: ground)
    var out = ""
    if let pose = tor.pose(at: place) {
        let pen = stroke(paint.line ?? paint.body, line)
        for arm in [pose.arm, pose.arm.mirrored] {
            out += path("M\(n(arm.from.x)) \(n(arm.from.y))C\(n(arm.handle1.x)) \(n(arm.handle1.y)) \(n(arm.handle2.x)) \(n(arm.handle2.y)) \(n(arm.to.x)) \(n(arm.to.y))", nil, pen)
        }
        for arm in [pose.arm, pose.arm.mirrored] { out += circle(arm.fist.x, arm.fist.y, Tor.fist, paint.body, pen) }
    }
    out += body(tor.body, paint, line: line, fillFrom: tor.fillFrom)
    out += CellBox.eyes.map { eye(tor.eyes, $0, paint, tint: ground == .tint, y: tor.eyeHeight) }.joined()
    return out + number(tor.number, tor.numberSize, paint, baseline: tor.baseline)
}

private func ground(_ name: String) -> CellGround {
    switch name {
    case "light": .light
    case "black": .black
    case "tint": .tint
    default: .card(ScoreCard(saved: name))
    }
}

private func face(sleep: Double? = nil, load: Double? = nil, aim: (Double, Double)? = nil, old: Bool = false) -> BodyFace {
    var body = PackBody(day: today)
    let day = old ? yesterday : today
    body.sleep = sleep.map { .init(day: day, value: $0) }
    body.load = load.map { .init(day: day, value: $0) }
    body.loadTop = 21
    body.ready = .init(day: today, value: 72, band: "Go", from: aim?.0, to: aim?.1)
    return BodyFace(body, at: noon, timeZone: utc)
}

private func widgetTor(_ value: Double, _ band: String) -> Tor {
    var body = WidgetRecord.Body(day: today, loadTop: 21)
    (body.ready, body.band, body.load, body.from, body.to) = (value, band, 4.2, 11.5, 14.5)
    return Tor(WidgetFace(WidgetRecord(scores: true, body: body, food: nil), at: noon, timeZone: utc), arms: true)
}

private func say(_ what: [String: Any], _ drawing: String) {
    var what = what
    what["svg"] = drawing
    let data = try! JSONSerialization.data(withJSONObject: what, options: [.sortedKeys])
    print(String(decoding: data, as: UTF8.self))
}

private let grounds = ["light", "black", "tint"] + ScoreCard.allCases.map(\.rawValue)
private let places: [(String, Tor.Place)] = [("today", .today), ("largeWidget", .largeWidget), ("watchBody", .watchBody), ("lockScreen", .lockScreen)]

@main enum Built {
    static func main() {
        for width in [96.0, 76, 57] {
            let line = width > 70 ? 2.0 : 1.7
            for name in grounds {
                for (score, old) in [(100.0, false), (84, false), (70, false), (48, false), (20, false), (84, true)] as [(Double, Bool)] {
                    let cell = SleepCell(face(sleep: score, old: old))
                    say(["cell": "sleep", "value": score, "old": old, "ground": name, "px": width], sleep(cell, ground(name), line: line))
                }
                say(["cell": "sleep", "ground": name, "px": width, "old": false], sleep(SleepCell(face()), ground(name), line: line))
            }
        }
        let aims: [(Double, Double)?] = [(11.5, 14.5), nil, (0, 5.5), (16.5, 19.5)]
        let loads = [0.4, 2.7, 4.2, 5.8, 6.3, 6.9, 9.2, 11.2, 12.6, 14.0, 17.3, 18.0, 20.0, 20.9]
        for width in [96.0, 76, 57, 43] {
            let line = width > 70 ? 2.0 : 1.7
            for name in grounds {
                for choice in LoadColour.allCases where choice == .first || (width == 76 && ScoreCard(rawValue: name) != nil) {
                    for aim in aims {
                        for value in loads {
                            for old in [false, true] where !old || (aim?.0 == 11.5 && value == 9.2) {
                                let cell = LoadCell(face(load: value, aim: aim, old: old))
                                var what: [String: Any] = ["cell": "load", "value": value, "old": old, "ground": name, "px": width, "choice": choice.rawValue]
                                if let aim { what["aim"] = [aim.0, aim.1] }
                                say(what, load(cell, choice, ground(name), line: line, width: width))
                            }
                        }
                    }
                    say(
                        ["cell": "load", "ground": name, "px": width, "old": false, "choice": choice.rawValue, "aim": [11.5, 14.5]],
                        load(LoadCell(face()), choice, ground(name), line: line, width: width))
                }
            }
        }
        for (place, at) in places {
            for width in [104.0, 96, 76, 57] {
                for name in grounds where name != "black" && name != "tint" {
                    for (band, value) in [("Go", 72.0), ("Ease off", 48), ("Rest", 12)] {
                        let drawing = tor(widgetTor(value, band), at, ground(name), line: width > 70 ? 2 : 1.7)
                        say(["cell": "tor", "value": value, "band": band, "ground": name, "px": width, "place": place], drawing)
                    }
                }
            }
        }
    }
}
