import Foundation
import Testing

@testable import FuelCore

// Which day is a training day when a workout runs past midnight and the iPhone is away. The phone dates a set by its
// workout (`tickSet` in `index.html`), and the watch must do the same for the sets that wait. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
private let first = "2030-01-01"
private let second = "2030-01-02"

/// The time on 2030-01-01, or later with an hour past 24. 24.5 is half past midnight on the 2nd.
private func at(_ hour: Double) -> Date {
    Date(timeIntervalSince1970: 1_893_456_000 + hour * 3600)
}

/// The pack as the phone made it on the evening of the 1st, before the workout: 2,900 on training days, 2,600 else.
private func madePack() throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.eaten = Pack.Macros()
    pack.targets.train = Pack.Macros(kcal: 2900, p: 190, c: 366, f: 75)
    pack.targets.rest = Pack.Macros(kcal: 2600, p: 190, c: 290, f: 75)
    pack.day = first
    pack.training = false
    pack.mark = nil
    return pack
}

private final class Watch {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    let store: WatchStore

    init() throws {
        store = try WatchStore(folder: folder, now: at(22))
        try give(madePack())
    }

    deinit { try? FileManager.default.removeItem(at: folder) }

    func give(_ pack: Pack) throws {
        try store.receive(.pack(JSONEncoder().encode(pack)), now: at(22))
    }

    /// A tick, or with `.unset` a tick taken back, of one set of the program's workout `workout`.
    @discardableResult
    func tick(
        _ set: Int, _ hour: Double, kind: Entry.Kind = .set, workout: Int = 0, timeZone: TimeZone = utc
    ) throws -> Entry {
        var entry = Entry(kind, at: at(hour), timeZone: timeZone)
        entry.key = Entry.Key(
            block: "made-up-a", cycle: 0, day: workout, slot: 0, set: set,
            exercise: workout == 0 ? "wobble-press" : "sofa-lift")
        try store.log(entry)
        return entry
    }

    func undo(_ entry: Entry, _ hour: Double) throws {
        var undo = Entry(.undo, at: at(hour), timeZone: utc)
        undo.of = entry.id
        try store.log(undo)
    }

    func skip(slot: Int, _ hour: Double) throws {
        var entry = Entry(.skip, at: at(hour), timeZone: utc)
        entry.key = Entry.Key(block: "made-up-a", cycle: 0, day: 0, slot: slot)
        try store.log(entry)
    }

    /// The calorie targets of the 1st and of the 2nd.
    var targets: [Double?] { [store.targets(on: first)?.kcal, store.targets(on: second)?.kcal] }
}

@Test func aWorkoutPastMidnightMakesOnlyItsFirstDayATrainingDay() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 23.75)
    let late = try watch.tick(2, 24.5)

    #expect(watch.targets == [2900, 2600])
    // The face asks the same, and the entry goes to the phone with the day it was ticked.
    #expect(FaceNumbers.timeline(folder: watch.folder, now: at(24.6), timeZone: utc)[0].kcal.text == 2600.formatted())
    #expect(late.day == second)
    #expect(watch.store.waiting.last?.day == second)
}

@Test func aSetThePhoneAlreadyHasStillDatesTheOnesAfterIt() throws {
    let watch = try Watch()
    let early = try watch.tick(0, 23)
    var pack = try madePack()
    (pack.added, pack.training) = ([early.id], true)
    try watch.give(pack)
    try watch.tick(1, 24.5)

    #expect(watch.store.waiting.count == 1)
    #expect(watch.targets == [2900, 2600])
}

@Test func aSetThePhoneNoLongerListsDatesNothing() throws {
    let watch = try Watch()
    let early = try watch.tick(0, 23)
    var pack = try madePack()
    pack.added = [early.id]
    try watch.give(pack)
    // Erased since: it is not listed, and not asked for again. The phone would date the next set by itself.
    pack.added = []
    pack.sendAgainFrom = early.at + 1
    try watch.give(pack)
    try watch.tick(1, 24.5)

    #expect(watch.targets == [2600, 2900])
}

@Test func eachSetWithinFourHoursOfTheOneBeforeStaysWithTheWorkout() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 27)  // 4 hours later, to the second
    try watch.tick(2, 30)  // 7 hours after the first, 3 after the last

    #expect(watch.targets == [2900, 2600])
}

@Test func aSetMoreThanFourHoursLaterCountsOnItsOwnDay() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 27.001)

    #expect(watch.targets == [2900, 2900])
}

@Test func aWorkoutThatStartsAfterMidnightIsOnItsOwnDay() throws {
    let watch = try Watch()
    try watch.tick(0, 24.25)
    try watch.tick(1, 24.5)

    #expect(watch.targets == [2600, 2900])
}

@Test func anotherWorkoutsSetDoesNotDateThisOne() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(0, 24.5, workout: 1)

    #expect(watch.targets == [2900, 2900])
}

@Test func anUntickAfterMidnightTakesBackOnlyItsOwnSet() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 24.25)
    try watch.tick(1, 24.3, kind: .unset)
    #expect(watch.targets == [2900, 2600])

    try watch.tick(0, 24.4, kind: .unset)
    #expect(watch.targets == [2600, 2600])
}

@Test func aLateSetKeepsItsDayWhenTheEarlierOneIsUnticked() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 24.25)
    try watch.tick(0, 24.5, kind: .unset)

    #expect(watch.targets == [2900, 2600])
}

@Test func aSetChangedAfterMidnightStaysOnlyWhileAnotherSetHoldsTheWorkout() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.tick(1, 23.5)
    try watch.tick(0, 24.25)  // sent again with new numbers
    #expect(watch.targets == [2900, 2600])

    // The only set of its workout: the phone dates it by the change, so the watch does too.
    let alone = try Watch()
    try alone.tick(0, 23)
    try alone.tick(0, 24.25)
    #expect(alone.targets == [2600, 2900])
}

@Test func aSetUndoneHereDatesNothing() throws {
    let watch = try Watch()
    let early = try watch.tick(0, 23)
    try watch.tick(1, 24.25)
    try watch.undo(early, 24.3)

    // The phone applies an undo before the sets that wait, so it never sees the first one.
    #expect(watch.targets == [2600, 2900])
}

@Test func aSkippedExerciseIsNoTick() throws {
    let watch = try Watch()
    try watch.tick(0, 23)
    try watch.skip(slot: 1, 24.25)
    #expect(watch.targets == [2900, 2600])

    // Nor does it carry the workout on: the next set is more than 4 hours after the last tick.
    try watch.skip(slot: 0, 26)
    try watch.tick(1, 28)
    #expect(watch.targets == [2900, 2900])
}

@Test func aClockSetBackDoesNotSplitTheWorkout() throws {
    let watch = try Watch()
    try watch.tick(0, 24.25)
    try watch.tick(1, 23.75)  // the clock now says 11.45 PM

    // As on the phone, the earlier time leads and the other follows it.
    #expect(watch.targets == [2900, 2600])
}

@Test func aFlightKeepsTheDayTheWorkoutStartedOn() throws {
    let east = try #require(TimeZone(secondsFromGMT: 3 * 3600))
    let west = try #require(TimeZone(secondsFromGMT: -3 * 3600))

    // 11 PM, then an hour later where it is already 3 AM of the 2nd.
    let flownEast = try Watch()
    try flownEast.tick(0, 23)
    try flownEast.tick(1, 24, timeZone: east)
    #expect(flownEast.targets == [2900, 2600])

    // Half past midnight, then an hour later where it is still 10.30 PM of the 1st.
    let flownWest = try Watch()
    try flownWest.tick(0, 24.5)
    try flownWest.tick(1, 25.5, timeZone: west)
    #expect(flownWest.targets == [2600, 2900])
}
