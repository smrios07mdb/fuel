import FuelCore
import SwiftUI

@main
struct FuelApp: App {
    /// The last tap on a widget.
    @State private var tap: PageView.Tap?

    // At launch, also one in the background, so entries from the watch are taken in and Apple Health can wake the app.
    init() {
        PhoneLink.shared.start()
        BodyReads.shared.start()
    }

    var body: some Scene {
        WindowGroup {
            PageView(tap: tap)
                .onOpenURL { url in
                    if let link = WidgetFace.Link(url) { tap = PageView.Tap(link: link) }
                }
                // The page runs to the bottom edge and handles the keyboard itself. At the top it
                // starts below the clock, so nothing scrolls under it.
                .ignoresSafeArea(edges: .bottom)
                .ignoresSafeArea(.keyboard)
                // The page's own background (--page in page/style.css), behind the clock too.
                .background(Color(red: 0xFB / 255, green: 0xF7 / 255, blue: 0xFF / 255).ignoresSafeArea())
                // The page is light only, so the clock and battery are dark.
                .preferredColorScheme(.light)
        }
    }
}
