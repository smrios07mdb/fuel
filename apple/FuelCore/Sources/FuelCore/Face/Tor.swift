import Foundation

/// Tor, the cell, as the ATP score: the round face part on the watch (`docs/body.md`, "Watch") and the Tor in every
/// iPhone widget (`docs/today-health.md`, "Tor is the ATP score"). Measures are in a box of 56, as in `tor` of
/// `docs/tor-everywhere/source/gen.py`.
public struct Tor: Equatable, Sendable {
    public enum Eyes: Equatable, Sendable { case open, half, shut, happy }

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
        case .today(.rest), .old, .aged, .noScore: .shut
        case .today: .open
        }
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

    /// Smaller for 100.
    public var numberSize: Double { number.count > 2 ? 22 * 0.8 : 22 }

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
        /// Rest: both arms hanging down, limp.
        case hanging

        public init(_ band: BodyFace.Band) {
            self =
                switch band {
                case .go: .flexing
                case .easeOff: .onHips
                case .rest: .hanging
                }
        }

        /// The left arm in the box of 56. The right one is its mirror (`Arm.mirrored`).
        public var arm: Arm {
            let corners: [(Double, Double)] =
                switch self {
                case .flexing: [(5.5, 36), (-2.5, 36), (-5.5, 28), (-2, 21), (-2.5, 19)]
                case .onHips: [(5, 29.5), (-3.5, 29.5), (-6.5, 37), (0.6, 41.2), (1.6, 43.2)]
                case .hanging: [(5.5, 36), (-1, 36), (-2.6, 41), (-1.9, 46.6), (-1.9, 48.8)]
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
