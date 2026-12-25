import Foundation

/// Small JSON files that are written whole or not at all.
enum Files {
    /// Nil when there is no file. Throws when there is one that cannot be read, so it is not written over.
    static func read(_ url: URL) throws -> Data? {
        do {
            return try Data(contentsOf: url)
        } catch CocoaError.fileReadNoSuchFile {
            return nil
        }
    }

    static func write(_ data: Data, to url: URL) throws {
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
    }

    /// The same, left out of the device's backup. The mark goes with a file each time it is written anew.
    static func writeApart(_ data: Data, to url: URL, _ protection: Data.WritingOptions = []) throws {
        try FileManager.default.createDirectory(
            at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: [.atomic, protection])
        var (url, values) = (url, URLResourceValues())
        values.isExcludedFromBackup = true
        try url.setResourceValues(values)
    }

    /// A list kept in one file. A file that is not such a list is moved aside, never written over.
    static func list<T: Decodable>(_ type: T.Type, at url: URL) throws -> [T] {
        guard let data = try read(url) else { return [] }
        if let list = try? JSONDecoder().decode([T].self, from: data) { return list }
        let aside = url.deletingPathExtension().appendingPathExtension("unreadable-\(Entry.newID()).json")
        try FileManager.default.moveItem(at: url, to: aside)
        return []
    }
}
