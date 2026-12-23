import FuelCore
import SwiftUI

@main
struct FuelWatchApp: App {
    var body: some Scene {
        WindowGroup {
            HomeView()
        }
    }
}

struct HomeView: View {
    var body: some View {
        NavigationStack {
            Text("Nothing to log here yet. Use Fuel on your iPhone.")
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .scenePadding(.horizontal)
                .navigationTitle(AppInfo.name)
        }
    }
}
