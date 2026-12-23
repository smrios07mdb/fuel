import Foundation

/// The watch's own data: the newest pack, and the entries it has made, in two files. It works from these
/// alone, with the phone off. Not for more than one thread: the watch app uses it on the main one.
public final class WatchStore {
    public static let entriesFile = "entries.json"
    public static let packFile = "pack.json"
    public static let newerPackFile = "pack.newer"

    /// A confirmed entry stays this long, so today's numbers can still take it back after an Undo.
    static let keepConfirmed: Int64 = 2 * 86_400_000
    /// The watch gives up on an entry the phone never took. The phone forgets ids this old.
    static let keepWaiting: Int64 = 60 * 86_400_000

    private struct Stored: Codable {
        var entry: Entry
        var confirmed = false
    }

    private let folder: URL
    private var stored: [Stored]
    public private(set) var pack: Pack?
    /// A newer phone app sent something this version cannot read. It is kept and nothing is changed.
    public private(set) var needsUpdate: Bool

    public init(folder: URL, now: Date = .now) throws {
        self.folder = folder
        stored = try Files.list(Stored.self, at: folder.appending(path: Self.entriesFile))
        pack = try Files.read(folder.appending(path: Self.packFile)).flatMap {
            try? JSONDecoder().decode(Pack.self, from: $0)
        }
        needsUpdate = FileManager.default.fileExists(atPath: folder.appending(path: Self.newerPackFile).path)
        // The app may have been stopped between keeping a pack and acting on it.
        try apply(now: now)
    }

    /// Saves the entry on the watch. Say "logged" only after this returns.
    public func log(_ entry: Entry) throws {
        try save(stored + [Stored(entry: entry)])
    }

    public func receive(_ message: Wire.Received, now: Date = .now) throws {
        let newer = folder.appending(path: Self.newerPackFile)
        switch message {
        case .newer(let data):
            try Files.write(data, to: newer)
            needsUpdate = true
        case .pack(let data):
            let envelope = try JSONDecoder().decode(Envelope.self, from: data)
            guard envelope.format == Wire.packFormat else { return }
            if envelope.version > Wire.packVersion { return try receive(.newer(data), now: now) }
            let next = try JSONDecoder().decode(Pack.self, from: data)
            try Files.write(data, to: folder.appending(path: Self.packFile))
            pack = next
            if needsUpdate { try FileManager.default.removeItem(at: newer) }
            needsUpdate = false
            try apply(now: now)
        }
    }

    /// The entries the phone has not said it has, oldest tap first.
    public var waiting: [Entry] {
        stored.filter { !$0.confirmed }.map(\.entry).sorted { $0.at < $1.at }
    }

    private func apply(now: Date) throws {
        let added = Set(pack?.added ?? [])
        let drop = pack?.dropBefore ?? 0
        let time = now.milliseconds
        var next = stored
        for index in next.indices where added.contains(next[index].entry.id) { next[index].confirmed = true }
        next.removeAll { item in
            item.confirmed
                ? item.entry.at < time - Self.keepConfirmed
                : item.entry.at < drop || item.entry.at < time - Self.keepWaiting
        }
        if next.count != stored.count || zip(next, stored).contains(where: { $0.confirmed != $1.confirmed }) {
            try save(next)
        }
    }

    private func save(_ next: [Stored]) throws {
        try Files.write(try JSONEncoder().encode(next), to: folder.appending(path: Self.entriesFile))
        stored = next
    }

    // MARK: Numbers, with what waits counted once

    private var undone: [String: Entry] {
        Dictionary(
            stored.compactMap { item in item.entry.of.map { ($0, item.entry) } },
            uniquingKeysWith: { first, _ in first })
    }

    /// What was eaten on `day`: the pack's total, plus each meal it does not yet hold, less each it holds
    /// that was since undone here.
    public func eaten(on day: String) -> Pack.Macros {
        let current = pack.flatMap { $0.day == day ? $0 : nil }
        var total = current?.eaten ?? Pack.Macros()
        let added = Set(pack?.added ?? [])
        let undone = undone
        for item in stored where item.entry.kind == .meal && item.entry.day == day {
            let inTotal = current != nil && added.contains(item.entry.id)
            var sign = inTotal ? 0.0 : 1.0
            if let undo = undone[item.entry.id] {
                sign = inTotal && !added.contains(undo.id) ? -1 : 0
            }
            for food in item.entry.items ?? [] {
                total.kcal += sign * food.kcal
                total.p += sign * food.p
                total.c += sign * food.c
                total.f += sign * food.f
            }
        }
        return total
    }

    /// The day's targets. Nil before the first pack.
    public func targets(on day: String) -> Pack.Macros? {
        guard let pack else { return nil }
        let today = pack.day == day
        let training = (today ? pack.mark : nil) ?? ((today && pack.training) || !setsDone(on: day).isEmpty)
        return training ? pack.targets.train : pack.targets.rest
    }

    public func left(on day: String) -> Pack.Macros? {
        guard let target = targets(on: day) else { return nil }
        let eaten = eaten(on: day)
        return Pack.Macros(
            kcal: target.kcal - eaten.kcal, p: target.p - eaten.p, c: target.c - eaten.c, f: target.f - eaten.f)
    }

    /// The newest weight, the pack's or one that waits.
    public var lastWeight: Pack.Weight? {
        let undone = undone
        let mine = waiting.last { $0.kind == .weight && undone[$0.id] == nil }
        if let mine, let kg = mine.kg, mine.day >= (pack?.weight?.day ?? "") {
            return Pack.Weight(day: mine.day, kg: kg)
        }
        return pack?.weight
    }

    // MARK: The workout

    /// The sets ticked here that the pack does not hold, after unticks and undos.
    private func setsDone(on day: String? = nil) -> [Entry.Key: Bool] {
        let undone = undone
        var sets: [Entry.Key: Bool] = [:]
        for entry in waiting where entry.kind == .set || entry.kind == .unset {
            guard let key = entry.key, undone[entry.id] == nil, day == nil || entry.day == day else { continue }
            sets[key] = entry.kind == .set
        }
        return day == nil ? sets : sets.filter(\.value)
    }

    /// The sets done in one exercise of a pack's workout, counting the ones ticked here.
    public func done(_ exercise: Pack.Exercise, in workout: Pack.Workout) -> Set<Int> {
        guard let block = pack?.program?.block else { return [] }
        var done = Set(exercise.rows.indices.filter { exercise.rows[$0].done })
        for (key, ticked) in setsDone()
        where key.block == block && key.cycle == workout.cycle && key.day == workout.day
            && key.slot == exercise.slot && key.exercise == exercise.exercise
        {
            guard let set = key.set else { continue }
            if ticked { done.insert(set) } else { done.remove(set) }
        }
        return done
    }

    /// The first workout of the pack that is not finished, by the pack or by what waits here.
    public var nextWorkout: Pack.Workout? {
        guard let program = pack?.program else { return nil }
        let undone = undone
        let mine = waiting.filter { undone[$0.id] == nil }
        return program.days.first { workout in
            let finished = mine.contains {
                $0.kind == .workout && $0.key?.block == program.block && $0.key?.cycle == workout.cycle
                    && $0.key?.day == workout.day
            }
            return !finished
                && workout.exercises.contains { exercise in
                    let skipped =
                        exercise.skipped
                        || mine.contains {
                            $0.kind == .skip
                                && $0.key
                                    == Entry.Key(
                                        block: program.block, cycle: workout.cycle, day: workout.day,
                                        slot: exercise.slot)
                        }
                    return !skipped && done(exercise, in: workout).count < exercise.sets
                }
        }
    }
}
