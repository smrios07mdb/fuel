import FuelCore
import Foundation
import OSLog
import WidgetKit

/// Keeps the small copy that the iPhone widgets read (`docs/watch-sync.md`, "The copy for the iPhone widgets"), and
/// has the system redraw them when something in it changed. Used on one queue, that of the scores in `PhoneLink`.
final class WidgetCopy {
    static let folder = FileManager.default
        .containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)?
        .appending(path: FaceNumbers.folderName)
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "widgets")
    /// What the file holds. Nil until it was read, or when it could not be.
    private var kept: WidgetRecord?

    /// The page saved: food, and whether scores may be shown. When they may be from now on they are worked out here: the
    /// job of `PhoneLink` that does it may have run just before this one, and seen them off.
    func take(pack: Data, scores: Bool, from data: URL) {
        change { record in
            if record.take(pack: pack, scores: scores) { score(&record, from: data) }
        }
    }

    /// The readings or the workouts may have changed.
    func takeScores(from data: URL) {
        change { score(&$0, from: data) }
    }

    private func score(_ record: inout WidgetRecord, from data: URL) {
        do {
            try record.takeBody(folder: data, calendar: HealthDays.calendar())
        } catch {
            // Such as a phone that was locked meanwhile. The last ones stay, with their day.
            log.error("the widgets' scores were not worked out: \(error.localizedDescription, privacy: .public)")
        }
    }

    private func change(_ edit: (inout WidgetRecord) -> Void) {
        guard let folder = Self.folder else { return log.error("the widgets' folder is not there") }
        kept = kept ?? WidgetRecord.kept(in: folder)
        var new = kept ?? WidgetRecord()
        edit(&new)
        guard new != kept else { return }
        do {
            try new.keep(in: folder)
            kept = new
            WidgetCenter.shared.reloadAllTimelines()
        } catch {
            // The next change tries again.
            log.error("the widgets' copy was not written: \(error.localizedDescription, privacy: .public)")
        }
    }
}
