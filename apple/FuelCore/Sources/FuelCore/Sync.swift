import Foundation

/// The way entries leave the watch. The app's is `transferUserInfo`; a test's stands in for it, to deliver
/// twice, out of order, or not at all.
public protocol EntryTransport: AnyObject {
    /// False until the link to the phone is up. Nothing handed over before that is sent.
    var ready: Bool { get }
    /// The ids the system still holds to deliver. It keeps these across restarts.
    var queued: Set<String> { get }
    func send(_ message: [String: Any], id: String)
}

/// Sends what waits, and sends it again until the phone's pack says it is in.
public final class WatchSender {
    /// An entry the system delivered may still wait in the phone's inbox, so it is not sent again at once.
    static let again: TimeInterval = 3600

    private let store: WatchStore
    private let transport: any EntryTransport
    private var sent: [String: Date] = [:]

    public init(store: WatchStore, transport: any EntryTransport) {
        self.store = store
        self.transport = transport
    }

    /// Call after logging, on each open and after each pack. `check` goes along with what is sent, and never causes a message.
    public func flush(now: Date = .now, check: ReadyCheck? = nil) {
        guard transport.ready else { return }
        let queued = transport.queued
        // Once the phone has one, its hour is over: after a restore it goes again at once.
        let waiting = Set(store.waiting.map(\.id))
        sent = sent.filter { waiting.contains($0.key) }
        for entry in store.waiting where !queued.contains(entry.id) {
            if let last = sent[entry.id], now.timeIntervalSince(last) < Self.again { continue }
            guard let data = try? entry.data() else { continue }
            transport.send(Wire.entry(data, version: entry.version, check: check), id: entry.id)
            sent[entry.id] = now
        }
    }
}
