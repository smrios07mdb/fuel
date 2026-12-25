import Foundation
import Testing

@testable import FuelCore

// The numbers of the heart, and when the round Load part turns a score old. All data is made up.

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

private func near(_ span: LoadDrawing.Span?, _ top: Double, _ bottom: Double) -> Bool {
    near(span?.top, top) && near(span?.bottom, bottom)
}

/// A Load of 0 stands at 53 and one of 21 at 11, so each point of Load is 2.
@Suite struct LoadDrawingTests {
    /// Load, where the pink starts, and where the red does. The aim is 11.5 to 14.5.
    @Test(arguments: [
        (4.2, 44.6, nil),
        (12.6, 27.8, nil),
        (15.4, 22.2, 22.2),
        (17.3, 18.4, 18.4),
        (21.0, 11.0, 11.0),
    ] as [(Double, Double, Double?)])
    func eachLoadThroughADay(load: Double, level: Double, red: Double?) {
        let heart = drawing(body(load))
        #expect(heart.state == .today)
        #expect(heart.number == String(format: "%.1f", load))
        #expect(near(heart.level, level))
        // The red runs from the Load down to the top of the aim, 14.5.
        if let red { #expect(near(heart.over, red, 24)) } else { #expect(heart.over == nil) }
        // The marks run from the high end of the aim to the low end, whatever the Load.
        #expect(near(heart.marks, 24, 30))
    }

    /// The Load and the aim are compared as they show: 14.54 reads 14.5, which is not over an aim that ends there.
    @Test(arguments: [14.5, 14.54, 14.46])
    func aLoadAtTheTopOfTheAimHasNoRed(load: Double) {
        let heart = drawing(body(load))
        #expect(heart.number == "14.5" && heart.over == nil)
        #expect(near(heart.level, 24))
        #expect(near(drawing(body(14.56)).over, 23.8, 24))
    }

    /// A Rest day: one mark round the foot, and red from 10.5 up.
    @Test(arguments: [nil, 0.0] as [Double?])
    func anAimFromNothingStartsAtTheFoot(from: Double?) {
        let low = drawing(body(2.4, from: from, to: 10.5))
        #expect(near(low.marks, 32, 53) && low.over == nil)
        #expect(near(drawing(body(12.2, from: from, to: 10.5)).over, 28.6, 32))
    }

    @Test func withNoAimThereAreNoMarksAndNoRed() {
        for body in [body(17.3, from: nil, to: nil), body(17.3, readyDay: yesterday)] {
            let heart = drawing(body)
            #expect(heart.state == .today && heart.marks == nil && heart.over == nil)
            #expect(near(heart.level, 18.4))
        }
    }

    @Test func nothingDoneHasNoPink() {
        #expect(drawing(body(0)).level == nil)
        #expect(drawing(body(0.04)).level == nil)
        #expect(near(drawing(body(30)).level, 11))
    }

    @Test func anOldScoreHasNoMarksAndNoRed() {
        let heart = drawing(body(17.3, loadDay: yesterday))
        #expect(heart.state == .old && heart.number == "17.3")
        #expect(near(heart.level, 18.4))
        #expect(heart.marks == nil && heart.over == nil)
    }

    @Test func noScoreIsTwoDashesOnTheUnlitHeart() {
        for heart in [drawing(body(nil)), drawing(nil)] {
            #expect(heart.state == .noScore && heart.number == "--")
            #expect(heart.level == nil && heart.marks == nil && heart.over == nil)
        }
    }

    @Test func anIPhoneWidgetDrawsFromItsOwnFace() {
        var kept = WidgetRecord.Body(day: today, loadTop: 21)
        (kept.ready, kept.load, kept.band, kept.from, kept.to) = (72, 14.54, "Go", 11.5, 14.5)
        let record = WidgetRecord(scores: true, body: kept)
        let heart = LoadDrawing(WidgetFace(record, at: noon, timeZone: utc))
        #expect(heart == drawing(body(14.54)) && heart.over == nil)
        kept.load = 17.3
        let over = LoadDrawing(WidgetFace(WidgetRecord(scores: true, body: kept), at: noon, timeZone: utc))
        #expect(over == drawing(body(17.3)) && over.over != nil)
        // An old score is shown as none there.
        let later = LoadDrawing(WidgetFace(record, at: noon + 86_400, timeZone: utc))
        #expect(later == drawing(nil))
    }

    /// A phone app from before Load ran to 21 sends no top, and its Load and aim run to 10.
    @Test func aPackOnTheOldScaleDrawsTheSame() {
        let old = drawing(body(6, from: 5.5, to: 7, top: nil))
        let new = drawing(body(12.6, from: 11.55, to: 14.7))
        #expect(old.number == "6.0")
        #expect(near(old.level, new.level ?? 0))
        #expect(old.over == nil)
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

@Suite struct LoadPartTimelineTests {
    /// With the phone away the face part is given now and the next midnight, where the score turns old and stays.
    @Test func theScoreTurnsOldAtMidnight() throws {
        try withFolder { folder in
            let url = try #require(Bundle.module.url(forResource: "pack", withExtension: "json", subdirectory: "Fixtures"))
            let watch = try WatchStore(folder: folder, now: noon)
            try watch.receive(.pack(Wire.adding(body(12.6), to: Data(contentsOf: url))), now: noon)

            let entries = BodyFace.timeline(folder: folder, now: noon, timeZone: utc)
            #expect(entries.map(\.date) == [noon, day("2030-01-02", 0)])
            #expect(entries.map { LoadDrawing($0).state } == [.today, .old])
            #expect(entries.map(\.load.text) == ["12.6", "12.6"])
            #expect(entries.map { LoadDrawing($0).marks != nil } == [true, false])
        }
        #expect(BodyFace.timeline(folder: nil, now: noon, timeZone: utc).allSatisfy { $0.load == .unknown })
    }
}
