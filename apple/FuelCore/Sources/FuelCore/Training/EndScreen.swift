import Foundation

// The end screen, and what comes after a workout (`docs/watch-sync.md`).

extension WorkoutStore {
    /// The end screen as the session keeps it, while it is open.
    struct EndScreen: Codable, Equatable {
        /// When it opened. The length shows, and saves, up to then.
        var at: Int64
        /// Sets have shown as done on it, so a pack that leaves none ends the workout.
        var hadSets: Bool
    }

    public var endScreenOpen: Bool { session?.endScreen != nil }

    /// The end screen is up. One that was open already keeps its time.
    public func openEndScreen(now: Date = .now) {
        guard session?.start != nil, session?.saving == nil, session?.endScreen == nil else { return }
        let hadSets = count.done > 0
        session?.endScreen = EndScreen(at: now.milliseconds, hadSets: hadSets)
        keep()
    }

    /// Back to the workout: its time runs on. A save that started keeps its end.
    public func closeEndScreen() {
        guard session?.saving == nil, session?.endScreen != nil else { return }
        session?.endScreen = nil
        keep()
    }

    /// After a pack, with the end screen open: the iPhone took back every set that was done, so there is nothing to
    /// save, and the workout ends as with Don't save. True when it did.
    /// Only for a day the pack still has: the watch's own copy of another one may be older than what it logged.
    func endIfCleared(now: Date, timeZone: TimeZone) -> Bool {
        guard let session, let screen = session.endScreen, session.saving == nil, inPack(session) != nil else {
            return false
        }
        if count.done > 0 {
            self.session?.endScreen?.hadSets = true
            keep()
            return false
        }
        // When this cannot be written the workout stays, and the next pack tries again.
        guard screen.hadSets, (try? discard(now: now, timeZone: timeZone)) != nil else { return false }
        leftWorkout(now: now)
        return true
    }

    // MARK: Start after a workout

    /// Start sits where the buttons that leave a workout are, and Double Tap presses both: a second tap must not
    /// begin another one.
    static let startWait: TimeInterval = 1

    /// A workout is over and the screen goes back to Train.
    public func leftWorkout(now: Date = .now) { left = now }

    /// False just after a workout: Start then ignores a tap and Double Tap.
    public func takesStart(now: Date = .now) -> Bool {
        guard let left else { return true }
        // A clock set back does not lock Start.
        return !(0..<Self.startWait).contains(now.timeIntervalSince(left))
    }
}
