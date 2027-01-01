import Foundation
import Testing

@testable import FuelCore

// The live ATP on the iPhone widgets (`docs/design/jan01-live-atp-iphone`, sections 3 and 4). Every number is made up.
private let zone = TimeZone(identifier: "America/New_York")!
private let today = "2030-06-20"

private func at(_ hour: Int, _ minute: Int = 0, _ second: Int = 0, day: Int = 20) -> Date {
    HealthDays.calendar(zone).date(
        from: DateComponents(year: 2030, month: 6, day: day, hour: hour, minute: minute, second: second))!
}

private func seen(_ number: Double = 64, word: String = "Steady", at time: Date = at(14, 5), day: String = today)
    -> WidgetRecord.Live
{
    .init(day: day, number: number, word: word, at: time)
}

private func record(
    _ live: WidgetRecord.Live? = seen(), ready: Double? = 72, band: String? = "Go", load: Double? = 4.2,
    until: Date? = nil
) -> WidgetRecord {
    var body = WidgetRecord.Body(day: today, loadTop: 21)
    (body.sleep, body.ready, body.load, body.asleep, body.needed) = (84, ready, load, 7.7 * 3600, 8 * 3600)
    (body.band, body.from, body.to) = (band, band == nil ? nil : 11.5, band == nil ? nil : 14.5)
    body.until = until
    var record = WidgetRecord(scores: true, body: body, food: nil)
    record.live = live
    return record
}

private func face(_ record: WidgetRecord, _ date: Date = at(14, 30)) -> WidgetFace {
    WidgetFace(record, at: date, timeZone: zone)
}

@Suite struct WidgetLiveTests {
    @Test(arguments: [
        (88.0, "Charged", BodyFace.Band.go, Tor.Eyes.open, true, Tor.Pose.flexing),
        (64, "Steady", .go, .open, false, .flexing),
        (38, "Low", .easeOff, .half, false, .onHips),
        (12, "Empty", .rest, .down, false, .onGround),
    ])
    func torHasTheLiveNumbersRange(
        number: Double, word: String, band: BodyFace.Band, eyes: Tor.Eyes, spark: Bool, pose: Tor.Pose
    ) {
        // Whatever the morning was.
        for morning in ["Go", "Ease off", "Rest"] {
            let face = face(record(seen(number, word: word), band: morning))
            let tor = Tor(face, arms: true)
            #expect(tor.state == .today(band) && tor.eyes == eyes && tor.spark == spark && !tor.z && !tor.asleep)
            #expect(tor.pose(at: .smallWidget) == pose && tor.pose(at: .lockScreen) == nil)
            #expect(tor.number == "\(Int(number))" && face.ready.part == number / 100)
            // The aim and its words stay the morning's.
            #expect(face.band == BodyFace.Band(rawValue: morning) && face.aim == "aim 11.5–14.5")
        }
    }

    @Test func freshItReadsAsInThePictures() {
        let face = face(record())
        #expect(face.live == .init(range: .steady, old: false, time: "2:05 PM"))
        #expect(face.liveLine == "2:05 PM")
        #expect(face.lockLine == "ATP 64, Steady · Load 4.2")
        #expect(face.lockBox == ["ATP, Steady", "Load 4.2", "aim 11.5–14.5"])
        #expect(face.readyWords == "ATP, 64 of 100, Steady")
        #expect(face.smallWords == "ATP, 64 of 100, Steady. Load 4.2, aim 11.5 to 14.5")
        #expect(face.bodyWords == "ATP, 64 of 100, Steady. Load 4.2, aim 11.5 to 14.5. As of 2:05 PM. Sleep 7:42 hours")
        #expect(face.largeWords.contains("As of 2:05 PM"))
        // The food widget writes no time.
        #expect(face.bodyFoodWords == "ATP, 64 of 100, Steady. Food: Open mTOR")
    }

    /// Happy eyes only where he is lime, also where he has no arms.
    @Test(arguments: [("Charged", true), ("Steady", true), ("Low", false), ("Empty", false)])
    func loadInsideTheAimMakesHimHappyOnlyInTheLimeRanges(word: String, happy: Bool) {
        let face = face(record(seen(word: word), load: 12.6))
        for arms in [true, false] {
            #expect((Tor(face, arms: arms).eyes == .happy) == happy)
        }
        // Outside it he is not.
        let outside = WidgetFace(record(seen(word: word)), at: at(14, 30), timeZone: zone)
        #expect(outside.mood != .proud)
    }

    @Test func itIsOldAfterTwoHours() {
        #expect(face(record(), at(16, 4, 59)).live?.old == false)
        let old = face(record(seen(88, word: "Charged"), load: 12.6), at(16, 5))
        let tor = Tor(old, arms: true)
        // He keeps the number, without colour, sparks, arms or a z.
        #expect(tor.number == "88" && tor.state == .aged && tor.eyes == .shut && tor.asleep)
        #expect(!tor.z && !tor.spark && !tor.flexed && tor.pose(at: .largeWidget) == nil)
        #expect(old.liveLine == "from 2:05 PM")
        #expect(old.lockLine == "ATP 88 at 2:05 PM · Load 12.6")
        #expect(old.lockBox == ["At 2:05 PM", "Load 12.6", "aim 11.5–14.5"])
        #expect(old.readyWords == "ATP was 88 at 2:05 PM")
        #expect(old.smallWords == "ATP was 88 at 2:05 PM. Load 12.6, aim 11.5 to 14.5. Open mTOR")
        #expect(old.bodyWords == "ATP was 88 at 2:05 PM. Load 12.6, aim 11.5 to 14.5. Sleep 7:42 hours")
        // The day's Sleep, Load and aim stay: only the live number has aged.
        #expect(old.band == .go && old.sleep.text == "84" && old.load.text == "12.6" && old.aim != nil)
    }

    /// As on Today: the dim body on Night blue, white on the other three cards. An old score stays dim on all four.
    @Test func anOldLiveNumberIsWhiteOnALightCard() {
        #expect(CellPaint.aged(on: .card(.night)) == CellPaint.old(on: .card(.night)))
        for card in ScoreCard.allCases where card != .night {
            let paint = CellPaint.aged(on: .card(card))
            #expect(paint.body == .white && paint.line == CellLook.ink && !paint.dashed && paint.ink == CellLook.muted)
        }
        #expect(CellPaint.aged(on: .tint) == CellPaint.old(on: .tint))
    }

    @Test func theTimeIsWrittenAsThePagesWriteIt() {
        #expect(face(record(seen(at: at(10, 40))), at(11)).liveLine == "10:40 AM")
        #expect(face(record(seen(at: at(0, 5))), at(0, 30)).liveLine == "12:05 AM")
    }

    @Test func withNoneYetTheWidgetsKeepTheirMorningLook() {
        let none = face(record(nil))
        #expect(none.live == nil && none.liveLine == nil)
        #expect(none.lockLine == "ATP 72, Go · Load 4.2" && none.ready.text == "72")
        #expect(Tor(none, arms: true) == Tor(face(record(nil)), arms: true))
        #expect(!Tor(none, arms: true).z && Tor(none, arms: true).state == .today(.go))
    }

    @Test func itIsNeverSetBesideAnotherDaysOrNone() {
        // Another day's.
        #expect(face(record(seen(day: "2030-06-19"))).live == nil)
        // No morning ATP.
        let none = face(record(ready: nil, band: nil))
        #expect(none.live == nil && none.ready == .unknown && none.lockLine == "Open mTOR")
        // A word this version does not know.
        #expect(face(record(seen(word: "Dozy"))).ready.text == "72")
        // The next day, before the app has read the night: yesterday's morning number, dim.
        let next = face(record(), at(8, day: 21))
        #expect(next.live == nil && next.ready.text == "72" && next.ready.old && Tor(next, arms: true).z)
        #expect(next.lockLine == "Open mTOR")
    }

    @Test func theDayGoesOnPastMidnight() {
        let late = record(seen(at: at(23, 50)), until: at(7, day: 21))
        let face = face(late, at(0, 30, day: 21))
        #expect(face.live?.old == false && face.liveLine == "11:50 PM")
    }

    @Test func theOldPictureIsPlannedAndAsksForNothing() {
        let plan = WidgetFace.plan(record(), now: at(14, 30), timeZone: zone)
        #expect(plan.faces.map(\.date) == [at(14, 30), at(16, 5), at(0, day: 21)])
        #expect(plan.faces.map { $0.live?.old } == [false, true, nil])
        #expect(plan.again == at(0, day: 21))
        // Already old, or none: nothing to plan.
        #expect(WidgetFace.plan(record(), now: at(17), timeZone: zone).faces.map(\.date) == [at(17), at(0, day: 21)])
        #expect(WidgetFace.plan(record(nil), now: at(14), timeZone: zone).faces.count == 2)
        // It turns old past midnight, while the day goes on.
        let late = WidgetFace.plan(record(seen(at: at(23)), until: at(7, day: 21)), now: at(23, 10), timeZone: zone)
        #expect(late.faces.map(\.date) == [at(23, 10), at(0, day: 21), at(1, day: 21), at(7, day: 21)])
        #expect(late.faces.map { $0.live?.old } == [false, false, true, nil] && late.again == at(0, day: 21))
    }

    @Test func theWidgetsAreDrawnAgainOnlyWhenAPictureChanges() {
        func redraws(_ old: WidgetRecord?, _ new: WidgetRecord, _ now: Date = at(14, 30)) -> Bool {
            WidgetFace.redraws(from: old, to: new, now: now, timeZone: zone)
        }
        #expect(redraws(nil, record()))
        #expect(!redraws(record(), record()))
        // Worked out again within the minute, and unchanged.
        #expect(!redraws(record(), record(seen(at: at(14, 5, 40)))))
        // A later time: it is written on two widgets, and the old picture moves on all.
        #expect(redraws(record(), record(seen(at: at(14, 10)))))
        #expect(redraws(record(), record(seen(65))))
        #expect(redraws(record(), record(seen(word: "Charged"))))
        // The first of the day, and none any more.
        #expect(redraws(record(nil), record()) && redraws(record(), record(nil)))
        // One of another day shows on no widget.
        #expect(!redraws(record(nil), record(seen(day: "2030-06-19"))))
    }
}

/// `takeLive`: the copy gets the number Today shows.
@Suite struct WidgetLiveRecordTests {
    private func atp(_ value: Int, shown: Double, at time: Date, day: String = today) throws -> ReadyRecord {
        let part = #"{"number":0,"readings":{}}"#
        let text = """
            {"at":\(time.milliseconds),"day":"\(day)","value":\(value),"morning":72,"shown":\(shown),
             "read":\(time.milliseconds),"watch":"","activity":\(part),"vitals":\(part),"sleep":\(part)}
            """
        return try JSONDecoder().decode(ReadyRecord.self, from: Data(text.utf8))
    }

    @Test func itTakesTheOneThatCounts() throws {
        let folder = URL.temporaryDirectory.appending(path: "widget-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        var copy = self.copy()
        copy.takeLive(folder: folder)
        #expect(copy.live == nil)

        let log = ReadyLog(folder: folder)
        try log.take([atp(60, shown: 64, at: at(14, 5))], connected: true, now: at(14, 5))
        copy.takeLive(folder: folder)
        #expect(copy.live == .init(day: today, number: 64, word: "Steady", at: at(14, 5)))

        try log.take([atp(20, shown: 24, at: at(15))], connected: true, now: at(15))
        copy.takeLive(folder: folder)
        #expect(copy.live == .init(day: today, number: 24, word: "Low", at: at(15)))

        // No morning ATP, no live number.
        copy.body?.ready = nil
        copy.takeLive(folder: folder)
        #expect(copy.live == nil)
    }

    @Test func yesterdaysIsNotTaken() throws {
        let folder = URL.temporaryDirectory.appending(path: "widget-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        try ReadyLog(folder: folder).take(
            [atp(60, shown: 64, at: at(14), day: "2030-06-19")], connected: true, now: at(14))
        var copy = self.copy()
        copy.takeLive(folder: folder)
        #expect(copy.live == nil)
    }

    @Test func showBodyOffTakesItOut() {
        var copy = copy()
        copy.live = seen()
        copy.take(pack: Data(), scores: false)
        #expect(copy.live == nil)
        copy.live = seen()
        copy.takeLive(folder: .temporaryDirectory)
        #expect(copy.live == nil)
    }

    /// The copy in the file has it, and a file from before it reads as none.
    @Test func theFileKeepsIt() throws {
        let folder = URL.temporaryDirectory.appending(path: "widget-\(UUID().uuidString)")
        defer { try? FileManager.default.removeItem(at: folder) }
        var copy = copy()
        copy.live = seen()
        try copy.keep(in: folder)
        #expect(WidgetRecord.kept(in: folder) == copy)
        try Data(#"{"scores":true}"#.utf8).write(to: WidgetRecord.file(folder))
        #expect(WidgetRecord.kept(in: folder)?.live == nil && WidgetRecord.kept(in: folder)?.scores == true)
    }

    private func copy() -> WidgetRecord { record(nil) }
}
