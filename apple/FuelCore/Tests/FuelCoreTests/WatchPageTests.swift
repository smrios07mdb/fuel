import Foundation
import FuelCore
import Testing

@Suite struct WatchPageTests {
    @Test func thePagesAreInTheOrderSergioChose() {
        #expect(WatchPage.allCases == [.body, .train, .food, .weight, .settings])
        #expect(WatchPage.allCases.map(\.rawValue) == [0, 1, 2, 3, 4])
    }

    @Test func eachWatchFaceLinkOpensItsOwnPage() {
        #expect(WatchPage(link: FaceNumbers.foodLink) == .food)
        #expect(WatchPage(link: BodyFace.link) == .body)
        // The addresses as the parts hand them to the app.
        #expect(WatchPage(link: URL(string: "fuel://food")!) == .food)
        #expect(WatchPage(link: URL(string: "fuel://body")!) == .body)
    }

    @Test func noOtherAddressOpensAPage() {
        for address in ["fuel://foods", "fuel://today", "fuel://train", "fuel://app/"] {
            #expect(WatchPage(link: URL(string: address)!) == nil, "\(address)")
        }
    }
}
