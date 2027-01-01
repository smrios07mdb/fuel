import AppIntents
import AppIntentsTesting
import XCTest

/// Hands a made-up picture of Apple's Readiness page to the app's action, as Shortcuts does after a double tap on the
/// iPhone's back. double-tap.mjs runs it, and gives the file the app keeps the scores in.
@available(iOS 27.0, *)
final class DoubleTap: XCTestCase {
    private struct Kept: Decodable {
        struct Score: Decodable {
            struct Parts: Decodable { var activity, vitals, sleep: String? }
            var score, sleepScore: Int?
            var marks, words: Parts?
        }
        var id: String
        var score: Score?
    }

    private let actions = IntentDefinitions(bundleIdentifier: "io.github.smrios07mdb.fuel").intents

    private func kept() throws -> [Kept] {
        let path = try XCTUnwrap(ProcessInfo.processInfo.environment["SCORES"])
        guard let data = FileManager.default.contents(atPath: path) else { return [] }
        return try JSONDecoder().decode([Kept].self, from: data)
    }

    @MainActor private func log(_ page: MadeUpPage) async throws {
        let picture = IntentFile(data: page.png(), filename: "screenshot.png", type: .png)
        _ = try await actions["LogReadiness"].makeIntent(screenshot: picture).run()
    }

    @MainActor func testHandOver() async throws {
        continueAfterFailure = false
        // mTOR is closed: the system starts it for the action.
        XCUIApplication(bundleIdentifier: "io.github.smrios07mdb.fuel").terminate()
        var page = MadeUpPage()
        page.readiness = nil
        try await log(page)
        XCTAssertTrue(try kept().isEmpty, "a page without a score was saved")

        try await log(MadeUpPage())
        let first = try XCTUnwrap(kept().first)
        XCTAssertEqual(first.score?.score, 7)
        XCTAssertEqual(first.score?.sleepScore, 68)
        XCTAssertEqual(first.score?.words?.activity, "reduced")
        XCTAssertEqual(first.score?.words?.vitals, "typical")
        XCTAssertEqual(first.score?.words?.sleep, "aboveUsual")
        XCTAssertEqual(first.score?.marks?.vitals, "raising")

        // At once again counts once.
        try await log(MadeUpPage())
        XCTAssertEqual(try kept().count, 1)

        _ = try await actions["UndoReadiness"].makeIntent(id: first.id).run()
        XCTAssertNil(try kept().first?.score)
    }
}
