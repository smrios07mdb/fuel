import FuelCore
import SwiftUI

@main
struct FuelApp: App {
    var body: some Scene {
        WindowGroup {
            HomeView()
        }
    }
}

struct HomeView: View {
    var body: some View {
        NavigationStack {
            Text("This app can't log anything yet. Keep logging in the Fuel web app.")
                .padding()
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                .navigationTitle(AppInfo.name)
        }
    }
}
