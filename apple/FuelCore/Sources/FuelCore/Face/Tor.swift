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
    /// Arms up and happy eyes, while Load is inside today's aim. The watch's Tor never flexes.
    public let flexed: Bool

    public init(_ face: BodyFace) {
        state = face.ready == .unknown ? .noScore : face.ready.old ? .old : .today(face.band)
        number = face.ready.text
        flexed = false
    }

    /// Tor on an iPhone widget. `arms` is false where there is no room for them: the small widget and the lock screen.
    public init(_ face: WidgetFace, arms: Bool) {
        state = face.ready == .unknown ? .noScore : face.ready.old ? .old : .today(face.band)
        number = face.ready.text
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
