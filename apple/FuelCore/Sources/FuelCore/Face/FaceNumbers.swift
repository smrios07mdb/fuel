import Foundation

/// What the watch face part shows at one time. The numbers come from the data stored on the watch and from the
/// Food tab's own sum (`WatchStore.left`), so the two never differ.
public struct FaceNumbers: Equatable, Sendable {
    /// The part's kind. It never changes (`docs/watch-sync.md`).
    public static let kind = "FuelFace"
    /// The part's name in the watch face's list.
    public static let name = "Fuel left today"
    /// What a tap on the part opens: the Food tab.
    public static let foodLink = URL(string: "fuel://food")!
    /// The folder the watch app keeps its data in, inside the app group.
    public static let folderName = "Fuel"

    /// Kcal or protein, as it is drawn.
    public struct Amount: Equatable, Sendable {
        /// The whole number left, or the amount over. Two dashes with no data.
        public let text: String
        public let over: Bool
        /// The part of the target already eaten, from 0 to 1.
        public let eaten: Double

        static let unknown = Amount(text: "--", over: false, eaten: 0)

        /// "left", or "over" past the target.
        public var word: String { over ? "over" : "left" }

        init(text: String, over: Bool, eaten: Double) {
            (self.text, self.over, self.eaten) = (text, over, eaten)
        }

        init(left: Double, target: Double) {
            let remaining = Remaining(left)
            self.init(
                text: remaining.amount.formatted(), over: remaining.over,
                eaten: Remaining.eaten(left: left, target: target))
        }
    }

    /// From when it is shown.
    public let date: Date
    public let kcal, protein: Amount
    public let hasData: Bool

    /// Dashes when there is no store to read, or no pack in it yet.
    public init(_ watch: WatchStore?, at date: Date, timeZone: TimeZone = .current) {
        let day = Day.name(date, timeZone: timeZone)
        self.date = date
        if let watch, let left = watch.left(on: day), let target = watch.targets(on: day) {
            kcal = Amount(left: left.kcal, target: target.kcal)
            protein = Amount(left: left.p, target: target.p)
            hasData = true
        } else {
            (kcal, protein, hasData) = (.unknown, .unknown, false)
        }
    }

    /// The one line beside the time.
    public var line: String { hasData ? "\(kcal.text) kcal \(kcal.word)" : kcal.text }

    /// Under the number in the round and corner shapes.
    public var shortLabel: String { kcal.over ? "OVER" : "KCAL" }

    /// Now, and the next midnight, when the day starts again from the full target. It only reads the folder.
    public static func timeline(folder: URL?, now: Date = .now, timeZone: TimeZone = .current) -> [FaceNumbers] {
        let watch = folder.flatMap { try? WatchStore(folder: $0, now: now, readOnly: true) }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: now) ?? now.addingTimeInterval(86_400)
        return [now, calendar.startOfDay(for: tomorrow)].map { FaceNumbers(watch, at: $0, timeZone: timeZone) }
    }
}
