import FuelCore
import SwiftUI

@main
struct FuelWatchApp: App {
    @State private var model = WatchModel()
    @AppStorage(Look.key) private var look = Look.black
    @Environment(\.scenePhase) private var phase

    init() {
        Type.register()
    }

    var body: some Scene {
        WindowGroup {
            HomeView(model: model)
                .environment(\.look, look)
                .onChange(of: phase) { if phase == .active { model.refresh() } }
        }
    }
}

/// Pages side by side, a swipe apart. The screens follow `docs/watch-look.md`. Train is still plain text.
struct HomeView: View {
    private enum Page { case food, weight, train, settings }

    @Environment(\.look) private var look
    let model: WatchModel
    @State private var page = Page.food
    @State private var logged: Logged?

    var body: some View {
        ZStack {
            TabView(selection: $page) {
                full { FoodScreen(model: model) { logged = $0 } }.tag(Page.food)
                full { WeightScreen(model: model, shown: page == .weight && logged == nil) }.tag(Page.weight)
                tab("Train") { TrainView(model: model) }.tag(Page.train)
                full { SettingsScreen(model: model) }.tag(Page.settings)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .ignoresSafeArea()
            if let logged {
                LoggedScreen(model: model, logged: logged) { self.logged = nil }
                    .ignoresSafeArea()
            }
            if look == .light {
                Clock().ignoresSafeArea()
            }
        }
        // Underscored, and the only call that hides the clock on a watch. Home Assistant's watch app ships it.
        ._statusBarHidden(look == .light)
    }

    /// A screen laid out from the edges of the watch's screen, as its picture is.
    private func full(@ViewBuilder content: () -> some View) -> some View {
        content()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .background(look.ground)
            .ignoresSafeArea()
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
            .toolbarForegroundStyle(look.text, for: .navigationBar)
            .foregroundStyle(look.text)
            .containerBackground(look.ground, for: .navigation)
        }
    }
}

// Each view takes the model and reads the store through it in its own body. Given the store itself,
// SwiftUI would see the same object as before and not draw it again.

private struct Notices: View {
    @Environment(\.look) private var look
    let model: WatchModel

    var body: some View {
        if let watch = model.watch {
            if watch.needsUpdate {
                Text("Update mTOR on your watch")
            }
            let count = watch.waiting.count
            if count > 0 {
                Text(count == 1 ? "1 entry waits for your iPhone." : "\(count) entries wait for your iPhone.")
                    .foregroundStyle(look == .black ? Color.yellow : look.text)
            }
            if watch.pack == nil {
                Text("No program yet. Open mTOR on your iPhone once, near the watch. After that the watch works alone.")
            }
        } else {
            Text("The data on your watch could not be read. It is kept.")
        }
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
