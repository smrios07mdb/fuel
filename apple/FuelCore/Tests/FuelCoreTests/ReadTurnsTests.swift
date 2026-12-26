import Foundation
import Testing

@testable import FuelCore

/// Notes when each read starts and ends. A read waits until the test lets it go.
private actor Log {
    private(set) var lines: [String] = []
    private var closed: [String: CheckedContinuation<Void, Never>] = [:]

    func read(_ name: String) async {
        lines.append("\(name) starts")
        await withCheckedContinuation { closed[name] = $0 }
        lines.append("\(name) ends")
    }

    func finish(_ name: String) async {
        while closed[name] == nil { await Task.yield() }
        closed.removeValue(forKey: name)?.resume()
    }

    func started(_ name: String) async {
        while closed[name] == nil { await Task.yield() }
    }
}

@Suite struct ReadTurnsTests {
    private let turns = ReadTurns()
    private let log = Log()

    /// Gives what was just asked for the time to get in line.
    private func settle() async throws { try await Task.sleep(for: .milliseconds(50)) }

    @Test func twoUpdatesRunAsOne() async throws {
        let first = Task { try await turns.body { await log.read("one") } }
        await log.started("one")
        let second = Task { try await turns.body { await log.read("two") } }
        try await settle()
        await log.finish("one")
        try await first.value
        try await second.value
        #expect(await log.lines == ["one starts", "one ends"])
        // And the next one is a new run.
        let third = Task { try await turns.body { await log.read("three") } }
        await log.finish("three")
        try await third.value
        #expect(await log.lines.suffix(2) == ["three starts", "three ends"])
    }

    @Test func newReadingsDuringAnUpdateAreReadByOneMoreRound() async throws {
        let first = Task { try await turns.body { await log.read("body") } }
        await log.started("body")
        // New steps, then new sleep: one more round takes both.
        let steps = Task { try await turns.body(newReadings: true) { await log.read("never") } }
        let sleep = Task { try await turns.body(newReadings: true) { await log.read("never") } }
        try await settle()
        await log.finish("body")
        try await settle()
        try #require(await log.lines == ["body starts", "body ends", "body starts"])
        await log.finish("body")
        try await first.value
        try await steps.value
        try await sleep.value
        #expect(await log.lines == ["body starts", "body ends", "body starts", "body ends"])
    }

    @Test func newReadingsBeforeAnUpdateStartsNeedNoSecondRound() async throws {
        let page = Task { await turns.page { await log.read("page") } }
        await log.started("page")
        let update = Task { try await turns.body { await log.read("body") } }
        try await settle()
        let steps = Task { try await turns.body(newReadings: true) { await log.read("never") } }
        try await settle()
        await log.finish("page")
        await log.finish("body")
        await page.value
        try await update.value
        try await steps.value
        #expect(await log.lines == ["page starts", "page ends", "body starts", "body ends"])
    }

    @Test func anUpdateWaitsForThePagesRead() async throws {
        let page = Task {
            await turns.page {
                await log.read("page")
                return 7
            }
        }
        await log.started("page")
        let update = Task { try await turns.body { await log.read("body") } }
        try await settle()
        #expect(await log.lines == ["page starts"])
        await log.finish("page")
        #expect(await page.value == 7)
        await log.finish("body")
        try await update.value
        #expect(await log.lines == ["page starts", "page ends", "body starts", "body ends"])
    }

    @Test func thePagesReadStopsAnUpdateAndGoesNext() async throws {
        let update = Task {
            try await turns.body {
                await log.read("body")
                try Task.checkCancellation()
                await log.read("never")
            }
        }
        await log.started("body")
        let page = Task { await turns.page { await log.read("page") } }
        try await settle()
        #expect(await log.lines == ["body starts"], "never two at once")
        await log.finish("body")
        await log.finish("page")
        await page.value
        await #expect(throws: CancellationError.self) { try await update.value }
        let next = Task { try await turns.body { await log.read("next") } }
        await log.finish("next")
        try await next.value
        #expect(
            await log.lines == [
                "body starts", "body ends", "page starts", "page ends", "next starts", "next ends",
            ])
    }

    @Test func aStoppedUpdateDoesNotStandInForTheNext() async throws {
        let update = Task { try await turns.body { await log.read("body"); try Task.checkCancellation() } }
        await log.started("body")
        await turns.stop()
        let next = Task { try await turns.body { await log.read("next") } }
        try await settle()
        #expect(await log.lines == ["body starts"])
        await log.finish("body")
        await log.finish("next")
        try await next.value
        await #expect(throws: CancellationError.self) { try await update.value }
    }

    @Test func anUpdateThatFailedLeavesTheLineOpen() async throws {
        await #expect(throws: CocoaError.self) { try await turns.body { throw CocoaError(.fileReadNoPermission) } }
        let next = Task { try await turns.body { await log.read("next") } }
        await log.finish("next")
        try await next.value
    }
}
