import XCTest

/// The taps on the iPhone for phone-off.sh. The simulator is an iPhone 17 with made-up data, and
/// made-up-backup.json and made-up-program.json in the Files app's "On My iPhone".
final class PhoneSteps: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel")

    /// Long, because a busy Mac can take a minute to draw a screen. A step that works does not wait.
    private let patience: TimeInterval = 90

    override func setUp() {
        continueAfterFailure = false
    }

    /// What is on screen goes into the log when a step fails.
    override func record(_ issue: XCTIssue) {
        print(app.debugDescription)
        super.record(issue)
    }

    /// Imports the backup and the program with the page's own buttons, then connects Apple Health.
    func testLoad() {
        app.launch()
        tap("Settings")
        tap("Backup")
        tap("Import backup")
        pickFile(x: 71, until: button("Replace my data"))
        tap("Replace my data")
        sleep(3)
        tap("‹ Settings")
        tap("Training program")
        tap("Load program")
        pickFile(x: 201, until: app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS 'training block on this phone'")).firstMatch)
        connectHealth()
    }

    /// The system's file picker runs in another process, which a test cannot see into: these taps are by place.
    /// The files are side by side in name order. Recents then Browse ends in "On My iPhone". A tap while the
    /// picker is still loading is lost, so it goes again until the page shows that it took the file.
    private func pickFile(x: CGFloat, until taken: XCUIElement) {
        for _ in 0..<5 {
            sleep(8)
            tap(at: CGVector(dx: 115, dy: 835))
            tap(at: CGVector(dx: 286, dy: 835))
            tap(at: CGVector(dx: x, dy: 242))
            if taken.waitForExistence(timeout: 30) { return }
        }
        XCTFail("the file picker did not take the file")
    }

    /// A new simulator can drop the first request for Health and show no sheet. So the app is closed and opened
    /// again, which also leaves the file picker behind, and asks again.
    private func connectHealth() {
        let all = app.descendants(matching: .any)["UIA.Health.AuthSheet.AllCategoryButton"].firstMatch
        for _ in 0..<3 where !all.exists {
            app.terminate()
            app.launch()
            tap("Settings")
            tap("Apple Health")
            tap("Connect Apple Health")
            _ = all.waitForExistence(timeout: 60)
        }
        XCTAssertTrue(all.exists, "Health did not ask")
        all.tap()
        let next = app.buttons["Continue"].firstMatch
        for _ in 0..<10 where !onScreen(next) { app.swipeUp() }
        next.tap()
        let everything = app.descendants(matching: .any)
            .matching(NSPredicate(format: "label BEGINSWITH 'All Recorded Data'")).firstMatch
        if everything.waitForExistence(timeout: 30) { everything.tap() }
        let allow = app.buttons["Allow"].firstMatch
        XCTAssertTrue(allow.waitForExistence(timeout: patience), "no Allow button")
        allow.tap()
        XCTAssertTrue(button("Read now").waitForExistence(timeout: 2 * patience), "Health did not connect")
        sleep(5)
    }

    /// Not `isHittable`: for a button far off screen that can fail the test instead of saying no.
    private func onScreen(_ element: XCUIElement) -> Bool {
        element.exists && app.frame.contains(CGPoint(x: element.frame.midX, y: element.frame.midY))
    }

    private func tap(at point: CGVector) {
        app.coordinate(withNormalizedOffset: .zero).withOffset(point).tap()
        sleep(2)
    }

    private func button(_ begins: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", begins)).firstMatch
    }

    private func tap(_ begins: String) {
        let found = button(begins)
        XCTAssertTrue(found.waitForExistence(timeout: patience), "no button \(begins)")
        found.tap()
    }
}
