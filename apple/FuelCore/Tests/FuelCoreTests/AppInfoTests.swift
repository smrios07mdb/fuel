import Foundation
import Testing

@testable import FuelCore

/// The watch app and the watch face only share data if both are signed for the
/// group the code asks for.
@Test(arguments: ["Watch.entitlements", "Widget.entitlements"])
func appGroupMatchesEntitlements(file: String) throws {
    let entitlements = try config(file)
    #expect(entitlements["com.apple.security.application-groups"] as? [String] == [AppInfo.appGroup])
}

/// The tap at the end of a rest needs both: the workout session keeps the app running, and watchOS gives its
/// haptics during one only with the audio mode.
@Test func watchHasBothBackgroundModes() throws {
    let info = try config("Watch-Info.plist")
    #expect(info["WKBackgroundModes"] as? [String] == ["workout-processing"])
    #expect(info["UIBackgroundModes"] as? [String] == ["audio"])
}

private func config(_ file: String) throws -> [String: Any] {
    let apple = URL(filePath: #filePath)
        .deletingLastPathComponent()  // FuelCoreTests
        .deletingLastPathComponent()  // Tests
        .deletingLastPathComponent()  // FuelCore
        .deletingLastPathComponent()  // apple
    let data = try Data(contentsOf: apple.appending(path: "Config/\(file)"))
    return try #require(PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any])
}
