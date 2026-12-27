import Foundation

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
        /// Everything for these whole days. `nights` is the longer time to read sleep, and what is measured in it, for.
        func readings(days: Range<Date>, nights: Range<Date>) async throws -> BodyDays.Readings
        /// One day's heart rate by the minute, worked out from the readings themselves (`RawHeart`). None when there
        /// is nothing to read, or Health will not give the readings either.
        func heart(day: Range<Date>) async throws -> [BodyDays.Beat]
    }

    /// Older days still to be read, the newest month of them first. `to` moves back until it meets `from`.
    private struct Older: Codable {
        var from, to: Date
    }

    private struct Done: Codable {
        /// Raise it when the records or their rules change: everything is then read again. The records from before go
        /// on being shown meanwhile. A new `Kind` alone needs no new version: it is read from its first reading.
        static let version = 6
        /// The oldest version whose records still give the right scores. Raise it to `version` too when they would not:
        /// then the last scores worked out are shown instead. Version 5 only lacks readings that the live ATP can do
        /// without.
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

    /// Reads as far back as the data goes the first time, later from 7 days before the last read. A kind that gives
    /// its first reading, such as one allowed later, is read from its start. The months today's scores need come first,
    /// and `recent` is called once they are in. Older ones follow, newest first, so a month that cannot be read never
    /// keeps the scores waiting. Each month is saved by itself, so a read that was cut off goes on where it stopped.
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
        if case .old(_, let right) = try kept() {
            // Begun by yet another version.
            if case .old = try next.kept() { try next.remove() }
            guard let read = try await next.readRecent(from: source, now: now, calendar, found: found) else {
                return try next.save(Data(), to: next.nothingFile)
            }
            state = try take(read, keepingOlder: right, calendar)
        } else {
            guard let read = try await readRecent(from: source, now: now, calendar) else { return }
            state = read
        }
        // Also what an app stopped in the middle of the swap left.
        try next.remove()
        await recent()
        // Before the older months: the days to try again are mostly recent ones.
        if try await retryHeart(&state, from: source, calendar) { await recent() }
        while let left = state.older {
            let start = max(left.from, month(of: left.to.addingTimeInterval(-1), calendar))
            let stale = state.stale.map { name(start, calendar) < $0 } ?? false
            try await read(start..<left.to, from: source, calendar, wholeMonth: stale)
            state.older = start > left.from ? Older(from: left.from, to: start) : nil
            if stale {
                state.stale = state.older == nil ? nil : name(start, calendar)
                // Health has nothing from before.
                if state.older == nil { try removeMonths { $0 < name(start, calendar) } }
            }
            (state.until, state.last) = (now, now)
            try write(state, to: doneFile)
        }
    }

    /// The months today's scores need, and what changed since the last read. Nil when Health has nothing.
    private func readRecent(
        from source: some Source, now: Date, _ calendar: Calendar, found announce: @Sendable () async -> Void = {}
    ) async throws -> Done? {
        var done = try kept().done
        if let older = done?.older { done?.older = whole(older, calendar) }
        var found = Set(done?.found ?? [])
        var starts = done.map { [BodyDays.add(-7, to: min($0.until, now), calendar)] } ?? []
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
        let today = calendar.startOfDay(for: now)
        let needed = month(of: BodyDays.add(-Self.recentDays, to: today, calendar), calendar)
        var from = calendar.startOfDay(for: min(earliest, now))
        var older = done?.older
        if from < needed {
            older = Older(from: min(from, older?.from ?? from), to: max(needed, older?.to ?? needed))
            from = needed
        }
        var retry = done?.heartRetry
        if retry == nil { retry = try await daysToRetry(done, from: source, now: now, calendar) }
        var state = Done(until: from, found: kinds, last: done?.last, older: older, heartRetry: retry, stale: done?.stale)
        if kinds != done?.found || older?.from != done?.older?.from || older?.to != done?.older?.to
            || done?.heartRetry == nil
        {
            // Before the read, so one that is cut off starts here again and not at the last read.
            try write(state, to: doneFile)
        }
        await announce()
        let end = BodyDays.add(1, to: today, calendar)
        while from < end {
            let days = from..<min(calendar.dateInterval(of: .month, for: from)?.end ?? end, end)
            try await read(days, from: source, calendar)
            state.until = min(days.upperBound, now)
            if days.upperBound >= end { state.last = now }
            try write(state, to: doneFile)
            from = days.upperBound
        }
        return state
    }

    /// The same days where the phone is now. After a flight the times kept are no longer midnight, and a day read in
    /// part would be there twice, or cut short.
    private func whole(_ older: Older, _ calendar: Calendar) -> Older {
        let to = calendar.startOfDay(for: older.to)
        return Older(
            from: calendar.startOfDay(for: older.from), to: to == older.to ? to : BodyDays.add(1, to: to, calendar))
    }

    /// Puts the months read again in place of the old ones. Older months stay until they are read again too, if the
    /// scores from them are right. The state goes last: stopped before it, the swap is done again from `next`.
    private func take(_ read: Done, keepingOlder: Bool, _ calendar: Calendar) throws -> Done {
        let new = Set(try next.months())
        for month in new {
            guard let data = try Files.read(next.file(month)) else { continue }
            try save(data, to: file(month))
        }
        var done = read
        done.stale = keepingOlder ? read.older.map { name($0.to, calendar) } : nil
        try removeMonths { !new.contains($0) && $0 >= done.stale ?? "" }
        try write(done, to: doneFile)
        return done
    }

    /// From the first heart rate up to where this read starts. None before the first read, or in days still to be
    /// read: those are read the new way anyway.
    private func daysToRetry(_ done: Done?, from source: some Source, now: Date, _ calendar: Calendar)
        async throws -> Older
    {
        let today = calendar.startOfDay(for: now)
        guard let done, let first = try await source.first(.heart) else { return Older(from: today, to: today) }
        let to = calendar.startOfDay(for: BodyDays.add(-7, to: min(done.until, now), calendar))
        let from = max(calendar.startOfDay(for: first), done.older?.to ?? .distantPast)
        return Older(from: min(from, to), to: to)
    }

    /// Tries each day without a heart rate once, and saves how far it got after each. True when one got one.
    private func retryHeart(_ done: inout Done, from source: some Source, _ calendar: Calendar) async throws -> Bool {
        var filled = false
        while var left = done.heartRetry, left.from < left.to {
            // One month's records are held at a time.
            let start = max(left.from, month(of: left.to.addingTimeInterval(-1), calendar))
            let kept = try records(of: String(HealthDays.key(start, calendar).prefix(7)))
            while left.to > start {
                let day = calendar.startOfDay(for: left.to.addingTimeInterval(-1))
                let range = day..<BodyDays.add(1, to: day, calendar)
                let k = HealthDays.key(day, calendar)
                var record = kept.first { $0.k == k } ?? BodyDays.Day(k: k)
                if record.heart == nil {
                    var read = BodyDays.Readings()
                    read.heart = try await source.heart(day: range)
                    try Task.checkCancellation()
                    if let heart = BodyDays.days(read, in: range, calendar: calendar).first?.heart {
                        record.heart = heart
                        try put([record], in: range, calendar)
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

    private func month(of date: Date, _ calendar: Calendar) -> Date {
        calendar.dateInterval(of: .month, for: date)?.start ?? calendar.startOfDay(for: date)
    }

    /// Reads and saves days of one month. `wholeMonth`: nothing that was there for the month stays.
    private func read(
        _ days: Range<Date>, from source: some Source, _ calendar: Calendar, wholeMonth: Bool = false
    ) async throws {
        let read = try await source.readings(days: days, nights: BodyDays.nights(for: days, calendar: calendar))
        // A read that was stopped may have given back only a part.
        try Task.checkCancellation()
        let records = BodyDays.days(read, in: days, calendar: calendar)
        guard wholeMonth else { return try put(records, in: days, calendar) }
        let month = name(days.lowerBound, calendar)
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
        case .current: Progress(at: at(done?.last), reached: done?.older.map { HealthDays.key($0.to, calendar) })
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

    /// The months there is a file for, yyyy-MM.
    private func months() throws -> [String] {
        guard FileManager.default.fileExists(atPath: folder.path) else { return [] }
        return try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            .filter { $0.pathExtension == "json" }.map { $0.deletingPathExtension().lastPathComponent }
            .filter { $0.wholeMatch(of: /\d{4}-\d{2}/) != nil }.sorted()
    }

    private func file(_ month: String) -> URL { folder.appending(path: "\(month).json") }

    private func name(_ date: Date, _ calendar: Calendar) -> String { String(HealthDays.key(date, calendar).prefix(7)) }

    private func removeMonths(where gone: (String) -> Bool) throws {
        for month in try months() where gone(month) { try FileManager.default.removeItem(at: file(month)) }
    }

    private func remove() throws {
        if FileManager.default.fileExists(atPath: folder.path) { try FileManager.default.removeItem(at: folder) }
    }

    /// Puts these days, all of one month, in place of what was there for them.
    private func put(_ days: [BodyDays.Day], in range: Range<Date>, _ calendar: Calendar) throws {
        let (from, to) = (HealthDays.key(range.lowerBound, calendar), HealthDays.key(range.upperBound, calendar))
        let name = String(from.prefix(7))
        let old = try records(of: name)
        let new = (old.filter { $0.k < from || $0.k >= to } + days).sorted { $0.k < $1.k }
        if new != old { try write(new, to: file(name)) }
    }

    /// What is kept for a month, yyyy-MM, before it is written over. A file that cannot be opened has the next read
    /// go through everything again.
    private func records(of name: String) throws -> [BodyDays.Day] {
        do {
            return try month(file(name))
        } catch let error as DecodingError {
            try FileManager.default.removeItem(at: doneFile)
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
        if done.version == Done.version { return .current(done) }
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
