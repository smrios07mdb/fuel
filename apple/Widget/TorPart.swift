import FuelCore
import SwiftUI
import WidgetKit

/// The round Ready face part: Tor in the band colour, with its eyes, the number and READY. `tor` in
/// `docs/body/ready-face/source/gen.py`. A face that tints its parts keeps only how solid a colour is, so there the
/// body takes the tint and the rest is white.
struct TorPart: View {
    let tor: Tor
    /// False on a face that tints its parts.
    let full: Bool

    var body: some View {
        ZStack {
            if !full {
                TorShape().fill(.white.opacity(tor.asleep ? 0.22 : 0.36)).widgetAccentable()
            }
            Canvas { context, size in
                var context = context
                let unit = size.width / Tor.box
                context.scaleBy(x: unit, y: unit)
                if full { colouredBody(context) }
                eyes(context)
                words(context)
            }
        }
        .aspectRatio(1, contentMode: .fit)
    }

    /// The number, the eyes, and on a face that keeps its colours nothing else.
    private var ink: Color {
        guard full else { return .white }
        return switch tor.state {
        case .today: .ink
        case .old: .dim
        case .noScore: Look.black.muted
        }
    }

    /// READY and the z.
    private var small: Color {
        guard full else { return .white.opacity(0.8) }
        return tor.asleep ? .dim : .ink
    }

    private func colouredBody(_ context: GraphicsContext) {
        let box = CGRect(x: 0, y: 0, width: Tor.box, height: Tor.box)
        if case .today(let band) = tor.state {
            context.fill(TorShape().path(in: box), with: .color(band?.colour ?? .pink))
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
            }
        }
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
        write(Text(tor.number).display(tor.numberSize).foregroundStyle(ink), x: Tor.box / 2, y: 36.5)
        write(Text("READY").label(6.6, medium: true).foregroundStyle(small.opacity(0.85)), x: Tor.box / 2, y: 45)
    }
}

/// Tor's body, filling the circle of the part.
private struct TorShape: Shape {
    var inset = 0.0

    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.addLines(Tor.outline(inset: inset).map { CGPoint(x: $0.x, y: $0.y) })
        path.closeSubpath()
        let unit = min(rect.width, rect.height) / Tor.box
        let middle = unit * Tor.box / 2
        return path.applying(
            CGAffineTransform(a: unit, b: 0, c: 0, d: unit, tx: rect.midX - middle, ty: rect.midY - middle))
    }
}
