// Draws docs/body/apple-words.png with the app's own view, on a Mac and with no simulator: the watch screen for Apple's
// score and two parts' lists, in Black and Light, on the Ultra. Every word and number is made up.
// apple-words.sh compiles this with a copy of apple/Watch/Body/AppleScreen.swift that starts after a log of 7 with
// answers under all three parts. What a Mac does not have is stood in for below: the crown, the scrolling of the list,
// and the model, which here only holds an empty store, so that this is the first log of a day.
import AppKit
import FuelCore
import SwiftUI

/// A log with the longest words: all three parts answered, as the screen can have at most.
func madeUpAnswers() -> AppleAnswers {
    var answers = AppleAnswers()
    for (part, name, mark) in [
        (ApplePart.fitness, "Lower than usual", AppleMarks.Mark.raising), (.vitals, "Typical", .raising),
        (.sleep, "Higher than usual", .raising),
    ] {
        guard let word = part.words.first(where: { $0.name == name }) else { fatalError("no word \(name)") }
        answers.tap(mark, of: part)
        answers.pick(word.id, of: part)
    }
    return answers
}

@MainActor final class WatchModel {
    let watch: WatchStore?
    init(folder: URL) { watch = try? WatchStore(folder: folder) }
    func readReady() async {}
    func saveApple(_ score: Int, answers: AppleAnswers, sleepScore: Int?) -> (entry: Entry, shown: Double?)? { nil }
    func log(_ entry: Entry) -> Bool { false }
}

/// The list at rest, at its top. SwiftUI's picture renderer does not draw a scrolling list, so this takes its place in
/// the copy of the view: as much room as the list has, its rows from the top, and what does not fit cut off at the foot.
struct ScrollView<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View { Color.clear.overlay(alignment: .top) { content.fixedSize(horizontal: false, vertical: true) }.clipped() }
}

/// Tor asleep is not on this screen. Its file does not compile for a Mac, and apple/Watch/Look/Parts.swift names it.
struct SleepingTor: View { var body: some View { EmptyView() } }

/// The crown: a Mac has none, and the pictures show the screen at rest.
enum Crown { case low, medium, high }
extension View {
    func digitalCrownRotation(
        _ value: Binding<Double>, from: Double, through: Double, by: Double, sensitivity: Crown, isContinuous: Bool,
        isHapticFeedbackEnabled: Bool
    ) -> some View { self }
}

/// One screen of the Ultra, 211 by 257 points, with its caption.
private struct Figure<Screen: View>: View {
    let look: Look
    let caption: String
    @ViewBuilder let screen: Screen

    var body: some View {
        VStack(spacing: 10) {
            screen
                .frame(width: 211, height: 257)
                .background(look.ground)
                // The time is the system's on the watch: drawn here in its place.
                .overlay(alignment: .topTrailing) {
                    Text("9:41").label(10, medium: true).foregroundStyle(look.text).padding(.top, 13).padding(.trailing, 21)
                }
                .clipShape(RoundedRectangle(cornerRadius: 52, style: .continuous))
                .environment(\.look, look)
            Text(caption).font(Type.sans(13, .medium)).foregroundStyle(Color.white)
        }
    }
}

@main struct Draw {
    @MainActor static func main() {
        _ = NSApplication.shared
        // The page's own fonts, as Type.register does from the app's bundle.
        let fonts = URL(fileURLWithPath: "fonts")
        for file in (try? FileManager.default.contentsOfDirectory(at: fonts, includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        let store = FileManager.default.temporaryDirectory.appending(path: "mtor-apple-words-\(UUID().uuidString)")
        try? FileManager.default.createDirectory(at: store, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: store) }
        let grid = VStack(spacing: 22) {
            ForEach([Look.black, .light], id: \.self) { look in
                let name = look == .black ? "Black" : "Light"
                HStack(spacing: 26) {
                    Figure(look: look, caption: "\(name): the parts above Save") {
                        AppleScreen(model: WatchModel(folder: store), close: {})
                    }
                    ForEach([ApplePart.fitness, .sleep], id: \.self) { part in
                        Figure(look: look, caption: "\(name): \(part.name)’s list") {
                            ApplePartList(part: part, answers: .constant(madeUpAnswers()), close: {})
                        }
                    }
                }
            }
        }
        .padding(24)
        .background(Color(red: 0.47, green: 0.45, blue: 0.5))
        // Two pixels to a point, as on the watch.
        let renderer = ImageRenderer(content: grid)
        renderer.scale = 2
        let bitmap = NSBitmapImageRep(cgImage: renderer.cgImage!)
        try! bitmap.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "docs/body/apple-words.png"))
    }
}
