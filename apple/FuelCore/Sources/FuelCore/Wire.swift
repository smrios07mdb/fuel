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

    public static let workoutFormat = "fuel-workout"

    /// When the mTOR workout under way on the watch began, milliseconds since 1970, or nil for none. It goes from the watch
    /// with `updateApplicationContext`, which keeps the newest only. A phone app that does not know it passes over it.
    public static func workout(began: Int64?) -> [String: Any] {
        ["format": workoutFormat, "version": 1].merging(began.map { ["began": $0] } ?? [:]) { $1 }
    }

    public static func began(in context: [String: Any]) -> Int64? {
        context["format"] as? String == workoutFormat ? context["began"] as? Int64 : nil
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
        return try JSONSerialization.data(withJSONObject: pack, options: .sortedKeys)
    }

    /// How much of a pack goes, the fullest first. A smaller one is for when the system refuses the one before it.
    enum PackSize: String, CaseIterable {
        case whole
        case withoutSwaps = "without swaps"
        case nextOnly = "with the next workout only"
    }

    static func cut(_ json: Data, to size: PackSize) throws -> Data {
        switch size {
        case .whole: json
        case .withoutSwaps: try withoutSwaps(json)
        case .nextOnly: try withNextOnly(withoutSwaps(json))
        }
    }

    /// The same pack with only the next workout and those with a set done, which the watch may be in the middle of.
    private static func withNextOnly(_ json: Data) throws -> Data {
        guard var pack = try JSONSerialization.jsonObject(with: json) as? [String: Any],
            var program = pack["program"] as? [String: Any], let days = program["days"] as? [[String: Any]],
            let next = program["next"] as? [String: Any]
        else { return json }
        program["days"] = days.filter { day in
            let begun = (day["exercises"] as? [[String: Any]] ?? []).contains { exercise in
                (exercise["rows"] as? [[String: Any]] ?? []).contains { $0["done"] as? Bool == true }
            }
            return begun || day["cycle"] as? Int == next["cycle"] as? Int && day["day"] as? Int == next["day"] as? Int
        }
        pack["program"] = program
        return try JSONSerialization.data(withJSONObject: pack, options: .sortedKeys)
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
        return try JSONSerialization.data(withJSONObject: pack, options: .sortedKeys)
    }

    public enum Received: Equatable, Sendable {
        case pack(Data)
        /// From a newer phone app, which may compress or lay it out another way. Kept as it came.
        case newer(Data)
        /// A pack of this version that does not open. Its bytes, empty when it had none.
        case damaged(Data)
    }

    public static let askFormat = "fuel-ask"
    public static let askVersion = 1

    /// "Send me the pack", from a watch that has none, for `sendMessage`. It is also the reply of a phone that has none.
    public static var ask: [String: Any] { ["format": askFormat, "version": askVersion] }

    static func isAsk(_ message: [String: Any]) -> Bool { message["format"] as? String == askFormat }

    public static func received(_ message: [String: Any]) -> Received? {
        guard message["format"] as? String == packFormat else { return nil }
        guard let version = message["version"] as? Int, let data = message["pack"] as? Data else { return .damaged(Data()) }
        if version > packVersion { return .newer(data) }
        guard let json = try? (data as NSData).decompressed(using: .zlib) else { return .damaged(data) }
        return .pack(json as Data)
    }
}

/// The two fields every message has.
struct Envelope: Decodable {
    let format: String
    let version: Int
    /// When the phone made the pack.
    let at: Int64?
}
