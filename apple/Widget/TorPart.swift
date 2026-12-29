import FuelCore
import SwiftUI
import WidgetKit

/// Tor as the ATP score: in the band colour, with its eyes and the number, and no word. The live ATP has four ranges and
/// three colours: its top one has a spark on each side of the eyes. `tor` in
/// `docs/tor-everywhere/source/gen.py`. It is the ATP face parts and the Body screen on the watch, and the iPhone
/// widgets show the same drawing. A face that tints its parts, the lock screen and a tinted Home Screen keep only how
/// solid a colour is, so there the body takes the tint and the rest is white.
struct TorPart: View {
    /// What is behind Tor, which says where it has an ink line 2 wide.
    enum Ground {
        /// A watch face and the watch's Black look: no line. An old score or none is a dim body with a dim line.
        case black
        /// A light card on a watch face: the line round today's Tor. An old score or none look as on black.
        case card
        /// The watch's Light look: the line round every Tor, and an old score or none is white.
        case light
        /// The violet of an iPhone widget: the line round today's Tor, and no score is white with a dashed line.
        case violet
    }

    let tor: Tor
    /// False where only how solid a colour is counts.
    let full: Bool
    var ground = Ground.black

    /// Drawn with its 2 wide line, in place of the drawing's own.
    private var inked: Bool {
        guard full else { return false }
        return switch tor.state {
        case .today: ground != .black
        case .old, .noScore: ground == .light || ground == .violet
        }
    }

    var body: some View {
        ZStack {
            if tor.flexed { TorArms(hands: full ? colour : nil, line: full ? .ink : .white) }
            if !full {
                TorShape().fill(.white.opacity(tor.asleep ? 0.22 : 0.36)).widgetAccentable()
            } else if inked {
                inkedBody
            }
            Canvas { context, size in
                var context = context
                let unit = size.width / Tor.box
                context.scaleBy(x: unit, y: unit)
                if full, !inked { colouredBody(context) }
                eyes(context)
                if tor.spark { spark(context) }
                words(context)
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }

    /// Today's band. Pink is a band word this version does not know.
    private var colour: Color {
        if case .today(let band) = tor.state { band?.colour ?? .pink } else { .pink }
    }

    /// The number and the eyes.
    private var ink: Color {
        guard full else { return .white }
        return switch tor.state {
        case .today: .ink
        // Dim cannot be read on white.
        case .old: ground == .light ? Look.light.old : .dim
        case .noScore: inked ? .ink : Look.black.muted
        }
    }

    /// The z.
    private var small: Color {
        guard full else { return .white.opacity(0.8) }
        return inked && ground != .card ? ink : .dim
    }

    /// Lines 2 wide at every size, which a Canvas would cut at its edge.
    private var inkedBody: some View {
        let (fill, line, dash): (Color, Color, [CGFloat]) =
            switch tor.state {
            case .today: (colour, .ink, [])
            case .old: ground == .light ? (.white, .ink, []) : (Color(hex: 0x1B1638), .dim, [])
            case .noScore: (.white, .ink, [4, 4])
            }
        return TorShape().fill(fill)
            .overlay { TorShape().stroke(line, style: StrokeStyle(lineWidth: 2, dash: dash)) }
    }

    private func colouredBody(_ context: GraphicsContext) {
        let box = CGRect(x: 0, y: 0, width: Tor.box, height: Tor.box)
        if case .today = tor.state {
            context.fill(TorShape().path(in: box), with: .color(colour))
        } else {
            let blob = TorShape(inset: Tor.line / 2).path(in: box)
            context.fill(blob, with: .color(Color(hex: 0x1B1638)))
            context.stroke(
                blob, with: .color(.dim),
                style: StrokeStyle(lineWidth: Tor.line, dash: tor.state == .noScore ? [2.2, 2.6] : []))
        }
    }

    private func eyes(_ context: GraphicsContext) {
        let y = 14.5
        for x in [21.5, 34.5] {
            func circle(_ x: Double, _ y: Double, _ radius: Double) -> Path {
                Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius))
            }
            var path = Path()
            switch tor.eyes {
            case .open:
                context.fill(circle(x, y, 2.5), with: .color(ink))
                context.fill(circle(x + 0.9, y - 0.9, 0.8), with: .color(.white))
            case .half:
                // The lower half of an eye.
                path.addArc(
                    center: CGPoint(x: x, y: y), radius: 2.6, startAngle: .zero, endAngle: .degrees(180),
                    clockwise: false)
                path.closeSubpath()
                context.fill(path, with: .color(ink))
            case .shut:
                path.move(to: CGPoint(x: x - 2.6, y: y - 0.4))
                path.addQuadCurve(to: CGPoint(x: x + 2.6, y: y - 0.4), control: CGPoint(x: x, y: y + 2.4))
                context.stroke(path, with: .color(ink), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
            case .happy:
                path.move(to: CGPoint(x: x - 2.6, y: y + 1))
                path.addQuadCurve(to: CGPoint(x: x + 2.6, y: y + 1), control: CGPoint(x: x, y: y - 2.4))
                context.stroke(path, with: .color(ink), style: StrokeStyle(lineWidth: 1.6, lineCap: .round))
            }
        }
    }

    /// The live ATP in its top range: a spark on each side of the eyes, in their colour.
    private func spark(_ context: GraphicsContext) {
        var path = Path()
        for corners in Tor.sparks {
            path.addLines(corners.map { CGPoint(x: $0.x, y: $0.y) })
            path.closeSubpath()
        }
        context.fill(path, with: .color(ink))
    }

    private func words(_ context: GraphicsContext) {
        /// The text with its baseline at `y`, centred on `x` or starting there, as the drawing places it.
        func write(_ text: Text, x: Double, y: Double, centred: Bool = true) {
            let resolved = context.resolve(text)
            let size = resolved.measure(in: CGSize(width: Tor.box, height: Tor.box))
            let origin = CGPoint(x: centred ? x - size.width / 2 : x, y: y - resolved.firstBaseline(in: size))
            context.draw(resolved, in: CGRect(origin: origin, size: size))
        }
        if tor.asleep {
            // In from the drawing's place by as much as the line round the body is, to keep the gap between them.
            write(Text("z").label(6, medium: true).foregroundStyle(small), x: 40.5, y: 12.5, centred: false)
        }
        write(Text(tor.number).display(tor.numberSize).foregroundStyle(ink), x: Tor.box / 2, y: 40)
    }
}

/// Tor's body, filling the circle of the part.
private struct TorShape: Shape {
    var inset = 0.0

    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.addLines(Tor.outline(inset: inset).map { CGPoint(x: $0.x, y: $0.y) })
        path.closeSubpath()
        return path.placed(in: rect)
    }
}

/// Tor's arms up, from the sides of its body, with a hand at the end of each. They reach past the box on both sides.
private struct TorArms: View {
    /// The hands' colour. Without one they are only their line.
    let hands: Color?
    let line: Color

    var body: some View {
        let style = StrokeStyle(lineWidth: 2, lineCap: .round)
        ZStack {
            InBox(path: Self.arms).stroke(line, style: style)
            if let hands { InBox(path: Self.ends).fill(hands) }
            InBox(path: Self.ends).stroke(line, style: style)
        }
    }

    private static var arms: Path {
        Path { path in
            path.move(to: CGPoint(x: 5.5, y: 36))
            path.addCurve(
                to: CGPoint(x: -2, y: 21), control1: CGPoint(x: -2.5, y: 36), control2: CGPoint(x: -5.5, y: 28))
            path.move(to: CGPoint(x: 50.5, y: 36))
            path.addCurve(
                to: CGPoint(x: 58, y: 21), control1: CGPoint(x: 58.5, y: 36), control2: CGPoint(x: 61.5, y: 28))
        }
    }

    private static var ends: Path {
        Path { path in
            for x in [-2.5, 58.5] { path.addEllipse(in: CGRect(x: x - 4.2, y: 14.8, width: 8.4, height: 8.4)) }
        }
    }
}

/// A path drawn in Tor's box, at the size of the part.
private struct InBox: Shape {
    let path: Path

    func path(in rect: CGRect) -> Path { path.placed(in: rect) }
}

extension Path {
    /// From Tor's box to the middle of `rect`.
    fileprivate func placed(in rect: CGRect) -> Path {
        let unit = min(rect.width, rect.height) / Tor.box
        let middle = unit * Tor.box / 2
        return applying(CGAffineTransform(a: unit, b: 0, c: 0, d: unit, tx: rect.midX - middle, ty: rect.midY - middle))
    }
}
