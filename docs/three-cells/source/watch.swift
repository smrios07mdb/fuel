// Draws docs/three-cells/built/8-watch-load-colours.png on a Mac, with no simulator: the watch's own Body screen
// (`apple/Watch/Body/BodyPage.swift`) and the round Load face part, with each of Load's five colours. Every number is
// made up. From the repo root: bash docs/three-cells/source/watch.sh
import AppKit
import SwiftUI

@testable import FuelCore

// What the Body screen needs of the watch app, which is not built here.

@MainActor final class WatchModel {
    var watch: WatchStore?
    var ready: LiveReady?
    var slept = false
    var hrv: [HRVReading] = []
    var why: LiveWhy.Line?
    func askForHealth() async {}
}

struct NoPack: View {
    let model: WatchModel
    var body: some View { EmptyView() }
}

/// The screen of the Ultra, which the Body screen is laid out for.
let ultra = CGSize(width: 211, height: 257)

final class WKInterfaceDevice {
    static func current() -> WKInterfaceDevice { WKInterfaceDevice() }
    var screenBounds: CGRect { CGRect(origin: .zero, size: ultra) }
}

/// Tor asleep, on a screen that is not drawn here.
struct SleepingTor: View {
    var body: some View { EmptyView() }
}

struct Heart {}
struct HeartChip: View {
    let heart: Heart
    var body: some View { EmptyView() }
}
extension EnvironmentValues {
    @Entry var heart: Heart?
}

// The made-up day: sleep 84, ATP 72 on Go, an aim of 11.5 to 14.5.

private let folder = FileManager.default.temporaryDirectory.appending(path: "mtor-watch-" + UUID().uuidString)

/// A watch that got a pack with this Load and this choice for its colour. Nil is a pack of an older iPhone app.
@MainActor private func model(_ load: Double, _ colour: String?) -> WatchModel {
    let today = Day.name(.now)
    var body = PackBody(day: today)
    body.sleep = .init(day: today, value: 84)
    body.ready = .init(day: today, value: 72, band: "Go", from: 11.5, to: 14.5)
    (body.load, body.loadTop) = (.init(day: today, value: load), 21)
    body.rmssd = .init(mean: 54, low: 46, high: 66)
    body.resting = .init(day: today, value: 51)
    let page = try! Data(contentsOf: URL(filePath: "apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json"))
    var pack = try! JSONSerialization.jsonObject(with: Wire.adding(body, to: page)) as! [String: Any]
    pack["colours"] = colour.map { ["load": $0, "card": "night"] }
    let store = try! WatchStore(folder: folder)
    try! store.receive(.pack(JSONSerialization.data(withJSONObject: pack)))
    let model = WatchModel()
    model.watch = store
    model.hrv = [HRVReading(at: .now - 3600, ms: 62)]
    return model
}

/// One view as a picture of its own. A hosting view also draws what is inside a list that scrolls.
@MainActor private func picture(_ size: CGSize, _ view: some View) -> Image {
    let host = NSHostingView(rootView: view.frame(width: size.width, height: size.height))
    host.frame = CGRect(origin: .zero, size: size)
    let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    window.contentView = host
    host.layoutSubtreeIfNeeded()
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: Int(size.width * 2), pixelsHigh: Int(size.height * 2), bitsPerSample: 8,
        samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    rep.size = size
    host.cacheDisplay(in: host.bounds, to: rep)
    return Image(decorative: rep.cgImage!, scale: 2)
}

/// The Body screen as the watch draws it, in one look.
@MainActor private func screen(_ look: Look, _ load: Double, _ colour: String?) -> Image {
    let page = BodyPage(model: model(load, colour), shown: false, ask: {})
        .background(look.ground).environment(\.look, look).environment(\.colorScheme, look == .light ? .light : .dark)
    return picture(ultra, page)
}

/// The round Load part of the watch face, 50 wide, as `LoadView` in `apple/Widget/BodyWidgets.swift` draws it: the
/// cell a line's width smaller on each side wherever it has a line.
@MainActor private func part(_ ground: CellGround, _ load: Double, _ colour: String?) -> some View {
    let model = model(load, colour)
    let face = BodyFace(model.watch?.pack?.body, at: .now).coloured(by: model.watch?.pack)
    let cell = LoadCell(face)
    let back: Color = ground == .light ? .white : ground == .tint ? Color(hex: 0x3A4A6A) : Color(hex: 0x1C1C1E)
    return LoadCellPart(cell: cell, choice: face.loadColour, ground: ground, line: 1.7)
        .padding(cell.paint(face.loadColour, on: ground).line == nil ? 0 : 1.7)
        .frame(width: 50, height: 50).background(back, in: Circle())
        // Enlarged twice, so that the colour is easy to see.
        .scaleEffect(2).frame(width: 100, height: 100)
}

/// One choice: its three screens, drawn before the sheet is, and its packs for the face part.
private struct Row: Identifiable {
    let id: String
    let colour: String?
    let screens: [(String, Image)]
}

private func note(_ text: String, _ size: CGFloat = 14) -> some View {
    Text(text).font(Type.sans(size, .bold)).foregroundStyle(Color.ink).fixedSize()
}

@main enum Watch {
    @MainActor static func main() {
        for file in try! FileManager.default.contentsOfDirectory(at: URL(filePath: "fonts"), includingPropertiesForKeys: nil)
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        defer { try? FileManager.default.removeItem(at: folder) }
        let choices: [(String, String?)] =
            LoadColour.allCases.map { ($0.name, $0.rawValue) } + [("An older iPhone app: no choice in the pack", nil)]
        let rows = choices.map { name, colour in
            Row(id: name, colour: colour, screens: [
                ("Black, in the aim: 12.6", screen(.black, 12.6, colour)),
                ("Light, under the aim: 4.2", screen(.light, 4.2, colour)),
                ("Light, over the aim: 17.3", screen(.light, 17.3, colour)),
            ])
        }
        let sheet = VStack(alignment: .leading, spacing: 26) {
            note("The watch draws Load in the colour chosen on the iPhone. Sleep 84, ATP 72, aim 11.5 to 14.5.", 18)
            ForEach(rows) { row in
                VStack(alignment: .leading, spacing: 8) {
                    note(row.id, 18)
                    HStack(alignment: .top, spacing: 18) {
                        ForEach(row.screens, id: \.0) { name, screen in
                            VStack(alignment: .leading, spacing: 6) {
                                note(name)
                                screen.clipShape(RoundedRectangle(cornerRadius: 34))
                                    .padding(5).background(Color.ink, in: RoundedRectangle(cornerRadius: 38))
                            }
                        }
                        VStack(alignment: .leading, spacing: 6) {
                            note("The round face part, twice its size: under, in and over the aim")
                            ForEach([CellGround.black, .light, .tint], id: \.self) { ground in
                                HStack(spacing: 10) {
                                    part(ground, 4.2, row.colour); part(ground, 12.6, row.colour); part(ground, 17.3, row.colour)
                                    note(ground == .black ? "Black" : ground == .light ? "Light" : "One colour: no choice shows")
                                }
                            }
                        }
                    }
                }
            }
        }
        .padding(28).background(Color(hex: 0xEDE6FA)).environment(\.colorScheme, .light)
        let renderer = ImageRenderer(content: sheet)
        renderer.scale = 2
        let data = renderer.cgImage.flatMap { NSBitmapImageRep(cgImage: $0).representation(using: .png, properties: [:]) }
        try! data!.write(to: URL(filePath: CommandLine.arguments[1]).appending(path: "8-watch-load-colours.png"))
    }
}
