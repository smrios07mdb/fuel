import FuelCore
import SwiftUI
import WidgetKit

/// Load as a heart with the exact number inside: `heart` in `docs/cell-looks/source/heart.py`, with its colours for
/// each ground. It is the Load circle of the lock screen and the round Load face part on the watch, and the large widget
/// and the watch app show the same drawing. A face that tints its parts, the lock screen and a tinted Home Screen keep
/// only how solid a colour is, so there what is done takes the tint, the rest, the aim marks and the number are white,
/// and the lines are gaps.
struct LoadPart: View {
    let drawing: LoadDrawing
    let ground: DrawingGround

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
            heart(context, layers)
            marks(context, layers)
            number(context, layers)
        }
    }

    // MARK: Colours

    private var old: Bool { drawing.state == .old }

    private var lit: Color {
        guard full else { return .white.opacity(old ? 0.5 : 0.85) }
        return old ? .dim : .pink
    }

    private var unlit: Color {
        switch ground {
        case .violet: Color(hex: 0x4520D6)
        case .light: .violetTint
        case .black: Color(hex: old ? 0x2C2553 : 0x3B3170)
        case .tint: .white.opacity(0.22)
        }
    }

    /// The line round the heart and round its marks. On black and in one colour there is none.
    private var edge: Color? {
        switch ground {
        case .violet, .light: .ink
        case .black, .tint: nil
        }
    }

    // MARK: The drawing

    /// A dark line or shade: the colour, or in one colour as much of a gap.
    private func dark(_ context: GraphicsContext, _ colour: Color, gap: Double) -> (GraphicsContext, Color) {
        guard !full else { return (context, colour) }
        var cut = context
        cut.blendMode = .destinationOut
        return (cut, .white.opacity(gap))
    }

    /// The vessels, then the body over them, each filled from the foot up to the Load, and the crease.
    private func heart(_ context: GraphicsContext, _ layers: DrawingLayers) {
        /// Below the foot of the box, so that a level fill reaches all of a shape.
        let below = 70.0
        func band(_ top: Double, _ bottom: Double) -> Path {
            Path(CGRect(x: -10, y: top, width: 76, height: bottom - top))
        }
        for shape in HeartShape.vessels + [HeartShape.body] {
            var inside = context
            inside.clip(to: shape)
            if layers.contains(.rest) {
                // On a tinting face it stops where the tint starts, or it would lie over it.
                inside.fill(band(-10, full ? below : drawing.level ?? below), with: .color(unlit))
            }
            if layers.contains(.done), let level = drawing.level {
                inside.fill(band(level, below), with: .color(lit))
                if let over = drawing.over {
                    inside.fill(band(over.top, over.bottom), with: .color(full ? .coral : .white))
                    // Red cannot show in one colour, so a thin gap marks the top of the aim.
                    if !full {
                        let (gap, colour) = dark(inside, .ink, gap: 0.55)
                        gap.fill(band(over.bottom - 0.8, over.bottom + 0.8), with: .color(colour))
                    }
                }
            }
            if let edge {
                context.stroke(shape, with: .color(edge), style: StrokeStyle(lineWidth: 1.5, lineJoin: .round))
            }
        }
        let (crease, colour) = dark(context, ground == .black ? .black : .ink, gap: 0.6)
        crease.stroke(HeartShape.crease, with: .color(colour), style: StrokeStyle(lineWidth: 1.3, lineCap: .round))
    }

    /// The stretch of the heart's wall beside today's aim.
    private func marks(_ context: GraphicsContext, _ layers: DrawingLayers) {
        guard layers.contains(.rest), let marks = drawing.marks else { return }
        var wall = context
        wall.clip(to: Path(CGRect(x: -10, y: marks.top, width: 76, height: marks.bottom - marks.top)))
        if let edge {
            wall.stroke(HeartShape.body, with: .color(edge), style: StrokeStyle(lineWidth: 5.6, lineJoin: .round))
        }
        wall.stroke(
            HeartShape.body, with: .color(full ? .lime : .white), style: StrokeStyle(lineWidth: 3, lineJoin: .round))
    }

    private func number(_ context: GraphicsContext, _ layers: DrawingLayers) {
        let size = drawing.number.count > 3 ? 18.0 : 19
        // On a tinting face the line round the number is a gap, cut out of both canvases.
        var around = context
        if !full { around.blendMode = .destinationOut }
        let outline: Color = ground == .tint ? .white : ground == .light && old ? Look.light.muted : .ink
        around.numberOutline(drawing.number, size: size, baseline: 36, colour: outline, dx: -0.5)
        guard layers.contains(.rest) else { return }
        let text: Color = ground == .black && old ? Look.black.muted : .white
        context.number(drawing.number, size: size, baseline: 36, colour: text, dx: -0.5)
    }
}

/// The shapes of the heart, in a box of 56, tilted by 8 degrees as the drawing is.
private enum HeartShape {
    static let tilt = CGAffineTransform(translationX: 28, y: 28).rotated(by: 8 * .pi / 180).translatedBy(x: -28, y: -28)

    static let body = Path { path in
        func curve(_ x1: Double, _ y1: Double, _ x2: Double, _ y2: Double, _ x: Double, _ y: Double) {
            path.addCurve(
                to: CGPoint(x: x, y: y), control1: CGPoint(x: x1, y: y1), control2: CGPoint(x: x2, y: y2))
        }
        path.move(to: CGPoint(x: 27, y: 53))
        curve(12, 45, 2.5, 33, 4.5, 22)
        curve(6, 13.5, 14, 9.5, 21, 12.5)
        curve(24, 13.5, 26, 15, 28, 17.5)
        curve(31, 12.5, 38, 10.5, 44, 12.5)
        curve(52, 15.5, 53.5, 25.5, 49.5, 33.5)
        curve(45.5, 42.5, 36, 50, 27, 53)
        path.closeSubpath()
    }
    .applying(tilt)

    static let vessels = [
        Path { path in
            path.move(to: CGPoint(x: 17.5, y: 14.5))
            path.addLine(to: CGPoint(x: 15.5, y: 4.5))
            path.addQuadCurve(to: CGPoint(x: 17.7, y: 1.7), control: CGPoint(x: 15.2, y: 2))
            path.addLine(to: CGPoint(x: 22, y: 1.2))
            path.addQuadCurve(to: CGPoint(x: 24.8, y: 3.5), control: CGPoint(x: 24.5, y: 1))
            path.addLine(to: CGPoint(x: 26, y: 16))
            path.closeSubpath()
        }
        .applying(tilt),
        Path { path in
            path.move(to: CGPoint(x: 30, y: 16.5))
            path.addLine(to: CGPoint(x: 32.5, y: 5))
            path.addQuadCurve(to: CGPoint(x: 35.4, y: 3.1), control: CGPoint(x: 33, y: 2.6))
            path.addLine(to: CGPoint(x: 39, y: 3.9))
            path.addQuadCurve(to: CGPoint(x: 40.8, y: 6.9), control: CGPoint(x: 41.4, y: 4.5))
            path.addLine(to: CGPoint(x: 38.5, y: 14.5))
            path.closeSubpath()
        }
        .applying(tilt),
    ]

    static let crease = Path { path in
        path.move(to: CGPoint(x: 36, y: 14.5))
        path.addCurve(to: CGPoint(x: 45.5, y: 23), control1: CGPoint(x: 40, y: 15), control2: CGPoint(x: 44.5, y: 18))
    }
    .applying(tilt)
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
    func numberOutline(_ text: String, size: Double, baseline: Double, colour: Color, dx: Double = 0) {
        for (reach, copies) in [(2.3, 24), (1.15, 12)] {
            for i in 0..<copies {
                let turn = 2 * Double.pi * Double(i) / Double(copies)
                number(
                    text, size: size, baseline: baseline, colour: colour, dx: dx + reach * cos(turn), dy: reach * sin(turn))
            }
        }
    }
}
