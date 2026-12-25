// swift-tools-version: 6.0
import PackageDescription

// Shared logic for the phone, watch and watch face. It imports Foundation only,
// so its tests run on a Mac: swift test --package-path apple/FuelCore
let package = Package(
    name: "FuelCore",
    platforms: [.iOS(.v18), .watchOS(.v11), .macOS(.v15)],
    products: [
        .library(name: "FuelCore", targets: ["FuelCore"])
    ],
    targets: [
        .target(name: "FuelCore", resources: [.copy("scores.json")]),
        // Run on the Mac only. The apps take the library above and never this.
        .executableTarget(name: "fuel-compare", dependencies: ["FuelCore"]),
        .executableTarget(name: "fuel-made-up", dependencies: ["FuelCore"]),
        .testTarget(
            name: "FuelCoreTests", dependencies: ["FuelCore", "fuel-compare"], resources: [.copy("Fixtures")]),
    ]
)
