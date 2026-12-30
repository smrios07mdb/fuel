import Foundation

// After lifting: how hard the workout was and caffeine before it (`docs/watch-sync.md`, "After lifting"). The watch
// works out nothing: it shows what the pack says, under what was saved here, and sends what he tapped.

extension WatchStore {
    /// The answers about a workout as they stand: the pack's, under the ones that wait here. A field is nil when
    /// neither has it. For a workout the pack does not carry (any more), one the phone already has counts too.
    public func felt(_ workout: Entry.Key) -> Pack.Felt {
        let program = pack?.program
        let held = program?.block == workout.block
            ? program?.days.first { $0.cycle == workout.cycle && $0.day == workout.day } : nil
        var felt = held?.felt ?? Pack.Felt()
        for entry in held == nil ? stored.map(\.entry).sorted(by: { $0.at < $1.at }) : waiting
        where entry.kind == .felt && entry.key == workout {
            if let effort = entry.effort { felt.effort = effort }
            if let caffeine = entry.caffeine { felt.caffeine = caffeine }
        }
        return felt
    }

    /// His last caffeine answer, to mark that half of the choice. It is no answer for any workout.
    public var caffeineLast: Bool? {
        waiting.last { $0.kind == .felt && $0.caffeine != nil }?.caffeine ?? pack?.caffeineLast
    }

    /// Save on the question. Only what differs from what shows here is sent: the rest was not touched, so it cannot
    /// replace a later answer from the phone. With nothing that differs, nothing is saved. An effort outside 1 to 10
    /// counts as not given. When this throws, nothing was saved.
    public func answer(
        _ workout: Entry.Key, effort: Int?, caffeine: Bool?, now: Date = .now, timeZone: TimeZone = .current
    ) throws {
        let shown = felt(workout)
        var entry = Entry(.felt, at: now, timeZone: timeZone)
        entry.key = workout
        entry.effort = effort.flatMap { (1...10).contains($0) && $0 != shown.effort ? $0 : nil }
        entry.caffeine = caffeine == shown.caffeine ? nil : caffeine
        guard entry.effort != nil || entry.caffeine != nil else { return }
        entry.at = time(now, for: workout)
        try log(entry)
    }
}
