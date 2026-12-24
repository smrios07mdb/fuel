import Foundation

/// Reads whole days, and in ever smaller parts when Apple Health fails on them.
public enum InParts {
    /// `days` runs from the start of a day to the start of another. When `read` throws an error that `splits` says yes
    /// to, the days are read again in two halves. A single day that still fails is given to `skipped` and left out.
    /// Any other error is thrown on, such as that of a locked phone.
    public static func read<Value>(
        _ days: Range<Date>, calendar: Calendar, splits: (any Error) -> Bool, skipped: (Date, any Error) -> Void,
        _ read: (Range<Date>) async throws -> [Value]
    ) async throws -> [Value] {
        do {
            return try await read(days)
        } catch where splits(error) {
            try Task.checkCancellation()
            let count = calendar.dateComponents([.day], from: days.lowerBound, to: days.upperBound).day ?? 1
            guard count > 1 else {
                skipped(days.lowerBound, error)
                return []
            }
            let middle = BodyDays.add(count / 2, to: days.lowerBound, calendar)
            var all: [Value] = []
            for half in [days.lowerBound..<middle, middle..<days.upperBound] {
                all += try await self.read(half, calendar: calendar, splits: splits, skipped: skipped, read)
            }
            return all
        }
    }
}
