import FuelCore
import HealthKit
import OSLog

/// Reads weight, body fat, lean mass, energy burned and workouts from Apple Health for the page, and sleep, heart,
/// breathing, steps and effort for the records on the phone. What mTOR writes is in `HealthStore.swift`.
/// Which readings count, and on which day, is in `FuelCore/HealthDays.swift` and `FuelCore/BodyDays.swift`.
final class HealthReader: Sendable {
    private let store = HKHealthStore()
    private let log = Logger(subsystem: "io.github.smrios07mdb.fuel", category: "health")

    private static let types = Set<HKObjectType>([
        HKQuantityType(.bodyMass), HKQuantityType(.bodyFatPercentage), HKQuantityType(.leanBodyMass),
        HKQuantityType(.activeEnergyBurned), HKQuantityType(.basalEnergyBurned), HKObjectType.workoutType(),
    ]).union(BodyStore.Kind.allCases.compactMap(type))

    private static let rmssd = HKQuantityTypeIdentifier(rawValue: AppInfo.rmssd)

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

    /// Health's own totals or means, one for each interval, so the same minutes counted by iPhone and watch count once.
    /// `only` narrows whose samples are counted.
    private func statistics(
        _ id: HKQuantityTypeIdentifier, _ unit: HKUnit = .kilocalorie(), _ options: HKStatisticsOptions = .cumulativeSum,
        from start: Date, to end: Date? = nil, every interval: DateComponents, only: NSPredicate? = nil
    ) async throws -> [(start: Date, value: Double)] {
        // Also a sample that started before the first midnight: Health gives each day its part of it.
        let overlapping = HKQuery.predicateForSamples(withStart: start, end: end)
        let predicate = NSCompoundPredicate(andPredicateWithSubpredicates: [overlapping] + (only.map { [$0] } ?? []))
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(type: HKQuantityType(id), predicate: predicate),
            options: options, anchorDate: start, intervalComponents: interval)
        // The interval before the first one then holds only that sample's other part, so it is not taken.
        return try await query.result(for: store).statistics().compactMap {
            guard $0.startDate >= start, $0.startDate < end ?? .distantFuture,
                let quantity = $0.sumQuantity() ?? $0.averageQuantity()
            else { return nil }
            return ($0.startDate, quantity.doubleValue(for: unit))
        }
    }

    /// The same for whole days. For some stretches Health fails with "Unable to invalidate interval: no data source
    /// available" (developer.apple.com/forums/thread/818327), and shorter ones work. So a stretch that fails is read in
    /// parts, and a day that still fails has none of these readings. `skipped` is told its start.
    private func statistics(
        _ id: HKQuantityTypeIdentifier, _ unit: HKUnit = .kilocalorie(), _ options: HKStatisticsOptions = .cumulativeSum,
        in days: Range<Date>, every interval: DateComponents, only: NSPredicate? = nil,
        skipped: (Date) -> Void = { _ in }
    ) async throws -> [(start: Date, value: Double)] {
        try await InParts.read(
            days, calendar: HealthDays.calendar(), splits: { ($0 as? HKError)?.code == .errorInvalidArgument },
            skipped: { [log] day, error in
                log.error(
                    "A day of \(id.rawValue, privacy: .public) was not read: \(error.localizedDescription, privacy: .public)")
                skipped(day)
            }
        ) {
            try await self.statistics(
                id, unit, options, from: $0.lowerBound, to: $0.upperBound, every: interval, only: only)
        }
    }

    private func totals(
        _ id: HKQuantityTypeIdentifier, from start: Date, calendar: Calendar, only: NSPredicate? = nil
    ) async throws -> [Date: Double] {
        let days = try await statistics(id, from: start, every: DateComponents(day: 1), only: only)
        return Dictionary(days.map { (calendar.startOfDay(for: $0.start), $0.value) }) { first, _ in first }
    }

    /// From Apple's own sources only: a scale app can write its own resting number.
    private func resting(from start: Date, calendar: Calendar) async throws -> [Date: Double] {
        guard let apple = try await appleResting() else { return [:] }
        return try await totals(.basalEnergyBurned, from: start, calendar: calendar, only: apple)
    }

    /// Picks Apple's own resting energy. Nil when there is none.
    private func appleResting() async throws -> NSPredicate? {
        let type = HKQuantityType(.basalEnergyBurned)
        let sources = try await HKSourceQueryDescriptor(predicate: .quantitySample(type: type)).result(for: store)
        let apple = Set(sources.filter { HealthDays.isApple($0.bundleIdentifier) })
        return apple.isEmpty ? nil : HKQuery.predicateForObjects(from: apple)
    }

    /// The start of each hour with active energy that a watch measured.
    private func watchHours(from start: Date) async throws -> [Date] {
        let watch = HKQuery.predicateForObjects(withDeviceProperty: HKDevicePropertyKeyModel, allowedValues: ["Watch"])
        return try await statistics(.activeEnergyBurned, from: start, every: DateComponents(hour: 1), only: watch)
            .filter { $0.value > 0 }.map(\.start)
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

/// The readings for the body records. `BodyStore` asks for them one month at a time.
extension HealthReader: BodyStore.Source {
    /// Brings the records on the phone up to date. It shows no permission sheet: `read` has asked for these too.
    /// Throws such as when the phone is locked in the middle of it: the next one goes on from the last month saved.
    /// `recent` is called once the months today's scores need are in, before the older ones. `found` comes before
    /// that, when a read after an update has something to read.
    func updateBody(
        in folder: URL, recent: @Sendable () async -> Void, found: @Sendable () async -> Void
    ) async throws {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        try await BodyStore(folder: folder).update(
            from: self, calendar: HealthDays.calendar(), recent: recent, found: found)
    }

    /// Calls `woken` once now and for new steps or sleep, also when the app has to be started for it. Steps come on
    /// most days without a watch, and sleep once he is up. Whoever is called must call back when done, or Health
    /// stops waking the app. `failed` when Health ended the query, and then there are no more calls.
    func follow(
        _ woken: @escaping @MainActor @Sendable (@escaping () -> Void) -> Void,
        failed: @escaping @MainActor @Sendable () -> Void
    ) {
        guard HKHealthStore.isHealthDataAvailable() else { return }
        let types: [HKSampleType] = [HKQuantityType(.stepCount), HKCategoryType(.sleepAnalysis)]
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

    func first(_ kind: BodyStore.Kind) async throws -> Date? {
        guard let type = Self.type(kind) else { return nil }
        let query = HKSampleQueryDescriptor(
            predicates: [.sample(type: type)], sortDescriptors: [SortDescriptor(\.startDate)], limit: 1)
        if [.hrv, .oxygen].contains(kind) {
            return try await unlessNotAsked { try await query.result(for: self.store).first?.startDate }
        }
        guard kind == .estimatedEffort else { return try await query.result(for: store).first?.startDate }
        return try await unlessRefused { try await query.result(for: self.store).first?.startDate }
    }

    func readings(days: Range<Date>, nights: Range<Date>) async throws -> BodyDays.Readings {
        let beats = HKUnit.count().unitDivided(by: .minute())
        var read = BodyDays.Readings()
        read.sleep = try await sleep(nights)
        if Self.type(.hrv) != nil {
            read.hrv =
                try await unlessNotAsked {
                    try await self.samples(Self.rmssd, .secondUnit(with: .milli), in: nights)
                } ?? []
        }
        read.breathing = try await samples(.respiratoryRate, beats, in: nights)
        read.wrist = try await samples(.appleSleepingWristTemperature, .degreeCelsius(), in: nights)
        // Health keeps 97% as 0.97. Some watches sold in the United States have no readings of it.
        read.oxygen =
            (try await unlessNotAsked { try await self.samples(.oxygenSaturation, .percent(), in: nights) } ?? []).map {
                BodyDays.Sample(start: $0.start, end: $0.end, value: $0.value * 100, source: $0.source)
            }
        read.resting = try await samples(.restingHeartRate, beats, in: days)
        read.vo2max = try await samples(
            .vo2Max,
            .literUnit(with: .milli).unitDivided(by: .gramUnit(with: .kilo).unitMultiplied(by: .minute())), in: days)
        // One mean a minute from Health itself: a workout keeps many heart rates in one sample.
        var unmeant: [Date] = []
        read.heart = try await statistics(
            .heartRate, beats, .discreteAverage, in: days, every: DateComponents(minute: 1),
            skipped: { unmeant.append($0) }
        ).map { BodyDays.Beat(at: $0.start, bpm: $0.value) }
        for start in unmeant {
            guard let day = HealthDays.calendar().dateInterval(of: .day, for: start) else { continue }
            read.heart += try await heart(day: day.start..<day.end)
        }
        // By the hour: a day that is not over is judged against what earlier days had by the same time.
        let hour = DateComponents(hour: 1)
        let steps = try await statistics(.stepCount, .count(), in: days, every: hour)
        read.steps = Dictionary(steps.map { ($0.start, $0.value) }) { first, _ in first }
        let moves = try await statistics(
            .stepCount, .count(), in: days, every: DateComponents(minute: BodyDays.stepMinutes))
        read.moves = Dictionary(moves.map { ($0.start, $0.value) }) { first, _ in first }
        var missed = Set<Date>()
        var energy = try await statistics(
            .activeEnergyBurned, in: days, every: hour, skipped: { missed.insert($0) })
        read.active = BodyDays.energy(energy, missed: missed, calendar: HealthDays.calendar())
        if let apple = try await appleResting() {
            energy += try await statistics(
                .basalEnergyBurned, in: days, every: hour, only: apple, skipped: { missed.insert($0) })
        }
        read.energy = BodyDays.energy(energy, missed: missed, calendar: HealthDays.calendar())
        read.workouts = try await trained(days)
        return read
    }

    /// A day's heart rate from the readings themselves, for a day Health has no means for. It is read an hour at a
    /// time, and a series, such as a workout's, heart rate by heart rate. None when Health fails on this too.
    func heart(day: Range<Date>) async throws -> [BodyDays.Beat] {
        let unit = HKUnit.count().unitDivided(by: .minute())
        let beats = try await RawHeart.beats(
            day,
            leavesOut: { ($0 as? HKError).map { $0.code != .errorDatabaseInaccessible } ?? false },
            failed: { [log] error in
                log.error("A day's heart rates were not read: \(error.localizedDescription, privacy: .public)")
            }
        ) { time, take in
            let query = HKQuantitySeriesSampleQueryDescriptor(
                predicate: .quantitySample(
                    type: HKQuantityType(.heartRate),
                    predicate: HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound)),
                // For who wrote each one.
                options: .includeSample)
            for try await reading in query.results(for: self.store) {
                take(
                    RawHeart.Reading(
                        start: reading.dateInterval.start, end: reading.dateInterval.end,
                        bpm: reading.quantity.doubleValue(for: unit),
                        source: reading.sample?.sourceRevision.source.bundleIdentifier ?? ""))
            }
        }
        log.notice("A day's heart rate from its readings: \(beats.count, privacy: .public) minutes")
        return beats
    }

    private func sleep(_ time: Range<Date>) async throws -> [BodyDays.Sleep] {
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
                start: $0.startDate, end: $0.endDate, stage: stage, source: $0.sourceRevision.source.bundleIdentifier)
        }
    }

    private func samples(_ id: HKQuantityTypeIdentifier, _ unit: HKUnit, in time: Range<Date>) async throws
        -> [BodyDays.Sample]
    {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .quantitySample(
                    type: HKQuantityType(id),
                    predicate: HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            BodyDays.Sample(
                start: $0.startDate, end: $0.endDate, value: $0.quantity.doubleValue(for: unit),
                source: $0.sourceRevision.source.bundleIdentifier)
        }
    }

    private func trained(_ days: Range<Date>) async throws -> [BodyDays.Trained] {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .workout(
                    HKQuery.predicateForSamples(
                        withStart: days.lowerBound, end: days.upperBound, options: .strictStartDate))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        var all: [BodyDays.Trained] = []
        for workout in try await query.result(for: store) {
            let rated = try await effort(.workoutEffortScore, of: workout)
            // Apple does not say whether an app may read its estimate, so a refusal is the same as no estimate.
            let estimated =
                rated == nil
                ? try await unlessRefused { try await self.effort(.estimatedWorkoutEffortScore, of: workout) } : nil
            all.append(
                BodyDays.Trained(
                    start: workout.startDate, end: workout.endDate, name: Self.name(workout.workoutActivityType),
                    source: workout.sourceRevision.source.bundleIdentifier, rated: rated, estimated: estimated))
        }
        if !all.isEmpty {
            let (rated, estimated) = (all.count { $0.rated != nil }, all.count { $0.estimated != nil })
            log.notice(
                "Effort of \(all.count, privacy: .public) workouts: \(rated, privacy: .public) rated, \(estimated, privacy: .public) estimated"
            )
        }
        return all
    }

    /// The score is a sample of its own, tied to the workout. A changed rating is a new sample, and there is no way
    /// to ask for the newest. Unsorted, the last one has been the newest: sasq.ca/blog/2025/4/28/reading-writing-workout-effort-scores
    private func effort(_ id: HKQuantityTypeIdentifier, of workout: HKWorkout) async throws -> Double? {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .quantitySample(
                    type: HKQuantityType(id),
                    predicate: HKQuery.predicateForWorkoutEffortSamplesRelated(workout: workout, activity: nil))
            ], sortDescriptors: [])
        return try await query.result(for: store).last?.quantity.doubleValue(for: .appleEffortScore())
    }

    /// Nil while he has not been asked for it: a read in the background can come first after an update that reads
    /// something new. The next read after he is asked takes it from its start.
    private func unlessNotAsked<T: Sendable>(_ read: () async throws -> T?) async throws -> T? {
        do {
            return try await read()
        } catch let error as HKError where error.code == .errorAuthorizationNotDetermined {
            return nil
        }
    }

    /// Nil when Health will not give it. A locked phone is still an error, so nothing is saved without its scores.
    private func unlessRefused<T: Sendable>(_ read: () async throws -> T?) async throws -> T? {
        do {
            return try await read()
        } catch let error as HKError where error.code != .errorDatabaseInaccessible {
            log.error("Estimated effort was not read: \(error.localizedDescription, privacy: .public)")
            return nil
        }
    }
}
