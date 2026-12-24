import Foundation

/// Keeps the day records of `BodyDays` on the phone, one file a month, in a folder of their own beside `fuel.json`.
/// They are a copy of what Apple Health holds and can be read again at any time. So they stay out of `fuel.json`,
/// its backups and the phone's backup, and a file that cannot be opened is thrown away, not mended.
public struct BodyStore: Sendable {
    /// What is read. Each needs its own yes from Sergio.
    public enum Kind: String, Codable, CaseIterable, Sendable {
        case sleep, hrv, breathing, wrist, resting, heart, steps, vo2max, workouts, effort, estimatedEffort, energy
    }

    /// Apple Health, or a test's stand-in for it.
    public protocol Source: Sendable {
        /// When the oldest sample starts. Nil when there is none, or when reading was refused: Health does not say which.
        func first(_ kind: Kind) async throws -> Date?
        /// Everything for these whole days. `nights` is the longer time to read sleep, and what is measured in it, for.
        func readings(days: Range<Date>, nights: Range<Date>) async throws -> BodyDays.Readings
    }

    /// Older days still to be read, the newest month of them first. `to` moves back until it meets `from`.
    private struct Older: Codable {
        var from, to: Date
    }

    private struct Done: Codable {
        /// Raise it when the records or their rules change: everything is then read again.
        static let version = 3
        var version = Done.version
        /// Up to when everything is read, but for the days in `older`.
        var until: Date
        /// The kinds that have given a reading, in the order of `Kind`, so the same read writes the same file.
        var found: [Kind]
        /// When a read last got to today. Nil until the first one has.
        var last: Date?
        var older: Older?
    }

    /// What Settings says about the reading.
    public struct Progress: Codable, Equatable, Sendable {
        /// When a read last got to today, in milliseconds. Nil until the first one has.
        public var at: Double?
        /// While older days are still being read: the oldest day it has gone back to, yyyy-MM-dd.
        public var reached: String?
    }

    private let folder: URL
    private var doneFile: URL { folder.appending(path: "read.json") }

    /// `folder` is the one `fuel.json` is in.
    public init(folder: URL) {
        self.folder = folder.appending(path: "Body")
    }

    /// Reads as far back as the data goes the first time, later from 7 days before the last read. A kind that gives
    /// its first reading, such as one allowed later, is read from its start. The months today's scores need come first,
    /// and `recent` is called once they are in. Older ones follow, newest first, so a month that cannot be read never
    /// keeps the scores waiting. Each month is saved by itself, so a read that was cut off goes on where it stopped.
    /// One run at a time: `ReadTurns` sees to it.
    public func update(
        from source: some Source, now: Date = .now, calendar: Calendar, recent: @Sendable () async -> Void = {}
    ) async throws {
        var done = try readDone()
        if done == nil, FileManager.default.fileExists(atPath: folder.path) {
            try FileManager.default.removeItem(at: folder)
        }
        var found = Set(done?.found ?? [])
        var starts = done.map { [BodyDays.add(-7, to: min($0.until, now), calendar)] } ?? []
        for kind in Kind.allCases where !found.contains(kind) {
            guard let first = try await source.first(kind) else { continue }
            starts.append(first)
            found.insert(kind)
        }
        guard let earliest = starts.min() else { return }
        let kinds = Kind.allCases.filter(found.contains)
        let today = calendar.startOfDay(for: now)
        let needed = month(of: BodyDays.add(-Self.recentDays, to: today, calendar), calendar)
        var from = calendar.startOfDay(for: min(earliest, now))
        var older = done?.older
        if from < needed {
            older = Older(from: min(from, older?.from ?? from), to: max(needed, older?.to ?? needed))
            from = needed
        }
        if kinds != done?.found || older?.from != done?.older?.from || older?.to != done?.older?.to {
            // Before the read, so one that is cut off starts here again and not at the last read.
            done = Done(until: from, found: kinds, last: done?.last, older: older)
            try write(done, to: doneFile)
        }
        let end = BodyDays.add(1, to: today, calendar)
        while from < end {
            let days = from..<min(calendar.dateInterval(of: .month, for: from)?.end ?? end, end)
            try await read(days, from: source, calendar)
            let last = days.upperBound < end ? done?.last : now
            try write(Done(until: min(days.upperBound, now), found: kinds, last: last, older: older), to: doneFile)
            from = days.upperBound
        }
        await recent()
        while let left = older {
            let start = max(left.from, month(of: left.to.addingTimeInterval(-1), calendar))
            try await read(start..<left.to, from: source, calendar)
            older = start > left.from ? Older(from: left.from, to: start) : nil
            try write(Done(until: now, found: kinds, last: now, older: older), to: doneFile)
        }
    }

    /// `BodyScores.first(for:)` goes back 91 days for today's scores.
    private static let recentDays = 91

    private func month(of date: Date, _ calendar: Calendar) -> Date {
        calendar.dateInterval(of: .month, for: date)?.start ?? calendar.startOfDay(for: date)
    }

    /// Reads and saves days of one month.
    private func read(_ days: Range<Date>, from source: some Source, _ calendar: Calendar) async throws {
        let read = try await source.readings(days: days, nights: BodyDays.nights(for: days, calendar: calendar))
        // A read that was stopped may have given back only a part.
        try Task.checkCancellation()
        try put(BodyDays.days(read, in: days, calendar: calendar), in: days, calendar)
    }

    /// Up to when the records are read. Nil before the first read.
    public func readUntil() throws -> Date? { try readDone()?.until }

    /// Nil before the first read has saved anything. Throws while the phone is locked.
    public func progress(calendar: Calendar) throws -> Progress? {
        guard let done = try readDone() else { return nil }
        return Progress(
            at: done.last.map { ($0.timeIntervalSince1970 * 1000).rounded() },
            reached: done.older.map { HealthDays.key($0.to, calendar) })
    }

    /// The records from one day to another, both included, yyyy-MM-dd. A day with no readings has none.
    public func days(from: String, through: String) throws -> [BodyDays.Day] {
        guard FileManager.default.fileExists(atPath: folder.path) else { return [] }
        return try FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            .filter {
                let name = $0.deletingPathExtension().lastPathComponent
                return $0.pathExtension == "json" && name.wholeMatch(of: /\d{4}-\d{2}/) != nil
                    && name >= from.prefix(7) && name <= through.prefix(7)
            }
            .flatMap(month).filter { $0.k >= from && $0.k <= through }.sorted { $0.k < $1.k }
    }

    /// Puts these days, all of one month, in place of what was there for them.
    private func put(_ days: [BodyDays.Day], in range: Range<Date>, _ calendar: Calendar) throws {
        let (from, to) = (HealthDays.key(range.lowerBound, calendar), HealthDays.key(range.upperBound, calendar))
        let url = folder.appending(path: "\(from.prefix(7)).json")
        let old: [BodyDays.Day]
        do {
            old = try month(url)
        } catch let error as DecodingError {
            // The next read then starts from nothing.
            try FileManager.default.removeItem(at: doneFile)
            throw error
        }
        let new = (old.filter { $0.k < from || $0.k >= to } + days).sorted { $0.k < $1.k }
        if new != old { try write(new, to: url) }
    }

    private func month(_ url: URL) throws -> [BodyDays.Day] {
        try Files.read(url).map { try JSONDecoder().decode([BodyDays.Day].self, from: $0) } ?? []
    }

    private func readDone() throws -> Done? {
        guard let data = try Files.read(doneFile), let done = try? JSONDecoder().decode(Done.self, from: data),
            done.version == Done.version
        else { return nil }
        return done
    }

    private func write(_ value: some Encodable, to url: URL) throws {
        if !FileManager.default.fileExists(atPath: folder.path) {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            var (url, values) = (folder, URLResourceValues())
            values.isExcludedFromBackup = true
            try url.setResourceValues(values)
        }
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        // Closed while the phone is locked, as Health itself is.
        try encoder.encode(value).write(to: url, options: [.atomic, .completeFileProtection])
    }
}
