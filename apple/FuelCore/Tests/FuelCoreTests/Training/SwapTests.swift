import Foundation
import Testing

@testable import FuelCore

// Swapping an exercise on the watch: docs/watch-flows.md, flow 5, and docs/watch-sync.md. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

/// A pound in kg, so that the lines below read in whole numbers.
private func lb(_ pounds: Double) -> Double { LoadText.kg(shown: pounds, unit: "lb") }

private func fixtureData(_ name: String) throws -> Data {
    let url = try #require(Bundle.module.url(forResource: name, withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func choice(
    _ id: String, _ name: String, last: (weight: Double, reps: Double)? = nil, warmups: Int = 0, original: Bool? = nil
) -> Pack.Choice {
    let load = Pack.Exercise.Load(weight: last.map { lb($0.weight) }, reps: last?.reps)
    return Pack.Choice(
        exercise: id, name: name, rest: 90, step: lb(5), cue: "", last: last.map { "Last time: \($0.weight)" } ?? "",
        target: "Target: made up.", lastSets: last == nil ? [] : [load, load],
        rows: Array(repeating: .init(weight: load.weight, reps: load.reps, done: false), count: 2),
        warmups: (0..<warmups).map { _ in .init(percent: 50, reps: "8", weight: lb(50), done: false) },
        original: original)
}

private let machine = choice("machine", "Machine press", last: (120, 12))
private let barbell = choice("barbell", "Barbell press", last: (135, 8), warmups: 1)
private let fly = choice("fly", "Low fly")

/// "Incline press" with three things to swap to, "Mop fly" with none from the iPhone, and one that shares "fly".
private func madePack() throws -> Pack {
    var pack = try JSONDecoder().decode(Pack.self, from: fixtureData("pack"))
    (pack.added, pack.unit) = ([], "lb")
    let press = try #require(pack.program?.days[0].exercises[0])
    func exercise(_ slot: Int, _ id: String, _ name: String, swaps: [Pack.Choice]?) -> Pack.Exercise {
        var made = press
        (made.slot, made.exercise, made.name, made.sets, made.superset) = (slot, id, name, 2, "")
        (made.rest, made.step, made.skipped, made.swaps, made.swapped) = (90, lb(5), false, swaps, nil)
        made.rows = Array(repeating: .init(weight: lb(50), reps: 10, done: false), count: 2)
        (made.warmups, made.last, made.lastSets) = ([], "Last time: 50", [.init(weight: lb(50), reps: 10)])
        return made
    }
    for index in pack.program!.days.indices where pack.program!.days[index].day == 0 {
        pack.program!.days[index].exercises = [
            exercise(0, "incline", "Incline press", swaps: [machine, barbell, fly]),
            exercise(1, "mop", "Mop fly", swaps: nil),
            exercise(2, "broom", "Broom raise", swaps: [fly]),
        ]
    }
    return pack
}

private final class Bench {
    let folder: URL
    var watch: WatchStore
    var training: WorkoutStore

    init(_ folder: URL) throws {
        self.folder = folder
        watch = try WatchStore(folder: folder, now: noon)
        training = WorkoutStore(watch: watch, folder: folder)
    }

    func restart() throws {
        watch = try WatchStore(folder: folder, now: noon)
        training = WorkoutStore(watch: watch, folder: folder)
    }

    func give(_ pack: Pack) throws {
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
        training.packChanged(now: noon, timeZone: utc)
    }

    func start(at seconds: Double = 0) throws {
        training.open(try #require(watch.nextWorkout))
        training.start(now: noon + seconds)
    }

    func tick(at seconds: Double = 1) throws {
        let step = try #require(training.session?.place)
        let dials = try #require(training.dials(step))
        try training.tick(
            step, weight: dials.weight.start.map { LoadText.kg(shown: $0, unit: "lb") }, reps: dials.reps.start,
            now: noon + seconds, timeZone: utc)
    }

    func swap(_ slot: Int, _ id: String, at seconds: Double = 0) throws {
        try training.swap(slot, to: id, now: noon + seconds, timeZone: utc)
    }

    func exercise(_ slot: Int) throws -> Pack.Exercise { try #require(training.workout?.exercise(slot)) }
    func buttons(_ slot: Int) throws -> [OverviewButton] { training.buttons(try exercise(slot)) }
    func offered(_ slot: Int) -> [String] { training.choices(slot).map(\.exercise) }

    var place: String {
        guard let step = training.session?.place else { return "end" }
        return "\(step.slot)\(step.warmup ? "w" : "s")\(step.index)"
    }
}

private func withBench(_ pack: Pack? = nil, _ body: (Bench) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let bench = try Bench(folder)
    try bench.give(pack ?? madePack())
    try bench.start()
    try body(bench)
}

/// What the phone would send once it has added everything waiting and slot 0 holds `choice`.
private func followed(_ bench: Bench, _ choice: Pack.Choice, done: Int, before: String? = nil) throws -> Pack {
    var pack = try madePack()
    pack.added = bench.watch.waiting.map(\.id)
    var slot = pack.program!.days[0].exercises[0]
    var original = slot.choice(original: true)
    original.lastSets = slot.lastSets
    slot = slot.holding(choice)
    slot.before = before
    for index in 0..<done { slot.rows[index].done = true }
    slot.swaps = [original] + slot.swaps!.filter { $0.exercise != choice.exercise }
    pack.program!.days[0].exercises[0] = slot
    return pack
}

// MARK: The field in the pack

@Test func aPackWithSwapChoicesReadsThem() throws {
    let pack = try JSONDecoder().decode(Pack.self, from: fixtureData("pack"))
    let press = try #require(pack.program?.days[0].exercises[0])
    #expect(press.swaps?.map(\.exercise) == ["alt:mop-twirl"])
    #expect(press.swaps?.first?.rows.count == 3)
    #expect(press.swapped == nil)
}

/// An older iPhone app sends neither field.
@Test func aPackWithoutSwapChoicesReadsAsBeforeAndOffersNoSwap() throws {
    let older = try Wire.withoutSwaps(fixtureData("pack"))
    var pack = try JSONDecoder().decode(Pack.self, from: older)
    #expect(pack.program?.days.flatMap(\.exercises).allSatisfy { $0.swaps == nil && $0.swapped == nil } == true)
    pack.added = []
    for index in pack.program!.days[0].exercises.indices {
        for row in pack.program!.days[0].exercises[index].rows.indices {
            pack.program!.days[0].exercises[index].rows[row].done = false
        }
    }
    try withBench(pack) { bench in
        for exercise in pack.program!.days[0].exercises {
            let buttons = try bench.buttons(exercise.slot)
            #expect(!buttons.contains(.swap))
            #expect(bench.offered(exercise.slot) == [])
        }
    }
}

/// An older watch app reads the new pack: the version is the same, and fields it does not know are passed over.
@Test func anOlderWatchReadsAPackWithSwapChoices() throws {
    struct Older: Decodable {
        struct Program: Decodable { let days: [Day] }
        struct Day: Decodable { let exercises: [Exercise] }
        struct Exercise: Decodable {
            let slot, sets: Int
            let exercise, name: String
            let rows: [Pack.Exercise.Row]
        }
        let version: Int
        let program: Program
    }
    let older = try JSONDecoder().decode(Older.self, from: fixtureData("pack"))
    #expect(older.version == Wire.packVersion)
    #expect(Wire.packVersion == 1)
    #expect(older.program.days[0].exercises.map(\.exercise) == ["wobble-press", "teapot-row"])
}

@Test func aPackTheSystemRefusesCanGoWithoutItsSwaps() throws {
    var full = try madePack()
    full.added = ["a"]
    let data = try JSONEncoder().encode(full)
    let bare = try JSONDecoder().decode(Pack.self, from: Wire.withoutSwaps(data))
    for index in full.program!.days.indices {
        for slot in full.program!.days[index].exercises.indices {
            full.program!.days[index].exercises[slot].swaps = nil
        }
    }
    #expect(bare == full)
}

// MARK: The button and the list

@Test func swapStandsBesideSkipWhileNoWorkingSetIsDone() throws {
    try withBench { bench in
        #expect(try bench.buttons(0) == [.swap, .skip])
        #expect(try bench.buttons(1) == [.goTo, .skip])  // no list from the iPhone
        #expect(try bench.buttons(2) == [.goTo, .swap, .skip])
        try bench.tick()
        #expect(try bench.buttons(0) == [.skip])
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        #expect(try bench.buttons(0) == [.swap, .skip])
        try bench.training.skip(2, now: noon + 10, timeZone: utc)
        #expect(try bench.buttons(2) == [.undoSkip])
    }
}

@Test func eachChoiceSaysItsLastWeightAndRepsOrNotDoneYet() throws {
    try withBench { bench in
        let choices = bench.training.choices(0)
        #expect(choices.map(\.name) == ["Machine press", "Barbell press", "Low fly"])
        #expect(choices.map { bench.training.lastWords($0) } == ["Last 120 lb × 12", "Last 135 lb × 8", "Not done yet"])
    }
}

@Test func openingTheListChangesNothing() throws {
    try withBench { bench in
        let before = bench.training.session
        try bench.training.press(.swap, slot: 0, now: noon, timeZone: utc)
        _ = bench.training.choices(0)
        #expect(bench.training.session == before)
        #expect(bench.watch.waiting.isEmpty)
    }
}

// MARK: A swap

@Test func aSwapShowsTheChoiceWithItsOwnLastNumbers() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        let now = try bench.exercise(0)
        #expect(now.name == "Machine press")
        #expect(now.swapped == true)
        #expect(bench.place == "0s0")
        let dials = try #require(bench.training.dials(.init(slot: 0, index: 0)))
        #expect(dials.weight.start == 120 && dials.reps.start == 12)
        #expect(bench.watch.waiting.isEmpty)  // there is no entry for a swap
        #expect(bench.training.count == (0, 6))
    }
}

@Test func swappingAnotherExerciseMovesHimThereAndEndsTheRest() throws {
    try withBench { bench in
        try bench.training.press(.goTo, slot: 1, now: noon, timeZone: utc)
        try bench.tick()
        #expect(bench.training.session?.rest != nil)
        try bench.swap(0, "barbell")
        #expect(bench.place == "0w0")  // its warm-up first
        #expect(bench.training.session?.rest == nil)
    }
}

@Test func swapAgainOffersTheOriginalFirst() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        #expect(bench.offered(0) == ["incline", "barbell", "fly"])
        #expect(bench.training.lastWords(bench.training.choices(0)[0]) == "Last 50 lb × 10")
        try bench.swap(0, "barbell")
        #expect(bench.offered(0) == ["incline", "machine", "fly"])
        try bench.swap(0, "incline")
        let back = try bench.exercise(0)
        #expect(back.name == "Incline press" && back.swapped == nil)
        #expect(bench.offered(0) == ["machine", "barbell", "fly"])
    }
}

@Test func anExerciseAnotherSlotHoldsIsNotOffered() throws {
    try withBench { bench in
        try bench.swap(2, "fly")
        #expect(bench.offered(0) == ["machine", "barbell"])
    }
}

@Test func theSetsUntickedBeforeASwapLoseTheirNumbersOnThePhone() throws {
    try withBench { bench in
        try bench.tick()
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        let made = try #require(bench.watch.waiting.first { $0.kind == .set })
        try bench.swap(0, "machine", at: 10)
        #expect(bench.watch.waiting.filter { $0.kind == .undo }.map(\.of) == [made.id])
        // Also back on the original, nothing of it shows as done, and nothing is left for Don't save to take back.
        try bench.swap(0, "incline", at: 11)
        #expect(try bench.training.lines(bench.exercise(0)).allSatisfy { !$0.done })
        #expect(bench.training.takeBackCount == 0)
    }
}

// MARK: With the iPhone away, and after it is back

@Test func aSwapAndItsSetsStayThroughARestart() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.restart()
        #expect(try bench.exercise(0).name == "Machine press")
        try bench.tick()
        try bench.restart()
        #expect(try bench.training.lines(bench.exercise(0)).map(\.done) == [true, false])
        let sent = try #require(bench.watch.waiting.last)
        #expect(sent.kind == .set && sent.name == "Machine press")
        #expect(sent.key?.slot == 0 && sent.key?.set == 0 && sent.key?.exercise == "machine")
        #expect(sent.weight == lb(120) && sent.reps == 12)
        #expect(try bench.buttons(0) == [.skip])
    }
}

/// A newer pack from a phone that was not told yet, such as after a meal was logged on it.
@Test func aPackWithoutTheSwapLeavesItInPlace() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.give(madePack())
        #expect(try bench.exercise(0).name == "Machine press")
        try bench.tick()
        try bench.give(madePack())
        #expect(try bench.exercise(0).name == "Machine press")
        #expect(bench.training.count == (1, 6))
    }
}

@Test func onceThePhoneHasTheSetsNoneIsLostOrDouble() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        let pack = try followed(bench, machine, done: 1)
        try bench.give(pack)
        #expect(bench.watch.waiting.isEmpty)
        #expect(bench.training.session?.swaps?.isEmpty == true)
        let now = try bench.exercise(0)
        #expect(now.name == "Machine press" && now.swapped == true)
        #expect(bench.training.lines(now).map(\.done) == [true, false])
        #expect(bench.training.count == (1, 6))
        #expect(bench.place == "0s1")
        // Undone here afterwards: the phone's list brings the original first.
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        #expect(bench.offered(0).first == "incline")
    }
}

/// He changes it back on the phone after the phone had a set of the new one: the phone's choice stands.
@Test func thePhoneSwappingBackAfterItHadTheSetsIsFollowed() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        var pack = try madePack()
        pack.added = bench.watch.waiting.map(\.id)
        try bench.give(pack)
        #expect(try bench.exercise(0).name == "Incline press")
    }
}

@Test func aSwapOnThePhoneBeforeAnySetWins() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.give(followed(bench, barbell, done: 0))
        #expect(try bench.exercise(0).name == "Barbell press")
    }
}

/// He logged one, unticked it and swapped, while the phone was still adding it.
@Test func aLatePackWithASetHeTookBackKeepsTheSwap() throws {
    try withBench { bench in
        try bench.tick()
        var late = try madePack()
        late.added = bench.watch.waiting.map(\.id)
        late.program!.days[0].exercises[0].rows[0].done = true
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "machine", at: 10)
        try bench.give(late)
        #expect(try bench.exercise(0).name == "Machine press")
        #expect(try bench.training.lines(bench.exercise(0)).allSatisfy { !$0.done })
    }
}

/// The same with a second swap: the late pack shows the exercise he swapped out.
@Test func aPackThatShowsAnExerciseHeSwappedOutKeepsTheNewerSwap() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        let late = try followed(bench, machine, done: 1)
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "barbell", at: 10)
        try bench.give(late)
        #expect(try bench.exercise(0).name == "Barbell press")
    }
}

/// The phone had a set of the first swap. He takes it back and swaps again, and the phone puts the slot back.
@Test func thePhonePuttingTheSlotBackKeepsTheNewerSwap() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        try bench.give(followed(bench, machine, done: 1, before: "incline"))
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "barbell", at: 10)
        var back = try madePack()
        back.added = bench.watch.waiting.map(\.id)
        try bench.give(back)
        #expect(try bench.exercise(0).name == "Barbell press")
    }
}

/// The same when he had swapped on the phone first: the phone puts that exercise back, not the programmed one.
@Test func thePhonePuttingItsOwnSwapBackKeepsTheNewerSwap() throws {
    try withBench { bench in
        try bench.give(followed(bench, barbell, done: 0))
        try bench.swap(0, "machine", at: 1)
        bench.training.skipWarmup(0)
        try bench.tick(at: 2)
        try bench.give(followed(bench, machine, done: 1, before: "barbell"))
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "fly", at: 10)
        try bench.give(followed(bench, barbell, done: 0))
        #expect(try bench.exercise(0).name == "Low fly")
    }
}

/// He swaps away and back again while the iPhone still shows that exercise and has not had the undo.
@Test func swappingBackBeforeThePhoneHasTheUndoKeepsThatPick() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        try bench.give(followed(bench, machine, done: 1, before: "incline"))
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "barbell", at: 10)
        try bench.swap(0, "machine", at: 11)
        var late = try followed(bench, machine, done: 0, before: "incline")
        late.added = []
        try bench.give(late)
        #expect(try bench.exercise(0).name == "Machine press")
        var back = try madePack()
        back.added = bench.watch.waiting.map(\.id)
        try bench.give(back)
        #expect(try bench.exercise(0).name == "Machine press")
    }
}

@Test func aSetTickedOnThePhoneBeforeAnySetOfTheNewOneWins() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        var pack = try madePack()
        pack.program!.days[0].exercises[0].rows[0].done = true
        try bench.give(pack)
        #expect(try bench.exercise(0).name == "Incline press")
        #expect(bench.training.count == (1, 6))
    }
}

@Test func afterTheWorkoutTheWaitingSetsStillShowUnderTheNewExercise() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        bench.training.end()
        let day = try #require(bench.training.days.first)
        #expect(day.exercises[0].name == "Machine press")
        #expect(bench.watch.done(day.exercises[0], in: day) == [0])
        bench.training.open(day)
        bench.training.start(now: noon + 20)
        #expect(try bench.training.lines(bench.exercise(0)).map(\.done) == [true, false])
        #expect(bench.place == "0s1")
    }
}

/// Swaps to "Barbell press", which has a warm-up the original does not, logs one set, and ends the workout with
/// the iPhone away. Then opens it again.
private func reopenedAfterASwap(_ bench: Bench) throws {
    try bench.swap(0, "barbell")
    bench.training.skipWarmup(0)
    try bench.tick()
    bench.training.end()
    // After the set, so that it does not count as made since this Start.
    try bench.start(at: 5)
}

@Test func undoingTheOnlySetInAReopenedWorkoutKeepsTheSwap() throws {
    try withBench { bench in
        try reopenedAfterASwap(bench)
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        #expect(try bench.exercise(0).name == "Barbell press")
        let step = try #require(bench.training.session?.place)
        #expect(bench.training.dials(step) != nil)  // a real set, so the screen is not blank
        #expect(bench.training.days.first?.exercises[0].name == "Barbell press")
        try bench.restart()
        #expect(try bench.exercise(0).name == "Barbell press")
    }
}

@Test func swappingBackInAReopenedWorkoutTakesTheEarlierSetBack() throws {
    try withBench { bench in
        try reopenedAfterASwap(bench)
        let made = try #require(bench.watch.waiting.first { $0.kind == .set })
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 9, timeZone: utc)
        try bench.swap(0, "incline", at: 10)
        #expect(try bench.exercise(0).name == "Incline press")
        #expect(bench.watch.waiting.filter { $0.kind == .undo }.map(\.of) == [made.id])
    }
}

/// The set done on the iPhone was taken back here, so it does not hold the slot.
@Test func aSwapAfterUntickingAPhoneSetStillShowsAfterTheWorkout() throws {
    var pack = try madePack()
    pack.program!.days[0].exercises[0].rows[0].done = true
    try withBench(pack) { bench in
        try bench.training.untick(.init(slot: 0, index: 0), now: noon + 1, timeZone: utc)
        try bench.swap(0, "machine", at: 2)
        try bench.tick(at: 3)
        bench.training.end()
        #expect(bench.training.days.first?.exercises[0].name == "Machine press")
    }
}

@Test func dontSaveTakesBackTheSetsLoggedAfterASwap() throws {
    try withBench { bench in
        try bench.swap(0, "machine")
        try bench.tick()
        #expect(bench.training.takeBackCount == 1)
        let made = try #require(bench.watch.waiting.last)
        try bench.training.discard(now: noon + 30, timeZone: utc)
        #expect(bench.watch.waiting.last?.of == made.id)
        #expect(bench.training.days.first?.exercises[0].name == "Incline press")
    }
}

/// The fixture that `test/data.test.mjs` adds to the page, to show the phone puts the set under the new exercise.
/// `UPDATE_FIXTURES=1 swift test` writes it again.
@Test func aSetLoggedAfterASwapGoesToThePhoneAsTheFixtureHasIt() throws {
    var pack = try JSONDecoder().decode(Pack.self, from: fixtureData("pack"))
    pack.added = []
    pack.program!.days[0].exercises[0].rows[0].done = false
    try withBench(pack) { bench in
        try bench.swap(0, "alt:mop-twirl")
        if bench.training.session?.place?.warmup == true { bench.training.skipWarmup(0) }
        try bench.training.tick(
            try #require(bench.training.session?.place), weight: 20, reps: 10, now: noon, timeZone: utc)
        var sent = try #require(bench.watch.waiting.last)
        #expect(sent.key?.exercise == "alt:mop-twirl")
        sent.id = "swapset1"
        let data = try sent.data()
        if ProcessInfo.processInfo.environment["UPDATE_FIXTURES"] != nil {
            let file = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
                .appending(path: "Fixtures/swap-entry.json")
            try (data + Data("\n".utf8)).write(to: file)
        }
        let kept = try JSONDecoder().decode(Entry.self, from: fixtureData("swap-entry"))
        #expect(sent == kept)
    }
}
