import FuelCore
import SwiftUI
import WidgetKit

// Sleep as a cell asleep and Load as a cell with a barbell (`docs/three-cells.md`), drawn from the shapes and colours
// of FuelCore. Each is two canvases: the body, which takes the tint where a widget is drawn in one colour, and all
// that is on it, which is white there.

/// A drawing in the box of 56, with room round it for a line on the edge of the body. `draw` gets the size of a point
/// in the box, so that a line can keep its width at every size.
struct BoxCanvas: View {
    private static let room = 3.0
    let draw: (GraphicsContext, _ point: Double) -> Void

    var body: some View {
        Canvas { context, size in
            var context = context
            let unit = (min(size.width, size.height) - 2 * Self.room) / CellBox.box
            context.translateBy(x: Self.room, y: Self.room)
            context.scaleBy(x: unit, y: unit)
            draw(context, 1 / unit)
        }
        .padding(-Self.room)
    }
}

extension GraphicsContext {
    /// The inside of a body. With `fillFrom` it is pale above that height and has its colour from there down: the two
    /// never lie over each other.
    func cellFill(_ outline: Path, body: Color, pale: Color, fillFrom: Double?) {
        guard let fillFrom else { return fill(outline, with: .color(body)) }
        var inside = self
        inside.clip(to: outline)
        inside.fill(Path(CGRect(x: -10, y: -10, width: 76, height: fillFrom + 10)), with: .color(pale))
        inside.fill(Path(CGRect(x: -10, y: fillFrom, width: 76, height: 80)), with: .color(body))
    }

    /// The body of a cell in its line.
    fileprivate func cellBody(
        _ outline: Path, _ paint: CellPaint, line: Double, point: Double, fillFrom: Double? = nil
    ) {
        // Under the body and its line, so that it shows only outside them.
        if let edge = paint.edge {
            stroke(
                outline, with: .color(Color(edge)),
                style: StrokeStyle(lineWidth: line + 2 * CellLook.edgeWidth * point, lineJoin: .round))
        }
        cellFill(outline, body: Color(paint.body), pale: Color(paint.pale), fillFrom: fillFrom)
        if let colour = paint.line {
            stroke(
                outline, with: .color(Color(colour)),
                style: StrokeStyle(
                    lineWidth: line, lineCap: .round, lineJoin: .round, dash: paint.dashed ? [2 * line, 2 * line] : []))
        }
    }

    /// The number of a cell, in the middle of the box.
    fileprivate func cellNumber(_ text: String, size: Double, colour: Color) {
        // The two dashes of no score stay two at the size of the Lock Screen.
        let spaced = text == BodyFace.Dial.unknown.text ? Text(text).display(size).kerning(1.2) : Text(text).display(size)
        let resolved = resolve(spaced.foregroundStyle(colour))
        let room = resolved.measure(in: CGSize(width: 2 * CellBox.box, height: CellBox.box))
        let origin = CGPoint(x: (CellBox.box - room.width) / 2, y: CellBox.baseline - resolved.firstBaseline(in: room))
        draw(resolved, in: CGRect(origin: origin, size: room))
    }
}

/// Sleep: a bean in its nightcap, in the colour of the score, with the score inside. Half full on a medium night.
struct SleepCellPart: View {
    let cell: SleepCell
    let ground: CellGround
    /// The width of the line round the body and the cap, in points.
    var line = 2.0

    var body: some View {
        let paint = cell.paint(on: ground)
        ZStack {
            BoxCanvas { context, point in
                context.cellBody(
                    Path(corners: SleepCell.outline), paint, line: line * point, point: point, fillFrom: cell.fillFrom)
            }
            .widgetAccentable()
            BoxCanvas { context, point in
                cap(context, paint, line: line * point)
                face(context, paint)
                context.cellNumber(cell.number, size: cell.numberSize, colour: Color(paint.ink))
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }

    /// The cloth, then the band, then the bobble. Where the cap is see-through, its three parts are one layer, so that
    /// they are no more solid where they meet.
    private func cap(_ context: GraphicsContext, _ paint: CellPaint, line: Double) {
        var layer = context
        layer.opacity = paint.cap.opacity
        layer.drawLayer { context in
            let fill = Color(hex: paint.cap.hex)
            let parts = [
                Path(corners: SleepCell.capCloth), Path(corners: SleepCell.capBand),
                .disc(SleepCell.capBobble.centre, SleepCell.capBobble.radius),
            ]
            for part in parts {
                context.fill(part, with: .color(fill))
                if let colour = paint.capLine {
                    context.stroke(
                        part, with: .color(Color(colour)),
                        style: StrokeStyle(lineWidth: line, lineCap: .round, lineJoin: .round))
                }
            }
        }
    }

    private func face(_ context: GraphicsContext, _ paint: CellPaint) {
        let ink = Color(paint.ink)
        for x in CellBox.eyes {
            switch cell.eyes {
            case .shut: context.eye(.shut, at: x, ink: ink)
            case .half: heavyLidded(context, at: x, ink: ink)
            case .awake:
                let (eye, y) = (SleepCell.awakeEye, CellBox.eyeHeight)
                // In one colour a white eye would hide its own line.
                if ground != .tint { context.fill(.disc(x, y, eye.radius), with: .color(.white)) }
                context.stroke(.disc(x, y, eye.radius), with: .color(ink), lineWidth: eye.line)
                context.fill(.disc(x, y, eye.pupil), with: .color(ink))
                context.stroke(
                    Path(corners: SleepCell.bag(under: x), closed: false), with: .color(ink),
                    style: StrokeStyle(lineWidth: 1, lineCap: .round, lineJoin: .round))
            }
        }
        if cell.sparks {
            for spark in SleepCell.sparkShapes { context.fill(Path(corners: spark), with: .color(ink)) }
        }
    }

    /// The eye of a medium night: white, half covered by a heavy lid that cuts the pupil.
    private func heavyLidded(_ context: GraphicsContext, at x: Double, ink: Color) {
        let (y, sizes) = (CellBox.eyeHeight, LidEye.sleep)
        let eye = Path.underLid(x, y, LidEye.radius)
        // In one colour a white eye would hide its own line.
        if ground != .tint { context.fill(eye, with: .color(.white)) }
        context.stroke(eye, with: .color(ink), style: StrokeStyle(lineWidth: sizes.line, lineJoin: .round))
        context.fill(.underLid(x, y + sizes.pupilDrop, sizes.pupil), with: .color(ink))
        context.lid(at: x, y, width: sizes.lid, ink: ink)
    }
}

/// Load: a cell like Tor with a barbell across its chest, with the Load inside. Under the aim it fills from the foot.
/// The plates, the eyes and the bar say under, inside and over the aim too, so it is said in one colour as well.
struct LoadCellPart: View {
    let cell: LoadCell
    var choice = LoadColour.first
    let ground: CellGround
    /// The width of the line round the body, in points.
    var line = 2.0

    /// In one colour a dark line is a gap, cut out of what is under it.
    private var cuts: Bool { ground == .tint }

    var body: some View {
        let paint = cell.paint(choice, on: ground)
        ZStack {
            BoxCanvas { context, point in
                context.cellBody(
                    Path(corners: LoadCell.outline), paint, line: line * point, point: point, fillFrom: cell.fillFrom)
                if cuts { barbell(context, paint, width: CellBox.box / point, drawn: false) }
            }
            .widgetAccentable()
            BoxCanvas { context, point in
                for mark in cell.lines {
                    let box = CGRect(x: mark.x, y: mark.y, width: mark.width, height: mark.height)
                    context.fill(Path(roundedRect: box, cornerRadius: 0.5), with: .color(Color(paint.ink)))
                }
                barbell(context, paint, width: CellBox.box / point, drawn: true)
                context.cellNumber(cell.number, size: LoadCell.numberSize, colour: Color(paint.ink))
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }

    /// A darker line under a part: its colour, or in one colour as much of a gap.
    private func dark(_ context: GraphicsContext, _ path: Path, _ colour: CellColour?, _ width: Double) {
        guard let colour else { return }
        var under = context
        if cuts { under.blendMode = .destinationOut }
        under.stroke(
            path, with: .color(cuts ? .white.opacity(colour.opacity) : Color(colour)),
            style: StrokeStyle(lineWidth: width, lineCap: .round, lineJoin: .round))
    }

    /// The eyes, the bar, the plates, the hands and the sweat drop. With `drawn` false only their darker lines, which
    /// in one colour are cut out of the body too.
    private func barbell(_ context: GraphicsContext, _ paint: CellPaint, width: Double, drawn: Bool) {
        let ink = Color(paint.ink)
        for x in CellBox.eyes {
            switch cell.eyes {
            case .open: if drawn { context.eye(.open, at: x, ink: ink) }
            case .happy: if drawn { context.eye(.happy, at: x, ink: ink) }
            case .shut: if drawn { context.eye(.shut, at: x, ink: ink) }
            case .tight:
                let eye = Path(corners: LoadCell.tightEye(at: x), closed: false)
                if cuts { dark(context, eye, paint.barCase, LoadCell.barCaseWidth) }
                if drawn {
                    context.stroke(
                        eye, with: .color(ink), style: StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round))
                }
            }
        }
        let ends = cell.bar
        let bar = Path { path in
            path.move(to: CGPoint(x: ends.from.x, y: ends.from.y))
            path.addQuadCurve(
                to: CGPoint(x: ends.to.x, y: ends.to.y), control: CGPoint(x: ends.handle.x, y: ends.handle.y))
        }
        dark(context, bar, paint.barCase, LoadCell.barCaseWidth)
        if drawn {
            context.stroke(
                bar, with: .color(Color(paint.bar)), style: StrokeStyle(lineWidth: LoadCell.barWidth, lineCap: .round))
        }
        for plate in cell.plates {
            let box = CGRect(
                x: plate.x - plate.width / 2, y: plate.y - plate.height / 2, width: plate.width, height: plate.height)
            let turn = CGAffineTransform(translationX: plate.x, y: plate.y).rotated(by: plate.turn * .pi / 180)
                .translatedBy(x: -plate.x, y: -plate.y)
            let shape = Path(roundedRect: box, cornerRadius: plate.corner).applying(turn)
            if drawn { context.fill(shape, with: .color(Color(paint.bar))) }
            dark(context, shape, paint.barCase, LoadCell.plateCaseWidth)
        }
        for hand in cell.hands {
            let fist = Path.disc(hand.centre, hand.radius)
            if drawn { context.fill(fist, with: .color(Color(paint.fist))) }
            dark(context, fist, paint.fistLine, LoadCell.fistLineWidth)
        }
        if cell.sweats(width: width) {
            let drop = Path(corners: LoadCell.drop)
            if drawn { context.fill(drop, with: .color(.white)) }
            dark(context, drop, cuts ? CellColour(0, opacity: 0.6) : paint.ink, 1)
        }
    }
}
