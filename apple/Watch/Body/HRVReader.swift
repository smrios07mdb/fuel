import FuelCore
import HealthKit

/// Reads heart rate variability from the watch's own Apple Health, for the Body screen and for the watch face part,
/// which both run this. What they show of it is in `FuelCore/Face/HRVFace.swift`.
final class HRVReader: Sendable {
    /// The measure Ready uses, RMSSD. Apple's other one, SDNN, has a scale of its own. Nil before watchOS 27.
    static let type = HKObjectType.quantityType(forIdentifier: HKQuantityTypeIdentifier(rawValue: AppInfo.rmssd))
    private let store = HKHealthStore()

    /// The folder the watch app and the face parts share.
    static var folder: URL {
        let shared = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: AppInfo.appGroup)
        return (shared ?? URL.applicationSupportDirectory).appending(path: FaceNumbers.folderName)
    }

    /// Today's readings and the newest one. The kept ones when Health gives nothing, such as on a locked watch.
    func latest() async -> [HRVReading] {
        HRVLog.keep((try? await read()) ?? [], in: Self.folder)
    }

    private func read() async throws -> [HRVReading] {
        guard HKHealthStore.isHealthDataAvailable(), Self.type != nil else { return [] }
        let midnight = Calendar(identifier: .gregorian).startOfDay(for: .now)
        let today = try await samples(HKQuery.predicateForSamples(withStart: midnight, end: nil, options: .strictStartDate))
        return today.isEmpty ? try await samples(nil, limit: 1) : today
    }

    private func samples(_ predicate: NSPredicate?, limit: Int? = nil) async throws -> [HRVReading] {
        guard let type = Self.type else { return [] }
        let query = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: type, predicate: predicate)],
            sortDescriptors: [SortDescriptor(\.startDate, order: .reverse)], limit: limit)
        return try await query.result(for: store).map {
            HRVReading(at: $0.startDate, ms: $0.quantity.doubleValue(for: .secondUnit(with: .milli)))
        }
    }

    /// Whether he has been asked for this. Health does not say what he answered.
    func asked() async -> Bool {
        guard let type = Self.type else { return false }
        return await asked([type])
    }

    private func asked(_ types: Set<HKObjectType>) async -> Bool {
        guard HKHealthStore.isHealthDataAvailable() else { return false }
        return (try? await store.statusForAuthorizationRequest(toShare: [], read: types)) == .unnecessary
    }

    /// Asks for all the Body screen reads, in one question. Only the app may ask, and only from the screen.
    func ask() async {
        let types = LiveReader.types.union(Self.type.map { [$0] } ?? [])
        guard HKHealthStore.isHealthDataAvailable(), await !asked(types) else { return }
        try? await store.requestAuthorization(toShare: [], read: types)
    }

    /// Calls `changed` for each new reading of this type, also when the app has to be started for it. Health does that
    /// once an hour at most for each type, and four times an hour for all of them together, while a part of mTOR is on the
    /// watch face. It stops doing it when an app does not say it is done.
    static func follow(_ type: HKSampleType, in store: HKHealthStore, _ changed: @escaping @Sendable () async -> Void) {
        store.execute(
            HKObserverQuery(sampleType: type, predicate: nil) { _, done, error in
                let done = Done(call: done)
                guard error == nil else { return done.call() }
                Task {
                    await changed()
                    done.call()
                }
            })
        store.enableBackgroundDelivery(for: type, frequency: .hourly) { _, _ in }
    }

    /// The same for heart rate variability.
    func follow(_ changed: @escaping @Sendable () async -> Void) {
        if let type = Self.type { Self.follow(type, in: store, changed) }
    }

    /// Health's own callback, which may be called from any thread.
    private struct Done: @unchecked Sendable {
        let call: HKObserverQueryCompletionHandler
    }
}
