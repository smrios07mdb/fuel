import Foundation

/// What mTOR writes to Apple Health. The page says every record Health should hold (`healthRecords` in
/// `index.html`), and this compares that with what was written before, so each record is written once, an edit
/// replaces it and a delete removes it. The list of what was written stays on the phone, out of the data and
/// its backups.
public enum HealthWrite {
    public enum Kind: String, Codable, Sendable { case food, weight, workout }

    /// One kind of sample mTOR writes. A record only carries the ones Health allows.
    public enum Part: String, CaseIterable, Codable, Sendable {
        case energy, protein, carbs, fat, weight, workout

        /// As Apple Health names it.
        public var name: String {
            switch self {
            case .energy: "Dietary Energy"
            case .protein: "Protein"
            case .carbs: "Carbohydrates"
            case .fat: "Total Fat"
            case .weight: "Weight"
            case .workout: "Workouts"
            }
        }

        public static func of(_ kind: Kind) -> Set<Part> {
            switch kind {
            case .food: [.energy, .protein, .carbs, .fat]
            case .weight: [.weight]
            case .workout: [.workout]
            }
        }
    }

    /// The page's field names. Times are milliseconds since 1970, weight is kg.
    public struct Record: Codable, Equatable, Sendable {
        /// The id of the entry in mTOR.
        public var id: String
        public var kind: Kind
        public var day: String
        public var at: Double
        /// `slot` is the meal a food belongs to, such as Lunch.
        public var name, slot: String?
        public var kcal, p, c, f, kg, start, end: Double?
        /// A food copied from another day, so not yet eaten: it is first saved once its time has come.
        public var waits: Bool?

        public init(id: String, kind: Kind, day: String, at: Double) {
            (self.id, self.kind, self.day, self.at) = (id, kind, day, at)
        }
    }

    /// The records from the day `since` on. Without `gone` the list is whole: one that was written and is not in
    /// here was deleted. With `gone` it holds only the last days, and only the ids in `gone` were deleted. A record
    /// that is missing for another reason, such as a day that moved with the time zone, then stays in Health.
    public struct Request: Codable, Equatable, Sendable {
        public var since: String
        public var records: [Record]
        public var gone: [String]?

        public init(since: String, records: [Record], gone: [String]? = nil) {
            (self.since, self.records, self.gone) = (since, records, gone)
        }
    }

    /// `refused` names what Health will not let mTOR write.
    public struct Reply: Codable, Equatable, Sendable {
        public var ok: Bool
        public var refused: [String]

        public init(ok: Bool, refused: [String]) {
            (self.ok, self.refused) = (ok, refused)
        }
    }

    /// Apple Health, or a test's stand-in for it.
    public protocol Health: Sendable {
        func allowed() async -> Set<Part>
        func refused() async -> Set<Part>
        /// Saves the record with these parts, in place of one with the same id and a lower version.
        func save(_ record: Record, version: Int64, parts: Set<Part>) async throws
        /// Removes what was saved for the id. No error when there is nothing. Throws when one of the parts cannot
        /// be removed, such as a type switched off since.
        func delete(id: String, kind: Kind, parts: Set<Part>) async throws
    }

    public static let file = "health-written.json"

    struct Written: Codable, Equatable {
        var kind: Kind
        var day: String
        var version: Int64
        /// Every part ever saved under the id, so a delete takes all of them.
        var parts: Set<Part>
        /// The meal and time a food was saved with.
        var slot: String?
        var at: Double?
        /// What the record held. Empty while it is being saved, so it is saved again if that did not finish.
        var content: String
    }

    /// One run at a time: the caller waits for one before starting the next. A record that could not be saved
    /// or removed is tried again on the next run.
    public static func run(
        _ request: Request, folder: URL, health: some Health, now: Date = .now
    ) async -> Reply {
        let allowed = await health.allowed()
        let refused = await health.refused()
        func reply(_ ok: Bool) -> Reply {
            Reply(ok: ok, refused: Part.allCases.filter(refused.contains).map(\.name))
        }
        let url = folder.appending(path: file)
        var written: [String: Written]
        do {
            written = try read(url)
        } catch {
            // Such as a phone that just locked. Writing without the list would leave deleted records behind.
            return reply(false)
        }

        var saves: [(record: Record, parts: Set<Part>, content: String)] = []
        var wanted: Set<String> = []
        for record in request.records where record.day >= request.since {
            guard wanted.insert(record.id).inserted else { continue }
            let parts = Part.of(record.kind).intersection(allowed)
            guard !parts.isEmpty else { continue }
            let content = content(of: record, parts: parts)
            let old = written[record.id]
            guard old?.content != content else { continue }
            // Still listed, so one already saved is not removed when its time is ahead again, such as after travel.
            if old == nil, record.waits == true, record.at > Double(now.milliseconds) { continue }
            var record = record
            if record.kind == .food {
                // A meal keeps the time it was first saved with until its day or meal changes, also after travel.
                let kept = old.flatMap { $0.day == record.day && $0.slot == record.slot ? $0.at : nil }
                record.at = kept ?? min(record.at, Double(now.milliseconds))
            }
            saves.append((record, parts, content))
        }
        // A record from before `since` is left alone: the page no longer says anything about those days.
        let gone = request.gone.map(Set.init)
        let deletes = written.filter { id, old in
            !wanted.contains(id) && (gone?.contains(id) ?? (old.day >= request.since))
        }
        guard !saves.isEmpty || !deletes.isEmpty else { return reply(true) }

        // Listed before it is saved: a record deleted in mTOR after the app was stopped here is still removed.
        let stamp = now.milliseconds
        for save in saves {
            let version = max(stamp, (written[save.record.id]?.version ?? 0) + 1)
            written[save.record.id] = Written(
                kind: save.record.kind, day: save.record.day, version: version,
                parts: save.parts.union(written[save.record.id]?.parts ?? []), slot: save.record.slot,
                at: save.record.at, content: "")
        }
        guard (try? write(written, to: url)) != nil else { return reply(false) }

        var ok = true
        for (id, old) in deletes {
            do {
                try await health.delete(id: id, kind: old.kind, parts: old.parts)
                written[id] = nil
            } catch {
                ok = false
            }
        }
        for save in saves {
            do {
                try await health.save(save.record, version: written[save.record.id]!.version, parts: save.parts)
                written[save.record.id]!.content = save.content
            } catch {
                ok = false
            }
        }
        if (try? write(written, to: url)) == nil { ok = false }
        return reply(ok)
    }

    /// What makes a record the same one as before. The page works out a meal's time, and a workout's day, in the
    /// time zone the phone is in, and may name another time for an old weigh-in: none of that is an edit. A
    /// workout's start and end are moments, and count.
    private static func content(of record: Record, parts: Set<Part>) -> String {
        var record = record
        if record.kind == .workout { record.day = "" } else { record.at = 0 }
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        let text = (try? encoder.encode(record)).map { String(decoding: $0, as: UTF8.self) } ?? ""
        return text + parts.map(\.rawValue).sorted().joined(separator: ",")
    }

    /// A list that is not one is moved aside, never written over. Records are then saved again over themselves.
    private static func read(_ url: URL) throws -> [String: Written] {
        guard let data = try Files.read(url) else { return [:] }
        if let written = try? JSONDecoder().decode([String: Written].self, from: data) { return written }
        let aside = url.deletingPathExtension().appendingPathExtension("unreadable-\(Entry.newID()).json")
        try FileManager.default.moveItem(at: url, to: aside)
        return [:]
    }

    private static func write(_ written: [String: Written], to url: URL) throws {
        try Files.write(try JSONEncoder().encode(written), to: url)
    }
}
