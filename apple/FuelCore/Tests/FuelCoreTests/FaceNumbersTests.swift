import Foundation
import Testing

@testable import FuelCore

// What the watch face part shows. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"

private let meal = Pack.Meal(
    name: "Made-up bowl",
    items: [Entry.Item(foodId: "madeup-bowl", name: "bowl", g: 300, kcal: 310, p: 24, c: 30, f: 8)])

private func pack(kcal: Double = 1960, protein: Double = 138) throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.eaten = Pack.Macros(kcal: kcal, p: protein, c: 0, f: 0)
    pack.targets.rest = Pack.Macros(kcal: 2600, p: 190, c: 290, f: 75)
    pack.training = false
    pack.mark = nil
    pack.program = nil
    return pack
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

private func store(_ folder: URL, _ pack: Pack) throws -> WatchStore {
    let watch = try WatchStore(folder: folder, now: noon)
    try watch.receive(.pack(JSONEncoder().encode(pack)), now: noon)
    return watch
}

private func face(_ folder: URL, at date: Date = noon) -> FaceNumbers {
    FaceNumbers.timeline(folder: folder, now: date, timeZone: utc)[0]
}

/// The Food tab's number, written as its violet block writes it.
private func foodTab(_ watch: WatchStore) throws -> String {
    let target = try #require(watch.targets(on: today))
    return Remaining(target: target.kcal, eaten: watch.eaten(on: today).kcal).amount.formatted()
}

@Test func theFaceShowsTheFoodTabsNumberBeforeAndAfterAMeal() throws {
    try withFolder { folder in
        let watch = try store(folder, pack())
        #expect(face(folder).kcal.text == "640")
        #expect(try face(folder).kcal.text == foodTab(watch))

        // It waits for the iPhone: only the watch's own files hold it.
        let entry = Entry.meal(meal, saved: true, at: noon, timeZone: utc)
        try watch.log(entry)
        #expect(watch.waiting.count == 1)
        #expect(face(folder).kcal.text == "330")
        #expect(face(folder).protein.text == "28")
        #expect(try face(folder).kcal.text == foodTab(watch))
        #expect(face(folder).line == "330 kcal left")
        #expect(face(folder).shortLabel == "KCAL")

        try watch.log(Entry.undo(entry.id, at: noon + 2, timeZone: utc))
        #expect(face(folder).kcal.text == "640")
    }
}

@Test func theMinuteAfterMidnightGivesTheFullTarget() throws {
    try withFolder { folder in
        let watch = try store(folder, pack())
        try watch.log(Entry.meal(meal, saved: true, at: noon, timeZone: utc))
        let midnight = noon + 43_200

        let lateEvening = FaceNumbers.timeline(folder: folder, now: midnight - 60, timeZone: utc)
        #expect(lateEvening.map(\.date) == [midnight - 60, midnight])
        #expect(lateEvening.map(\.kcal.text) == ["330", 2600.formatted()])
        #expect(lateEvening[1].protein.text == "190")
        #expect(lateEvening[1].kcal.eaten == 0)

        #expect(face(folder, at: midnight + 60).kcal.text == 2600.formatted())
        #expect(face(folder, at: midnight + 60).protein.text == "190")
    }
}

@Test func theNextMidnightIsTheLocalOneAlsoOnAShortDay() throws {
    let newYork = try #require(TimeZone(identifier: "America/New_York"))
    // 2030-03-10 01:00 in New York, the night the clocks go forward.
    let now = Date(timeIntervalSince1970: 1_899_352_800)
    let dates = FaceNumbers.timeline(folder: nil, now: now, timeZone: newYork).map(\.date)
    #expect(dates == [now, now + 22 * 3600])
}

@Test func pastTheTargetItShowsTheAmountOver() throws {
    try withFolder { folder in
        _ = try store(folder, pack(kcal: 2720, protein: 200))
        let shown = face(folder)
        #expect(shown.kcal.text == "120")
        #expect(shown.kcal.word == "over")
        #expect(shown.line == "120 kcal over")
        #expect(shown.shortLabel == "OVER")
        #expect(shown.protein.text == "10")
        #expect(shown.protein.word == "over")
        #expect(shown.kcal.eaten == 1)
    }
}

@Test func withNoStoredDataItShowsTwoDashes() throws {
    try withFolder { folder in
        for shown in [face(folder), FaceNumbers.timeline(folder: nil)[0]] {
            #expect(!shown.hasData)
            #expect(shown.kcal.text == "--")
            #expect(shown.protein.text == "--")
            #expect(shown.line == "--")
            #expect(shown.kcal.eaten == 0)
        }
        // Reading made nothing.
        #expect(!FileManager.default.fileExists(atPath: folder.path))
    }
}

@Test func theFaceWritesNothing() throws {
    try withFolder { folder in
        let watch = try store(folder, pack())
        // Confirmed by the pack and old enough that the app would drop it, which saves the list.
        let old = Entry.meal(meal, saved: true, at: noon - 3 * 86_400, timeZone: utc)
        try watch.log(old)
        var next = try pack()
        next.added = [old.id]
        try JSONEncoder().encode(next).write(to: folder.appending(path: WatchStore.packFile))
        let entries = folder.appending(path: WatchStore.entriesFile)
        let before = try Data(contentsOf: entries)

        #expect(face(folder).kcal.text == "640")
        #expect(try Data(contentsOf: entries) == before)

        try Data("not a list".utf8).write(to: entries)
        #expect(face(folder).kcal.text == "640")
        #expect(try FileManager.default.contentsOfDirectory(atPath: folder.path).sorted() == ["entries.json", "pack.json"])
    }
}

/// The page rounds 3.5 g to 4 and then takes it from 190. Taking first gave 186.5, shown as 187.
@Test func aHalfGramGivesThePagesNumber() throws {
    try withFolder { folder in
        _ = try store(folder, pack(protein: 3.5))
        #expect(face(folder).protein.text == "186")
    }
    #expect(WidgetFace.Amount(target: 190, eaten: 3.5).text == "186")
}

@Test func halfAGramShortOfTheTargetReadsAsMet() throws {
    try withFolder { folder in
        _ = try store(folder, pack(protein: 189.5))
        #expect(face(folder).protein.text == "0")
        #expect(face(folder).protein.word == "left")
    }
    let widget = WidgetFace.Amount(target: 190, eaten: 189.5)
    #expect(widget.met && !widget.over && widget.text == "0")
}

/// The list shows the name. The kind is what a face already set up is found by, so it keeps the old word.
@Test func theFaceListSaysFoodAndKeepsItsKind() {
    #expect(FaceNumbers.name == "Food left today")
    #expect(FaceNumbers.kind == "FuelFace")
}
