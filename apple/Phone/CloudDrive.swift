import FuelCore
import UIKit

/// The daily copy of the backup in mTOR's folder in iCloud Drive, shown in Files as mTOR. The rules are in
/// `FuelCore`. This finds the folder and asks iOS how far each upload is.
struct CloudDrive: Sendable {
    private let memory: URL
    private let backup: CloudBackup

    init(folder: URL) {
        memory = folder.appending(path: "cloud.json")
        backup = CloudBackup(memory: memory, folder: Self.folder, upload: Self.upload, listed: Self.listed)
    }

    func lastUploaded() -> String? { CloudBackup.lastUploaded(memory: memory) }

    func status() async -> CloudStatus { await backup.status() }

    /// Finished also when mTOR is closed right after the page sent it.
    @MainActor
    func copy(_ text: String, day: String) async -> CloudStatus {
        let hold = Hold()
        defer { hold.end() }
        return await backup.copy(text, day: day)
    }

    /// Time from iOS to finish something with mTOR off the screen. iOS ends an app that holds on past its time, so
    /// the hold is let go then, done or not.
    @MainActor
    final class Hold {
        private var task = UIBackgroundTaskIdentifier.invalid

        init() {
            task = UIApplication.shared.beginBackgroundTask { self.end() }
        }

        func end() {
            guard task != .invalid else { return }
            UIApplication.shared.endBackgroundTask(task)
            task = .invalid
        }
    }

    /// Nil while iCloud is off. Asking can take a while, so never on the main thread.
    @Sendable private static func folder() -> URL? {
        guard FileManager.default.ubiquityIdentityToken != nil,
            let container = FileManager.default.url(forUbiquityContainerIdentifier: CloudCopies.containerID)
        else { return nil }
        // Only what is in Documents shows in Files.
        return container.appending(path: "Documents", directoryHint: .isDirectory)
    }

    /// The copies iCloud knows of, also those the folder does not show yet: on a new or restored iPhone the list
    /// takes a while to arrive. Nil when it has not arrived in time.
    @Sendable private static func listed() async -> Set<String>? {
        await Listing().names(within: .seconds(10))
    }

    /// One search of mTOR's folder in iCloud. It answers once, when its first gathering ends or the time is up.
    @MainActor
    private final class Listing {
        private let query = NSMetadataQuery()
        private var waiting: CheckedContinuation<Set<String>?, Never>?
        private var observer: (any NSObjectProtocol)?

        func names(within limit: Duration) async -> Set<String>? {
            query.searchScopes = [NSMetadataQueryUbiquitousDocumentsScope]
            query.predicate = NSPredicate(format: "%K LIKE %@", NSMetadataItemFSNameKey, "fuel-backup-*.json")
            return await withCheckedContinuation { continuation in
                waiting = continuation
                observer = NotificationCenter.default.addObserver(
                    forName: .NSMetadataQueryDidFinishGathering, object: query, queue: .main
                ) { _ in
                    MainActor.assumeIsolated { self.finish(gathered: true) }
                }
                guard query.start() else { return finish(gathered: false) }
                Task {
                    try? await Task.sleep(for: limit)
                    finish(gathered: false)
                }
            }
        }

        private func finish(gathered: Bool) {
            guard let waiting else { return }
            self.waiting = nil
            query.disableUpdates()
            let names = query.results.compactMap {
                ($0 as? NSMetadataItem)?.value(forAttribute: NSMetadataItemFSNameKey) as? String
            }
            query.stop()
            if let observer { NotificationCenter.default.removeObserver(observer) }
            waiting.resume(returning: gathered ? Set(names) : nil)
        }
    }

    @Sendable private static func upload(_ file: URL) -> CloudUpload {
        var url = file
        url.removeAllCachedResourceValues()
        let values = try? url.resourceValues(forKeys: [.ubiquitousItemIsUploadedKey, .ubiquitousItemUploadingErrorKey])
        if values?.ubiquitousItemIsUploaded == true { return .done }
        guard let error = values?.ubiquitousItemUploadingError else { return .waiting }
        switch CocoaError.Code(rawValue: error.code) {
        case .ubiquitousFileNotUploadedDueToQuota: return .failed(.full)
        case .ubiquitousFileUbiquityServerNotAvailable: return .failed(.unreachable)
        default: return .failed(.upload)
        }
    }
}
