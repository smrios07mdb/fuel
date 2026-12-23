import FuelCore
import HealthKit
import OSLog

/// Reads weight, body fat, lean mass, energy burned and workouts from Apple Health. It writes nothing.
/// Which readings count, and on which day, is in `FuelCore/HealthDays.swift`.
final class HealthReader: Sendable {
    private let store = HKHealthStore()
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "health")

    private static let types: Set<HKObjectType> = [
        HKQuantityType(.bodyMass), HKQuantityType(.bodyFatPercentage), HKQuantityType(.leanBodyMass),
        HKQuantityType(.activeEnergyBurned), HKQuantityType(.basalEnergyBurned), HKObjectType.workoutType(),
    ]

    /// Everything from the start of `since`, a day the page named. The first call asks for permission; later
    /// ones show nothing. Health does not say that reading was refused: it just gives nothing back.
    func read(since: String) async -> HealthDays.Reply {
        let calendar = HealthDays.calendar()
        guard HKHealthStore.isHealthDataAvailable(), let start = HealthDays.start(of: since, calendar: calendar) else {
            return .failed
        }
        do {
            try await store.requestAuthorization(toShare: [], read: Self.types)
            var readings = HealthDays.Readings()
            readings.active = try await totals(.activeEnergyBurned, from: start, calendar: calendar)
            readings.resting = try await totals(.basalEnergyBurned, from: start, calendar: calendar)
            readings.weight = try await samples(.bodyMass, .gramUnit(with: .kilo), from: start)
            readings.fat = try await samples(.bodyFatPercentage, .percent(), from: start).map {
                // Health keeps 18% as 0.18.
                HealthDays.Sample(at: $0.at, value: $0.value * 100, source: $0.source)
            }
            readings.lean = try await samples(.leanBodyMass, .gramUnit(with: .kilo), from: start)
            readings.workouts = try await workouts(from: start)
            return HealthDays.reply(readings, now: .now, calendar: calendar)
        } catch {
            // Such as a phone locked in the middle of a read. The next open reads again.
            log.error("Health was not read: \(error.localizedDescription, privacy: .public)")
            return .failed
        }
    }

    private static func since(_ start: Date) -> NSPredicate {
        HKQuery.predicateForSamples(withStart: start, end: nil, options: .strictStartDate)
    }

    /// One total a day, as Health works it out, so the same minutes counted by iPhone and watch count once.
    private func totals(_ id: HKQuantityTypeIdentifier, from start: Date, calendar: Calendar) async throws
        -> [Date: Double]
    {
        // Also a sample that started before the first midnight: Health gives each day its part of it.
        let overlapping = HKQuery.predicateForSamples(withStart: start, end: nil)
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: HKQuantityType(id), predicate: overlapping),
            options: .cumulativeSum, anchorDate: start, intervalComponents: DateComponents(day: 1))
        let collection = try await query.result(for: store)
        var out: [Date: Double] = [:]
        // The day before the first one then holds only that sample's other part, so it is not taken.
        for day in collection.statistics() where day.startDate >= start {
            guard let sum = day.sumQuantity() else { continue }
            out[calendar.startOfDay(for: day.startDate)] = sum.doubleValue(for: .kilocalorie())
        }
        return out
    }

    private func samples(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, from start: Date) async throws
        -> [HealthDays.Sample]
    {
        let query = HKSampleQueryDescriptor(
            predicates: [.quantitySample(type: HKQuantityType(id), predicate: Self.since(start))],
            sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            HealthDays.Sample(
                at: $0.startDate, value: $0.quantity.doubleValue(for: unit),
                source: $0.sourceRevision.source.bundleIdentifier)
        }
    }

    private func workouts(from start: Date) async throws -> [HealthDays.Workout] {
        let query = HKSampleQueryDescriptor(
            predicates: [.workout(Self.since(start))], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            HealthDays.Workout(
                start: $0.startDate, name: Self.name($0.workoutActivityType), seconds: $0.duration,
                kcal: $0.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?
                    .doubleValue(for: .kilocalorie()),
                source: $0.sourceRevision.source.bundleIdentifier)
        }
    }

    /// Health gives a number for the activity and no name.
    private static func name(_ type: HKWorkoutActivityType) -> String {
        switch type {
        case .walking: "Walking"
        case .running: "Running"
        case .cycling: "Cycling"
        case .hiking: "Hiking"
        case .swimming: "Swimming"
        case .rowing: "Rowing"
        case .elliptical: "Elliptical"
        case .stairClimbing, .stairs: "Stairs"
        case .traditionalStrengthTraining: "Strength training"
        case .functionalStrengthTraining: "Functional strength training"
        case .coreTraining: "Core training"
        case .highIntensityIntervalTraining: "Interval training"
        case .crossTraining: "Cross training"
        case .mixedCardio: "Mixed cardio"
        case .yoga: "Yoga"
        case .pilates: "Pilates"
        case .flexibility: "Flexibility"
        case .cooldown: "Cooldown"
        case .cardioDance, .socialDance: "Dance"
        case .boxing, .kickboxing: "Boxing"
        case .martialArts: "Martial arts"
        case .climbing: "Climbing"
        case .tennis: "Tennis"
        case .pickleball: "Pickleball"
        case .basketball: "Basketball"
        case .soccer: "Soccer"
        case .golf: "Golf"
        case .downhillSkiing, .crossCountrySkiing: "Skiing"
        case .snowboarding: "Snowboarding"
        default: "Workout"
        }
    }
}
