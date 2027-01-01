// swift-tools-version: 6.0
import PackageDescription

// Shared logic for the phone, watch and watch face. FuelCore imports Foundation only,
// so its tests run on a Mac: swift test --package-path apple/FuelCore
let package = Package(
    name: "FuelCore",
    platforms: [.iOS(.v18), .watchOS(.v11), .macOS(.v15)],
    products: [
        .library(name: "FuelCore", targets: ["FuelCore"]),
        // Reads the text on a picture with Vision. In the iPhone app only.
        .library(name: "PictureWords", targets: ["PictureWords"]),
    ],
    targets: [
        .target(name: "FuelCore", resources: [.copy("scores.json")]),
        .target(name: "PictureWords", dependencies: ["FuelCore"]),
        // Run on the Mac only. The apps take the library above and never this.
        .executableTarget(name: "fuel-compare", dependencies: ["FuelCore"]),
        .executableTarget(name: "fuel-made-up", dependencies: ["FuelCore"]),
        .testTarget(
            name: "FuelCoreTests", dependencies: ["FuelCore", "fuel-compare"], resources: [.copy("Fixtures")]),
        .testTarget(name: "PictureWordsTests", dependencies: ["PictureWords", "FuelCore"],
            resources: [.copy("words.json")]),
    ]
)
