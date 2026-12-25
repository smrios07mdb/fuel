import Foundation

// Swapping an exercise (`docs/watch-flows.md`, flow 5, and `docs/watch-sync.md`). There is no entry for a swap: the
// sets name their exercise, and the phone follows them.

extension WorkoutStore {
    /// A swap made here, for this workout.
    struct Swap: Codable, Equatable {
        /// The slot with the chosen exercise in it, for a pack that no longer offers it.
        var exercise: Pack.Exercise
        /// What the pack can show in the slot without the phone having chosen it: what it had at the first swap, and
        /// each exercise he logged here and then swapped out, which the phone may still be adding.
        var ours: Set<String>
        var at: Int64
    }

    /// The pack's day, or the kept copy of one it no longer holds, without the swaps made here.
    private func unswapped(_ session: Session) -> Pack.Workout { inPack(session) ?? session.workout }

    /// The same with them, and with the warm-up sets as they stand here.
    func swapped(_ session: Session) -> Pack.Workout {
        // A set that still waits also gives its slot its exercise, such as one logged before this workout was opened.
        var workout = inPack(session).map(watch.slotted) ?? session.workout
        for (slot, swap) in session.swaps ?? [:] {
            guard let index = workout.exercises.firstIndex(where: { $0.slot == slot }),
                workout.exercises[index].exercise != swap.exercise.exercise,
                let held = unswapped(session).exercise(slot)
            else { continue }
            // The newest pack's numbers for it, else the ones it had when he swapped.
            let choice = held.swaps?.first { $0.exercise == swap.exercise.exercise }
            workout.exercises[index] = choice.map(held.holding) ?? swap.exercise
        }
        let kept = inPack(session) == nil
        for index in workout.exercises.indices {
            let warmups = watch.warmups(
                workout.exercises[index], block: session.block, workout: workout, held: kept)
            workout.exercises[index].warmups = warmups
        }
        return workout
    }

    /// What the slot can be swapped to now: the phone's list, in its order. After a swap made here, the programmed
    /// exercise comes first. One that another slot holds is left out, as on the phone.
    public func choices(_ slot: Int) -> [Pack.Choice] {
        guard let session, let workout, let current = workout.exercise(slot),
            let held = unswapped(session).exercise(slot), var list = held.swaps
        else { return [] }
        if current.exercise != held.exercise {
            if held.swapped == true {
                list.append(held.choice(original: false))
            } else {
                list.insert(held.choice(original: true), at: 0)
            }
        }
        let others = (workout.exercises + unswapped(session).exercises).filter { $0.slot != slot }
        let (ids, names) = (Set(others.map(\.exercise)), Set(others.map(\.name)))
        return list.filter { choice in
            choice.exercise != current.exercise
                && (choice.original == true || !ids.contains(choice.exercise) && !names.contains(choice.name))
        }
    }

    /// Only with no working set done, so a swap never takes a logged set out of view.
    func canSwap(_ exercise: Pack.Exercise) -> Bool {
        !skipped(exercise) && !lines(exercise).contains(where: \.done) && !choices(exercise.slot).isEmpty
    }

    /// The second line of a choice: "Last 120 lb × 12", or "Not done yet".
    public func lastWords(_ choice: Pack.Choice) -> String {
        let sets = choice.lastSets.filter { $0.weight != nil || $0.reps != nil }
        let words = SetWords(sets.map { ($0.weight, $0.reps.map(LoadText.number)) }, unit: session?.unit ?? "lb")
        return words.map { "Last " + $0.text } ?? "Not done yet"
    }

    /// Puts a choice in the slot for this workout, and goes to its first set. A rest still running is over.
    /// When this throws, nothing was swapped.
    public func swap(_ slot: Int, to id: String, now: Date = .now, timeZone: TimeZone = .current) throws {
        guard let session, session.saving == nil, let current = workout?.exercise(slot), canSwap(current),
            let held = unswapped(session).exercise(slot), let choice = choices(slot).first(where: { $0.exercise == id })
        else { return }
        // The sets logged on the watch for the one swapped out were unticked since: their numbers must not count as a
        // last time. Also the ones from before the workout was opened again, which still hold the slot (`slotted`).
        var logged = madeHere(session)
        let listed = Set(logged.map(\.id))
        let undone = watch.undone
        logged += onWatch(session, since: 0).filter { !listed.contains($0.id) && undone[$0.id] == nil }
        let mine = logged.filter { $0.key.slot == slot && $0.key.set != nil && $0.key.exercise == current.exercise }
        try watch.log(undos(mine, now: now, timeZone: timeZone))
        var swaps = session.swaps ?? [:]
        var ours = swaps[slot]?.ours ?? [held.exercise]
        if !mine.isEmpty { ours.insert(current.exercise) }
        // The phone putting that one there is no swap made on it. Until it has, a pick of the exercise it still shows
        // must be held too.
        let back = goingBack(slot, held, session)
        if back, let before = held.before { ours.insert(before) }
        swaps[slot] =
            id == held.exercise && !back ? nil : Swap(exercise: held.holding(choice), ours: ours, at: now.milliseconds)
        self.session?.swaps = swaps
        go(toSlot: slot)
        setRest(nil)
    }

    /// True while an undo still waits that will have the phone put `held.before` back in the slot.
    private func goingBack(_ slot: Int, _ held: Pack.Exercise, _ session: Session) -> Bool {
        guard held.before != nil else { return false }
        let waiting = Set(watch.waiting.compactMap(\.of))
        return onWatch(session, since: 0).contains {
            $0.key.slot == slot && $0.key.set != nil && $0.key.exercise == held.exercise && waiting.contains($0.id)
        }
    }

    /// After a pack that holds this workout: forgets each swap the phone now knows of, and each it made another of.
    func dropSwaps(_ fresh: Pack.Workout) {
        guard let session, let swaps = session.swaps else { return }
        self.session?.swaps = swaps.filter { slot, swap in
            guard let held = fresh.exercise(slot) else { return false }
            if held.exercise == swap.exercise.exercise { return goingBack(slot, held, session) }
            // The sets of the new exercise logged since the swap.
            let sets = watch.stored.filter { item in
                let key = item.entry.key
                return (item.entry.kind == .set || item.entry.kind == .unset) && item.entry.at >= swap.at
                    && key?.block == session.block && key?.cycle == fresh.cycle && key?.day == fresh.day
                    && key?.slot == slot && key?.exercise == swap.exercise.exercise
            }
            // The phone had one, and holds something else: that is its choice.
            if sets.contains(where: \.confirmed) { return false }
            let undone = watch.undone
            if sets.contains(where: { $0.entry.kind == .set && undone[$0.entry.id] == nil }) { return true }
            // Done sets he took back here are his own, on their way out. Any other is the phone's.
            return swap.ours.contains(held.exercise)
                && !watch.lines(held, block: session.block, workout: fresh, held: false).contains(where: \.done)
        }
    }
}

extension WatchStore {
    /// A day with each slot holding the exercise of its sets that still wait, such as after a swap made here. As the
    /// phone takes them: a set gives its slot its exercise, also one unticked since, and only an undo takes that back.
    /// A slot with a set done that was not taken back here is left as it is.
    func slotted(_ workout: Pack.Workout) -> Pack.Workout {
        guard let block = pack?.program?.block else { return workout }
        let undone = undone
        var latest: [Int: (exercise: String, at: Int64)] = [:]
        for entry in waiting where entry.kind == .set && undone[entry.id] == nil {
            guard let key = entry.key, key.block == block, key.cycle == workout.cycle, key.day == workout.day,
                let slot = key.slot, let exercise = key.exercise,
                entry.at >= latest[slot]?.at ?? 0
            else { continue }
            latest[slot] = (exercise, entry.at)
        }
        var next = workout
        for index in next.exercises.indices {
            let held = next.exercises[index]
            guard let id = latest[held.slot]?.exercise, id != held.exercise,
                let choice = held.swaps?.first(where: { $0.exercise == id }),
                !lines(held, block: block, workout: workout, held: false).contains(where: \.done)
            else { continue }
            next.exercises[index] = held.holding(choice)
        }
        return next
    }
}

extension Pack.Exercise {
    /// This slot with `choice` in it. The slot keeps its reps, superset, program note and list of swaps.
    func holding(_ choice: Pack.Choice) -> Pack.Exercise {
        var next = self
        (next.exercise, next.name, next.rest, next.step) = (choice.exercise, choice.name, choice.rest, choice.step)
        (next.cue, next.last, next.target) = (choice.cue, choice.last, choice.target)
        (next.lastSets, next.rows, next.warmups) = (choice.lastSets, choice.rows, choice.warmups)
        next.sets = choice.rows.count
        next.myNote = choice.myNote
        next.swapped = choice.original == true ? nil : true
        next.before = nil
        return next
    }

    /// This exercise as something to swap back to.
    func choice(original: Bool) -> Pack.Choice {
        Pack.Choice(
            exercise: exercise, name: name, rest: rest, step: step, cue: cue, last: last, target: target,
            lastSets: lastSets, rows: rows, warmups: warmups, original: original ? true : nil, myNote: myNote)
    }
}
