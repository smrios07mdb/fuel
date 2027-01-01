import FuelCore
import HealthKit
import OSLog

/// Asks Apple Health what `FuelCore/HealthRead.swift` wants to know. Only the calls of HealthKit are here: every choice,
/// such as which days, whose readings and what a failure means for the rest, is in FuelCore, where it is tested.
/// What mTOR writes is in `HealthStore.swift`.
final class HealthReader: HealthRead.Health {
    private let store = HKHealthStore()
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "health")

    private static let types = Set<HKObjectType>([
        HKQuantityType(.bodyMass), HKQuantityType(.bodyFatPercentage), HKQuantityType(.leanBodyMass),
        HKQuantityType(.activeEnergyBurned), HKQuantityType(.basalEnergyBurned), HKObjectType.workoutType(),
        HKCharacteristicType(.dateOfBirth),
    ]).union(BodyStore.Kind.allCases.compactMap(type))

    private static let rmssd = HKQuantityTypeIdentifier(rawValue: AppInfo.rmssd)
    private static let perMinute = HKUnit.count().unitDivided(by: .minute())

    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    func ask() async throws {
        try await store.requestAuthorization(toShare: HealthStore.types, read: Self.types)
    }

    func failure(_ error: any Error) -> HealthRead.Failure? {
        switch (error as? HKError)?.code {
        case nil: nil
        case .errorDatabaseInaccessible: .locked
        case .errorAuthorizationNotDetermined: .notAsked
        case .errorInvalidArgument: .stretch
        default: .other
        }
    }

    /// `line` holds counts and Health's own words for an error, never a reading.
    func log(_ line: String, failed: Bool) {
        if failed { log.error("\(line, privacy: .public)") } else { log.notice("\(line, privacy: .public)") }
    }

    /// Calls `woken` once now and for new steps or sleep, also when the app has to be started for it. Steps come on
    /// most days without a watch, and sleep once he is up. Whoever is called must call back when done, or Health
    /// stops waking the app. `failed` when Health ended the query, and then there are no more calls.
    func follow(
        _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        follow([HKQuantityType(.stepCount), HKCategoryType(.sleepAnalysis)], woken, failed: failed)
    }

    /// The same for what moves the live ATP: heart rate, which comes all the time, or workouts.
    func follow(
        heart: Bool, _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        follow([heart ? HKQuantityType(.heartRate) : .workoutType()], woken, failed: failed)
    }

    private func follow(
        _ types: [HKSampleType], _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        guard isAvailable else { return }
        let query = HKObserverQuery(
            queryDescriptors: types.map { HKQueryDescriptor(sampleType: $0, predicate: nil) }
        ) { [store, log] query, _, done, error in
            let done = Done(call: done)
            if let error {
                log.error("Health is not followed: \(error.localizedDescription, privacy: .public)")
                store.stop(query)
                done.call()
                Task { await failed() }
                return
            }
            Task { @MainActor in woken { done.call() } }
        }
        store.execute(query)
        for type in types {
            store.enableBackgroundDelivery(for: type, frequency: .hourly) { [log] ok, error in
                guard !ok else { return }
                log.error("No background reads: \(error?.localizedDescription ?? "refused", privacy: .public)")
            }
        }
    }

    /// Health's own callback, which may be called from any thread.
    private struct Done: @unchecked Sendable {
        let call: HKObserverQueryCompletionHandler
    }

    /// Nil for a kind this iOS does not have: heart rate variability is RMSSD, new in iOS 27.
    private static func type(_ kind: BodyStore.Kind) -> HKSampleType? {
        switch kind {
        case .sleep: HKCategoryType(.sleepAnalysis)
        case .hrv: HKObjectType.quantityType(forIdentifier: rmssd)
        case .breathing: HKQuantityType(.respiratoryRate)
        case .wrist: HKQuantityType(.appleSleepingWristTemperature)
        case .resting: HKQuantityType(.restingHeartRate)
        case .heart: HKQuantityType(.heartRate)
        case .steps: HKQuantityType(.stepCount)
        case .vo2max: HKQuantityType(.vo2Max)
        case .workouts: HKObjectType.workoutType()
        case .effort: HKQuantityType(.workoutEffortScore)
        case .estimatedEffort: HKQuantityType(.estimatedWorkoutEffortScore)
        case .energy: HKQuantityType(.activeEnergyBurned)
        case .oxygen: HKQuantityType(.oxygenSaturation)
        }
    }

    func has(_ kind: BodyStore.Kind) -> Bool { Self.type(kind) != nil }

    func oldest(_ kind: BodyStore.Kind, from origins: [HKSource]?) async throws -> Date? {
        guard let type = Self.type(kind) else { return nil }
        return try await HKSampleQueryDescriptor(
            predicates: [
                .sample(type: type, predicate: origins.map { HKQuery.predicateForObjects(from: Set($0)) })
            ], sortDescriptors: [SortDescriptor(\.startDate)], limit: 1
        ).result(for: store).first?.startDate
    }

    private static func type(_ total: HealthRead.Total) -> HKQuantityType {
        switch total {
        case .active: HKQuantityType(.activeEnergyBurned)
        case .basal: HKQuantityType(.basalEnergyBurned)
        case .heart: HKQuantityType(.heartRate)
        case .steps: HKQuantityType(.stepCount)
        }
    }

    func origins(of written: HealthRead.Written) async throws -> [(id: String, origin: HKSource)] {
        let sources =
            switch written {
            case .basal:
                try await HKSourceQueryDescriptor(predicate: .quantitySample(type: HKQuantityType(.basalEnergyBurned)))
                    .result(for: store)
            case .workouts: try await HKSourceQueryDescriptor(predicate: .workout()).result(for: store)
            }
        return sources.map { ($0.bundleIdentifier, $0) }
    }

    func totals(
        _ total: HealthRead.Total, in time: Range<Date>, every interval: DateComponents,
        only: HealthRead.Only<HKSource>?
    ) async throws -> [(start: Date, value: Double)] {
        let whose: NSPredicate? =
            switch only {
            case nil: nil
            case .watch:
                HKQuery.predicateForObjects(withDeviceProperty: HKDevicePropertyKeyModel, allowedValues: ["Watch"])
            case .origins(let sources): HKQuery.predicateForObjects(from: Set(sources))
            }
        let touching = HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound)
        let unit: HKUnit =
            switch total {
            case .active, .basal: .kilocalorie()
            case .heart: Self.perMinute
            case .steps: .count()
            }
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(
                type: Self.type(total),
                predicate: NSCompoundPredicate(andPredicateWithSubpredicates: [touching] + (whose.map { [$0] } ?? []))),
            options: total == .heart ? .discreteAverage : .cumulativeSum, anchorDate: time.lowerBound,
            intervalComponents: interval)
        return try await query.result(for: store).statistics().compactMap { one in
            (one.sumQuantity() ?? one.averageQuantity()).map { (one.startDate, $0.doubleValue(for: unit)) }
        }
    }

    func burned(from start: Date, to end: Date?) async throws -> Double? {
        try await HKStatisticsQueryDescriptor(
            predicate: .quantitySample(
                type: HKQuantityType(.activeEnergyBurned),
                predicate: HKQuery.predicateForSamples(
                    withStart: start, end: end, options: end == nil ? [] : .strictEndDate)),
            options: .cumulativeSum
        ).result(for: store)?.sumQuantity()?.doubleValue(for: .kilocalorie())
    }

    private static func type(_ measure: HealthRead.Measure) -> (HKQuantityType, HKUnit) {
        switch measure {
        case .weight: (HKQuantityType(.bodyMass), .gramUnit(with: .kilo))
        case .fat: (HKQuantityType(.bodyFatPercentage), .percent())
        case .lean: (HKQuantityType(.leanBodyMass), .gramUnit(with: .kilo))
        case .hrv: (HKQuantityType(rmssd), .secondUnit(with: .milli))
        case .breathing: (HKQuantityType(.respiratoryRate), perMinute)
        case .wrist: (HKQuantityType(.appleSleepingWristTemperature), .degreeCelsius())
        case .oxygen: (HKQuantityType(.oxygenSaturation), .percent())
        case .resting: (HKQuantityType(.restingHeartRate), perMinute)
        case .vo2max:
            (
                HKQuantityType(.vo2Max),
                .literUnit(with: .milli).unitDivided(by: .gramUnit(with: .kilo).unitMultiplied(by: .minute()))
            )
        }
    }

    func samples(_ measure: HealthRead.Measure, from start: Date, to end: Date?, starting: Bool) async throws
        -> [BodyDays.Sample]
    {
        let (type, unit) = Self.type(measure)
        let query = HKSampleQueryDescriptor(
            predicates: [
                .quantitySample(
                    type: type,
                    predicate: HKQuery.predicateForSamples(
                        withStart: start, end: end, options: starting ? .strictStartDate : []))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            BodyDays.Sample(
                start: $0.startDate, end: $0.endDate, value: $0.quantity.doubleValue(for: unit),
                source: $0.sourceRevision.source.bundleIdentifier)
        }
    }

    func sleep(in time: Range<Date>) async throws -> [BodyDays.Sleep] {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .categorySample(
                    type: HKCategoryType(.sleepAnalysis),
                    predicate: HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).compactMap {
            let stage: BodyDays.Stage
            switch HKCategoryValueSleepAnalysis(rawValue: $0.value) {
            case .inBed: stage = .inBed
            case .awake: stage = .awake
            case .asleepCore: stage = .core
            case .asleepDeep: stage = .deep
            case .asleepREM: stage = .rem
            case .asleepUnspecified: stage = .unstaged
            default: return nil
            }
            return BodyDays.Sleep(
                start: $0.startDate, end: $0.endDate, stage: stage, source: $0.sourceRevision.source.bundleIdentifier,
                zone: $0.metadata?[HKMetadataKeyTimeZone] as? String)
        }
    }

    func heartRates(in time: Range<Date>, take: (RawHeart.Reading) -> Void) async throws {
        let query = HKQuantitySeriesSampleQueryDescriptor(
            predicate: .quantitySample(
                type: HKQuantityType(.heartRate),
                predicate: HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound)),
            // For who wrote each one.
            options: .includeSample)
        for try await reading in query.results(for: store) {
            take(
                RawHeart.Reading(
                    start: reading.dateInterval.start, end: reading.dateInterval.end,
                    bpm: reading.quantity.doubleValue(for: Self.perMinute),
                    source: reading.sample?.sourceRevision.source.bundleIdentifier ?? ""))
        }
    }

    func workouts(from start: Date, to end: Date?) async throws -> [(session: HKWorkout, workout: HealthRead.Workout)] {
        let query = HKSampleQueryDescriptor(
            predicates: [.workout(HKQuery.predicateForSamples(withStart: start, end: end, options: .strictStartDate))],
            sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            (
                $0,
                HealthRead.Workout(
                    start: $0.startDate, end: $0.endDate, name: Self.name($0.workoutActivityType),
                    kind: WorkoutKind.words($0.workoutActivityType.rawValue), seconds: $0.duration,
                    kcal: $0.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()?
                        .doubleValue(for: .kilocalorie()),
                    source: $0.sourceRevision.source.bundleIdentifier)
            )
        }
    }

    /// The score is a sample of its own, tied to the workout.
    func efforts(of workout: HKWorkout, estimated: Bool) async throws -> [Double] {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .quantitySample(
                    type: HKQuantityType(estimated ? .estimatedWorkoutEffortScore : .workoutEffortScore),
                    predicate: HKQuery.predicateForWorkoutEffortSamplesRelated(workout: workout, activity: nil))
            ], sortDescriptors: [])
        return try await query.result(for: store).map { $0.quantity.doubleValue(for: .appleEffortScore()) }
    }

    func zones(of workout: HKWorkout) async throws -> HealthRead.Zones? {
        guard #available(iOS 27.0, *) else { return nil }
        return workout.zoneGroup(for: HKQuantityType(.heartRate)).map { Self.zones($0.configuration) }
    }

    func zones() async throws -> HealthRead.Zones? {
        guard #available(iOS 27.0, *) else { return nil }
        return try await store.preferredWorkoutZoneConfiguration(for: HKQuantityType(.heartRate)).map(Self.zones)
    }

    func birthDate() async throws -> DateComponents? {
        do {
            return try store.dateOfBirthComponents()
        } catch let error as HKError {
            // Refused, or none typed in the Health app.
            if [.errorNoData, .errorAuthorizationDenied].contains(error.code) { return nil }
            throw error
        } catch {
            // Health gives nil and no error for a date that is not set, which Swift turns into an error of its own.
            return nil
        }
    }

    /// The first zone has no lower end.
    @available(iOS 27.0, *)
    private static func zones(_ of: HKWorkoutZoneConfiguration) -> HealthRead.Zones {
        HealthRead.Zones(
            limits: of.zones.dropFirst().compactMap { $0.minimum?.doubleValue(for: perMinute) },
            ofAnApp: of.source == .app)
    }

    /// Health gives a number for the activity and no name. Load goes by these words: those of the rest are in
    /// `WorkoutKind`.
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
