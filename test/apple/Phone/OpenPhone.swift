import XCTest

/// Opens the iPhone app for open.mjs, which gives the scores that Today must show.
final class OpenPhone: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel")

    override func setUp() { continueAfterFailure = false }

    func testOpen() throws {
        let wanted = ProcessInfo.processInfo.environment
        let (sleep, atp, load) = try (
            XCTUnwrap(wanted["SLEEP"]), XCTUnwrap(wanted["ATP"]), XCTUnwrap(wanted["LOAD"])
        )
        app.launch()
        let opened = Date.now
        // A score can be words or a picture with a label: the version before may show it the other way.
        func labelled(_ format: String, _ value: Any) -> XCUIElement {
            app.descendants(matching: .any).matching(NSPredicate(format: "label \(format) %@", argumentArray: [value])).firstMatch
        }
        // Sleep and Load are a text of their own, or since they open a page, the start of their button's label.
        func score(_ alone: [String], _ buttons: [String]) -> XCUIElement {
            let starts = buttons.map { NSPredicate(format: "label BEGINSWITH %@", $0) }
            let either = [NSPredicate(format: "label IN %@", argumentArray: [alone])] + starts
            return app.descendants(matching: .any)
                .matching(NSCompoundPredicate(orPredicateWithSubpredicates: either))
                .firstMatch
        }
        let scores = [
            labelled("BEGINSWITH", atp),
            score([sleep, sleep + "%"], [sleep + ", Sleep", sleep + "%, Sleep"]),
            score([load], [load + ", Load"]),
        ]
        // Long: a simulator that just started on GitHub's small Mac can take minutes to draw the page.
        for (score, name) in zip(scores, [atp, "Sleep \(sleep)", "Load \(load)"]) {
            XCTAssertTrue(score.waitForExistence(timeout: 300), "Today does not show \(name)")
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
