import Foundation

extension BodyStore.Source {
    /// For a stand-in with no workouts to name.
    public func kinds(in time: Range<Date>) async throws -> [(start: Date, end: Date, kind: String)] { [] }
}

/// Keeps the day records of `BodyDays` on the phone, one file a month, in a folder of their own beside `fuel.json`.
/// They are a copy of what Apple Health holds and can be read again at any time. So they stay out of `fuel.json`,
/// its backups and the phone's backup, and a file that cannot be opened is thrown away, not mended.
public struct BodyStore: Sendable {
    /// What is read. Each needs its own yes from Sergio.
    public enum Kind: String, Codable, CaseIterable, Sendable {
        case sleep, hrv, breathing, wrist, resting, heart, steps, vo2max, workouts, effort, estimatedEffort, energy, oxygen
    }

    /// Apple Health, or a test's stand-in for it.
    public protocol Source: Sendable {
        /// When the oldest sample starts. Nil when there is none, or when reading was refused: Health does not say which.
        func first(_ kind: Kind) async throws -> Date?
        /// Everything for these whole days, which follow each other, each from its own start to its own end. `nights` is the longer time to read sleep, and what is measured in it, for.
        func readings(days: [Range<Date>], nights: Range<Date>) async throws -> BodyDays.Readings
        /// One day's heart rate by the minute, worked out from the readings themselves (`RawHeart`). None when there
        /// is nothing to read, or Health will not give the readings either.
        func heart(day: Range<Date>) async throws -> [BodyDays.Beat]
        /// The kind of each workout that starts in this time and whose name says only "Workout" (`WorkoutKind`).
        func kinds(in time: Range<Date>) async throws -> [(start: Date, end: Date, kind: String)]
    }

    /// Older days still to be read, the newest month of them first. `to` moves back until it meets `from`.
    private struct Older: Codable {
        var from, to: Date
    }

    private struct Done: Codable {
        /// Raise it when the records or their rules change: everything is then read again. The records from before go
        /// on being shown meanwhile. A new `Kind` alone needs no new version: it is read from its first reading.
        static let version = 8
        /// The oldest version whose records still give the right scores. Raise it to `version` too when they would not:
        /// then the last scores worked out are shown instead. Version 5 only lacks readings that the live ATP can do
        /// without. Version 6 only lacks the time zone of each night and the midnights of each day: without them a night
        /// is read by the clock here, as it was. Version 7 only differs on a night the watch has under half of.
        static let scoredFrom = 5
        var version = Done.version
        /// Up to when everything is read, but for the days in `older`.
        var until: Date
        /// The kinds that have given a reading, in the order of `Kind`, so the same read writes the same file.
        var found: [Kind]
        /// When a read last got to today. Nil until the first one has.
        var last: Date?
        var older: Older?
        /// Days read before a day Health has no means for was read from its readings. Those left without a heart
        /// rate are tried once more, newest first, and `to` moves back until it meets `from`. Nil until worked out.
        var heartRetry: Older?
        /// The months before this one, yyyy-MM, are still those of an earlier version. Each stays until it is read again.
        var stale: String?
        /// Which time zone's midnights the days are filed by.
        var zones: [DayZones.Change]?
        /// A month file did not open, so everything is read again, as after an update that changed the records.
        var lost: Bool?
        /// The workouts of records from before a workout had its kind have been given it.
        var named: Bool?

        /// Older months, or older days to try for a heart rate, are still to be read.
        var olderLeft: Bool { older != nil || heartRetry.map { $0.from < $0.to } == true }
    }

    /// The records are of an earlier version, and no score can be worked out from them.
    struct Outdated: Error {}

    private enum Kept {
        case none
        case current(Done)
        /// To be read again, mostly as they are from an earlier version. `right`: the scores from them are right.
        case old(Done?, right: Bool)

        var done: Done? {
            switch self {
            case .none: nil
            case .current(let done): done
            case .old(let done, _): done
            }
        }
    }

    /// What Settings says about the reading.
    public struct Progress: Codable, Equatable, Sendable {
        /// When a read last got to today, in milliseconds. Nil until the first one has.
        public var at: Double?
        /// While older days are still being read: the oldest day it has gone back to, yyyy-MM-dd.
        public var reached: String?
        /// True while the records are those of an earlier version, until the months today's scores need are read again.
        public var updating: Bool?
        /// True with `updating` when Health gave nothing at all to read again, such as with access taken away. No read
        /// is under way then, and the old records stay.
        public var nothing: Bool?
    }

    private let folder: URL
    private var doneFile: URL { folder.appending(path: "read.json") }
    /// Where the records are read again after an update, beside the ones shown meanwhile.
    private var next: BodyStore { BodyStore(records: folder.appending(path: "Next")) }
    /// In `next` when Health gave nothing. It counts until something is read there.
    private var nothingFile: URL { folder.appending(path: "nothing") }

    /// `folder` is the one `fuel.json` is in.
    public init(folder: URL) {
        self.init(records: folder.appending(path: "Body"))
    }

    private init(records: URL) { folder = records }

    /// Reads as far back as the data goes the first time, later from before the last read: 7 days on the first read of
    /// a day, so a reading that reaches Health late still comes in, and 2 days after that. A kind that gives its first
    /// reading, such as one allowed later, is read from its start. The months today's scores need come first. Older ones
    /// follow, newest first, so a month that cannot be read never keeps the scores waiting: `recent` is called before
    /// them, and not when there is nothing older to read: the caller then refreshes at its end, also when a later round
    /// is cut off (`BodyRuns`). Each month is saved by itself, so a read that was cut off goes on where it stopped.
    /// After an update that changed the records, those months are read into a folder of their own, and take the place
    /// of the old ones once all are in. `found` is called once in such a read, when Health has something to read and
    /// before the months are in. When Health gives nothing at all, such as with access taken away, nothing changes.
    /// One run at a time: `ReadTurns` sees to it.
    public func update(
        from source: some Source, now: Date = .now, calendar: Calendar, recent: @Sendable () async -> Void = {},
        found: @Sendable () async -> Void = {}
    ) async throws {
        let next = next
        var state: Done
        if case .old(let old, let right) = try kept() {
            // Begun by yet another version.
            if case .old = try next.kept() { try next.remove() }
            guard let read = try await next.readRecent(from: source, now: now, calendar, before: old, found: found)
            else {
                return try next.save(Data(), to: next.nothingFile)
            }
            state = try take(read, keepingOlder: right, DayZones(calendar, kept: read.zones, until: read.until, now: now))
        } else {
            guard let read = try await readRecent(from: source, now: now, calendar) else { return }
            state = read
        }
        // Also what an app stopped in the middle of the swap left.
        try next.remove()
        let zones = DayZones(calendar, kept: state.zones, until: state.until, now: now)
        if state.named != true, state.found.contains(.workouts) {
            try await nameWorkouts(&state, from: source, zones)
        }
        if state.olderLeft { await recent() }
        // Before the older months: the days to try again are mostly recent ones.
        if try await retryHeart(&state, from: source, zones), state.older != nil { await recent() }
        while let left = state.older {
            let start = max(left.from, zones.startOfMonth(left.to.addingTimeInterval(-1)))
            let stale = state.stale.map { name(start, zones) < $0 } ?? false
            try await read(start..<left.to, from: source, zones, wholeMonth: stale)
            state.older = start > left.from ? Older(from: left.from, to: start) : nil
            if stale {
                state.stale = state.older == nil ? nil : name(start, zones)
                // Health has nothing from before.
                if state.older == nil { try removeMonths { $0 < name(start, zones) } }
            }
            (state.until, state.last) = (now, now)
            try write(state, to: doneFile)
        }
    }

    /// The midnights the days are filed by. The page's read of weight, burn and workouts takes them too, so those stay
    /// on their day after a flight. Throws while the phone is locked.
    func zones(_ calendar: Calendar, now: Date) throws -> DayZones { zones(try kept().done, calendar, now) }

    private func zones(_ done: Done?, _ calendar: Calendar, _ now: Date) -> DayZones {
        DayZones(calendar, kept: done?.zones, until: done.map { min($0.until, now) }, now: now)
    }

    /// The months today's scores need, and what changed since the last read. Nil when Health has nothing. `before` is
    /// the state of the records this read is to replace: they can be read again, but which midnights their days were
    /// filed by can only be kept.
    private func readRecent(
        from source: some Source, now: Date, _ calendar: Calendar, before: Done? = nil,
        found announce: @Sendable () async -> Void = {}
    ) async throws -> Done? {
        let done = try kept().done
        var last = done ?? before
        // A read that was cut off has got less far than he was last known to be in a zone.
        if let before, let until = last?.until { last?.until = max(until, before.until) }
        let zones = zones(last, calendar, now)
        var found = Set(done?.found ?? [])
        let today = zones.key(now)
        // By the last read that got to today: one that was cut off before it does not count as the day's first.
        let back = done?.last.map { zones.key($0) == today } == true ? 2 : 7
        var starts = done.map { [zones.start(of: DayZones.add(-back, to: zones.key(min($0.until, now))))] } ?? []
        var gives = false
        for kind in Kind.allCases {
            if let first = try await source.first(kind) {
                gives = true
                if found.insert(kind).inserted { starts.append(first) }
            } else if kind != .estimatedEffort {
                // Such as access taken away. Once it is back, the kind is read from its start, or the days between
                // would stay without it. A refusal of Apple's estimate looks the same and can come and go.
                found.remove(kind)
            }
        }
        // Nothing at all: what is kept stays as it is, and the next read that finds something starts from there.
        guard gives, let earliest = starts.min() else { return nil }
        let kinds = Kind.allCases.filter(found.contains)
        let needed = zones.startOfMonth(zones.start(of: DayZones.add(-Self.recentDays, to: today)))
        var from = zones.startOfDay(min(earliest, now))
        var older = done?.older
        if from < needed {
            older = Older(from: min(from, older?.from ?? from), to: max(needed, older?.to ?? needed))
            from = needed
        }
        var retry = done?.heartRetry
        if retry == nil { retry = try await daysToRetry(done, from: source, back: back, now: now, zones) }
        var state = Done(until: from, found: kinds, last: done?.last, older: older, heartRetry: retry, stale: done?.stale,
            zones: zones.changes, named: done?.named)
        if kinds != done?.found || older?.from != done?.older?.from || older?.to != done?.older?.to
            || done?.heartRetry == nil || done?.zones != zones.changes
        {
            // Before the read, so one that is cut off starts here again and not at the last read.
            try write(state, to: doneFile)
        }
        await announce()
        let end = zones.start(of: zones.next(today))
        while from < end {
            let days = from..<min(zones.nextMonth(from), end)
            try await read(days, from: source, zones)
            state.until = min(days.upperBound, now)
            if days.upperBound >= end { state.last = now }
            try write(state, to: doneFile)
            from = days.upperBound
        }
        // A move west can take back a day that an earlier read had begun. Its minutes are in the days up to today now.
        try removeDays(after: today)
        return state
    }

    /// Gives the workouts of records from before `kind` was kept their kind, once, by a read of the workouts alone.
    /// Reading everything again could give other numbers than the ones shown, so only `kind` is written. Months of an
    /// earlier version are left: they are read again anyway.
    private func nameWorkouts(_ done: inout Done, from source: some Source, _ zones: DayZones) async throws {
        func unnamed(_ workout: BodyDays.Workout) -> Bool { workout.name == "Workout" && workout.kind == nil }
        for month in try months() where month >= done.stale ?? "" {
            var days = try records(of: month)
            let open = days.filter { $0.workouts.contains(where: unnamed) }
            guard let first = open.first, let last = open.last else { continue }
            let found = try await source.kinds(
                in: zones.start(of: first.k)..<zones.start(of: zones.next(last.k)))
            try Task.checkCancellation()
            var changed = false
            for i in days.indices {
                for j in days[i].workouts.indices where unnamed(days[i].workouts[j]) {
                    let workout = days[i].workouts[j]
                    let same = found.first {
                        BodyDays.ms($0.start) == workout.start && BodyDays.ms($0.end) == workout.end
                    }
                    guard let same else { continue }
                    (days[i].workouts[j].kind, changed) = (same.kind, true)
                }
            }
            if changed { try write(days, to: file(month)) }
        }
        done.named = true
        try write(done, to: doneFile)
    }

    /// Puts the months read again in place of the old ones. Older months stay until they are read again too, if the
    /// scores from them are right. The state goes last: stopped before it, the swap is done again from `next`.
    private func take(_ read: Done, keepingOlder: Bool, _ zones: DayZones) throws -> Done {
        let new = Set(try next.months())
        for month in new {
            guard let data = try Files.read(next.file(month)) else { continue }
            try save(data, to: file(month))
        }
        var done = read
        done.stale = keepingOlder ? read.older.map { name($0.to, zones) } : nil
        try removeMonths { !new.contains($0) && $0 >= done.stale ?? "" }
        try write(done, to: doneFile)
        return done
    }

    /// From the first heart rate up to where this read starts. None before the first read, or in days still to be
    /// read: those are read the new way anyway.
    private func daysToRetry(_ done: Done?, from source: some Source, back: Int, now: Date, _ zones: DayZones)
        async throws -> Older
    {
        let today = zones.startOfDay(now)
        guard let done, let first = try await source.first(.heart) else { return Older(from: today, to: today) }
        let to = zones.start(of: DayZones.add(-back, to: zones.key(min(done.until, now))))
        let from = max(zones.startOfDay(first), done.older?.to ?? .distantPast)
        return Older(from: min(from, to), to: to)
    }

    /// Tries each day without a heart rate once, and saves how far it got after each. True when one got one.
    private func retryHeart(_ done: inout Done, from source: some Source, _ zones: DayZones) async throws -> Bool {
        var filled = false
        while var left = done.heartRetry, left.from < left.to {
            // One month's records are held at a time.
            let start = max(left.from, zones.startOfMonth(left.to.addingTimeInterval(-1)))
            let kept = try records(of: name(start, zones))
            while left.to > start {
                let k = zones.key(left.to.addingTimeInterval(-1))
                let day = zones.start(of: k)
                let range = day..<zones.start(of: zones.next(k))
                let old = kept.first { $0.k == k }
                if old?.heart == nil {
                    var read = BodyDays.Readings()
                    read.heart = try await source.heart(day: range)
                    try Task.checkCancellation()
                    if let new = BodyDays.days(read, in: range, zones: zones).first {
                        var record = old ?? new
                        (record.heart, record.start, record.end) = (new.heart, new.start, new.end)
                        try put([record], in: range, zones)
                        filled = true
                    }
                }
                left.to = day
                done.heartRetry = left
                try write(done, to: doneFile)
            }
        }
        return filled
    }

    /// `BodyScores.first(for:)` goes back 91 days for today's scores.
    private static let recentDays = 91

    /// Reads and saves days of one month. `wholeMonth`: nothing that was there for the month stays.
    private func read(
        _ days: Range<Date>, from source: some Source, _ zones: DayZones, wholeMonth: Bool = false
    ) async throws {
        let nights = BodyDays.nights(for: days, calendar: zones.calendar(of: zones.key(days.lowerBound)))
        let read = try await source.readings(days: zones.days(in: days).map(\.time), nights: nights)
        // A read that was stopped may have given back only a part.
        try Task.checkCancellation()
        let records = BodyDays.days(read, in: days, zones: zones)
        guard wholeMonth else { return try put(records, in: days, zones) }
        let month = name(days.lowerBound, zones)
        if records.isEmpty { try removeMonths { $0 == month } } else { try write(records, to: file(month)) }
    }

    /// Up to when the records are read. Nil before the first read.
    public func readUntil() throws -> Date? { try kept().done?.until }

    /// True while the records are those of an earlier version, and the ones today's scores need are being read again.
    public func updating() throws -> Bool {
        if case .old = try kept() { true } else { false }
    }

    private var gaveNothing: Bool {
        let files = FileManager.default
        return files.fileExists(atPath: next.nothingFile.path) && !files.fileExists(atPath: next.doneFile.path)
    }

    /// Nil before the first read has saved anything. Throws while the phone is locked.
    public func progress(calendar: Calendar) throws -> Progress? {
        let kept = try kept(), done = kept.done
        func at(_ date: Date?) -> Double? { date.map { ($0.timeIntervalSince1970 * 1000).rounded() } }
        return switch kept {
        case .none: nil
        case .old: Progress(at: at(done?.last), updating: true, nothing: gaveNothing ? true : nil)
        case .current: Progress(at: at(done?.last), reached: done?.older.map { DayZones(calendar, kept: done?.zones, until: done?.until, now: done?.until ?? $0.to).key($0.to) })
        }
    }

    /// The records from one day to another, both included, yyyy-MM-dd. A day with no readings has none.
    /// Throws `Outdated` when they are of an earlier version and no score can be worked out from them.
    public func days(from: String, through: String) throws -> [BodyDays.Day] {
        let kept = try kept()
        var old = false
        if case .old(_, let right) = kept {
            guard right else { throw Outdated() }
            old = true
        }
        let stale = kept.done?.stale ?? ""
        return try months().filter { $0 >= from.prefix(7) && $0 <= through.prefix(7) }
            .flatMap { name in
                do {
                    return try month(file(name))
                } catch is DecodingError where old {
                    throw Outdated()
                } catch is DecodingError where name < stale {
                    // It is read again soon, and the newer ones do not wait for it.
                    return []
                }
            }
            .filter { $0.k >= from && $0.k <= through }.sorted { $0.k < $1.k }
    }

    /// The same, for the scores and the pages: a night Health gave no time zone for has the one he was in when he woke,
    /// by the kept day zones. So its times, its usual and On time go by one clock, also after a flight. The files stay
    /// as they are.
    func days(from: String, through: String, calendar: Calendar, now: Date) throws -> [BodyDays.Day] {
        let zones = try zones(calendar, now: now)
        return try days(from: from, through: through).map { day in
            guard let night = day.night, night.zone == nil else { return day }
            var day = day
            day.night?.zone = zones.zone(at: night.wake)
            return day
        }
    }

    /// The months there is a file for, yyyy-MM.
    private func months() throws -> [String] {
        guard FileManager.default.fileExists(atPath: folder.path) else { return [] }
        return try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }.map { $0.deletingPathExtension().lastPathComponent }
            .filter { $0.wholeMatch(of: /\d{4}-\d{2}/) != nil }.sorted()
    }

    private func file(_ month: String) -> URL { folder.appending(path: "\(month).json") }

    private func name(_ date: Date, _ zones: DayZones) -> String { String(zones.key(date).prefix(7)) }

    private func removeMonths(where gone: (String) -> Bool) throws {
        for month in try months() where gone(month) { try FileManager.default.removeItem(at: file(month)) }
    }

    private func remove() throws {
        if FileManager.default.fileExists(atPath: folder.path) { try FileManager.default.removeItem(at: folder) }
    }

    /// Puts these days, all of one month, in place of what was there for them.
    private func put(_ days: [BodyDays.Day], in range: Range<Date>, _ zones: DayZones) throws {
        let (from, to) = (zones.key(range.lowerBound), zones.key(range.upperBound))
        let name = String(from.prefix(7))
        let old = try records(of: name)
        let new = (old.filter { $0.k < from || $0.k >= to } + days).sorted { $0.k < $1.k }
        if new != old { try write(new, to: file(name)) }
    }

    private func removeDays(after day: String) throws {
        for month in try months() where month >= day.prefix(7) {
            let old = try records(of: month)
            let new = old.filter { $0.k <= day }
            if new != old { try write(new, to: file(month)) }
        }
    }

    /// What is kept for a month, yyyy-MM, before it is written over. A file that cannot be opened has the next read
    /// go through everything again, by the same midnights.
    private func records(of name: String) throws -> [BodyDays.Day] {
        do {
            return try month(file(name))
        } catch let error as DecodingError {
            if var done = try kept().done {
                done.lost = true
                try write(done, to: doneFile)
            } else {
                try FileManager.default.removeItem(at: doneFile)
            }
            throw error
        }
    }

    private func month(_ url: URL) throws -> [BodyDays.Day] {
        try Files.read(url).map { try JSONDecoder().decode([BodyDays.Day].self, from: $0) } ?? []
    }

    private func kept() throws -> Kept {
        guard let data = try Files.read(doneFile) else {
            // `records(of:)` found one file of this version that does not open. The others do.
            return try months().isEmpty ? .none : .old(nil, right: true)
        }
        guard let done = try? JSONDecoder().decode(Done.self, from: data) else { return .old(nil, right: false) }
        if done.version == Done.version { return done.lost == true ? .old(done, right: true) : .current(done) }
        return .old(done, right: (Done.scoredFrom..<Done.version).contains(done.version))
    }

    private func write(_ value: some Encodable, to url: URL) throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        try save(encoder.encode(value), to: url)
    }

    private func save(_ data: Data, to url: URL) throws {
        if !FileManager.default.fileExists(atPath: folder.path) {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            var (url, values) = (folder, URLResourceValues())
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
        }
        // Closed while the phone is locked, as Health itself is.
        try data.write(to: url, options: [.atomic, .completeFileProtection])
    }
}
