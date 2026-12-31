import Foundation

/// The page's newest pack as the iPhone holds it: the page's own JSON, and whether Apple Health is connected. It is kept in
/// a file, because the system can start the app with the page closed, and then nothing makes a pack.
struct HeldPack: Codable, Equatable {
    static let file = "watch-pack.json"

    var json: Data
    var scores: Bool

    static func kept(in folder: URL) -> HeldPack? {
        (try? Files.read(folder.appending(path: file))).flatMap { $0 }.flatMap {
            try? JSONDecoder().decode(HeldPack.self, from: $0)
        }
    }

    /// Out of the iPhone's backup: after a restore the page makes a new one.
    func keep(in folder: URL) throws {
        try Files.writeApart(JSONEncoder().encode(self), to: folder.appending(path: Self.file))
    }
}

/// The way a pack leaves the iPhone. The app's is `updateApplicationContext`; a test's stands in for it, to refuse one,
/// or to be shut until the watch app is installed.
public protocol PackTransport: AnyObject {
    /// Why nothing can be handed over now, in words for the log. Nil when it can.
    var shut: String? { get }
    func update(_ context: [String: Any]) throws
}

/// Gets the newest pack to the watch (`docs/watch-sync.md`, "Getting the pack out"), and answers a watch that asks for it.
public final class PackOutbox: @unchecked Sendable {
    /// The most bytes of pack in a reply. The system takes 65,536 for the whole message.
    static let replyRoom = 60_000

    private let folder: URL
    private let transport: any PackTransport
    /// The ids of the entries that the app added itself.
    private let added: () -> [String]
    /// Each thing that kept a pack from going as it was, for the log. Never a value from the pack.
    private let say: (String) -> Void
    private let lock = NSLock()
    private var held: HeldPack?
    private var scoresNow: PackBody?
    private var lastSaid: String?

    public init(
        folder: URL, transport: any PackTransport, added: @escaping () -> [String] = { [] },
        say: @escaping (String) -> Void = { _ in }
    ) {
        (self.folder, self.transport, self.added, self.say) = (folder, transport, added, say)
        scoresNow = PackBody.kept(in: folder)
    }

    private func locked<T>(_ work: () throws -> T) rethrows -> T {
        lock.lock()
        defer { lock.unlock() }
        return try work()
    }

    /// Sleep, Ready and Load as last worked out.
    public var body: PackBody? { locked { scoresNow } }

    /// Whether Apple Health is connected, as the page last said while the app ran.
    public var scores: Bool { locked { held?.scores ?? false } }

    /// The page made a pack. It goes at once with the last known scores.
    public func take(_ json: Data, scores: Bool) {
        locked {
            held = HeldPack(json: json, scores: scores)
            push()
        }
    }

    /// Writes the newest pack to its file, and says in the log when a watch could not read it.
    public func keep() throws {
        guard let held = locked({ held }) else { return }
        if let fault = Pack.fault(in: held.json) { say("the page made a pack that a watch cannot read: \(fault)") }
        try held.keep(in: folder)
    }

    /// New scores were worked out, so the pack goes again.
    public func take(_ body: PackBody) {
        locked {
            scoresNow = body
            push()
        }
    }

    /// Sends the newest pack again: mTOR came to the front, the link came up, or the ids the app adds have changed.
    public func again() { locked { push() } }

    /// The system said that something about the watch changed, such as the watch app installed again. That one has lost
    /// all it had, so with the page closed the kept pack goes. Not without its scores, which are shut while the phone is
    /// locked: a watch that has them would lose them.
    public func watchChanged() {
        locked {
            if held == nil, let kept = HeldPack.kept(in: folder) {
                readScores()
                guard !kept.scores || scoresNow != nil else { return }
                held = kept
            }
            push()
        }
    }

    /// The reply to a watch that has no pack. Nil for a message that does not ask. The pack also goes the usual way, for
    /// a watch app that is closed before the reply is there.
    public func answer(_ message: [String: Any]) -> [String: Any]? {
        guard Wire.isAsk(message) else { return nil }
        return locked {
            held = held ?? HeldPack.kept(in: folder)
            readScores()
            guard let held else {
                note("the watch asked for a pack, and there is none yet")
                return Wire.ask
            }
            push()
            for size in Wire.PackSize.allCases {
                do {
                    let reply = try packed(held, size)
                    if let pack = reply["pack"] as? Data, pack.count <= Self.replyRoom { return reply }
                } catch {
                    note("no reply with the pack \(size.rawValue): \(Pack.words(error))")
                }
            }
            return Wire.ask
        }
    }

    /// Closed to an app that Health started while the phone was locked. It may be open by now.
    private func readScores() { scoresNow = scoresNow ?? PackBody.kept(in: folder) }

    private func note(_ words: String) {
        // One reason is said once, not at every save.
        if words != lastSaid { say(words) }
        lastSaid = words
    }

    private func push() {
        guard let held else { return }
        readScores()
        if let shut = transport.shut { return note("the pack waits: \(shut)") }
        for size in Wire.PackSize.allCases {
            do {
                var context = try packed(held, size)
                // The system passes over a context that is the same as the last one, which a watch app installed again
                // does not have any more.
                context["sent"] = UUID().uuidString
                try transport.update(context)
                if size == .whole { lastSaid = nil }
                return
            } catch {
                // Such as over the system's size limit. The next save makes a new pack and tries again.
                note("the pack \(size.rawValue) was not sent: \(Pack.words(error))")
            }
        }
    }

    private func packed(_ held: HeldPack, _ size: Wire.PackSize) throws -> [String: Any] {
        let ids = added()
        var json: Data
        do {
            json = try Wire.adding(PackBody.sent(scoresNow, scores: held.scores), added: ids, to: held.json)
        } catch let error as EncodingError {
            // A score that is not a number must not keep the program from the watch.
            note("the pack goes without scores: \(Pack.words(error))")
            json = try Wire.adding(nil, added: ids, to: held.json)
        }
        return try Wire.pack(Wire.cut(json, to: size))
    }
}
