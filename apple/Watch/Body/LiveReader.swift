import FuelCore
import HealthKit

/// Reads what the live ATP is worked out from in the watch's own Apple Health, for the Body screen and for the watch face
/// part, which both run this (`docs/watch-sync.md`, "Live ATP on the watch"). The rule is in `FuelCore/LiveReady.swift`.
final class LiveReader: Sendable {
    static let types: Set<HKObjectType> = [
        HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), HKQuantityType(.stepCount),
        HKCategoryType(.sleepAnalysis), .workoutType(),
    ]
    /// New ones of these come every few minutes, and every few seconds in a workout.
    private static let frequent: [HKSampleType] = [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned)]
    private static let settings = try? ScoreSettings.bundled()
    private let store = HKHealthStore()

    /// The live number from what is kept, with nothing read.
    static func kept(_ body: PackBody?, now: Date = .now) -> LiveReady? {
        let calendar = HealthDays.calendar()
        return settings.flatMap {
            LiveReady(
                body, LiveDay.kept(in: HRVReader.folder, body, now: now, calendar: calendar),
                own: WorkoutStore.own(in: HRVReader.folder, now: now), now: now, settings: $0, calendar: calendar)
        }
    }

    /// Whether the watch has read the night after the day of `body`, which ends that day.
    static func slept(_ body: PackBody?, now: Date = .now) -> Bool {
        LiveDay.kept(in: HRVReader.folder, body, now: now, calendar: HealthDays.calendar()).slept == true
    }

    /// The same after a read. `atOnce` reads also when the last read was a moment ago. Each look also keeps why the
    /// number last changed, for the line on the Body screen (`LiveWhy`).
    func latest(_ body: PackBody?, atOnce: Bool = false) async -> LiveReady? {
        await read(body, atOnce: atOnce)
        let live = Self.kept(body)
        if let settings = Self.settings { LiveWhy.note(live, in: HRVReader.folder, settings: settings) }
        return live
    }

    /// Why the number last changed, as it was kept at the last look.
    static func why(_ live: LiveReady?) -> LiveWhy.Line? { LiveWhy.line(for: live, in: HRVReader.folder) }

    /// Whether he has been asked for these. Health does not say what he answered.
    func asked() async -> Bool {
        guard HKHealthStore.isHealthDataAvailable() else { return false }
        return (try? await store.statusForAuthorizationRequest(toShare: [], read: Self.types)) == .unnecessary
    }

    /// Calls `changed` for each new reading, also when the app has to be started for it. `often` says that it is of a kind
    /// that comes all the time. Heart rate variability is followed by `HRVReader`.
    func follow(_ changed: @escaping @Sendable (_ often: Bool) async -> Void) {
        for type in Self.frequent { HRVReader.follow(type, in: store) { await changed(true) } }
        for type in [HKCategoryType(.sleepAnalysis), HKObjectType.workoutType()] as [HKSampleType] {
            HRVReader.follow(type, in: store) { await changed(false) }
        }
    }

    /// The five are read apart: one that fails, such as on a locked watch, leaves what was kept of it.
    private func read(_ body: PackBody?, atOnce: Bool) async {
        let (calendar, now) = (HealthDays.calendar(), Date.now)
        guard HKHealthStore.isHealthDataAvailable(),
            let from = LiveDay.kept(in: HRVReader.folder, body, now: now, calendar: calendar)
                .next(body, now: now, atOnce: atOnce, calendar: calendar)
        else { return }
        async let heart = try? heart(from.heart..<now, calendar)
        async let sleep = sleep(from.sinceWaking)
        async let hrv = hrv(from.sinceWaking)
        async let active = active(
            from.sinceWaking,
            // Those of a workout count once it is saved.
            to: Self.settings.flatMap { WorkoutStore.own(in: HRVReader.folder, now: now).began(now: now, $0) }
                .map { Date(timeIntervalSince1970: $0 / 1000) })
        async let workouts = try? workouts(from.workouts)
        let read = await (heart: heart, sleep: sleep, workouts: workouts, hrv: hrv, active: active)
        // Taken again after the wait: the app and the face part may both have been reading.
        var day = LiveDay.kept(in: HRVReader.folder, body, now: now, calendar: calendar)
        day.take(
            heart: read.heart, from: from.heart, sleep: read.sleep, workouts: read.workouts, hrv: read.hrv,
            active: read.active, now: now, calendar: calendar)
        day.keep(in: HRVReader.folder)
    }

    /// One mean a minute, as on the phone: a workout keeps many heart rates in one sample.
    private func heart(_ time: Range<Date>, _ calendar: Calendar) async throws -> [BodyDays.Beat] {
        guard !time.isEmpty else { return [] }
        let beats = HKUnit.count().unitDivided(by: .minute())
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(
                type: HKQuantityType(.heartRate),
                predicate: HKQuery.predicateForSamples(withStart: time.lowerBound, end: time.upperBound)),
            options: .discreteAverage, anchorDate: calendar.startOfDay(for: time.lowerBound),
            intervalComponents: DateComponents(minute: 1))
        return try await query.result(for: store).statistics().compactMap { one in
            one.averageQuantity().map { BodyDays.Beat(at: one.startDate, bpm: $0.doubleValue(for: beats)) }
        }
    }

    /// Only since he woke, for naps: last night is in the morning ATP.
    private func sleep(_ woke: Date?) async -> [BodyDays.Sleep]? {
        guard let woke else { return nil }
        let query = HKSampleQueryDescriptor(
            predicates: [
                .categorySample(
                    type: HKCategoryType(.sleepAnalysis),
                    predicate: HKQuery.predicateForSamples(withStart: woke, end: nil, options: .strictStartDate))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try? await query.result(for: store).compactMap {
            let stage: BodyDays.Stage
            switch HKCategoryValueSleepAnalysis(rawValue: $0.value) {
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

    /// Heart rate variability by day. Which readings count is up to `LiveReady`.
    private func hrv(_ woke: Date?) async -> (samples: [BodyDays.Sample], steps: [Date: Double])? {
        guard let woke, let type = HRVReader.type else { return nil }
        let query = HKSampleQueryDescriptor(
            predicates: [
                .quantitySample(
                    type: type, predicate: HKQuery.predicateForSamples(withStart: woke, end: nil, options: .strictStartDate))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        let samples = try? await query.result(for: store).map {
            BodyDays.Sample(
                start: $0.startDate, end: $0.endDate, value: $0.quantity.doubleValue(for: .secondUnit(with: .milli)),
                source: $0.sourceRevision.source.bundleIdentifier)
        }
        guard let samples else { return nil }
        return (samples, samples.isEmpty ? [:] : await steps(since: woke))
    }

    /// Steps in the blocks that `BodyDays` looks in, by the start of each. None when they cannot be read: then no reading is
    /// left out for moving.
    private func steps(since woke: Date) async -> [Date: Double] {
        let query = HKStatisticsCollectionQueryDescriptor(
            predicate: .quantitySample(
                type: HKQuantityType(.stepCount), predicate: HKQuery.predicateForSamples(withStart: woke, end: nil)),
            options: .cumulativeSum, anchorDate: HealthDays.calendar().startOfDay(for: woke),
            intervalComponents: DateComponents(minute: BodyDays.stepMinutes))
        let blocks = (try? await query.result(for: store).statistics()) ?? []
        return Dictionary(blocks.map { ($0.startDate, $0.sumQuantity()?.doubleValue(for: .count()) ?? 0) }) { $0 + $1 }
    }

    /// Active calories since he woke, kcal. Health counts the same minutes of two devices once. Nil with none, which is
    /// also the answer when reading is refused.
    private func active(_ woke: Date?, to end: Date?) async -> Double? {
        guard let woke else { return nil }
        let query = HKStatisticsQueryDescriptor(
            predicate: .quantitySample(
                type: HKQuantityType(.activeEnergyBurned), predicate: HKQuery.predicateForSamples(withStart: woke, end: end, options: end == nil ? [] : .strictEndDate)),
            options: .cumulativeSum)
        return try? await query.result(for: store)?.sumQuantity()?.doubleValue(for: .kilocalorie())
    }

    private func workouts(_ midnight: Date) async throws -> [BodyDays.Trained] {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .workout(HKQuery.predicateForSamples(withStart: midnight, end: nil, options: .strictStartDate))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            let lifting = [.traditionalStrengthTraining, .functionalStrengthTraining].contains($0.workoutActivityType)
            // What the line on the Body screen calls it. Any other is a workout.
            let kind: String? =
                switch $0.workoutActivityType {
                case .running: "Run"
                case .walking, .hiking: "Walk"
                case .cycling: "Ride"
                case .swimming: "Swim"
                default: nil
                }
            // Load asks only whether it is lifting, by this word.
            return BodyDays.Trained(
                start: $0.startDate, end: $0.endDate, name: lifting ? "Strength training" : "Workout",
                source: $0.sourceRevision.source.bundleIdentifier, kind: kind)
        }
    }
}
