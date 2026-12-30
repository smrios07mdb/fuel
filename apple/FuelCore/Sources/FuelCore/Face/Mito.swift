import Foundation

/// Sleep as a mitochondrion (`docs/today-health.md`, "Sleep is a mitochondrion"): a bean with a double wall, and folds
/// that reach in from the top and the foot in turn. The pink part is the score. Measures are in a box of 56, as in `bean`
/// of `docs/cell-looks/source/gen.py`. All but the number is tilted about the middle of the box.
public struct Mito: Equatable, Sendable {
    public enum State: Equatable, Sendable { case today, old, noScore }
    public typealias Point = Tor.Point

    /// One fold, from the wall it starts at to its tip.
    public struct Fold: Equatable, Sendable {
        public let x, from, to: Double
    }

    public static let box = 56.0
    /// In degrees. The edge of the pink tilts with the bean.
    public static let tilt = -10.0
    private static let halfWidth = 26.5
    private static let halfHeight = 17.5
    /// 2 would be an oval, and more is squarer.
    private static let squareness = 2.7
    private static let bend = 4.6
    private static let wall = 3.1

    public let state: State
    /// The score, or two dashes.
    public let number: String
    /// Where the pink ends, from the left of the box, before the tilt. At the bean's left end with no score.
    public let litTo: Double

    private init(_ dial: BodyFace.Dial) {
        state = dial == .unknown ? .noScore : dial.old ? .old : .today
        number = dial.text
        litTo = Self.box / 2 - Self.halfWidth + 2 * Self.halfWidth * (state == .noScore ? 0 : dial.part)
    }

    public init(_ face: BodyFace) { self.init(face.sleep) }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace) { self.init(face.sleep) }

    /// What bends the oval into a bean, at `x` from the middle.
    private static func lift(_ x: Double) -> Double { bend * ((x / halfWidth) * (x / halfWidth) - 0.4) }

    private static func shape(inset: Double) -> [Point] {
        let (a, b, middle) = (halfWidth - inset, halfHeight - inset, box / 2)
        return (0..<96).map { i in
            let turn = 2 * Double.pi * Double(i) / 96
            let (c, s) = (cos(turn), sin(turn))
            let x = (c < 0 ? -a : a) * pow(abs(c), 2 / squareness)
            let y = (s < 0 ? -b : b) * pow(abs(s), 2 / squareness)
            return Point(x: middle + x, y: middle + y + lift(x))
        }
    }

    /// The outer wall and the inner one, as corners.
    public static let outer = shape(inset: 0)
    public static let inner = shape(inset: wall)

    /// Nine folds, 5 apart, from the top wall and the foot in turn. Beside the number they are long, behind it short.
    public static let folds: [Fold] = (0..<9).map { i in
        let x = Double(5 * i - 20)
        let part = abs(x / (halfWidth - wall))
        let half = (halfHeight - wall) * pow(max(0, 1 - pow(part, squareness)), 1 / squareness)
        let long = 2 * half * (abs(x) > 12 ? 0.64 : 0.2)
        let middle = box / 2 + lift(x)
        // It starts 1 behind the wall, which hides its round end.
        let down = i % 2 == 0
        return Fold(
            x: box / 2 + x, from: down ? middle - half - 1 : middle + half + 1,
            to: down ? middle - half + long : middle + half - long)
    }
}

/// Sleep as a cell asleep (`docs/three-cells.md`, "Sleep"): a bean as tall as Tor, in its nightcap, in one flat
/// colour that follows the score. Measures are in a box of 56, as `sleep_cell` of
/// `docs/three-cells/source/barbell.py` draws it. The iPhone widgets draw it. Only the watch still draws
/// `Mito` above, until it takes this one.
public struct SleepCell: Equatable, Sendable {
    /// The three colours. Their steps are in `scores.json`, under `sleep.steps`.
    public enum Range: Equatable, Sendable, CaseIterable { case good, medium, bad }

    public enum State: Equatable, Sendable {
        case today(Range)
        case old, noScore
    }

    /// Asleep, eyes half open, and wide awake with bags. A sleeper with shut eyes is never red.
    public enum Eyes: Equatable, Sendable { case shut, half, awake }

    public typealias Point = Tor.Point

    public let state: State
    /// The score, or two dashes. An old score keeps its number.
    public let number: String
    /// Two sparks, on a good night from the step `sparks` up.
    public let sparks: Bool

    private init(_ dial: BodyFace.Dial, _ steps: ScoreSettings.Sleep.Steps) {
        number = dial.text
        // The steps are held against the score as it shows, so that 67 on screen is blue.
        guard dial != .unknown, let score = Double(dial.text) else {
            (state, sparks) = (.noScore, false)
            return
        }
        if dial.old {
            (state, sparks) = (.old, false)
        } else {
            state = .today(score >= steps.good ? .good : score >= steps.medium ? .medium : .bad)
            sparks = score >= steps.sparks && score >= steps.good
        }
    }

    public init(_ face: BodyFace, steps: ScoreSettings.Sleep.Steps = .bundled) { self.init(face.sleep, steps) }

    /// On an iPhone widget, where an old score is shown as none.
    public init(_ face: WidgetFace, steps: ScoreSettings.Sleep.Steps = .bundled) { self.init(face.sleep, steps) }

    public var eyes: Eyes {
        switch state {
        case .today(.medium): .half
        case .today(.bad): .awake
        case .today(.good), .old, .noScore: .shut
        }
    }

    /// Today's colour: blue, orange or red. Nil for an old score or none.
    public var colour: CellColour? {
        switch state {
        case .today(.good): CellLook.sleepBlue
        case .today(.medium): CellLook.orange
        case .today(.bad): CellLook.red
        case .old, .noScore: nil
        }
    }

    /// The colours it is drawn in. The cap stays in every state, and the sleeper is never Tor's dim body with a z.
    public func paint(on ground: CellGround) -> CellPaint {
        switch state {
        case .today: CellPaint(colour ?? CellLook.sleepBlue, on: ground)
        case .old: .old(on: ground)
        case .noScore: .noScore(on: ground)
        }
    }

    /// Smaller for 100.
    public var numberSize: Double { CellBox.numberSize * (number.count > 2 ? 0.8 : 1) }

    // MARK: The shapes

    /// The bean, as corners: an oval made squarer, bent, tilted by 10 degrees, and then set to stand from 2 to 54 in
    /// the middle of the box. The drawing's bean is 56.08 wide, so it is made 0.08 narrower here to stay in the box.
    public static let outline: [Point] = {
        let (a, b, squareness, bend, turn) = (26.5, 24.0, 2.45, 6.0, -10.0 * Double.pi / 180)
        let raw: [Point] = (0..<120).map { i in
            let angle = 2 * Double.pi * Double(i) / 120
            let (c, s) = (cos(angle), sin(angle))
            let x = (c < 0 ? -a : a) * pow(abs(c), 2 / squareness)
            let y = (s < 0 ? -b : b) * pow(abs(s), 2 / squareness) + bend * ((x / a) * (x / a) - 0.4)
            return Point(x: x * cos(turn) - y * sin(turn), y: x * sin(turn) + y * cos(turn))
        }
        let (xs, ys) = (raw.map(\.x), raw.map(\.y))
        let scale = (CellBox.foot - CellBox.head) / (ys.max()! - ys.min()!)
        let middle = (xs.max()! + xs.min()!) / 2
        let across = min(scale, CellBox.box / (xs.max()! - xs.min()!))
        return raw.map {
            Point(x: CellBox.box / 2 + ($0.x - middle) * across, y: CellBox.head + ($0.y - ys.min()!) * scale)
        }
    }()

    /// Where the nightcap is, its turn in degrees and its size. Its line too stays inside the box.
    private static let capAt = (x: 14.9, y: 10.4, turn: -17.0, scale: 0.71)

    private static func onHead(_ x: Double, _ y: Double) -> Point {
        let turn = capAt.turn * Double.pi / 180
        return Point(
            x: capAt.x + capAt.scale * (x * cos(turn) - y * sin(turn)),
            y: capAt.y + capAt.scale * (x * sin(turn) + y * cos(turn)))
    }

    /// The cap's cloth, as corners. It is drawn first, then its band, then its bobble, each in the cap's colour with
    /// the cap's line.
    public static let capCloth: [Point] = {
        let p = onHead
        let start = p(-9, 0)
        return [start]
            + CellBox.curve(start, p(-8.5, -9), p(0, -13.5), p(6.5, -11.5))
            + CellBox.curve(p(6.5, -11.5), p(11.5, -10), p(14.5, -6.5), p(15.5, -3))
            + [p(11.5, -2.5)]
            + CellBox.curve(p(11.5, -2.5), p(10, -5), p(8.5, -6), p(6.5, -5.5))
            + CellBox.curve(p(6.5, -5.5), p(8, -4), p(8.7, -2), p(9, 0))
    }()

    /// The band along the brow: a bar with round ends.
    public static let capBand: [Point] = {
        let (half, reach, middle) = (2.3, 8.7, 0.1)
        return (0..<48).map { i in
            let angle = 2 * Double.pi * (Double(i) + 0.5) / 48
            let right = cos(angle) >= 0
            return onHead((right ? reach : -reach) + half * cos(angle), middle + half * sin(angle))
        }
    }()

    public static let capBobble = CellBox.Round(centre: onHead(14.3, -1.2), radius: 3.2 * capAt.scale)

    /// The two sparks of a good night, each four points: right of the cap, and by the wall under it.
    public static let sparkShapes: [[Point]] = [
        Tor.spark(x: 43, y: 11.5, reach: 3.6, waist: 1), Tor.spark(x: 49.5, y: 19.5, reach: 2.4, waist: 0.8),
    ]

    /// A wide-awake eye: white, with a line of `line` round it and a small pupil in ink.
    public static let awakeEye = (radius: 2.7, line: 1.2, pupil: 1.15)

    /// The bag under the wide-awake eye at `x`: a line 1 thick with round ends.
    public static func bag(under x: Double) -> [Point] {
        let y = CellBox.eyeHeight + 4.2
        let (from, dip, to) = (Point(x: x - 2.6, y: y), Point(x: x, y: y + 2), Point(x: x + 2.6, y: y))
        return (0...8).map { i in
            let t = Double(i) / 8
            let u = 1 - t
            return Point(
                x: u * u * from.x + 2 * u * t * dip.x + t * t * to.x, y: u * u * from.y + 2 * u * t * dip.y + t * t * to.y)
        }
    }
}
