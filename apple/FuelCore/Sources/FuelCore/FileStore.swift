import Foundation

/// The phone's copy of the data: what the page saves, one file a key, in one folder.
/// The data itself, the page's key `fuel.v1`, is `fuel.json`. The other keys are the
/// copies of saved data the page could not read, and its notes about them.
public final class FileStore {
    public static let dataKey = "fuel.v1"
    public static let dataFile = "fuel.json"
    public static let previousFile = "fuel.previous.json"

    public enum Failure: Error {
        case unknownKey(String)
        /// The data file is there but could not be read, so nothing may be written over it.
        case dataNotRead
    }

    private let folder: URL
    private var dataNotRead = false

    public init(folder: URL) {
        self.folder = folder
    }

    /// Nil when nothing is saved under the key. Throws when something is there but cannot be read.
    /// The data file is replaced and never removed, so a phone that holds only the previous one is not an empty phone:
    /// that one is given, and no fresh start is saved over it.
    public func value(for key: String) throws -> String? {
        let url = try file(for: key)
        guard key == Self.dataKey else { return try bytes(at: url).map(Self.text) }
        do {
            let value = try (bytes(at: url) ?? bytes(at: folder.appending(path: Self.previousFile))).map(Self.text)
            dataNotRead = false
            return value
        } catch {
            dataNotRead = true
            throw error
        }
    }

    /// Writes the whole value or nothing. `keepingPrevious` says the data file now there is
    /// readable, so it is kept as `fuel.previous.json`. The page decides that, by the same
    /// rule it opens the file with.
    public func set(_ value: String, for key: String, keepingPrevious: Bool = false) throws {
        let url = try file(for: key)
        var new = Data(value.utf8)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)

        if key == Self.dataKey {
            if dataNotRead { throw Failure.dataNotRead }
            if let current = try bytes(at: url) {
                if current == new { return }
                if keepingPrevious {
                    try current.write(to: folder.appending(path: Self.previousFile), options: .atomic)
                }
            }
        } else if let current = try bytes(at: folder.appending(path: Self.dataFile)), Self.text(current) == value {
            // A copy of unreadable data keeps its own bytes, also those that are not text.
            new = current
        }
        try new.write(to: url, options: .atomic)
    }

    public func remove(_ key: String) throws {
        // The data itself is replaced, never removed.
        guard key != Self.dataKey else { throw Failure.unknownKey(key) }
        let url = try file(for: key)
        if try bytes(at: url) != nil { try FileManager.default.removeItem(at: url) }
    }

    private struct Request: Decodable {
        let fuel: String
        let key: String
        let value: String?
        let keepPrevious: Bool?
    }

    private struct Reply: Encodable {
        let ok: Bool
        var value: String?
    }

    /// Answers one call from the page (`Phone/bridge.js`), both sides in JSON.
    /// A call that cannot be done says so, and the page shows that nothing was saved.
    public func answer(_ message: String) -> String {
        var reply = Reply(ok: false)
        do {
            let request = try JSONDecoder().decode(Request.self, from: Data(message.utf8))
            switch request.fuel {
            case "get":
                reply = Reply(ok: true, value: try value(for: request.key))
            case "set":
                if let value = request.value {
                    try set(value, for: request.key, keepingPrevious: request.keepPrevious ?? false)
                    reply = Reply(ok: true)
                }
            case "remove":
                try remove(request.key)
                reply = Reply(ok: true)
            default:
                break
            }
        } catch {
            reply = Reply(ok: false)
        }
        guard let data = try? JSONEncoder().encode(reply) else { return #"{"ok":false}"# }
        return String(decoding: data, as: UTF8.self)
    }

    /// Only the page's own data keys, so a key can never name a file outside the folder.
    private func file(for key: String) throws -> URL {
        if key == Self.dataKey { return folder.appending(path: Self.dataFile) }
        guard key.wholeMatch(of: /fuel\.v1\.unreadable(\.([0-9]+|open|day|since|offer))?/) != nil else {
            throw Failure.unknownKey(key)
        }
        return folder.appending(path: key)
    }

    private func bytes(at url: URL) throws -> Data? {
        do {
            return try Data(contentsOf: url)
        } catch CocoaError.fileReadNoSuchFile {
            return nil
        }
    }

    /// Bytes that are not UTF-8 text start with a mark no JSON can start with, so the page
    /// takes them as unreadable and keeps them, rather than losing the bytes it could not show.
    private static func text(_ data: Data) -> String {
        String(data: data, encoding: .utf8) ?? "\u{FFFD}" + String(decoding: data, as: UTF8.self)
    }
}
