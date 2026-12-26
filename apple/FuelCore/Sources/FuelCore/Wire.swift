import Foundation

/// How the two kinds of message travel. `format` and `version` are on the outside too, so a side can tell
/// a newer message without being able to open it.
public enum Wire {
    public static let packFormat = "fuel-pack"
    public static let packVersion = 1

    /// The message for `transferUserInfo`.
    public static func entry(_ data: Data, version: Int = Entry.version, check: ReadyCheck? = nil) -> [String: Any] {
        adding(check, to: ["format": Entry.format, "version": version, "entry": data])
    }

    /// The entry's own JSON. The phone keeps it as it is, also one from a newer watch.
    public static func entryData(in message: [String: Any]) -> Data? {
        guard message["format"] as? String == Entry.format else { return nil }
        return message["entry"] as? Data
    }

    public static let recordsFormat = "fuel-atp"
    public static let recordsVersion = 1

    /// The live ATP and what it is made of, for `transferUserInfo`. A phone app that does not know the format passes over it.
    static func records(_ records: [ReadyRecord], check: ReadyCheck? = nil) throws -> [String: Any] {
        adding(
            check, to: ["format": recordsFormat, "version": recordsVersion, "records": try JSONEncoder().encode(records)])
    }

    /// Either kind of message may carry when the watch last checked its live ATP. A phone app that does not know the field
    /// passes over it.
    private static func adding(_ check: ReadyCheck?, to message: [String: Any]) -> [String: Any] {
        guard let check, let data = try? JSONEncoder().encode(check) else { return message }
        return message.merging(["check": data]) { $1 }
    }

    /// Nil from an older watch app, and when it had not checked yet.
    public static func check(in message: [String: Any]) -> ReadyCheck? {
        (message["check"] as? Data).flatMap { try? JSONDecoder().decode(ReadyCheck.self, from: $0) }
    }

    /// Nil for another kind of message, and for one from a newer watch app: the next one after an update is read again.
    public static func records(in message: [String: Any]) -> [ReadyRecord]? {
        guard message["format"] as? String == recordsFormat, message["version"] as? Int == recordsVersion,
            let data = message["records"] as? Data
        else { return nil }
        return try? JSONDecoder().decode([ReadyRecord].self, from: data)
    }

    /// The message for `updateApplicationContext`. Two cycles of workouts are a lot of repeated text,
    /// and the system limits the size, so the pack travels compressed.
    public static func pack(_ json: Data) throws -> [String: Any] {
        ["format": packFormat, "version": packVersion, "pack": try (json as NSData).compressed(using: .zlib) as Data]
    }

    /// The page's pack with the scores in it, and the ids of the entries that the app added itself. Everything the page
    /// wrote stays, also a field this version does not know.
    public static func adding(_ body: PackBody?, added: [String] = [], to json: Data) throws -> Data {
        guard body != nil || !added.isEmpty,
            var pack = try JSONSerialization.jsonObject(with: json) as? [String: Any]
        else { return json }
        if let body { pack["body"] = try JSONSerialization.jsonObject(with: JSONEncoder().encode(body)) }
        if !added.isEmpty { pack["added"] = (pack["added"] as? [String] ?? []) + added }
        return try JSONSerialization.data(withJSONObject: pack)
    }

    /// The same pack without the swap choices, which are most of its size. For a pack the system refuses: the watch
    /// then has no Swap, and everything else.
    public static func withoutSwaps(_ json: Data) throws -> Data {
        guard var pack = try JSONSerialization.jsonObject(with: json) as? [String: Any],
            var program = pack["program"] as? [String: Any], let days = program["days"] as? [[String: Any]]
        else { return json }
        program["days"] = days.map { day in
            var day = day
            day["exercises"] = (day["exercises"] as? [[String: Any]])?.map { $0.filter { $0.key != "swaps" } }
            return day
        }
        pack["program"] = program
        return try JSONSerialization.data(withJSONObject: pack)
    }

    public enum Received: Equatable, Sendable {
        case pack(Data)
        /// From a newer phone app, which may compress or lay it out another way. Kept as it came.
        case newer(Data)
    }

    public static func received(_ message: [String: Any]) -> Received? {
        guard message["format"] as? String == packFormat, let version = message["version"] as? Int,
            let data = message["pack"] as? Data
        else { return nil }
        if version > packVersion { return .newer(data) }
        guard let json = try? (data as NSData).decompressed(using: .zlib) else { return nil }
        return .pack(json as Data)
    }
}

/// The two fields every message has.
struct Envelope: Decodable {
    let format: String
    let version: Int
}
