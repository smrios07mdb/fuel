import Foundation

/// Apple Health, or a test's stand-in for it.
@MainActor
public protocol WorkoutHealth {
    /// True when Health already has the workout with this id.
    func holds(_ id: String) async throws -> Bool
    /// Writes the workout. False when Health does not let mTOR write workouts.
    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool
}

/// What the Done screen shows.
public struct WorkoutSummary: Equatable, Sendable {
    public var name: String
    public var minutes, done, planned: Int
}

extension WorkoutStore {
    /// A set ticked this long after the last one is another workout, as on the phone.
    static let sameWorkout: Int64 = 4 * 3_600_000

    /// The workout's id in Health. The phone's copy of a workout has another, so neither can touch the other's.
    /// The live Health session is started under it too: under another one, the save writes a second workout.
    public static func healthID(_ session: Session) -> String { "watch-workout.\(session.id)" }

    /// When it ended: now, or its last set when that is over 4 hours ago and he forgot to end it. With the end screen
    /// open, no later than when that opened.
    func endTime(_ now: Date) -> Int64 {
        guard let session, let start = session.start else { return now.milliseconds }
        let last = max(session.lastSet ?? start, start)
        let end = now.milliseconds - last > Self.sameWorkout ? last : max(now.milliseconds, start)
        guard let screen = session.endScreen else { return end }
        return min(end, max(screen.at, start))
    }

    public func summary(now: Date = .now) -> WorkoutSummary? {
        guard let session, let workout, let start = session.start else { return nil }
        let count = count
        let length = (session.saving ?? endTime(now)) - start
        return WorkoutSummary(
            name: workout.name, minutes: Int((Double(length) / 60_000).rounded()), done: count.done,
            planned: count.planned)
    }

    /// Saves the finished workout: in Health, then as one entry for the phone, then it is over. Each step is noted
    /// before the next, so after a stop at any point it goes on where it was, and Health and the phone each get
    /// one. The entry says whether Health has it: if so, the phone never writes it. Returns that.
    /// When this throws, the workout is still here and it can be tried again, or saved with `skipHealth`.
    /// A call while a save runs starts no other: it waits for that one and gets its answer.
    @MainActor @discardableResult
    public func save(
        to health: some WorkoutHealth, skipHealth: Bool = false, now: Date = .now, timeZone: TimeZone = .current
    ) async throws -> Bool {
        if let saveRunning { return try await saveRunning.value }
        // Noted at once, not when the task gets to run: a pack must not end the workout in between.
        if session?.start != nil, session?.saving == nil {
            let end = endTime(now)
            session?.saving = end
        }
        let task = Task { @MainActor in
            defer { saveRunning = nil }
            return try await saveOnce(to: health, skipHealth: skipHealth, now: now, timeZone: timeZone)
        }
        saveRunning = task
        return try await task.value
    }

    @MainActor
    private func saveOnce(
        to health: some WorkoutHealth, skipHealth: Bool, now: Date, timeZone: TimeZone
    ) async throws -> Bool {
        guard var session, let start = session.start, let workout else { return false }
        let end = session.saving ?? endTime(now)
        session.saving = end
        try replace(session)

        let id = Self.healthID(session)
        if !session.inHealth {
            if skipHealth {
                session.inHealth = (try? await health.holds(id)) ?? false
            } else if try await health.holds(id) {
                session.inHealth = true
            } else {
                session.inHealth = try await health.write(
                    id, name: workout.name, start: Date(timeIntervalSince1970: Double(start) / 1000),
                    end: Date(timeIntervalSince1970: Double(end) / 1000))
            }
            try replace(session)
        }

        var entry = Entry(.workout, at: now, timeZone: timeZone, id: session.id)
        entry.key = Entry.Key(block: session.block, cycle: workout.cycle, day: workout.day)
        (entry.start, entry.end, entry.health) = (start, end, session.inHealth ? true : nil)
        // Where he started, also when the clock has moved since.
        entry.offset = session.offset
        try watch.log(entry)
        self.end()
        return session.inHealth
    }
}
