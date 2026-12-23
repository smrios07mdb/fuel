import FuelCore
import Foundation
import Observation
import WatchConnectivity

/// The watch app's data and its end of sync (`docs/watch-sync.md`). Everything shown comes from what is
/// stored on the watch, so it opens the same with the phone off.
@MainActor @Observable
final class WatchModel: NSObject {
    /// Nil when the stored data could not be read. It is left as it is.
    @ObservationIgnored private let store: WatchStore?
    @ObservationIgnored private var sender: WatchSender?
    @ObservationIgnored private let workouts: WorkoutStore?
    private var changes = 0

    /// Reading this redraws the view after each change.
    var watch: WatchStore? {
        _ = changes
        return store
    }

    var training: WorkoutStore? {
        _ = changes
        return workouts
    }

    override init() {
        // The watch face reads the app's data through the app group.
        let shared = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)
        let folder = (shared ?? URL.applicationSupportDirectory).appending(path: "Fuel")
        store = try? WatchStore(folder: folder)
        workouts = store.map { WorkoutStore(watch: $0, folder: folder) }
        super.init()
        if let store { sender = WatchSender(store: store, transport: SystemQueue()) }
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Saved on the watch before this returns true, which is when a screen may say "logged".
    func log(_ entry: Entry) -> Bool {
        guard let store, (try? store.log(entry)) != nil else { return false }
        refresh()
        return true
    }

    /// A change to the workout. False when it could not be saved: then nothing changed.
    func train(_ change: (WorkoutStore) throws -> Void) -> Bool {
        guard let workouts, (try? change(workouts)) != nil else { return false }
        refresh()
        return true
    }

    /// On each open: the day may have changed, and something may still wait to be sent.
    func refresh() {
        sender?.flush()
        changes += 1
    }

    /// "Try again" on a watch with no pack: the system keeps the newest one the phone sent.
    func retry() {
        if WCSession.isSupported() { take(Wire.received(WCSession.default.receivedApplicationContext)) }
    }

    private func take(_ message: Wire.Received?) {
        if let message {
            try? store?.receive(message)
            workouts?.packChanged()
        }
        refresh()
    }
}

extension WatchModel: WCSessionDelegate {
    nonisolated func session(
        _ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?
    ) {
        // The newest pack is kept by the system, also one that came while the app was closed.
        deliver(Wire.received(session.receivedApplicationContext))
    }

    nonisolated func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        deliver(Wire.received(applicationContext))
    }

    private nonisolated func deliver(_ message: Wire.Received?) {
        // The main queue keeps them in the order they came.
        DispatchQueue.main.async { MainActor.assumeIsolated { self.take(message) } }
    }
}

/// `transferUserInfo`: the system queues each entry and keeps it across restarts.
private final class SystemQueue: EntryTransport {
    var ready: Bool { WCSession.default.activationState == .activated }

    var queued: Set<String> {
        Set(WCSession.default.outstandingUserInfoTransfers.compactMap { $0.userInfo["id"] as? String })
    }

    func send(_ message: [String: Any], id: String) {
        var message = message
        message["id"] = id
        WCSession.default.transferUserInfo(message)
    }
}
