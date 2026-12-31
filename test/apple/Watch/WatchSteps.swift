import XCTest

/// The taps on the watch for phone-off.sh. Each test is one run of the command's steps. The watch of the
/// simulator is an Apple Watch Ultra 4 with made-up data.
final class WatchSteps: XCTestCase {
    private let app = XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel.watchkitapp")
    /// Health's permission sheet belongs to the system, not to the app.
    private let system = XCUIApplication(bundleIdentifier: "com.apple.Carousel")

    /// Long, because a busy Mac can take a minute to draw a screen. A step that works does not wait.
    private let patience: TimeInterval = 90

    override func setUp() {
        continueAfterFailure = false
    }

    /// What is on screen goes into the log when a step fails.
    override func record(_ issue: XCTIssue) {
        print(app.debugDescription)
        print(system.debugDescription)
        super.record(issue)
    }

    /// With the iPhone off: a meal and a weight, then a workout, with the app closed and reopened in the middle.
    func testLogWithPhoneOff() {
        app.launch()
        // The app opens on Body, which asks to read Health the first time.
        allowHealth()
        // Past Train to Food.
        app.swipeLeft()
        app.swipeLeft()
        logMeal()
        logWeight()
        startWorkout()
        XCTAssertTrue(holding("Elbows in.").waitForExistence(timeout: patience), "the exercise note is not on the watch")
        // Two warm-ups and the first set.
        tapDone(times: 3)
        restart()
        finishWorkout()
    }

    /// With the iPhone off: Body shows the three scores it sent, and the Load to aim for.
    func testBodyWithPhoneOff() throws {
        let wanted = ProcessInfo.processInfo.environment
        let scores = try ["SLEEP", "ATP", "LOAD"].map { try XCTUnwrap(wanted[$0]) }
        app.launch()
        allowHealth()
        for score in scores {
            let found = app.descendants(matching: .any).matching(NSPredicate(format: "label == %@", score)).firstMatch
            XCTAssertTrue(found.waitForExistence(timeout: patience), "Body does not show \(score)")
        }
        XCTAssertTrue(holding("Load aim ").waitForExistence(timeout: patience), "Body does not say the Load to aim for")
    }

    private func holding(_ words: String) -> XCUIElement {
        app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", words)).firstMatch
    }

    private func logMeal() {
        let meal = button("Teapot bowl")
        XCTAssertTrue(meal.waitForExistence(timeout: patience), "the saved meal is not on the watch")
        meal.tap()
        XCTAssertTrue(app.staticTexts["Logged"].waitForExistence(timeout: patience), "the meal did not show as logged")
        XCTAssertTrue(app.staticTexts["Food"].waitForExistence(timeout: patience))
        sleep(3)
    }

    private func logWeight() {
        app.swipeLeft()
        XCTAssertTrue(app.buttons["Save"].waitForExistence(timeout: patience), "no weight screen")
        // So that the weight is a new one, not the last one saved again.
        XCUIDevice.shared.rotateDigitalCrown(delta: 0.5)
        sleep(1)
        app.buttons["Save"].tap()
        sleep(2)
    }

    private func startWorkout() {
        // Back from Weight, past Food, to Train.
        app.swipeRight()
        app.swipeRight()
        XCTAssertTrue(app.buttons["Start"].waitForExistence(timeout: patience), "no workout to start")
        app.buttons["Start"].tap()
        allowHealth()
    }

    /// Health asks on the first open of Body and on the first workout: a Review button, then pages with a switch
    /// for everything, how far back to share, and a button below to go on.
    private func allowHealth() {
        let review = system.buttons["UIA.Health.WatchAuthSheet.ReviewButton"]
        // A watch that answered before is not asked again. Without Health the command's Health step fails.
        guard review.waitForExistence(timeout: patience) else { return }
        review.tap()
        let onward = system.descendants(matching: .any).matching(NSPredicate(
            format: "identifier == 'UIA.Health.WatchAuthSheet.ConfigureCell.Button' OR label IN {'Next', 'Allow', 'Done'}"
        )).firstMatch
        /// "Write Access" and "Read Access" head the pages.
        let sheet = system.navigationBars.matching(NSPredicate(format: "identifier ENDSWITH 'Access'")).firstMatch
        for _ in 0..<8 {
            sleep(3)
            if !sheet.exists { return }
            if element("How much data").exists {
                // The list makes its rows as they come into view.
                let everything = element("All Recorded Data")
                scroll(to: everything)
                everything.tap()
                sleep(2)
            } else if system.switches.firstMatch.exists, system.switches.firstMatch.value as? String != "1" {
                system.switches.firstMatch.tap()
                sleep(1)
            }
            scroll(to: onward)
            onward.tap()
        }
        XCTFail("the Health sheet on the watch did not close")
    }

    private func element(_ begins: String) -> XCUIElement {
        system.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", begins)).firstMatch
    }

    private func scroll(to element: XCUIElement) {
        // Not `isHittable`: for a button far off screen that can fail the test instead of saying no.
        let screen = app.windows.firstMatch.frame
        for _ in 0..<12 where !(element.exists && screen.contains(CGPoint(x: element.frame.midX, y: element.frame.midY))) {
            system.swipeUp()
        }
    }

    /// Ticks sets and warm-ups, past any rest. Stops after `times` ticks, or when the finish screen shows.
    private func tapDone(times: Int) {
        var ticks = 0
        for _ in 0..<90 where ticks < times {
            if app.buttons["Save workout"].exists { return }
            if app.buttons["Skip rest"].exists {
                app.buttons["Skip rest"].tap()
            } else if app.buttons["Start set"].exists {
                app.buttons["Start set"].tap()
            } else if button("Done").exists {
                button("Done").tap()
                ticks += 1
            }
            sleep(1)
        }
        // The rest after the last tick, so that the next set is on screen.
        if app.buttons["Skip rest"].waitForExistence(timeout: 3) { app.buttons["Skip rest"].tap() }
    }

    private var setOnScreen: String {
        let label = app.staticTexts.matching(
            NSPredicate(format: "label BEGINSWITH 'Set ' OR label BEGINSWITH 'Warm-up' OR label BEGINSWITH 'Superset'")
        ).firstMatch
        XCTAssertTrue(label.waitForExistence(timeout: patience), "no set on screen")
        return label.label
    }

    private func restart() {
        let before = setOnScreen
        app.terminate()
        app.launch()
        XCTAssertEqual(setOnScreen, before, "the workout did not come back where it was")
    }

    private func finishWorkout() {
        tapDone(times: 30)
        XCTAssertTrue(app.buttons["Save workout"].waitForExistence(timeout: patience), "no finish screen")
        app.buttons["Save workout"].tap()
        XCTAssertTrue(app.staticTexts["Saved on the watch"].waitForExistence(timeout: patience), "the workout was not saved")
        app.buttons["Close"].tap()
        sleep(2)
    }

    private func button(_ begins: String) -> XCUIElement {
        app.buttons.matching(NSPredicate(format: "label BEGINSWITH %@", begins)).firstMatch
    }
}
