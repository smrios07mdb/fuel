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
                .onChange(of: phase) {
                    guard phase == .active else { return }
                    model.refresh()
                    model.askForPack()
                    Task {
                        await model.readHRV()
                        await model.readReady()
                    }
                }
        }
        // A new pack that comes while the app is closed also reaches the watch face.
        .backgroundTask(.watchConnectivity) { [model] in await model.receiveFromPhone() }
    }
}

/// Pages side by side, a swipe apart, with a dot for each at the foot, in the order of `WatchPage`. The screens
/// follow `docs/watch-look.md` and `docs/watch-flows.md`. A workout covers them.
struct HomeView: View {
    @Environment(\.look) private var picked
    @Environment(\.isLuminanceReduced) private var wristDown
    let model: WatchModel
    @State private var page = WatchPage.body
    @State private var logged: Logged?
    /// True while the screen for Apple's score is open.
    @State private var asking = false
    /// The workout saved today whose answers are open, from Today's last row.
    @State private var fixing: Entry.Key?
    /// True while the workout is on screen.
    @State private var inWorkout = false
    /// True while the full lime "Go" screen shows: the time is ink there, in both looks.
    @State private var lime = false

    /// A workout is always black with the wrist down.
    private var look: Look { inWorkout && wristDown ? .black : picked }

    /// True while Meal logged, the screen for Apple's score or a workout's answers lie over the pages. VoiceOver must
    /// not reach them then: a double tap on a meal underneath would log it.
    private var covered: Bool { logged != nil || asking || fixing != nil }

    var body: some View {
        ZStack {
            TabView(selection: $page) {
                full { BodyPage(model: model, shown: page == .body && logged == nil && !inWorkout) { asking = true } }
                    .tag(WatchPage.body)
                full {
                    TrainScreen(
                        model: model, shown: page == .train && !inWorkout && fixing == nil, covered: inWorkout,
                        fix: { fixing = $0 }
                    ) {
                        inWorkout = true
                    }
                }
                .tag(WatchPage.train)
                full { FoodScreen(model: model) { logged = $0 } }.tag(WatchPage.food)
                full { WeightScreen(model: model, shown: page == .weight && logged == nil && !inWorkout) }
                    .tag(WatchPage.weight)
                full { SettingsScreen(model: model) }.tag(WatchPage.settings)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            .accessibilityHidden(true, isEnabled: covered)
            .ignoresSafeArea()
            PageDots(count: WatchPage.allCases.count, current: page.rawValue).ignoresSafeArea()
                .accessibilityHidden(true, isEnabled: covered)
            if let logged {
                LoggedScreen(model: model, logged: logged) { self.logged = nil }
                    .ignoresSafeArea()
            }
            if asking {
                AppleScreen(model: model) { asking = false }
                    .ignoresSafeArea()
            }
            if let fixing {
                FeltScreen(model: model, workout: fixing, again: true) { _ in self.fixing = nil }
                    .ignoresSafeArea()
            }
            if inWorkout {
                WorkoutScreen(model: model, lime: $lime) { inWorkout = false }
                    .ignoresSafeArea()
            }
            if look == .light || lime {
                Clock().environment(\.look, .light).ignoresSafeArea()
            }
        }
        .environment(\.look, look)
        // Underscored, and the only call that hides the clock on a watch. Home Assistant's watch app ships it.
        ._statusBarHidden(look == .light || lime)
        // A tap on a watch face part opens Food or Body. A workout goes on meanwhile, and Train leads back to it.
        .onOpenURL { url in
            guard let linked = WatchPage(link: url) else { return }
            (page, logged, asking, fixing) = (linked, nil, false, nil)
            guard inWorkout, model.training?.session?.saving == nil else { return }
            // With no workout left this is the Done screen: clean up as its Close button does, or the next
            // workout starts with this one's heart rate and kcal.
            if model.training?.session == nil { model.live.discard() }
            _ = model.train { $0.closeEndScreen() }
            inWorkout = false
        }
        .onChange(of: model.endedByPack) {
            // Never a workout screen with no workout on it.
            if inWorkout { (page, inWorkout) = (.train, false) }
        }
        .onAppear {
            // A restart opens the same workout.
            if model.training?.session?.start != nil { (page, inWorkout) = (.train, true) }
        }
    }

    /// A screen laid out from the edges of the watch's screen, as its picture is.
    private func full(@ViewBuilder content: () -> some View) -> some View {
        content()
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .background(look.ground)
            .ignoresSafeArea()
    }
}
