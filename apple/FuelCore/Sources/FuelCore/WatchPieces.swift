import Foundation

/// The numbers behind the biology pieces of the watch screens (`docs/watch-look.md`, "The biology look").
public enum WatchPieces {
    /// A circle of a meal molecule, in its box of 46: the more grams, the bigger. As the page draws it.
    public static func atom(grams: Double) -> Double {
        min(max(4 + max(grams, 0).squareRoot() * 1.05, 6.5), 12)
    }

    /// The protein chain: a bead for each 10 g of the target, and one filled for each 10 g eaten. Both round down.
    public static func beads(left: Double, target: Double) -> (count: Int, filled: Int) {
        let count = max(Int(target / 10), 0)
        // In whole grams, so that 30 g eaten is never 29.999.
        let eaten = max(Int((target - left).rounded()), 0)
        return (count, min(eaten / 10, count))
    }

    /// The ink stripes of a done block this wide: how thick, and where each begins. From 5 in, 6.5 apart. A block
    /// too narrow for that has one in its middle, finer on the narrowest, so that every done block is striped.
    public static func stripes(width: Double) -> (thick: Double, at: [Double]) {
        let thick = min(1.5, width / 4)
        let first = min(5, (width - thick) / 2)
        return (thick, Array(stride(from: first, to: max(width - 2, first + thick), by: 6.5)))
    }

    public static let restDots = 7

    /// The dots filled as the rest runs. `left` is `Rest.part`: from 1 to 0.
    public static func restDotsFilled(left: Double) -> Int {
        min(max(Int((1 - left) * Double(restDots)), 0), restDots)
    }
}
