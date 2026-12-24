import Foundation

/// A day's heart rate by the minute, worked out from the readings themselves. It stands in for Apple Health's own
/// means on a day Health will not give those for. The rules are in `docs/body.md`, under "Where the readings are kept".
public enum RawHeart {
    /// One heart rate. A series, such as a workout's, gives one for each it holds. `source` is the bundle id of what
    /// wrote it.
    public struct Reading: Sendable {
        public var start, end: Date
        public var bpm: Double
        public var source: String

        public init(start: Date, end: Date, bpm: Double, source: String) {
            (self.start, self.end, self.bpm, self.source) = (start, end, bpm, source)
        }
    }

    /// The minutes of `day`, which runs from the start of a day to the start of the next. `read` gives `take` every
    /// reading that touches a stretch. It is asked for an hour at a time, so no more than an hour's sums are held.
    /// An error that `leavesOut` says yes to goes to `failed`, and the day has no beats at all: a part of a day must
    /// not pass for the whole. Any other error is thrown on, such as that of a locked phone.
    public static func beats(
        _ day: Range<Date>, leavesOut: (any Error) -> Bool, failed: (any Error) -> Void,
        read: (Range<Date>, (Reading) -> Void) async throws -> Void
    ) async throws -> [BodyDays.Beat] {
        var all: [BodyDays.Beat] = []
        var from = day.lowerBound
        do {
            while from < day.upperBound {
                var hour = Minutes(of: from..<min(from.addingTimeInterval(3600), day.upperBound))
                try await read(hour.time) { hour.add($0) }
                // A read that was stopped may have given only a part.
                try Task.checkCancellation()
                all += hour.beats
                from = hour.time.upperBound
            }
        } catch where leavesOut(error) {
            failed(error)
            return []
        }
        return all
    }

    /// The minutes of one stretch. Every device or app with a reading in a minute counts once there, however often it
    /// measures: the mean of its own readings, then the mean of those.
    private struct Minutes {
        let time: Range<Date>
        private var sums: [Int: [String: (total: Double, count: Double)]] = [:]

        init(of time: Range<Date>) { self.time = time }

        /// A reading that lasts counts in every minute it touches. Only its part in this stretch is taken: the
        /// stretches beside it are given it too.
        mutating func add(_ reading: Reading) {
            let start = max(reading.start, time.lowerBound)
            let end = min(reading.end, time.upperBound)
            let instant = reading.end <= reading.start
            guard instant ? time.contains(reading.start) : start < end else { return }
            let first = Int(start.timeIntervalSince(time.lowerBound) / 60)
            let last = instant ? first : Int((end.timeIntervalSince(time.lowerBound) / 60).rounded(.up)) - 1
            for minute in first...max(first, last) {
                let sum = sums[minute]?[reading.source] ?? (0, 0)
                sums[minute, default: [:]][reading.source] = (sum.total + reading.bpm, sum.count + 1)
            }
        }

        var beats: [BodyDays.Beat] {
            sums.sorted { $0.key < $1.key }.map { minute, sources in
                // In one order, so the same readings always give the same number.
                let means = sources.sorted { $0.key < $1.key }.map { $0.value.total / $0.value.count }
                return BodyDays.Beat(
                    at: time.lowerBound.addingTimeInterval(Double(minute) * 60),
                    bpm: means.reduce(0, +) / Double(means.count))
            }
        }
    }
}
