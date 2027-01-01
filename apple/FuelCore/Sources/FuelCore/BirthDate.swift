import Foundation

/// His birth date as Apple Health has it, for body age. It is kept beside the body records, so it stays out of
/// `fuel.json`, its backups and the phone's backup, and can be read again at any time.
public struct BirthDate: Codable, Equatable, Sendable {
    /// Why there is none.
    public enum Why: String, Codable, Sendable {
        /// He has not been asked for it yet: the sheet comes when mTOR is opened.
        case notAsked
        /// Health gave nothing. It does not say whether he refused or has not typed one in the Health app.
        case nothing
    }

    /// yyyy-MM-dd.
    public var day: String?
    public var why: Why?

    public init(day: String) { self.day = day }
    public init(why: Why) { self.why = why }

    /// A date with a part missing is none.
    init(_ parts: DateComponents?) {
        guard let year = parts?.year, let month = parts?.month, let day = parts?.day else {
            self.init(why: .nothing)
            return
        }
        self.init(day: String(format: "%04d-%02d-%02d", year, month, day))
    }

    /// Whole days as a part of a year, so that a birthday in a leap year makes no step. Nil with no date, or one after
    /// `date`.
    func age(on date: Date, _ calendar: Calendar) -> Double? {
        guard let day, let born = HealthDays.start(of: day, calendar: calendar),
            let days = calendar.dateComponents([.day], from: born, to: calendar.startOfDay(for: date)).day, days > 0
        else { return nil }
        return Double(days) / 365.25
    }
}

extension BodyStore {
    private var birthFile: URL { folder.appending(path: "birth.json") }

    func keep(_ birth: BirthDate) throws {
        guard try birthDate() != birth else { return }
        // A phone with no readings has no folder for them, and a reason alone makes none.
        guard birth.day != nil || FileManager.default.fileExists(atPath: folder.path) else { return }
        try save(JSONEncoder().encode(birth), to: birthFile)
    }

    /// Nil when it has never been read. Throws while the phone is locked.
    public func birthDate() throws -> BirthDate? {
        try Files.read(birthFile).flatMap { try? JSONDecoder().decode(BirthDate.self, from: $0) }
    }
}

extension HealthReads {
    /// Reads the birth date again. What was kept stays when Health is locked or fails, which says nothing about the date.
    /// It never stops the read of the body records, so nothing is thrown.
    public func updateBirthDate(in store: BodyStore) async {
        do {
            try await store.keep(BirthDate(health.birthDate()))
        } catch where health.failure(error) == .notAsked {
            try? store.keep(BirthDate(why: .notAsked))
        } catch {
            health.log("The birth date was not read: \(error.localizedDescription)", failed: true)
        }
    }
}
