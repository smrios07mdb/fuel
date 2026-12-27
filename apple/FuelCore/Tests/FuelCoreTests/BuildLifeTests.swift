import Foundation
import Testing

@testable import FuelCore

private func calendar(_ zone: String) throws -> Calendar {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = try #require(TimeZone(identifier: zone))
    return calendar
}

@Test func aBuildWorksForNinetyDaysAndWarnsInTheLastFourteen() throws {
    let life = try #require(BuildLife(built: "2026-12-23T12:00:00Z", calendar: calendar("America/New_York")))
    #expect(life.until == "2027-03-23")
    #expect(life.warnFrom == "2027-03-09")
}

@Test func aLeapDayCounts() throws {
    let life = try #require(BuildLife(built: "2027-12-23T12:00:00Z", calendar: calendar("UTC")))
    #expect(life.until == "2028-03-22")
}

/// The days are the phone's own, also when the clocks change on the way.
@Test(arguments: [("America/New_York", "2027-03-22"), ("UTC", "2027-03-23"), ("Asia/Tokyo", "2027-03-23")])
func theDayIsThePhonesOwn(zone: String, until: String) throws {
    #expect(try BuildLife(built: "2026-12-23T02:00:00Z", calendar: calendar(zone))?.until == until)
}

/// The page compares Gregorian dates, so a phone set to another calendar must not change the year.
@Test func theDefaultCalendarGivesAGregorianYear() throws {
    let life = try #require(BuildLife(built: "2026-06-15T12:00:00Z"))
    #expect(life.until == "2026-09-13")
    #expect(life.warnFrom == "2026-08-30")
}

/// A build from the Mac has no stamp, and an app built without the setting would hold its name.
@Test(arguments: [nil, "", "$(BUILT_AT)", "71", "2026-12-23"])
func noStampNoEnd(built: String?) {
    #expect(BuildLife(built: built) == nil)
}
