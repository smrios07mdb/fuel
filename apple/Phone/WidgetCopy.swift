import FuelCore
import Foundation
import OSLog
import WidgetKit

/// Keeps the small copy that the iPhone widgets read (`docs/watch-sync.md`, "The copy for the iPhone widgets"), and
/// has the system redraw them when something they show changed. Used on one queue, that of the scores in `PhoneLink`.
final class WidgetCopy {
    static let folder = FileManager.default
        .containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)?
        .appending(path: FaceNumbers.folderName)
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "widgets")
    /// What the file holds. Nil until it was read, or when it could not be.
    private var kept: WidgetRecord?

    /// The page saved: food, which may hold entries that waited in `inbox`, and whether scores may be shown. When they may
    /// be from now on they are worked out here: the job of `PhoneLink` that does it may have run just before this one, and
    /// seen them off.
    /// False when the scores or the file were not made.
    func take(pack: Data, scores: Bool, inbox: Inbox, from data: URL) -> Bool {
        var worked = true
        let written = change { record in
            if record.take(pack: pack, scores: scores) { worked = score(&record, from: data) }
            wait(&record, inbox, from: data)
        }
        return worked && written
    }

    /// An entry came from the watch. The page may be closed, so the widgets count it from the inbox until the page has it.
    func takeWaiting(_ inbox: Inbox, from data: URL) {
        _ = change { wait(&$0, inbox, from: data) }
    }

    private func wait(_ record: inout WidgetRecord, _ inbox: Inbox, from data: URL) {
        do {
            try record.takeWaiting(from: inbox, folder: data)
        } catch {
            // The next entry or save counts them.
            log.error("the watch's entries were not counted: \(error.localizedDescription, privacy: .public)")
        }
    }

    /// The live ATP was worked out, or the watch sent its own.
    func takeLive(from data: URL) {
        _ = change { $0.takeLive(folder: data) }
    }

    /// The readings or the workouts may have changed. False when the scores or the file were not made.
    func takeScores(from data: URL) -> Bool {
        var worked = true
        let written = change { worked = score(&$0, from: data) }
        return worked && written
    }

    private func score(_ record: inout WidgetRecord, from data: URL) -> Bool {
        do {
            try record.takeBody(folder: data, calendar: HealthDays.calendar())
            return true
        } catch {
            // Such as a phone that was locked meanwhile. The last ones stay, with their day.
            log.error("the widgets' scores were not worked out: \(error.localizedDescription, privacy: .public)")
            return false
        }
    }

    /// False when the file does not hold what `edit` made.
    private func change(_ edit: (inout WidgetRecord) -> Void) -> Bool {
        guard let folder = Self.folder else {
            log.error("the widgets' folder is not there")
            return false
        }
        kept = kept ?? WidgetRecord.kept(in: folder)
        var new = kept ?? WidgetRecord()
        edit(&new)
        guard new != kept else { return true }
        do {
            try new.keep(in: folder)
            // The system draws a closed app's widgets only so often in a day.
            let redraw = WidgetFace.redraws(from: kept, to: new)
            kept = new
            if redraw { WidgetCenter.shared.reloadAllTimelines() }
            return true
        } catch {
            // The next change tries again.
            log.error("the widgets' copy was not written: \(error.localizedDescription, privacy: .public)")
            return false
        }
    }
}
