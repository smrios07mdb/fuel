import Foundation

/// The entries that reached the phone and are not yet in `fuel.json`, in one file, `inbox.json`.
/// Each is kept as the text it arrived as. The page adds them and then says which to drop.
public final class Inbox: @unchecked Sendable {
    public static let file = "inbox.json"

    private let url: URL
    private let lock = NSLock()

    public init(folder: URL) {
        url = folder.appending(path: Self.file)
    }

    /// Writes the entry to the file, whole or not at all. One that arrives again replaces itself.
    public func receive(_ data: Data) throws {
        lock.lock()
        defer { lock.unlock() }
        let text = String(decoding: data, as: UTF8.self)
        var list = try Files.list(String.self, at: url)
        let id = Self.id(of: text)
        if let index = list.firstIndex(where: { $0 == text || (id != nil && Self.id(of: $0) == id) }) {
            list[index] = text
        } else {
            list.append(text)
        }
        try save(list)
    }

    public func waiting() throws -> [String] {
        lock.lock()
        defer { lock.unlock() }
        return try Files.list(String.self, at: url)
    }

    public func remove(_ ids: Set<String>) throws {
        lock.lock()
        defer { lock.unlock() }
        let list = try Files.list(String.self, at: url)
        let left = list.filter { text in Self.id(of: text).map { !ids.contains($0) } ?? true }
        if left.count != list.count { try save(left) }
    }

    private func save(_ list: [String]) throws {
        try Files.write(try JSONEncoder().encode(list), to: url)
    }

    private struct Identified: Decodable { let id: String }

    private static func id(of text: String) -> String? {
        try? JSONDecoder().decode(Identified.self, from: Data(text.utf8)).id
    }
}
