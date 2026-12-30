import Foundation

/// What the drawing is put on.
public enum DrawingGround: CaseIterable, Sendable {
    /// The violet cell of an iPhone widget.
    case violet
    case light, black
    /// One colour: a tinted face, a tinted or clear Home Screen or the lock screen, where only how solid a colour is
    /// counts.
    case tint
}

/// The numbers the heart is drawn from, in a box of 56 (`heart` in `docs/cell-looks/source/heart.py`). The heights are
/// level, though the heart is tilted.
public struct LoadDrawing: Equatable, Sendable {
    public enum State: Equatable, Sendable { case today, old, noScore }

    /// From the top of the box down to its foot.
    public struct Span: Equatable, Sendable {
        public let top, bottom: Double
    }

    public static let box = 56.0
    /// Where a Load of 0 stands, and where one at the top of its scale does: the foot of the heart and the top of its
    /// body. The two vessels stand above that.
    public static let foot = 53.0
    public static let high = 11.0

    public let state: State
    /// The Load with one decimal, or two dashes.
    public let number: String
    /// Where the pink starts, down to the foot. Nil with nothing done.
    public let level: Double?
    /// What is over the aim, in red: from the Load down to the top of the aim. Nil unless the Load is over it, both
    /// as they show.
    public let over: Span?
    /// The two marks on the wall, from the high end of the aim down to the low end. Nil with no aim or no score of
    /// today.
    public let marks: Span?

    public init(_ face: BodyFace) {
        let state: State = face.load == .unknown ? .noScore : face.load.old ? .old : .today
        self.init(state, face.load.text, face.load.part, state == .today ? face.loadAim : nil)
    }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace) {
        let state: State = face.load == .unknown ? .noScore : .today
        self.init(state, face.load.text, face.load.part, state == .today ? face.aimPart : nil)
    }

    /// `part` and `aim` are how far along the scale they are, from 0 to 1.
    private init(_ state: State, _ number: String, _ part: Double, _ aim: ClosedRange<Double>?) {
        func height(_ part: Double) -> Double { Self.foot - (Self.foot - Self.high) * part }
        (self.state, self.number) = (state, number)
        level = state != .noScore && part > 0 ? height(part) : nil
        over = aim.flatMap { part > $0.upperBound ? Span(top: height(part), bottom: height($0.upperBound)) : nil }
        marks = aim.map { Span(top: height($0.upperBound), bottom: height($0.lowerBound)) }
    }
}

/// Load as a cell like Tor, with a barbell across its chest (`docs/three-cells.md`, "Load"). Measures are in a box of
/// 56, as `load_cell` of `docs/three-cells/source/barbell.py` draws it. The iPhone widgets draw it. Only the
/// watch still draws `LoadDrawing` above, until it takes this one.
public struct LoadCell: Equatable, Sendable {
    /// Where today's Load is against its aim.
    public enum Aim: Equatable, Sendable, CaseIterable { case under, inside, over }

    public enum State: Equatable, Sendable {
        /// Today's Load. Nil with no aim, as with under 7 days of Load.
        case today(Aim?)
        case old, noScore
    }

    /// Shut tight is Load over its aim.
    public enum Eyes: Equatable, Sendable { case open, happy, tight, shut }

    public typealias Point = Tor.Point

    /// One plate of the barbell: its middle, its size, its turn in degrees about its middle, and its round corner.
    public struct Plate: Equatable, Sendable {
        public let x, y, width, height, turn, corner: Double
    }

    /// One of the four lines across the wall, from its top left. Its corners are rounded by 0.5.
    public struct Line: Equatable, Sendable {
        public let x, y, width, height: Double
    }

    /// The bar: from its left end to its right, and the handle of its curve between them. Over the aim it bends.
    public struct Bar: Equatable, Sendable {
        public let from, handle, to: Point
        public let bent: Bool
    }

    public let state: State
    /// The Load with one decimal, or two dashes. An old score keeps its number.
    public let number: String
    /// Under the aim: where the fill ends, down to the foot. Above it the cell is pale. At the foot with nothing done,
    /// and at the lower lines as Load reaches the aim's low end. Nil in every other state: the whole body has one
    /// colour.
    public let fillFrom: Double?

    public init(_ face: BodyFace) {
        let state: BodyFace.Dial? = face.load == .unknown ? nil : face.load
        self.init(state, old: face.load.old, aim: face.loadAim)
    }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace) {
        self.init(face.load == .unknown ? nil : face.load, old: false, aim: face.aimPart)
    }

    /// `aim` is on the scale of the dial's part, from 0 to 1. Both are as they show, with one decimal.
    private init(_ dial: BodyFace.Dial?, old: Bool, aim: ClosedRange<Double>?) {
        number = dial?.text ?? BodyFace.Dial.unknown.text
        guard let dial, !old else {
            (state, fillFrom) = (dial == nil ? .noScore : .old, nil)
            return
        }
        guard let aim else {
            (state, fillFrom) = (.today(nil), nil)
            return
        }
        // An aim that starts at 0 has no under: the cell has its colour from the first minute.
        if dial.part < aim.lowerBound {
            state = .today(.under)
            fillFrom = CellBox.foot - (CellBox.foot - Self.lowLines) * dial.part / aim.lowerBound
        } else {
            (state, fillFrom) = (.today(dial.part > aim.upperBound ? .over : .inside), nil)
        }
    }

    /// The face says the state too.
    public var eyes: Eyes {
        switch state {
        case .today(.inside): .happy
        case .today(.over): .tight
        case .today(.under), .today(nil): .open
        case .old, .noScore: .shut
        }
    }

    /// The colours it is drawn in. Red is over the aim and lilac is no aim, whatever the choice.
    public func paint(_ choice: LoadColour = .first, on ground: CellGround) -> CellPaint {
        switch state {
        case .today(.over): CellPaint(CellLook.red, on: ground)
        case .today(nil): CellPaint(CellLook.lilac, on: ground)
        case .today: CellPaint(choice.colour, pale: choice.pale, on: ground)
        case .old: .old(on: ground)
        case .noScore: .noScore(on: ground)
        }
    }

    /// Load's number has four characters, with the point, so it is smaller than the 22 of Sleep and ATP.
    public static let numberSize = 19.0

    // MARK: The shapes

    /// The body: Tor's outline with another start, so it is his sibling and not his copy.
    public static let outline = Tor.blob(seed: 2.1)

    /// The height of the bar, and where it ends on each side.
    private static let (barHeight, barEnd) = (20.0, 3.4)
    /// How far the ends of the bar drop over the aim.
    private static let bend = 1.2

    private var bent: Double { state == .today(.over) ? Self.bend : 0 }

    public var bar: Bar {
        let (y, box) = (Self.barHeight, CellBox.box)
        return Bar(
            from: Point(x: Self.barEnd, y: y + bent), handle: Point(x: box / 2, y: y - bent),
            to: Point(x: box - Self.barEnd, y: y + bent), bent: bent > 0)
    }

    /// The bar is 2 thick with round ends. The darker line under it, on Black and in one colour, is 3.6, and 0.8 round
    /// a plate.
    public static let (barWidth, barCaseWidth, plateCaseWidth) = (2.0, 3.6, 0.8)

    /// The plates, left side first, the outer one first. They say the state too: collars only with no aim, an old score
    /// or none; small plates under the aim; large ones inside; and over it one more plate a side, on the bent bar.
    public var plates: [Plate] {
        let (width, height) =
            switch state {
            case .today(.under): (3.6, 8.0)
            case .today(.inside), .today(.over): (4.4, 10.0)
            case .today(nil), .old, .noScore: (2.4, 5.2)
            }
        let middle = CellBox.box / 2
        func onBar(_ x: Double) -> Double {
            let along = 1 - abs(x - middle) / 26.4
            return Self.barHeight + (bent > 0 ? bent * (1 - 2 * along * along) : 0)
        }
        func plate(_ x: Double, _ width: Double, _ height: Double, _ side: Double) -> Plate {
            Plate(
                x: x, y: onBar(x), width: width, height: height, turn: side * bent * 4,
                corner: min(1.3, width / 2, height / 2))
        }
        return [(-1.0, 6.2), (1.0, CellBox.box - 6.2)].flatMap { side, x in
            [plate(x, width, height, side)] + (bent > 0 ? [plate(x - side * 4.3, 2.6, 6.0, side)] : [])
        }
    }

    /// The two hands on the bar: a fist in the body's colour, with a line of 1.1 round it.
    public var hands: [CellBox.Round] {
        [14.5, 41.5].map { CellBox.Round(centre: Point(x: $0, y: Self.barHeight - bent * 0.55), radius: 2.1) }
    }

    public static let fistLineWidth = 1.1

    /// The middle of the upper lines and of the lower ones, which the fill runs to, and how thick a line is.
    public static let (highLines, lowLines, lineWidth) = (29.0, 34.6, 2.2)

    /// Two ink lines on each side, across the wall: the upper pair first, the left one first. They are fixed marks, in
    /// the same place at every aim: under the plates and beside the number, where the cell is widest. Each runs from
    /// 1.2 outside the wall to 6.9 from the edge of the box.
    public static let fixedLines: [Line] = [highLines, lowLines].flatMap { y -> [Line] in
        let (outside, inside) = (1.2, 6.9)
        let wall = wall(at: y)
        return [
            Line(x: wall.left - outside, y: y - lineWidth / 2, width: inside - wall.left + outside, height: lineWidth),
            Line(
                x: CellBox.box - inside, y: y - lineWidth / 2, width: wall.right + outside - CellBox.box + inside,
                height: lineWidth),
        ]
    }

    /// The four lines, while there is an aim. With no aim, an old score or none there are no lines and no fill.
    public var lines: [Line] {
        if case .today(.some) = state { Self.fixedLines } else { [] }
    }

    /// Where the body's wall is at this height.
    static func wall(at y: Double) -> (left: Double, right: Double) {
        let corners = outline
        let crossings = corners.indices.compactMap { i -> Double? in
            let (a, b) = (corners[i], corners[(i + 1) % corners.count])
            guard (a.y - y) * (b.y - y) <= 0, a.y != b.y else { return nil }
            return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)
        }
        return (crossings.min() ?? 0, crossings.max() ?? CellBox.box)
    }

    /// Under this width the sweat drop is left out.
    public static let smallest = 44.0

    /// A sweat drop falls over the aim, where the drawing is this wide or wider.
    public func sweats(width: Double) -> Bool { state == .today(.over) && width >= Self.smallest }

    /// The sweat drop, on the brow beside the right eye, as corners: white, with a line of 1 round it. It is inside
    /// the body, so a round part cannot cut it off.
    public static let drop: [Point] = {
        let (dx, dy) = (-2.5, 2.0)
        func p(_ x: Double, _ y: Double) -> Point { Point(x: x + dx, y: y + dy) }
        let (tip, left, right) = (p(44.8, 6.4), p(42.5, 11.1), p(47.1, 11.1))
        // Round at the foot, from the left to the right.
        let foot = (1..<12).map { i -> Point in
            let angle = Double.pi * (1 - Double(i) / 12)
            return p(44.8 + 2.3 * cos(angle), 11.1 + 2.3 * sin(angle))
        }
        return [tip] + CellBox.curve(tip, p(42.9, 9.0), p(42.5, 10.2), left, steps: 8) + foot + [right]
            + CellBox.curve(right, p(47.1, 10.2), p(46.7, 9.0), tip, steps: 8).dropLast()
    }()

    /// An eye shut tight, at `x`: a line 1.6 thick with round ends and a round corner. The two point at each other.
    public static func tightEye(at x: Double) -> [Point] {
        let (y, out) = (CellBox.eyeHeight, x < CellBox.box / 2 ? -2.0 : 2.0)
        return [Point(x: x + out, y: y - 2.2), Point(x: x - out, y: y), Point(x: x + out, y: y + 2.2)]
    }
}
