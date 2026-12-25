import XCTest

/// Opens the watch app for open.mjs, which gives the scores that Body must show.
final class OpenWatch: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel.watchkitapp")

    override func setUp() { continueAfterFailure = false }

    /// What is on screen goes into the log when it fails.
    override func record(_ issue: XCTIssue) {
        if app.state == .runningForeground { print(app.debugDescription) }
        super.record(issue)
    }

    func testOpen() throws {
        let wanted = ProcessInfo.processInfo.environment
        let scores = try ["SLEEP", "ATP", "LOAD"].map { try XCTUnwrap(wanted[$0]) }
        app.launch()
        let opened = Date.now
        XCTAssertTrue(app.staticTexts["FOOD"].waitForExistence(timeout: 90), "the first screen is not there")
        // Food, Weight, Train, Body. A swipe can be lost while the watch is still busy, so it goes by what shows.
        for _ in 0..<8 where !onScreen(scores[1]) {
            app.swipeLeft()
            Thread.sleep(forTimeInterval: 2)
        }
        for score in scores { XCTAssertTrue(onScreen(score), "Body does not show \(score)") }
        // For half a minute, and once more after that: a late crash counts too.
        while Date.now.timeIntervalSince(opened) < 30 {
            XCTAssertEqual(app.state, .runningForeground, "the app closed")
            Thread.sleep(forTimeInterval: 1)
        }
        XCTAssertEqual(app.state, .runningForeground, "the app closed")
        for score in scores { XCTAssertTrue(onScreen(score), "Body no longer shows \(score)") }
    }

    /// The pages beside the one on screen are drawn too, so being there is not enough.
    private func onScreen(_ label: String) -> Bool {
        let found = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", label)).firstMatch
        return found.exists && app.frame.contains(CGPoint(x: found.frame.midX, y: found.frame.midY))
    }
}
