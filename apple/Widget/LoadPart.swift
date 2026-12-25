import FuelCore
import SwiftUI
import WidgetKit

/// Load in its three looks: the exact Load on the muscle, over the pulse or over the bundle. `stack`, `pulse` and
/// `bundle` in `docs/body/load-face/source/gen.py`, and `loadp` in `docs/cell-looks/source/gen.py` for the violet of an
/// iPhone widget. It is the round Load face part on the watch, and the large widget and the watch app show the same
/// drawing. A face that tints its parts and a tinted Home Screen keep only how solid a colour is, so there what is done
/// takes the tint, and the rest, the aim marks and the number are white.
struct LoadPart: View {
    let drawing: LoadDrawing
    let look: LoadLook
    let ground: DrawingGround
    /// The thin ink line round the muscle, which the violet always has and a screen of the watch app has in Light.
    var ringed = false

    /// False where only how solid a colour is counts.
    private var full: Bool { ground != .tint }

    var body: some View {
        ZStack {
            if !full {
                canvas(.done).widgetAccentable()
            }
            canvas(full ? [.done, .rest] : .rest)
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private func canvas(_ layers: DrawingLayers) -> some View {
        Canvas { context, size in
            var context = context
            let unit = size.width / LoadDrawing.box
            context.scaleBy(x: unit, y: unit)
            switch look {
            case .muscle: muscle(context, layers)
            case .pulse: pulse(context, layers)
            case .bundle: bundle(context, layers)
            }
        }
    }

    // MARK: Colours

    private var lit: Color {
        guard full else { return .white.opacity(drawing.state == .old ? 0.5 : 1) }
        return drawing.state == .today ? .pink : .dim
    }

    private var unlit: Color {
        switch ground {
        case .violet: Color(hex: 0x4520D6)
        case .light: .violetTint
        case .black: Color(hex: drawing.state == .today ? 0x3B3170 : 0x2C2553)
        case .tint: .white.opacity(0.22)
        }
    }

    /// Lime cannot be seen on a light face, so the aim marks there are ink.
    private var aim: Color {
        switch ground {
        case .violet, .black: .lime
        case .light: .ink
        case .tint: .white
        }
    }

    private var text: Color {
        switch ground {
        case .tint: .white
        case .light: drawing.state == .today ? Look.light.text : Look.light.muted
        case .violet, .black:
            switch drawing.state {
            case .today: .white
            case .old: .dim
            case .noScore: Look.black.muted
            }
        }
    }

    // MARK: The looks

    private func muscle(_ context: GraphicsContext, _ layers: DrawingLayers) {
        let radius = LoadDrawing.discRadius
        var disc = context
        disc.clip(to: circle(LoadDrawing.box / 2, LoadDrawing.box / 2, radius))
        for stripe in drawing.stripes {
            func band(_ top: Double, _ bottom: Double) -> Path {
                Path(CGRect(x: 0, y: top, width: LoadDrawing.box, height: bottom - top))
            }
            if layers.contains(.rest) {
                // On a tinting face it stops where the tint starts, or it would lie over it.
                let bottom = full ? stripe.span.bottom : stripe.lit ?? stripe.span.bottom
                disc.fill(band(stripe.span.top, bottom), with: .color(unlit))
            }
            if layers.contains(.done), let top = stripe.lit {
                disc.fill(band(top, stripe.span.bottom), with: .color(lit))
            }
        }
        if let pill = drawing.pill {
            for x in LoadDrawing.pillXs {
                let rect = CGRect(x: x, y: pill.top, width: LoadDrawing.pillWidth, height: pill.bottom - pill.top)
                let path = Path(roundedRect: rect, cornerRadius: 2.4)
                if full {
                    let edge: Color = ground == .black ? .black : ground == .light ? Look.light.ground : .ink
                    context.fill(path, with: .color(aim))
                    context.stroke(path, with: .color(edge), lineWidth: 1)
                } else {
                    // The line round the pill is a gap here: black would take the colour of the face.
                    let outer = Path(roundedRect: rect.insetBy(dx: -0.5, dy: -0.5), cornerRadius: 2.9)
                    var gap = context
                    gap.blendMode = .destinationOut
                    gap.fill(outer, with: .color(.white))
                    if layers.contains(.rest) {
                        context.fill(
                            Path(roundedRect: rect.insetBy(dx: 0.5, dy: 0.5), cornerRadius: 1.9), with: .color(aim))
                    }
                }
            }
        }
        // On a tinting face the line round the number is a gap, cut out of both canvases.
        var around = context
        if !full { around.blendMode = .destinationOut }
        let outline: Color = ground == .tint || ground == .light ? .white : .ink
        around.numberOutline(drawing.number, size: 18.5, baseline: 34.6, colour: outline)
        if layers.contains(.rest) { context.number(drawing.number, size: 18.5, baseline: 34.6, colour: text) }
        // The violet has a thin ink line round the muscle, which would else be lost in it.
        if ground == .violet || ringed {
            context.stroke(
                circle(LoadDrawing.box / 2, LoadDrawing.box / 2, radius), with: .color(.ink), lineWidth: 1.2)
        }
    }

    private func pulse(_ context: GraphicsContext, _ layers: DrawingLayers) {
        let y = 40.0
        let line = StrokeStyle(lineWidth: 2.3, lineCap: .round, lineJoin: .round)
        let beats = drawing.beats
        /// The line from side to side, open where the beats stand.
        var flat = Path()
        flat.move(to: CGPoint(x: 2.5, y: y))
        if let first = beats.first, let last = beats.last {
            flat.addLine(to: CGPoint(x: first.x, y: y))
            flat.move(to: CGPoint(x: last.x + LoadDrawing.beatWidth, y: y))
        }
        flat.addLine(to: CGPoint(x: LoadDrawing.box - 2.5, y: y))
        func shape(_ beat: LoadDrawing.Beat) -> Path {
            var path = Path()
            var at = CGPoint(x: beat.x, y: y)
            path.move(to: at)
            for step in [(2.6, 0), (1.5, -2.2), (1.4, 2.2), (1.3, -12.5), (1.9, 18), (1.3, -5.5), (1.4, 0)] {
                at = CGPoint(x: at.x + step.0, y: at.y + step.1)
                path.addLine(to: at)
            }
            return path
        }
        // With no score the line is not done: on a tinting face it is as faint as the rest.
        let flatDone = full || drawing.state != .noScore
        if !flatDone, layers.contains(.rest) { context.stroke(flat, with: .color(unlit), style: line) }
        if layers.contains(.done) {
            // One stroke for the line and the beats done, or where two see-through ones meet would show brighter.
            var done = flatDone ? flat : Path()
            for beat in beats where beat.kind == .done { done.addPath(shape(beat)) }
            context.stroke(done, with: .color(lit), style: line)
        }
        guard layers.contains(.rest) else { return }
        for beat in beats where beat.kind == .over {
            // Sun alone is too faint on a light face.
            if ground == .light {
                context.stroke(
                    shape(beat), with: .color(.ink),
                    style: StrokeStyle(lineWidth: 4.2, lineCap: .round, lineJoin: .round))
            }
            context.stroke(shape(beat), with: .color(full ? .sun : .white), style: line)
        }
        for beat in beats where beat.kind == .missing {
            context.stroke(
                shape(beat), with: .color(aim), style: StrokeStyle(lineWidth: 2, lineJoin: .round, dash: [2, 1.4]))
        }
        context.number(drawing.number, size: 20.5, baseline: 22.6, colour: text)
    }

    private func bundle(_ context: GraphicsContext, _ layers: DrawingLayers) {
        let radius = LoadDrawing.fibreRadius
        for fibre in drawing.fibres {
            switch fibre.kind {
            case .done:
                if layers.contains(.done) { context.fill(circle(fibre.x, fibre.y, radius), with: .color(lit)) }
            case .rest:
                if layers.contains(.rest) { context.fill(circle(fibre.x, fibre.y, radius), with: .color(unlit)) }
            case .aim:
                if layers.contains(.rest) {
                    let ring = circle(fibre.x, fibre.y, radius - 0.7)
                    context.fill(ring, with: .color(unlit))
                    context.stroke(ring, with: .color(aim), lineWidth: 1.4)
                }
            }
        }
        if layers.contains(.rest) { context.number(drawing.number, size: 20.5, baseline: 22.6, colour: text) }
    }

    private func circle(_ x: Double, _ y: Double, _ radius: Double) -> Path {
        Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius))
    }
}

/// What one canvas of a drawing draws. In one colour what is lit and the rest are two canvases, so that only what is
/// lit takes the tint.
struct DrawingLayers: OptionSet {
    let rawValue: Int
    static let done = DrawingLayers(rawValue: 1)
    static let rest = DrawingLayers(rawValue: 2)
}

extension GraphicsContext {
    /// The number in a drawing with a box of 56, centred in it, with its baseline at `baseline`.
    func number(_ text: String, size: Double, baseline: Double, colour: Color, dx: Double = 0, dy: Double = 0) {
        let box = LoadDrawing.box
        let resolved = resolve(Text(text).display(size).foregroundStyle(colour))
        let room = resolved.measure(in: CGSize(width: 2 * box, height: box))
        let origin = CGPoint(x: (box - room.width) / 2 + dx, y: baseline - resolved.firstBaseline(in: room) + dy)
        draw(resolved, in: CGRect(origin: origin, size: room))
    }

    /// The line round that number, which keeps it off the shape. It is 4.6 wide with half of it under the number:
    /// copies of the number, this far out on every side.
    func numberOutline(_ text: String, size: Double, baseline: Double, colour: Color) {
        for (reach, copies) in [(2.3, 24), (1.15, 12)] {
            for i in 0..<copies {
                let turn = 2 * Double.pi * Double(i) / Double(copies)
                number(
                    text, size: size, baseline: baseline, colour: colour, dx: reach * cos(turn), dy: reach * sin(turn))
            }
        }
    }
}
