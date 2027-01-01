import Foundation

/// Sleep as a cell asleep (`docs/three-cells.md`, "Sleep"): a bean as tall as Tor, in its nightcap, in one flat
/// colour that follows the score, and half full of it on a medium night. Measures are in a box of 56, as `sleep_cell` of
/// `docs/three-cells/source/barbell.py` draws it. The iPhone widgets and the watch's Body screen draw it.
public struct SleepCell: Equatable, Sendable {
    /// The three ranges. Their steps are in `scores.json`, under `sleep.steps`.
    public enum Range: Equatable, Sendable, CaseIterable { case good, medium, bad }

    public enum State: Equatable, Sendable {
        case today(Range)
        case old, noScore
    }

    /// Asleep, eyes half covered by a heavy lid (`LidEye`), and wide awake with bags. A sleeper with shut eyes is
    /// never red.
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

    /// Today's colour: blue or red. Nil for an old score or none. A medium night is blue too, half full of it.
    public var colour: CellColour? {
        switch state {
        case .today(.good), .today(.medium): CellLook.sleepBlue
        case .today(.bad): CellLook.red
        case .old, .noScore: nil
        }
    }

    /// The height the colour starts at, on a medium night. Nil: the whole bean has it.
    public var fillFrom: Double? { state == .today(.medium) ? CellLook.halfFrom : nil }

    /// The colours it is drawn in. The cap stays in every state, and the sleeper is never Tor's dim body with a z.
    public func paint(on ground: CellGround) -> CellPaint {
        switch state {
        case .today:
            CellPaint(
                colour ?? CellLook.sleepBlue, pale: fillFrom == nil ? nil : CellLook.sleepBluePale, on: ground)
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
        CellBox.bag(x: x, y: CellBox.eyeHeight + 4.2, half: 2.6)
    }
}
