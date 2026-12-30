import Foundation
import Testing

@testable import FuelCore

// The aim as the Load cell reads it, and when the round Load part turns a score old. All data is made up.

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

@Suite struct LoadOnTheWatchTests {
    /// The watch has no Settings of its own for it: until the iPhone sends the choice, Load is Grape there.
    @Test func theWatchReadsLoadsColourFromItsFace() {
        var face = BodyFace(body(12.6), at: noon, timeZone: utc)
        #expect(face.loadColour == .first && face.loadColour == .grape)
        #expect(LoadCell(face).paint(face.loadColour, on: .black).body == LoadColour.grape.colour)
        face.loadColour = .jade
        #expect(LoadCell(face).paint(face.loadColour, on: .light).body == LoadColour.jade.colour)
        // Red over the aim and lilac with no aim, whatever the choice.
        #expect(LoadCell(BodyFace(body(17.3), at: noon, timeZone: utc)).paint(.jade, on: .black).body == CellLook.red)
        let noAim = BodyFace(body(6.3, from: nil, to: nil), at: noon, timeZone: utc)
        #expect(LoadCell(noAim).paint(.jade, on: .black).body == CellLook.lilac)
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
            #expect(entries.map { LoadCell($0).state } == [.today(.inside), .old])
            #expect(entries.map(\.load.text) == ["12.6", "12.6"])
            // An old score has no lines and no fill.
            #expect(entries.map { LoadCell($0).lines.count } == [4, 0])
        }
        #expect(BodyFace.timeline(folder: nil, now: noon, timeZone: utc).allSatisfy { $0.load == .unknown })
    }
}
