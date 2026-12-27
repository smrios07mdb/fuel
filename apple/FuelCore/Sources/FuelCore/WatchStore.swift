import Foundation

/// The watch's own data: the newest pack, and the entries it has made, in two files. It works from these
/// alone, with the phone off. Not for more than one thread: the watch app uses it on the main one.
public final class WatchStore {
    public static let entriesFile = "entries.json"
    public static let packFile = "pack.json"
    public static let newerPackFile = "pack.newer"

    /// A confirmed entry stays this long, so today's numbers can still take it back after an Undo.
    static let keepConfirmed: Int64 = 2 * 86_400_000
    /// Ticks of one workout this close belong together: `SAME_WORKOUT` in `index.html`.
    static let sameWorkout: Int64 = 4 * 3_600_000

    struct Stored: Codable {
        var entry: Entry
        var confirmed = false
    }

    let folder: URL
    private let readOnly: Bool
    private(set) var stored: [Stored]
    public private(set) var pack: Pack?
    /// A newer phone app sent something this version cannot read. It is kept and nothing is changed.
    public private(set) var needsUpdate: Bool

    /// `readOnly` is for the watch face, which runs beside the app: it gets the same numbers and writes nothing.
    public init(folder: URL, now: Date = .now, readOnly: Bool = false) throws {
        self.folder = folder
        self.readOnly = readOnly
        let entries = folder.appending(path: Self.entriesFile)
        // A list that cannot be read counts as empty, as in the app, which also moves it aside.
        stored =
            readOnly
            ? try Files.read(entries).flatMap { try? JSONDecoder().decode([Stored].self, from: $0) } ?? []
            : try Files.list(Stored.self, at: entries)
        pack = try Files.read(folder.appending(path: Self.packFile)).flatMap {
            try? JSONDecoder().decode(Pack.self, from: $0)
        }
        needsUpdate = FileManager.default.fileExists(atPath: folder.appending(path: Self.newerPackFile).path)
        // The app may have been stopped between keeping a pack and acting on it.
        try apply(now: now)
    }

    /// Saves the entry on the watch. Say "logged" only after this returns. One that is already there stays as it is.
    public func log(_ entry: Entry) throws {
        try log([entry])
    }

    /// The same for several, in one write: all of them are saved, or none.
    func log(_ entries: [Entry]) throws {
        let held = Set(stored.map(\.entry.id))
        let new = entries.filter { !held.contains($0.id) }
        guard !new.isEmpty else { return }
        try save(stored + new.map { Stored(entry: $0) })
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
        next.removeAll { $0.confirmed && $0.entry.at < time - Self.keepConfirmed }
        // The phone had these and lost them with a restore, so they wait again. Without the field it was an erase.
        if let from = pack?.sendAgainFrom {
            for index in next.indices where next[index].entry.at >= from && !added.contains(next[index].entry.id) {
                next[index].confirmed = false
            }
        }
        // One the phone does not have stays however old it is: only the person can have it dropped, on the phone.
        next.removeAll { !$0.confirmed && $0.entry.at < drop }
        if next.count != stored.count || zip(next, stored).contains(where: { $0.confirmed != $1.confirmed }) {
            try save(next)
        }
    }

    private func save(_ next: [Stored]) throws {
        if !readOnly {
            try Files.write(try JSONEncoder().encode(next), to: folder.appending(path: Self.entriesFile))
        }
        stored = next
    }

    // MARK: Numbers, with what waits counted once

    var undone: [String: Entry] {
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
        let takingBack = Set(waiting.compactMap(\.of))
        for item in stored where item.entry.kind == .meal && item.entry.day == day {
            // Once in the phone's data and no longer listed: erased, or lost in a restore on an older phone app.
            if current != nil && item.confirmed && !added.contains(item.entry.id) { continue }
            let inTotal = current != nil && added.contains(item.entry.id)
            // In the total, only a waiting undo comes off. A confirmed one is counted there.
            let sign: Double =
                inTotal ? (takingBack.contains(item.entry.id) ? -1 : 0) : (undone[item.entry.id] == nil ? 1 : 0)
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
        let training = (today ? pack.mark : nil) ?? ((today && pack.training) || trained(on: day))
        return training ? pack.targets.train : pack.targets.rest
    }

    public func left(on day: String) -> Pack.Macros? {
        guard let target = targets(on: day) else { return nil }
        let eaten = eaten(on: day)
        return Pack.Macros(
            kcal: target.kcal - eaten.kcal, p: target.p - eaten.p, c: target.c - eaten.c, f: target.f - eaten.f)
    }

    /// Entries the phone has that were undone here since: the pack still shows them.
    var takenBack: [Entry] {
        let undone = Set(waiting.compactMap(\.of))
        return stored.filter { $0.confirmed && undone.contains($0.entry.id) }.map(\.entry)
    }

    /// The newest weight, the pack's or one that waits.
    public var lastWeight: Pack.Weight? {
        let undone = undone
        var held = pack?.weight
        // The pack holds it, so only an undo that still waits takes it back, as in `takenBack`.
        if let from = held?.from, waiting.contains(where: { $0.of == from }) {
            held = held?.before.map { Pack.Weight(day: $0.day, kg: $0.kg) }
        }
        let mine = waiting.last { $0.kind == .weight && undone[$0.id] == nil }
        if let mine, let kg = mine.kg, mine.day >= (held?.day ?? "") {
            return Pack.Weight(day: mine.day, kg: kg)
        }
        return held
    }

    /// The last of Apple's scores saved here and not taken back. Known until 2 days after the phone has it.
    public var lastAppleScore: Entry? { appleScores.max { $0.at < $1.at } }

    /// Whether the next one is the first of that day, which also asks for Apple's sleep score.
    public func isFirstAppleScore(on day: String) -> Bool { !appleScores.contains { $0.day == day } }

    private var appleScores: [Entry] {
        let undone = undone
        return stored.map(\.entry).filter { $0.kind == .apple && $0.score != nil && undone[$0.id] == nil }
    }

    // MARK: The workout

    /// True when a set that waits here counts on `day`. The phone dates a set by its workout, not by the tick
    /// (`tickSet` in `index.html`): the date of the last tick of that workout up to 4 hours before it, else the entry's
    /// own `day`. A change to that rule is made in both.
    private func trained(on day: String) -> Bool {
        let undone = undone
        let added = Set(pack?.added ?? [])
        /// The ticks that stand, by set.
        var ticks: [Entry.Key: (at: Int64, day: String, waits: Bool)] = [:]
        // Also the confirmed sets: a workout can begin before the iPhone is gone. One it no longer lists is not there.
        for item in stored.sorted(by: { $0.entry.at < $1.entry.at }) {
            let entry = item.entry
            guard entry.kind == .set || entry.kind == .unset, let key = entry.key, undone[entry.id] == nil,
                !item.confirmed || added.contains(entry.id)
            else { continue }
            ticks[key] = nil
            guard entry.kind == .set else { continue }
            let last = ticks.filter {
                $0.key.block == key.block && $0.key.cycle == key.cycle && $0.key.day == key.day
            }.values.max { $0.at < $1.at }
            let joined = last.flatMap { entry.at - $0.at <= Self.sameWorkout ? $0.day : nil }
            ticks[key] = (entry.at, joined ?? entry.day, !item.confirmed)
        }
        return ticks.values.contains { $0.waits && $0.day == day }
    }

    /// The sets ticked here that the pack does not hold, after unticks and undos.
    func setsDone() -> [Entry.Key: Bool] {
        let undone = undone
        var sets: [Entry.Key: Bool] = [:]
        for entry in takenBack where entry.kind == .set {
            if let key = entry.key { sets[key] = false }
        }
        for entry in waiting where entry.kind == .set || entry.kind == .unset {
            guard let key = entry.key, undone[entry.id] == nil else { continue }
            sets[key] = entry.kind == .set
        }
        return sets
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

    /// Skipped in the pack or here, unless the skip was undone here.
    public func skipped(_ exercise: Pack.Exercise, in workout: Pack.Workout) -> Bool {
        guard let block = pack?.program?.block else { return exercise.skipped }
        let slot = Entry.Key(block: block, cycle: workout.cycle, day: workout.day, slot: exercise.slot)
        let undone = undone
        if waiting.contains(where: { $0.kind == .skip && $0.key == slot && undone[$0.id] == nil }) { return true }
        return exercise.skipped
            && !takenBack.contains {
                $0.kind == .skip && $0.key == slot && (exercise.skipFrom == nil || exercise.skipFrom == $0.id)
            }
    }

    /// The workout the pack names as next, passed over only when it is done: saved here or on the phone's word, or
    /// every set ticked or skipped. Which one is next is the page's rule, so it is not worked out again.
    public var nextWorkout: Pack.Workout? {
        guard let program = pack?.program else { return nil }
        let days = program.days.map(slotted)
        let undone = undone
        let mine = waiting.filter { undone[$0.id] == nil }
        func isOpen(_ workout: Pack.Workout) -> Bool {
            let finished =
                workout.saved == true
                || mine.contains {
                    $0.kind == .workout && $0.key?.block == program.block && $0.key?.cycle == workout.cycle
                        && $0.key?.day == workout.day
                }
            return !finished
                && workout.exercises.contains {
                    !skipped($0, in: workout) && done($0, in: workout).count < $0.sets
                }
        }

        // A set or a skip taken back here reopens its workout. With nothing done on a later one, that is
        // where the page would go back to.
        let back = (takenBack.filter { $0.kind == .set || $0.kind == .skip } + mine.filter { $0.kind == .unset })
            .compactMap(\.key).filter { $0.block == program.block }
        let reopened = days.indices.first { index in
            let workout = days[index]
            return back.contains { $0.cycle == workout.cycle && $0.day == workout.day } && isOpen(workout)
                && !days[(index + 1)...].contains { later in
                    later.exercises.contains { !done($0, in: later).isEmpty }
                }
        }
        if let reopened { return days[reopened] }

        let start = days.firstIndex { $0.cycle == program.next.cycle && $0.day == program.next.day } ?? 0
        return (days[start...] + days[..<start]).first(where: isOpen)
    }
}
