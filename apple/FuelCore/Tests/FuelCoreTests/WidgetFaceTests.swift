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
    (body.sleep, body.ready, body.load, body.asleep, body.needed) = (84, ready, load, 7.7 * 3600, 8 * 3600)
    (body.band, body.from, body.to) = (band, from, to)
    body.hrv = .init(62, diff: 4, tone: "good")
    body.resting = .init(51, diff: -1, tone: "good")
    body.breathing = .init(14.1, diff: 0)
    body.burn = .init(2710, diff: 70)
    return body
}

private func food(kcal: Double = 1640, p: Double = 150, training: Bool = false) -> WidgetRecord.Food {
    .init(
        day: today, training: training, rest: .init(kcal: 2600, p: 190), train: .init(kcal: 2900, p: 200),
        eaten: .init(kcal: kcal, p: p))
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
/// The widgets read the two choices of `docs/three-cells.md` here. With no pick in the copy, a face has what a new
    /// install has, also with nothing kept.
    @Test func aFaceHasTheChoicesOfANewInstall() {
        for record in [nil, WidgetRecord(scores: true, body: body(), food: food())] {
            let face = WidgetFace(record, at: noon, timeZone: zone)
            #expect(face.card == .night && face.card == ScoreCard.first)
            #expect(face.loadColour == .grape && face.loadColour == LoadColour.first)
        }
        var face = WidgetFace(nil, at: noon, timeZone: zone)
        (face.card, face.loadColour) = (.sunshine, .jade)
        #expect(face != WidgetFace(nil, at: noon, timeZone: zone))
    }

    @Test func freshNumbersReadAsInThePictures() {
        let face = face()
        #expect(face.ready.text == "72" && face.ready.part == 0.72 && !face.ready.old)
        #expect(face.band == .go && face.mood == .awake)
        #expect(face.asleep == .init(text: "7:42", unit: "h") && face.sleep.text == "84")
        #expect(face.needed == "8:00" && face.sleptPart == 7.7 / 8)
        #expect(face.hrv == .init(text: "62", unit: "ms") && face.burn == .init(text: "2,710", unit: "kcal"))
        #expect(face.load.text == "4.2" && face.load.part == 4.2 / 21)
        #expect(face.aim == "aim 11.5–14.5" && face.aimPart == (11.5 / 21)...(14.5 / 21))
        #expect(face.hrvChip == .init(way: .up, text: "4", tone: .good))
        #expect(face.restingChip == .init(way: .down, text: "1", tone: .good))
        #expect(face.breathingChip == .init(way: .same, text: "Same", tone: .plain))
        #expect(face.burnChip == .init(way: .up, text: "70", tone: .plain))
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
        #expect(face(body(load: 15)).mood == .awake)
        #expect(face(body(load: nil)).mood == .awake)
    }

    @Test func eachBandHasItsWordsAndTor() {
        let ease = face(body(48, band: "Ease off", from: 10.5, to: 12.5))
        #expect(ease.band == .easeOff && ease.mood == .awake)
        #expect(ease.lockBox == ["ATP, Ease off", "Load 4.2", "aim 10.5–12.5"])
        // Rest wins: its aim starts at 0, so any light day is inside it.
        let rest = face(body(31, band: "Rest", load: 2.4, from: 0, to: 10.5))
        #expect(rest.band == .rest && rest.mood == .asleep)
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
        #expect(old.lockLine == "Open mTOR" && old.lockBox == ["Open mTOR"])
        #expect(old.needed == nil && old.sleptPart == nil)
        // Yesterday's readings would be read as today's.
        #expect(old.asleep == .unknown && old.hrv == .unknown && old.burn == .unknown && old.load == .unknown)
        #expect(old.hrvChip == nil && old.scoreWords == "Open mTOR. Old score" && old.readyWords == "Open mTOR")
    }

    @Test func noScoreKeepsTheReadingsThereAre() {
        let none = face(body(nil, band: nil, from: nil, to: nil))
        #expect(none.ready == .unknown && none.band == nil && none.mood == .asleep)
        #expect(none.asleep.text == "7:42" && none.load.text == "4.2" && none.aim == nil)

        let nothing = WidgetFace(nil, at: noon, timeZone: zone)
        #expect(nothing.ready == .unknown && nothing.kcal == nil && nothing.beadsFilled == 0)
        #expect(nothing.noScore == "No score yet")
        let off = WidgetFace(WidgetRecord(scores: false, food: food()), at: noon, timeZone: zone)
        #expect(off.noScore == "No scores yet" && off.band == nil && off.kcal?.text == "960")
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

    /// The bar is of the hours needed. Past them it is full, and with no need known there is none.
    @Test func theSleepBarIsHoursSleptOfHoursNeeded() {
        var long = body()
        long.needed = 7 * 3600
        #expect(face(long).needed == "7:00" && face(long).sleptPart == 1)
        // A copy written by an app from before the bar.
        long.needed = nil
        let older = face(long)
        #expect(older.needed == nil && older.sleptPart == nil && older.asleep.text == "7:42")
        #expect(older.largeWords.contains("Sleep 7:42 hours. "))
        #expect(face().largeWords.contains("Sleep 7:42 hours of 8:00. "))
        #expect(face().bodyWords.hasSuffix("Sleep 7:42 hours"))
    }

    /// Each medium widget reads out what it shows and no more.
    @Test func theMediumWidgetsSayWhatTheyShow() {
        #expect(face().bodyWords == "ATP, 72 of 100, Go. Load 4.2, aim 11.5 to 14.5. Sleep 7:42 hours")
        #expect(face().bodyFoodWords == "ATP, 72 of 100, Go. 960 kcal left. 40 grams of protein left")
        // A new day: the score is old and the food has started again.
        #expect(
            face(at: tomorrow).bodyFoodWords
                == "Open mTOR. Old score. 2,600 kcal left. 190 grams of protein left")
        #expect(face().largeWords.contains(". HRV 62 ms. Burn 2,710 kcal. Resting heart rate "))
        #expect(WidgetFace(nil, at: noon, timeZone: zone).bodyFoodWords == "Open mTOR. No score yet")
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
        #expect(record.food?.training == false)

        // Sets are done.
        pack.training = true
        #expect(WidgetRecord.Food(pack)?.training == true)
        // Marked by hand, which wins over the sets.
        pack.mark = false
        #expect(WidgetRecord.Food(pack)?.training == false)
        pack.targets.rest = .init()
        #expect(WidgetRecord.Food(pack) == nil)

        record.take(pack: Data("{".utf8), scores: true)
        #expect(record.food?.eaten.kcal == 266)
    }

    /// `docs/watch-sync.md`, "The two colours in the pack": the copy takes both choices from each pack, the later pick
    /// wins, and a word that is not known is the first choice.
    @Test func theTwoColoursComeFromThePack() throws {
        func face(_ record: WidgetRecord?) -> [String] {
            let face = WidgetFace(record, at: noon, timeZone: zone)
            return [face.loadColour.rawValue, face.card.rawValue]
        }
        var pack = try pack()
        #expect(pack.colours == .init(load: "grape", card: "night") && pack.loadColour == .grape)

        var record = WidgetRecord()
        pack.colours = .init(load: "jade", card: "sunshine")
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(record.colours == pack.colours && face(record) == ["jade", "sunshine"] && pack.loadColour == .jade)
        // A pack that does not read leaves the last pick.
        record.take(pack: Data("{".utf8), scores: true)
        #expect(face(record) == ["jade", "sunshine"])
        // The file keeps it.
        let folder = temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        try record.keep(in: folder)
        #expect(face(WidgetRecord.kept(in: folder)) == ["jade", "sunshine"])

        // The later pick wins, one choice at a time too.
        pack.colours = .init(load: "jade", card: "violet")
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(face(record) == ["jade", "violet"])
        for (load, card) in [("sunny", "soft"), ("turquoise", "night"), ("spring", "sunshine")] {
            pack.colours = .init(load: load, card: card)
            record.take(pack: try JSONEncoder().encode(pack), scores: true)
            #expect(face(record) == [load, card])
        }

        // A word this version does not know, a choice left out, and a pack of an older iPhone app.
        let words = #"{"colours":{"load":"mint","card":"pale"}}"#
        let unknown = try JSONDecoder().decode(WidgetRecord.self, from: Data(words.utf8))
        #expect(face(unknown) == ["grape", "night"])
        pack.colours = .init(load: "sunny")
        #expect(pack.loadColour == .sunny)
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(face(record) == ["sunny", "night"])
        pack.colours = nil
        #expect(pack.loadColour == .grape)
        record.take(pack: try JSONEncoder().encode(pack), scores: true)
        #expect(record.colours == nil && face(record) == ["grape", "night"])
        // A file from before the choices.
        let old = try JSONDecoder().decode(WidgetRecord.self, from: Data(#"{"scores":true}"#.utf8))
        #expect(old.colours == nil && face(old) == ["grape", "night"] && face(nil) == ["grape", "night"])
    }

    /// The Load look is gone: nothing of it is written, and a file of an older app, which has it, still reads.
    @Test func anOlderFileWithALoadLookStillReads() throws {
        let folder = temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for look in ["", #""loadLook":"bundle","#, #""loadLook":"something new","#] {
            let older = """
                {"scores":true,\(look)"body":{"day":"\(today)","loadTop":21,"ready":72,"band":"Go","load":4.2,"sleep":84},
                 "food":{"day":"\(today)","training":false,"rest":{"kcal":2600,"p":190},"train":{"kcal":2900,"p":200},
                 "eaten":{"kcal":1640,"p":150}}}
                """
            try Data(older.utf8).write(to: WidgetRecord.file(folder))
            let record = try #require(WidgetRecord.kept(in: folder))
            #expect(record.body?.load == 4.2 && record.food?.eaten.kcal == 1640, "\(look)")
            #expect(face(record.body, record.food).load.text == "4.2")
        }
    }

    @Test func noLoadLookIsWritten() throws {
        var older = try #require(JSONSerialization.jsonObject(with: JSONEncoder().encode(pack())) as? [String: Any])
        older["loadLook"] = ["choice": "bundle"]
        var record = WidgetRecord()
        record.take(pack: try JSONSerialization.data(withJSONObject: older), scores: true)
        let written = String(decoding: try JSONEncoder().encode(record), as: UTF8.self)
        #expect(!written.contains("loadLook") && written.contains("food"))
    }

    /// The circle says what the watch's round Load part says, and "Open mTOR" with no score or an old one.
    @Test func theLoadCircleIsReadAsTheWatchsPartIs() {
        var sent = PackBody(day: today)
        sent.load = .init(day: today, value: 4.2)
        sent.loadTop = 21
        #expect(face().loadCircleWords == BodyFace(sent, at: noon, timeZone: zone).loadWords)
        #expect(face().loadCircleWords == "Load 4.2")
        #expect(face(at: tomorrow).loadCircleWords == "Open mTOR")
        #expect(face(body(load: nil)).loadCircleWords == "Open mTOR")
        #expect(WidgetFace(nil, at: noon, timeZone: zone).loadCircleWords == "Open mTOR")
    }

    /// Tor reads the Load as the Load cell does.
    @Test func aLoadThatShowsAsTheTopOfTheAimIsOnAim() {
        let shown = face(body(load: 14.54))
        #expect(shown.load.text == "14.5" && shown.mood == .proud)
        #expect(LoadCell(shown).state == .today(.inside))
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
        (reply.asleep, reply.needed) = (25_200, 30_000)
        reply.numbers = [
            .init(id: "hrv", value: 44, usual: 50, diff: -6, tone: "look"), .init(id: "burn", value: nil),
        ]
        let body = WidgetRecord.Body(reply, loadTop: 21)
        #expect(body.day == today && body.band == "Ease off" && body.from == 6 && body.sleep == nil)
        #expect(body.asleep == 25_200 && body.needed == 30_000)
        #expect(face(body).needed == "8:20" && face(body).sleptPart == 0.84)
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
        let record = WidgetRecord(scores: true, body: body(), food: food())
        try record.keep(in: folder)
        #expect(WidgetRecord.kept(in: folder) == record)

        let faces = WidgetFace.plan(folder: folder, now: noon, timeZone: zone).faces
        #expect(faces.map(\.ready.old) == [false, true])
        #expect(faces[1].date == calendar.date(from: DateComponents(year: 2030, month: 6, day: 21)))

        try Data("{".utf8).write(to: WidgetRecord.file(folder))
        #expect(WidgetRecord.kept(in: folder) == nil)
        #expect(WidgetFace.plan(folder: nil, now: noon, timeZone: zone).faces[0].lockLine == "Open mTOR")
    }
}
