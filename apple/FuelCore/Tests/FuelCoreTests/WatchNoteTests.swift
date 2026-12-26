import Foundation
import Testing

@testable import FuelCore

// Sergio's note and today's Load aim on the watch: docs/watch-sync.md, "Your note in the pack" and "Today's Load aim
// in the pack". Each is tested present, missing and from an older version. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01, the day the fixture pack is about.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let note = "Elbows in. Seat at 4."

private func fixtureData() throws -> Data {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func fixture() throws -> Pack { try JSONDecoder().decode(Pack.self, from: fixtureData()) }

private func press(_ pack: Pack) throws -> Pack.Exercise { try #require(pack.program?.days[0].exercises[0]) }

/// The pack as an iPhone app from before the note wrote it.
private func withoutNotes(_ data: Data) throws -> Data {
    func strip(_ value: Any) -> Any {
        if let object = value as? [String: Any] { return object.filter { $0.key != "myNote" }.mapValues(strip) }
        if let list = value as? [Any] { return list.map(strip) }
        return value
    }
    return try JSONSerialization.data(withJSONObject: strip(JSONSerialization.jsonObject(with: data)))
}

private func withStore(_ pack: Pack, _ body: (WatchStore, WorkoutStore, URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let watch = try WatchStore(folder: folder, now: noon)
    try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
    let training = WorkoutStore(watch: watch, folder: folder)
    training.open(try #require(watch.nextWorkout))
    training.start(now: noon)
    try body(watch, training, folder)
}

@Suite struct YourNoteTests {
    @Test func thePageSendsTheNoteBesideTheProgramsOwnWords() throws {
        let exercise = try press(fixture())
        #expect(exercise.myNote == note)
        #expect(exercise.yourNote == note && exercise.yourNoteLine == note)
        #expect(exercise.note != note)
        // The version does not go up: an older watch passes over the field.
        #expect(try fixture().version == Wire.packVersion)
    }

    @Test func anExerciseWithNoNoteShowsNothing() throws {
        let pack = try fixture()
        let second = try #require(pack.program?.days[0].exercises[1])
        #expect(second.myNote == nil && second.yourNote == nil && second.yourNoteLine == nil)
        var blank = second
        blank.myNote = " \n "
        #expect(blank.yourNote == nil && blank.yourNoteLine == nil)
    }

    @Test func aNoteOfSeveralLinesIsOneLineOnTheSetScreenAndWholeWhenOpened() throws {
        var exercise = try press(fixture())
        exercise.myNote = "  Elbows in.\nSeat at 4.\r\n\nSlow on the way down.  "
        #expect(exercise.yourNote == "Elbows in.\nSeat at 4.\r\n\nSlow on the way down.")
        #expect(exercise.yourNoteLine == "Elbows in. Seat at 4. Slow on the way down.")
    }

    @Test func aPackFromAnOlderPhoneStillReadsAndShowsNoNote() throws {
        let old = try JSONDecoder().decode(Pack.self, from: withoutNotes(fixtureData()))
        #expect(try press(old).yourNote == nil)
        var new = try fixture()
        new.program?.days.indices.forEach { day in
            new.program?.days[day].exercises.indices.forEach { new.program?.days[day].exercises[$0].myNote = nil }
        }
        #expect(old == new)
    }

    @Test func aWorkoutKeptByTheOlderWatchAppStillOpensAndTakesTheNoteFromTheNextPack() throws {
        let old = try JSONDecoder().decode(Pack.self, from: withoutNotes(fixtureData()))
        try withStore(old) { watch, training, folder in
            #expect(try #require(training.workout?.exercises.first).yourNote == nil)
            // What is on disk has no field, as the older app wrote it.
            let kept = try Data(contentsOf: folder.appending(path: WorkoutStore.file))
            #expect(!String(decoding: kept, as: UTF8.self).contains("myNote"))
            let again = WorkoutStore(watch: watch, folder: folder)
            #expect(again.session?.start != nil)
            try watch.receive(.pack(fixtureData()), now: noon)
            again.packChanged(now: noon, timeZone: utc)
            #expect(try #require(again.workout?.exercises.first).yourNote == note)
        }
    }

    @Test func aSwapShowsTheNoteOfTheExerciseInTheSlot() throws {
        var pack = try fixture()
        (pack.added, pack.program!.days[0].exercises[0].swaps![0].myNote) = ([], "Wide grip.")
        for index in pack.program!.days[0].exercises[0].rows.indices {
            pack.program!.days[0].exercises[0].rows[index].done = false
        }
        try withStore(pack) { _, training, _ in
            let slot = try press(pack).slot
            func shown() throws -> String? { try #require(training.workout?.exercise(slot)).yourNote }
            #expect(try shown() == note)
            try training.swap(slot, to: "alt:mop-twirl", now: noon, timeZone: utc)
            #expect(try shown() == "Wide grip.")
            // Back to the programmed one, with its own note.
            try training.swap(slot, to: "wobble-press", now: noon, timeZone: utc)
            #expect(try shown() == note)
        }
    }
}

@Suite struct LoadAimTests {
    private func body(from: Double?, to: Double?, load: Double? = 1.2, top: Double? = 21, day: String = today) -> PackBody {
        var body = PackBody(day: day)
        body.ready = .init(day: day, value: 72, band: "Go", from: from, to: to)
        body.load = load.map { .init(day: day, value: $0) }
        body.loadTop = top
        return body
    }

    private func face(_ body: PackBody?) -> BodyFace { BodyFace(body, at: noon, timeZone: utc) }

    @Test func todaysAimIsABracketAndWords() {
        let face = face(body(from: 6, to: 8))
        #expect(face.aim == .init("Aim", "6 to 8"))
        #expect(abs(face.loadAim!.lowerBound - 6 / 21) < 0.001 && abs(face.loadAim!.upperBound - 8 / 21) < 0.001)
        #expect(self.face(body(from: 11.5, to: 14.5, load: 12.6)).aim == .init("Aim", "11.5 to 14.5"))
    }

    @Test func aRangeWithNoLowEndStartsAtNothing() {
        for from in [0, nil] as [Double?] {
            let face = face(body(from: from, to: 8))
            #expect(face.aim == .init("Aim", "under 8") && face.loadAim?.lowerBound == 0)
        }
    }

    @Test func noAimMeansNoBracketAndNoWordsForIt() {
        var noReady = body(from: 6, to: 8)
        noReady.ready = nil
        let off = body(from: 6, to: 8).withoutScores
        for without in [noReady, off] {
            let face = face(without)
            #expect(face.loadAim == nil && face.aim == nil)
        }
        // A Go day has no block to say that there is no range, so the line under the drawings does.
        let go = face(body(from: nil, to: nil))
        #expect(go.loadAim == nil && go.aim == .init("No Load range yet", nil) && go.screenBlock == nil)
        var easy = body(from: nil, to: nil)
        easy.ready?.band = "Ease off"
        #expect(face(easy).aim == nil)
        #expect(face(easy).screenBlock == .init(title: "Ease off", line: "No Load range yet"))
    }

    @Test func yesterdaysAimAndLoadAreNotSaidAsTodays() {
        let face = face(body(from: 6, to: 8, day: "2029-12-31"))
        #expect(face.loadAim == nil && face.aim == nil)
        #expect(face.load.text == "1.2" && face.load.old)
    }

    @Test func todaysAimStandsWithNoLoadOfToday() {
        var morning = body(from: 6, to: 8)
        morning.load = .init(day: "2029-12-31", value: 14.2)
        let face = face(morning)
        #expect(face.load.old && face.aim == .init("Aim", "6 to 8") && face.loadAim != nil)
    }

    @Test func aPackFromAnOlderPhoneStillShowsItsAim() throws {
        // Before Load ran to 21 the pack named no top, and its Load and range ran to 10.
        let older = face(body(from: 6, to: 8, top: nil))
        #expect(older.aim == .init("Aim", "6 to 8") && abs(older.loadAim!.upperBound - 0.8) < 0.001)
        // And before Body, there was none at all.
        #expect(try fixture().body == nil)
        let none = face(nil)
        #expect(none.loadAim == nil && none.aim == nil)
    }
}
