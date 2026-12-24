import FuelCore
import HealthKit
import Observation

/// The strength session in Apple Health while he trains: live heart rate, and the app kept running with the
/// wrist down. Logging never waits for it. When Health is refused, everything but these numbers still works.
@MainActor @Observable
final class LiveWorkout: NSObject {
    /// Beats a minute, and when that was measured.
    private(set) var heart: (rate: Int, at: Date)?
    private(set) var averageHeart: Int?
    private(set) var kcal: Int?
    enum State { case none, starting, running, off }
    /// `running` while the system keeps the app running for the workout. `off` when it will not.
    private(set) var state = State.none {
        didSet { if state != oldValue { stateChanged?() } }
    }
    /// Who taps the wrist at the end of a rest depends on `state`, also while no workout screen is up.
    @ObservationIgnored var stateChanged: (() -> Void)?

    @ObservationIgnored private let store = HKHealthStore()
    @ObservationIgnored private var session: HKWorkoutSession?
    @ObservationIgnored private var builder: HKLiveWorkoutBuilder?
    @ObservationIgnored private var id: String?
    @ObservationIgnored private var starting: Task<Void, Never>?
    @ObservationIgnored private var collected = false

    private static let beats = HKUnit.count().unitDivided(by: .minute())

    private static var configuration: HKWorkoutConfiguration {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .traditionalStrengthTraining
        configuration.locationType = .indoor
        return configuration
    }

    private var allowed: Bool { store.authorizationStatus(for: .workoutType()) == .sharingAuthorized }

    /// Starts the session of this workout, once. After a restart it takes over the one still running.
    func begin(_ id: String, start: Date) {
        guard self.id != id else { return }
        guard HKHealthStore.isHealthDataAvailable() else { return state = .off }
        self.id = id
        state = .starting
        let earlier = starting
        starting = Task {
            await earlier?.value
            // For the rest timer. Answered before Health is asked, so that neither question is up over the other.
            _ = await RestAlarm.ask()
            // Asks the first time only. Workouts are read to see whether this one is already saved.
            try? await store.requestAuthorization(
                toShare: [.workoutType()],
                read: [HKQuantityType(.heartRate), HKQuantityType(.activeEnergyBurned), .workoutType()])
            guard self.id == id else { return }
            guard allowed else { return state = .off }
            if let running = try? await store.recoverActiveWorkoutSession() {
                let builder = running.associatedWorkoutBuilder()
                if builder.metadata[HKMetadataKeySyncIdentifier] as? String == id {
                    take(running, builder)
                    show(builder)
                    return
                }
                // Of a workout this app no longer has.
                running.end()
                builder.discardWorkout()
            }
            do {
                let session = try HKWorkoutSession(healthStore: store, configuration: Self.configuration)
                let builder = session.associatedWorkoutBuilder()
                take(session, builder)
                session.startActivity(with: start)
                try await builder.beginCollection(at: start)
                try await builder.addMetadata(Self.metadata(id))
            } catch {
                drop()
                state = .off
            }
        }
    }

    /// With no workout here, a session still running belongs to none.
    func endLeftover() {
        guard id == nil, HKHealthStore.isHealthDataAvailable(), allowed else { return }
        let earlier = starting
        starting = Task {
            await earlier?.value
            guard id == nil, let running = try? await store.recoverActiveWorkoutSession() else { return }
            running.end()
            running.associatedWorkoutBuilder().discardWorkout()
        }
    }

    /// Ends the session with nothing written.
    func discard() {
        let earlier = starting
        id = nil
        starting = Task {
            await earlier?.value
            guard id == nil else { return }
            drop()
        }
    }

    private static func metadata(_ id: String) -> [String: Any] {
        [HKMetadataKeySyncIdentifier: id, HKMetadataKeySyncVersion: NSNumber(value: 1)]
    }

    private func take(_ session: HKWorkoutSession, _ builder: HKLiveWorkoutBuilder) {
        (self.session, self.builder, collected) = (session, builder, false)
        session.delegate = self
        builder.delegate = self
        builder.dataSource = HKLiveWorkoutDataSource(healthStore: store, workoutConfiguration: Self.configuration)
        state = .running
    }

    private func drop() {
        session?.end()
        builder?.discardWorkout()
        clear()
    }

    private func clear() {
        (session, builder, state, collected) = (nil, nil, .none, false)
        (heart, averageHeart, kcal) = (nil, nil, nil)
    }

    private func show(_ builder: HKLiveWorkoutBuilder) {
        if let beats = builder.statistics(for: HKQuantityType(.heartRate)) {
            if let rate = beats.mostRecentQuantity()?.doubleValue(for: Self.beats) {
                heart = (Int(rate.rounded()), beats.mostRecentQuantityDateInterval()?.end ?? .now)
            }
            averageHeart = beats.averageQuantity().map { Int($0.doubleValue(for: Self.beats).rounded()) }
        }
        kcal = builder.statistics(for: HKQuantityType(.activeEnergyBurned))?.sumQuantity()
            .map { Int($0.doubleValue(for: .kilocalorie()).rounded()) }
    }
}

extension LiveWorkout: WorkoutHealth {
    func holds(_ id: String) async throws -> Bool {
        await starting?.value
        guard HKHealthStore.isHealthDataAvailable(), allowed else { return false }
        let mine = HKQuery.predicateForObjects(withMetadataKey: HKMetadataKeySyncIdentifier, allowedValues: [id])
        let query = HKSampleQueryDescriptor(predicates: [.workout(mine)], sortDescriptors: [], limit: 1)
        do {
            return try await !query.result(for: store).isEmpty
        } catch let error as HKError where error.code == .errorAuthorizationNotDetermined {
            return false
        }
    }

    func write(_ id: String, name: String, start: Date, end: Date) async throws -> Bool {
        await starting?.value
        guard HKHealthStore.isHealthDataAvailable(), allowed else { return false }
        if let session, let builder, self.id == id {
            if !collected {
                session.stopActivity(with: end)
                // The last readings come in until the session says it stopped.
                for _ in 0..<30 where session.state != .stopped && session.state != .ended {
                    try await Task.sleep(for: .milliseconds(100))
                }
                try await builder.addMetadata(Self.metadata(id).merging([HKMetadataKeyWorkoutBrandName: name]) { $1 })
                try await builder.endCollection(at: end)
                collected = true
            }
            _ = try await builder.finishWorkout()
            session.end()
        } else {
            // The session was lost, such as by a restart of the watch: the workout itself is still written.
            let builder = HKWorkoutBuilder(healthStore: store, configuration: Self.configuration, device: .local())
            try await builder.beginCollection(at: start)
            try await builder.addMetadata(Self.metadata(id).merging([HKMetadataKeyWorkoutBrandName: name]) { $1 })
            try await builder.endCollection(at: end)
            _ = try await builder.finishWorkout()
        }
        return true
    }

    /// The workout is over. Its numbers go once the Done screen closes, with `discard`.
    func finished(inHealth: Bool) {
        session?.end()
        if !inHealth { builder?.discardWorkout() }
        (session, builder, state) = (nil, nil, .none)
    }
}

extension LiveWorkout: HKWorkoutSessionDelegate, HKLiveWorkoutBuilderDelegate {
    nonisolated func workoutSession(
        _ workoutSession: HKWorkoutSession, didChangeTo toState: HKWorkoutSessionState,
        from fromState: HKWorkoutSessionState, date: Date
    ) {}

    nonisolated func workoutSession(_ workoutSession: HKWorkoutSession, didFailWithError error: any Error) {
        // Such as another app's workout taking over. The builder keeps what it has, for the save.
        Task { @MainActor in self.state = .off }
    }

    nonisolated func workoutBuilderDidCollectEvent(_ workoutBuilder: HKLiveWorkoutBuilder) {}

    nonisolated func workoutBuilder(
        _ workoutBuilder: HKLiveWorkoutBuilder, didCollectDataOf collectedTypes: Set<HKSampleType>
    ) {
        Task { @MainActor in
            if let builder = self.builder { self.show(builder) }
        }
    }
}
