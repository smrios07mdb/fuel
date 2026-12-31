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

    /// Imports the backup and the program with the page's own buttons, connects Apple Health and types a note.
    func testLoad() {
        app.launch()
        tap("Settings")
        tap("Backup")
        tap("Import backup")
        pickFile(x: 71, until: button("Replace my data"))
        tap("Replace my data")
        sleep(3)
        tap("Back to Settings")
        tap("Training program")
        tap("Load program")
        pickFile(x: 201, until: app.staticTexts.matching(
            NSPredicate(format: "label CONTAINS 'training block on this phone'")).firstMatch)
        connectHealth()
        typeNote()
    }

    /// The note on an exercise, typed behind the dots on Train. The watch must show it.
    private func typeNote() {
        tap("Train")
        tap("More for Wobble press")
        let field = app.textViews.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: patience), "no note field")
        field.tap()
        field.typeText("Elbows in.")
        tap("Close")
        sleep(3)
    }

    /// After the watch's meal: it is on Foods, and Today shows no food.
    func testMealOnFoods() {
        app.launch()
        tap("Today")
        XCTAssertTrue(holding("My day").waitForExistence(timeout: patience), "Today did not show")
        XCTAssertFalse(holding("Teapot bowl").exists, "Today names the meal")
        tap("Foods")
        XCTAssertTrue(holding("Teapot bowl").waitForExistence(timeout: patience), "the meal is not on Foods")
    }

    /// With the made-up data and Health not connected yet: the food is on Foods.
    func testMadeUpFoodOnFoods() {
        app.launch()
        tap("Foods")
        XCTAssertTrue(holding("kcal left").waitForExistence(timeout: patience), "Foods shows no kcal left")
    }

    /// With made-up scores: Today holds health only. Nothing is tapped, because here the app asks for Health and
    /// the system's sheet lies over the page. The page under it can still be read.
    func testTodayIsHealthOnly() {
        app.launch()
        XCTAssertTrue(holding("Health today").waitForExistence(timeout: patience), "Today shows no readings")
        for food in ["kcal left", "protein left", "Made-up", "Teapot bowl", "Sofa lunch"] {
            XCTAssertFalse(holding(food).exists, "Today shows food: \(food)")
        }
    }

    private func holding(_ words: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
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
            // With things to check listed first, this row can start under the tab bar, where it cannot be tapped.
            let row = button("Apple Health")
            XCTAssertTrue(row.waitForExistence(timeout: patience), "no button Apple Health")
            for _ in 0..<4 where row.frame.maxY > app.frame.maxY - 120 { app.swipeUp() }
            row.tap()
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
        // The version before this one is the one asked here, and it may still call the button "Read now".
        let read = app.buttons.matching(NSPredicate(format: "label IN %@", ["Read Apple Health", "Read now"])).firstMatch
        XCTAssertTrue(read.waitForExistence(timeout: 2 * patience), "Health did not connect")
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
