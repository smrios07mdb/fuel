import XCTest

/// Opens the iPhone app for open.mjs, which gives the scores that Today must show.
final class OpenPhone: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel")

    override func setUp() { continueAfterFailure = false }

    /// What is on screen goes into the log when it fails.
    override func record(_ issue: XCTIssue) {
        if app.state == .runningForeground { print(app.debugDescription) }
        super.record(issue)
    }

    func testOpen() throws {
        let wanted = ProcessInfo.processInfo.environment
        let (sleep, atp, load) = try (
            XCTUnwrap(wanted["SLEEP"]), XCTUnwrap(wanted["ATP"]), XCTUnwrap(wanted["LOAD"])
        )
        app.launch()
        let opened = Date.now
        let scores = [
            app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", atp)).firstMatch,
            app.staticTexts.matching(NSPredicate(format: "label IN %@", [sleep, sleep + "%"])).firstMatch,
            app.staticTexts[load].firstMatch,
        ]
        for (score, name) in zip(scores, [atp, "Sleep \(sleep)", "Load \(load)"]) {
            XCTAssertTrue(score.waitForExistence(timeout: 90), "Today does not show \(name)")
        }
        // For half a minute, and once more after that: a late crash counts too.
        while Date.now.timeIntervalSince(opened) < 30 {
            XCTAssertEqual(app.state, .runningForeground, "the app closed")
            Thread.sleep(forTimeInterval: 1)
        }
        XCTAssertEqual(app.state, .runningForeground, "the app closed")
        XCTAssertTrue(scores.allSatisfy(\.exists), "Today no longer shows its scores")
    }
}
