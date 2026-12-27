import Foundation

/// Why there is no copy in iCloud Drive. The page puts each in words.
public enum CloudProblem: String, Codable, Sendable {
    /// iCloud is off on the phone, or off for mTOR.
    case off
    /// The iCloud storage is full.
    case full
    case unreachable
    /// The file could not be written on the phone.
    case write
    /// iCloud did not take the file, for a reason it does not name here.
    case upload
}

/// What iCloud says about one file.
public enum CloudUpload: Equatable, Sendable {
    case done
    case waiting
    case failed(CloudProblem)
}

/// What the page is told. A copy counts only once iCloud says it is uploaded: a full iCloud still takes the write.
public struct CloudStatus: Codable, Equatable, Sendable {
    /// The day of the newest copy in the folder, uploaded or not.
    public var day: String?
    /// The day of the newest uploaded copy.
    public var uploaded: String?
    /// The newest copy is still on its way up.
    public var waiting = false
    public var problem: CloudProblem?
    /// The newest copy has fewer logged days than the one before, so no older one was removed.
    public var fewer = false
    /// The newest copy was not written over: it holds things the phone's data lacks.
    public var kept = false
}

/// The copies and what is remembered about them, one call at a time and off the main thread.
public actor CloudBackup {
    private struct Memory: Codable {
        var uploaded: String?
        var fewer: String?
        var failed = false
        /// The day whose copy was left as it was.
        var kept: String?
        /// The marks of the newest copies this install wrote or matched (`CloudCopies.mark`).
        var wrote: [String]?
    }

    private let folder: @Sendable () -> URL?
    private let upload: @Sendable (URL) -> CloudUpload
    private let file: URL

    /// `folder` is nil while iCloud is off. `memory` is a small file on the phone.
    public init(
        memory: URL, folder: @escaping @Sendable () -> URL?, upload: @escaping @Sendable (URL) -> CloudUpload
    ) {
        file = memory
        self.folder = folder
        self.upload = upload
    }

    /// The newest uploaded copy as last seen, so that Today need not wait for iCloud.
    public nonisolated static func lastUploaded(memory: URL) -> String? {
        read(memory).uploaded
    }

    public func status() -> CloudStatus {
        status(in: folder())
    }

    /// The day's copy, made or brought up to date from the page's backup file.
    public func copy(_ text: String, day: String) -> CloudStatus {
        let folder = folder()
        if let folder {
            var memory = Self.read(file)
            do {
                let copies = CloudCopies(folder: folder)
                let uploaded = try copies.copies().first { state($0) == .done }?.day
                // Kept before the write too: an app stopped in the middle still knows its own copy.
                let added = try copies.add(text, day: day, uploaded: uploaded, mine: Set(memory.wrote ?? [])) {
                    mark in
                    memory.wrote = Array(((memory.wrote ?? []).filter { $0 != mark } + [mark]).suffix(4))
                    keep(memory)
                }
                switch added {
                case .written(let fewer):
                    memory.fewer = fewer ? day : nil
                    memory.kept = nil
                case .already: memory.kept = nil
                case .kept: memory.kept = day
                case .empty: break
                }
                memory.failed = false
            } catch {
                memory.failed = true
            }
            keep(memory)
        }
        return status(in: folder)
    }

    private func status(in folder: URL?) -> CloudStatus {
        var memory = Self.read(file)
        var status = CloudStatus(uploaded: memory.uploaded)
        guard let folder else {
            status.problem = .off
            return status
        }
        guard let copies = try? CloudCopies(folder: folder).copies() else {
            status.problem = .unreachable
            return status
        }
        status.day = copies.first?.day
        status.uploaded = copies.first { state($0) == .done }?.day
        if let newest = copies.first {
            switch state(newest) {
            case .done: break
            case .waiting: status.waiting = true
            case .failed(let problem): status.problem = problem
            }
            status.fewer = memory.fewer == newest.day
            status.kept = memory.kept == newest.day
            // An earlier version of today's copy is in iCloud while the newer one is on its way.
            if memory.uploaded == newest.day { status.uploaded = newest.day }
        }
        if memory.failed { status.problem = .write }
        memory.uploaded = status.uploaded
        keep(memory)
        return status
    }

    private func state(_ copy: CloudCopies.Copy) -> CloudUpload {
        // Only an uploaded file is ever taken off the phone.
        copy.onPhone ? upload(copy.url) : .done
    }

    private static func read(_ url: URL) -> Memory {
        guard let data = try? Data(contentsOf: url), let memory = try? JSONDecoder().decode(Memory.self, from: data)
        else { return Memory() }
        return memory
    }

    private func keep(_ memory: Memory) {
        guard let data = try? JSONEncoder().encode(memory) else { return }
        try? Files.write(data, to: file)
    }
}
