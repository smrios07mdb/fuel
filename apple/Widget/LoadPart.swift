import FuelCore
import SwiftUI
import WidgetKit

/// The round Load face part: the exact Load on the muscle, over the pulse or on the bundle. `stack`, `pulse` and
/// `bundle` in `docs/body/load-face/source/gen.py`. A face that tints its parts keeps only how solid a colour is, so
/// there what is done takes the tint, and the rest, the aim marks and the number are white.
struct LoadPart: View {
    let drawing: LoadDrawing
    let look: LoadLook
    /// False on a face that tints its parts.
    let full: Bool
    /// True on a light face, where the pulse's number is ink: it has no ground of its own.
    let light: Bool

    /// What a canvas draws. On a tinting face the two are apart, so that only what is done takes the tint.
    private struct Layers: OptionSet {
        let rawValue: Int
        static let done = Layers(rawValue: 1)
        static let rest = Layers(rawValue: 2)
    }

    var body: some View {
        ZStack {
            if !full {
                canvas(.done).widgetAccentable()
            }
            canvas(full ? [.done, .rest] : .rest)
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private func canvas(_ layers: Layers) -> some View {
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
        guard full else { return .white.opacity(0.22) }
        return Color(hex: drawing.state == .today ? 0x3B3170 : 0x2C2553)
    }

    private var aim: Color { full ? .lime : .white }

    private var text: Color {
        guard full else { return .white }
        return switch drawing.state {
        case .today: .white
        case .old: .dim
        case .noScore: Look.black.muted
        }
    }

    // MARK: The looks

    private func muscle(_ context: GraphicsContext, _ layers: Layers) {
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
                    context.fill(path, with: .color(aim))
                    context.stroke(path, with: .color(.black), lineWidth: 1)
                } else {
                    // The black line round the pill is a gap here: black would take the colour of the face.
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
        outlinedNumber(context, layers)
    }

    private func pulse(_ context: GraphicsContext, _ layers: Layers) {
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
        if layers.contains(.rest) {
            for beat in beats where beat.kind == .over {
                context.stroke(shape(beat), with: .color(full ? .sun : .white), style: line)
            }
            for beat in beats where beat.kind == .missing {
                context.stroke(
                    shape(beat), with: .color(aim),
                    style: StrokeStyle(lineWidth: 1.3, lineJoin: .round, dash: [1.8, 1.5]))
            }
        }
        guard layers.contains(.rest) else { return }
        let ink = drawing.state == .today ? Look.light.text : Look.light.old
        number(context, size: 20.5, baseline: 22.6, colour: full && light ? ink : text)
    }

    private func bundle(_ context: GraphicsContext, _ layers: Layers) {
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
        outlinedNumber(context, layers)
    }

    // MARK: The number

    /// The number on the muscle and on the bundle, with a line round it that keeps it off the shape. On a tinting
    /// face the line is a gap, cut out of both canvases.
    private func outlinedNumber(_ context: GraphicsContext, _ layers: Layers) {
        let size = 18.5
        let baseline = 34.6
        var around = context
        if !full { around.blendMode = .destinationOut }
        // The line is 4.6 wide with half of it under the number: copies of the number, this far out on every side.
        for (reach, copies) in [(2.3, 24), (1.15, 12)] {
            for i in 0..<copies {
                let turn = 2 * Double.pi * Double(i) / Double(copies)
                number(
                    around, size: size, baseline: baseline, colour: full ? .ink : .white,
                    dx: reach * cos(turn), dy: reach * sin(turn))
            }
        }
        if layers.contains(.rest) { number(context, size: size, baseline: baseline, colour: text) }
    }

    /// The number with its baseline at `baseline`, centred in the box.
    private func number(
        _ context: GraphicsContext, size: Double, baseline: Double, colour: Color, dx: Double = 0, dy: Double = 0
    ) {
        let resolved = context.resolve(Text(drawing.number).display(size).foregroundStyle(colour))
        let room = resolved.measure(in: CGSize(width: 2 * LoadDrawing.box, height: LoadDrawing.box))
        let origin = CGPoint(
            x: (LoadDrawing.box - room.width) / 2 + dx, y: baseline - resolved.firstBaseline(in: room) + dy)
        context.draw(resolved, in: CGRect(origin: origin, size: room))
    }

    private func circle(_ x: Double, _ y: Double, _ radius: Double) -> Path {
        Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius))
    }
}
