import Foundation

/// Tor, the cell, as the ATP score: the round face part on the watch (`docs/body.md`, "Watch") and the Tor in every
/// iPhone widget (`docs/today-health.md`, "Tor is the ATP score"). Measures are in a box of 56, as in `tor` of
/// `docs/tor-everywhere/source/gen.py`.
public struct Tor: Equatable, Sendable {
    /// `half` is half covered by a heavy lid (`LidEye`), on Ease off. `down` is round, looking down, with a line under
    /// it (`DownEye`), on Rest. Shut is an old score or none.
    public enum Eyes: Equatable, Sendable { case open, half, shut, happy, down }

    public enum State: Equatable, Sendable {
        /// Today's score. Nil is a band word this version does not know.
        case today(BodyFace.Band?)
        case old, noScore
        /// A live number too old to say its range, on an iPhone widget. An old score is `old`.
        case aged
    }

    /// A place in the box, from its top left. A type of its own, as CGPoint holds Floats on the 32-bit watch.
    public struct Point: Equatable, Sendable {
        public let x, y: Double
    }

    public static let box = 56.0
    /// The width of the line round an old score or none.
    public static let line = 1.4

    public let state: State
    /// The score, or two dashes.
    public let number: String
    /// A spark on each side of the eyes: the live ATP is in its top range.
    public let spark: Bool
    /// Happy eyes, while Load is inside today's aim. The watch's Tor never flexes.
    public let flexed: Bool

    public init(_ face: BodyFace) {
        state = face.ready == .unknown ? .noScore : face.ready.old ? .old : .today(face.band)
        number = face.ready.text
        spark = state == .today(.go) && face.live == .charged
        flexed = false
    }

    /// Tor on an iPhone widget. `arms` is false where there is no room for them: the small widget and the lock screen.
    public init(_ face: WidgetFace, arms: Bool) {
        // With a live number he has its range's colour, eyes and arms, never the morning's.
        state =
            if face.ready == .unknown {
                .noScore
            } else if face.ready.old {
                face.live == nil ? .old : .aged
            } else {
                .today(face.live?.range.band ?? face.band)
            }
        number = face.ready.text
        spark = face.live?.range == .charged && !face.ready.old
        // The live number's happy eyes show where there is no room for arms too, as on Today.
        flexed = (arms || face.live != nil) && face.mood == .proud
    }

    public var eyes: Eyes {
        if flexed { return .happy }
        return switch state {
        case .today(.easeOff): .half
        case .today(.rest): .down
        case .old, .aged, .noScore: .shut
        case .today: .open
        }
    }

    /// On Ease off he is half full: pale above this height and lime from it down. Nil: one colour all over.
    public var fillFrom: Double? { state == .today(.easeOff) ? CellLook.halfFrom : nil }

    /// On Rest he has melted to a puddle: lower and wider on the same foot, with his eyes and number lower too.
    public var melted: Bool { state == .today(.rest) }

    /// The corners of his body as it is drawn.
    public var body: [Point] { melted ? Self.outline().map(Self.melt) : Self.outline() }

    /// How much wider and higher a melted body is than the round one.
    static let sag = (wide: 1.08, high: 0.78)

    static func melt(_ point: Point) -> Point {
        Point(
            x: box / 2 + (point.x - box / 2) * sag.wide, y: CellBox.foot + (point.y - CellBox.foot) * sag.high)
    }

    public var eyeHeight: Double { CellBox.eyeHeight + (melted ? 6.6 : 0) }

    /// How much of its size he is drawn at where the part is cut to a circle, as on the round watch face part: a melted
    /// body is wider than that circle, so there it reaches as far from the middle as the round one and no farther.
    public var circleScale: Double {
        func reach(_ points: [Point]) -> Double { points.map { hypot($0.x - Self.box / 2, $0.y - Self.box / 2) }.max()! }
        return melted ? reach(Self.outline()) / reach(body) : 1
    }

    /// An old score, an old live number or none: no colour of a band.
    public var asleep: Bool { state == .old || state == .aged || state == .noScore }

    /// A small z by the eyes: an old score or none. An old live number has none.
    public var z: Bool { state == .old || state == .noScore }

    /// The two sparks, in the box: a larger one up and right of the eyes, where a sleeping Tor has its z, and a smaller
    /// one left of them. Each is four points, clockwise from the top one. They stay inside the body, clear of the line
    /// round it, so that they show on a black face too.
    public static let sparks: [[Point]] = [
        spark(x: 41.5, y: 12, reach: 3.6, waist: 1), spark(x: 14, y: 11.5, reach: 2.4, waist: 0.8),
    ]

    static func spark(x: Double, y: Double, reach: Double, waist: Double) -> [Point] {
        (0..<8).map { i in
            let turn = Double.pi / 4 * Double(i)
            let radius = i % 2 == 0 ? reach : waist
            return Point(x: x + radius * sin(turn), y: y - radius * cos(turn))
        }
    }

    /// Smaller for 100, and on a melted body, which has less height.
    public var numberSize: Double { (melted ? 20 : CellBox.numberSize) * (number.count > 2 ? 0.8 : 1) }

    /// The number's baseline.
    public var baseline: Double { melted ? 47 : CellBox.baseline }

    /// The corners of the soft blob that is Tor's body, clockwise from the right. `inset` pulls it in, so that a line
    /// round it stays inside the circle.
    public static func outline(inset: Double = 0) -> [Point] { blob(seed: 0.6, inset: inset) }

    /// Tor's blob. Another `seed` starts it elsewhere: the Load cell is his sibling and not his copy.
    static func blob(seed: Double, inset: Double = 0) -> [Point] {
        let centre = box / 2
        return (0..<72).map { i in
            let turn = 2 * Double.pi * Double(i) / 72
            let radius = 26.2 - inset + 1.1 * sin(3 * turn + seed) + 0.6 * sin(5 * turn + 2 * seed)
            return Point(x: centre + radius * cos(turn), y: centre + radius * sin(turn))
        }
    }

    // MARK: The arms

    /// The three poses. The pose follows Tor's colour (`docs/three-cells.md`, "Tor's arms").
    public enum Pose: Equatable, Sendable, CaseIterable {
        /// Go: both arms up, flexing, a fist beside each shoulder.
        case flexing
        /// Ease off: hands on his hips, elbows out.
        case onHips
        /// Rest: both arms lying on the ground beside the melted body.
        case onGround

        public init(_ band: BodyFace.Band) {
            self =
                switch band {
                case .go: .flexing
                case .easeOff: .onHips
                case .rest: .onGround
                }
        }

        /// The left arm in the box of 56. The right one is its mirror (`Arm.mirrored`).
        public var arm: Arm {
            let corners: [(Double, Double)] =
                switch self {
                case .flexing: [(5.5, 36), (-2.5, 36), (-5.5, 28), (-2, 21), (-2.5, 19)]
                case .onHips: [(5, 29.5), (-3.5, 29.5), (-6.5, 37), (0.6, 41.2), (1.6, 43.2)]
                case .onGround: [(6.5, 46), (2, 46), (0, 48.2), (-1.4, 50), (-2.6, 50.9)]
                }
            let p = corners.map { Point(x: $0.0, y: $0.1) }
            return Arm(from: p[0], handle1: p[1], handle2: p[2], to: p[3], fist: p[4])
        }

        /// How far the arms stand out of the box on each side, in points, where Tor is drawn `width` wide with a
        /// line of `line` points.
        public func reach(width: Double, line: Double = 2) -> Double {
            let arm = arm
            let curve = [arm.from] + CellBox.curve(arm.from, arm.handle1, arm.handle2, arm.to, steps: 50)
            let left = min(curve.map(\.x).min() ?? 0, arm.fist.x - Tor.fist)
            return -left * width / Tor.box + line / 2
        }
    }

    /// One arm: where it leaves the body, the two handles of its curve, where it ends, and the middle of its fist.
    /// It is a line as thick as Tor's outline, with round ends, behind the body. The fist is round, in Tor's colour,
    /// with the same line.
    public struct Arm: Equatable, Sendable {
        public let from, handle1, handle2, to, fist: Point

        /// The arm of the other side.
        public var mirrored: Arm {
            func m(_ point: Point) -> Point { Point(x: Tor.box - point.x, y: point.y) }
            return Arm(from: m(from), handle1: m(handle1), handle2: m(handle2), to: m(to), fist: m(fist))
        }
    }

    /// The radius of a fist.
    public static let fist = 4.2

    /// Where Tor is drawn. He has his arms wherever there is room: they never touch Sleep, Load or the clock.
    public enum Place: Equatable, Sendable, CaseIterable {
        /// 96 wide, with 23 free on each side.
        case today
        /// The iPhone's Home Screen widgets. On the small one he had no arms until now.
        case largeWidget, mediumWidget, smallWidget
        /// The three stand 6 apart at 57 wide: the arms would touch Sleep and Load.
        case watchBody
        /// The round part and the rectangle: the circle cuts the arms off.
        case watchFace
        /// The Lock Screen circle, 60 wide, and every place drawn in one colour.
        case lockScreen

        public var arms: Bool {
            switch self {
            case .today, .largeWidget, .mediumWidget, .smallWidget: true
            case .watchBody, .watchFace, .lockScreen: false
            }
        }
    }

    /// The pose of his arms here: that of today's band. Nil where there is no room, for an old score, for none, and for
    /// a band word this version does not know.
    public func pose(at place: Place) -> Pose? {
        guard place.arms, case .today(let band?) = state else { return nil }
        return Pose(band)
    }
}

/// A half open eye under a heavy lid, a little wider than a dot of an eye: Sleep's on a medium night and Tor's on Ease
/// off. The eye is the lower half of a circle, and the lid a line across its top. Sleep's is white with a line round it
/// and a pupil the lid cuts. Tor's is all ink, with a glint.
public enum LidEye {
    public static let radius = 3.1
    /// How far the lid reaches on each side of the middle of the eye.
    public static let lidReach = radius + 0.9
    public static let sleep = (line: 1.2, pupil: 1.35, pupilDrop: 0.3, lid: 1.7)
    public static let tor = (glint: 0.8, glintAt: Tor.Point(x: 0.9, y: 1.15), lid: 2.0)
}

/// Tor's eye on Rest: a white ring, a pupil set low, and a line under it. `bagBelow` is from the middle of the eye.
public enum DownEye {
    public static let radius = 3.2
    public static let line = 1.3
    public static let pupil = 1.5
    public static let pupilDrop = 1.2
    public static let bagBelow = 4.9
    public static let bagWidth = 1.2

    /// The line under the eye at `x`, whose middle is at `y`.
    public static func bag(x: Double, y: Double) -> [Tor.Point] { CellBox.bag(x: x, y: y + bagBelow, half: 2.7) }
}
