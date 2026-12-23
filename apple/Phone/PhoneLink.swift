import FuelCore
import Foundation
import OSLog
import WatchConnectivity

/// The iPhone's end of watch sync (`docs/watch-sync.md`): an arriving entry goes into the inbox file, and the
/// newest pack goes to the watch. The system calls this on its own threads.
final class PhoneLink: NSObject, WCSessionDelegate, @unchecked Sendable {
    static let shared = PhoneLink()
    /// Posted on the main thread when an entry has been written to the inbox.
    static let arrived = Notification.Name("fuel.entryArrived")

    let inbox = Inbox(folder: URL.applicationSupportDirectory.appending(path: "Fuel"))
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "watch")
    private let lock = NSLock()
    private var pack: Data?

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Only the newest pack matters. It is held until there is a watch app to take it.
    func send(_ json: Data) {
        lock.lock()
        pack = json
        lock.unlock()
        push()
    }

    private func push() {
        lock.lock()
        defer { lock.unlock() }
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        guard session.activationState == .activated, session.isPaired, session.isWatchAppInstalled, let pack else {
            return
        }
        do {
            try session.updateApplicationContext(Wire.pack(pack))
        } catch {
            // The next save makes a new pack and tries again.
            log.error("the pack was not sent: \(error.localizedDescription, privacy: .public)")
        }
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        guard let data = Wire.entryData(in: userInfo) else { return }
        do {
            try inbox.receive(data)
        } catch {
            // Not confirmed, so the watch sends it again.
            log.error("an entry was not written: \(error.localizedDescription, privacy: .public)")
            return
        }
        DispatchQueue.main.async { NotificationCenter.default.post(name: Self.arrived, object: nil) }
    }

    func session(
        _ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?
    ) {
        push()
    }

    func sessionWatchStateDidChange(_ session: WCSession) { push() }
    func sessionDidBecomeInactive(_ session: WCSession) {}

    // He changed to another watch.
    func sessionDidDeactivate(_ session: WCSession) { session.activate() }
}
