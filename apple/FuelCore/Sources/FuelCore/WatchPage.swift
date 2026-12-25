import Foundation

/// The watch app's pages, side by side, in the order Sergio chose on Dec 24, 2026 (`docs/watch-design.md`). The
/// dots at the foot of each page count them in this order.
public enum WatchPage: Int, CaseIterable, Sendable {
    case body, train, food, weight, settings

    /// The page a tap on a watch face part opens, by what the part is for and not by its place. Nil for any other
    /// address.
    public init?(link: URL) {
        switch link {
        case FaceNumbers.foodLink: self = .food
        case BodyFace.link: self = .body
        default: return nil
        }
    }
}
