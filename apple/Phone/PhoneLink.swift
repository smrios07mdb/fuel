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
    /// Posted on the main thread when records of the live ATP have been kept, so that an open ATP page shows the newest.
    static let noted = Notification.Name("fuel.atpRecords")

    let inbox = Inbox(folder: PhoneLink.folder)
    /// Apple's scores from the watch. The page never sees them.
    let apple = AppleScores(folder: PhoneLink.folder)
    /// Why the live ATP was what it was, for the Mac and for ATP opened, which shows the newest record.
    private let why = ReadyLog(folder: PhoneLink.folder)
    private static let folder = URL.applicationSupportDirectory.appending(path: "Fuel")
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "watch")
    private let lock = NSLock()
    private var pack: Data?
    /// Sleep, Ready and Load, which go out in every pack, and whether Apple Health is connected.
    private var body = PackBody.kept(in: PhoneLink.folder)
    private var scores = false
    /// They are worked out here, one at a time.
    private let scoring = DispatchQueue(label: "io.github.smrios07mdb.fuel.scores", qos: .utility)
    private var scoringWaits = false
    private var widgetsWait = false
    /// Used on `scoring` only.
    private let widgets = WidgetCopy()
    /// What the last scores were worked out from, so that a save of food alone works out none. Used on `scoring` only.
    private var gate = ScoreGate()

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    /// Only the newest pack matters. It is held until there is a watch app to take it. It goes at once with the last
    /// known scores, and again if what was just saved changed them.
    func send(_ json: Data, scores: Bool) {
        lock.lock()
        (pack, self.scores) = (json, scores)
        // Closed to an app that Health started while the phone was locked. The page is open now, so the phone is too.
        body = body ?? PackBody.kept(in: Self.folder)
        lock.unlock()
        push()
        do {
            try why.connected(scores)
        } catch {
            // The next pack says it again.
            log.error("the ATP records were not updated: \(error.localizedDescription, privacy: .public)")
        }
        scoring.async {
            // Widgets whose scores were just turned on and not worked out get them at the next turn.
            if !self.widgets.take(pack: json, scores: scores, inbox: self.inbox, from: Self.folder) { self.gate.forget() }
        }
        refreshScores()
    }

    /// He erased all data on the page.
    func erased() {
        do {
            try why.erase()
        } catch {
            // It is done before the next change to that file.
            log.error("the ATP records were not erased: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Works out the scores from the files on the phone, and sends the pack again when they are new. Call after each
    /// change to those files. Calls that come while one waits are that one. With nothing changed that the scores
    /// come from, the last ones stand (`ScoreInputs`).
    func refreshScores() {
        lock.lock()
        defer { lock.unlock() }
        guard !scoringWaits else { return }
        scoringWaits = true
        scoring.async { self.score() }
    }

    private func score() {
        lock.lock()
        scoringWaits = false
        let (last, connected) = (body, scores)
        lock.unlock()
        // Before the work, so that a change that comes during it counts at the next turn.
        let inputs = try? ScoreInputs(folder: Self.folder, connected: connected, calendar: HealthDays.calendar())
        gate.run(inputs) {
            let widgetsDone = widgets.takeScores(from: Self.folder)
            do {
                let new = try PackBody.next(after: last, folder: Self.folder, calendar: HealthDays.calendar())
                guard new != last else { return widgetsDone }
                lock.lock()
                body = new
                lock.unlock()
                push()
                try new.keep(in: Self.folder)
                return widgetsDone
            } catch {
                // Such as a phone that was locked meanwhile. The last ones stay, each with its day.
                log.error("the scores were not worked out: \(error.localizedDescription, privacy: .public)")
                return false
            }
        }
    }

    /// Has the widgets count what waits in the inbox. Entries that come while one turn waits are in that one.
    private func countWaiting() {
        lock.lock()
        defer { lock.unlock() }
        guard !widgetsWait else { return }
        widgetsWait = true
        scoring.async {
            self.lock.lock()
            self.widgetsWait = false
            self.lock.unlock()
            self.widgets.takeWaiting(self.inbox, from: Self.folder)
        }
        // The system woke the app for the entry only, and may stop it again before that turn is done.
        ProcessInfo.processInfo.performExpiringActivity(withReason: "Watch entries in the widgets") { expired in
            if !expired { self.scoring.sync {} }
        }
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
            // Without their ids the watch only sends them again.
            let added = (try? apple.added()) ?? []
            let sent = try Wire.adding(PackBody.sent(body, scores: scores), added: added, to: pack)
            do {
                try session.updateApplicationContext(Wire.pack(sent))
            } catch {
                // Such as over the system's size limit: without the swap choices it is far smaller.
                log.error("the pack goes without swaps: \(error.localizedDescription, privacy: .public)")
                try session.updateApplicationContext(Wire.pack(Wire.withoutSwaps(sent)))
            }
        } catch {
            // The next save makes a new pack and tries again.
            log.error("the pack was not sent: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Takes Apple's scores out of the inbox, and tells the watch. At each arrival, and before the page is told what
    /// waits: an older app may have left some there.
    func takeApple() {
        do {
            if try apple.take(from: inbox) { push() }
        } catch {
            // They stay in the inbox for the next time.
            log.error("Apple's scores were not kept: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Keeps why the live ATP is what it is, and when the watch last checked it.
    private func note(_ records: [ReadyRecord], _ check: ReadyCheck?) {
        do {
            // Until the page has said whether Apple Health is connected, its last word to the widgets counts.
            let connected = WidgetCopy.folder.flatMap(WidgetRecord.kept(in:))?.scores == true
            guard try why.take(records, check: check, connected: connected) else { return }
            DispatchQueue.main.async { NotificationCenter.default.post(name: Self.noted, object: nil) }
        } catch {
            // Such as a phone not unlocked since it was started. The next change of ATP comes by itself.
            log.error("the ATP records were not kept: \(error.localizedDescription, privacy: .public)")
        }
    }

    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any] = [:]) {
        if let records = Wire.records(in: userInfo) {
            note(records, Wire.check(in: userInfo))
            return
        }
        // Rides on an entry, and has nothing to do with it.
        if let check = Wire.check(in: userInfo) { note([], check) }
        guard let data = Wire.entryData(in: userInfo) else { return }
        do {
            try inbox.receive(data)
        } catch {
            // Not confirmed, so the watch sends it again.
            log.error("an entry was not written: \(error.localizedDescription, privacy: .public)")
            return
        }
        takeApple()
        countWaiting()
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
