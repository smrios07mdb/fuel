import Foundation
import Testing

@testable import FuelCore

/// The watch app and the watch face only share data if both are signed for the
/// group the code asks for.
@Test(arguments: ["Watch.entitlements", "Widget.entitlements"])
func appGroupMatchesEntitlements(file: String) throws {
    let apple = URL(filePath: #filePath)
        .deletingLastPathComponent()  // FuelCoreTests
        .deletingLastPathComponent()  // Tests
        .deletingLastPathComponent()  // FuelCore
        .deletingLastPathComponent()  // apple
    let data = try Data(contentsOf: apple.appending(path: "Config/\(file)"))
    let entitlements = try #require(
        PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any])

    #expect(entitlements["com.apple.security.application-groups"] as? [String] == [AppInfo.appGroup])
}
