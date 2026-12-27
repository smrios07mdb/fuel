import Foundation

/// Reads whole days, and in ever smaller parts when Apple Health fails on them.
public enum InParts {
    /// `days` follow each other, each from its own start to its own end: around a move to another time zone one is longer
    /// or shorter than the rest. When `read` throws an error that `splits` says yes to, the days are read again in two
    /// halves. A single day that still fails is given to `skipped`, whole, and left out. Any other error is thrown on,
    /// such as that of a locked phone.
    public static func read<Value>(
        _ days: [Range<Date>], splits: (any Error) -> Bool, skipped: (Range<Date>, any Error) -> Void,
        _ read: (Range<Date>) async throws -> [Value]
    ) async throws -> [Value] {
        guard let all = whole(days) else { return [] }
        do {
            return try await read(all)
        } catch where splits(error) {
            try Task.checkCancellation()
            guard days.count > 1 else {
                skipped(all, error)
                return []
            }
            let middle = days.count / 2
            var values: [Value] = []
            for half in [days[..<middle], days[middle...]] {
                values += try await self.read(Array(half), splits: splits, skipped: skipped, read)
            }
            return values
        }
    }

    /// From the start of the first day to the end of the last. Nil without any.
    public static func whole(_ days: [Range<Date>]) -> Range<Date>? {
        guard let first = days.first, let last = days.last else { return nil }
        return first.lowerBound..<last.upperBound
    }
}
