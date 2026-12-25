import FuelCore
import SwiftUI
import WidgetKit

// The parts the widgets are put together from (`docs/widgets.md`). Sizes are those of `docs/widgets/source/gen.py`.

extension Color {
    static let paper = Color(hex: 0xFBF7FF)
    /// Borders on ink paper.
    static let inkLine = Color(hex: 0x4B4180)
    /// Cells on ink paper.
    static let inkCell = Color(hex: 0x221A47)
}

extension View {
    /// One line in a box of its own height, so that rows sit as they are drawn and not on the font's own leading.
    func row(_ height: CGFloat) -> some View {
        lineLimit(1).fixedSize(horizontal: false, vertical: true).frame(height: height)
    }
}

// MARK: The cell

/// The violet ground with its ink edge. iOS takes it away on a tinted or clear Home Screen.
struct CellGround: View {
    var body: some View {
        ZStack {
            Color.violet
            ContainerRelativeShape().strokeBorder(Color.ink, lineWidth: 2)
        }
    }
}

/// The dotted line inside the edge.
struct Membrane: View {
    var compact = false

    var body: some View {
        (compact ? Uneven.compactMembrane : Uneven.membrane)
            .stroke(.white.opacity(0.6), style: StrokeStyle(lineWidth: 2.5, lineCap: .round, dash: [0.01, 5]))
            .padding((compact ? 5 : 6) + 1.25 + 2)
    }
}

/// Faint cell insides behind the numbers. Not in one colour, where they would be as white as the text.
struct Organelles: View {
    @Environment(\.oneColour) private var oneColour

    var body: some View {
        if !oneColour {
            Canvas { context, size in
                let (w, h) = (size.width, size.height)
                let (edge, fill) = (GraphicsContext.Shading.color(Color(hex: 0x4A22E0)), Color(hex: 0x4F27EA))
                func vesicle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) {
                    context.fill(.circle(x, y, r), with: .color(fill))
                    context.stroke(.circle(x, y, r), with: edge, lineWidth: 2)
                }
                func mitochondrion(_ x: CGFloat, _ y: CGFloat, _ half: CGSize, _ folds: String) {
                    var context = context
                    context.translateBy(x: x, y: y)
                    context.rotate(by: .degrees(-22))
                    let shell = Path(
                        roundedRect: CGRect(
                            x: -half.width, y: -half.height, width: 2 * half.width, height: 2 * half.height),
                        cornerRadius: half.height)
                    context.fill(shell, with: .color(fill))
                    context.stroke(shell, with: edge, lineWidth: 2)
                    context.stroke(Path(svg: folds), with: edge, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                }
                if w > 200 {
                    mitochondrion(
                        w - 44, h - 30, CGSize(width: 26, height: 12), "M-16 0c3-8 5 8 8 0s5 8 8 0 5 8 8 0 5 8 8 0")
                    vesicle(34, h - 26, 9)
                    vesicle(52, h - 14, 4.5)
                    vesicle(w - 30, 24, 6)
                    vesicle(w - 46, 34, 3)
                    context.stroke(
                        Path(svg: "M22 30c8-10 14 6 22-4"), with: edge, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                } else {
                    mitochondrion(
                        w - 36, h - 62, CGSize(width: 22, height: 10), "M-13 0c3-7 4 7 7 0s4 7 7 0 4 7 7 0")
                    vesicle(26, h - 62, 5)
                }
            }
        }
    }
}

/// Tor as the ATP score, in place of a circle: the watch face's drawing, with the ink line of the violet ground. `arms`
/// is false where there is no room for Tor to flex.
struct TorScore: View {
    @Environment(\.oneColour) private var oneColour
    let face: WidgetFace
    let width: CGFloat
    var arms = true

    var body: some View {
        TorPart(tor: Tor(face, arms: arms), full: !oneColour, ground: .violet).frame(width: width, height: width)
    }
}

/// The band as a tilted lab sticker.
struct Sticker: View {
    @Environment(\.oneColour) private var oneColour
    let band: BodyFace.Band
    /// On the small widget it is smaller, and two words take two lines.
    var small = false

    var body: some View {
        let words = band.rawValue.uppercased().split(separator: " ").map(String.init)
        let lines = small ? words : [words.joined(separator: " ")]
        let shape = RoundedRectangle(cornerRadius: 9)
        VStack(spacing: 0) {
            ForEach(lines, id: \.self) { line in
                Text(line).font(.custom("BricolageGrotesque96ptExtraBold-ExtraBold", fixedSize: small ? 14 : 15))
                    .fixedSize()
                    .frame(height: small ? 14 : 15)
            }
        }
        .foregroundStyle(oneColour ? .white : Color.ink)
        .padding(.horizontal, (small ? (lines.count > 1 ? 5 : 6) : 10) + 2)
        .frame(height: lines.count > 1 ? 38 : 26)
        .background {
            if oneColour {
                shape.strokeBorder(.white, lineWidth: 2)
            } else {
                shape.fill(Color.ink).offset(x: 2, y: 2)
                shape.fill(band.colour)
                shape.strokeBorder(Color.ink, lineWidth: 2)
            }
        }
        .widgetAccentable()
        .rotationEffect(.degrees(-7))
    }
}

// MARK: A score

/// Sleep or Load in a ring. Dim when there is none.
struct ScoreRing: View {
    @Environment(\.oneColour) private var oneColour
    let dial: BodyFace.Dial
    var unit = ""
    let fill: Color
    let size: CGFloat
    let number: CGFloat
    var aim: ClosedRange<Double>?

    private var dim: Bool { dial.old || dial == .unknown }

    var body: some View {
        // The ring's width, and the room round it, which the aim's bracket is drawn in.
        let (line, margin): (CGFloat, CGFloat) = (10, 10)
        let ring = Circle().inset(by: line / 2 + margin)
        ZStack {
            if !oneColour { ring.stroke(Color.ink, lineWidth: line + 4) }
            ring.stroke(oneColour ? .white.opacity(0.25) : Color.violetTint, lineWidth: line)
            ring.trim(from: 0, to: dial.part)
                .stroke(oneColour ? .white.opacity(dim ? 0.5 : 1) : dim ? .dim : fill, lineWidth: line)
                .rotationEffect(.degrees(-90))
                .widgetAccentable()
            if let aim {
                let bracket = Circle().inset(by: margin - 6.5).trim(from: aim.lowerBound, to: aim.upperBound)
                if !oneColour {
                    bracket.stroke(Color.ink, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                        .rotationEffect(.degrees(-90))
                }
                bracket.stroke(oneColour ? .white : Color.lime, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            HStack(alignment: .firstTextBaseline, spacing: 1) {
                Text(dial.text).display(number)
                // 100 has the ring to itself.
                if !unit.isEmpty, dial != .unknown, dial.text.count < 3 {
                    Text(unit).font(Type.sans(14, .bold))
                }
            }
            .fixedSize()
            .foregroundStyle(oneColour ? .white.opacity(dim ? 0.6 : 1) : dim ? Color.violetTint : .white)
        }
        .frame(width: size, height: size)
    }
}

/// The lighter blob Tor sits in: the cell's nucleus.
struct Nucleus: View {
    @Environment(\.oneColour) private var oneColour

    var body: some View {
        Uneven.nucleus.fill(oneColour ? .white.opacity(0.08) : Color(hex: 0x6D45FF))
    }
}

// MARK: A reading

struct IconTile: View {
    @Environment(\.oneColour) private var oneColour
    let icon: IconDrawing
    let size: CGFloat

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: (size * 0.32).rounded())
        Drawing(pieces: icon.pieces, box: CGSize(width: 32, height: 32), width: (size * 0.72).rounded())
            .frame(width: size, height: size)
            .background {
                if oneColour {
                    shape.strokeBorder(.white.opacity(0.5), lineWidth: 1.5)
                } else {
                    shape.fill(icon.tint)
                    shape.strokeBorder(Color.ink, lineWidth: 2)
                }
            }
    }
}

/// A reading beside Tor on a medium widget.
struct Stat: View {
    let icon: IconDrawing
    let name: String
    let reading: WidgetFace.Reading
    /// A third line: the aim.
    var under: String?
    var right = false
    let compact: Bool
    var number: CGFloat = 24

    var body: some View {
        VStack(alignment: right ? .trailing : .leading, spacing: 1) {
            HStack(spacing: 7) {
                if !right { IconTile(icon: icon, size: compact ? 28 : 30) }
                Text(name).font(Type.sans(14, .bold)).row(17)
                if right { IconTile(icon: icon, size: compact ? 28 : 30) }
            }
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(reading.text).display(number).row(25)
                if !reading.unit.isEmpty { Text(reading.unit).font(Type.sans(14, .medium)).row(17) }
            }
            if let under { Text(under).font(Type.sans(14, .medium)).row(17) }
        }
        .fixedSize()
    }
}

/// How a reading stands against its usual.
struct ChipView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let chip: WidgetFace.Chip

    var body: some View {
        let dark = scheme == .dark
        let fill: Color =
            switch chip.tone {
            case .good: .lime
            case .look: .sun
            case .plain: dark ? .ink : .white
            }
        let ink: Color = oneColour || (chip.tone == .plain && dark) ? .white : .ink
        HStack(spacing: 4) {
            if chip.way != .same {
                Path(svg: chip.way == .up ? "M1 9L6 1l5 8z" : "M1 1l5 8 5-8z").fill(ink).frame(width: 12, height: 10)
            }
            Text(chip.text).font(Type.sans(14, .bold)).row(17)
        }
        .foregroundStyle(ink)
        .padding(.horizontal, 8)
        .frame(height: 24)
        .background {
            if oneColour {
                Capsule().strokeBorder(.white.opacity(chip.tone == .plain ? 0.4 : 1), lineWidth: 1.5)
            } else {
                Capsule().fill(fill)
                Capsule().strokeBorder(chip.tone == .plain && dark ? Color.inkLine : .ink, lineWidth: 2)
            }
        }
        .fixedSize()
    }
}

// MARK: Paper

/// Dotted paper, or ink paper in dark.
struct Paper: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        let dark = scheme == .dark
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(dark ? .ink : .paper))
            for x in stride(from: 9, to: size.width, by: 18) {
                for y in stride(from: 9, to: size.height, by: 18) {
                    context.fill(.circle(x, y, 1.2), with: .color(Color(hex: dark ? 0x2B2547 : 0xE1D6F8)))
                }
            }
        }
    }
}

struct PaperEdge: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        ContainerRelativeShape().strokeBorder(scheme == .dark ? Color.inkLine : .ink, lineWidth: 2)
    }
}

/// Kcal eaten, as a striped mitochondrion. Over the target it is full, in coral.
struct MitochondrionBar: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let part: Double
    let over: Bool

    var body: some View {
        let dark = scheme == .dark
        let edge: Color = oneColour ? .white : dark ? .inkLine : .ink
        ZStack {
            if !oneColour { Capsule().fill(dark ? Color.inkCell : .white) }
            Canvas { context, size in
                let end = size.width * part
                guard end > 0 else { return }
                context.clip(to: Path(CGRect(x: 0, y: 0, width: end, height: size.height)))
                context.fill(
                    Path(CGRect(origin: .zero, size: size)),
                    with: .color(oneColour ? .white.opacity(0.7) : over ? .coral : .aqua))
                guard !oneColour else { return }
                // Stripes 7 wide with 1.5 of ink between them, leaning as in the page.
                let lean = size.height * 0.466
                for x in stride(from: 8.5, to: size.width + lean, by: 9.4) {
                    context.stroke(
                        Path { $0.move(to: CGPoint(x: x, y: 0)); $0.addLine(to: CGPoint(x: x - lean, y: size.height)) },
                        with: .color(.ink), lineWidth: 1.5)
                }
                if part < 1 {
                    context.fill(Path(CGRect(x: end - 2, y: 0, width: 2, height: size.height)), with: .color(edge))
                }
            }
            .clipShape(Capsule())
            .widgetAccentable()
            Capsule().strokeBorder(edge, lineWidth: 2)
        }
        .frame(height: 16)
    }
}

/// Protein eaten, as beads on a chain.
struct BeadChain: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let filled: Int

    var body: some View {
        let dark = scheme == .dark
        let line: Color = oneColour ? .white : dark ? .dim : .ink
        Canvas { context, size in
            let r: CGFloat = 4
            let step = (size.width - 10) / CGFloat(WidgetFace.beads - 1)
            context.stroke(
                Path { $0.move(to: CGPoint(x: 4, y: 5)); $0.addLine(to: CGPoint(x: size.width - 4, y: 5)) },
                with: .color(line.opacity(oneColour ? 0.5 : 1)), lineWidth: 2)
            for i in 0..<WidgetFace.beads {
                let bead = Path.circle(5 + CGFloat(i) * step, 5, r)
                if i < filled {
                    context.fill(bead, with: .color(oneColour ? .white : .lime))
                    context.stroke(bead, with: .color(oneColour ? .white : .ink), lineWidth: 2)
                } else {
                    var cut = context
                    if oneColour { cut.blendMode = .clear }
                    cut.fill(bead, with: .color(dark ? .inkCell : .white))
                    context.stroke(bead, with: .color(line), style: StrokeStyle(lineWidth: 2, dash: [3, 2.03]))
                }
            }
        }
        .frame(height: 10)
        .widgetAccentable()
    }
}
