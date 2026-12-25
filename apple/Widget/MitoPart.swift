import FuelCore
import SwiftUI
import WidgetKit

/// Sleep as a mitochondrion: `bean` in `docs/cell-looks/source/gen.py`, with its colours for each ground. The large
/// iPhone widget and the watch's Body screen show it. In one colour what is lit takes the tint, and the dark lines are
/// gaps, or they would take the tint as well.
struct MitoPart: View {
    let mito: Mito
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
            let unit = size.width / Mito.box
            context.scaleBy(x: unit, y: unit)
            bean(context, layers)
            number(context, layers)
        }
    }

    // MARK: Colours

    private var old: Bool { mito.state == .old }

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

    // MARK: The drawing

    /// A dark line or shade: the colour, or in one colour as much of a gap.
    private func dark(_ context: GraphicsContext, _ colour: Color, gap: Double) -> (GraphicsContext, Color) {
        guard !full else { return (context, colour) }
        var cut = context
        cut.blendMode = .destinationOut
        return (cut, .white.opacity(gap))
    }

    /// The walls and the folds, tilted.
    private func bean(_ context: GraphicsContext, _ layers: DrawingLayers) {
        var context = context
        let middle = Mito.box / 2
        context.translateBy(x: middle, y: middle)
        context.rotate(by: .degrees(Mito.tilt))
        context.translateBy(x: -middle, y: -middle)
        func closed(_ points: [Mito.Point]) -> Path {
            var path = Path()
            path.addLines(points.map { CGPoint(x: $0.x, y: $0.y) })
            path.closeSubpath()
            return path
        }
        let (outer, inner) = (closed(Mito.outer), closed(Mito.inner))
        let pink = Path(CGRect(x: 0, y: 0, width: mito.litTo, height: Mito.box))
        // In one colour the two do not lie over each other: together they would be more solid than either.
        let from = full ? 0 : mito.litTo
        let rest = Path(CGRect(x: from, y: 0, width: Mito.box - from, height: Mito.box))

        var shell = context
        shell.clip(to: outer)
        if layers.contains(.rest) { shell.fill(rest, with: .color(unlit)) }
        if layers.contains(.done) { shell.fill(pink, with: .color(lit)) }

        let wall: Color = ground == .black ? .black : .ink
        let (shade, shadeColour) = dark(context, .ink.opacity(0.2), gap: 0.2)
        shade.fill(inner, with: .color(shadeColour))
        let (pen, ink) = dark(context, wall, gap: 0.6)
        pen.stroke(inner, with: .color(ink), lineWidth: 1.1)

        var folds = Path()
        for fold in Mito.folds {
            folds.move(to: CGPoint(x: fold.x, y: fold.from))
            folds.addLine(to: CGPoint(x: fold.x, y: fold.to))
        }
        func style(_ width: Double) -> StrokeStyle { StrokeStyle(lineWidth: width, lineCap: .round) }
        var edges = pen
        edges.clip(to: inner)
        edges.stroke(folds, with: .color(ink), style: style(5.4))
        var inside = context
        inside.clip(to: inner)
        if layers.contains(.rest) {
            var dim = inside
            dim.clip(to: rest)
            dim.stroke(folds, with: .color(unlit), style: style(3.2))
        }
        if layers.contains(.done) {
            var bright = inside
            bright.clip(to: pink)
            bright.stroke(folds, with: .color(lit), style: style(3.2))
            bright.stroke(folds, with: .color(.white.opacity(0.55)), style: style(3.2))
        }

        if ground == .violet || ground == .light {
            context.stroke(outer, with: .color(.ink), style: StrokeStyle(lineWidth: 1.5, lineJoin: .round))
        }
    }

    /// The score inside, upright, with an outline. In one colour the outline is a gap, cut out of both canvases.
    private func number(_ context: GraphicsContext, _ layers: DrawingLayers) {
        let (size, baseline) = (19.0, 34.8)
        let (pen, outline) = dark(context, ground == .light && old ? Look.light.muted : .ink, gap: 1)
        pen.numberOutline(mito.number, size: size, baseline: baseline, colour: outline)
        guard layers.contains(.rest) else { return }
        let colour: Color = ground == .black && old ? Look.black.muted : .white
        context.number(mito.number, size: size, baseline: baseline, colour: colour)
    }
}
