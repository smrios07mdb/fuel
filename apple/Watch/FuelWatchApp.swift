import FuelCore
import SwiftUI

@main
struct FuelWatchApp: App {
    @State private var model = WatchModel()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            HomeView(model: model)
                .onChange(of: phase) { if phase == .active { model.refresh() } }
        }
    }
}

/// Plain tabs with placeholder text. The approved look (`docs/watch-look.md`) comes with the screens.
struct HomeView: View {
    let model: WatchModel

    var body: some View {
        TabView {
            tab("Food") { FoodView(model: model) }
            tab("Train") { TrainView(model: model) }
        }
    }

    private func tab(_ title: String, @ViewBuilder content: () -> some View) -> some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    Notices(model: model)
                    content()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .scenePadding(.horizontal)
            }
            .navigationTitle(title)
        }
    }
}

// Each view takes the model and reads the store through it in its own body. Given the store itself,
// SwiftUI would see the same object as before and not draw it again.

private struct Notices: View {
    let model: WatchModel

    var body: some View {
        if let watch = model.watch {
            if watch.needsUpdate {
                Text("Update mTOR on your watch")
            }
            let count = watch.waiting.count
            if count > 0 {
                Text(count == 1 ? "1 entry waits for your iPhone." : "\(count) entries wait for your iPhone.")
                    .foregroundStyle(.yellow)
            }
            if watch.pack == nil {
                Text("No program yet. Open Fuel on your iPhone once, near the watch. After that the watch works alone.")
            }
        } else {
            Text("The data on your watch could not be read. It is kept.")
        }
    }
}

private struct FoodView: View {
    let model: WatchModel

    var body: some View {
        if let watch = model.watch, let pack = watch.pack {
            if let left = watch.left(on: Day.name(.now)) {
                Text(amount(left.kcal, "kcal")).font(.title3)
                Text(amount(left.p, "g protein")).font(.title3)
            }
            ForEach(Array(pack.saved.enumerated()), id: \.offset) { _, meal in
                Text(meal.name).foregroundStyle(.secondary)
            }
            Text("Logging food here comes later.").font(.footnote)
        }
    }

    private func amount(_ value: Double, _ unit: String) -> String {
        "\(Int(abs(value).rounded()).formatted()) \(unit) \(value < 0 ? "over" : "left")"
    }
}

private struct TrainView: View {
    let model: WatchModel

    var body: some View {
        if let watch = model.watch, watch.pack != nil {
            if let workout = watch.nextWorkout {
                Text(workout.name).font(.title3)
                ForEach(workout.exercises, id: \.slot) { exercise in
                    VStack(alignment: .leading) {
                        Text(exercise.name)
                        Text(
                            watch.skipped(exercise, in: workout)
                                ? "Skipped"
                                : "\(watch.done(exercise, in: workout).count) of \(exercise.sets) sets done · \(exercise.reps) reps"
                        )
                        .foregroundStyle(.secondary)
                        Text(exercise.target).font(.footnote).foregroundStyle(.secondary)
                    }
                }
                Text("Logging sets here comes later.").font(.footnote)
            } else {
                Text("No workout waiting. Load a program on your iPhone.")
            }
        }
    }
}
