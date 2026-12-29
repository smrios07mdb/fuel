import Foundation
import Testing

/// A queue of its own for a task and its child tasks. A turn on Swift's shared pool can come after all the other tests,
/// which has taken over a minute on GitHub's small Mac.
final class OwnQueue: TaskExecutor {
    static let shared = OwnQueue()
    private let queue = DispatchQueue(label: "own-queue-tests")

    func enqueue(_ job: consuming ExecutorJob) {
        let job = UnownedJob(job)
        queue.async { job.runSynchronously(on: self.asUnownedTaskExecutor()) }
    }
}

/// For a test with a time limit. Neither this nor the test is `async`, so the test takes one turn on Swift's shared
/// pool and no more. A later turn can come past the limit. The work runs on `OwnQueue` and the main actor. A `Task` it
/// starts needs `executorPreference: OwnQueue.shared` too.
func onOwnQueue(_ work: @escaping @MainActor @Sendable () async -> Void) {
    let done = DispatchSemaphore(value: 0)
    Task(executorPreference: OwnQueue.shared) {
        await work()
        done.signal()
    }
    #expect(done.wait(timeout: .now() + 60) == .success)
}

/// An `async` test with a time limit fails by chance on a slow Mac, and that stopped a TestFlight build.
@Test func noTestWithATimeLimitWaitsForTheSharedPool() throws {
    let tests = URL(filePath: #filePath).deletingLastPathComponent().deletingLastPathComponent()
    let files = try #require(FileManager.default.enumerator(at: tests, includingPropertiesForKeys: nil))
    var limited = 0
    for case let file as URL in files where file.pathExtension == "swift" {
        // From each limit to the `{` that opens its test.
        for part in try String(contentsOf: file, encoding: .utf8).components(separatedBy: ".timeLimit(").dropFirst() {
            let head = part.prefix { $0 != "{" }
            // This file has the words in the line above.
            guard head.contains("func ") else { continue }
            limited += 1
            #expect(!head.contains("async"), "\(file.lastPathComponent): \(head)")
        }
    }
    #expect(limited > 0)
}
