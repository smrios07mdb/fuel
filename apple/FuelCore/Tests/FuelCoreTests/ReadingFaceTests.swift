import Foundation
import Testing

@testable import FuelCore

// Today's readings on the watch face (`docs/design/dec31-watch-readings`, part 3). Every number is made up.
private let zone = TimeZone(identifier: "America/New_York")!
private let calendar = HealthDays.calendar(zone)
private let today = "2030-06-20"
private let english = Locale(identifier: "en_US")

private func time(_ day: Int, _ hour: Int, _ minute: Int = 0) -> Date {
    calendar.date(from: DateComponents(year: 2030, month: 6, day: day, hour: hour, minute: minute))!
}

private func number(
    _ id: String, _ value: Double?, diff: Double? = nil, usual: Double? = 1, tone: String? = nil
) -> BodyScreen.Number {
    BodyScreen.Number(id: id, value: value, usual: usual, diff: diff, tone: tone)
}

private let ten: [BodyScreen.Number] = [
    number("hrv", 62, diff: 4, tone: "good"), number("resting", 51, diff: -2, tone: "good"),
    number("breathing", 14.6, diff: 0.8, tone: "look"), number("steps", 6240, diff: 410, tone: "good"),
    number("onTime", 86, diff: -5, tone: "look"), number("burn", 1480, diff: -60),
    number("wrist", 35.8, diff: 0.1), number("vo2max", 46.2, diff: 0.4, tone: "good"), number("weight", nil),
    number("asleep", 25_920, diff: -1440, tone: "look"),
]

private func pack(
    _ numbers: [BodyScreen.Number]? = ten, chosen: [String]? = ["hrv", "resting"], day: String = today,
    counted: Date? = time(20, 14, 10), off: Bool? = nil, unit: String = "lb"
) throws -> Pack {
    let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
    var pack = try JSONDecoder().decode(Pack.self, from: Data(contentsOf: url))
    var body = PackBody(day: day)
    (body.numbers, body.counted, body.off) = (numbers, counted.map { $0.timeIntervalSince1970 * 1000 }, off)
    (pack.body, pack.chosen, pack.unit) = (body, chosen, unit)
    return pack
}

/// The system sets a narrow space before "PM".
private func plain(_ text: String) -> String { text.replacingOccurrences(of: "\u{202F}", with: " ") }

private func item(
    _ id: String, _ pack: Pack?, weight: Pack.Weight? = nil, at date: Date = time(20, 14, 30)
) -> ReadingFace.Item {
    ReadingFace.item(id, pack, weight: weight, at: date, timeZone: zone, locale: english)
}

/// A round part as it reads: number, arrow, and "dim".
private func round(_ item: ReadingFace.Item) -> String {
    [item.small, item.up.map { $0 ? "▲" : "▼" }, item.dim ? "dim" : nil].compactMap { $0 }.joined(separator: " ")
}

/// A line of the wide part: name, number, arrow and distance or the time, and "dim".
private func line(_ item: ReadingFace.Item) -> String {
    let mark = item.time.map(plain) ?? item.amount.map { (item.up.map { $0 ? "▲" : "▼" } ?? "") + $0 }
    return [item.short, item.number, mark, item.dim ? "dim" : nil].compactMap { $0 }.joined(separator: " | ")
}

@Suite struct ReadingFaceTests {
    @Test func theTenRoundPartsOnADayWithEverything() throws {
        let sent = try pack()
        #expect(ReadingFace.ids.count == 10 && Set(ReadingFace.ids) == Set(ten.map(\.id)))
        #expect(ReadingFace.ids.map { round(item($0, sent)) } == [
            "62 ▲", "51 ▼", "14.6 ▲", "86 ▼", "6.2k ▲", "1.5k ▼", "7:12 ▼", "––", "35.8 ▲", "46.2 ▲",
        ])
        #expect(item("hrv", sent).tone == .good)
        #expect(item("onTime", sent).tone == .look)
        #expect(item("burn", sent).tone == .neither)
    }

    @Test func theWidePartHoldsTheFirstTwoOfHisOrder() throws {
        func wide(_ chosen: [String]) throws -> [String] {
            ReadingFace.wide(try pack(chosen: chosen), weight: nil, at: time(20, 14, 30), timeZone: zone, locale: english)
                .items.map(line)
        }
        #expect(try wide(["hrv", "resting", "steps"]) == ["HRV | 62 | ▲4", "Resting HR | 51 | ▼2"])
        #expect(try wide(["steps", "burn"]) == ["Steps | 6,240 | ▲410", "Burn | 1,480 | ▼60"])
        #expect(try wide(["asleep", "breathing"]) == ["Sleep | 7:12 | ▼24 min", "Breathing | 14.6 | ▲0.8"])
        // One that this version does not know is passed over, and one ticked reading is one line.
        #expect(try wide(["later", "wrist"]) == ["Wrist temp | 35.8 | ▲0.1"])
        #expect(try wide(["vo2max", "onTime"]) == ["VO2 max | 46.2 | ▲0.4", "On time | 86 | ▼5"])
    }

    @Test func theWidePartSaysWhyThereIsNoNumber() throws {
        func note(_ pack: Pack?) -> String? { ReadingFace.wide(pack, weight: nil, at: time(20, 14, 30)).note }
        #expect(note(nil) == "Open mTOR on your iPhone.")
        #expect(try note(pack(off: true)) == "Connect Apple Health on your iPhone.")
        #expect(try note(pack(chosen: nil)) == "Update mTOR on your iPhone.")
        #expect(try note(pack(chosen: [])) == "Choose numbers on your iPhone: Today, then Edit.")
        #expect(try note(pack()) == nil)
        // A round part has only room for two dashes.
        #expect(try round(item("hrv", pack(off: true))) == "––")
        #expect(round(item("hrv", nil)) == "––")
        #expect(try round(item("later", pack())) == "––")
    }

    @Test func aMissingNumberIsTwoDashes() throws {
        let sent = try pack([number("hrv", nil, usual: 60)])
        let none = item("hrv", sent)
        #expect(round(none) == "––" && line(none) == "HRV | ––" && none.spoken == "Heart rate variability, no number")
        #expect(round(item("resting", sent)) == "––")
    }

    @Test func noUsualYetIsTheNumberWithNoArrowAndSameSaysSame() throws {
        let sent = try pack([number("hrv", 62, usual: nil), number("resting", 51, diff: 0)])
        #expect(line(item("hrv", sent)) == "HRV | 62")
        #expect(item("hrv", sent).spoken == "Heart rate variability, 62 milliseconds, No usual yet")
        #expect(line(item("resting", sent)) == "Resting HR | 51 | Same")
        #expect(item("resting", sent).spoken == "Resting heart rate, 51 beats a minute, Same as usual")
    }

    @Test func aNumberFromAnEarlierDayIsDimWithNoArrowExceptVO2Max() throws {
        let sent = try pack(day: "2030-06-19", counted: time(19, 22))
        let dim = ["hrv", "resting", "breathing", "onTime", "steps", "burn", "asleep", "wrist"]
        for id in dim {
            let old = item(id, sent)
            #expect(old.dim && old.up == nil && old.amount == nil && old.time == nil, "\(id)")
            #expect(old.spoken.hasSuffix(", from an earlier day"), "\(old.spoken)")
        }
        #expect(line(item("steps", sent)) == "Steps | 6,240 | dim")
        let vo2 = item("vo2max", sent)
        #expect(round(vo2) == "46.2 ▲" && !vo2.dim && vo2.tone == .good)
    }

    @Test func weightIsTwoDashesUntilItIsLoggedToday() throws {
        let logged = try pack(ten.map { $0.id == "weight" ? number("weight", 82.5, diff: -0.4, usual: 83) : $0 })
        let now = Pack.Weight(day: today, kg: 82.5)
        #expect(line(item("weight", logged, weight: now)) == "Weight | 181.9 | ▼0.4")
        // From 100 up the round part has no room for the tenth.
        #expect(round(item("weight", logged, weight: now)) == "182 ▼")
        #expect(item("weight", logged, weight: now).spoken == "Weight, 181.9 pounds, 0.4 below usual")
        var metric = logged
        metric.unit = "kg"
        #expect(round(item("weight", metric, weight: now)) == "82.5 ▼")

        // Logged on the watch, and not yet in the iPhone's list: the number with no arrow.
        let mine = item("weight", try pack(), weight: now)
        #expect(line(mine) == "Weight | 181.9" && !mine.dim)
        #expect(mine.spoken == "Weight, 181.9 pounds")

        // Yesterday's weight is not today's, however the list was sent.
        let before = try pack(day: "2030-06-19")
        #expect(round(item("weight", before, weight: Pack.Weight(day: "2030-06-19", kg: 82.5))) == "––")
        #expect(round(item("weight", before, weight: now)) == "182")
        #expect(round(item("weight", try pack())) == "––")
    }

    @Test func stepsAndBurnCountedOverAnHourAgoAreDimAndSayTheTime() throws {
        let sent = try pack(counted: time(20, 14, 10))
        #expect(round(item("steps", sent, at: time(20, 15, 10))) == "6.2k ▲")
        let late = item("steps", sent, at: time(20, 15, 11))
        #expect(round(late) == "6.2k dim" && line(late) == "Steps | 6,240 | 2:10 PM | dim")
        #expect(plain(late.spoken) == "Steps, 6,240, counted by 2:10 PM")
        #expect(line(item("burn", sent, at: time(20, 16))) == "Burn | 1,480 | 2:10 PM | dim")
        #expect(item("burn", sent).spoken == "Burn from your watch, 1,480 kilocalories so far, 60 below usual")
        #expect(item("steps", sent).spoken == "Steps, 6,240 so far, 410 above usual")
        // Nothing else grows old in an hour.
        #expect(!item("hrv", sent, at: time(20, 23)).dim)
    }

    @Test func theRoundPartShortensStepsAndBurnToFourCharacters() throws {
        func small(_ steps: Double) throws -> String { item("steps", try pack([number("steps", steps)])).small }
        #expect(try small(840) == "840")
        #expect(try small(1000) == "1.0k")
        #expect(try small(6249) == "6.2k")
        #expect(try small(9949) == "9.9k")
        #expect(try small(9960) == "10k")
        #expect(try small(12_480) == "12k")
    }

    @Test func restingHeartRateShowsAppleSValueAlikeAndSaysIt() throws {
        var daily = number("resting", 54, diff: 1, tone: "look")
        daily.daily = true
        let resting = item("resting", try pack([daily]))
        #expect(round(resting) == "54 ▲")
        #expect(resting.spoken == "Resting heart rate, 54 beats a minute, 1 above usual, Apple’s value for the day")
    }

    @Test func vo2MaxSaysItsDayOutLoudOnly() throws {
        var measured = number("vo2max", 46.2, diff: 0.4, tone: "good")
        measured.measured = "2030-06-01"
        let vo2 = item("vo2max", try pack([measured]))
        #expect(round(vo2) == "46.2 ▲")
        #expect(vo2.spoken == "VO2 max, 46.2 millilitres a kilo a minute, 0.4 above usual, on Jun 1")
    }

    @Test func voiceOverSaysHoursInWords() throws {
        #expect(try item("asleep", pack()).spoken == "Hours of sleep, 7 hours 12 minutes, 24 minutes below usual")
    }

    @Test func aPartChangesByItselfAnHourAfterTheCountAndWhenTheDayEnds() throws {
        let sent = try pack()
        #expect(
            ReadingFace.moments(sent.body, now: time(20, 14, 30), timeZone: zone)
                == [time(20, 14, 30), time(20, 15, 10) + 1, time(21, 0)])
        #expect(
            ReadingFace.moments(sent.body, now: time(20, 16), timeZone: zone) == [time(20, 16), time(21, 0)])
        #expect(ReadingFace.moments(nil, now: time(20, 16), timeZone: zone) == [time(20, 16), time(21, 0)])
    }

    @Test func thePartsReadWhatTheWatchAppKept() throws {
        let folder = FileManager.default.temporaryDirectory.appending(path: "reading-face-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let now = time(20, 14, 30)
        #expect(ReadingFace.Kept(folder: folder, now: now, timeZone: zone).wide(at: now).note == "Open mTOR on your iPhone.")

        let store = try WatchStore(folder: folder, now: now)
        try store.receive(.pack(JSONEncoder().encode(pack(chosen: ["hrv", "weight"]))), now: now)
        try store.log(Entry.weight(tenths: 1814, unit: "lb", at: now, timeZone: zone))
        let kept = ReadingFace.Kept(folder: folder, now: now, timeZone: zone)
        #expect(kept.moments == [now, time(20, 15, 10) + 1, time(21, 0)])
        #expect(kept.wide(at: now).items.map(line) == ["HRV | 62 | ▲4", "Weight | 181.4"])
        #expect(kept.item("steps", at: now).small == "6.2k")
        #expect(kept.item("steps", at: time(20, 15, 10) + 1).dim)
    }

    @Test func thePartsAreDrawnAgainOnlyWhenWhatTheyShowChanged() throws {
        func source(_ pack: Pack?, _ weight: Pack.Weight? = nil) -> ReadingFace.Source {
            ReadingFace.Source(pack, weight: weight)
        }
        let sent = try pack()
        var same = sent
        same.at += 60_000
        #expect(source(sent) == source(same))
        #expect(try source(sent) != source(pack(chosen: ["steps"])))
        #expect(try source(sent) != source(pack(counted: time(20, 14, 20))))
        #expect(try source(sent) != source(pack([number("hrv", 63)])))
        #expect(source(sent) != source(sent, Pack.Weight(day: today, kg: 82.5)))
        #expect(source(nil) != source(sent))
    }
}

// The ten drawings (`ReadingIcons.swift`, which `apple/reading-icons.mjs` writes from the page's own).
@Suite struct ReadingIconTests {
    @Test func everyReadingHasADrawingInItsBox() {
        #expect(Set(ReadingIcon.drawings.keys) == Set(ReadingFace.ids))
        for id in ReadingFace.ids {
            let pieces = ReadingIcon.pieces(id)
            #expect(!pieces.isEmpty, "\(id)")
            for piece in pieces {
                #expect(piece.width > 0 && piece.path.count > 1, "\(id)")
                guard case .move = piece.path[0] else {
                    Issue.record("\(id) has a piece that does not start with a move")
                    continue
                }
                let points = piece.path.flatMap { step -> [Tor.Point] in
                    switch step {
                    case .move(let to), .line(let to): [to]
                    case .curve(let one, let two, let to): [one, two, to]
                    case .quad(let control, let to): [control, to]
                    case .close: []
                    }
                }
                for point in points {
                    #expect((-1...33).contains(point.x) && (-1...33).contains(point.y), "\(id) \(point)")
                }
            }
        }
        #expect(ReadingIcon.pieces("later").isEmpty)
    }

    @Test func aPathReadsAsItsSteps() {
        let (a, b, c) = (Tor.Point(x: 1, y: -2.5), Tor.Point(x: 3, y: 4), Tor.Point(x: 5, y: 6))
        #expect(
            ReadingIcon.steps("M1 -2.5L3 4C1 -2.5 3 4 5 6Q3 4 5 6Z")
                == [.move(a), .line(b), .curve(a, b, c), .quad(b, c), .close])
        #expect(ReadingIcon.steps("") == [])
    }
}
