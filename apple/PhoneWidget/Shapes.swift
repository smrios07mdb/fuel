import SwiftUI

// The drawings of `docs/today-health/source/gen.py` and `base.py`, with their SVG paths as they are there.

extension Path {
    /// An SVG path of the letters those drawings use: M L H V C S Q A Z, absolute or relative, A only for circles.
    init(svg text: String) {
        self.init()
        var numbers: [CGFloat] = []
        var (letter, number) = (Character(" "), "")
        var (at, start, control) = (CGPoint.zero, CGPoint.zero, CGPoint?.none)

        func close() {
            if let value = Double(number) { numbers.append(CGFloat(value)) }
            number = ""
        }
        func run() {
            defer { numbers = [] }
            let relative = letter.isLowercase
            func point(_ i: Int) -> CGPoint {
                CGPoint(x: numbers[i] + (relative ? at.x : 0), y: numbers[i + 1] + (relative ? at.y : 0))
            }
            func each(_ count: Int, _ step: () -> Void) {
                while numbers.count >= count {
                    step()
                    numbers.removeFirst(count)
                }
            }
            var next: CGPoint?
            switch letter.uppercased() {
            case "M":
                var first = true
                each(2) {
                    at = point(0)
                    if first { move(to: at); start = at } else { addLine(to: at) }
                    first = false
                }
            case "L": each(2) { at = point(0); addLine(to: at) }
            case "H": each(1) { at.x = numbers[0] + (relative ? at.x : 0); addLine(to: at) }
            case "V": each(1) { at.y = numbers[0] + (relative ? at.y : 0); addLine(to: at) }
            case "Q": each(4) { let c = point(0); at = point(2); addQuadCurve(to: at, control: c) }
            case "C":
                each(6) {
                    let (a, b) = (point(0), point(2))
                    at = point(4)
                    addCurve(to: at, control1: a, control2: b)
                    next = b
                }
            case "S":
                next = control
                each(4) {
                    let a = next.map { CGPoint(x: 2 * at.x - $0.x, y: 2 * at.y - $0.y) } ?? at
                    let b = point(0)
                    at = point(2)
                    addCurve(to: at, control1: a, control2: b)
                    next = b
                }
            case "A":
                each(7) {
                    let to = point(5)
                    arc(from: at, to: to, radius: numbers[0], large: numbers[3] != 0, clockwise: numbers[4] != 0)
                    at = to
                }
            case "Z": closeSubpath(); at = start
            default: break
            }
            control = next
        }

        for sign in text {
            if sign.isLetter {
                close()
                run()
                letter = sign
            } else if sign == "-" || sign == " " || sign == "," || (sign == "." && number.contains(".")) {
                close()
                if sign == "-" || sign == "." { number = String(sign) }
            } else {
                number.append(sign)
            }
        }
        close()
        run()
    }

    /// The arc of a circle, by the rules of SVG.
    private mutating func arc(from a: CGPoint, to b: CGPoint, radius: CGFloat, large: Bool, clockwise: Bool) {
        let (dx, dy) = (b.x - a.x, b.y - a.y)
        let length = hypot(dx, dy)
        guard length > 0 else { return }
        let r = max(radius, length / 2)
        let height = (r * r - length * length / 4).squareRoot() * (large == clockwise ? -1 : 1)
        let centre = CGPoint(x: (a.x + b.x) / 2 - height * dy / length, y: (a.y + b.y) / 2 + height * dx / length)
        // SwiftUI counts with y up, so its clockwise is the other one.
        addArc(
            center: centre, radius: r, startAngle: .radians(atan2(a.y - centre.y, a.x - centre.x)),
            endAngle: .radians(atan2(b.y - centre.y, b.x - centre.x)), clockwise: !clockwise)
    }

    static func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: x - r, y: y - r, width: 2 * r, height: 2 * r))
    }
}

/// One shape of a drawing. With no `line` it is only filled.
struct Piece {
    let path: Path
    var fill: Color?
    var line: CGFloat? = 2

    init(_ path: Path, _ fill: Color? = nil, line: CGFloat? = 2) { (self.path, self.fill, self.line) = (path, fill, line) }
    init(_ svg: String, _ fill: Color? = nil, line: CGFloat? = 2) { self.init(Path(svg: svg), fill, line: line) }
}

/// Pieces on top of each other in a box of `box`. In one colour it is a line drawing: what was ink is solid, and other
/// fills only cover the lines under them.
struct Drawing: View {
    @Environment(\.oneColour) private var oneColour
    let pieces: [Piece]
    let box: CGSize
    let width: CGFloat

    var body: some View {
        Canvas { context, size in
            let scale = size.width / box.width
            context.scaleBy(x: scale, y: scale)
            for piece in pieces {
                if let fill = piece.fill {
                    if oneColour, fill != .ink {
                        var cut = context
                        cut.blendMode = .clear
                        cut.fill(piece.path, with: .color(.black))
                    } else {
                        context.fill(piece.path, with: .color(oneColour ? .white : fill))
                    }
                }
                if let line = piece.line {
                    context.stroke(
                        piece.path, with: .color(oneColour ? .white : .ink),
                        style: StrokeStyle(lineWidth: line, lineCap: .round, lineJoin: .round))
                }
            }
        }
        .frame(width: width, height: width * box.height / box.width)
    }
}

extension EnvironmentValues {
    /// True where iOS draws the widget in one colour: the lock screen, and a tinted or clear Home Screen. There only how
    /// solid a colour is counts, so an ink edge would be as white as what it goes round.
    @Entry var oneColour = false
}

// MARK: Tor

enum TorDrawing {
    private static let body = "M32 9c12 0 21 8 22 20s-6 24-21 24S10 45 10 31 20 9 32 9z"

    static func awake() -> [Piece] {
        [
            Piece(body, .lime, line: 2.5), Piece(.circle(42, 21, 3), .white, line: 2.5),
            Piece(.circle(24, 30, 2.6), .ink, line: nil), Piece(.circle(38, 30, 2.6), .ink, line: nil),
            Piece("M26 38q5 4 10 0", line: 2.5),
        ]
    }

    static func proud() -> [Piece] {
        [
            Piece("M11 36c-7 1-9-6-5-11M53 36c7 1 9-6 5-11", line: 2.5),
            Piece(.circle(6, 23, 3.5), .lime, line: 2.5), Piece(.circle(58, 23, 3.5), .lime, line: 2.5),
            Piece(body, .lime, line: 2.5), Piece(.circle(42, 21, 3), .white, line: 2.5),
            Piece("M21 31q3-4 6 0M35 31q3-4 6 0", line: 2.5), Piece("M25 38q6 7 12 0z", .ink, line: 2.5),
        ]
    }

    static func asleep() -> [Piece] {
        [
            Piece(body, .violetTint, line: 2.5), Piece("M21 31q3 3 6 0M35 31q3 3 6 0M29 39q2 1.500 4 0", line: 2.5),
            Piece("M47 4h7l-7 7h7", line: 2.5),
        ]
    }

    /// `tor_line` of `docs/widgets/source/gen.py`, for the lock screen: a body and a face, and nothing else.
    static func line(asleep: Bool) -> [Piece] {
        [Piece(body, line: 3)]
            + (asleep
                ? [Piece("M21 31q3 3 6 0M35 31q3 3 6 0M29 39q2 1.500 4 0", line: 3)]
                : [
                    Piece(.circle(24, 30, 2.8), .ink, line: nil), Piece(.circle(38, 30, 2.8), .ink, line: nil),
                    Piece("M26 38q5 4 10 0", line: 3),
                ])
    }
}

// MARK: The icons

enum IconDrawing {
    case sleep, hrv, resting, breathing, burn, load, kcal, protein

    private static let heart = "M16 27C6 20 4 14.500 4 11.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3-2 8.500-12 15.500z"

    /// Pink tint, or aqua for food.
    var tint: Color { self == .protein ? Color(hex: 0xD8F8F4) : Color(hex: 0xFFE4F5) }

    /// In a box of 32.
    var pieces: [Piece] {
        switch self {
        case .sleep:
            [
                Piece("M16 7c5 0 9 3.500 9.500 8.500S23 26 16.500 26 6.500 22.500 6.500 16 11 7 16 7z", .violetTint),
                Piece("M11.500 16.500q1.500 1.500 3 0M17.500 16.500q1.500 1.500 3 0M15 20.500q1 .800 2 0"),
                Piece("M23 3h4l-4 4h4", line: 1.6),
            ]
        case .hrv: [Piece(Self.heart, .pink), Piece("M7.500 15h4l2-4 3 8 2-4h6")]
        case .resting:
            [Piece(Self.heart, .pink), Piece("M9.500 13.500q1.500 1.500 3 0M19.500 13.500q1.500 1.500 3 0M15 18q1 .800 2 0")]
        case .breathing:
            [
                Piece("M13 13.500h6M13 18.500h6"), Piece(.circle(9, 16, 6), .violetTint),
                Piece(.circle(23, 16, 6), .violetTint),
            ]
        case .burn: [Piece("M18.500 3L8 18h6.500L12 29l12-16h-7z", .sun)]
        case .load:
            [
                Piece(Path(roundedRect: CGRect(x: 4, y: 8, width: 24, height: 16), cornerRadius: 5), .pink),
                Piece("M11.500 8.500l-2.500 15M17.500 8.500l-2.500 15M23.500 8.500l-2.500 15"),
            ]
        case .kcal:
            [
                Piece(Path(roundedRect: CGRect(x: 3, y: 9, width: 26, height: 14), cornerRadius: 7), .aqua),
                Piece("M8 16c1.500-4 2.500 4 4 0s2.500 4 4 0 2.500 4 4 0 2.500 4 4 0"),
            ]
        case .protein:
            [
                Piece("M11 11l11 4.500M11 11l2.500 12"), Piece(.circle(11, 11, 6), .lime),
                Piece(.circle(22.5, 15.5, 5), .aqua), Piece(.circle(13.5, 24, 4), .sun),
            ]
        }
    }
}

// MARK: Uneven rounds

/// A rectangle whose corners each have a width and a height of their own, as CSS draws them, clockwise from the top left.
struct Uneven: Shape {
    let corners: [CGSize]
    /// The corners are parts of the whole, not points.
    var parts = false

    static let membrane = Uneven(corners: [
        CGSize(width: 24, height: 20), CGSize(width: 19, height: 26), CGSize(width: 26, height: 19),
        CGSize(width: 20, height: 24),
    ])
    static let compactMembrane = Uneven(corners: [
        CGSize(width: 21, height: 18), CGSize(width: 18, height: 22), CGSize(width: 22, height: 18),
        CGSize(width: 18, height: 21),
    ])
    static let nucleus = Uneven(
        corners: [
            CGSize(width: 0.47, height: 0.55), CGSize(width: 0.53, height: 0.46), CGSize(width: 0.44, height: 0.54),
            CGSize(width: 0.56, height: 0.45),
        ], parts: true)

    func path(in rect: CGRect) -> Path {
        let c = corners.map {
            parts ? CGSize(width: $0.width * rect.width, height: $0.height * rect.height) : $0
        }
        // How far a curve's handles go to make a quarter of an ellipse.
        let k: CGFloat = 1 - 0.5523
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + c[0].width, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX - c[1].width, y: rect.minY))
        path.addCurve(
            to: CGPoint(x: rect.maxX, y: rect.minY + c[1].height),
            control1: CGPoint(x: rect.maxX - c[1].width * k, y: rect.minY),
            control2: CGPoint(x: rect.maxX, y: rect.minY + c[1].height * k))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY - c[2].height))
        path.addCurve(
            to: CGPoint(x: rect.maxX - c[2].width, y: rect.maxY),
            control1: CGPoint(x: rect.maxX, y: rect.maxY - c[2].height * k),
            control2: CGPoint(x: rect.maxX - c[2].width * k, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX + c[3].width, y: rect.maxY))
        path.addCurve(
            to: CGPoint(x: rect.minX, y: rect.maxY - c[3].height),
            control1: CGPoint(x: rect.minX + c[3].width * k, y: rect.maxY),
            control2: CGPoint(x: rect.minX, y: rect.maxY - c[3].height * k))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.minY + c[0].height))
        path.addCurve(
            to: CGPoint(x: rect.minX + c[0].width, y: rect.minY),
            control1: CGPoint(x: rect.minX, y: rect.minY + c[0].height * k),
            control2: CGPoint(x: rect.minX + c[0].width * k, y: rect.minY))
        path.closeSubpath()
        return path
    }
}
