import Foundation
import Testing

@testable import FuelCore

// What the watch's food and weight screens do to the stored data. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"

private func food(_ name: String, kcal: Double, p: Double) -> Entry.Item {
    Entry.Item(foodId: "madeup-\(name)", name: name, g: 100, kcal: kcal, p: p, c: 10, f: 5)
}

private let shake = Pack.Meal(name: "Made-up shake", items: [food("oats", kcal: 200, p: 8), food("milk", kcal: 110, p: 16)])

private func pack() throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    pack.added = []
    pack.eaten = Pack.Macros(kcal: 1960, p: 138, c: 0, f: 0)
    pack.targets.rest = Pack.Macros(kcal: 2600, p: 190, c: 290, f: 75)
    pack.training = false
    pack.mark = nil
    pack.program = nil
    pack.weight = Pack.Weight(day: "2029-12-31", kg: 82.5)
    return pack
}

/// A watch with the pack above, and a way to start the app on it again.
private func withWatch(_ body: (WatchStore, () throws -> WatchStore) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    let start = { try WatchStore(folder: folder, now: noon) }
    let watch = try start()
    try watch.receive(.pack(JSONEncoder().encode(pack())), now: noon)
    try body(watch, start)
}

@Test func oneTapLowersWhatIsLeftAndUndoBringsItBack() throws {
    try withWatch { watch, _ in
        #expect(watch.left(on: today)?.kcal == 640)
        #expect(watch.left(on: today)?.p == 52)

        let entry = Entry.meal(shake, saved: true, at: noon, timeZone: utc)
        try watch.log(entry)
        #expect(watch.left(on: today)?.kcal == 330)
        #expect(watch.left(on: today)?.p == 28)

        try watch.log(Entry.undo(entry.id, at: noon + 2, timeZone: utc))
        #expect(watch.left(on: today)?.kcal == 640)
        #expect(watch.left(on: today)?.p == 52)
    }
}

@Test func aMealAndAWeightAreKeptWhenTheAppStartsAgain() throws {
    try withWatch { watch, start in
        try watch.log(Entry.meal(shake, saved: true, at: noon, timeZone: utc))
        try watch.log(Entry.weight(tenths: 1814, unit: "lb", at: noon + 1, timeZone: utc))

        let again = try start()
        #expect(again.waiting.map(\.kind) == [.meal, .weight])
        #expect(again.left(on: today)?.kcal == 330)
        #expect(again.lastWeight?.day == today)
        #expect(again.lastWeight.map { BodyWeight.tenths(kg: $0.kg, unit: "lb") } == 1814)
    }
}

@Test func afterMidnightTheNumbersStartAgainFromTheFullTarget() throws {
    try withWatch { watch, _ in
        try watch.log(Entry.meal(shake, saved: true, at: noon, timeZone: utc))
        #expect(watch.left(on: "2030-01-02")?.kcal == 2600)
        #expect(watch.left(on: "2030-01-02")?.p == 190)

        try watch.log(Entry.meal(shake, saved: true, at: noon + 86_400, timeZone: utc))
        #expect(watch.left(on: "2030-01-02")?.kcal == 2290)
    }
}

@Test func aSavedMealKeepsItsNameAndARecentFoodHasNone() throws {
    // 10:59, 11:00, 15:00, 17:00 and 22:00, the page's hours.
    let midnight = noon - 43_200
    let times: [TimeInterval] = [39_540, 39_600, 54_000, 61_200, 79_200]
    let slots = times.map { Entry.meal(shake, saved: true, at: midnight + $0, timeZone: utc).slot }
    #expect(slots == ["Breakfast", "Lunch", "Snacks", "Dinner", "Snacks"])
    // Midnight, 12:20, 3:59 and 4:00: a snack of the night until 4, the hour the last meal's day ends.
    let night: [TimeInterval] = [0, 1200, 14_340, 14_400]
    #expect(
        night.map { Entry.meal(shake, saved: true, at: midnight + $0, timeZone: utc).slot }
            == ["Snacks", "Snacks", "Snacks", "Breakfast"])
    #expect(try ScoreSettings.bundled().habits.dayEndsHour == Day.nightEndsHour)

    let saved = Entry.meal(shake, saved: true, at: noon, timeZone: utc)
    #expect(saved.group == "Made-up shake")
    #expect(saved.items == shake.items)
    #expect(Entry.meal(shake, saved: false, at: noon, timeZone: utc).group == nil)
    #expect(shake.total.kcal == 310)
    #expect(shake.total.p == 24)
}

@Test func aPickedWeightComesBackAsTheSameNumber() {
    #expect(BodyWeight.kg(tenths: 1814, unit: "lb") == 82.282)
    #expect(BodyWeight.kg(tenths: 823, unit: "kg") == 82.3)
    for unit in ["lb", "kg"] {
        for tenths in 500...4000 {
            #expect(BodyWeight.tenths(kg: BodyWeight.kg(tenths: tenths, unit: unit), unit: unit) == tenths)
        }
    }
    #expect(BodyWeight.text(tenths: 1814) == "181.4")
    #expect(BodyWeight.text(tenths: 800) == "80.0")
}

@Test func overTheTargetShowsTheAmountOver() {
    #expect(Remaining(target: 2600, eaten: 1960) == Remaining(target: 2600, eaten: 1959.6))
    #expect(Remaining(target: 2600, eaten: 1960).word == "left")
    #expect(Remaining(target: 2600, eaten: 2720).amount == 120)
    #expect(Remaining(target: 2600, eaten: 2720).word == "over")
    // Less than half over is nothing left, not "0 over".
    #expect(Remaining(target: 2600, eaten: 2600.4).word == "left")
    #expect(Remaining.eaten(left: 650, target: 2600) == 0.75)
    #expect(Remaining.eaten(left: -100, target: 2600) == 1)
    #expect(Remaining.eaten(left: 0, target: 0) == 0)
}

@Test func theLastWeightsDayIsNamed() {
    let wednesday = "2026-12-23"
    #expect(Day.since(wednesday, today: wednesday) == "today")
    #expect(Day.since("2026-12-22", today: wednesday) == "yesterday")
    #expect(Day.since("2026-12-21", today: wednesday) == "on Monday")
    #expect(Day.since("2026-12-16", today: wednesday) == "on Dec 16")
}

/// A made-up day as the page worked it out (`test/foods.test.mjs` writes the file). `left` is below zero when over.
private struct PageDay: Decodable {
    struct Amounts: Decodable { let kcal, p: Double }
    struct Left: Decodable { let kcal, p: Int }
    let target, eaten: Amounts
    let left: Left
}

@Test func whatIsLeftIsThePagesNumberOnManyMadeUpDays() throws {
    let url = try #require(
        Bundle.module.url(forResource: "food-left", withExtension: "json", subdirectory: "Fixtures"))
    let days = try JSONDecoder().decode([PageDay].self, from: Data(contentsOf: url))
    #expect(days.count == 400)
    for day in days {
        for (target, eaten, page) in [
            (day.target.kcal, day.eaten.kcal, day.left.kcal), (day.target.p, day.eaten.p, day.left.p),
        ] {
            let watch = Remaining(target: target, eaten: eaten)
            #expect(watch.amount == abs(page) && watch.over == (page < 0), "\(target) less \(eaten)")
            let face = FaceNumbers.Amount(target: target, eaten: eaten)
            #expect(face.text == abs(page).formatted() && face.over == (page < 0), "\(target) less \(eaten)")
            let widget = WidgetFace.Amount(target: target, eaten: eaten)
            #expect(widget.over == (page < 0) && widget.met == (page <= 0), "\(target) less \(eaten)")
            #expect(widget.text == abs(page).formatted(.number.locale(Locale(identifier: "en_US"))))
        }
    }
}
