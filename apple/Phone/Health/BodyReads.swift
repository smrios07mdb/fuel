import FuelCore
import HealthKit
import OSLog
import UIKit

/// Every read of Apple Health on the phone goes through here. What is asked of iOS is here; when a read runs, waits,
/// stops or is owed is in `FuelCore/BodyRuns.swift`, where it is tested. The rules are in `docs/body.md`, under "When
/// it reads".
@MainActor final class BodyReads: BodyRuns.Phone, LiveRuns.Phone {
    static let shared = BodyReads()
    /// Posted when the body records have been read, and as a read after an update begins to find them.
    static let read = Notification.Name("fuel.bodyRead")

    private let folder = URL.applicationSupportDirectory.appending(path: "Fuel")
    private let health = HealthReader()
    private lazy var runs = BodyRuns(phone: self)
    /// When the live ATP is worked out.
    private(set) lazy var live = LiveRuns(phone: self)
    /// What the last live ATP was worked out from, in memory only.
    private var liveDay: LiveDay?
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "health")

    /// Says that Health is connected. Its being there is all that counts, which can be seen on a locked phone too.
    private var connected: URL { folder.appending(path: "health-connected") }

    /// At each launch, also one in the background. Does nothing until Health is connected, and never asks for anything.
    func start() {
        NotificationCenter.default.addObserver(
            self, selector: #selector(unlocked), name: UIApplication.protectedDataDidBecomeAvailableNotification,
            object: nil)
        NotificationCenter.default.addObserver(
            self, selector: #selector(shown), name: UIApplication.willEnterForegroundNotification, object: nil)
        // Health then calls once for each kind it follows, which also works the live ATP out at each launch.
        runs.start()
    }

    /// mTOR comes back to the front.
    @objc private func shown() { live.shown() }

    /// Works the live ATP out now, and waits for it no longer than this: a log of Apple's score goes on without it.
    func freshLive(within time: Duration) async {
        await withCheckedContinuation { waiting in
            var waiting: CheckedContinuation<Void, Never>? = waiting
            let end = {
                waiting?.resume()
                waiting = nil
            }
            live.run(.now, done: end)
            Task {
                try? await Task.sleep(for: time)
                end()
            }
        }
    }

    func page(since: String) async -> HealthDays.Reply { await runs.page(since: since) }

    /// The workouts alone, to name the ones the page saved before a workout had its kind.
    func kinds(since: String) async -> HealthDays.Reply {
        await HealthReads(health, calendar: HealthDays.calendar()).kinds(since: since, in: folder)
    }

    /// The limits of his heart rate zones for one workout, as Apple Health has them.
    func zones(start: Double, name: String) async -> [Double]? {
        await HealthReads(health, calendar: HealthDays.calendar()).zones(start: start, name: name)
    }

    func update() { runs.update() }

    /// Asks Apple Health for the birth date and reads it again. Its sheet comes only for what it has not asked yet.
    func askBirthDate() async {
        try? await health.ask()
        await HealthReads(health, calendar: HealthDays.calendar()).updateBirthDate(in: BodyStore(folder: folder))
    }

    /// Whether Today waits for a read, or for one that failed.
    var waits: BodyScreen.Waits? { runs.waits }

    /// Nil when nothing is read yet, or the phone is locked.
    func progress() -> BodyStore.Progress? {
        try? BodyStore(folder: folder).progress(calendar: HealthDays.calendar())
    }

    @objc private func unlocked() {
        runs.unlocked()
        live.unlocked()
    }

    // MARK: What `BodyRuns` asks for

    var isUnlocked: Bool { UIApplication.shared.isProtectedDataAvailable }

    var isConnected: Bool { FileManager.default.fileExists(atPath: connected.path) }

    func connect() {
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? Data().write(to: connected)
    }

    func follow(
        _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        health.follow(woken, failed: failed)
        live.follow()
    }

    // MARK: What `LiveRuns` asks for

    func follow(
        _ kind: LiveRuns.Kind, _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        health.follow(heart: kind == .heart, woken, failed: failed)
    }

    /// The live ATP from Apple Health on this iPhone, by the watch's rule.
    func workOut(atOnce: Bool) async throws {
        let link = PhoneLink.shared
        // With none there is nothing to go by, and what is kept stays.
        guard let body = link.body else { return }
        let found = try await HealthReads(health, calendar: HealthDays.calendar()).live(
            body, after: liveDay, in: folder, waiting: (try? link.inbox.waiting()) ?? [], underWay: link.underWay,
            atOnce: atOnce)
        liveDay = found.day
        await link.keep(found.live)
    }

    func readPage(since: String) async -> HealthDays.Reply {
        await HealthReads(health, calendar: HealthDays.calendar()).page(since: since, in: folder)
    }

    func readBody(
        recent: @escaping @Sendable () async -> Void, found: @escaping @Sendable () async -> Void
    ) async throws {
        try await HealthReads(health, calendar: HealthDays.calendar())
            .updateBody(in: folder, recent: recent, found: found)
    }

    func takeTime(outOfTime: @escaping @MainActor () -> Void) -> @MainActor () -> Void {
        let id = UIApplication.shared.beginBackgroundTask(withName: "Apple Health", expirationHandler: outOfTime)
        return {
            guard id != .invalid else { return }
            UIApplication.shared.endBackgroundTask(id)
        }
    }

    /// New scores have the live ATP worked out again (`PhoneLink`), so the app is held until they are there.
    func refreshScores() {
        // iOS stops an app that does not give the time back when asked.
        var giveBack: (@MainActor () -> Void)?
        let end: @MainActor @Sendable () -> Void = {
            giveBack?()
            giveBack = nil
        }
        giveBack = takeTime(outOfTime: end)
        PhoneLink.shared.refreshScores { DispatchQueue.main.async { MainActor.assumeIsolated { end() } } }
    }

    func tellPage() { NotificationCenter.default.post(name: Self.read, object: nil) }

    func ended(_ error: (any Error)?) {
        if let error {
            log.error("Body readings were not read: \(error.localizedDescription, privacy: .public)")
            return
        }
        // Opening mTOR reads again, so this line is what shows that one ran while it was closed.
        let place = UIApplication.shared.applicationState == .background ? "in the background" : "with mTOR open"
        log.notice("Body readings were read \(place, privacy: .public)")
    }
}
