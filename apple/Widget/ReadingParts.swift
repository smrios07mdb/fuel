import FuelCore
import SwiftUI
import WidgetKit

// What the two face parts of Today's readings draw (`docs/watch-look.md`, "Today's readings on the face"). The words and
// states are `ReadingFace`'s. `docs/design/dec31-watch-readings/source/face.sh` draws these views on a Mac.

/// What a part stands on. A face of one colour takes the colours and keeps only how solid each is.
enum FaceGround {
    case dark, light, tint

    init(_ mode: WidgetRenderingMode, _ scheme: ColorScheme) {
        self = mode != .fullColor ? .tint : scheme == .light ? .light : .dark
    }

    var text: Color { self == .light ? .ink : .white }
    var muted: Color {
        switch self {
        case .dark: Look.black.muted
        case .light: Look.light.muted
        case .tint: .white.opacity(0.7)
        }
    }
    /// A number that is not of now. On a light face dim is too faint to read, so it is Look's old colour for Light.
    var old: Color {
        switch self {
        case .dark: Look.black.old
        case .light: Look.light.old
        case .tint: .white.opacity(0.5)
        }
    }

    /// Lime and sun cannot be read on a light face, so its arrows are ink.
    func arrow(_ tone: ReadingList.Chip.Tone) -> Color {
        guard self == .dark else { return text }
        return switch tone {
        case .good: .lime
        case .look: .sun
        case .neither: .white
        }
    }
}

/// A reading's drawing, which is the iPhone's (`ReadingIcon`). In one colour its shapes are solid, and the ink lines are
/// cut out of them, so that a face stays a face.
struct ReadingIconView: View {
    let id: String
    let ground: FaceGround

    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / ReadingIcon.box, y: size.height / ReadingIcon.box)
            for piece in ReadingIcon.pieces(id) { draw(piece, &context) }
        }
        .accessibilityHidden(true)
    }

    private func draw(_ piece: ReadingIcon.Piece, _ context: inout GraphicsContext) {
        let path = Path(piece.path)
        let line = StrokeStyle(lineWidth: piece.width, lineCap: .round, lineJoin: .round)
        let tint = ground == .tint
        let ink = GraphicsContext.Shading.color(.ink)
        /// Takes away what is drawn there already.
        var cut = context
        cut.blendMode = .destinationOut
        let gone = GraphicsContext.Shading.color(.black)
        switch piece.role {
        case .shape(let fill):
            // A hollow, such as the middle of a blood cell.
            if tint && fill == .pinkTint {
                cut.fill(path, with: gone)
            } else if ground == .light {
                context.fill(path, with: .color(Self.colour(fill)))
                context.stroke(path, with: ink, style: line)
            } else {
                // The line goes under the fill, so that the shape keeps its size and what lies over another is set apart.
                if tint { cut.stroke(path, with: gone, style: line) } else { context.stroke(path, with: ink, style: line) }
                context.fill(path, with: .color(tint ? .white : Self.colour(fill)))
            }
        case .flat(let fill):
            context.fill(path, with: .color(tint ? .white : Self.colour(fill)))
        case .dot:
            if tint { cut.fill(path, with: gone) } else { context.fill(path, with: ink) }
        case .detail, .under:
            if tint { cut.stroke(path, with: gone, style: line) } else { context.stroke(path, with: ink, style: line) }
        case .line:
            context.stroke(path, with: .color(ground.text), style: line)
        case .paint(let fill):
            context.stroke(path, with: .color(tint ? .white : Self.colour(fill)), style: line)
        }
    }

    private static func colour(_ fill: ReadingIcon.Fill) -> Color {
        switch fill {
        case .lime: .lime
        case .pink: .pink
        case .aqua: .aqua
        case .lilac: Color(hex: 0xB5A1FF)
        case .white: .white
        case .violetTint: .violetTint
        case .pinkTint: .pinkTint
        }
    }
}

extension Path {
    /// A piece of a drawing, in its box.
    init(_ steps: [ReadingIcon.Step]) {
        self.init()
        func at(_ point: Tor.Point) -> CGPoint { CGPoint(x: point.x, y: point.y) }
        for step in steps {
            switch step {
            case .move(let to): move(to: at(to))
            case .line(let to): addLine(to: at(to))
            case .curve(let one, let two, let to): addCurve(to: at(to), control1: at(one), control2: at(two))
            case .quad(let control, let to): addQuadCurve(to: at(to), control: at(control))
            case .close: closeSubpath()
            }
        }
    }
}

/// The arrow against usual: the iPhone's filled triangle.
private struct ReadingArrow: Shape {
    let up: Bool

    func path(in rect: CGRect) -> Path {
        let (point, foot) = up ? (rect.minY, rect.maxY) : (rect.maxY, rect.minY)
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: foot))
        path.addLine(to: CGPoint(x: rect.midX, y: point))
        path.addLine(to: CGPoint(x: rect.maxX, y: foot))
        path.closeSubpath()
        return path
    }
}

/// The round part: the drawing and the arrow, then the number. The drawing of part 3 is 40 across.
struct RoundReading: View {
    let item: ReadingFace.Item
    let ground: FaceGround

    var body: some View {
        GeometryReader { space in
            let side = min(space.size.width, space.size.height)
            let unit = side / 40
            ZStack {
                back(unit)
                VStack(spacing: -1 * unit) {
                    HStack(spacing: 2 * unit) {
                        ReadingIconView(id: item.id, ground: ground)
                            .frame(width: 15 * unit, height: 15 * unit)
                            .widgetAccentable()
                        if let up = item.up {
                            ReadingArrow(up: up).fill(ground.arrow(item.tone))
                                .frame(width: 8 * unit, height: 7 * unit)
                        }
                    }
                    Text(item.small).display((item.small.count < 4 ? 17 : 14) * unit)
                        .foregroundStyle(item.dim ? ground.old : ground.text)
                        .lineLimit(1).minimumScaleFactor(0.7)
                        .frame(height: 18 * unit)
                        // A light face has an ink ring, and the circle is narrow at the foot of the number.
                        .padding(.horizontal, (ground == .light ? 6 : 3) * unit)
                }
            }
            .frame(width: side, height: side)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(item.spoken)
    }

    @ViewBuilder private func back(_ unit: CGFloat) -> some View {
        switch ground {
        case .dark: Circle().fill(Color(hex: 0x1B1638))
        case .light: Circle().fill(Color.white).overlay(Circle().strokeBorder(Color.ink, lineWidth: 1.5 * unit))
        case .tint: Circle().fill(Color.white.opacity(0.16))
        }
    }
}

/// The wide part, and the card in the Smart Stack: a line for each of two readings, with the short name, the number, and
/// the arrow with how far from usual.
struct WideReadings: View {
    let wide: ReadingFace.Wide
    let ground: FaceGround

    var body: some View {
        Group {
            if let note = wide.note {
                Text(note).font(Type.sans(14, .medium)).foregroundStyle(ground.text)
                    .lineLimit(3).minimumScaleFactor(0.8)
                    .frame(maxWidth: .infinity, alignment: .leading)
            } else {
                Grid(alignment: .trailing, horizontalSpacing: 6, verticalSpacing: 3) {
                    ForEach(wide.items) { item in
                        GridRow(alignment: .firstTextBaseline) {
                            Text(item.short).font(Type.sans(14, .bold)).foregroundStyle(ground.muted)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .gridColumnAlignment(.leading)
                            Text(item.number).display(17).foregroundStyle(item.dim ? ground.old : ground.text)
                            mark(item)
                        }
                        .lineLimit(1).minimumScaleFactor(0.7)
                    }
                }
            }
        }
        .padding(.horizontal, 4)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(wide.spoken)
    }

    /// The arrow with how far from usual, "Same", or when a count over an hour old was made.
    @ViewBuilder private func mark(_ item: ReadingFace.Item) -> some View {
        if let time = item.time {
            Text(time).font(Type.sans(14, .bold)).foregroundStyle(ground.old)
        } else if let amount = item.amount {
            HStack(spacing: 3) {
                if let up = item.up { ReadingArrow(up: up).frame(width: 8, height: 7) }
                Text(amount).font(Type.sans(14, .bold))
            }
            .foregroundStyle(item.up == nil ? ground.text : ground.arrow(item.tone))
        } else {
            // Keeps the numbers in their column. A clear shape would take a share of the room from the names.
            Text(verbatim: "")
        }
    }
}
