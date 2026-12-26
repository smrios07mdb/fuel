import FuelCore
import HealthKit
import OSLog
import UIKit

/// Every read of Apple Health on the phone goes through here, one at a time: the page's own, and that of the body
/// records, after the page's and by itself for new steps or sleep: with mTOR open as they come, and in the background
/// once an hour at most and when iOS sees fit. The rules are in `docs/body.md`, under "When it reads".
@MainActor final class BodyReads {
    static let shared = BodyReads()
    /// Posted when the body records have been read, and as a read after an update begins to find them.
    static let read = Notification.Name("fuel.bodyRead")

    private let folder = URL.applicationSupportDirectory.appending(path: "Fuel")
    private let health = HealthReader()
    private let turns = ReadTurns()
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "health")
    private var following = false
    /// The phone was locked, so the read is owed.
    private var owed = false

    /// Says that Health is connected. Its being there is all that counts, which can be seen on a locked phone too.
    private var connected: URL { folder.appending(path: "health-connected") }

    /// At each launch, also one in the background. Does nothing until Health is connected, and never asks for anything.
    func start() {
        NotificationCenter.default.addObserver(
            self, selector: #selector(unlocked), name: UIApplication.protectedDataDidBecomeAvailableNotification,
            object: nil)
        if FileManager.default.fileExists(atPath: connected.path) { follow() }
    }

    /// What the page asked for. The body records follow it.
    func page(since: String) async -> HealthDays.Reply {
        let health = health
        let reply = await turns.page { await health.read(since: since) }
        if reply.ok {
            if !FileManager.default.fileExists(atPath: connected.path) {
                try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try? Data().write(to: connected)
            }
            follow()
        }
        return reply
    }

    /// Nil when nothing is read yet, or the phone is locked.
    func progress() -> BodyStore.Progress? {
        try? BodyStore(folder: folder).progress(calendar: HealthDays.calendar())
    }

    /// Brings the body records up to date. `done` is called once: when that has ended, or when iOS wants its time back.
    /// `newReadings`: Health has just said so, and a read under way may be past them.
    func update(newReadings: Bool = false, done: @escaping () -> Void = {}) {
        let time = Time(done: done)
        time.start { [turns] in Task { await turns.stop() } }
        Task {
            let (health, folder) = (health, folder)
            do {
                try await turns.body(newReadings: newReadings) {
                    try await health.updateBody(in: folder) {
                        // Older years can take long, or fail. Today's scores do not wait for them.
                        PhoneLink.shared.refreshScores()
                        await MainActor.run { NotificationCenter.default.post(name: Self.read, object: nil) }
                    } found: {
                        // The page's line says nothing was found until it asks for the day again.
                        await MainActor.run { NotificationCenter.default.post(name: Self.read, object: nil) }
                    }
                }
                owed = false
                // Opening mTOR reads again, so this line is what shows that one ran while it was closed.
                let place = UIApplication.shared.applicationState == .background ? "in the background" : "with mTOR open"
                log.notice("Body readings were read \(place, privacy: .public)")
                PhoneLink.shared.refreshScores()
            } catch is CancellationError {
                // The page's read took its turn, or the time was up. The next one goes on from the last month saved.
                return time.end()
            } catch {
                // Such as a phone locked in the middle of it. Nothing that was kept is lost.
                owed = true
                log.error("Body readings were not read: \(error.localizedDescription, privacy: .public)")
            }
            NotificationCenter.default.post(name: Self.read, object: nil)
            time.end()
        }
    }

    private func follow() {
        guard !following else { return }
        following = true
        health.follow { [weak self] done in
            guard let self else { return done() }
            woken(done)
        } failed: { [weak self] in
            // Health has ended the query. The next unlock, page read or launch starts it again.
            self?.following = false
            self?.owed = true
        }
    }

    /// New steps or sleep. Also at the front: the page reads only at open and on return, and these can come between.
    private func woken(_ done: @escaping () -> Void) {
        guard UIApplication.shared.isProtectedDataAvailable else {
            // Not an error, and Health must hear that the app is done all the same: after three silent wakes it stops.
            owed = true
            return done()
        }
        update(newReadings: true, done: done)
    }

    @objc private func unlocked() {
        guard owed, FileManager.default.fileExists(atPath: connected.path) else { return }
        follow()
        woken {}
    }

    /// The time iOS gives to finish a read in the background.
    @MainActor private final class Time {
        private var done: (() -> Void)?
        private var id = UIBackgroundTaskIdentifier.invalid

        init(done: @escaping () -> Void) { self.done = done }

        func start(outOfTime: @escaping () -> Void) {
            id = UIApplication.shared.beginBackgroundTask(withName: "Apple Health") {
                outOfTime()
                self.end()
            }
        }

        func end() {
            done?()
            done = nil
            guard id != .invalid else { return }
            UIApplication.shared.endBackgroundTask(id)
            id = .invalid
        }
    }
}
