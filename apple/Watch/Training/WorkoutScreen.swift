import FuelCore
import SwiftUI
import WatchKit

/// The workout: the set on screen, the exercise list a scroll up from it, and More a swipe left. A swipe right
/// goes back, from the set to the other pages. The workout goes on meanwhile.
struct WorkoutScreen: View {
    private enum Panel: Equatable {
        case set, list, more, sets, words
        case change(WorkoutStep)
        case skipped(Int)
    }

    @Environment(\.look) private var look
    let model: WatchModel
    let leave: () -> Void
    @State private var panel = Panel.set
    @State private var failed = false

    var body: some View {
        ZStack {
            look.ground
            if let training = model.training, let workout = training.workout {
                content(training, workout)
            }
        }
        .contentShape(Rectangle())
        .simultaneousGesture(DragGesture(minimumDistance: 24).onEnded(swiped))
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    @ViewBuilder
    private func content(_ training: WorkoutStore, _ workout: Pack.Workout) -> some View {
        let step = training.session?.place
        let exercise = step.flatMap { workout.exercise($0.slot) }
        switch panel {
        case .list:
            ListScreen(training: training, workout: workout, current: step?.slot) { slot in
                act { training in
                    if training.canUndoSkip(slot) { try training.undoSkip(slot) } else { training.go(toSlot: slot) }
                }
                panel = .set
            }
        case .change(let step):
            SetScreen(training: training, workout: workout, step: step, changing: true, words: {}) { weight, reps in
                if act({ try $0.change(step, weight: weight, reps: reps) }) { panel = .set }
            } undo: {
                if act({ try $0.untick(step) }) { panel = .set }
            }
        case .skipped(let slot):
            SkippedScreen(name: workout.exercise(slot)?.name ?? "") {
                if act({ try $0.undoSkip(slot) }) { panel = .set }
            } close: {
                panel = .set
            }
        case .more:
            MoreScreen(
                name: exercise?.name ?? workout.name, warmup: step?.warmup == true, canSkip: exercise != nil,
                canChange: exercise != nil
            ) { choice in
                switch choice {
                case .skipExercise:
                    if let step, act({ try $0.skip(step.slot) }) { panel = .skipped(step.slot) }
                case .skipWarmup:
                    if let step, act({ $0.skipWarmup(step.slot) }) { panel = .set }
                case .change: panel = .sets
                case .end:
                    if act({ $0.end() }) { leave() }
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
            if let step, exercise != nil {
                SetScreen(training: training, workout: workout, step: step, words: { panel = .words }) { weight, reps in
                    if act({ try $0.tick(step, weight: weight, reps: reps) }) { WKInterfaceDevice.current().play(.click) }
                }
                .id(step)
            } else {
                AllDoneScreen(training: training, workout: workout) {
                    if act({ $0.end() }) { leave() }
                }
            }
        }
    }

    @discardableResult
    private func act(_ change: (WorkoutStore) throws -> Void) -> Bool {
        let saved = model.train(change)
        if !saved { failed = true }
        return saved
    }

    private func swiped(_ drag: DragGesture.Value) {
        let (x, y) = (drag.translation.width, drag.translation.height)
        if abs(x) > abs(y) {
            if x < 0 {
                if panel == .set { panel = .more }
            } else if panel == .set {
                leave()
            } else {
                panel = .set
            }
        } else if y > 0, panel == .set {
            panel = .list
        }
    }
}

/// Every set is done or skipped.
private struct AllDoneScreen: View {
    @Environment(\.look) private var look
    let training: WorkoutStore
    let workout: Pack.Workout
    let close: () -> Void

    var body: some View {
        let count = training.count
        VStack(spacing: 0) {
            TopRow(label: "DONE")
            Text(workout.name).display(20).foregroundStyle(look.text)
                .lineLimit(1).minimumScaleFactor(0.6).padding(.top, 8)
            Text("\(count.done) of \(count.planned) sets").font(Type.sans(12)).foregroundStyle(look.muted)
            Spacer(minLength: 0)
            Button("Close", action: close)
                .buttonStyle(PillStyle(fill: .lime))
                .handGestureShortcut(.primaryAction)
                .padding(.horizontal, Screen.side)
                .padding(.bottom, 11)
        }
    }
}
