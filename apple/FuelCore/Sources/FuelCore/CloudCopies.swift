import Foundation

/// The daily copies of the backup file, in the app's folder in iCloud Drive. The page makes the file, as for
/// Back up now. This names it, writes it once a day and removes old ones. It works on any folder.
public struct CloudCopies: Sendable {
    /// The iCloud container. It never changes (`docs/watch-sync.md`).
    public static let containerID = "iCloud.io.github.smrios07mdb.fuel"
    static let daysKept = 14
    static let monthsKept = 6

    private let folder: URL

    public init(folder: URL) {
        self.folder = folder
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

    /// How many days of a backup have food, a weigh-in or a done set. Nil when it is not a backup.
    static func loggedDays(_ data: Data) -> Int? {
        guard let file = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
            let log = file["log"] as? [String: Any]
        else { return nil }
        var days = Set((file["weights"] as? [String: Any] ?? [:]).keys)
        for (day, value) in log where ((value as? [String: Any])?["entries"] as? [Any])?.isEmpty == false {
            days.insert(day)
        }
        let blocks = (file["training"] as? [String: Any])?["blocks"] as? [String: Any] ?? [:]
        for block in blocks.values.compactMap({ $0 as? [String: Any] }) {
            let sets = (block["sets"] as? [Any] ?? []) + (block["unfit"] as? [Any] ?? [])
            for set in sets.compactMap({ $0 as? [String: Any] }) where set["done"] as? Bool == true {
                if let day = set["date"] as? String { days.insert(day) }
            }
        }
        return days.count
    }

    public struct Copy: Equatable, Sendable {
        public let day: String
        /// False while only iCloud has it: iOS took the file off the phone, which it does after an upload.
        public let onPhone: Bool
        public let url: URL
    }

    /// The copies in the folder, newest first.
    public func copies() throws -> [Copy] {
        let names: [String]
        do {
            names = try FileManager.default.contentsOfDirectory(atPath: folder.path(percentEncoded: false))
        } catch CocoaError.fileReadNoSuchFile {
            return []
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
        return found.values.sorted { $0.day > $1.day }
    }

    public enum Added: Equatable, Sendable {
        /// The day has its copy. A copy is never written over.
        case already
        /// The backup has no logged day, so there is nothing to keep.
        case empty
        /// `fewer`: the copy has fewer logged days than the one before, so nothing was removed.
        case written(fewer: Bool)
    }

    public struct NotABackup: Error {}

    /// Writes the day's copy and then removes the old ones. `uploaded` is the day of the newest uploaded copy. It is
    /// kept whatever its date: with iCloud full the newer ones are only on the phone, and go with it.
    public func add(_ text: String, day: String, uploaded: String? = nil) throws -> Added {
        let data = Data(text.utf8)
        guard Self.day(of: Self.name(day: day)) == day, let logged = Self.loggedDays(data) else { throw NotABackup() }
        let before = try copies()
        if before.contains(where: { $0.day == day }) { return .already }
        if logged == 0 { return .empty }

        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let url = folder.appending(path: Self.name(day: day), directoryHint: .notDirectory)
        try Self.coordinate(writing: url, options: .forReplacing) { try data.write(to: $0, options: .atomic) }

        guard let older = before.first(where: { $0.day < day }) else { return .written(fewer: false) }
        // With no count of the copy before, such as when it cannot be downloaded, everything stays.
        guard let last = (try? Self.read(older.url)).flatMap(Self.loggedDays) else { return .written(fewer: false) }
        if logged < last { return .written(fewer: true) }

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
