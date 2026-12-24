import FuelCore
import SwiftUI
import WatchKit

/// The workout: the set on screen, the Workout screen a button or a scroll up from it, and More a swipe left. A
/// swipe right goes back, from the set to the other pages. The workout goes on meanwhile.
struct WorkoutScreen: View {
    private enum Panel: Equatable {
        case set, list, more, sets, words, finish, dontSave
        case change(WorkoutStep)
    }

    @Environment(\.look) private var look
    let model: WatchModel
    @Binding var lime: Bool
    let leave: () -> Void
    @State private var saved: SavedWorkout?
    @State private var panel = Panel.set
    @State private var failed = false
    /// The exercise open on the Workout screen. It stays open from the end screen's "Go back".
    @State private var open = OpenExercise()
    /// What the crown turned on the set screen and Done has not logged yet.
    @State private var dialed = Dialed()

    var body: some View {
        ZStack {
            look.ground
            if let saved {
                SavedScreen(model: model, saved: saved) {
                    model.live.discard()
                    leave()
                }
            } else if let training = model.training, let workout = training.workout {
                content(training, workout)
                    .environment(\.heart, training.session?.start == nil ? nil : heart)
            }
        }
        .contentShape(Rectangle())
        .simultaneousGesture(DragGesture(minimumDistance: 24).onEnded(swiped))
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    private var heart: Heart { Heart(rate: model.live.heart?.rate, at: model.live.heart?.at) }

    @ViewBuilder
    private func finish(_ training: WorkoutStore) -> some View {
        if panel == .dontSave && training.session?.saving == nil {
            DontSaveScreen(sets: training.takeBackCount) { panel = .finish } delete: { discard() }
        } else {
            FinishScreen(model: model, training: training) {
                panel = .list
            } dontSave: {
                // With no set to delete there is nothing to ask.
                if training.takeBackCount == 0 { discard() } else { panel = .dontSave }
            } saved: {
                saved = $0
            }
        }
    }

    /// Nothing is kept: the sets and skips of this session are taken back, and Health gets no workout.
    private func discard() {
        if act({ try $0.discard() }) {
            model.live.discard()
            leave()
        }
    }

    /// True when the finish screen shows: he ended the workout, no set is left, or a save is under way.
    private func finishing(_ training: WorkoutStore, _ exercise: Pack.Exercise?) -> Bool {
        if training.session?.saving != nil { return true }
        switch panel {
        case .finish, .dontSave: return true
        case .set, .sets, .words: return exercise == nil
        case .list, .more, .change: return false
        }
    }

    @ViewBuilder
    private func content(_ training: WorkoutStore, _ workout: Pack.Workout) -> some View {
        let exercise = (training.session?.place).flatMap { workout.exercise($0.slot) }
        // Drawn in this one place, so that starting a save does not make it a new screen that forgets the save.
        if finishing(training, exercise) {
            finish(training)
        } else {
            panels(training, workout, exercise)
        }
    }

    @ViewBuilder
    private func panels(
        _ training: WorkoutStore, _ workout: Pack.Workout, _ exercise: Pack.Exercise?
    ) -> some View {
        let step = training.session?.place
        switch panel {
        case .list:
            OverviewScreen(training: training, workout: workout, open: $open) { button, slot in
                guard act({ try $0.press(button, slot: slot) }) else { return }
                switch button {
                case .goTo, .skipWarmup: panel = .set
                // He stays here, unless no set is left to do.
                case .skip: if model.training?.session?.place == nil { panel = .finish }
                case .undoSkip: break
                }
            } close: {
                panel = .set
            } end: {
                panel = .finish
            }
        case .change(let step):
            SetScreen(training: training, workout: workout, step: step, changing: true, words: {}) { weight, reps in
                if act({ try $0.change(step, weight: weight, reps: reps) }) { panel = .set }
            } undo: {
                if act({ try $0.untick(step) }) { panel = .set }
            }
        case .more:
            MoreScreen(
                name: exercise?.name ?? workout.name, warmup: step?.warmup == true, canChange: exercise != nil
            ) { choice in
                switch choice {
                case .skipWarmup:
                    if let step, act({ $0.skipWarmup(step.slot) }) { panel = .set }
                case .change: panel = .sets
                case .end: panel = .finish
                }
            }
        case .sets where exercise != nil:
            SetsScreen(training: training, exercise: exercise!) { index, done in
                let step = WorkoutStep(slot: exercise!.slot, index: index)
                if done {
                    panel = .change(step)
                } else {
                    act { $0.go(to: step) }
                    panel = .set
                }
            }
        case .words where exercise != nil:
            WordsScreen(exercise: exercise!, target: training.target(exercise!)) { panel = .set }
        default:
            if let rest = training.session?.rest, step != nil {
                RestScreen(training: training, rest: rest, lime: $lime) { seconds in
                    act { $0.addRest(seconds) }
                } done: {
                    act { $0.endRest() }
                }
            } else if let step, exercise != nil {
                SetScreen(
                    training: training, workout: workout, step: step, dialed: dialed, overview: showWorkout,
                    words: { panel = .words }
                ) { weight, reps in
                    if act({ try $0.tick(step, weight: weight, reps: reps) }) { WKInterfaceDevice.current().play(.click) }
                }
                .id(step)
            }
        }
    }

    /// Opens the Workout screen, with every exercise closed.
    private func showWorkout() {
        open = OpenExercise()
        panel = .list
    }

    @discardableResult
    private func act(_ change: (WorkoutStore) throws -> Void) -> Bool {
        let saved = model.train(change)
        if !saved { failed = true }
        return saved
    }

    private func swiped(_ drag: DragGesture.Value) {
        guard saved == nil, model.training?.session?.saving == nil else { return }
        let (x, y) = (drag.translation.width, drag.translation.height)
        if abs(x) > abs(y) {
            if x < 0 {
                if panel == .set { panel = .more }
            } else if panel == .set {
                leave()
            } else if panel == .dontSave {
                panel = .finish
            } else {
                panel = .set
            }
        } else if y > 0, panel == .set {
            showWorkout()
        }
    }
}
