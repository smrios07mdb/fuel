import Foundation

/// The watch's part of the one "Load look" choice (`docs/watch-sync.md`, "The Load look"). The face part reads
/// `load-look.txt`, and only this writes it.
extension WatchStore {
    /// Says that a look picked before the choice was shared has been sent, or did not need to be.
    static let lookSentFile = "load-look.sent"

    /// The choice to show: the newest pick that still waits, else the pack's. A word this version does not know means
    /// "daily". Nil when neither says, as with a pack from an older iPhone app: the watch then goes on with its own.
    public var loadPick: LoadChoice? {
        let word = waiting.last { $0.kind == .look }.map { $0.choice ?? "" } ?? pack?.loadLook?.choice
        return word.map { LoadChoice(rawValue: $0) ?? .daily }
    }

    /// Writes `loadPick` where the face part reads it, and says whether that changed. It writes nothing before an
    /// earlier pick has been sent, which needs the date the file has now.
    @discardableResult
    public func keepLoadLook() throws -> Bool {
        guard earlierLookSent, let pick = loadPick, pick != LoadChoice.kept(in: folder) else { return false }
        try pick.keep(in: folder)
        return true
    }

    /// A pick made on the watch. It is saved as an entry before this returns. Its time is later than the pick it
    /// replaces, also when the watch's clock is behind, so that it cannot lose to what was on the screen.
    public func pickLoadLook(_ choice: LoadChoice, at date: Date = .now, timeZone: TimeZone = .current) throws {
        // `exactly`, as a number out of range would stop the app.
        let packs = pack?.loadLook?.at.flatMap { Int64(exactly: $0.rounded()) }
        let before = waiting.filter { $0.kind == .look }.map(\.at) + [packs].compactMap { $0 }
        let after = before.max().map { Date(timeIntervalSince1970: Double($0 + 1) / 1000) } ?? date
        try log(Entry.look(choice, at: max(date, after), timeZone: timeZone))
        // The new pick takes the place of an earlier one that was not sent yet. The pick is saved, whatever this does.
        try? markLookSent()
    }

    /// The first start of a watch app that shares the choice. A look picked before is only in `load-look.txt`, so it is
    /// sent once, dated when that file was last written and never now, which would beat a newer pick on the iPhone.
    /// `written` reads that date: the watch app's, as Apple has an app declare that it reads file dates.
    public func sendEarlierLoadLook(timeZone: TimeZone = .current, written: (URL) throws -> Date) throws {
        guard !earlierLookSent else { return }
        let file = folder.appending(path: LoadChoice.file)
        // One that is there and cannot be read throws, and is tried again at the next start.
        if let data = try Files.read(file), let choice = LoadChoice(rawValue: String(decoding: data, as: UTF8.self)),
            choice != .daily
        {
            let date = try written(file)
            // The same id each time, so that a stop before the mark below does not send it twice.
            try log(Entry.look(choice, at: date, timeZone: timeZone, id: "look\(date.milliseconds)"))
        }
        try markLookSent()
    }

    private var earlierLookSent: Bool {
        FileManager.default.fileExists(atPath: folder.appending(path: Self.lookSentFile).path)
    }

    private func markLookSent() throws {
        if !earlierLookSent { try Files.write(Data(), to: folder.appending(path: Self.lookSentFile)) }
    }
}

extension Entry {
    static func look(_ choice: LoadChoice, at date: Date, timeZone: TimeZone, id: String = Entry.newID()) -> Entry {
        var entry = Entry(.look, at: date, timeZone: timeZone, id: id)
        entry.choice = choice.rawValue
        return entry
    }
}
