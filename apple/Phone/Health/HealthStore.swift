import FuelCore
import HealthKit

/// Writes to Apple Health what `FuelCore/HealthWrite.swift` names. Every sample carries the mTOR entry's id and a
/// version, as its sync identifier: Health puts a higher version in the old one's place.
final class HealthStore: HealthWrite.Health {
    private let store = HKHealthStore()

    static let types: Set<HKSampleType> = Set(HealthWrite.Part.allCases.map(type))

    private static func type(_ part: HealthWrite.Part) -> HKSampleType {
        switch part {
        case .energy: HKQuantityType(.dietaryEnergyConsumed)
        case .protein: HKQuantityType(.dietaryProtein)
        case .carbs: HKQuantityType(.dietaryCarbohydrates)
        case .fat: HKQuantityType(.dietaryFatTotal)
        case .weight: HKQuantityType(.bodyMass)
        case .workout: HKObjectType.workoutType()
        }
    }

    func allowed() async -> Set<HealthWrite.Part> { parts(.sharingAuthorized) }

    func refused() async -> Set<HealthWrite.Part> { parts(.sharingDenied) }

    private func parts(_ status: HKAuthorizationStatus) -> Set<HealthWrite.Part> {
        Set(HealthWrite.Part.allCases.filter { store.authorizationStatus(for: Self.type($0)) == status })
    }

    func save(_ record: HealthWrite.Record, version: Int64, parts: Set<HealthWrite.Part>) async throws {
        func date(_ milliseconds: Double) -> Date { Date(timeIntervalSince1970: milliseconds / 1000) }
        func marked(_ id: String, _ more: [String: Any] = [:]) -> [String: Any] {
            var metadata = more
            metadata[HKMetadataKeySyncIdentifier] = id
            metadata[HKMetadataKeySyncVersion] = NSNumber(value: version)
            return metadata
        }
        // A meal can be logged ahead of its usual time, and nothing is eaten in the future.
        let at = min(date(record.at), .now)
        switch record.kind {
        case .food:
            let name: [String: Any] = [HKMetadataKeyFoodType: record.name ?? "Food"]
            let amounts: [(HealthWrite.Part, HKUnit, Double?)] = [
                (.energy, .kilocalorie(), record.kcal), (.protein, .gram(), record.p),
                (.carbs, .gram(), record.c), (.fat, .gram(), record.f),
            ]
            let samples: [HKSample] = amounts.compactMap { part, unit, value in
                guard parts.contains(part), let value else { return nil }
                return HKQuantitySample(
                    type: HKQuantityType(HKQuantityTypeIdentifier(rawValue: Self.type(part).identifier)),
                    quantity: HKQuantity(unit: unit, doubleValue: value), start: at, end: at,
                    metadata: marked("\(record.id).\(part.rawValue)", name))
            }
            try await store.save(
                HKCorrelation(
                    type: HKCorrelationType(.food), start: at, end: at, objects: Set(samples),
                    metadata: marked(record.id, name)))
        case .weight:
            guard let kg = record.kg else { return }
            try await store.save(
                HKQuantitySample(
                    type: HKQuantityType(.bodyMass), quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kg),
                    start: at, end: at, metadata: marked(record.id, [HKMetadataKeyWasUserEntered: true])))
        case .workout:
            guard let start = record.start, let end = record.end else { return }
            let configuration = HKWorkoutConfiguration()
            configuration.activityType = .traditionalStrengthTraining
            // No energy is added: mTOR does not know it.
            let builder = HKWorkoutBuilder(healthStore: store, configuration: configuration, device: .local())
            try await builder.beginCollection(at: date(start))
            try await builder.addMetadata(
                marked(record.id, record.name.map { [HKMetadataKeyWorkoutBrandName: $0] } ?? [:]))
            try await builder.endCollection(at: date(end))
            _ = try await builder.finishWorkout()
        }
    }

    func delete(id: String, kind: HealthWrite.Kind, parts: Set<HealthWrite.Part>) async throws {
        // The samples of a meal have ids of their own, and go one type at a time. So does the meal that holds them.
        var samples: [(HKSampleType, String)] = parts.map {
            (Self.type($0), kind == .food ? "\(id).\($0.rawValue)" : id)
        }
        if kind == .food { samples.insert((HKCorrelationType(.food), id), at: 0) }
        var failure: (any Error)?
        for (type, id) in samples {
            do {
                _ = try await store.deleteObjects(
                    of: type,
                    predicate: HKQuery.predicateForObjects(
                        withMetadataKey: HKMetadataKeySyncIdentifier, allowedValues: [id]))
            } catch let error as HKError where error.code == .errorNoData {
                // Such as one already deleted in the Health app.
            } catch {
                failure = error
            }
        }
        if let failure { throw failure }
    }
}
