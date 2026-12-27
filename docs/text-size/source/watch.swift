// Draws the watch screen "What does Apple say?" with the app's own view, on a Mac and with no simulator. Every word
// and number is made up. From the repo root: bash docs/text-size/source/watch.sh <folder for the pictures>
//
// watch.sh compiles this with a copy of apple/Watch/Body/AppleScreen.swift in which the height of the three rows is
// `rowHigh`, and the screen starts after a log of 7 with two words. Nothing else of the view is changed. What a Mac
// does not have is stood in for below: the crown, the scrolling of the list, and the model, which here only holds an
// empty store, so that this is the first log of a day.
import AppKit
import FuelCore
import SwiftUI

/// The height of the three rows in the copy of the view: 40 in the app, and 36 when these were drawn.
nonisolated(unsafe) var rowHigh: CGFloat = 36

/// A log of 7 with two words: Fitness and Vitals are set and raising, Sleep is not.
func madeUpAnswers() -> AppleAnswers {
    var answers = AppleAnswers()
    for part in ApplePart.allCases.prefix(2) {
        answers.tap(.raising, of: part)
        // Fitness says Steady and Vitals says Favorable, as in docs/body/apple-words.png.
        let want = part.name == "Fitness" ? "Steady" : "Favorable"
        if let word = part.words.first(where: { $0.name == want }) ?? part.words.first { answers.pick(word.id, of: part) }
    }
    return answers
}

@MainActor final class WatchModel {
    let watch: WatchStore?
    init(folder: URL) { watch = try? WatchStore(folder: folder) }
    func readReady() async {}
    func saveApple(_ score: Int, answers: AppleAnswers, sleepScore: Int?) -> Entry? { nil }
    func log(_ entry: Entry) -> Bool { false }
}

/// The list at rest, at its top: what shows before a swipe. SwiftUI's picture renderer does not draw a scrolling
/// list, so this takes its place in the copy of the view: as much room as the list has, its rows from the top, and
/// what does not fit cut off at the foot.
struct ScrollView<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View { Color.clear.overlay(alignment: .top) { content.fixedSize(horizontal: false, vertical: true) }.clipped() }
}

/// Tor asleep is on the empty screens only, not on this one. Its file does not compile for a Mac, and
/// apple/Watch/Look/Parts.swift names it, so this stands in.
struct SleepingTor: View { var body: some View { EmptyView() } }

/// The crown: a Mac has none, and the pictures show the screen at rest.
enum Crown { case low, medium, high }
extension View {
    func digitalCrownRotation(
        _ value: Binding<Double>, from: Double, through: Double, by: Double, sensitivity: Crown, isContinuous: Bool,
        isHapticFeedbackEnabled: Bool
    ) -> some View { self }
}

@MainActor private func picture(_ look: Look, _ wide: CGFloat, _ high: CGFloat, _ corner: CGFloat, to file: URL) {
    let store = FileManager.default.temporaryDirectory.appending(path: "mtor-text-size-\(UUID().uuidString)")
    try? FileManager.default.createDirectory(at: store, withIntermediateDirectories: true)
    defer { try? FileManager.default.removeItem(at: store) }
    let screen = AppleScreen(model: WatchModel(folder: store), close: {})
        .frame(width: wide, height: high)
        // The time is the system's on the watch: drawn here in its place.
        .overlay(alignment: .topTrailing) {
            Text("9:41").label(10, medium: true).foregroundStyle(look.text).padding(.top, 13).padding(.trailing, 21)
        }
        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
        .environment(\.look, look)
    // Two pixels to a point, as on the watch.
    let renderer = ImageRenderer(content: screen)
    renderer.scale = 2
    let bitmap = NSBitmapImageRep(cgImage: renderer.cgImage!)
    try! bitmap.representation(using: .png, properties: [:])!.write(to: file)
}

@main struct Draw {
    @MainActor static func main() {
        let out = URL(fileURLWithPath: CommandLine.arguments[1])
        _ = NSApplication.shared
        // The page's own fonts, as Type.register does from the app's bundle.
        let fonts = URL(fileURLWithPath: "fonts")
        for file in (try? FileManager.default.contentsOfDirectory(at: fonts, includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        // The largest watch, the only size mTOR is laid out for, and the smallest: points wide, high, and the corner.
        for (name, wide, high, corner) in [("largest", 211.0, 257.0, 52.0), ("smallest", 162.0, 197.0, 34.0)] {
            for look in [Look.light, .black] {
                for rows in [36.0, 44, 40] {
                    rowHigh = rows
                    picture(look, wide, high, corner, to: out.appending(path: "\(name)-\(look.rawValue)-\(Int(rows)).png"))
                }
            }
        }
    }
}
