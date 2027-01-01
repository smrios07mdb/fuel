import FuelCore
import Foundation
import Observation
import OSLog
import WatchConnectivity
import WidgetKit

/// The watch app's data and its end of sync (`docs/watch-sync.md`). Everything shown comes from what is
/// stored on the watch, so it opens the same with the phone off.
@MainActor @Observable
final class WatchModel: NSObject {
    /// Nil when the stored data could not be read. It is left as it is.
    @ObservationIgnored private let store: WatchStore?
    @ObservationIgnored private var sender: WatchSender?
    /// Tells the phone why ATP is what it is, each time it changes.
    @ObservationIgnored private let outbox = ReadyOutbox(folder: HRVReader.folder, transport: RecordQueue())
    @ObservationIgnored private let workouts: WorkoutStore?
    let live = LiveWorkout()
    @ObservationIgnored private let alarm = RestAlarm()
    /// How the end of a rest feels during a workout session.
    private(set) var vibration = Vibration.kept()
    private var changes = 0
    /// What the face parts of Today's readings were last drawn from. Nil as the app starts.
    @ObservationIgnored private var readings: ReadingFace.Source?
    /// Goes up each time a pack ends the workout, so that its screen can leave.
    private(set) var endedByPack = 0
    /// Today's heart rate variability and the newest reading, from the watch's own Health.
    private(set) var hrv = HRVLog.kept(in: HRVReader.folder)
    @ObservationIgnored private let reader = HRVReader()
    @ObservationIgnored private var following = false
    /// ATP as it stands now, from the watch's own Health. Nil with no morning ATP.
    private(set) var ready: LiveReady?
    /// The watch has read the night after the day of the pack's scores, so that day is over.
    private(set) var slept = false
    /// The day the scores are of: past midnight still the one he woke up on.
    var day: String { watch?.pack?.body?.day(at: .now, slept: slept) ?? Day.name(.now) }
    /// Why `ready` last changed, for the line on the Body screen. Nil with no live number, and before the day's first look.
    private(set) var why: LiveWhy.Line?
    @ObservationIgnored private let liveReader = LiveReader()
    @ObservationIgnored private var followingLive = false
    /// When a new heart rate or new calories last had it worked out again.
    @ObservationIgnored private var lastOften = Date.distantPast
    /// The same for the other kinds.
    @ObservationIgnored private var lastOther = Date.distantPast
    /// Whether a workout was under way when last looked at.
    @ObservationIgnored private var wasTraining = false

    /// How asking the iPhone for the pack goes, on a watch that has none.
    enum Ask { case quiet, asking, noAnswer, nothingThere }
    private(set) var ask = Ask.quiet
    /// Counts the taps, so that the wait of an earlier one does not end this one.
    @ObservationIgnored private var asks = 0
    @ObservationIgnored private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "watch")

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
        let folder = HRVReader.folder
        store = try? WatchStore(folder: folder)
        workouts = store.map { WorkoutStore(watch: $0, folder: folder) }
        super.init()
        if let fault = store?.unread { log.error("the kept pack was not read: \(fault, privacy: .public)") }
        ready = LiveReader.kept(store?.pack?.body)
        slept = LiveReader.slept(store?.pack?.body)
        why = LiveReader.why(ready)
        live.stateChanged = { [weak self] in self?.followWorkout() }
        if let store { sender = WatchSender(store: store, transport: SystemQueue()) }
        // Also when the system starts the app again in the middle of a workout.
        if workouts?.session?.start == nil { live.endLeftover() }
        followWorkout()
        // At each start: Health may have started the app for a new reading.
        Task {
            await readHRV()
            await readReady()
        }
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

    /// Save on the question after a workout: `mine` is what he changed there. Gives the answers as they stand then,
    /// or nil when it could not be saved.
    func answer(_ workout: Entry.Key, _ mine: Pack.Felt) -> Pack.Felt? {
        guard let store, (try? store.answer(workout, effort: mine.effort, caffeine: mine.caffeine)) != nil
        else { return nil }
        refresh()
        return store.felt(workout)
    }

    /// Apple's Readiness as he read it, with what mTOR's own number is at this moment. Nil when it could not be saved.
    /// `shown` is the live number as the watch shows it now, for the line after Save. The entry keeps the whole score.
    func saveApple(_ score: Int, answers: AppleAnswers, sleepScore: Int?) -> (entry: Entry, shown: Double?)? {
        let (now, body) = (Date.now, store?.pack?.body)
        let live = LiveReader.kept(body, now: now)
        // Past midnight the number is still of the day before, as the screens show it.
        let day = body?.day(at: now, slept: LiveReader.slept(body, now: now)) ?? Day.name(now)
        let ours = AppleOurs(live, body, day: day)
        let entry = Entry.apple(
            score, marks: answers.marks, words: answers.words, sleepScore: sleepScore, ours: ours, at: now)
        return log(entry) ? (entry, AppleOurs.shown(live, day: day)) : nil
    }

    /// A change to the workout. False when it could not be saved: then nothing changed.
    func train(_ change: (WorkoutStore) throws -> Void) -> Bool {
        guard let workouts, (try? change(workouts)) != nil else { return false }
        refresh()
        followWorkout()
        return true
    }

    /// Keeps the Health session and the tap at the end of the rest in step with the workout.
    func followWorkout() {
        let session = workouts?.session
        // The workout just ended: the watch face shows at once what it cost.
        if wasTraining && session?.start == nil { Task { await readReady(atOnce: true, redraw: true) } }
        wasTraining = session?.start != nil
        if let session, let start = session.start {
            live.begin(WorkoutStore.healthID(session), start: Date(timeIntervalSince1970: Double(start) / 1000))
        }
        let next = workouts?.nextWords.map { "Next: " + [$0.name, $0.amount].filter { !$0.isEmpty }.joined(separator: ", ") }
        alarm.set(session?.saving == nil ? session?.rest?.end : nil, next: next ?? "", session: live.state == .running)
        tellWorkout()
    }

    /// The iPhone works the live ATP out too, and leaves a workout under way out as the watch does. Only a change goes.
    private func tellWorkout() {
        guard WCSession.isSupported(), WCSession.default.activationState == .activated else { return }
        let began = workouts?.session.flatMap { $0.saving == nil ? $0.start : nil }
        guard began != Wire.began(in: WCSession.default.applicationContext) else { return }
        do {
            try WCSession.default.updateApplicationContext(Wire.workout(began: began))
        } catch {
            log.error("the iPhone was not told of the workout: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// Kept on the watch, and played at once: he can only judge it on the wrist.
    func choose(_ vibration: Vibration) {
        vibration.keep()
        self.vibration = vibration
        alarm.play(vibration)
    }

    /// Saves the finished workout. Says whether Health has it. Nil when it could not be saved: it is kept, and can
    /// be saved again.
    func saveWorkout(skipHealth: Bool) async -> Bool? {
        guard let workouts else { return nil }
        let inHealth = try? await workouts.save(to: live, skipHealth: skipHealth)
        if let inHealth { live.finished(inHealth: inHealth) }
        refresh()
        followWorkout()
        return inHealth
    }

    /// On each open and after each change: the day may have changed, something may still wait to be sent, and the
    /// watch face may show an older number.
    func refresh() {
        sender?.flush(check: outbox.check)
        changes += 1
        WidgetCenter.shared.reloadTimelines(ofKind: FaceNumbers.kind)
        let now = ReadingFace.Source(store?.pack, weight: store?.lastWeight)
        if now != readings {
            readings = now
            drawReadings()
        }
    }

    /// The face parts of Today's readings read the pack and the weight logged here from the app group.
    private func drawReadings() {
        for kind in [ReadingFace.wideKind, ReadingFace.roundKind] {
            WidgetCenter.shared.reloadTimelines(ofKind: kind)
        }
    }

    /// The Body screen is open. The face parts cannot ask, so this is also what lets them read.
    func askForHealth() async {
        await reader.ask()
        await readHRV()
        await readReady()
    }

    /// Reads what the live ATP is worked out from, and has the watch face drawn again when the number it shows changed,
    /// which can be inside one whole score. `atOnce` reads also when the last read was a moment ago, and `redraw` draws
    /// the face also with the same number.
    func readReady(atOnce: Bool = false, redraw: Bool = false) async {
        await followReady()
        let latest = await liveReader.latest(store?.pack?.body, atOnce: atOnce)
        let changed = BodyFace.redraws(from: ready, to: latest)
        if latest != ready { ready = latest }
        let over = LiveReader.slept(store?.pack?.body)
        if over != slept {
            slept = over
            WidgetCenter.shared.reloadTimelines(ofKind: BodyFace.loadKind)
            // The day of the readings is over too.
            drawReadings()
        }
        let line = LiveReader.why(latest)
        if line != why { why = line }
        outbox.note(latest)
        outbox.flush()
        if changed || redraw { WidgetCenter.shared.reloadTimelines(ofKind: BodyFace.readyKind) }
    }

    /// Has Health say when there is something new for the live ATP, once he has been asked.
    private func followReady() async {
        guard !followingLive, await liveReader.asked(), !followingLive else { return }
        followingLive = true
        liveReader.follow { [weak self] often in await self?.newReading(often: often) }
    }

    /// Heart rate and calories come every few seconds in a workout, so they count only every few minutes. Health also
    /// calls once for every kind when the app starts: those are one read.
    private func newReading(often: Bool) async {
        let last = often ? lastOften : lastOther
        guard abs(last.timeIntervalSinceNow) >= (often ? LiveDay.fresh : 10) else { return }
        if often { lastOften = .now } else { lastOther = .now }
        await readReady(atOnce: !often)
    }

    /// Reads the newest heart rate variability, and follows new readings once he has been asked.
    func readHRV() async {
        guard await reader.asked() else { return }
        if !following {
            following = true
            reader.follow { [weak self] in
                await self?.readHRV()
                await self?.newReading(often: false)
            }
        }
        let latest = await reader.latest()
        guard latest != hrv else { return }
        hrv = latest
        WidgetCenter.shared.reloadTimelines(ofKind: HRVFace.kind)
    }

    /// The system woke the app because the phone sent something. It stays awake until that is here.
    func receiveFromPhone() async {
        guard WCSession.isSupported() else { return }
        for _ in 0..<20 {
            try? await Task.sleep(for: .milliseconds(500))
            if WCSession.default.activationState == .activated && !WCSession.default.hasContentPending { return }
        }
    }

    /// "Try again" on a watch with no pack: reads what already came, and asks the iPhone when that is nothing.
    func retry() {
        guard WCSession.isSupported() else { return }
        take(Wire.received(WCSession.default.receivedApplicationContext))
        askForPack(tapped: true)
    }

    /// Only a watch with no pack asks: with one, the next comes by itself. `tapped` is false when nobody waits for an
    /// answer, and then a failure is not shown.
    func askForPack(tapped: Bool = false) {
        guard let store, store.pack == nil, !store.needsUpdate, WCSession.isSupported() else { return }
        // Its delegate asks once it is up.
        if WCSession.default.activationState != .activated { WCSession.default.activate() }
        if tapped { (ask, asks) = (.asking, asks + 1) }
        let mine = asks
        sendAsk { [weak self] reply in self?.answered(reply, tapped: tapped) }
        guard tapped else { return }
        Task {
            // The system can take minutes to give up. A pack that comes later is still taken.
            try? await Task.sleep(for: .seconds(15))
            if ask == .asking && asks == mine { ask = .noAnswer }
        }
    }

    /// The system calls back on its own threads.
    private nonisolated func sendAsk(_ done: @escaping @MainActor @Sendable (Reply) -> Void) {
        func tell(_ reply: Reply) { DispatchQueue.main.async { MainActor.assumeIsolated { done(reply) } } }
        WCSession.default.sendMessage(
            Wire.ask, replyHandler: { tell(Reply(pack: Wire.received($0))) },
            errorHandler: { tell(Reply(error: $0.localizedDescription)) })
    }

    private struct Reply: Sendable {
        var pack: Wire.Received?
        var error: String?
    }

    private func answered(_ reply: Reply, tapped: Bool) {
        if let error = reply.error { log.error("the iPhone did not answer: \(error, privacy: .public)") }
        if let pack = reply.pack { take(pack, asked: true) }
        guard tapped else { return }
        ask = reply.error != nil ? .noAnswer : reply.pack == nil ? .nothingThere : .quiet
    }

    private func take(_ message: Wire.Received?, asked: Bool = false) {
        if let message {
            let (before, colour) = (store?.pack?.body, store?.pack?.loadColour)
            do {
                if asked { try store?.receive(reply: message) } else { try store?.receive(message) }
            } catch {
                log.error("the pack was not kept: \(error.localizedDescription, privacy: .public)")
            }
            if let fault = store?.unread { log.error("the pack was not read: \(fault, privacy: .public)") }
            if store?.pack != nil { ask = .quiet }
            // Also with the wrist down: the Health session keeps the app running.
            if workouts?.packChanged() == true {
                live.discard()
                // After a restart, its session may still be on the way back.
                live.endLeftover()
                followWorkout()
                endedByPack += 1
            }
            if store?.pack?.body?.off == true { outbox.clear() }
            // Today's readings change at every read of Apple Health, and the ATP, Load and heart rate variability
            // parts do not show them. The parts of Today's readings are redrawn from `refresh`.
            if store?.pack?.body?.withoutReadings != before?.withoutReadings {
                ready = LiveReader.kept(store?.pack?.body)
                slept = LiveReader.slept(store?.pack?.body)
                why = LiveReader.why(ready)
                Task { await readReady() }
                for kind in [BodyFace.readyKind, BodyFace.loadKind, HRVFace.kind] {
                    WidgetCenter.shared.reloadTimelines(ofKind: kind)
                }
            } else if store?.pack?.loadColour != colour {
                // Another colour for Load was chosen on the iPhone: only its round face part shows it. The Body
                // screen draws from the pack each time.
                WidgetCenter.shared.reloadTimelines(ofKind: BodyFace.loadKind)
            }
        }
        // Also as the link comes up, which may be after the number was worked out.
        outbox.flush()
        tellWorkout()
        refresh()
    }
}

extension WatchModel: WCSessionDelegate {
    nonisolated func session(
        _ session: WCSession, activationDidCompleteWith activationState: WCSessionActivationState, error: (any Error)?
    ) {
        // The newest pack is kept by the system, also one that came while the app was closed.
        deliver(Wire.received(session.receivedApplicationContext))
        askQuietly()
    }

    nonisolated func sessionReachabilityDidChange(_ session: WCSession) {
        if session.isReachable { askQuietly() }
    }

    private nonisolated func askQuietly() {
        DispatchQueue.main.async { MainActor.assumeIsolated { self.askForPack() } }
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

/// The same queue for the records of the live ATP. One message is in it at a time.
private final class RecordQueue: RecordTransport {
    var ready: Bool { WCSession.isSupported() && WCSession.default.activationState == .activated }

    var busy: Bool {
        WCSession.default.outstandingUserInfoTransfers.contains { $0.userInfo["format"] as? String == Wire.recordsFormat }
    }

    func send(_ message: [String: Any]) { WCSession.default.transferUserInfo(message) }
}
