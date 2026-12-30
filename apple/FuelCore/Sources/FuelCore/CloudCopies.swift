import Foundation

/// The daily copies of the backup file, in the app's folder in iCloud Drive. The page makes the file, as for
/// Back up now. This names it, keeps the day's copy up to date and removes old ones. It works on any folder.
public struct CloudCopies: Sendable {
    /// The iCloud container. It never changes (`docs/watch-sync.md`).
    public static let containerID = "iCloud.io.github.smrios07mdb.fuel"
    static let daysKept = 14
    static let monthsKept = 6
    /// The most this install's own copy of today may lose and still be written over with fewer logged days: such as
    /// a food or weigh-in on a wrong date, deleted since. An erase loses far more, the saved foods among it.
    static let fewDays = 2
    static let fewItems = 10

    private let folder: URL
    private let known: Set<String>

    /// `known`: names of files iCloud says it has, which the folder may not show yet.
    public init(folder: URL, known: Set<String> = []) {
        self.folder = folder
        self.known = known
    }

    public static func name(day: String) -> String { "fuel-backup-\(day).json" }

    /// The day of a copy. Nil for any other file, which is then never touched.
    static func day(of name: String) -> String? {
        name.wholeMatch(of: /fuel-backup-([0-9]{4}-[0-9]{2}-[0-9]{2})\.json/).map { String($0.1) }
    }

    /// The days to keep: the newest 14, and the newest of each of the newest 6 months that have one.
    static func kept(_ days: [String]) -> Set<String> {
        let newest = days.sorted(by: >)
        var kept = Set(newest.prefix(daysKept))
        var months: Set<Substring> = []
        for day in newest where months.count < monthsKept {
            if months.insert(day.prefix(7)).inserted { kept.insert(day) }
        }
        return kept
    }

    /// What a backup has logged and saved. A copy is not written over by a file that would lose some of it.
    struct Holds {
        /// The days with food, a weigh-in, a done set or a morning note. A skipped note counts: it is why the day
        /// is not asked again. Apple Health has no copy of a note, so a copy is its only way back.
        var days: Set<String> = []
        /// Each logged food, weigh-in, morning note and done set, and each saved food, meal, usual day and program.
        var items: Set<String> = []

        /// Nil when it is not a backup.
        init?(_ file: [String: Any]?) {
            guard let file, let log = file["log"] as? [String: Any] else { return nil }
            func objects(_ value: Any?) -> [[String: Any]] {
                (value as? [Any] ?? []).compactMap { $0 as? [String: Any] }
            }
            for day in (file["weights"] as? [String: Any] ?? [:]).keys {
                days.insert(day)
                items.insert("weight \(day)")
            }
            for day in (file["mornings"] as? [String: Any] ?? [:]).keys {
                days.insert(day)
                items.insert("morning \(day)")
            }
            for (day, value) in log {
                let entries = (value as? [String: Any])?["entries"] as? [Any] ?? []
                if !entries.isEmpty { days.insert(day) }
                for entry in objects(entries) {
                    if let id = entry["id"] as? String { items.insert("entry \(id)") }
                }
            }
            for list in ["foods", "meals", "days"] {
                for one in objects(file[list]) {
                    if let id = one["id"] as? String { items.insert("\(list) \(id)") }
                }
            }
            let blocks = (file["training"] as? [String: Any])?["blocks"] as? [String: Any] ?? [:]
            for (id, value) in blocks {
                guard let block = value as? [String: Any] else { continue }
                items.insert("block \(id)")
                for set in objects(block["sets"]) + objects(block["unfit"]) where set["done"] as? Bool == true {
                    if let day = set["date"] as? String { days.insert(day) }
                    let place = ["cycle", "day", "slot", "set", "exercise", "date"]
                        .map { set[$0].map { "\($0)" } ?? "" }.joined(separator: " ")
                    items.insert("set \(id) \(place)")
                }
            }
        }
    }

    private static func parse(_ data: Data) -> [String: Any]? {
        (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
    }

    /// How many days of a backup have food, a weigh-in, a done set or a morning note. Nil when it is not a backup.
    static func loggedDays(_ data: Data) -> Int? {
        Holds(parse(data))?.days.count
    }

    /// Two backups with the same data. The page stamps each file with the time it was made, which does not count.
    private static func same(_ one: [String: Any], _ other: [String: Any]) -> Bool {
        func unstamped(_ file: [String: Any]) -> NSDictionary {
            var file = file
            if var meta = file["meta"] as? [String: Any] {
                meta["lastBackup"] = nil
                file["meta"] = meta
            }
            return file as NSDictionary
        }
        return unstamped(one).isEqual(unstamped(other))
    }

    /// A short mark of a file's bytes (FNV-1a), to know a copy again as one this install wrote.
    static func mark(_ data: Data) -> String {
        var hash: UInt64 = 0xcbf2_9ce4_8422_2325
        for byte in data {
            hash ^= UInt64(byte)
            hash = hash &* 0x100_0000_01b3
        }
        return "\(String(hash, radix: 16))-\(data.count)"
    }

    public struct Copy: Equatable, Sendable {
        public let day: String
        /// False while only iCloud has it: iOS took the file off the phone, which it does after an upload.
        public let onPhone: Bool
        public let url: URL
    }

    /// The copies in the folder, newest first.
    public func copies() throws -> [Copy] {
        var names: [String] = []
        do {
            names = try FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false))
        } catch CocoaError.fileReadNoSuchFile {
            // No folder yet. iCloud may still know of copies.
        }
        var found: [String: Copy] = [:]
        for listed in names {
            // A file that is only in iCloud can be listed as `.<name>.icloud`.
            let away = listed.hasPrefix(".") && listed.hasSuffix(".icloud")
            let name = away ? String(listed.dropFirst().dropLast(".icloud".count)) : listed
            guard let day = Self.day(of: name), found[day]?.onPhone != true else { continue }
            let url = folder.appending(path: name, directoryHint: .notDirectory)
            var isFolder: ObjCBool = false
            if !away, FileManager.default.fileExists(atPath: url.path(percentEncoded: false), isDirectory: &isFolder),
                isFolder.boolValue
            {
                continue
            }
            found[day] = Copy(day: day, onPhone: !away, url: url)
        }
        for name in known {
            guard let day = Self.day(of: name), found[day] == nil else { continue }
            let url = folder.appending(path: name, directoryHint: .notDirectory)
            found[day] = Copy(day: day, onPhone: false, url: url)
        }
        return found.values.sorted { $0.day > $1.day }
    }

    public enum Added: Equatable, Sendable {
        /// The newest copy already holds this data.
        case already
        /// The backup has no logged day, so there is nothing to keep.
        case empty
        /// The day's copy was left as it was: another phone or install made it and it holds things this backup lacks,
        /// or this install made it and much of what it holds is gone.
        case kept
        /// `fewer`: the copy has fewer logged days than the one before, so nothing was removed.
        case written(fewer: Bool)
    }

    public struct NotABackup: Error {}

    /// Writes the day's copy, or brings it up to date, whole or not at all. The first copy of a day then removes the
    /// old ones; later writes leave the other days alone. `uploaded` is the day of the newest uploaded copy. It is
    /// kept whatever its date: with iCloud full the newer ones are only on the phone, and go with it.
    ///
    /// `mine` has the marks of the copies this install wrote or matched. The day's copy with one of them is this
    /// data from earlier, so what was deleted since may go from it, but not much of it at once (`fewDays`,
    /// `fewItems`). Any other copy is written over only by a backup that holds all of it. `remember` is told the
    /// mark before a write.
    public func add(
        _ text: String, day: String, uploaded: String? = nil, mine: Set<String> = [],
        remember: (String) -> Void = { _ in }
    ) throws -> Added {
        let data = Data(text.utf8)
        let file = Self.parse(data)
        guard Self.day(of: Self.name(day: day)) == day, let file, let new = Holds(file) else { throw NotABackup() }
        let before = try copies()
        if new.days.isEmpty { return .empty }

        let todays = before.first { $0.day == day }
        let older = before.first { $0.day < day }
        if let todays {
            // One that cannot be read, such as with no network, may be the fuller one: it stays, and this throws.
            let there = try Self.read(todays.url)
            let old = Self.parse(there)
            if let old, Self.same(old, file) {
                remember(Self.mark(there))
                return .already
            }
            // A damaged one is no copy to keep.
            if let held = Holds(old), !Self.mayWriteOver(held, with: new, own: mine.contains(Self.mark(there))) {
                return .kept
            }
        } else if let older, older.day == before.first?.day, let there = try? Self.read(older.url),
            let old = Self.parse(there), Self.same(old, file)
        {
            return .already // nothing changed since the last copy
        }

        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appending(path: Self.name(day: day), directoryHint: .notDirectory)
        remember(Self.mark(data))
        try Self.coordinate(writing: url, options: .forReplacing) { try data.write(to: $0, options: .atomic) }

        guard let older else { return .written(fewer: false) }
        // With no count of the copy before, such as when it cannot be downloaded, everything stays.
        guard let last = (try? Self.read(older.url)).flatMap(Self.loggedDays) else { return .written(fewer: false) }
        if new.days.count < last { return .written(fewer: true) }
        if todays != nil { return .written(fewer: false) }

        var kept = Self.kept(before.map(\.day) + [day])
        if let uploaded { kept.insert(uploaded) }
        for copy in before where !kept.contains(copy.day) {
            // One that cannot be removed now is tried again after the next copy.
            try? Self.coordinate(writing: copy.url, options: .forDeleting) {
                try FileManager.default.removeItem(at: $0)
            }
        }
        return .written(fewer: false)
    }

    private static func mayWriteOver(_ held: Holds, with new: Holds, own: Bool) -> Bool {
        let fewer = new.days.count < held.days.count
        guard own else { return !fewer && new.items.isSuperset(of: held.items) }
        return !fewer
            || held.days.subtracting(new.days).count <= fewDays && held.items.subtracting(new.items).count <= fewItems
    }

    // iCloud Drive changes files on its own, so they are read and written in turn with it.
    private static func coordinate(
        writing url: URL, options: NSFileCoordinator.WritingOptions, _ work: (URL) throws -> Void
    ) throws {
        var failed: NSError?
        var thrown: Error?
        NSFileCoordinator().coordinate(writingItemAt: url, options: options, error: &failed) {
            do { try work($0) } catch { thrown = error }
        }
        if let error = thrown ?? failed { throw error }
    }

    /// Also downloads a file that is only in iCloud.
    private static func read(_ url: URL) throws -> Data {
        var failed: NSError?
        var result: Result<Data, Error> = .failure(CocoaError(.fileReadUnknown))
        NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &failed) { url in
            result = Result { try Data(contentsOf: url) }
        }
        if let failed { throw failed }
        return try result.get()
    }
}
