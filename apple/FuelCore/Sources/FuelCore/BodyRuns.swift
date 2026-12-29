import Foundation

/// When Apple Health is read: after the page's own read, by itself for new steps or sleep, and again after a phone that
/// was locked. The rules are in `docs/body.md`, under "When it reads". The phone's side of it is in
/// `Phone/Health/BodyReads.swift`.
@MainActor public final class BodyRuns {
    /// The iPhone app, or a test's stand-in for it.
    @MainActor public protocol Phone: AnyObject, Sendable {
        /// Health and the files are closed while the phone is locked.
        var isUnlocked: Bool { get }
        /// Whether a read of the page has worked before. It can be seen on a locked phone too.
        var isConnected: Bool { get }
        func connect()
        /// Calls `woken` once now and for new steps or sleep. Whoever is called must call back when done, or Health
        /// stops waking the app. `failed` when Health ended this, and then there are no more calls.
        func follow(
            _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
            failed: @escaping @MainActor @Sendable () -> Void)
        func readPage(since: String) async -> HealthDays.Reply
        /// `recent` comes only when older days are still to be read after today's months (`BodyStore.update`).
        func readBody(recent: @escaping @Sendable () async -> Void, found: @escaping @Sendable () async -> Void)
            async throws
        /// Asks iOS for time to finish in the background. Gives back what ends it.
        func takeTime(outOfTime: @escaping @MainActor () -> Void) -> @MainActor () -> Void
        /// There are new records to work the watch's and the widgets' scores out from.
        func refreshScores()
        /// The open screen can ask for its scores again.
        func tellPage()
        /// The body records were read, or were not because of `error`.
        func ended(_ error: (any Error)?)
    }

    private unowned let phone: any Phone
    private let turns = ReadTurns()
    private var following = false
    /// The phone was locked, so the read is owed.
    private var owed = false
    /// Reads of the page under way.
    private var pages = 0
    /// Updates that do not have today's readings yet, by number, and whether Health had said there are new ones. An
    /// update can join the one under way, and then only that one reads (`ReadTurns.body`).
    private var waiting: [Int: Bool] = [:]
    private var updates = 0
    /// The page's read worked, and the body records are to follow it.
    private var due = false
    /// The last read did not get to its end.
    private var failed = false
    /// What Today has to say while it has no ATP: that a read is under way, or that the last one failed.
    public var waits: BodyScreen.Waits? { pages > 0 || !waiting.isEmpty || due ? .reading : failed ? .failed : nil }
    /// A round has saved its records, and the scores and the page have not had them yet.
    private var unshown = false

    public init(phone: any Phone) { self.phone = phone }

    /// At each launch, also one in the background. Does nothing until Health is connected, and never asks for anything.
    public func start() {
        if phone.isConnected { follow() }
    }

    /// What the page asked for. The body records follow it.
    public func page(since: String) async -> HealthDays.Reply {
        let phone = phone
        pages += 1
        let reply = await turns.page { await phone.readPage(since: since) }
        pages -= 1
        (due, failed) = (reply.ok, !reply.ok)
        // It opened a moment before the phone was unlocked.
        if !reply.ok, !phone.isUnlocked { owed = true }
        if reply.ok {
            if !phone.isConnected { phone.connect() }
            follow()
        }
        return reply
    }

    /// Brings the body records up to date. `done` is called once: when that has ended, or when iOS wants its time back.
    /// `newReadings`: Health has just said so, and a read under way may be past them.
    public func update(newReadings: Bool = false, done: @escaping () -> Void = {}) {
        let time = Time(done: done)
        updates += 1
        let id = updates
        waiting[id] = newReadings
        due = false
        time.start(phone) { [self, turns] in
            // While iOS still gives the app time.
            showSaved()
            Task { await turns.stop() }
        }
        Task {
            let phone = phone
            do {
                try await turns.body(newReadings: newReadings) {
                    let before = await self.waiting
                    try await phone.readBody {
                        await self.todayIsIn(for: before)
                        // Older years can take long, or fail. Today's scores do not wait for them.
                        await phone.refreshScores()
                        await phone.tellPage()
                    } found: {
                        // The page's line says nothing was found until it asks for the day again.
                        await phone.tellPage()
                    }
                    // New readings can start another round, and that one can be cut off.
                    await self.roundSaved()
                    await self.todayIsIn(for: before)
                }
                ended(id, failed: false)
                (owed, unshown) = (false, false)
                phone.ended(nil)
                phone.refreshScores()
            } catch is CancellationError {
                // The page's read took its turn, or the time was up. The next one goes on from the last month saved.
                ended(id, failed: true)
                showSaved()
                return time.end()
            } catch {
                // Such as a phone locked in the middle of it. Nothing that was kept is lost.
                owed = true
                ended(id, failed: true)
                phone.ended(error)
                if unshown { phone.refreshScores() }
                unshown = false
            }
            phone.tellPage()
            time.end()
        }
    }

    private func roundSaved() { unshown = true }

    /// A round has today's readings in. The older months after them keep nobody waiting. New readings that came after
    /// the round began are in the next one. `before`: the updates that waited as it began.
    private func todayIsIn(for before: [Int: Bool]) {
        waiting = waiting.filter { id, newReadings in newReadings && before[id] == nil }
        failed = false
    }

    /// An update has ended. One that has had today's readings says nothing more about today.
    private func ended(_ id: Int, failed: Bool) {
        if waiting.removeValue(forKey: id) != nil { self.failed = failed }
    }

    /// For a read that is cut off after a round that worked.
    private func showSaved() {
        guard unshown else { return }
        unshown = false
        phone.refreshScores()
        phone.tellPage()
    }

    /// The phone was unlocked.
    public func unlocked() {
        guard owed, phone.isConnected else { return }
        follow()
        woken {}
    }

    private func follow() {
        guard !following else { return }
        following = true
        phone.follow { [weak self] done in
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
        guard phone.isUnlocked else {
            // Not an error, and Health must hear that the app is done all the same: after three silent wakes it stops.
            owed = true
            return done()
        }
        update(newReadings: true, done: done)
    }

    /// The time iOS gives to finish a read in the background.
    @MainActor private final class Time {
        private var done: (() -> Void)?
        private var giveBack: (@MainActor () -> Void)?

        init(done: @escaping () -> Void) { self.done = done }

        func start(_ phone: any Phone, outOfTime: @escaping @MainActor () -> Void) {
            giveBack = phone.takeTime {
                outOfTime()
                self.end()
            }
        }

        func end() {
            done?()
            done = nil
            giveBack?()
            giveBack = nil
        }
    }
}
