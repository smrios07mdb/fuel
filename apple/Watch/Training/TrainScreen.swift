import FuelCore
import SwiftUI

/// Today's workout: the one the phone would show next, or another day picked here.
struct TrainScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let shown: Bool
    let enter: () -> Void
    @State private var picked: Pack.Workout?
    @State private var picking = false

    var body: some View {
        if let training = model.training, let watch = model.watch, watch.pack != nil {
            if picking {
                DaysScreen(training: training) { day in
                    if let day { picked = day }
                    picking = false
                }
            } else if let workout = workout(training) {
                today(workout, training)
            } else {
                MessageScreen(title: "No workout waiting", text: "Load a program on your iPhone.")
            }
        } else {
            NoPack(model: model)
        }
    }

    /// One that was started stays until it is ended. A picked day is looked up again, as a pack may have changed it.
    private func workout(_ training: WorkoutStore) -> Pack.Workout? {
        if training.session?.start != nil { return training.workout }
        if let picked, let day = training.days.first(where: { $0.isSame(picked) }) { return day }
        return training.watch.nextWorkout
    }

    private func today(_ workout: Pack.Workout, _ training: WorkoutStore) -> some View {
        let watch = training.watch
        let waiting = Set(watch.waiting.filter { $0.kind == .set || $0.kind == .workout }.compactMap { $0.key?.workout }).count
        let started = training.session?.start != nil
        let sets = workout.exercises.map { exercise in
            started ? training.lines(exercise).count(where: \.done) : watch.done(exercise, in: workout).count
        }
        let usual = waiting > 0 ? 2 : 3
        func plan(rows: Int, titleLines: Int) -> some View {
            self.plan(
                workout, training, sets: sets, waiting: waiting, rows: rows,
                more: waiting == 0 || rows < usual ? workout.exercises.count - rows : 0, titleLines: titleLines)
        }
        return VStack(alignment: .leading, spacing: 0) {
            TopRow(label: "TODAY")
            // The first of these that fits above Start. A long name takes a second line and leaves room for
            // fewer rows.
            ViewThatFits(in: .vertical) {
                ForEach((1...usual).reversed(), id: \.self) { plan(rows: $0, titleLines: 2) }
                plan(rows: 1, titleLines: 1)
            }
            .frame(minHeight: 0, maxHeight: .infinity, alignment: .top)
            Button(started || sets.contains { $0 > 0 } ? "Continue" : "Start") {
                // Not a second tap meant for the screen before.
                guard training.takesStart() else { return }
                if !started {
                    training.close()
                    training.open(workout)
                }
                if model.train({ $0.start() }) {
                    picked = nil
                    enter()
                }
            }
            .buttonStyle(PillStyle(fill: .lime))
            .handGestureShortcut(.primaryAction, isEnabled: shown)
            .padding(.horizontal, Screen.side)
            .padding(.bottom, 13)
        }
    }

    /// Everything between the top row and Start, with so many exercises in it.
    private func plan(
        _ workout: Pack.Workout, _ training: WorkoutStore, sets: [Int], waiting: Int, rows: Int, more: Int,
        titleLines: Int
    ) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Group {
                Text(workout.name).display(24).foregroundStyle(look.text)
                    .lineLimit(titleLines).minimumScaleFactor(0.6)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 5)
                Text(about(workout, done: sets.reduce(0, +)))
                    .font(Type.sans(12)).foregroundStyle(look.muted)
                    .lineLimit(1).minimumScaleFactor(0.8)
                    .frame(height: 15).padding(.top, 1)
                if waiting > 0 {
                    HStack(spacing: 5) {
                        Chip(words: "NOT SYNCED YET", fill: .sun)
                        Text(waiting == 1 ? "1 workout" : "\(waiting) workouts")
                            .font(Type.sans(11)).foregroundStyle(look.muted).lineLimit(1)
                    }
                    .frame(height: 16).padding(.top, 5)
                }
                DashedLine().padding(.top, 5)
                ForEach(Array(workout.exercises.prefix(rows).enumerated()), id: \.element.slot) { index, exercise in
                    // The row is 25 high or as high as its name. `frame(minHeight:)` would let a second line
                    // count as none, and too many rows would seem to fit.
                    ZStack {
                        Color.clear.frame(height: 25)
                        HStack(spacing: 6) {
                            Text(exercise.name).font(Type.sans(12, .medium)).foregroundStyle(look.text)
                                .lineLimit(2).fixedSize(horizontal: false, vertical: true)
                            Spacer(minLength: 0)
                            Text(state(exercise, done: sets[index], in: workout, training)).label()
                                .foregroundStyle(look.muted).lineLimit(1).fixedSize()
                        }
                        .padding(.vertical, 2)
                    }
                    DashedLine()
                }
            }
            .padding(.horizontal, 16)
            HStack(spacing: 0) {
                if more > 0 {
                    Text("+ \(more) more").label().foregroundStyle(look.muted)
                }
                Spacer(minLength: 0)
                if training.session?.start == nil && training.days.count > 1 {
                    Button {
                        picking = true
                    } label: {
                        Text("OTHER DAY").label(medium: true).foregroundStyle(look.text)
                            .frame(height: 38).padding(.leading, 20)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 16)
            .frame(maxHeight: .infinity)
        }
    }

    private func about(_ workout: Pack.Workout, done: Int) -> String {
        let count = workout.exercises.count
        if done > 0 { return "\(done) of \(workout.exercises.reduce(0) { $0 + $1.sets }) sets done" }
        let minutes = workout.minutes.map { ", about \(Int($0.rounded())) min" } ?? ""
        return (count == 1 ? "1 exercise" : "\(count) exercises") + minutes
    }

    private func state(
        _ exercise: Pack.Exercise, done: Int, in workout: Pack.Workout, _ training: WorkoutStore
    ) -> String {
        if training.watch.skipped(exercise, in: workout) { return "Skipped" }
        return done > 0 ? "\(done)/\(exercise.sets)" : "\(exercise.sets) × \(exercise.reps)"
    }
}

extension Entry.Key {
    /// The workout a set belongs to.
    fileprivate var workout: Entry.Key { Entry.Key(block: block, cycle: cycle, day: day) }
}

/// The days to pick from. Nil closes it with nothing picked.
private struct DaysScreen: View {
    @Environment(\.look) private var look
    let training: WorkoutStore
    let pick: (Pack.Workout?) -> Void

    var body: some View {
        VStack(spacing: 0) {
            TopRow(label: "OTHER DAY")
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(training.days, id: \.position) { day in
                        Button {
                            pick(day)
                        } label: {
                            HStack(spacing: 6) {
                                VStack(alignment: .leading, spacing: 0) {
                                    Text(day.name).font(Type.sans(13, .medium)).foregroundStyle(look.text)
                                    Text(day.cycleName).font(Type.sans(10)).foregroundStyle(look.muted)
                                }
                                Spacer(minLength: 0)
                                Text("\(done(day))/\(day.exercises.reduce(0) { $0 + $1.sets })").label()
                                    .foregroundStyle(look.muted)
                            }
                            .lineLimit(1)
                            .padding(.horizontal, 7)
                            .frame(height: 44)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        DashedLine()
                    }
                    Button("Back") { pick(nil) }.buttonStyle(PillStyle()).padding(.vertical, 12)
                }
                .padding(.horizontal, Screen.side)
            }
        }
    }

    private func done(_ day: Pack.Workout) -> Int {
        day.exercises.reduce(0) { $0 + training.watch.done($1, in: day).count }
    }
}

extension Pack.Workout {
    fileprivate var position: [Int] { [cycle, day] }
}
