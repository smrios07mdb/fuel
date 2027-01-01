import Foundation

/// When the iPhone works the live ATP out (`docs/watch-sync.md`, "Live ATP on the iPhone"). Nothing here runs on a clock. The
/// phone's side of it is in `Phone/Health/BodyReads.swift`.
@MainActor public final class LiveRuns {
    /// The iPhone app, or a test's stand-in for it.
    @MainActor public protocol Phone: AnyObject, Sendable {
        var isUnlocked: Bool { get }
        var isConnected: Bool { get }
        /// Asks iOS for time to finish in the background. Gives back what ends it.
        func takeTime(outOfTime: @escaping @MainActor () -> Void) -> @MainActor () -> Void
        /// Works it out and keeps it. `atOnce` reads Health also when the last read was under 5 minutes ago.
        func workOut(atOnce: Bool) async throws
        /// Calls `woken` once now and for each new one of this kind. Whoever is called must call back when done, or
        /// Health stops waking the app. `failed` when Health ended this, and then there are no more calls.
        func follow(
            _ kind: Kind, _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
            failed: @escaping @MainActor @Sendable () -> Void)
    }

    /// What Health is asked to tell of, each on its own.
    public enum Kind: Sendable, CaseIterable { case heart, workouts }

    public enum Why: Int, Sendable {
        /// A new heart rate. They come all the time, so it counts only when the last run is 5 minutes old.
        case ifOld
        /// The scores it goes by have changed. Health is asked only when the last read is 5 minutes old.
        case scores
        /// mTOR was opened, or a workout is over.
        case now
    }

    private unowned let phone: any Phone
    private let clock: () -> Date
    private var last: Date?
    private var running = false
    /// What was asked for during a run. One more run does them all.
    private var next: Why?
    private var waiting: [() -> Void] = []
    private var giveBack: (@MainActor () -> Void)?
    /// The phone was locked.
    private var owed = false
    /// The kinds Health tells of now.
    private var followed: Set<Kind> = []

    public init(phone: any Phone, clock: @escaping () -> Date = { .now }) { (self.phone, self.clock) = (phone, clock) }

    /// `done` is called once, when it has been worked out or cannot be, or when iOS wants its time back.
    public func run(_ why: Why, done: @escaping () -> Void = {}) {
        guard phone.isConnected else { return done() }
        guard phone.isUnlocked else {
            // Health and the scores are closed. Health must hear that the app is done all the same.
            owed = true
            return done()
        }
        if why == .ifOld, let last, abs(clock().timeIntervalSince(last)) < LiveDay.fresh { return done() }
        waiting.append(done)
        next = [next, why].compactMap(\.self).max { $0.rawValue < $1.rawValue }
        guard !running else { return }
        running = true
        // iOS stops an app that does not give the time back when asked.
        giveBack = phone.takeTime { [weak self] in self?.end() }
        Task {
            while let why = next {
                next = nil
                do {
                    try await phone.workOut(atOnce: why == .now)
                    (last, owed) = (clock(), false)
                } catch {
                    // Such as a phone locked in the middle of it. The last number stays, with its time.
                    owed = true
                }
            }
            running = false
            end()
        }
    }

    private func end() {
        let all = waiting
        waiting = []
        for done in all { done() }
        giveBack?()
        giveBack = nil
    }

    /// Has Health tell of each kind it does not tell of now: the first time, and again after Health ended one. It does
    /// not try again by itself, so that one which fails at once does not go round and round.
    public func follow() {
        guard phone.isConnected else { return }
        for kind in Kind.allCases where followed.insert(kind).inserted {
            phone.follow(kind) { [weak self] done in
                guard let self else { return done() }
                run(kind == .heart ? .ifOld : .now, done: done)
            } failed: { [weak self] in
                self?.followed.remove(kind)
            }
        }
    }

    /// mTOR comes back to the front.
    public func shown() {
        follow()
        run(.now)
    }

    public func unlocked() {
        follow()
        if owed { run(.now) }
    }
}
