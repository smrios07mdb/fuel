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
