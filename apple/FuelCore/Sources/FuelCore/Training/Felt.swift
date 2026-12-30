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

// What the watch's screens say about it (`docs/design/dec29-effort/README.md`).

extension Pack.Felt {
    /// The number after `clicks` of the crown, or swipes with VoiceOver. An empty one shows 5 at the first click.
    /// Each click after is one step, and it stops at 1 and 10.
    public static func turned(_ effort: Int?, by clicks: Int) -> Int? {
        guard clicks != 0 else { return effort }
        let left = effort == nil ? clicks - clicks.signum() : clicks
        return min(max((effort ?? 5) + left, 1), 10)
    }

    /// The word for a number, as Apple's own effort screen has them.
    public static func word(_ effort: Int) -> String {
        switch effort {
        case ...3: "Easy"
        case ...6: "Moderate"
        case ...8: "Hard"
        default: "All out"
        }
    }

    /// The line on Done, such as "Effort 7. Caffeine: yes." With no effort word, so that it fits. Nil with no answer.
    public var line: String? {
        let parts = [effort.map { "Effort \($0)." }, caffeine.map { "Caffeine: \($0 ? "yes" : "no")." }]
        let words = parts.compactMap { $0 }.joined(separator: " ")
        return words.isEmpty ? nil : words
    }
}

extension WatchStore {
    /// The newest workout saved on this watch on `day`, for the row on Today. Nil on any other day, and when the
    /// pack does not carry its day, so that it has no name.
    public func savedWorkout(on day: String) -> (key: Entry.Key, name: String)? {
        let saved = stored.map(\.entry).filter { $0.kind == .workout && $0.day == day }.max { $0.at < $1.at }
        guard let key = saved?.key, let program = pack?.program, program.block == key.block,
            let held = program.days.first(where: { $0.cycle == key.cycle && $0.day == key.day })
        else { return nil }
        return (key, held.name)
    }
}
