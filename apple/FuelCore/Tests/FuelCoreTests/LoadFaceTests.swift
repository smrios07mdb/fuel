import Foundation
import Testing

@testable import FuelCore

// The three looks of the round Load face part, which one a day gets, and the choice on Settings. All data is made up.

private let utc = TimeZone(identifier: "UTC")!
/// Noon on Tuesday 2030-01-01.
private let noon = Date(timeIntervalSince1970: 1_893_499_200)
private let today = "2030-01-01"
private let yesterday = "2029-12-31"

private func body(
    _ load: Double?, from: Double? = 11.5, to: Double? = 14.5, top: Double? = 21, loadDay: String = today,
    readyDay: String = today
) -> PackBody {
    var body = PackBody(day: today)
    body.load = load.map { .init(day: loadDay, value: $0) }
    body.loadTop = top
    body.ready = .init(day: readyDay, value: 72, band: "Go", from: from, to: to)
    return body
}

private func drawing(_ body: PackBody?) -> LoadDrawing { LoadDrawing(BodyFace(body, at: noon, timeZone: utc)) }

private func near(_ a: Double?, _ b: Double) -> Bool { a.map { abs($0 - b) < 0.001 } ?? false }

private func count(_ fibres: [LoadDrawing.Fibre], _ kind: LoadDrawing.Fibre.Kind) -> Int {
    fibres.filter { $0.kind == kind }.count
}

@Suite struct LoadDrawingTests {
    /// Load, the stripes with pink, where pink starts in the highest of them, the beats, and the fibres done and
    /// still to do. The aim is 11.5 to 14.5.
    @Test(arguments: [
        (4.2, 2, 42.7, [LoadDrawing.Beat.Kind.done, .missing], 4, 6),
        (9.8, 4, 29.6333, [.done, .missing], 9, 1),
        (12.6, 5, 23.1, [.done, .done], 11, 0),
        (17.3, 6, 12.1333, [.done, .done, .over], 16, 0),
    ])
    func eachLoadThroughADay(
        load: Double, stripes: Int, level: Double, beats: [LoadDrawing.Beat.Kind], done: Int, aimed: Int
    ) {
        let part = drawing(body(load))
        #expect(part.state == .today)
        #expect(part.number == String(load))
        let lit = part.stripes.filter { $0.lit != nil }
        #expect(lit.count == stripes)
        #expect(near(lit.last?.lit, level))
        // Every stripe under the highest one is full.
        #expect(lit.dropLast().allSatisfy { $0.lit == $0.span.top })
        #expect(part.beats.map(\.kind) == beats)
        #expect(count(part.fibres, .done) == done)
        #expect(count(part.fibres, .aim) == aimed)
        #expect(count(part.fibres, .rest) == 19 - done - aimed)
        // The pill runs from the low end of the aim to the high end, whatever the Load.
        #expect(near(part.pill?.top, 18.6667) && near(part.pill?.bottom, 25.6667))
    }

    @Test func aBeatPastTheHighEndOfTheAimIsOver() {
        #expect(drawing(body(19)).beats.map(\.kind) == [.done, .done, .done, .over])
        #expect(drawing(body(21)).beats.map(\.kind) == [.done, .done, .done, .over])
    }

    /// 11 shows two beats of a full two, and 10 fibres of a full 10: one mark is still left to do.
    @Test func underTheAimTheLastMarkIsAlwaysLeftToDo() {
        let part = drawing(body(11.3))
        #expect(part.beats.map(\.kind) == [.done, .missing])
        #expect(count(part.fibres, .done) == 9 && count(part.fibres, .aim) == 1)
        // At the low end it is reached.
        let there = drawing(body(11.5))
        #expect(there.beats.map(\.kind) == [.done, .done])
        #expect(count(there.fibres, .done) == 10 && count(there.fibres, .aim) == 0)
    }

    /// A low end that rounds to no beat still shows one to do.
    @Test func aSmallAimHasABeatAndAFibreToDo() {
        let part = drawing(body(0.2, from: 1, to: 4))
        #expect(part.beats.map(\.kind) == [.missing])
        #expect(count(part.fibres, .aim) == 1 && count(part.fibres, .done) == 0)
    }

    /// 15 and 14.5 round to the same beat, and the last one is past the aim all the same.
    @Test func overTheAimTheLastBeatIsAlwaysSun() {
        #expect(drawing(body(14.6)).beats.map(\.kind) == [.done, .done, .over])
        #expect(drawing(body(1.2, from: 0, to: 1)).beats.map(\.kind) == [.over])
        #expect(drawing(body(19, from: 2, to: 5)).beats.map(\.kind) == [.done, .over, .over, .over])
        // Also at the high end of the aim it is not over.
        #expect(drawing(body(14.5)).beats.map(\.kind) == [.done, .done, .done])
    }

    @Test func anIPhoneWidgetDrawsFromItsOwnFace() {
        var kept = WidgetRecord.Body(day: today, loadTop: 21)
        (kept.ready, kept.load, kept.band, kept.from, kept.to) = (72, 9.8, "Go", 11.5, 14.5)
        let record = WidgetRecord(scores: true, body: kept)
        let part = LoadDrawing(WidgetFace(record, at: noon, timeZone: utc))
        #expect(part == drawing(body(9.8)))
        // An old score is shown as none there.
        let later = LoadDrawing(WidgetFace(record, at: noon + 86_400, timeZone: utc))
        #expect(later == drawing(nil))
    }

    @Test func theBeatsStandInTheMiddle() {
        #expect(drawing(body(4.2)).beats.map { ($0.x * 10).rounded() / 10 } == [16.6, 28])
        let four = drawing(body(19)).beats
        #expect(near(four.first?.x, 5.2) && near(four.last.map { $0.x + LoadDrawing.beatWidth }, 50.8))
    }

    @Test func theFibresAreTheDrawingsAndTurnPinkFromTheFootUp() {
        let fibres = drawing(body(4.2)).fibres
        #expect(fibres.count == 19)
        // The foot row of 3, then one fibre of the row of 4 above it, from the left.
        #expect(near(fibres[0].x, 21.2) && near(fibres[0].y, 51.7776) && near(fibres[2].x, 34.8))
        #expect(near(fibres[3].x, 17.8) && near(fibres[3].y, 45.8888))
        #expect(fibres.map(\.kind).prefix(4).allSatisfy { $0 == .done })
        #expect(near(fibres[18].x, 34.8) && near(fibres[18].y, 28.2224))
        // The number's baseline is at 22.6, so no fibre is behind it.
        #expect(fibres.allSatisfy { $0.y - LoadDrawing.fibreRadius > 22.6 })
        // No fibre leaves the box.
        let room = LoadDrawing.box - LoadDrawing.fibreRadius
        #expect(fibres.allSatisfy { min($0.x, $0.y) >= LoadDrawing.fibreRadius && max($0.x, $0.y) <= room })
    }

    @Test func nothingToDoneAndAllTheWayFull() {
        let none = drawing(body(0))
        #expect(none.stripes.allSatisfy { $0.lit == nil } && count(none.fibres, .done) == 0)
        #expect(none.beats.map(\.kind) == [.missing, .missing])
        let full = drawing(body(21))
        #expect(full.stripes.allSatisfy { $0.lit == $0.span.top } && count(full.fibres, .done) == 19)
    }

    @Test func withNoAimThereIsNoLime() {
        for body in [body(9.8, from: nil, to: nil), body(9.8, readyDay: yesterday)] {
            let part = drawing(body)
            #expect(part.state == .today && part.pill == nil)
            #expect(part.beats.map(\.kind) == [.done, .done])
            #expect(count(part.fibres, .aim) == 0)
        }
    }

    @Test(arguments: [nil, 0.0] as [Double?])
    func aRangeUnderANumberStartsAtNothing(from: Double?) {
        let part = drawing(body(4.2, from: from, to: 8))
        #expect(near(part.pill?.top, 33.8333) && near(part.pill?.bottom, 52.5))
        // Nothing is left to reach the low end.
        #expect(part.beats.map(\.kind) == [.done])
        #expect(count(part.fibres, .aim) == 0)
    }

    @Test func anOldScoreHasNoLime() {
        let part = drawing(body(9.2, loadDay: yesterday))
        #expect(part.state == .old && part.number == "9.2")
        #expect(part.pill == nil)
        // Three full stripes. The 0.2 left over is inside the gap under the fourth.
        #expect(part.stripes.filter { $0.lit != nil }.count == 3)
        #expect(part.beats.map(\.kind) == [.done, .done])
        #expect(count(part.fibres, .done) == 8 && count(part.fibres, .aim) == 0)
    }

    @Test func noScoreIsTwoDashesOnTheUnlitShape() {
        for part in [drawing(body(nil)), drawing(nil)] {
            #expect(part.state == .noScore && part.number == "--")
            #expect(part.pill == nil && part.beats.isEmpty)
            #expect(part.stripes.count == 7 && part.stripes.allSatisfy { $0.lit == nil })
            #expect(count(part.fibres, .rest) == 19)
        }
    }

    /// A phone app from before Load ran to 21 sends no top, and its Load and aim run to 10.
    @Test func aPackOnTheOldScaleDrawsTheSame() {
        let old = drawing(body(6, from: 5.5, to: 7, top: nil))
        let new = drawing(body(12.6, from: 11.55, to: 14.7))
        #expect(old.number == "6.0")
        #expect(old.stripes == new.stripes && old.fibres == new.fibres)
        #expect(near(old.pill?.top, new.pill?.top ?? 0))
    }

    @Test func anAimOffTheScaleOrBackwardsIsHeldInside() {
        #expect(BodyFace(body(9, from: 25, to: 30), at: noon, timeZone: utc).loadAim == 1...1)
        #expect(BodyFace(body(9, from: 14, to: 7), at: noon, timeZone: utc).loadAim == (14.0 / 21)...(14.0 / 21))
        #expect(BodyFace(body(9, top: 0), at: noon, timeZone: utc).loadAim == nil)
    }
}

private func day(_ name: String, _ hour: Int = 12, _ minute: Int = 0, _ zone: TimeZone = utc) -> Date {
    let calendar = HealthDays.calendar(zone)
    let start = HealthDays.start(of: name, calendar: calendar)!
    return calendar.date(bySettingHour: hour, minute: minute, second: 0, of: start)!
}

private func withFolder(_ body: (URL) throws -> Void) throws {
    let folder = FileManager.default.temporaryDirectory.appending(path: "fuel-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: folder) }
    try body(folder)
}

@Suite struct LoadLookTests {
    /// The dates and their looks are in a file the page's tests read too, so the two rules cannot drift apart. It has
    /// the first days, both clock changes, a new year, a leap day and a clock set back before the first day.
    @Test func theDayPicksTheLook() throws {
        let url = try #require(Bundle.module.url(forResource: "load-days", withExtension: "json", subdirectory: "Fixtures"))
        let days = try JSONDecoder().decode([String: String].self, from: Data(contentsOf: url))
        #expect(days.count >= 10)
        for (name, look) in days {
            #expect(LoadLook.daily(day(name), timeZone: utc).rawValue == look, "\(name)")
        }
    }

    /// Also over both clock changes, where a day is not 24 hours.
    @Test func theLookChangesAtTheWatchsMidnightOnly() {
        let zone = TimeZone(identifier: "America/New_York")!
        for name in ["2026-12-24", "2026-03-08", "2026-11-01"] {
            let first = LoadLook.daily(day(name, 0, 0, zone), timeZone: zone)
            #expect(LoadLook.daily(day(name, 23, 59, zone), timeZone: zone) == first)
            let next = LoadLook.daily(day(name, 23, 59, zone) + 60, timeZone: zone)
            #expect(next != first)
            let order = LoadLook.allCases
            #expect(order.firstIndex(of: next) == (order.firstIndex(of: first)! + 1) % 3)
        }
    }

    @Test func changeEveryDayIsTheStartAndTheChoiceIsKept() throws {
        #expect(LoadChoice.allCases.map(\.name) == ["Change every day", "The muscle", "The pulse", "The bundle"])
        #expect(LoadChoice.kept(in: nil) == .daily)
        try withFolder { folder in
            #expect(LoadChoice.kept(in: folder) == .daily)
            for choice in LoadChoice.allCases {
                try choice.keep(in: folder)
                #expect(LoadChoice.kept(in: folder) == choice)
            }
            try Data("something else".utf8).write(to: folder.appending(path: LoadChoice.file))
            #expect(LoadChoice.kept(in: folder) == .daily)
        }
    }

    @Test func aPickedLookStaysWhateverTheDay() {
        for name in ["2026-01-01", "2026-01-02", "2026-01-03"] {
            #expect(LoadChoice.muscle.look(on: day(name), timeZone: utc) == .muscle)
            #expect(LoadChoice.pulse.look(on: day(name), timeZone: utc) == .pulse)
            #expect(LoadChoice.bundle.look(on: day(name), timeZone: utc) == .bundle)
            #expect(LoadChoice.daily.look(on: day(name), timeZone: utc) == LoadLook.daily(day(name), timeZone: utc))
        }
    }

    @Test func theTimelineHasAnEntryAtEachMidnight() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(body(12.6), to: Data(contentsOf: url))), now: noon)

            let entries = LoadFace.timeline(folder: folder, now: noon, timeZone: utc)
            #expect(entries.map(\.date) == [noon] + (1...7).map { day("2030-01-01", 0) + Double($0) * 24 * 3600 })
            #expect(entries.map(\.look) == entries.map { LoadLook.daily($0.date, timeZone: utc) })
            #expect(Set(entries.prefix(3).map(\.look)).count == 3)
            // With the phone away, the score is old from the first midnight on and keeps its number.
            #expect(entries.map(\.face.load.old) == [false] + Array(repeating: true, count: 7))
            #expect(entries.allSatisfy { $0.face.load.text == "12.6" })

            try LoadChoice.bundle.keep(in: folder)
            #expect(LoadFace.timeline(folder: folder, now: noon, timeZone: utc).allSatisfy { $0.look == .bundle })
        }
        #expect(LoadFace.timeline(folder: nil, now: noon, timeZone: utc).allSatisfy { $0.face.load == .unknown })
    }
}
