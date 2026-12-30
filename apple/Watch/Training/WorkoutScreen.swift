import FuelCore
import SwiftUI
import WatchKit

/// The workout: the set on screen, and the Workout screen a button or a swipe down from it. A swipe right goes
/// back one screen, and on the set screen does nothing: no workout screen leads to the other pages.
struct WorkoutScreen: View {
    private enum Panel: Equatable {
        case set, list, words, note, finish, dontSave
        /// What an exercise can be swapped for, opened from the Workout screen.
        case swap(slot: Int)
        /// A done set, opened from the Workout screen or else from the rest screen. He returns there.
        case change(WorkoutStep, fromList: Bool)

        /// Where a swipe right leads, and from a done set also Save and "Undo set". The set has nothing before it.
        var back: Panel {
            switch self {
            // As the end screen's "Go back".
            case .change(_, fromList: true), .finish, .swap: .list
            case .dontSave: .finish
            default: .set
            }
        }
    }

    @Environment(\.look) private var look
    let model: WatchModel
    @Binding var lime: Bool
    let leave: () -> Void
    @State private var saved: SavedWorkout?
    /// What the question after Save stored. Nil while it is open.
    @State private var felt: Pack.Felt?
    @State private var panel: Panel
    @State private var failed = false
    /// The exercise open on the Workout screen. It stays open from the end screen's "Go back".
    @State private var open = OpenExercise()
    /// What the crown turned on the set screen and Done has not logged yet.
    @State private var dialed = Dialed()

    init(model: WatchModel, lime: Binding<Bool>, leave: @escaping () -> Void) {
        (self.model, self._lime, self.leave) = (model, lime, leave)
        // A restart with the end screen open shows it again.
        _panel = State(initialValue: model.training?.endScreenOpen == true ? .finish : .set)
    }

    var body: some View {
        ZStack {
            look.ground
            if let saved, let felt {
                SavedScreen(model: model, saved: saved, felt: felt) {
                    model.live.discard()
                    model.training?.leftWorkout()
                    leave()
                }
            } else if let saved {
                // Once, right after the save worked. The workout is safe, so nothing here can lose it.
                FeltScreen(model: model, workout: saved.key) { felt = $0 }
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
            DontSaveScreen(sets: training.takeBackCount, warmups: training.takeBackWarmups) {
                panel = .finish
            } delete: {
                discard()
            }
        } else {
            FinishScreen(model: model, training: training) {
                goBack()
            } dontSave: {
                // With no set done and no warm-up set done or changed there is nothing to lose, and nothing to ask.
                if training.dontSaveAsks { panel = .dontSave } else { discard() }
            } saved: {
                saved = $0
            }
        }
    }

    /// Nothing is kept: the sets and skips of this session are taken back, and Health gets no workout.
    private func discard() {
        if act({ try $0.discard() }) {
            model.live.discard()
            model.training?.leftWorkout()
            leave()
        }
    }

    /// To the Workout screen. From an end screen this is going back to the workout: its time runs on.
    private func goBack() {
        act { $0.closeEndScreen() }
        panel = .list
    }

    /// True when the finish screen shows: he ended the workout, no set is left, or a save is under way.
    private func finishing(_ training: WorkoutStore, _ exercise: Pack.Exercise?) -> Bool {
        if training.session?.saving != nil { return true }
        switch panel {
        case .finish, .dontSave: return true
        case .set, .words, .note: return exercise == nil
        case .list, .change, .swap: return false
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
                if button == .swap {
                    panel = .swap(slot: slot)
                    return
                }
                guard act({ try $0.press(button, slot: slot) }) else { return }
                switch button {
                case .goTo, .skipWarmup: panel = .set
                // He stays here, unless no set is left to do.
                case .skip: if model.training?.session?.place == nil { panel = .finish }
                case .swap, .undoSkip: break
                }
            } close: {
                panel = .set
            } change: {
                panel = .change($0, fromList: true)
            } end: {
                panel = .finish
            }
        case .change(let step, _):
            SetScreen(training: training, workout: workout, step: step, changing: true, words: {}) { weight, reps in
                if act({ try $0.change(step, weight: weight, reps: reps) }) { panel = panel.back }
            } undo: {
                if act({ try $0.untick(step) }) { panel = panel.back }
            }
        case .swap(let slot):
            SwapScreen(training: training, slot: slot) { id in
                guard act({ try $0.swap(slot, to: id) }) else { return }
                // What was turned on the set screen was for the other exercise.
                dialed.start = nil
                panel = .set
            } back: {
                panel = .list
            }
        case .words where exercise != nil:
            WordsScreen(exercise: exercise!, target: training.target(exercise!)) { panel = .set }
        case .note where exercise != nil:
            // A pack may take the note away while it is open.
            NoteScreen(name: exercise!.name, note: exercise!.yourNote ?? "No note.") { panel = .set }
        default:
            if let rest = training.session?.rest, step != nil {
                RestScreen(training: training, rest: rest, lime: $lime) { seconds in
                    act { $0.addRest(seconds) }
                } done: {
                    act { $0.endRest() }
                } change: {
                    panel = .change($0, fromList: false)
                }
            } else if let step, exercise != nil {
                SetScreen(
                    training: training, workout: workout, step: step, dialed: dialed, overview: showWorkout,
                    words: { panel = .words }, openNote: { panel = .note }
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
        // Also a swipe down from an end screen that opened by itself.
        goBack()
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
            // Only a swipe right does anything.
            if x < 0 { return }
            switch panel {
            // The set has nothing before it. With no set left the end screen opened by itself: it goes back as
            // its "Go back" does.
            case .set: if model.training?.session?.place == nil { goBack() }
            case .finish: goBack()
            default: panel = panel.back
            }
        } else if y > 0, panel == .set {
            showWorkout()
        }
    }
}
