import Foundation

// Don't save: what was logged in this session is taken back (`docs/watch-sync.md`).

extension WorkoutStore {
    /// A `set`, `skip` or `warmup` entry made in this workout. Only the key of a `set` names a set.
    struct Made: Codable, Equatable {
        var id: String
        var key: Entry.Key
        var at: Int64
    }

    /// The sets Don't save takes back: ticked here since Start, and done now.
    public var takeBackCount: Int {
        guard let session, let workout else { return 0 }
        let keys = Set(toTakeBack(session).map(\.key).filter { $0.set != nil })
        return keys.count { key in
            // A set of an exercise the iPhone has since swapped out is in no line here.
            guard let exercise = key.slot.flatMap({ workout.exercise($0) }), exercise.exercise == key.exercise,
                let set = key.set
            else { return true }
            let lines = lines(exercise)
            return lines.indices.contains(set) && lines[set].done
        }
    }

    /// The warm-up sets Don't save takes back: ticked or changed here since Start. Also one unticked since, as the
    /// numbers dialled on it are still there.
    public var takeBackWarmups: Int {
        guard let session else { return 0 }
        return Set(toTakeBack(session).map(\.key).filter { $0.warmup != nil }).count
    }

    /// Don't save asks whenever there is something to lose: a set done, also on the iPhone, or a set or warm-up set
    /// to take back.
    public var dontSaveAsks: Bool { takeBackCount > 0 || takeBackWarmups > 0 || count.done > 0 }

    /// Ends the workout with nothing kept: an `undo` for every skip made since Start, and for every `set` and
    /// `warmup` entry of one that was to do then. No workout entry, and nothing for Health. All the undos are saved in one write, so
    /// a stop leaves all of them or none, and the next open finishes the job.
    /// When this throws, nothing was taken back and the workout goes on.
    public func discard(now: Date = .now, timeZone: TimeZone = .current) throws {
        guard let session, session.saving == nil else { return }
        do {
            try noteDiscard()
            try watch.log(undos(toTakeBack(session), now: now, timeZone: timeZone))
        } catch {
            self.session = session
            self.session?.discarding = nil
            keep()
            throw error
        }
        end()
    }

    /// The first step, on disk before anything is taken back.
    func noteDiscard() throws {
        guard var next = session else { return }
        next.discarding = true
        try replace(next)
    }

    /// The working sets and warm-up sets done now, so that Don't save can leave the ones done before Start.
    func doneSets() -> [Entry.Key] {
        guard let session, let workout else { return [] }
        return workout.exercises.flatMap { exercise in
            exercise.warmups.indices.filter { exercise.warmups[$0].done }.map {
                key(WorkoutStep(slot: exercise.slot, index: $0, warmup: true), exercise, session)
            }
                + lines(exercise).enumerated().compactMap { index, line in
                    line.done ? key(WorkoutStep(slot: exercise.slot, index: index), exercise, session) : nil
                }
        }
    }

    /// For a workout an older app started: the sets that show as done and were not logged here since Start.
    func findDoneAtStart() {
        guard let session, session.start != nil, session.doneAtStart == nil else { return }
        let here = Set(madeSinceStart(session).map(\.key))
        let done = doneSets().filter { !here.contains($0) }
        self.session?.doneAtStart = done
        keep()
    }

    private func madeSinceStart(_ session: Session) -> [Made] {
        session.start.map { onWatch(session, since: $0) } ?? []
    }

    /// The `set`, `skip` and `warmup` entries on the watch for this workout, from `since` on, also the ones undone.
    func onWatch(_ session: Session, since: Int64) -> [Made] {
        watch.stored.map(\.entry).compactMap { entry in
            guard [.set, .skip, .warmup].contains(entry.kind), entry.at >= since, let key = entry.key,
                key.block == session.block, key.cycle == session.workout.cycle, key.day == session.workout.day
            else { return nil }
            return Made(id: entry.id, key: key, at: entry.at)
        }
    }

    /// The `set`, `skip` and `warmup` entries made in this workout that still stand.
    func madeHere(_ session: Session) -> [Made] {
        var all = session.made ?? []
        // One logged just before the app stopped, or by an older app, is not in the list.
        let listed = Set(all.map(\.id))
        all += madeSinceStart(session).filter { !listed.contains($0.id) }
        let undone = watch.undone
        return all.filter { undone[$0.id] == nil }
    }

    func undos(_ made: [Made], now: Date, timeZone: TimeZone) -> [Entry] {
        made.map { made in
            // Later than what it takes back, also when the watch's clock was set back since.
            let at = max(now.milliseconds, made.at + 1)
            return Entry.undo(made.id, at: Date(timeIntervalSince1970: Double(at) / 1000), timeZone: timeZone)
        }
    }

    private func toTakeBack(_ session: Session) -> [Made] {
        let atStart = Set(session.doneAtStart ?? [])
        return madeHere(session).filter { !atStart.contains($0.key) }
    }
}
