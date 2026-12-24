import Foundation

/// One heart rate variability reading of the watch, in ms.
public struct HRVReading: Codable, Equatable, Sendable {
    public var at: Date
    public var ms: Double

    public init(at: Date, ms: Double) { (self.at, self.ms) = (at, ms) }
}

/// The readings the watch last got from its own Apple Health: today's, and the newest one. Kept for the times Health
/// is closed, such as with the watch off the wrist.
public enum HRVLog {
    /// Not `hrv.json`, which older builds wrote with Apple's other measure, SDNN. The two are not to be compared.
    public static let file = "rmssd.json"

    public static func kept(in folder: URL?) -> [HRVReading] {
        (try? folder.flatMap { try Files.read($0.appending(path: file)) })
            .flatMap { try? JSONDecoder().decode([HRVReading].self, from: $0) } ?? []
    }

    /// Nothing at all from Health says nothing: it gives the same answer when reading is refused. Then what is kept
    /// stays. Returns what is kept now.
    @discardableResult
    public static func keep(_ readings: [HRVReading], in folder: URL?) -> [HRVReading] {
        guard let folder, !readings.isEmpty else { return readings.isEmpty ? kept(in: folder) : readings }
        if let data = try? JSONEncoder().encode(readings) {
            try? Files.write(data, to: folder.appending(path: file))
        }
        return readings
    }
}

/// The newest heart rate variability reading as the watch face and the Body screen show it at one time
/// (`docs/look-culture-screens.md`). It is never called live: the wide part says when it was taken.
public struct HRVFace: Equatable, Sendable {
    /// The part's kind. It never changes (`docs/watch-sync.md`).
    public static let kind = "FuelHRV"

    /// A place in the wide part's drawing. Both run from 0 to 1, x to the right and y up.
    public struct Point: Equatable, Sendable {
        public let x, y: Double
    }

    /// From when it is shown.
    public let date: Date
    /// The whole number of ms. Two dashes with no reading.
    public let text: String
    public let known: Bool
    /// From before today.
    public let old: Bool
    /// Where the reading sits in his usual range, 0 at its low end and 1 at its high end. A reading outside the range
    /// sits at the end. Nil while there is no usual.
    public let place: Double?
    /// "8 above usual". Nil while there is no usual.
    public let against: String?
    /// "READ 9:52 AM", with the day when it is not today. Nil with no reading.
    public let read: String?
    /// Today's readings, oldest first, with the usual as a height.
    public let line: [Point]
    public let usualHeight: Double?

    /// "NOW" only on the day it was taken. The time stands beside it.
    public var label: String { known && !old ? "HRV NOW" : "HRV" }

    public init(
        _ readings: [HRVReading], usual: PackBody.Usual?, at date: Date, timeZone: TimeZone = .current,
        locale: Locale = .current
    ) {
        self.date = date
        // The watch's clock may have been set back since.
        let sorted = readings.filter { $0.at <= date }.sorted { $0.at < $1.at }
        guard let newest = sorted.last else {
            (text, known, old, place, against, read, line, usualHeight) = ("--", false, false, nil, nil, nil, [], nil)
            return
        }
        let today = Day.name(date, timeZone: timeZone)
        let value = newest.ms.rounded()
        text = String(Int(value))
        known = true
        old = Day.name(newest.at, timeZone: timeZone) < today
        place = usual.map {
            // A range with no width has only one place in it.
            $0.high > $0.low
                ? min(max((newest.ms - $0.low) / ($0.high - $0.low), 0), 1)
                : newest.ms > $0.high ? 1 : newest.ms < $0.low ? 0 : 0.5
        }
        // As both are shown, so that the difference adds up.
        against = usual.map {
            let diff = Int(value - $0.mean.rounded())
            return diff == 0 ? "Same as usual" : "\(abs(diff)) \(diff > 0 ? "above" : "below") usual"
        }

        var style = Date.FormatStyle(locale: locale, timeZone: timeZone).hour().minute()
        if old {
            // A weekday alone names a day only within the week.
            style = date.timeIntervalSince(newest.at) < 6 * 86_400 ? style.weekday(.abbreviated) : style.month().day()
        }
        read = "READ " + newest.at.formatted(style).uppercased(with: locale)

        let mine = old ? [] : sorted.filter { Day.name($0.at, timeZone: timeZone) == today }
        let heights = mine.map(\.ms) + (usual.map { [$0.mean] } ?? [])
        guard let first = mine.first, let low = heights.min(), let high = heights.max() else {
            (line, usualHeight) = ([], nil)
            return
        }
        func height(_ ms: Double) -> Double { high > low ? (ms - low) / (high - low) : 0.5 }
        let length = newest.at.timeIntervalSince(first.at)
        line = mine.map { Point(x: length > 0 ? $0.at.timeIntervalSince(first.at) / length : 1, y: height($0.ms)) }
        usualHeight = usual.map { height($0.mean) }
    }

    /// Read out in place of the drawing.
    public var words: String {
        guard known else { return "Heart rate variability, no reading yet" }
        return ["Heart rate variability \(text) milliseconds", against, read?.lowercased()].compactMap { $0 }
            .joined(separator: ", ")
    }

    /// Now, and the next midnight, when today's reading becomes old.
    public static func timeline(
        _ readings: [HRVReading], folder: URL?, now: Date = .now, timeZone: TimeZone = .current
    ) -> [HRVFace] {
        let usual = folder.flatMap { try? WatchStore(folder: $0, now: now, readOnly: true) }?.pack?.body?.rmssd
        return [now, Day.next(now, timeZone: timeZone)].map {
            HRVFace(readings, usual: usual, at: $0, timeZone: timeZone)
        }
    }
}
