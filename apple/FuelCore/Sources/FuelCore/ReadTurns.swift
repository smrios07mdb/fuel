/// Lets one read of Apple Health run at a time: the page's, and that of the body records, which the page's read and a
/// new reading in the background both ask for.
public actor ReadTurns {
    private struct Update {
        let id: Int
        let task: Task<Void, any Error>
    }

    /// The update under way or waiting for its turn. One that was stopped is no longer here.
    private var update: Update?
    /// Ends when the last read in the line has ended.
    private var line: Task<Void, Never>?
    private var ids = 0

    public init() {}

    /// The page's own read. Someone looks at the page, so an update under way is stopped, and this read goes next.
    /// The update that follows it goes on from the last month that was saved.
    public func page<Reply: Sendable>(_ read: @escaping @Sendable () async -> Reply) async -> Reply {
        stop()
        let before = line
        let task = Task {
            await before?.value
            return await read()
        }
        line = Task { _ = await task.value }
        return await task.value
    }

    /// Brings the body records up to date. Asked for again meanwhile, it is the same run. Throws `CancellationError`
    /// when it was stopped.
    public func body(_ run: @escaping @Sendable () async throws -> Void) async throws {
        if let update { return try await update.task.value }
        let before = line
        ids += 1
        let id = ids
        let task = Task {
            defer { if update?.id == id { update = nil } }
            await before?.value
            try Task.checkCancellation()
            try await run()
        }
        update = Update(id: id, task: task)
        line = Task { _ = await task.result }
        try await task.value
    }

    /// Stops the update of the body records, such as when iOS gives the app no more time.
    public func stop() {
        update?.task.cancel()
        update = nil
    }
}
