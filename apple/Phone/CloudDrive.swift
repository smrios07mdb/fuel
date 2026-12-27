import FuelCore
import UIKit

/// The daily copy of the backup in mTOR's folder in iCloud Drive, shown in Files as mTOR. The rules are in
/// `FuelCore`. This finds the folder and asks iOS how far each upload is.
struct CloudDrive: Sendable {
    private let memory: URL
    private let backup: CloudBackup

    init(folder: URL) {
        memory = folder.appending(path: "cloud.json")
        backup = CloudBackup(memory: memory, folder: Self.folder, upload: Self.upload)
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
