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
    /// A spark on each side of the eyes: the live ATP is in its top range. Only the watch has a live number.
    public let spark: Bool
    /// Arms up and happy eyes, while Load is inside today's aim. The watch's Tor never flexes.
    public let flexed: Bool

    public init(_ face: BodyFace) {
        state = face.ready == .unknown ? .noScore : face.ready.old ? .old : .today(face.band)
        number = face.ready.text
        spark = state == .today(.go) && face.live == .charged
        flexed = false
    }

    /// Tor on an iPhone widget. `arms` is false where there is no room for them: the small widget and the lock screen.
    public init(_ face: WidgetFace, arms: Bool) {
        state = face.ready == .unknown ? .noScore : face.ready.old ? .old : .today(face.band)
        number = face.ready.text
        spark = false
        flexed = arms && face.mood == .proud
    }

    public var eyes: Eyes {
        if flexed { return .happy }
        return switch state {
        case .today(.easeOff): .half
        case .today(.rest), .old, .noScore: .shut
        case .today: .open
        }
    }

    /// An old score or none: a dim body, and a small z by the eyes.
    public var asleep: Bool { state == .old || state == .noScore }

    /// The two sparks, in the box: a larger one up and right of the eyes, where a sleeping Tor has its z, and a smaller
    /// one left of them. Each is four points, clockwise from the top one. They stay inside the body, clear of the line
    /// round it, so that they show on a black face too.
    public static let sparks: [[Point]] = [
        spark(x: 41.5, y: 12, reach: 3.6, waist: 1), spark(x: 14, y: 11.5, reach: 2.4, waist: 0.8),
    ]

    private static func spark(x: Double, y: Double, reach: Double, waist: Double) -> [Point] {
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
    public static func outline(inset: Double = 0) -> [Point] {
        let centre = box / 2
        let seed = 0.6
        return (0..<72).map { i in
            let turn = 2 * Double.pi * Double(i) / 72
            let radius = 26.2 - inset + 1.1 * sin(3 * turn + seed) + 0.6 * sin(5 * turn + 2 * seed)
            return Point(x: centre + radius * cos(turn), y: centre + radius * sin(turn))
        }
    }
}
