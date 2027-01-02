import FuelCore
import Foundation
import OSLog
import UIKit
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
    /// The live ATP: the watch's records, for the Mac and for ATP opened, and the number this iPhone worked out.
    private let why = ReadyLog(folder: PhoneLink.folder)
    private static let folder = URL.applicationSupportDirectory.appending(path: "Fuel")
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "watch")
    private let lock = NSLock()
    /// The newest pack and the scores that go in it. It decides when and how much is sent.
    private lazy var outbox = PackOutbox(
        folder: Self.folder, transport: PackLink(),
        // Without their ids the watch only sends them again.
        added: { [apple] in (try? apple.added()) ?? [] },
        say: { [log] in log.error("\($0, privacy: .public)") })
    /// The scores are worked out here, one at a time.
    private let scoring = DispatchQueue(label: "io.github.smrios07mdb.fuel.scores", qos: .utility)
    private var scoringWaits = false
    private var widgetsWait = false
    private var liveWaits = false
    /// Used on `scoring` only.
    private let widgets = WidgetCopy()
    /// What the last scores were worked out from, so that a save of food alone works out none. Used on `scoring` only.
    private var gate = ScoreGate()

    func start() {
        // Made here, before anything can call from another thread.
        _ = outbox
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
        NotificationCenter.default.addObserver(
            self, selector: #selector(shown), name: UIApplication.willEnterForegroundNotification, object: nil)
    }

    /// The watch says "Open mTOR on your iPhone", so that sends the pack, also with nothing new to save.
    @objc private func shown() {
        if WCSession.default.activationState == .notActivated { WCSession.default.activate() }
        outbox.again()
    }

    /// Only the newest pack matters. It is held until there is a watch app to take it. It goes at once with the last
    /// known scores, and again if what was just saved changed them.
    func send(_ json: Data, scores: Bool) {
        outbox.take(json, scores: scores)
        do {
            try why.connected(scores)
        } catch {
            // The next pack says it again.
            log.error("the ATP records were not updated: \(error.localizedDescription, privacy: .public)")
        }
        scoring.async {
            do {
                try self.outbox.keep()
            } catch {
                // The next save writes it.
                self.log.error("the pack was not kept: \(error.localizedDescription, privacy: .public)")
            }
            // Widgets whose scores were just turned on and not worked out get them at the next turn.
            if !self.widgets.take(pack: json, scores: scores, inbox: self.inbox, from: Self.folder) { self.gate.forget() }
        }
        refreshScores()
    }

    /// He erased all data on the page.
    func erased() {
        defer { showLive() }
        do {
            try why.erase()
        } catch {
            // It is done before the next change to that file.
            log.error("the ATP records were not erased: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Works out the scores from the files on the phone, and sends the pack again when they are new. Call after each
    /// change to those files. Calls that come while one waits are that one. With nothing changed that the scores
    /// come from, the last ones stand (`ScoreInputs`). `done` is called after it, on a queue of its own.
    func refreshScores(done: (@Sendable () -> Void)? = nil) {
        lock.lock()
        defer { lock.unlock() }
        if !scoringWaits {
            scoringWaits = true
            scoring.async { self.score() }
        }
        if let done { scoring.async(execute: done) }
    }

    /// The scores the live ATP goes by, which are those the watch is sent. Nil on a phone that was locked all along.
    var body: PackBody? { outbox.body ?? PackBody.kept(in: Self.folder) }

    /// When the mTOR workout under way on the watch began, as the watch last said. The system keeps it.
    var underWay: Int64? {
        WCSession.isSupported() ? Wire.began(in: WCSession.default.receivedApplicationContext) : nil
    }

    /// Works the live ATP out again: something it goes by has changed here.
    private func liveAgain(_ why: LiveRuns.Why) {
        DispatchQueue.main.async { MainActor.assumeIsolated { BodyReads.shared.live.run(why) } }
    }

    private func score() {
        lock.lock()
        scoringWaits = false
        lock.unlock()
        let (last, connected) = (outbox.body, outbox.scores)
        // Before the work, so that a change that comes during it counts at the next turn.
        let inputs = try? ScoreInputs(folder: Self.folder, connected: connected, calendar: HealthDays.calendar())
        gate.run(inputs) {
            let widgetsDone = widgets.takeScores(from: Self.folder)
            do {
                let new = try PackBody.next(after: last, folder: Self.folder, calendar: HealthDays.calendar())
                guard new != last else { return widgetsDone }
                outbox.take(new)
                liveAgain(.scores)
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

    /// Has the widgets show the live ATP that counts now. Changes that come while one turn waits are in that one.
    private func showLive() {
        lock.lock()
        defer { lock.unlock() }
        guard !liveWaits else { return }
        liveWaits = true
        scoring.async {
            self.lock.lock()
            self.liveWaits = false
            self.lock.unlock()
            self.widgets.takeLive(from: Self.folder)
        }
        // The system may have woken the app for the watch's record only, and may stop it again before that turn is done.
        ProcessInfo.processInfo.performExpiringActivity(withReason: "Live ATP in the widgets") { expired in
            if !expired { self.scoring.sync {} }
        }
    }

    /// Takes Apple's scores out of the inbox, and tells the watch. At each arrival, and before the page is told what
    /// waits: an older app may have left some there.
    func takeApple() {
        do {
            if try apple.take(from: inbox) { outbox.again() }
        } catch {
            // They stay in the inbox for the next time.
            log.error("Apple's scores were not kept: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Keeps what was read from a picture of Apple's page: a new score with the live ATP of now, or what a log of a few
    /// minutes ago lacks. `shown` is that number as the screens show it, for the notice.
    func save(_ read: AppleReading, at time: Date) throws -> (added: AppleScores.Added, shown: Double?) {
        takeApple()
        let now = AppleOurs.now(in: Self.folder, body)
        let added = try apple.add(
            .apple(
                read.score, marks: read.answers.marks, words: read.answers.words, sleepScore: read.sleepScore,
                ours: now?.ours, at: time))
        return (added, now?.shown)
    }

    /// Keeps why the live ATP is what it is, and when the watch last checked it.
    private func note(_ records: [ReadyRecord], _ check: ReadyCheck?) {
        change { try $0.take(records, check: check, connected: $1) }
    }

    /// Keeps the live ATP this iPhone worked out. It is back once the widgets have it: the app may be stopped after.
    func keep(_ live: LiveReady?) async {
        change { try $0.keep(live, connected: $1) }
        await withCheckedContinuation { done in scoring.async { done.resume() } }
    }

    private func change(_ work: (_ log: ReadyLog, _ connected: Bool) throws -> Bool) {
        do {
            // Until the page has said whether Apple Health is connected, its last word to the widgets counts.
            let connected = WidgetCopy.folder.flatMap(WidgetRecord.kept(in:))?.scores == true
            guard try work(why, connected) else { return }
            showLive()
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
        // A workout saved on the watch may not be in this iPhone's Apple Health yet.
        if (try? JSONDecoder().decode(Entry.self, from: data))?.kind == .workout { liveAgain(.now) }
        DispatchQueue.main.async { NotificationCenter.default.post(name: Self.arrived, object: nil) }
    }

    func session(
        _ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?
    ) {
        if let error { log.error("the link to the watch is not up: \(error.localizedDescription, privacy: .public)") }
        outbox.again()
        // Not known before the link is up.
        if underWay != nil { liveAgain(.now) }
    }

    /// A workout began or ended on the watch.
    func session(_ session: WCSession, didReceiveApplicationContext applicationContext: [String: Any]) {
        liveAgain(.now)
    }

    /// A watch with no pack asks for it. The system starts this app for that, also with the page closed.
    func session(
        _ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void
    ) {
        replyHandler(outbox.answer(message) ?? [:])
    }

    /// Paired, or the watch app installed or gone.
    func sessionWatchStateDidChange(_ session: WCSession) { outbox.watchChanged() }
    func sessionDidBecomeInactive(_ session: WCSession) {}

    // He changed to another watch.
    func sessionDidDeactivate(_ session: WCSession) { session.activate() }
}

/// `updateApplicationContext`: the system keeps the newest pack and delivers it when it can.
private final class PackLink: PackTransport {
    var shut: String? {
        guard WCSession.isSupported() else { return "no watch can be paired with this device" }
        let session = WCSession.default
        if session.activationState != .activated { return "the link is not up" }
        if !session.isPaired { return "no watch is paired" }
        return session.isWatchAppInstalled ? nil : "the watch app is not installed"
    }

    func update(_ context: [String: Any]) throws { try WCSession.default.updateApplicationContext(context) }
}
