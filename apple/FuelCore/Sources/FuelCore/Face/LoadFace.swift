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
