import Foundation
import Testing

@testable import FuelCore

// Sleep, Ready and Load in the pack, and what the Body screen and the face parts show of them. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
private let calendar = HealthDays.calendar(utc)
private let locale = Locale(identifier: "en_US")
/// Noon on Tuesday 2030-01-01, the day the fixture pack is about.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let yesterday = "2029-12-31"
private let usual = PackBody.Usual(mean: 54, low: 46, high: 66)

private func fixture() throws -> Data {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    return try Data(contentsOf: url)
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

private func scores(_ day: String = today) -> PackBody {
    var body = PackBody(day: day)
    body.sleep = .init(day: day, value: 84)
    body.ready = .init(day: day, value: 72, band: "Go", from: 11.5, to: 14.5)
    (body.load, body.loadTop) = (.init(day: day, value: 12.6), 21)
    body.rmssd = usual
    body.resting = .init(day: day, value: 51.4)
    return body
}

private func at(_ hour: Double, _ day: Double = 0) -> Date { noon + ((hour - 12) + day * 24) * 3600 }

private func hrv(_ readings: [HRVReading], _ usual: PackBody.Usual? = usual, at date: Date = noon) -> HRVFace {
    HRVFace(readings, usual: usual, at: date, timeZone: utc, locale: locale)
}

/// ICU puts a narrow space before AM.
private func plain(_ text: String?) -> String? { text?.replacingOccurrences(of: "\u{202F}", with: " ") }

@Suite struct PackBodyTests {
    @Test func aPackWithScoresKeepsAllThePageWrote() throws {
        let page = try fixture()
        let sent = try Wire.adding(scores(), to: page)
        var pack = try JSONDecoder().decode(Pack.self, from: sent)
        #expect(pack.body == scores())
        #expect(pack.version == Wire.packVersion)
        pack.body = nil
        #expect(try pack == JSONDecoder().decode(Pack.self, from: page))
    }

    @Test func aFieldThisVersionDoesNotKnowStaysInThePack() throws {
        let sent = try Wire.adding(scores(), to: Data(#"{"format":"fuel-pack","later":{"a":1.5}}"#.utf8))
        let object = try #require(JSONSerialization.jsonObject(with: sent) as? [String: Any])
        #expect((object["later"] as? [String: Double]) == ["a": 1.5])
    }

    @Test func aPackWithoutScoresIsReadAsBefore() throws {
        let page = try fixture()
        #expect(try Wire.adding(nil, to: page) == page)
        try withFolder { folder in
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(page), now: noon)
            #expect(watch.pack != nil && watch.pack?.body == nil && !watch.needsUpdate)
            let face = try #require(BodyFace.timeline(folder: folder, now: noon, timeZone: utc).first)
            #expect([face.sleep, face.ready, face.load, face.resting] == Array(repeating: .unknown, count: 4))
            #expect(face.ready.text == "--" && face.band == nil)
            #expect(face.block == .init(title: "No scores yet", line: "Open mTOR on your iPhone."))
        }
    }

    @Test func aNewerVersionsPackLeavesTheScoresAsTheyWere() throws {
        try withFolder { folder in
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(scores(), to: fixture())), now: noon)
            let newer = try Wire.adding(scores("2030-01-02"), to: fixture())
            var message = try Wire.pack(newer)
            message["version"] = Wire.packVersion + 1
            try watch.receive(#require(Wire.received(message)), now: noon)
            #expect(watch.needsUpdate)
            #expect(watch.pack?.body == scores())
            #expect(BodyFace.timeline(folder: folder, now: noon, timeZone: utc)[0].ready.text == "72")
        }
    }

    /// `docs/watch-sync.md`, "The two colours in the pack": the Body screen and the round Load face part draw Load in
    /// the colour of the newest pack. The watch has no card, so the card's choice changes nothing there.
    @Test func theWatchDrawsLoadInTheColourOfTheNewestPack() throws {
        try withFolder { folder in
            let watch = try WatchStore(folder: folder, now: noon)
            /// What the round face part reads, and what the Body screen makes from the same pack.
            func drawn() -> [LoadColour] {
                let part = BodyFace.timeline(folder: folder, now: noon, timeZone: utc)
                let screen = BodyFace(watch.pack?.body, at: noon, timeZone: utc).coloured(by: watch.pack)
                return part.map(\.loadColour) + [screen.loadColour]
            }
            func send(_ colours: String?) throws {
                var object = try #require(
                    JSONSerialization.jsonObject(with: Wire.adding(scores(), to: fixture())) as? [String: Any])
                object["colours"] = try colours.map { try JSONSerialization.jsonObject(with: Data($0.utf8)) }
                try watch.receive(.pack(JSONSerialization.data(withJSONObject: object)), now: noon)
            }
            // No pack yet.
            #expect(drawn() == [.grape, .grape, .grape] && BodyFace(nil, at: noon).coloured(by: nil).loadColour == .grape)
            // Each of the five, with any card. Now and when the day ends have the same colour.
            for (choice, card) in zip(LoadColour.allCases, ["night", "soft", "sunshine", "violet", "night"]) {
                try send(#"{"load":"\#(choice.rawValue)","card":"\#(card)"}"#)
                #expect(drawn() == [choice, choice, choice])
                // The pack is kept, so the colour is too after the watch restarts.
                #expect(try WatchStore(folder: folder, now: noon).pack?.loadColour == choice)
            }
            // The later pick wins.
            try send(#"{"load":"sunny","card":"night"}"#)
            try send(#"{"load":"jade","card":"night"}"#)
            #expect(drawn() == [.jade, .jade, .jade])
            // A word this version does not know, something that is no word, no Load in it, and a pack of an older
            // iPhone app, which has no choices: each is the colour a new install has, and the pack still reads.
            for colours in [#"{"load":"mint","card":"night"}"#, #"{"card":"violet"}"#, "{}", nil] {
                try send(#"{"load":"jade"}"#)
                try send(colours)
                #expect(drawn() == [.grape, .grape, .grape], "\(colours ?? "none")")
                #expect(watch.pack?.body == scores() && !watch.needsUpdate)
            }
        }
    }

    /// Red is over the aim and lilac is no aim, in each of the five colours, in both looks of the watch. In one
    /// colour, as on a tinted face, no choice shows.
    @Test func overTheAimStaysRedOnTheWatchWhateverTheColour() throws {
        func face(_ load: Double, aim: Bool = true) -> BodyFace {
            var body = scores()
            body.load = .init(day: today, value: load)
            if !aim { body.ready = .init(day: today, value: 72, band: "Go") }
            return BodyFace(body, at: noon, timeZone: utc)
        }
        var pack = try JSONDecoder().decode(Pack.self, from: fixture())
        for choice in LoadColour.allCases {
            pack.colours = .init(load: choice.rawValue, card: "violet")
            for ground in [CellGround.black, .light] {
                func paint(_ face: BodyFace) -> CellPaint {
                    let face = face.coloured(by: pack)
                    return LoadCell(face).paint(face.loadColour, on: ground)
                }
                #expect(paint(face(12.6)).body == choice.colour)
                // Under the aim: the colour from the foot, and its pale tint above.
                #expect(paint(face(4.2)).body == choice.colour && paint(face(4.2)).pale == choice.pale)
                #expect(paint(face(17.3)).body == CellLook.red)
                #expect(paint(face(6.3, aim: false)).body == CellLook.lilac)
                // The light edge is for the Violet card only, which the watch does not have.
                #expect(paint(face(12.6)).edge == nil)
            }
            let tinted = face(12.6).coloured(by: pack)
            #expect(LoadCell(tinted).paint(tinted.loadColour, on: .tint) == LoadCell(tinted).paint(.first, on: .tint))
        }
    }

    private func rows(_ change: (inout [BodyScores.Row]) -> Void = { _ in }) -> [BodyScores.Row] {
        var rows = (0...30).map { day in
            var row = BodyScores.Row(k: Day.name(noon + Double(day - 30) * 86_400, timeZone: utc))
            (row.sleep, row.ready, row.load) = (80, 60, 5)
            (row.band, row.loadFrom, row.loadTo) = ("Go", 5, 6.5)
            (row.hrv, row.resting) = (40 + Double(day), 55)
            return row
        }
        change(&rows)
        return rows
    }

    @Test func eachScoreIsSentWithItsOwnDay() throws {
        let settings = try ScoreSettings.bundled()
        let body = try #require(PackBody.make(rows {
            // Today has no night yet, and some Load.
            ($0[30].sleep, $0[30].ready, $0[30].hrv, $0[30].resting, $0[30].band) = (nil, nil, nil, nil, nil)
            $0[30].load = 0.4
            $0[29].restingDaily = true
        }, settings: settings))
        #expect(body.day == today)
        #expect(body.load == .init(day: today, value: 0.4))
        #expect(body.loadTop == 21)
        #expect(body.sleep == .init(day: yesterday, value: 80))
        #expect(body.ready == .init(day: yesterday, value: 60, band: "Go", from: 5, to: 6.5))
        #expect(body.resting == .init(day: yesterday, value: 55, daily: true))
        // 40 to 69, the 30 days before today.
        #expect(body.rmssd == .init(mean: 54.5, low: 47.3, high: 61.8))
    }

    @Test func tooFewNightsMakeNoUsualAndNoReadingsNoBody() throws {
        let settings = try ScoreSettings.bundled()
        let few = PackBody.make(rows { for day in 6..<30 { $0[day].hrv = nil } }, settings: settings)
        #expect(few != nil && few?.rmssd == nil)
        #expect(PackBody.make((0...30).map { BodyScores.Row(k: "\($0)") }, settings: settings) == nil)
        try withFolder { folder in
            let none = try PackBody.make(folder: folder, now: noon, calendar: calendar)
            #expect(none == PackBody(day: today))
            // Nothing is written where the readings would be: their first read starts from no folder.
            try none.keep(in: folder)
            #expect(!FileManager.default.fileExists(atPath: folder.appending(path: "Body").path))
        }
    }

    @Test func withShowBodyOffOnlyTheScoresAreLeftOut() {
        let body = scores().withoutScores
        #expect(body.sleep == nil && body.ready == nil && body.load == nil && body.loadTop == nil && body.off == true)
        #expect(body.rmssd == usual && body.resting?.value == 51.4)
        #expect(BodyFace(body, at: noon, timeZone: utc).block.title == "No scores yet")
    }

    @Test func withNoReadingsTheWatchStillHearsThatShowBodyIsOff() throws {
        try withFolder { folder in
            let none = try PackBody.make(folder: folder, now: noon, calendar: calendar)
            // Before the first one is worked out, and after.
            for last in [nil, none] {
                let body = PackBody.sent(last, scores: false, now: noon, timeZone: utc)
                let watch = try WatchStore(folder: folder, now: noon)
                try watch.receive(.pack(Wire.adding(body, to: fixture())), now: noon)
                let face = BodyFace.timeline(folder: folder, now: noon, timeZone: utc)[0]
                #expect(face.block == .init(title: "No scores yet", line: "Connect Apple Health on your iPhone."))
                #expect(face.ready == .unknown)
            }
        }
    }

    @Test func withNoReadingsAndShowBodyOnTheWatchDoesNotAskToOpenThePhoneAgain() {
        let body = PackBody.sent(PackBody(day: today), scores: true, now: noon, timeZone: utc)
        func block(_ date: Date) -> BodyFace.Block { BodyFace(body, at: date, timeZone: utc).block }
        #expect(block(noon) == .init(title: "No readings yet", line: "Wear your watch to bed."))
        #expect(block(at(36)).line == "Open mTOR on your iPhone.")
        #expect(PackBody.sent(scores(), scores: true) == scores())
    }

    @Test func theLastOneIsKeptOverARestart() throws {
        try withFolder { folder in
            #expect(PackBody.kept(in: folder) == nil)
            try FileManager.default.createDirectory(
                at: folder.appending(path: "Body"), withIntermediateDirectories: true)
            try scores().keep(in: folder)
            #expect(PackBody.kept(in: folder) == scores())
            // It is not taken for a month of readings.
            #expect(try BodyStore(folder: folder).days(from: "2020-01-01", through: "2040-01-01").isEmpty)
        }
    }
}

@Suite struct BodyFaceTests {
    @Test func theTrendAndAWarningShowBesideTodaysReady() throws {
        var body = scores()
        body.ready?.trend = "down"
        body.warnings = [.init(id: "wrist", diff: 0.8), .init(id: "breathing", diff: 1.4)]
        let sent = try JSONDecoder().decode(PackBody.self, from: JSONEncoder().encode(body))
        #expect(sent == body)
        let face = BodyFace(sent, at: noon, timeZone: utc)
        #expect(face.trend == "7-day HRV down" && face.warning == "Wrist temp up, Breathing up")
        #expect(face.readyWords == "ATP, 72 of 100, Go, 7-day HRV down")
        #expect(face.block == .init(title: "Go", line: "Aim for Load 11.5 to 14.5"))
        // One far below usual, as a version before this one sent, is not shown.
        body.warnings = [.init(id: "wrist", diff: -0.8), .init(id: "breathing", diff: 1.4)]
        #expect(BodyFace(body, at: noon, timeZone: utc).warning == "Breathing up")
        body.warnings = [.init(id: "wrist", diff: -0.8)]
        #expect(BodyFace(body, at: noon, timeZone: utc).warning == nil)
        // Neither is carried into the next day.
        let later = BodyFace(body, at: at(36), timeZone: utc)
        #expect(later.trend == nil && later.warning == nil)
        let off = BodyFace(body.withoutScores, at: noon, timeZone: utc)
        #expect(off.trend == nil && off.warning == nil && body.withoutScores.warnings == nil)
    }

    @Test func aNightWithNoNumberSaysWhy() {
        func line(_ why: String?) -> String {
            var body = scores()
            (body.ready, body.why) = (nil, why)
            return BodyFace(body, at: noon, timeZone: utc).block.line
        }
        #expect(line("noSleep") == "No sleep was recorded.")
        #expect(line("nightAhead") == "It needs your night’s sleep.")
        #expect(line("noHRV") == "No variability readings.")
        #expect(line("fewHRV") == "Too few variability readings.")
        #expect(line(nil) == "Needs last night’s readings.")
        // A reason a newer phone sends is passed over.
        #expect(line("later") == "Needs last night’s readings.")
    }

    @Test func todaysScoresShowInFull() {
        let face = BodyFace(scores(), at: noon, timeZone: utc)
        #expect([face.sleep.text, face.ready.text, face.load.text, face.resting.text] == ["84", "72", "12.6", "51"])
        #expect(abs(face.load.part - 0.6) < 0.001 && face.ready.part == 0.72)
        #expect(!face.sleep.old && !face.ready.old && !face.load.old && !face.resting.old)
        #expect(face.band == .go)
        #expect(face.block == .init(title: "Go", line: "Aim for Load 11.5 to 14.5"))
        #expect(face.readyWords == "ATP, 72 of 100, Go")
    }

    @Test func anOldScoreIsDimmedWithNoBand() {
        let face = BodyFace(scores(yesterday), at: noon, timeZone: utc)
        #expect(face.ready.text == "72" && face.ready.old && face.sleep.old && face.load.old && face.resting.old)
        #expect(face.band == nil)
        #expect(face.block == .init(title: "No ATP today", line: "Open mTOR on your iPhone."))
        #expect(face.loadWords == "Load 12.6, from an earlier day")
    }

    @Test func aScoreTurnsOldAtMidnightWithNothingFromThePhone() throws {
        try withFolder { folder in
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(scores(), to: fixture())), now: noon)
            let faces = BodyFace.timeline(folder: folder, now: noon, timeZone: utc)
            #expect(faces.map(\.ready.old) == [false, true])
            #expect(faces.map(\.date) == [noon, at(24)])
        }
    }

    @Test func aPhoneAppFromBeforeLoadRanTo21StillFillsTheRingRight() {
        var older = scores()
        (older.load, older.loadTop) = (.init(day: today, value: 6.3), nil)
        let face = BodyFace(older, at: noon, timeZone: utc)
        #expect(face.load.text == "6.3" && abs(face.load.part - 0.63) < 0.001)
    }

    @Test func theLoadRangeIsWrittenAsOnThePhone() {
        func line(_ from: Double?, _ to: Double?) -> String {
            var body = scores()
            body.ready = .init(day: today, value: 30, band: "Rest", from: from, to: to)
            return BodyFace(body, at: noon, timeZone: utc).block.line
        }
        #expect(line(6.5, 8) == "Aim for Load 6.5 to 8")
        #expect(line(0, 2.5) == "Aim for Load under 2.5")
        #expect(line(nil, nil) == "No Load range yet")
    }

    @Test func aDayWithoutReadySaysWhy() {
        var body = scores()
        body.ready = nil
        #expect(BodyFace(body, at: noon, timeZone: utc).block.title == "No ATP today")
        body.learning = true
        #expect(BodyFace(body, at: noon, timeZone: utc).block.title == "Learning your usual")
    }

    @Test(arguments: [
        (BodyFace.Band.go, 72.0, 11.5, 14.5, "Aim for Load 11.5 to 14.5"),
        (.easeOff, 47, 9, 11.5, "Aim for Load 9 to 11.5"),
        (.rest, 31, 0, 9, "Aim for Load under 9"),
    ])
    func theRectangleAndTheLineInEachBand(
        band: BodyFace.Band, value: Double, from: Double, to: Double, range: String
    ) {
        var body = scores()
        body.ready = .init(day: today, value: value, band: band.rawValue, from: from, to: to)
        let face = BodyFace(body, at: noon, timeZone: utc)
        let number = String(Int(value))
        #expect(face.band == band && !face.ready.old && face.ready.part == value / 100)
        #expect(face.block == .init(title: band.rawValue, line: range))
        #expect(face.under == [.init(text: "SLEEP 84", old: false), .init(text: "LOAD 12.6", old: false)])
        #expect(face.line == "ATP \(number), \(band.rawValue) · LOAD 12.6")
        #expect(face.wideWords == "ATP, \(number) of 100, \(band.rawValue). \(range). Sleep 84. Load 12.6")
    }

    @Test func anOldScoreInTheRectangleHasNoBandAndNoRange() {
        let face = BodyFace(scores(yesterday), at: noon, timeZone: utc)
        #expect(face.ready.text == "72" && face.ready.old && face.band == nil)
        #expect(face.block == .init(title: "No ATP today", line: "Open mTOR on your iPhone."))
        #expect(face.under == [.init(text: "SLEEP 84", old: true), .init(text: "LOAD 12.6", old: true)])
        #expect(face.line == "ATP -- · LOAD --")
        #expect(
            face.wideWords == "ATP, 72 of 100, from an earlier day. No ATP today. Open mTOR on your iPhone. "
                + "Sleep 84, from an earlier day. Load 12.6, from an earlier day")
    }

    @Test func withNoReadyTodaySomeSleepAndLoadStillShow() {
        var body = scores()
        body.ready = nil
        body.sleep = nil
        let face = BodyFace(body, at: noon, timeZone: utc)
        #expect(face.under == [.init(text: "SLEEP --", old: false), .init(text: "LOAD 12.6", old: false)])
        #expect(face.line == "ATP -- · LOAD 12.6")
    }

    @Test func inTheLineEachOldNumberIsDashesByItself() {
        var body = scores()
        body.load = .init(day: yesterday, value: 12.6)
        #expect(BodyFace(body, at: noon, timeZone: utc).line == "ATP 72, Go · LOAD --")
        body = scores(yesterday)
        body.load = .init(day: today, value: 0.4)
        #expect(BodyFace(body, at: noon, timeZone: utc).line == "ATP -- · LOAD 0.4")
    }

    @Test func withNoScoreOrShowBodyOffThereAreDashesAndTheWhy() {
        for (body, title) in [(nil, "No scores yet"), (scores().withoutScores, "No scores yet")] {
            let face = BodyFace(body, at: noon, timeZone: utc)
            #expect(face.ready == .unknown && face.band == nil && face.block.title == title)
            #expect(face.line == "ATP -- · LOAD --")
            #expect(face.under.isEmpty)
            #expect(face.wideWords == "ATP, no number yet. \(title). \(face.block.line.dropLast())")
        }
    }

    @Test func everyBandOfTheRulesHasItsColour() throws {
        #expect(try ScoreSettings.bundled().ready.bands.map(\.word) == BodyFace.Band.allCases.map(\.rawValue))
    }
}

@Suite struct HRVFaceTests {
    @Test func theNewestReadingCountsInAnyOrder() {
        let face = hrv([.init(at: at(9.5), ms: 62.4), .init(at: at(3), ms: 40), .init(at: at(8), ms: 90)])
        #expect(face.text == "62" && face.known && !face.old)
        #expect(face.against == "8 above usual")
        #expect(plain(face.read) == "READ 9:30 AM")
        #expect(face.label == "HRV NOW")
        // One from the future, after the watch's clock was set back, is not the newest.
        #expect(hrv([.init(at: at(9), ms: 62), .init(at: at(15), ms: 20)]).text == "62")
    }

    @Test func thePlaceIsWithinTheUsualRange() {
        func place(_ ms: Double, _ range: PackBody.Usual? = usual) -> Double? {
            hrv([.init(at: at(9), ms: ms)], range).place
        }
        #expect(place(46) == 0 && place(56) == 0.5 && place(66) == 1)
        #expect(place(20) == 0 && place(120) == 1)
        #expect(place(56, nil) == nil)
        let flat = PackBody.Usual(mean: 50, low: 50, high: 50)
        #expect(place(50, flat) == 0.5 && place(49, flat) == 0 && place(51, flat) == 1)
    }

    @Test func withNoUsualTheNumberAndItsTimeStay() {
        let face = hrv([.init(at: at(9), ms: 62)], nil)
        #expect(face.text == "62" && face.read != nil && face.against == nil && face.usualHeight == nil)
    }

    @Test func aReadingFromBeforeTodayIsOldAndNamesItsDay() {
        let face = hrv([.init(at: at(21, -1), ms: 54)])
        #expect(face.old && face.text == "54" && face.label == "HRV" && face.line.isEmpty)
        #expect(face.against == "Same as usual")
        #expect(plain(face.read) == "READ MON 9:00 PM")
        #expect(plain(hrv([.init(at: at(21, -20), ms: 54)]).read)?.hasPrefix("READ DEC 12") == true)
    }

    @Test func withNoReadingItShowsTwoDashes() {
        let face = hrv([])
        #expect(face.text == "--" && !face.known && !face.old && face.place == nil && face.read == nil)
    }

    @Test func todaysReadingsMakeTheLine() {
        let face = hrv([
            .init(at: at(22, -1), ms: 200), .init(at: at(6), ms: 44), .init(at: at(8), ms: 64), .init(at: at(10), ms: 54),
        ])
        #expect(face.line == [.init(x: 0, y: 0), .init(x: 0.5, y: 1), .init(x: 1, y: 0.5)])
        #expect(face.usualHeight == 0.5)
        #expect(hrv([.init(at: at(6), ms: 54)]).line == [.init(x: 1, y: 0.5)])
    }

    @Test func aLockedOrEmptyHealthKeepsTheLastReadings() throws {
        try withFolder { folder in
            #expect(HRVLog.kept(in: folder).isEmpty)
            let readings = [HRVReading(at: at(9), ms: 62)]
            #expect(HRVLog.keep(readings, in: folder) == readings)
            #expect(HRVLog.keep([], in: folder) == readings)
            #expect(HRVLog.kept(in: folder) == readings)
        }
    }

    @Test func atMidnightTheReadingTurnsOldAndTheUsualComesFromThePack() throws {
        try withFolder { folder in
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(scores(), to: fixture())), now: noon)
            let faces = HRVFace.timeline(
                [.init(at: at(9), ms: 62)], folder: folder, now: noon, timeZone: utc)
            #expect(faces.map(\.old) == [false, true])
            #expect(faces[0].place == 0.8)
        }
    }
}
