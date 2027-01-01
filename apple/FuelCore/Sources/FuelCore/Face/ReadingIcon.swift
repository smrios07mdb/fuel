import Foundation

/// The drawing of a reading on the watch face: the one the iPhone has on Today (`docs/look.md`, "Health drawings"), in
/// the same box of 32. The shapes are in `ReadingIcons.swift`, which `apple/reading-icons.mjs` writes from the page's
/// own, so each reading has one drawing. How each ground of a face paints a piece is `ReadingIconView`'s.
public enum ReadingIcon {
    public static let box = 32.0

    /// The page's colours that the drawings use. Their values are in the views.
    public enum Fill: Equatable, Sendable { case lime, pink, aqua, lilac, white, violetTint, pinkTint }

    /// What a piece is, which says how it is painted on a dark ground, a light one and in one colour.
    public enum Role: Equatable, Sendable {
        /// A filled shape with an ink line round it.
        case shape(Fill)
        /// A filled shape with none.
        case flat(Fill)
        /// A small filled ink spot on a shape: an eye.
        case dot
        /// An ink line on a shape: a mouth, a fold, a clock's hands.
        case detail
        /// An ink line on the ground: an arm, a stem, a heat line. White on a dark face.
        case line
        /// The ink round the coloured line that is drawn next.
        case under
        /// A coloured line.
        case paint(Fill)
    }

    public enum Step: Equatable, Sendable {
        case move(Tor.Point)
        case line(Tor.Point)
        case curve(Tor.Point, Tor.Point, Tor.Point)
        case quad(Tor.Point, Tor.Point)
        case close
    }

    public struct Piece: Equatable, Sendable {
        public let role: Role
        /// Of its line, in the box.
        public let width: Double
        public let path: [Step]

        init(_ role: Role, _ width: Double, _ path: String) {
            (self.role, self.width, self.path) = (role, width, ReadingIcon.steps(path))
        }
    }

    /// The pieces of a reading's drawing, from the back. None for an id that is not one of the ten.
    public static func pieces(_ id: String) -> [Piece] { drawings[id] ?? [] }

    /// A path of M, L, C, Q and Z, each with absolute numbers after it, as `reading-icons.mjs` writes it.
    static func steps(_ path: String) -> [Step] {
        var steps: [Step] = []
        var command = Character("M")
        var numbers: [Double] = []
        var word = ""
        func number() {
            if let value = Double(word) { numbers.append(value) }
            word = ""
        }
        func finish() {
            number()
            let points = stride(from: 0, to: numbers.count - 1, by: 2).map { Tor.Point(x: numbers[$0], y: numbers[$0 + 1]) }
            switch (command, points.count) {
            case ("M", 1): steps.append(.move(points[0]))
            case ("L", 1): steps.append(.line(points[0]))
            case ("C", 3): steps.append(.curve(points[0], points[1], points[2]))
            case ("Q", 2): steps.append(.quad(points[0], points[1]))
            case ("Z", 0): steps.append(.close)
            default: break
            }
            numbers = []
        }
        for (index, letter) in path.enumerated() {
            if "MLCQZ".contains(letter) {
                if index > 0 { finish() }
                command = letter
            } else if letter == " " {
                number()
            } else {
                word.append(letter)
            }
        }
        if !path.isEmpty { finish() }
        return steps
    }
}
