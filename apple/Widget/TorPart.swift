import FuelCore
import SwiftUI
import WidgetKit

/// Tor as the ATP score: in the colour of his band, with its eyes and the number, and no word. The live ATP has four ranges and
/// three colours: its top one has a spark on each side of the eyes. `tor` in
/// `docs/tor-everywhere/source/gen.py`. It is the ATP face parts and the Body screen on the watch, and the iPhone
/// widgets show the same drawing. A face that tints its parts, the lock screen and a tinted Home Screen keep only how
/// solid a colour is, so there the body takes the tint and the rest is white.
struct TorPart: View {
    /// What is behind Tor, which says where it has a line. He is lime on Go, orange on Ease off and red on Rest on all
    /// of them (`docs/three-cells.md`).
    enum Ground: Equatable {
        /// A watch face and the watch's Black look: no line. An old score or none is a dim body with a dim line.
        case black
        /// A light card on a watch face: the line round today's Tor. An old score or none look as on black.
        case card
        /// The watch's Light look, painted as Sleep and Load are beside him: an ink line round today's Tor, an old
        /// score is the dim body, and no score is white with a dashed line.
        case light
        /// The card of an iPhone widget (`docs/three-cells.md`): the card's line round every Tor, orange on Ease off and
        /// red on Rest, and no score with a dashed line.
        case widget(ScoreCard)
    }

    let tor: Tor
    /// False where only how solid a colour is counts.
    let full: Bool
    var ground = Ground.black
    /// His arms, where there is room for them. They follow his colour.
    var pose: Tor.Pose?

    /// The width of the line round him, in points: 2 on the iPhone, and 1.7 on the watch's Body screen, where he is
    /// 57 wide.
    var line = 2.0

    /// A band word this version does not know.
    private static let unknown = CellColour(0xFF9BDD)

    /// What he is painted in on the card of an iPhone widget and on the watch's Light look. Nil on a black ground, on
    /// a watch face and in one colour.
    private var paint: CellPaint? {
        guard full else { return nil }
        let on: CellGround
        switch ground {
        case .widget(let card): on = .card(card)
        case .light: on = .light
        case .black, .card: return nil
        }
        return switch tor.state {
        case .today(let band): CellPaint(band.map(CellLook.colour) ?? Self.unknown, on: on)
        case .old: .old(on: on)
        case .aged: .aged(on: on)
        case .noScore: .noScore(on: on)
        }
    }

    /// Drawn with a line of its own width, in place of the drawing's own.
    private var inked: Bool {
        guard full else { return false }
        return switch tor.state {
        case .today: ground != .black
        case .old, .aged, .noScore: paint != nil
        }
    }

    var body: some View {
        ZStack {
            if let pose {
                TorArms(pose: pose, hands: full ? colour : nil, line: full ? paint?.line.map(Color.init) ?? .ink : .white)
            }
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
        if let paint { return Color(paint.body) }
        return if case .today(let band?) = tor.state { Color(CellLook.colour(band)) } else { Color(Self.unknown) }
    }

    /// The number and the eyes.
    private var ink: Color {
        guard full else { return .white }
        if let paint { return Color(paint.ink) }
        return switch tor.state {
        case .today: .ink
        case .old, .aged: .dim
        case .noScore: Look.black.muted
        }
    }

    /// The z.
    private var small: Color {
        guard full else { return .white.opacity(0.8) }
        if let paint { return Color(paint.ink) }
        return .dim
    }

    /// A line of one width at every size, which a Canvas would cut at its edge.
    private var inkedBody: some View {
        let (fill, line, dash): (Color, Color, [CGFloat]) =
            if let paint {
                (Color(paint.body), paint.line.map(Color.init) ?? .clear, paint.dashed ? [2 * line, 2 * line] : [])
            } else {
                // Today's Tor on a light card of a watch face.
                (colour, .ink, [])
            }
        let width = self.line
        return TorShape().fill(fill)
            .overlay { TorShape().stroke(line, style: StrokeStyle(lineWidth: width, dash: dash)) }
            .background {
                // The thin light edge of a cell near the Violet card, outside its line.
                if let edge = paint?.edge { TorShape().stroke(Color(edge), lineWidth: width + 2 * CellLook.edgeWidth) }
            }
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
        for x in CellBox.eyes { context.eye(tor.eyes, at: x, ink: ink) }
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
        if tor.z {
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

/// Tor's arms, from the sides of his body, with a fist at the end of each. They reach past the box on both sides.
private struct TorArms: View {
    let pose: Tor.Pose
    /// The fists' colour. Without one they are only their line: in one colour.
    let hands: Color?
    let line: Color

    var body: some View {
        let style = StrokeStyle(lineWidth: 2, lineCap: .round)
        let sides = [pose.arm, pose.arm.mirrored]
        let arms = Path { path in
            for arm in sides {
                path.move(to: CGPoint(x: arm.from.x, y: arm.from.y))
                path.addCurve(
                    to: CGPoint(x: arm.to.x, y: arm.to.y), control1: CGPoint(x: arm.handle1.x, y: arm.handle1.y),
                    control2: CGPoint(x: arm.handle2.x, y: arm.handle2.y))
            }
        }
        let fists = Path { path in
            for arm in sides { path.addPath(.disc(arm.fist, Tor.fist)) }
        }
        ZStack {
            InBox(path: arms).stroke(line, style: style)
            if let hands {
                InBox(path: fists).fill(hands)
            } else {
                // An arm is behind the body and ends in its fist. Both are see-through here, so it is cut out of them.
                InBox(path: fists).fill(.black).blendMode(.destinationOut)
            }
            InBox(path: fists).stroke(line, style: style)
            if hands == nil { TorShape().fill(.black).blendMode(.destinationOut) }
        }
        .compositingGroup()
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

extension Color {
    init(_ colour: CellColour) { self = Color(hex: colour.hex).opacity(colour.opacity) }
}

extension Path {
    /// Corners in the box of 56, joined by straight lines.
    init(corners: [Tor.Point], closed: Bool = true) {
        self.init()
        addLines(corners.map { CGPoint(x: $0.x, y: $0.y) })
        if closed { closeSubpath() }
    }

    static func disc(_ centre: Tor.Point, _ radius: Double) -> Path { disc(centre.x, centre.y, radius) }

    static func disc(_ x: Double, _ y: Double, _ radius: Double) -> Path {
        Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: 2 * radius, height: 2 * radius))
    }
}

extension GraphicsContext {
    /// One of Tor's eyes at `x`. The three cells share them.
    func eye(_ eyes: Tor.Eyes, at x: Double, ink: Color) {
        let y = CellBox.eyeHeight
        var path = Path()
        switch eyes {
        case .open:
            fill(.disc(x, y, 2.5), with: .color(ink))
            fill(.disc(x + 0.9, y - 0.9, 0.8), with: .color(.white))
        case .half:
            // The lower half of an eye.
            path.addArc(
                center: CGPoint(x: x, y: y), radius: 2.6, startAngle: .zero, endAngle: .degrees(180), clockwise: false)
            path.closeSubpath()
            fill(path, with: .color(ink))
        case .shut:
            path.move(to: CGPoint(x: x - 2.6, y: y - 0.4))
            path.addQuadCurve(to: CGPoint(x: x + 2.6, y: y - 0.4), control: CGPoint(x: x, y: y + 2.4))
            stroke(path, with: .color(ink), style: StrokeStyle(lineWidth: 1.5, lineCap: .round))
        case .happy:
            path.move(to: CGPoint(x: x - 2.6, y: y + 1))
            path.addQuadCurve(to: CGPoint(x: x + 2.6, y: y + 1), control: CGPoint(x: x, y: y - 2.4))
            stroke(path, with: .color(ink), style: StrokeStyle(lineWidth: 1.6, lineCap: .round))
        }
    }
}

