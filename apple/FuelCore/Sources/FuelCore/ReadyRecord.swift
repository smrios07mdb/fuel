import Foundation

/// The watch app worked the live ATP out again and got the number of the record made `at` that time. Both are milliseconds
/// since 1970. It rides on messages the watch sends anyway (`docs/watch-sync.md`, "Why ATP is what it is").
public struct ReadyCheck: Codable, Equatable, Sendable {
    public var at, checked: Int64
    /// As in the record, at `checked`: what the watch shows, and the newest heart rate. Nil from an older watch app.
    public var shown: Double?
    public var read: Int64?
}

/// Why the live ATP is what it is, at one moment (`docs/watch-sync.md`, "Why ATP is what it is"). The watch makes one each
/// time the number changes. It holds what the rule gave and none of the readings from Apple Health.
public struct ReadyRecord: Codable, Equatable, Sendable {
    public struct Part: Codable, Equatable, Sendable {
        /// From -1 to 1.
        public var number: Double
        /// "Raising", "Neutral" or "Lowering". Nil when nothing in the part is known.
        public var mark: String?
        /// What each reading gave, by its name in `LiveReady`. One that is missing was not known.
        public var readings: [String: Double]

        init(_ part: LiveReady.Part) {
            func shown(_ value: Double) -> Double { (value * 1000).rounded() / 1000 }
            (number, mark, readings) = (shown(part.number), part.mark?.rawValue, part.readings.mapValues(shown))
        }
    }

    /// When it was worked out, milliseconds since 1970, and the watch's date then.
    public var at: Int64
    public var day: String
    /// The live and the morning ATP, 0 to 100.
    public var value, morning: Double
    public var band: String?
    public var activity, vitals, sleep: Part
    /// What hours up past his usual took off `value`. Nil when nothing did, and from an older watch app.
    public var late: Double?
    /// The app builds. The phone adds its own when the record comes in.
    public var watch: String
    public var phone: String?
    /// When the watch last said that this is still its number. The phone adds it. Nil from an older watch app.
    public var checked: Int64?
    /// The number before it is rounded to whole tens, as the watch shows it. Nil from an older watch app.
    public var shown: Double?
    /// The time of the newest heart rate behind it, milliseconds since 1970: a time, never the reading.
    public var read: Int64?

    public init(_ live: LiveReady, at: Date = .now, watch: String = AppInfo.build) {
        (self.at, day) = (at.milliseconds, live.day)
        (value, morning, band) = (live.value, live.morning, live.band)
        (activity, vitals, sleep) = (Part(live.activity), Part(live.vitals), Part(live.sleep))
        late = live.late > 0 ? (live.late * 10).rounded() : nil
        self.watch = watch
        (shown, read) = (live.shown, live.newest.map { Int64($0) })
    }

    /// When it was last known to be the number.
    var worked: Int64 { max(at, checked ?? at) }

    /// Whether the numbers he sees are the same, by the same build. The parts move all day and are no change by themselves.
    func shows(the other: ReadyRecord?) -> Bool {
        guard let other else { return false }
        return (day, value, morning, watch) == (other.day, other.value, other.morning, other.watch)
    }

    // MARK: On the watch face

    /// The face part cannot send, so it leaves its records here for the watch app.
    static let faceFile = "atp-face.json"
    /// No more than this many wait, in this file or in the app's. The oldest go first.
    static let most = 50

    /// For the face part, which works the number out by itself while the app sleeps. Only the face part writes this file.
    public static func noteOnFace(
        _ live: LiveReady?, in folder: URL?, now: Date = .now, watch: String = AppInfo.build
    ) {
        guard let live, let folder else { return }
        let file = folder.appending(path: faceFile)
        let kept = left(at: file)
        let new = ReadyRecord(live, at: now, watch: watch)
        guard !new.shows(the: kept.last), let data = try? JSONEncoder().encode(Array((kept + [new]).suffix(most)))
        else { return }
        try? Files.writeApart(data, to: file)
    }

    static func left(at file: URL) -> [ReadyRecord] {
        (try? Files.read(file)).flatMap { $0 }.flatMap { try? JSONDecoder().decode([ReadyRecord].self, from: $0) } ?? []
    }
}

/// The way records leave the watch. The app's is `transferUserInfo`; a test's stands in for it.
public protocol RecordTransport: AnyObject {
    /// False until the link to the phone is up.
    var ready: Bool { get }
    /// True while the system still holds the last message to deliver.
    var busy: Bool { get }
    func send(_ message: [String: Any])
}

/// The watch app's side: it takes each change of the live ATP, its own and those of the face part, and sends them together,
/// seldom. Losing one loses nothing that matters, so nothing is confirmed.
public final class ReadyOutbox {
    /// The least time between two messages.
    static let again: TimeInterval = 10 * 60
    static let file = "atp-app.json"

    private struct Kept: Codable {
        var last: ReadyRecord?
        var waiting: [ReadyRecord] = []
        /// The time of the last record taken from the face part.
        var face: Int64?
        var sent: Date?
    }

    private let folder: URL
    private let transport: any RecordTransport
    private var kept: Kept
    /// The last check of the number, for the next message of any kind. In memory only: a check costs no write.
    public private(set) var check: ReadyCheck?

    public init(folder: URL, transport: any RecordTransport) {
        (self.folder, self.transport) = (folder, transport)
        kept =
            (try? Files.read(folder.appending(path: Self.file))).flatMap { $0 }
            .flatMap { try? JSONDecoder().decode(Kept.self, from: $0) } ?? Kept()
    }

    /// Call each time the number has been worked out. It is kept only when it changed.
    public func note(_ live: LiveReady?, now: Date = .now, watch: String = AppInfo.build) {
        let face = ReadyRecord.left(at: folder.appending(path: ReadyRecord.faceFile))
        // By its place and not by its time, or a clock set back would hold up the ones that follow.
        let taken = face.lastIndex { $0.at == kept.face }.map { $0 + 1 } ?? 0
        let mine = live.map { ReadyRecord($0, at: now, watch: watch) }
        let new = Array(face[taken...]) + (mine.map { [$0] } ?? [])
        var changed = false
        for one in new.sorted(by: { $0.at < $1.at }) where !one.shows(the: kept.last) {
            kept.last = one
            kept.waiting = (kept.waiting + [one]).suffix(ReadyRecord.most)
            changed = true
        }
        if let last = face.last?.at, last != kept.face { (kept.face, changed) = (last, true) }
        if changed { save() }
        // With no live number there was nothing to check.
        if let mine, let last = kept.last, mine.shows(the: last) {
            check = ReadyCheck(at: last.at, checked: now.milliseconds, shown: mine.shown, read: mine.read)
        }
    }

    /// Sends all that waits as one message. The next one waits until the phone has this one: with the phone away they
    /// gather here and not in the system's queue.
    public func flush(now: Date = .now) {
        guard !kept.waiting.isEmpty, transport.ready, !transport.busy,
            kept.sent.map({ abs(now.timeIntervalSince($0)) >= Self.again }) ?? true,
            let message = try? Wire.records(kept.waiting, check: check)
        else { return }
        transport.send(message)
        (kept.waiting, kept.sent) = ([], now)
        save()
    }

    /// Apple Health is off on the phone: nothing of it stays here.
    public func clear() {
        (kept, check) = (Kept(), nil)
        for name in [Self.file, ReadyRecord.faceFile, LiveWhy.file] {
            try? FileManager.default.removeItem(at: folder.appending(path: name))
        }
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(kept) else { return }
        try? Files.writeApart(data, to: folder.appending(path: Self.file))
    }
}

/// The phone's side: the records of the last 7 days in one file of their own, which `apple/why-atp.mjs` reads on the Mac.
/// They are not in `fuel.json`, so they are in no backup file and not in iCloud Drive, and the folder is out of the phone's
/// own backup.
public final class ReadyLog: @unchecked Sendable {
    /// Frozen: the script reads it there, also from an older app.
    public static let file = "ATP/live.json"
    static let days = 7

    struct Kept: Codable, Equatable {
        var format = "mtor-atp"
        var version = 1
        /// True while Apple Health is not connected, false while it is. Nil until the page has said.
        var off: Bool?
        /// Nothing from before this comes in any more: it may still have been on its way when all was cleared.
        var cleared: Int64?
        var records: [ReadyRecord] = []
        /// The number this iPhone worked out itself, the newest only. Its `at` is when, and its `watch` is empty.
        var mine: ReadyRecord?

        mutating func clear(_ now: Int64) { (cleared, records, mine) = (now, [], nil) }
    }

    private let url: URL
    private let lock = NSLock()
    /// A clearing that could not be written. Every later change does it first.
    private var owed: Int64?

    /// `folder` is the one `fuel.json` is in.
    public init(folder: URL) { url = folder.appending(path: Self.file) }

    /// The newest record in the file in `folder`, the one `fuel.json` is in. Nil with none, with Apple Health not connected,
    /// and with a file that cannot be read.
    static func newest(in folder: URL) -> ReadyRecord? { both(in: folder).watch }

    /// The same, with the one this iPhone worked out.
    static func both(in folder: URL) -> (watch: ReadyRecord?, mine: ReadyRecord?) {
        let data = (try? Files.read(folder.appending(path: file))).flatMap { $0 }
        let kept = data.flatMap { try? JSONDecoder().decode(Kept.self, from: $0) }
        return (kept?.records.last, kept?.mine)
    }

    /// Keeps the number this iPhone has just worked out, in place of its last one. Nil is that there is none now, as once
    /// the next night is read. Says whether anything changed. `connected` is as in `take`.
    @discardableResult
    public func keep(
        _ live: LiveReady?, connected: Bool, now: Date = .now, phone: String = AppInfo.build
    ) throws -> Bool {
        try change(now) { kept in
            guard !(kept.off ?? !connected) else { return }
            kept.mine = live.map { ReadyRecord($0, at: now, watch: "") }
            kept.mine?.phone = phone
        }
    }

    /// Adds what the watch sent, and says whether that changed anything. `connected` stands in for the page's word on Apple
    /// Health until it has given it. A check counts only for the record it is about: with that one not here, the watch has a
    /// number this phone does not know yet.
    @discardableResult
    public func take(
        _ records: [ReadyRecord] = [], check: ReadyCheck? = nil, connected: Bool, now: Date = .now,
        phone: String = AppInfo.build
    ) throws -> Bool {
        try change(now) { kept in
            guard !(kept.off ?? !connected) else { return }
            var held = Set(kept.records.map(\.at))
            for var one in records where one.at > kept.cleared ?? 0 && held.insert(one.at).inserted {
                one.phone = phone
                kept.records.append(one)
            }
            kept.records.sort { $0.at < $1.at }
            if let check, let i = kept.records.lastIndex(where: { $0.at == check.at }) {
                let checked = min(check.checked, now.milliseconds)
                if checked > kept.records[i].checked ?? check.at {
                    kept.records[i].checked = checked
                    // Nil from an older watch app, which says nothing newer about these.
                    if check.shown != nil { (kept.records[i].shown, kept.records[i].read) = (check.shown, check.read) }
                }
            }
        }
    }

    /// The page's word with each pack. Off clears the file. On again, what was made meanwhile stays out.
    public func connected(_ on: Bool, now: Date = .now) throws {
        do {
            try change(now) { kept in
                guard kept.off != !on else { return }
                if !on || kept.off == true { kept.clear(now.milliseconds) }
                kept.off = !on
            }
        } catch {
            if !on { owe(now) }
            throw error
        }
    }

    /// "Erase all data" on the phone.
    public func erase(now: Date = .now) throws {
        owe(now)
        try change(now) { _ in }
    }

    private func owe(_ now: Date) {
        lock.lock()
        defer { lock.unlock() }
        owed = now.milliseconds
    }

    /// Throws when the file is there and closed, before the first unlock since a restart: then it is not written over.
    @discardableResult
    private func change(_ now: Date, _ edit: (inout Kept) -> Void) throws -> Bool {
        lock.lock()
        defer { lock.unlock() }
        let old = try Files.read(url).flatMap { try? JSONDecoder().decode(Kept.self, from: $0) } ?? Kept()
        var new = old
        if let owed { new.clear(owed) }
        edit(&new)
        let oldest = now.milliseconds - Int64(Self.days) * 86_400_000
        new.records.removeAll { $0.at < oldest }
        if let mine = new.mine, mine.at < oldest { new.mine = nil }
        if new != old {
            // Open from the first unlock after a start, unlike `Body`: only so can the Mac read it from a locked phone.
            try Files.writeApart(
                try JSONEncoder().encode(new), to: url, .completeFileProtectionUntilFirstUserAuthentication)
        }
        owed = nil
        return new != old
    }
}
