import Foundation
import Testing

@testable import FuelCore

// Every number here is made up.
private let zone = TimeZone(identifier: "America/New_York")!
private let calendar = HealthDays.calendar(zone)
private let today = "2030-06-20"
private let noon = calendar.date(from: DateComponents(year: 2030, month: 6, day: 20, hour: 12))!
private let tomorrow = noon.addingTimeInterval(86_400)

private func body(
    _ ready: Double? = 72, band: String? = "Go", load: Double? = 4.2, from: Double? = 11.5, to: Double? = 14.5
) -> WidgetRecord.Body {
    var body = WidgetRecord.Body(day: today, loadTop: 21)
    (body.sleep, body.ready, body.load, body.asleep) = (84, ready, load, 7.7 * 3600)
    (body.band, body.from, body.to) = (band, from, to)
    body.hrv = .init(62, diff: 4, tone: "good")
    body.resting = .init(51, diff: -1, tone: "good")
    body.breathing = .init(14.1, diff: 0)
    body.burn = .init(2710, diff: 70)
    return body
}

private func food(kcal: Double = 1640, p: Double = 150, training: Bool = false, workout: String? = "Push day")
    -> WidgetRecord.Food
{
    .init(
        day: today, training: training, rest: .init(kcal: 2600, p: 190), train: .init(kcal: 2900, p: 200),
        eaten: .init(kcal: kcal, p: p), workout: workout)
}

private func face(_ body: WidgetRecord.Body? = body(), _ food: WidgetRecord.Food? = food(), at date: Date = noon)
    -> WidgetFace
{
    WidgetFace(WidgetRecord(scores: true, body: body, food: food), at: date, timeZone: zone)
}

private func pack() throws -> Pack {
    let url = Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures")!
    return try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
}

private func temporary() -> URL { .temporaryDirectory.appending(path: "widget-\(UUID().uuidString)") }

@Suite struct WidgetFaceTests {
    @Test func freshNumbersReadAsInThePictures() {
        let face = face()
        #expect(face.ready.text == "72" && face.ready.part == 0.72 && !face.ready.old)
        #expect(face.band == .go && face.mood == .awake)
        #expect(face.asleep == .init(text: "7:42", unit: "h") && face.sleep.text == "84")
        #expect(face.hrv == .init(text: "62", unit: "ms") && face.burn == .init(text: "2,710", unit: "kcal"))
        #expect(face.load.text == "4.2" && face.load.part == 4.2 / 21)
        #expect(face.aim == "aim 11.5–14.5" && face.aimPart == (11.5 / 21)...(14.5 / 21))
        #expect(face.hrvChip == .init(way: .up, text: "4", tone: .good))
        #expect(face.restingChip == .init(way: .down, text: "1", tone: .good))
        #expect(face.breathingChip == .init(way: .same, text: "Same", tone: .plain))
        #expect(face.burnChip == .init(way: .up, text: "70", tone: .plain))
        #expect(face.line == "Push day fits.")
        #expect(face.lockLine == "ATP 72, Go · Load 4.2")
        #expect(face.lockBox == ["ATP, Go", "Load 4.2", "aim 11.5–14.5"])
        #expect(face.readyWords == "ATP, 72 of 100, Go")
        #expect(face.scoreWords == "ATP, 72 of 100, Go. Load 4.2, aim 11.5 to 14.5")
    }

    @Test func torFlexesOnlyWhileLoadIsInsideTheAim() {
        #expect(face(body(load: 11.4)).mood == .awake)
        #expect(face(body(load: 11.5)).mood == .proud)
        // It shows 14.5.
        #expect(face(body(load: 14.54)).mood == .proud)
        #expect(face(body(load: 12.6)).line == "Load is on aim.")
        let over = face(body(load: 15))
        #expect(over.mood == .awake && over.line == "Load is over aim.")
        #expect(face(body(load: nil)).mood == .awake)
    }

    @Test func eachBandHasItsWordsAndTor() {
        let ease = face(body(48, band: "Ease off", from: 10.5, to: 12.5))
        #expect(ease.band == .easeOff && ease.mood == .awake && ease.line == "Keep it light.")
        #expect(ease.lockBox == ["ATP, Ease off", "Load 4.2", "aim 10.5–12.5"])
        // Rest wins: its aim starts at 0, so any light day is inside it.
        let rest = face(body(31, band: "Rest", load: 2.4, from: 0, to: 10.5))
        #expect(rest.band == .rest && rest.mood == .asleep && rest.line == "Rest today.")
        #expect(rest.aim == "aim 0–10.5" && rest.aimPart?.lowerBound == 0)
        #expect(face(body(from: nil, to: 10)).aim == "aim 0–10")
        #expect(face(body(from: nil, to: nil)).aim == nil)
    }

    /// The word is the shared core's: a widget with a cutoff of its own would say Rest here.
    @Test func theBandIsTakenAsGiven() {
        #expect(face(body(12, band: "Go")).band == .go)
    }

    @Test func anOldScoreIsDimAndSaysOpen() {
        let old = face(at: tomorrow)
        #expect(old.ready.text == "72" && old.ready.old)
        #expect(old.band == nil && old.mood == .asleep && old.aim == nil && old.aimPart == nil)
        #expect(old.line == "Open mTOR" && old.lockLine == "Open mTOR" && old.lockBox == ["Open mTOR"])
        // Yesterday's readings would be read as today's.
        #expect(old.asleep == .unknown && old.hrv == .unknown && old.burn == .unknown && old.load == .unknown)
        #expect(old.hrvChip == nil && old.scoreWords == "Open mTOR. Old score" && old.readyWords == "Open mTOR")
    }

    @Test func noScoreKeepsTheReadingsThereAre() {
        let none = face(body(nil, band: nil, from: nil, to: nil))
        #expect(none.ready == .unknown && none.band == nil && none.mood == .asleep && none.line == "Open mTOR")
        #expect(none.asleep.text == "7:42" && none.load.text == "4.2" && none.aim == nil)

        let nothing = WidgetFace(nil, at: noon, timeZone: zone)
        #expect(nothing.ready == .unknown && nothing.kcal == nil && nothing.beadsFilled == 0)
        #expect(nothing.noScore == "No score yet")
        let off = WidgetFace(WidgetRecord(scores: false, food: food()), at: noon, timeZone: zone)
        #expect(off.noScore == "No scores yet" && off.line == "Open mTOR" && off.kcal?.text == "960")
        #expect(nothing.lockLine == "Open mTOR" && nothing.foodWords == "Food: Open mTOR")
    }

    @Test func foodLeftOverAndMet() {
        let left = face()
        #expect(left.kcal?.text == "960" && left.kcal?.word == "left" && left.kcal?.over == false)
        #expect(left.protein?.text == "40" && left.protein?.met == false && left.beadsFilled == 9)
        #expect(left.foodWords == "960 kcal left. 40 grams of protein left")

        let over = face(body(), food(kcal: 2720, p: 190))
        #expect(over.kcal?.text == "120" && over.kcal?.word == "over" && over.kcal?.eaten == 1)
        #expect(over.protein?.met == true && over.beadsFilled == 12)
        #expect(over.foodWords == "120 kcal over. Protein met")

        #expect(left.kcalReading == .init(text: "960", unit: "left") && left.proteinReading.unit == "g left")
        #expect(over.kcalReading == .init(text: "120", unit: "over") && over.proteinReading == .init(text: "Met", unit: ""))

        // Just reached is not over, and the last bead waits for the last gram.
        #expect(face(body(), food(kcal: 2600)).kcal?.word == "left")
        #expect(face(body(), food(p: 189)).beadsFilled == 11)
        #expect(face(body(), food(p: 230)).protein?.met == true)
        #expect(face(body(), food(training: true)).kcal?.text == "1,260")
    }

    @Test func foodStartsAgainOnANewDay() {
        // Yesterday was a training day. The new one is not one yet.
        let new = face(body(), food(training: true), at: tomorrow)
        #expect(new.kcal?.text == "2,600" && new.kcal?.eaten == 0)
        #expect(new.protein?.text == "190" && new.beadsFilled == 0)
    }

    @Test func aLongWorkoutNameOrNoneLeavesTheLineShort() {
        #expect(face(body(), food(workout: nil)).line == "Good to go.")
        #expect(face(body(), food(workout: "Upper body with extra arms")).line == "Good to go.")
        #expect(face(body(), nil).line == "Good to go.")
    }

    @Test func aLinkIsOneOfTheTwo() {
        #expect(WidgetFace.Link(URL(string: "fuel://today")!) == .today)
        #expect(WidgetFace.Link(URL(string: "fuel://foods")!) == .foods)
        #expect(WidgetFace.Link(URL(string: "fuel://app/")!) == nil)
    }
}

@Suite struct WidgetRecordTests {
    @Test func foodComesFromThePagesPack() throws {
        var pack = try pack()
        (pack.training, pack.mark) = (false, nil)
        var record = WidgetRecord()
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(record.scores == true)
        #expect(record.food?.rest == .init(kcal: 2600, p: 190) && record.food?.eaten == .init(kcal: 266, p: 20))
        #expect(record.food?.workout == "Kitchen day")

        // Sets are done, so what is next is for another day.
        pack.training = true
        #expect(WidgetRecord.Food(pack)?.workout == nil && WidgetRecord.Food(pack)?.training == true)
        // Marked by hand as a training day: the workout is still to do.
        pack.mark = true
        #expect(WidgetRecord.Food(pack)?.workout == "Kitchen day")
        pack.mark = false
        #expect(WidgetRecord.Food(pack)?.training == false && WidgetRecord.Food(pack)?.workout == nil)
        pack.targets.rest = .init()
        #expect(WidgetRecord.Food(pack) == nil)

        record.take(pack: Data("{".utf8), scores: true)
        #expect(record.food?.eaten.kcal == 266)
    }

    /// The page's next workout is then the one for another day, also when he marked the day by hand.
    @Test func aWorkoutFinishedTodayLeavesNoneToDo() throws {
        var pack = try pack()
        (pack.training, pack.mark) = (true, true)
        var program = try #require(pack.program)
        let count = program.days[0].exercises.count
        #expect(count > 1)
        /// The first `done` exercises have their sets, and the last is skipped or not.
        func workout(done: Int, skipLast: Bool) -> String? {
            for i in 0..<count {
                program.days[0].exercises[i].skipped = skipLast && i == count - 1
                for row in program.days[0].exercises[i].rows.indices {
                    program.days[0].exercises[i].rows[row].done = i < done
                }
            }
            pack.program = program
            return WidgetRecord.Food(pack)?.workout
        }
        #expect(workout(done: 0, skipLast: false) == "Kitchen day")
        #expect(workout(done: count - 1, skipLast: false) == "Kitchen day")

        program.next = .init(cycle: program.days[1].cycle, day: program.days[1].day)
        #expect(workout(done: 0, skipLast: false) == "Hallway day")
        #expect(workout(done: count, skipLast: false) == nil)
        #expect(workout(done: count - 1, skipLast: true) == nil)

        var done = food(training: true)
        done.workout = WidgetRecord.Food(pack)?.workout
        #expect(face(body(), done).line == "Good to go.")
    }

    @Test func theLoadLookComesFromThePagesPack() throws {
        var pack = try pack()
        var record = WidgetRecord()
        pack.loadLook = .init(choice: "bundle", at: 1_900_000_000_000)
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(record.loadLook == "bundle")
        // A pack that does not read leaves the last one.
        record.take(pack: Data("{".utf8), scores: true)
        #expect(record.loadLook == "bundle")
        // As the page writes it with no pick yet: no time.
        var json = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(pack)) as? [String: Any])
        json["loadLook"] = ["choice": "daily"]
        record.take(pack: try JSONSerialization.data(withJSONObject: json), scores: true)
        #expect(record.loadLook == "daily")
        // An older app sends none.
        pack.loadLook = nil
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(record.loadLook == nil)
    }

    /// The day's look is the one of the face's own day, so the entry given for midnight already has the next one.
    @Test func theLookOfTheDayChangesAtMidnight() {
        for (kept, looks) in [
            (nil, nil), ("daily", nil), ("something new", nil), ("muscle", [LoadLook.muscle]),
            ("pulse", [.pulse]), ("bundle", [.bundle]),
        ] as [(String?, [LoadLook]?)] {
            let record = WidgetRecord(scores: true, body: body(), food: food(), loadLook: kept)
            let dates = [noon, calendar.date(bySettingHour: 23, minute: 59, second: 0, of: noon)!]
                + (1...3).map { calendar.date(byAdding: .day, value: $0, to: calendar.startOfDay(for: noon))! }
            let shown = dates.map { WidgetFace(record, at: $0, timeZone: zone).loadLook }
            if let looks {
                #expect(shown == Array(repeating: looks[0], count: 5), "\(kept ?? "nil")")
            } else {
                #expect(shown == dates.map { LoadLook.daily($0, timeZone: zone) }, "\(kept ?? "nil")")
                #expect(shown[0] == shown[1] && Set(shown.dropFirst(2)).count == 3)
            }
        }
    }

    /// A file written before there was a Load look.
    @Test func anOlderFileStillReads() throws {
        let folder = temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let older = """
            {"scores":true,"body":{"day":"\(today)","loadTop":21,"ready":72,"band":"Go","load":4.2,"sleep":84},
             "food":{"day":"\(today)","training":false,"rest":{"kcal":2600,"p":190},"train":{"kcal":2900,"p":200},
             "eaten":{"kcal":1640,"p":150}}}
            """
        try Data(older.utf8).write(to: WidgetRecord.file(folder))
        let record = try #require(WidgetRecord.kept(in: folder))
        #expect(record.loadLook == nil && record.body?.load == 4.2 && record.food?.eaten.kcal == 1640)
        let face = WidgetFace(record, at: noon, timeZone: zone)
        #expect(face.loadLook == LoadLook.daily(noon, timeZone: zone))
    }

    @Test func turningShowBodyOnAsksForTheScoresAtOnce() throws {
        let json = try JSONEncoder().encode(pack())
        var record = WidgetRecord()
        let asked = [true, true, false, true].map { record.take(pack: json, scores: $0) }
        #expect(asked == [true, false, false, true])
    }

    @Test func showBodyOffTakesTheScoresOut() throws {
        var record = WidgetRecord(scores: true, body: body(), food: food())
        record.take(pack: try JSONEncoder().encode(pack()), scores: false)
        #expect(record.body == nil && record.food != nil)
        try record.takeBody(folder: temporary(), now: noon, calendar: calendar)
        #expect(record.body == nil)
    }

    @Test func theBodyIsTheBodyScreensOwn() {
        var reply = BodyScreen.Reply(ok: true, k: today)
        (reply.ready, reply.band, reply.loadFrom, reply.loadTo) = (37, "Ease off", 6, 9.5)
        reply.numbers = [
            .init(id: "hrv", value: 44, usual: 50, diff: -6, tone: "look"), .init(id: "burn", value: nil),
        ]
        let body = WidgetRecord.Body(reply, loadTop: 21)
        #expect(body.day == today && body.band == "Ease off" && body.from == 6 && body.sleep == nil)
        #expect(body.hrv == .init(44, diff: -6, tone: "look") && body.burn == nil)
        #expect(face(body).hrvChip == .init(way: .down, text: "6", tone: .look))
        #expect(face(body).aim == "aim 6–9.5")
    }

    /// With no readings on the phone there is a day and no score.
    @Test func noReadingsIsNoScore() throws {
        var record = WidgetRecord(scores: true)
        try record.takeBody(folder: temporary(), now: noon, calendar: calendar)
        #expect(record.body?.day == today && record.body?.ready == nil && record.body?.loadTop == 21)
    }

    @Test func theFileComesBackAsItWas() throws {
        let folder = temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        #expect(WidgetRecord.kept(in: folder) == nil)
        let record = WidgetRecord(scores: true, body: body(), food: food(), loadLook: "pulse")
        try record.keep(in: folder)
        #expect(WidgetRecord.kept(in: folder) == record)

        let faces = WidgetFace.timeline(folder: folder, now: noon, timeZone: zone)
        #expect(faces.map(\.ready.old) == [false] + Array(repeating: true, count: 7))
        #expect(faces[1].date == calendar.date(from: DateComponents(year: 2030, month: 6, day: 21)))

        try Data("{".utf8).write(to: WidgetRecord.file(folder))
        #expect(WidgetRecord.kept(in: folder) == nil)
        #expect(WidgetFace.timeline(folder: nil, now: noon, timeZone: zone)[0].lockLine == "Open mTOR")
    }
}
