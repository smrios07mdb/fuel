import Foundation
import Testing

@testable import FuelCore

// A warm-up set ticked or changed on the watch: kept, sent to the phone, and never a working set. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)

private func lb(_ value: Double) -> Double { LoadText.kg(shown: value, unit: "lb") }
private func warm(_ index: Int, slot: Int = 0) -> WorkoutStep { .init(slot: slot, index: index, warmup: true) }

private final class Bench {
    let folder: URL
    var pack: Pack
    var watch: WatchStore
    var training: WorkoutStore

    /// The first exercise has 2 warm-ups, at 50 lb for 8 and "8-10" reps, and 2 working sets at 100 lb.
    init(_ folder: URL) throws {
        self.folder = folder
        let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
        pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
        pack.added = []
        pack.program?.days[0].exercises[0].warmups = ["8", "8-10"].map {
            .init(percent: 50, reps: $0, weight: lb(50), done: false)
        }
        pack.program?.days[0].exercises[0].rows = Array(
            repeating: .init(weight: lb(100), reps: 8, done: false), count: 2)
        watch = try WatchStore(folder: folder, now: noon)
        training = WorkoutStore(watch: watch, folder: folder)
        try give()
        training.open(try #require(watch.nextWorkout))
    }

    func restart() throws {
        watch = try WatchStore(folder: folder, now: noon)
        training = WorkoutStore(watch: watch, folder: folder)
    }

    func give() throws {
        try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
        training.packChanged(now: noon, timeZone: utc)
    }

    func tick(_ step: WorkoutStep, _ weight: Double? = nil, _ reps: Double? = nil, at: Double = 0) throws {
        try training.tick(step, weight: weight, reps: reps, now: noon + at, timeZone: utc)
    }

    func change(_ step: WorkoutStep, _ weight: Double? = nil, _ reps: Double? = nil, at: Double) throws {
        try training.change(step, weight: weight, reps: reps, now: noon + at, timeZone: utc)
    }

    var exercise: Pack.Exercise { training.workout!.exercise(0)! }
    /// The warm-up rows of the opened exercise, a tick after the done ones.
    var rows: [String] {
        training.sets(exercise).filter { $0.number == nil }.map { $0.words!.text + ($0.done ? " ✓" : "") }
    }
    var sent: [Entry] { watch.waiting.filter { $0.kind == .warmup } }
}

private func withBench(_ body: (Bench) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(try Bench(folder))
}

@Test func aDialledWarmupIsKeptSentAndStillThereAfterARestart() throws {
    try withBench { bench in
        try bench.tick(warm(0), lb(60), 6)
        #expect(bench.rows == ["60 lb × 6 ✓", "50 lb × 8-10"])
        try bench.restart()
        #expect(bench.rows == ["60 lb × 6 ✓", "50 lb × 8-10"])
        #expect(bench.training.session?.place == warm(1))
        let entry = try #require(bench.sent.first)
        #expect(bench.sent.count == 1 && entry.version == 2 && entry.done == true)
        #expect(entry.weight == lb(60) && entry.reps == 6)
        #expect(entry.key?.warmup == 0 && entry.key?.set == nil && entry.key?.slot == 0)
    }
}

@Test func aWarmupLeftAsItWasSendsOnlyItsTick() throws {
    try withBench { bench in
        try bench.tick(warm(0))
        let entry = try #require(bench.sent.first)
        #expect(entry.done == true && entry.weight == nil && entry.reps == nil)
        // So the phone goes on working its weight out, and the watch shows what it says.
        bench.pack.program?.days[0].exercises[0].warmups[0].weight = lb(55)
        try bench.give()
        #expect(bench.rows[0] == "55 lb × 8 ✓")
    }
}

@Test func aDoneWarmupCanBeChangedAndTakenBack() throws {
    try withBench { bench in
        try bench.tick(warm(0), lb(60), at: 1)
        try bench.tick(warm(1), at: 2)
        #expect(bench.training.restedSet?.step == warm(1))
        try bench.change(warm(0), nil, 5, at: 3)
        #expect(bench.rows == ["60 lb × 5 ✓", "50 lb × 8-10 ✓"])
        #expect(bench.training.session?.place == .init(slot: 0, index: 0))
        // Saved with nothing turned: nothing is sent.
        try bench.change(warm(0), at: 4)
        #expect(bench.sent.count == 3)
        // Taken back: it is the one to do again, with its numbers. Also with the clock set back.
        try bench.training.untick(warm(0), now: noon - 60, timeZone: utc)
        #expect(bench.rows[0] == "60 lb × 5")
        #expect(bench.training.session?.place == warm(0))
        let own = bench.sent.filter { $0.key?.warmup == 0 }
        #expect(own.last?.done == false && own.map(\.at) == own.map(\.at).sorted() && Set(own.map(\.at)).count == 3)
    }
}

@Test func aWarmupTakenBackOnceASetIsDoneLeavesHimWhereHeIs() throws {
    try withBench { bench in
        try bench.tick(warm(0), at: 1)
        try bench.tick(warm(1), at: 2)
        try bench.tick(.init(slot: 0, index: 0), lb(100), 8, at: 3)
        try bench.training.untick(warm(1), now: noon + 4, timeZone: utc)
        #expect(bench.training.session?.place == .init(slot: 0, index: 1))
        #expect(bench.rows == ["50 lb × 8 ✓", "50 lb × 8-10"])
    }
}

@Test func aWarmupChangedOnThePhoneShowsOnTheWatch() throws {
    try withBench { bench in
        bench.pack.program?.days[0].exercises[0].warmups[0] = .init(percent: 50, reps: "5", weight: lb(65), done: true)
        try bench.give()
        #expect(bench.rows == ["65 lb × 5 ✓", "50 lb × 8-10"])
        #expect(bench.training.session?.place == warm(1))
        #expect(bench.training.dials(warm(0))?.weight.start == 65)
    }
}

@Test func onceThePhoneHasItThePackSpeaks() throws {
    try withBench { bench in
        try bench.tick(warm(0), lb(60), 6)
        bench.pack.added = bench.sent.map(\.id)
        bench.pack.program?.days[0].exercises[0].warmups[0] = .init(percent: 50, reps: "6", weight: lb(60), done: true)
        try bench.give()
        #expect(bench.sent.isEmpty && bench.rows[0] == "60 lb × 6 ✓")
        // Changed on the phone since.
        bench.pack.program?.days[0].exercises[0].warmups[0].weight = lb(70)
        try bench.give()
        #expect(bench.rows[0] == "70 lb × 6 ✓")
        // A pack that no longer holds the workout: the watch goes on with what it logged.
        bench.pack.program?.days.removeFirst()
        try bench.give()
        #expect(bench.rows[0] == "60 lb × 6 ✓")
    }
}

@Test func warmupsPassedOverAreNotDone() throws {
    try withBench { bench in
        try bench.tick(warm(0))
        bench.training.skipWarmup(0)
        #expect(bench.training.session?.place == .init(slot: 0, index: 0))
        #expect(bench.rows == ["50 lb × 8 ✓", "50 lb × 8-10"])
        #expect(bench.sent.count == 1)
    }
}

@Test func aWarmupIsNoWorkingSet() throws {
    try withBench { bench in
        let before = (bench.training.count.done, bench.training.lines(bench.exercise), bench.training.target(bench.exercise))
        try bench.tick(warm(0), lb(300), 20)
        try bench.tick(warm(1), lb(300), 20)
        #expect(bench.training.count.done == before.0 && bench.training.lines(bench.exercise) == before.1)
        #expect(bench.training.target(bench.exercise) == before.2)
        #expect(bench.watch.setsDone().isEmpty && bench.training.takeBackCount == 0)
        #expect(bench.training.session?.lastSet == nil)
    }
}

@Test func dontSaveTakesBackTheWarmupsOfThisSessionOnly() throws {
    try withBench { bench in
        bench.pack.program?.days[0].exercises[0].warmups[0].done = true
        try bench.give()
        bench.training.start(now: noon)
        try bench.change(warm(0), lb(60), at: 1)
        try bench.tick(warm(1), lb(65), at: 2)
        let mine = try #require(bench.sent.last)
        try bench.training.discard(now: noon + 9, timeZone: utc)
        #expect(bench.watch.waiting.compactMap(\.of) == [mine.id])
    }
}

/// What he dialled on a warm-up is lost with Don't save, so the screen asks first.
@Test func dontSaveAsksWhenOnlyWarmupsWereDone() throws {
    try withBench { bench in
        bench.training.start(now: noon)
        #expect(!bench.training.dontSaveAsks && bench.training.takeBackWarmups == 0)
        try bench.tick(warm(0), lb(60), 6, at: 1)
        #expect(bench.training.dontSaveAsks && bench.training.takeBackWarmups == 1)
        // The same one changed is still one. Unticked, it keeps its numbers.
        try bench.change(warm(0), lb(65), at: 2)
        try bench.training.untick(warm(0), now: noon + 3, timeZone: utc)
        #expect(bench.rows[0] == "65 lb × 6")
        #expect(bench.training.dontSaveAsks && bench.training.takeBackWarmups == 1)
        try bench.tick(warm(1), at: 4)
        #expect(bench.training.takeBackWarmups == 2 && bench.training.takeBackCount == 0)
        try bench.training.discard(now: noon + 9, timeZone: utc)
        #expect(bench.training.session == nil && bench.training.takeBackWarmups == 0)
    }
}

@Test func dontSaveDoesNotAskForWarmupsItLeaves() throws {
    try withBench { bench in
        bench.pack.program?.days[0].exercises[0].warmups[0].done = true
        try bench.give()
        bench.training.start(now: noon)
        bench.training.skipWarmup(0)
        #expect(!bench.training.dontSaveAsks && bench.training.takeBackWarmups == 0)
    }
}

@Test func aWorkoutFromAnOlderAppKeepsItsPlacePastItsWarmups() throws {
    try withBench { bench in
        bench.training.start(now: noon)
        // As that app kept a tick: in the workout's file, with no entry.
        let old = WorkoutStore.Warmup(step: warm(0), exercise: bench.exercise.exercise)
        bench.training.session?.warmups = [old]
        bench.training.go(toSlot: 0)
        try bench.restart()
        #expect(bench.training.session?.place == warm(1))
    }
}
