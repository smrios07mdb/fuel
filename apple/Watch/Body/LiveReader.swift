import FuelCore
import HealthKit

/// Reads what moves ATP through the day from the watch's own Apple Health, for the Body screen and for the watch face
/// part, which both run this (`docs/watch-sync.md`, "Live ATP on the watch"). The rule is in `FuelCore/LiveReady.swift`.
final class LiveReader: Sendable {
    static let types: Set<HKObjectType> = [
        HKQuantityType(.heartRate), HKCategoryType(.sleepAnalysis), .workoutType(),
    ]
    private static let settings = try? ScoreSettings.bundled()
    private let store = HKHealthStore()

    /// The live number from what is kept, with nothing read.
    static func kept(_ body: PackBody?, now: Date = .now) -> LiveReady? {
        let calendar = HealthDays.calendar()
        return settings.flatMap {
            LiveReady(
                body, LiveDay.kept(in: HRVReader.folder, now: now, calendar: calendar),
                training: WorkoutStore.underWay(in: HRVReader.folder), now: now, settings: $0, calendar: calendar)
        }
    }

    /// The same after a read. `atOnce` reads also when the last read was a moment ago.
    func latest(_ body: PackBody?, atOnce: Bool = false) async -> LiveReady? {
        await read(body, atOnce: atOnce)
        return Self.kept(body)
    }

    /// The three are read apart: one that fails, such as on a locked watch, leaves what was kept of it.
    private func read(_ body: PackBody?, atOnce: Bool) async {
        let (calendar, now) = (HealthDays.calendar(), Date.now)
        guard HKHealthStore.isHealthDataAvailable(),
            let from = LiveDay.kept(in: HRVReader.folder, now: now, calendar: calendar)
                .next(body, now: now, atOnce: atOnce, calendar: calendar)
        else { return }
        async let heart = try? heart(from.heart..<now, calendar)
        async let sleep = sleep(from.sleep)
        async let workouts = try? workouts(from.workouts)
        let read = await (heart: heart, sleep: sleep, workouts: workouts)
        // Taken again after the wait: the app and the face part may both have been reading.
        var day = LiveDay.kept(in: HRVReader.folder, now: now, calendar: calendar)
        day.take(
            heart: read.heart, from: from.heart, sleep: read.sleep, workouts: read.workouts, now: now,
            calendar: calendar)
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

    private func workouts(_ midnight: Date) async throws -> [BodyDays.Trained] {
        let query = HKSampleQueryDescriptor(
            predicates: [
                .workout(HKQuery.predicateForSamples(withStart: midnight, end: nil, options: .strictStartDate))
            ], sortDescriptors: [SortDescriptor(\.startDate)])
        return try await query.result(for: store).map {
            let lifting = [.traditionalStrengthTraining, .functionalStrengthTraining].contains($0.workoutActivityType)
            // Load asks only whether it is lifting, by this word.
            return BodyDays.Trained(
                start: $0.startDate, end: $0.endDate, name: lifting ? "Strength training" : "Workout",
                source: $0.sourceRevision.source.bundleIdentifier)
        }
    }
}
