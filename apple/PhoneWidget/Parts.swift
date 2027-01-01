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

/// The card chosen in Settings, with its edge (`docs/three-cells.md`, "The card"). iOS takes it away on a tinted or
/// clear Home Screen.
struct CardGround: View {
    let card: ScoreCard

    var body: some View {
        ZStack {
            Color(card.ground)
            ContainerRelativeShape().strokeBorder(Color(card.edge), lineWidth: 2)
        }
    }
}

/// The dotted line inside the edge.
struct Membrane: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    var compact = false

    var body: some View {
        (compact ? Uneven.compactMembrane : Uneven.membrane)
            .stroke(
                oneColour ? .white.opacity(0.6) : Color(card.faint),
                style: StrokeStyle(lineWidth: 2.5, lineCap: .round, dash: [0.01, 5])
            )
            .padding((compact ? 5 : 6) + 1.25 + 2)
    }
}

/// Faint cell insides behind the numbers. Not in one colour, where they would be as white as the text.
struct Organelles: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    /// On the large widget the mitochondrion is under ATP, where nothing is written: at the right it would lie under
    /// the aim.
    var large = false
    /// Words stand at the foot on the left, "Open mTOR" on the large widget: the two vesicles there are left out.
    var foot = false
    /// The time of a live number stands under ATP on the large widget: the mitochondrion there is smaller and lower.
    var timed = false

    var body: some View {
        if !oneColour {
            Canvas { context, size in
                let (w, h) = (size.width, size.height)
                // In the card's faint colour, as the dotted line is, and fainter inside.
                let faint = Color(hex: card.faint.hex)
                let edge = GraphicsContext.Shading.color(faint.opacity(card.faint.opacity * 0.6))
                let fill = faint.opacity(card.faint.opacity * 0.3)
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
                    if large, timed {
                        mitochondrion(
                            w / 2 + 14, h - 23, CGSize(width: 17, height: 8), "M-10 0c2-5 3 5 5 0s3 5 5 0 3 5 5 0")
                    } else if large {
                        // Right of the middle, clear of "Open mTOR" at the foot with no score.
                        mitochondrion(
                            w / 2 + 14, h - 36, CGSize(width: 22, height: 10), "M-13 0c3-7 4 7 7 0s4 7 7 0 4 7 7 0")
                    } else {
                        mitochondrion(
                            w - 44, h - 30, CGSize(width: 26, height: 12), "M-16 0c3-8 5 8 8 0s5 8 8 0 5 8 8 0 5 8 8 0")
                    }
                    if !foot {
                        vesicle(34, h - 26, 9)
                        vesicle(52, h - 14, 4.5)
                    }
                    vesicle(w - 30, 24, 6)
                    vesicle(w - 46, 34, 3)
                    context.stroke(
                        Path(svg: "M22 30c8-10 14 6 22-4"), with: edge, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                } else {
                    // Under Tor's arms, clear of the Load under it. The smallest widget has no room for it.
                    if h >= 165 {
                        mitochondrion(w - 34, h - 72, CGSize(width: 20, height: 9), "M-12 0c3-6 4 6 6 0s4 6 6 0 4 6 6 0")
                    }
                    vesicle(22, h - 62, 5)
                }
            }
        }
    }
}

/// Tor as the ATP score, in place of a circle: the watch face's drawing, on the card and with its line. He has his
/// arms where `place` has room for them, in the pose of his colour (`docs/three-cells.md`, "Tor's arms").
struct TorScore: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    let face: WidgetFace
    let width: CGFloat
    let place: Tor.Place
    /// In one colour he has no arms, but on the Body widget, where there is room (`docs/widget-cells.md`).
    var armsInOneColour = false

    var body: some View {
        let tor = Tor(face, arms: place.arms)
        TorPart(
            tor: tor, full: !oneColour, ground: .widget(card),
            pose: oneColour && !armsInOneColour ? nil : tor.pose(at: place)
        )
        .frame(width: width, height: width)
    }
}

/// The lighter blob Tor sits in: the cell's nucleus.
struct Nucleus: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card

    var body: some View {
        Uneven.nucleus.fill(oneColour ? .white.opacity(0.08) : Color(card.text).opacity(0.08))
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

/// The bar under a reading, as wide as it is given, the same on every widget (`docs/three-cells.md`, "The bars are
/// the same"): the card's line round its empty part, which is white, or the card itself on Night blue.
struct ReadingBar: View {
    /// What fills it. Parts are from 0 to 1.
    enum Content: Equatable {
        /// The part of the needed sleep that was slept, in the colour of the Sleep cell.
        case slept(Double, CellColour)
        /// The whole Load scale, with today's aim in Load's colour and a mark at the Load so far, as on Today.
        case load(aim: ClosedRange<Double>, mark: Double?, CellColour)
        /// Kcal eaten, striped. Over the target it is full, in coral.
        case kcal(Double, over: Bool)
        case protein(Double)
    }

    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    let content: Content
    var height: CGFloat = 11

    var body: some View {
        GeometryReader { box in
            // Inside the line, which is 2 wide.
            let inside = box.size.width - 4
            Canvas { context, size in draw(context, size) }
                .background(oneColour ? Color.clear : card.track.map(Color.init) ?? .clear)
                .frame(width: inside, height: height - 4)
                .clipShape(Capsule())
                .widgetAccentable()
                .padding(2)
                .overlay(Capsule().strokeBorder(oneColour ? .white : Color(card.line), lineWidth: 2))
                .overlay(alignment: .leading) {
                    if case .load(_, let mark?, _) = content {
                        // 4 of white with 2 of ink round it, centred on the Load.
                        LoadMark(height: height + 2).offset(x: inside * min(max(mark, 0), 1) - 2)
                    }
                }
        }
        .frame(height: height)
    }

    private func draw(_ context: GraphicsContext, _ size: CGSize) {
        func block(_ from: Double, _ to: Double, _ colour: Color) {
            let (a, b) = (size.width * min(max(from, 0), 1), size.width * min(max(to, 0), 1))
            context.fill(Path(CGRect(x: a, y: 0, width: b - a, height: size.height)), with: .color(colour))
        }
        /// On a white bar a colour is faint, so it has a line of 1 where it ends. Not where the bar itself ends.
        func end(_ part: Double, before: Bool = true) {
            guard !oneColour, let edge = card.aimEdge, part > 0, part < 1 else { return }
            let x = size.width * part - (before ? 1 : 0)
            context.fill(Path(CGRect(x: x, y: 0, width: 1, height: size.height)), with: .color(Color(edge)))
        }
        switch content {
        case .slept(let part, let colour):
            block(0, part, oneColour ? .white : Color(colour))
            end(part)
        case .protein(let part):
            block(0, part, oneColour ? .white : .lime)
            end(part)
        case .load(let aim, _, let colour):
            block(aim.lowerBound, aim.upperBound, oneColour ? .white.opacity(0.4) : Color(colour))
            end(aim.lowerBound, before: false)
            end(aim.upperBound)
        case .kcal(let part, let over):
            block(0, part, oneColour ? .white.opacity(0.7) : over ? .coral : .aqua)
            guard !oneColour else { return }
            var stripes = context
            stripes.clip(to: Path(CGRect(x: 0, y: 0, width: size.width * part, height: size.height)))
            let lean = size.height * 0.466
            for x in stride(from: 6.5, to: size.width + lean, by: 7.7) {
                stripes.stroke(
                    Path { $0.move(to: CGPoint(x: x, y: 0)); $0.addLine(to: CGPoint(x: x - lean, y: size.height)) },
                    with: .color(.ink), lineWidth: 1.2)
            }
            end(part)
        }
    }
}

private struct LoadMark: View {
    @Environment(\.oneColour) private var oneColour
    let height: CGFloat

    var body: some View {
        // In one colour an ink ring would be as white as the mark.
        RoundedRectangle(cornerRadius: 2).fill(.white).frame(width: 4, height: height)
            .padding(2)
            .background(oneColour ? Color.clear : .ink, in: RoundedRectangle(cornerRadius: 4))
    }
}

/// A reading beside Tor on a medium widget: its name, its number and its bar.
struct Stat: View {
    let name: String
    let reading: WidgetFace.Reading
    var bar: ReadingBar.Content?
    /// In place of the bar.
    var under: String?
    var right = false
    let barWidth: CGFloat

    var body: some View {
        VStack(alignment: right ? .trailing : .leading, spacing: 0) {
            // A long number is a little smaller. Longer still, its word goes up beside the name.
            ViewThatFits(in: .horizontal) {
                lines(name, 32, reading.unit)
                lines(name, 28, reading.unit)
                lines(name, 24, reading.unit)
                lines("\(name) \(reading.unit)", 28, "")
            }
            // The same height with a bar or without, so that the two sides stay level.
            Group {
                if let bar {
                    ReadingBar(content: bar).frame(width: barWidth)
                } else if let under {
                    // It may run a point or two past its column: Tor's body is further in at this height.
                    Text(under).font(Type.sans(14, .medium)).row(17).fixedSize()
                } else {
                    Color.clear.frame(width: barWidth)
                }
            }
            .frame(height: 17)
            .padding(.top, 3)
        }
    }

    private func lines(_ name: String, _ size: CGFloat, _ unit: String) -> some View {
        VStack(alignment: right ? .trailing : .leading, spacing: 0) {
            Text(name).font(Type.sans(16, .bold)).row(19)
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(reading.text).display(size).row(34)
                if !unit.isEmpty { Text(unit).font(Type.sans(14, .medium)).row(17) }
            }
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
