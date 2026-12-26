import Foundation
import Testing

@testable import FuelCore

// The Workout screen of docs/watch-flows.md, flow 1. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

/// A pound in kg, so that the lines below read in whole numbers.
private func lb(_ pounds: Double) -> Double { LoadText.kg(shown: pounds, unit: "lb") }

private func words(_ sets: [(Double?, Double?)], _ unit: String) -> String? {
    SetWords(sets.map { ($0.0.map { LoadText.kg(shown: $0, unit: unit) }, $0.1.map(LoadText.number)) }, unit: unit)?
        .text
}

// MARK: The weight line, a test for each row of the doc's table

@Test func sameWeightSameReps() {
    #expect(words([(185, 8), (185, 8), (185, 8)], "lb") == "185 lb × 8")
    #expect(words([(82.5, 8), (82.5, 8), (82.5, 8)], "kg") == "82.5 kg × 8")
}

@Test func sameWeightRepsDiffer() {
    #expect(words([(95, 8), (95, 8), (95, 7)], "lb") == "95 lb × 8, 8, 7")
    #expect(words([(42.5, 8), (42.5, 8), (42.5, 7)], "kg") == "42.5 kg × 8, 8, 7")
}

@Test func weightsDifferSameReps() {
    #expect(words([(50, 10), (50, 10), (45, 10)], "lb") == "50, 50, 45 lb × 10")
    #expect(words([(22.5, 10), (22.5, 10), (20, 10)], "kg") == "22.5, 22.5, 20 kg × 10")
}

@Test func bothDifferWritesEverySetInFull() {
    #expect(words([(50, 10), (50, 10), (45, 12)], "lb") == "50 × 10, 50 × 10, 45 × 12 lb")
    #expect(words([(22.5, 10), (22.5, 10), (20, 12)], "kg") == "22.5 × 10, 22.5 × 10, 20 × 12 kg")
}

@Test func noWeightShowsTheRepsAlone() {
    for unit in ["lb", "kg"] {
        #expect(words([(nil, 8), (nil, 8), (nil, 7)], unit) == "8, 8, 7 reps")
        #expect(words([(nil, 8), (nil, 8), (nil, 8)], unit) == "8 reps")
    }
}

@Test func aBlankNumberAmongKnownOnesIsTwoDashes() {
    for unit in ["lb", "kg"] {
        #expect(words([(nil, nil), (nil, nil)], unit) == nil)
        #expect(words([(50, nil), (50, nil)], unit) == "50 \(unit)")
        #expect(words([(50, nil), (45, nil)], unit) == "50, 45 \(unit)")
        #expect(words([(50, 10), (nil, 10)], unit) == "50, -- \(unit) × 10")
        #expect(words([(50, 10), (50, nil)], unit) == "50 \(unit) × 10, --")
        #expect(words([(50, 10), (nil, 8)], unit) == "50 × 10, -- × 8 \(unit)")
    }
}

@Test func thePartsSayWhatIsAWeightAndWhatAreReps() throws {
    let line = try #require(SetWords([(lb(95), "8"), (lb(95), "7")], unit: "lb"))
    #expect(line.parts.map(\.kind) == [.weight, .unit, .reps])
    #expect(line.parts.map(\.text) == ["95", "lb", "× 8, 7"])
}

// MARK: The screen

private func exercise(
    _ slot: Int, _ name: String, _ press: Pack.Exercise, sets: Int, superset: String = "", warmups: Int = 0
) -> Pack.Exercise {
    var made = press
    (made.slot, made.exercise, made.name, made.sets) = (slot, "x\(slot)", name, sets)
    (made.superset, made.step, made.reps, made.skipped) = (superset, lb(5), "8-10", false)
    made.swaps = nil  // "Swap" has its own tests, in SwapTests.
    made.rows = Array(repeating: .init(weight: lb(100), reps: 8, done: false), count: sets)
    made.warmups = (0..<warmups).map { .init(percent: 50, reps: "\(8 - $0)", weight: lb(50), done: false) }
    return made
}

private func withWorkout(
    skippedOnPhone: Set<Int> = [], teapotSets: Int = 2, superset: String = "", _ body: (WorkoutStore) throws -> Void
) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    (pack.added, pack.unit) = ([], "lb")
    let press = try #require(pack.program?.days[0].exercises[0])
    pack.program!.days[0].exercises = [
        exercise(0, "Teapot row", press, sets: teapotSets, superset: superset, warmups: 2),
        exercise(1, "Mop fly", press, sets: 2, superset: superset),
        exercise(2, "Broom raise", press, sets: 1),
    ]
    for index in skippedOnPhone { pack.program!.days[0].exercises[index].skipped = true }
    let watch = try WatchStore(folder: folder, now: noon)
    try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
    let training = WorkoutStore(watch: watch, folder: folder)
    training.open(pack.program!.days[0])
    training.start(now: noon)
    try body(training)
}

private func find(_ training: WorkoutStore, _ slot: Int) throws -> Pack.Exercise {
    try #require(training.workout?.exercise(slot))
}

private func buttons(_ training: WorkoutStore, _ slot: Int) throws -> [OverviewButton] {
    training.buttons(try find(training, slot))
}

private func press(_ training: WorkoutStore, _ button: OverviewButton, _ slot: Int) throws {
    try training.press(button, slot: slot, now: noon, timeZone: utc)
}

private func tick(_ training: WorkoutStore) throws {
    let step = try #require(training.session?.place)
    // A warm-up set as it is suggested.
    try training.tick(step, weight: step.warmup ? nil : lb(100), reps: step.warmup ? nil : 8, now: noon, timeZone: utc)
}

private func place(_ training: WorkoutStore) -> String {
    guard let step = training.session?.place else { return "end" }
    return "\(step.slot)\(step.warmup ? "w" : "s")\(step.index)"
}

@Test func openingAnExerciseNeverChangesTheCurrentOne() throws {
    try withWorkout { training in
        try tick(training)
        let before = training.session
        let entries = training.watch.waiting
        var open = OpenExercise()
        // Every exercise, each closing the one before, and then closed again. All the card shows is read.
        for slot in [1, 2, 0, 1] {
            open.tap(slot)
            #expect(open.slot == slot)
            let shown = try find(training, slot)
            _ = (training.words(shown), training.sets(shown), training.buttons(shown), training.lines(shown))
            #expect(place(training) == "0w1")
        }
        open.tap(1)
        #expect(open.slot == nil)
        #expect(training.session == before)
        #expect(training.watch.waiting == entries)
    }
}

@Test func theCardListsWarmupsFirstThenEverySetWithTheOneHeIsOn() throws {
    try withWorkout { training in
        for _ in 0..<3 { try tick(training) }
        let sets = training.sets(try find(training, 0))
        #expect(sets.map(\.number) == [nil, nil, 1, 2])
        #expect(sets.map(\.words?.text) == ["50 lb × 8", "50 lb × 7", "100 lb × 8", "100 lb × 8"])
        #expect(sets.map(\.done) == [true, true, true, false])
        #expect(sets.map(\.now) == [false, false, false, true])
        // Another exercise has no set he is on.
        #expect(training.sets(try find(training, 1)).allSatisfy { !$0.now && !$0.done })
    }
}

@Test func theButtonsFollowTheDocsTable() throws {
    try withWorkout { training in
        // On a warm-up set of the first one.
        #expect(try buttons(training, 0) == [.skipWarmup, .skip])
        #expect(try buttons(training, 1) == [.goTo, .skip])
        try press(training, .skipWarmup, 0)
        #expect(place(training) == "0s0")
        #expect(try buttons(training, 0) == [.skip])
        try tick(training)
        try tick(training)
        #expect(try buttons(training, 0) == [])
        try press(training, .skip, 2)
        #expect(try buttons(training, 2) == [.undoSkip])
    }
}

@Test func goToThisExerciseLandsOnTheFirstSetToDoAndEndsTheRest() throws {
    try withWorkout { training in
        try press(training, .goTo, 1)
        try tick(training)
        #expect(training.session?.rest != nil)
        try press(training, .goTo, 0)
        #expect(place(training) == "0w0")
        #expect(training.session?.rest == nil)
        try press(training, .goTo, 1)
        #expect(place(training) == "1s1")
        // The one he left keeps its sets to do.
        #expect(training.lines(try find(training, 0)).allSatisfy { !$0.done })
    }
}

@Test func skipOnTheOneHeIsOnMovesHimAndUndoSkipTakesHimBack() throws {
    try withWorkout { training in
        try press(training, .goTo, 1)
        try tick(training)
        let rest = training.session?.rest
        try press(training, .skip, 1)
        #expect(place(training) == "2s0")
        #expect(training.session?.rest == rest)
        // Also after he went elsewhere meanwhile.
        try press(training, .goTo, 0)
        try press(training, .skipWarmup, 0)
        try tick(training)
        let next = training.session?.rest
        #expect(next != nil)
        try press(training, .undoSkip, 1)
        #expect(place(training) == "1s1")
        #expect(training.session?.rest == next)
    }
}

@Test func skipAndUndoSkipOnAnotherLeaveHimWhereHeIs() throws {
    try withWorkout { training in
        try press(training, .skipWarmup, 0)
        try tick(training)
        let rest = training.session?.rest
        try press(training, .skip, 1)
        #expect(place(training) == "0s1")
        #expect(training.session?.rest == rest)
        try press(training, .undoSkip, 1)
        #expect(place(training) == "0s1")
        #expect(training.session?.rest == rest)
    }
}

@Test func skippingTheLastExerciseWithASetToDoLeavesAWayBack() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try press(training, .skip, 2)
        #expect(place(training) != "end")
        try press(training, .skip, 0)
        #expect(place(training) == "end")
        #expect(try buttons(training, 0) == [.undoSkip])
        // One skipped while he was elsewhere: with no set on screen, it becomes the current one.
        try press(training, .undoSkip, 2)
        #expect(place(training) == "2s0")
    }
}

@Test func anExerciseSkippedOnThePhoneCanStillBeTrained() throws {
    try withWorkout(skippedOnPhone: [0, 1]) { training in
        #expect(place(training) == "2s0")
        #expect(try buttons(training, 1) == [.goTo])
        try press(training, .goTo, 1)
        #expect(place(training) == "1s0")
        // He is on it: nothing to skip, and the set rows have "NOW".
        #expect(try buttons(training, 1) == [])
        #expect(training.sets(try find(training, 1)).map(\.now) == [true, false])
        try press(training, .goTo, 0)
        #expect(try buttons(training, 0) == [.skipWarmup])
    }
}

@Test func theEndScreenLeadsBackToAnExerciseSkippedOnThePhone() throws {
    try withWorkout(skippedOnPhone: [1]) { training in
        try press(training, .skipWarmup, 0)
        while training.session?.place != nil { try tick(training) }
        #expect(try buttons(training, 1) == [.goTo])
        try press(training, .goTo, 1)
        try tick(training)
        #expect(training.lines(try find(training, 1)).map(\.done) == [true, false])
    }
}

@Test func goingToAnExerciseSkippedOnThePhoneKeepsHimThereSetAfterSet() throws {
    try withWorkout(skippedOnPhone: [0], teapotSets: 3) { training in
        try press(training, .goTo, 0)
        // A warm-up, the other warm-up, then two working sets: each with its rest.
        for expected in ["0w1", "0s0", "0s1", "0s2"] {
            try tick(training)
            #expect(place(training) == expected)
            #expect(training.session?.rest != nil)
        }
        // With its last set done he moves on as from any other.
        try tick(training)
        #expect(place(training) == "1s0")
    }
}

@Test func stayingInASkippedExerciseOfASupersetNamesNoPartner() throws {
    try withWorkout(skippedOnPhone: [0], superset: "A") { training in
        try press(training, .goTo, 0)
        try press(training, .skipWarmup, 0)
        let first = try #require(training.session?.place)
        #expect(training.partner(of: first) == nil)
        try tick(training)
        #expect(place(training) == "0s1")
        #expect(training.session?.rest?.total == Int(try find(training, 0).rest))
        // After its last set the other one follows with no rest, as ever.
        #expect(training.partner(of: try #require(training.session?.place))?.slot == 1)
    }
}

@Test func aSkippedExerciseHeDidNotChooseStillMovesHimOn() throws {
    try withWorkout { training in
        try press(training, .skipWarmup, 0)
        var pack = try #require(training.watch.pack)
        pack.program!.days[0].exercises[0].skipped = true
        try training.watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
        training.packChanged()
        try tick(training)
        #expect(place(training) == "1s0")
    }
}

/// The phone's next pack: it has every entry made here, and exercise 1 stands as given.
private func sync(_ training: WorkoutStore, skipped: Bool, from: String? = nil) throws {
    var pack = try #require(training.watch.pack)
    pack.added += training.watch.waiting.map(\.id)
    pack.program!.days[0].exercises[1].skipped = skipped
    pack.program!.days[0].exercises[1].skipFrom = from
    try training.watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
    training.packChanged()
}

@Test func aSkipMadeHereCanStillBeUndoneOnceThePhoneHasIt() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        let skip = try #require(training.watch.waiting.last)
        try sync(training, skipped: true, from: skip.id)
        #expect(try buttons(training, 1) == [.undoSkip])
        try press(training, .undoSkip, 1)
        #expect(training.watch.waiting.map(\.of) == [skip.id])
        #expect(!training.skipped(try find(training, 1)))
        // The phone took it back.
        try sync(training, skipped: false)
        #expect(training.watch.waiting.isEmpty)
        #expect(!training.skipped(try find(training, 1)))
        #expect(try buttons(training, 1) == [.goTo, .skip])
    }
}

@Test func aNewerSkipOnThePhoneIsNotUndoneHere() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try sync(training, skipped: true, from: training.watch.waiting.last?.id)
        try sync(training, skipped: false)  // "Bring back" on the phone
        #expect(try buttons(training, 1) == [.goTo, .skip])
        try sync(training, skipped: true)  // skipped again there
        #expect(training.skipped(try find(training, 1)))
        #expect(!training.canUndoSkip(1))
        #expect(try buttons(training, 1) == [.goTo])
        try training.undoSkip(1, now: noon, timeZone: utc)
        #expect(training.watch.waiting.isEmpty)
        #expect(training.skipped(try find(training, 1)))
    }
}

@Test func aSkipSkippedAgainHereIsUndoneByItsOwnEntry() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try sync(training, skipped: true, from: training.watch.waiting.last?.id)
        try sync(training, skipped: false)  // "Bring back" on the phone
        try press(training, .skip, 1)
        let second = try #require(training.watch.waiting.last)
        try sync(training, skipped: true, from: second.id)
        try press(training, .undoSkip, 1)
        #expect(training.watch.waiting.map(\.of) == [second.id])
    }
}

@Test func withAnOlderPhoneAppASkipIsUndoneOnlyWhileItWaits() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        #expect(try buttons(training, 1) == [.undoSkip])
        try sync(training, skipped: true)
        #expect(training.skipped(try find(training, 1)))
        #expect(try buttons(training, 1) == [.goTo])
    }
}

/// The phone's next pack without the day, as after every exercise in it is done or skipped.
private func syncWithoutDay(_ training: WorkoutStore) throws {
    var pack = try #require(training.watch.pack)
    let workout = try #require(training.workout)
    pack.added += training.watch.waiting.map(\.id)
    pack.program!.days.removeAll { $0.isSame(workout) }
    try training.watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
    training.packChanged()
}

@Test func afterEveryExerciseIsSkippedAndTheDayLeftThePackASkipCanStillBeUndone() throws {
    try withWorkout { training in
        for slot in 0...2 { try press(training, .skip, slot) }
        let skip = try #require(training.watch.waiting.last)
        try syncWithoutDay(training)
        #expect(training.watch.waiting.isEmpty)
        #expect(training.session?.place == nil)
        #expect(try buttons(training, 2) == [.undoSkip])
        try press(training, .undoSkip, 2)
        #expect(training.watch.waiting.map(\.of) == [skip.id])
        #expect(!training.skipped(try find(training, 2)))
        #expect(place(training) == "2s0")
    }
}

@Test func aSkipTheKeptCopyNamesIsUndoneAlsoWithoutTheDay() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        let skip = try #require(training.watch.waiting.last)
        try sync(training, skipped: true, from: skip.id)
        try press(training, .skip, 0)
        try press(training, .skip, 2)
        try syncWithoutDay(training)
        try press(training, .undoSkip, 1)
        #expect(training.watch.waiting.map(\.of) == [skip.id])
        #expect(!training.skipped(try find(training, 1)))
        #expect(try buttons(training, 1) == [.skip])
    }
}

@Test func aSkipMadeAgainAfterAnUndoIsUndoneThoughTheKeptCopyNamesTheFirst() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try sync(training, skipped: true, from: training.watch.waiting.last?.id)
        // The iPhone out of reach.
        try press(training, .undoSkip, 1)
        try press(training, .skip, 1)
        let second = try #require(training.watch.waiting.last)
        try press(training, .skip, 0)
        try press(training, .skip, 2)
        try syncWithoutDay(training)
        #expect(try buttons(training, 1) == [.undoSkip])
        try press(training, .undoSkip, 1)
        #expect(training.watch.waiting.map(\.of) == [second.id])
        #expect(!training.skipped(try find(training, 1)))
    }
}

@Test func aSkipTheKeptCopyShowsAsThePhonesIsNotUndoneWithoutTheDay() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try sync(training, skipped: true, from: training.watch.waiting.last?.id)
        try sync(training, skipped: false)  // "Bring back" on the phone
        try sync(training, skipped: true)  // skipped again there
        try syncWithoutDay(training)
        #expect(training.skipped(try find(training, 1)))
        #expect(!training.canUndoSkip(1))
        #expect(try buttons(training, 1) == [.goTo])
    }
}

@Test func withoutTheDayOneUndoTakesBackAnExerciseSkippedTwiceHere() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try sync(training, skipped: true, from: training.watch.waiting.last?.id)
        try sync(training, skipped: false)  // "Bring back" on the phone
        try press(training, .skip, 1)
        let second = try #require(training.watch.waiting.last)
        try syncWithoutDay(training)
        try press(training, .undoSkip, 1)
        #expect(training.watch.waiting.map(\.of) == [second.id])
        #expect(!training.skipped(try find(training, 1)))
        #expect(!training.canUndoSkip(1))
    }
}

// MARK: Fix or undo a set (flow 2)

private let teapot = WorkoutStep(slot: 0, index: 0)

/// One set of "Teapot row" done, then on to "Mop fly" and one set of it, so that a rest is running.
private func withSetsInTwo(_ body: (WorkoutStore, Rest) throws -> Void) throws {
    try withWorkout { training in
        try press(training, .skipWarmup, 0)
        try tick(training)
        try press(training, .goTo, 1)
        try tick(training)
        #expect(place(training) == "1s1")
        try body(training, try #require(training.session?.rest))
    }
}

@Test func onlyADoneSetCanBeTappedToChange() throws {
    try withWorkout { training in
        for _ in 0..<3 { try tick(training) }
        // Two warm-ups done, one working set done, one to do.
        #expect(training.sets(try find(training, 0)).map(\.change)
            == [.init(slot: 0, index: 0, warmup: true), .init(slot: 0, index: 1, warmup: true), teapot, nil])
        #expect(training.sets(try find(training, 1)).allSatisfy { $0.change == nil })
    }
}

@Test func changingASetOfAnotherExerciseLeavesHimAndTheRest() throws {
    try withSetsInTwo { training, rest in
        try training.change(teapot, weight: lb(105), reps: 6, now: noon + 9, timeZone: utc)
        #expect(training.lines(try find(training, 0))[0] == .init(weight: lb(105), reps: 6, done: true))
        #expect(place(training) == "1s1")
        #expect(training.session?.rest == rest)
        let sent = try #require(training.watch.waiting.last)
        #expect(sent.kind == .set && sent.name == "Teapot row")
        #expect(sent.key?.slot == 0 && sent.key?.set == 0 && sent.key?.exercise == "x0")
        #expect(sent.weight == lb(105) && sent.reps == 6)
        // The rest screen's line is still the set just logged.
        #expect(training.restedSet?.step == .init(slot: 1, index: 0))
    }
}

@Test func undoingASetOfAnotherExerciseLeavesHimAndTheRest() throws {
    try withSetsInTwo { training, rest in
        try training.untick(teapot, now: noon + 9, timeZone: utc)
        #expect(training.lines(try find(training, 0))[0] == .init(weight: lb(100), reps: 8, done: false))
        #expect(place(training) == "1s1")
        #expect(training.session?.rest == rest)
        let sent = try #require(training.watch.waiting.last)
        #expect(sent.kind == .unset)
        #expect(sent.key?.slot == 0 && sent.key?.set == 0 && sent.key?.exercise == "x0")
        // It comes up again after the others.
        try tick(training)
        #expect(place(training) == "2s0")
        try tick(training)
        #expect(place(training) == "0s0")
    }
}

@Test func theRestedSetSaysWhatWasLoggedAlsoAfterAChange() throws {
    try withSetsInTwo { training, rest in
        #expect(training.restedSet?.amount == "100 lb × 8")
        let step = try #require(training.restedSet?.step)
        try training.change(step, weight: lb(95), reps: 7, now: noon + 9, timeZone: utc)
        #expect(training.restedSet?.amount == "95 lb × 7")
        #expect(training.session?.rest == rest)
        #expect(place(training) == "1s1")
    }
}

@Test func undoingAnEarlierSetOfTheExerciseHeIsOnGoesBackToIt() throws {
    try withWorkout { training in
        try press(training, .skipWarmup, 0)
        try tick(training)
        training.endRest()
        #expect(place(training) == "0s1")
        try training.untick(teapot, now: noon + 9, timeZone: utc)
        #expect(place(training) == "0s0")
    }
}

@Test func twoUndosInTheExerciseHeIsOnLeaveHimOnTheFirstSetToDo() throws {
    try withWorkout(teapotSets: 3) { training in
        try press(training, .skipWarmup, 0)
        try tick(training)
        try tick(training)
        #expect(place(training) == "0s2")
        try training.untick(teapot, now: noon + 9, timeZone: utc)
        try training.untick(.init(slot: 0, index: 1), now: noon + 10, timeZone: utc)
        #expect(place(training) == "0s0")
        try tick(training)
        #expect(place(training) == "0s1")
    }
}

@Test func undoingTheSetJustLoggedGoesBackToItAlsoAcrossExercises() throws {
    try withWorkout { training in
        try press(training, .goTo, 2)
        try tick(training)
        // The only set of that exercise: the rest runs, and he is on another one.
        #expect(place(training) == "0w0")
        let rest = try #require(training.session?.rest)
        let step = try #require(training.restedSet?.step)
        try training.untick(step, now: noon + 9, timeZone: utc)
        #expect(place(training) == "2s0")
        #expect(training.session?.rest == rest)
        #expect(training.restedSet == nil)
        #expect(training.nextWords?.name == "set 1")
    }
}

@Test func undoingTheSetOfAnExerciseSkippedSinceLeavesHim() throws {
    try withSetsInTwo { training, rest in
        try press(training, .skip, 1)
        #expect(place(training) == "2s0")
        try training.untick(.init(slot: 1, index: 0), now: noon + 9, timeZone: utc)
        #expect(place(training) == "2s0")
        #expect(training.session?.rest == rest)
    }
}

@Test func undoingWithNoSetOnScreenGoesToIt() throws {
    try withWorkout { training in
        try press(training, .skip, 1)
        try press(training, .skipWarmup, 0)
        while training.session?.place != nil { try tick(training) }
        try training.untick(teapot, now: noon + 9, timeZone: utc)
        #expect(place(training) == "0s0")
    }
}

@Test func theRestAfterAWarmupOffersToChangeIt() throws {
    try withWorkout { training in
        try tick(training)
        #expect(training.restedSet?.step == WorkoutStep(slot: 0, index: 0, warmup: true))
        #expect(training.restedSet?.amount == "50 lb × 8")
    }
}
