import Foundation

/// A tick or an untick of a working set, for the day it counts on.
struct SetTick {
    var key: Entry.Key
    var at: Int64
    /// The local date it was made on.
    var day: String
    var done: Bool
    /// The page does not have it yet.
    var waits: Bool

    /// The days that ticks still waiting count on. The phone dates a set by its workout, not by the tick (`tickSet` in
    /// `page/train.js`): the date of the last tick of that workout up to 4 hours before it, else its own `day`. A change
    /// to that rule is made in both. `ticks` are in the order they were made.
    static func waitingDays(_ ticks: [SetTick]) -> Set<String> {
        /// The ticks that stand, by set.
        var standing: [Entry.Key: SetTick] = [:]
        for var tick in ticks {
            let key = tick.key
            standing[key] = nil
            guard tick.done else { continue }
            let last = standing.values.filter {
                $0.key.block == key.block && $0.key.cycle == key.cycle && $0.key.day == key.day
            }.max { $0.at < $1.at }
            if let last, tick.at - last.at <= WatchStore.sameWorkout { tick.day = last.day }
            standing[key] = tick
        }
        return Set(standing.values.filter(\.waits).map(\.day))
    }
}

extension WidgetRecord {
    /// What the watch sent for one day and the page has not taken in.
    public struct Waiting: Codable, Equatable, Sendable {
        /// The meals, each once, less those the page has that an undo still takes out.
        public var eaten: Amounts
        /// A set was done.
        public var training: Bool

        public init(eaten: Amounts = .init(kcal: 0, p: 0), training: Bool = false) {
            (self.eaten, self.training) = (eaten, training)
        }
    }

    /// Works out `waiting` anew from the inbox and `fuel.json` in `folder`. Throws when one cannot be read: then nothing
    /// changes.
    public mutating func takeWaiting(from inbox: Inbox, folder: URL) throws {
        let texts = try inbox.waiting()
        let data = texts.isEmpty ? nil : try Files.read(folder.appending(path: FileStore.dataFile))
        waiting = try Self.waiting(texts, beside: data)
    }

    /// `entries` are the inbox's texts, and `data` is the page's own file, nil when there is none. What the page would not add
    /// (`addEntries` in `page/data.js`) does not count here either. Nil when nothing waits that the widgets show.
    static func waiting(_ entries: [String], beside data: Data?) throws -> [String: Waiting]? {
        var seen: Set<String> = []
        let read = entries.compactMap { text -> Entry? in
            guard let entry = try? JSONDecoder().decode(Entry.self, from: Data(text.utf8)), entry.pageAdds,
                seen.insert(entry.id).inserted
            else { return nil }
            return entry
        }
        guard !read.isEmpty else { return nil }
        let page = try data.map { try JSONDecoder().decode(PageData.self, from: $0) } ?? PageData()
        // One the page has may still be here: sent again, or not yet taken out of the inbox.
        let new = read.filter { page.synced?[$0.id] == nil && Double($0.at) >= page.dropBefore ?? 0 }
        let undone = Set(new.compactMap(\.of))

        var days: [String: Waiting] = [:]
        func add(_ kcal: Double, _ p: Double, on day: String) {
            days[day, default: Waiting()].eaten.kcal += kcal
            days[day, default: Waiting()].eaten.p += p
        }
        for entry in new where entry.kind == .meal && !undone.contains(entry.id) {
            for food in entry.items ?? [] { add(food.kcal, food.p, on: entry.day) }
        }
        if !undone.isEmpty {
            for (day, log) in page.log ?? [:] {
                for food in log.entries ?? [] where food.from.map(undone.contains) == true {
                    add(-(food.kcal ?? 0), -(food.p ?? 0), on: day)
                }
            }
        }

        let blocks = page.training?.blocks ?? [:]
        var ticks = new.compactMap { entry -> SetTick? in
            guard entry.kind == .set || entry.kind == .unset, !undone.contains(entry.id), let key = entry.key,
                blocks[key.block] != nil
            else { return nil }
            return SetTick(key: key, at: entry.at, day: entry.day, done: entry.kind == .set, waits: true)
        }
        if ticks.contains(where: \.done) {
            for id in Set(ticks.map(\.key.block)) {
                ticks += blocks[id]?.ticks(in: id, without: undone) ?? []
            }
            // At the same time the page's own stands, so it goes last.
            ticks.sort { ($0.at, $0.waits ? 0 : 1) < ($1.at, $1.waits ? 0 : 1) }
            for day in SetTick.waitingDays(ticks) { days[day, default: Waiting()].training = true }
        }
        return days.isEmpty ? nil : days
    }

    /// The parts of `fuel.json` that say what the page has.
    private struct PageData: Decodable {
        struct Log: Decodable { var entries: [Food]? }
        /// `from` is the id of the watch's entry that made it.
        struct Food: Decodable {
            var from: String?
            var kcal, p: Double?
        }
        struct Training: Decodable { var blocks: [String: Block]? }
        struct Block: Decodable {
            var sets, unfit: [Logged]?

            /// Its sets whose time is known. `off` is when one was unticked.
            func ticks(in block: String, without undone: Set<String>) -> [SetTick] {
                ((sets ?? []) + (unfit ?? [])).compactMap { set in
                    guard let cycle = set.cycle, let day = set.day, let time = set.done == true ? set.at : set.off,
                        let at = Int64(exactly: time.rounded()),
                        set.from.map(undone.contains) != true
                    else { return nil }
                    let key = Entry.Key(
                        block: block, cycle: cycle, day: day, slot: set.slot, set: set.set, exercise: set.exercise)
                    return SetTick(key: key, at: at, day: set.date ?? "", done: set.done == true, waits: false)
                }
            }
        }
        struct Logged: Decodable {
            var cycle, day, slot, set: Int?
            var exercise, date, from: String?
            var done: Bool?
            var at, off: Double?
        }

        /// The entries the page has handled, by id.
        var synced: [String: Double]?
        /// Entries made before this are dropped.
        var dropBefore: Double?
        var log: [String: Log]?
        var training: Training?
    }
}

extension Entry {
    /// Whether the page takes in this meal, set, untick or undo, as `ENTRY_KINDS` in `page/data.js` has it. One it does not
    /// take stays in the inbox, so it would count forever. False for the other kinds, which no widget shows.
    fileprivate var pageAdds: Bool {
        guard format == Entry.format, version == Entry.version, id.wholeMatch(of: /[A-Za-z0-9]+/) != nil,
            day.wholeMatch(of: /\d{4}-\d{2}-\d{2}/) != nil
        else { return false }
        switch kind {
        case .meal:
            return ["Breakfast", "Lunch", "Dinner", "Snacks"].contains(slot) && items?.isEmpty == false
        case .set, .unset:
            guard let key, let slot = key.slot, let set = key.set, key.exercise != nil else { return false }
            return min(key.cycle, key.day, slot, set) >= 0 && min(weight ?? 0, reps ?? 0) >= 0
        case .undo: return of != nil
        case .weight, .skip, .workout, .apple, .look, .warmup, .felt: return false
        }
    }
}
