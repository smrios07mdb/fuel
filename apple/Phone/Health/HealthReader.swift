import FuelCore
import HealthKit
import OSLog

/// Reads weight, body fat, lean mass, energy burned and workouts from Apple Health. What Fuel writes is in
/// `HealthStore.swift`.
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
            // One sheet asks for reading and writing. It shows only for what has not been answered yet.
            try await store.requestAuthorization(toShare: HealthStore.types, read: Self.types)
            var readings = HealthDays.Readings()
            readings.active = try await totals(.activeEnergyBurned, from: start, calendar: calendar)
            readings.resting = try await resting(from: start, calendar: calendar)
            readings.watchHours = try await watchHours(from: start)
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

    /// Health's own totals, one for each interval, so the same minutes counted by iPhone and watch count once.
    /// `only` narrows whose samples are counted.
    private func statistics(
        _ id: HKQuantityTypeIdentifier, from start: Date, every interval: DateComponents, only: NSPredicate? = nil
    ) async throws -> [(start: Date, kcal: Double)] {
        // Also a sample that started before the first midnight: Health gives each day its part of it.
        let overlapping = HKQuery.predicateForSamples(withStart: start, end: nil)
        let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [overlapping] + (only.map { [$0] } ?? []))
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: HKQuantityType(id), predicate: predicate),
            options: .cumulativeSum, anchorDate: start, intervalComponents: interval)
        // The interval before the first one then holds only that sample's other part, so it is not taken.
        return try await query.result(for: store).statistics().compactMap {
            guard $0.startDate >= start, let sum = $0.sumQuantity() else { return nil }
            return ($0.startDate, sum.doubleValue(for: .kilocalorie()))
        }
    }

    private func totals(
        _ id: HKQuantityTypeIdentifier, from start: Date, calendar: Calendar, only: NSPredicate? = nil
    ) async throws -> [Date: Double] {
        let days = try await statistics(id, from: start, every: DateComponents(day: 1), only: only)
        return Dictionary(days.map { (calendar.startOfDay(for: $0.start), $0.kcal) }) { first, _ in first }
    }

    /// From Apple's own sources only: a scale app can write its own resting number.
    private func resting(from start: Date, calendar: Calendar) async throws -> [Date: Double] {
        let type = HKQuantityType(.basalEnergyBurned)
        let sources = try await HKSourceQueryDescriptor(predicate: .quantitySample(type: type)).result(for: store)
        let apple = Set(sources.filter { HealthDays.isApple($0.bundleIdentifier) })
        guard !apple.isEmpty else { return [:] }
        return try await totals(
            .basalEnergyBurned, from: start, calendar: calendar, only: HKQuery.predicateForObjects(from: apple))
    }

    /// The start of each hour with active energy that a watch measured.
    private func watchHours(from start: Date) async throws -> [Date] {
        let watch = HKQuery.predicateForObjects(withDeviceProperty: HKDevicePropertyKeyModel, allowedValues: ["Watch"])
        return try await statistics(.activeEnergyBurned, from: start, every: DateComponents(hour: 1), only: watch)
            .filter { $0.kcal > 0 }.map(\.start)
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
