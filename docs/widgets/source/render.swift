// Draws the pictures in docs/widgets/built with the widgets' own views, on a Mac and with no simulator. Every number is
// made up. From the repo root: bash docs/widgets/source/render.sh
import AppKit
import FuelCore
import SwiftUI

private let noon = Calendar.current.date(from: DateComponents(year: 2030, month: 6, day: 20, hour: 12))!

private func body(
    _ ready: Double?, _ band: String?, _ load: Double, _ from: Double, _ to: Double,
    _ change: (inout WidgetRecord.Body) -> Void = { _ in }
) -> WidgetRecord.Body {
    var body = WidgetRecord.Body(day: "2030-06-20", loadTop: 21)
    (body.sleep, body.ready, body.load, body.asleep, body.needed) = (84, ready, load, 7.7 * 3600, 8 * 3600)
    (body.band, body.from, body.to) = (band, band == nil ? nil : from, band == nil ? nil : to)
    (body.hrv, body.resting) = (.init(62, diff: 4, tone: "good"), .init(51, diff: -1, tone: "good"))
    (body.breathing, body.burn) = (.init(14.1, diff: 0), .init(2710, diff: 70))
    change(&body)
    return body
}

private func food(_ kcal: Double = 1640, _ p: Double = 150) -> WidgetRecord.Food {
    .init(
        day: "2030-06-20", training: false, rest: .init(kcal: 2600, p: 190), train: .init(kcal: 2600, p: 190),
        eaten: .init(kcal: kcal, p: p))
}

private func face(_ body: WidgetRecord.Body?, _ food: WidgetRecord.Food? = food(), days: Double = 0) -> WidgetFace {
    WidgetFace(WidgetRecord(scores: true, body: body, food: food), at: noon.addingTimeInterval(days * 86_400))
}

private let go = face(body(72, "Go", 4.2, 11.5, 14.5))
private let done = face(body(72, "Go", 12.6, 11.5, 14.5))
private let ease = face(body(48, "Ease off", 4.2, 10.5, 12.5))
private let rest = face(body(31, "Rest", 2.4, 0, 10.5))
private let old = face(body(72, "Go", 4.2, 11.5, 14.5), days: 1)
private let none = face(body(nil, nil, 4.2, 0, 0))
private let nothing = face(nil, nil)
private let off = WidgetFace(WidgetRecord(scores: false, food: food()), at: noon)
private let noTargets = face(body(72, "Go", 4.2, 11.5, 14.5), nil)
private let over = face(body(72, "Go", 15.2, 11.5, 14.5), food(2720, 195))
/// The widest numbers.
private let wide = face(
    body(100, "Ease off", 13.5, 10.5, 12.5) {
        ($0.sleep, $0.asleep) = (100, 10.8 * 3600)
        ($0.hrv, $0.burn) = (.init(112, diff: -14, tone: "look"), .init(4710, diff: 1070))
    }, food(10, 0))

/// The widest numbers beside Tor's arms: Load inside an aim of two long ends.
private let wideFlexed = face(
    body(100, "Go", 12.2, 10.5, 12.5) {
        ($0.sleep, $0.asleep) = (100, 10.8 * 3600)
        ($0.hrv, $0.burn) = (.init(112, diff: -14, tone: "look"), .init(4710, diff: 1070))
    }, food(10, 0))

/// Load as the heart, on the large widget and in the lock screen circle, in every state.
@MainActor private func hearts() {
    let go = body(72, "Go", 4.2, 11.5, 14.5)
    let done = body(72, "Go", 12.6, 11.5, 14.5)
    let over = body(72, "Go", 17.3, 11.5, 14.5)
    let rest = body(31, "Rest", 2.4, 0, 10.5)
    let restOver = body(31, "Rest", 12.2, 0, 10.5)
    // No sleep, no ATP and no Load.
    let none = face(body(nil, nil, 0, 0, 0) { ($0.sleep, $0.load, $0.asleep, $0.needed) = (nil, nil, nil, nil) })
    save("large-load") {
        HStack(alignment: .top, spacing: 24) {
            l("In your aim", face(done), large.1); l("Over aim", face(over), large.1)
            l("Rest day", face(rest), large.1); l("Rest day, over", face(restOver), large.1)
        }
        HStack(alignment: .top, spacing: 24) {
            l("Under aim", face(go), large.1); l("No score", none, large.1)
            l("One colour", face(done), large.1, one: true); l("One colour, over", face(over), large.1, one: true)
        }
        HStack(alignment: .top, spacing: 24) {
            l("Smallest, in your aim", face(done), large.0); l("Smallest, old score", face(go, days: 1), large.0)
            l("Smallest, no score", none, large.0); l("Smallest, one colour", face(over), large.0, one: true)
        }
    }
    save("lock-load") {
        HStack(spacing: 24) {
            circles("Early", face(go)); circles("In your aim", face(done)); circles("Over aim", face(over))
            circles("Far over", face(body(72, "Go", 20.9, 11.5, 14.5)))
        }
        HStack(spacing: 24) {
            circles("Rest day", face(rest)); circles("Rest day, over", face(restOver)); circles("No score", none)
            circles("Old score", face(go, days: 1))
        }
    }
}

/// Tor's circle and the Load one beside it, on the lock screen.
private func circles(_ name: String, _ face: WidgetFace) -> some View {
    VStack(alignment: .leading, spacing: 8) {
        Text(name).font(Type.sans(14, .bold)).foregroundStyle(Color.ink).fixedSize()
        HStack(spacing: 10) {
            LockCircleView(face: face).frame(width: 76, height: 76).background(.white.opacity(0.2), in: Circle())
            LoadCircleView(face: face).frame(width: 76, height: 76).background(.white.opacity(0.2), in: Circle())
        }
        .padding(14).background(Color(hex: 0x3A4A6A), in: RoundedRectangle(cornerRadius: 20))
    }
}

private struct Shown<Content: View, Ground: View>: View {
    let name: String
    let size: CGSize
    var dark = false
    var oneColour = false
    @ViewBuilder let content: Content
    @ViewBuilder let ground: Ground

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 24)
        VStack(alignment: .leading, spacing: 8) {
            Text(name).font(Type.sans(14, .bold)).foregroundStyle(Color.ink).fixedSize()
            alone(
                content
                    .frame(width: size.width, height: size.height)
                    .background { if oneColour { Color(hex: 0x3A4A6A) } else { ground } }
                    .clipShape(shape)
                    .containerShape(shape)
                    .environment(\.oneColour, oneColour)
                    .environment(\.colorScheme, dark || oneColour ? .dark : .light))
        }
        .frame(minWidth: size.width, alignment: .leading)
    }

    /// Each widget is drawn by itself, as iOS draws it. In one sheet with the others, ImageRenderer painted ink behind
    /// the icons of a large widget in dark.
    private func alone(_ widget: some View) -> Image {
        let renderer = ImageRenderer(content: widget)
        renderer.scale = 2
        return Image(decorative: renderer.cgImage!, scale: 2)
    }
}

private let medium = (CGSize(width: 321, height: 148), CGSize(width: 364, height: 170))
private let small = (CGSize(width: 148, height: 148), CGSize(width: 170, height: 170))
private let large = (CGSize(width: 321, height: 324), CGSize(width: 364, height: 382))
private let largeBox = CGSize(width: 172, height: 76)

private func m(_ name: String, _ face: WidgetFace, food: Bool = false, _ size: CGSize = medium.0, one: Bool = false)
    -> some View
{
    Shown(name: name, size: size, oneColour: one) { MediumView(face: face, food: food) } ground: { CellGround() }
}
private func l(_ name: String, _ face: WidgetFace, _ size: CGSize, dark: Bool = false, one: Bool = false) -> some View {
    Shown(name: name, size: size, dark: dark, oneColour: one) { LargeView(face: face) } ground: { LargeGround() }
}
private func r(_ name: String, _ face: WidgetFace, _ size: CGSize = small.0, one: Bool = false) -> some View {
    Shown(name: name, size: size, oneColour: one) { SmallReadyView(face: face) } ground: { CellGround() }
}
private func f(_ name: String, _ face: WidgetFace, _ size: CGSize = small.0, dark: Bool = false, one: Bool = false)
    -> some View
{
    Shown(name: name, size: size, dark: dark, oneColour: one) { SmallFoodView(face: face) } ground: { PaperGround() }
}
private func lock(_ name: String, _ face: WidgetFace, box: CGSize = CGSize(width: 153, height: 68)) -> some View {
    VStack(alignment: .leading, spacing: 8) {
        Text(name).font(Type.sans(14, .bold)).foregroundStyle(Color.ink)
        VStack(alignment: .leading, spacing: 10) {
            Text(face.lockLine).font(Type.sans(16, .bold)).foregroundStyle(.white)
            HStack(spacing: 10) {
                LockBoxView(face: face).frame(width: box.width, height: box.height)
                    .background(.white.opacity(0.2), in: RoundedRectangle(cornerRadius: 16))
                LockCircleView(face: face).frame(width: box.height, height: box.height)
                    .background(.white.opacity(0.2), in: Circle())
            }
        }
        .padding(14).background(Color.ink, in: RoundedRectangle(cornerRadius: 20))
    }
}

@MainActor private func save(_ name: String, @ViewBuilder _ content: () -> some View) {
    let sheet = VStack(alignment: .leading, spacing: 24) { content() }
        .padding(28).background(Color(hex: 0xEDE6FA)).environment(\.colorScheme, .light)
    let renderer = ImageRenderer(content: sheet)
    renderer.scale = 2
    let out = URL(filePath: CommandLine.arguments[1]).appending(path: name + ".png")
    let data = renderer.cgImage.flatMap { NSBitmapImageRep(cgImage: $0).representation(using: .png, properties: [:]) }
    try! data!.write(to: out)
}

@main enum Render {
    @MainActor static func main() {
        // Outside an app there is no bundle to take the fonts from.
        for file in try! FileManager.default.contentsOfDirectory(at: URL(filePath: "fonts"), includingPropertiesForKeys: nil)
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        save("medium") {
            HStack(spacing: 24) { m("A. Body", go); m("After training", done); m("Ease off", ease) }
            HStack(spacing: 24) { m("Rest", rest); m("Old score", old); m("No score yet", none) }
            HStack(spacing: 24) { m("B. Body and food", go, food: true); m("Over kcal, protein met", over, food: true); m("Nothing saved", nothing, food: true) }
            HStack(spacing: 24) { m("No targets", noTargets, food: true); m("Widest numbers, A", wide); m("Widest numbers, B", wide, food: true) }
            HStack(spacing: 24) { m("Widest numbers, flexed, A", wideFlexed); m("Widest numbers, flexed, B", wideFlexed, food: true); m("B, after training", done, food: true) }
            HStack(alignment: .top, spacing: 24) { m("A, on a larger phone", go, medium.1); m("B, on a larger phone", done, food: true, medium.1) }
        }
        hearts()
        save("large") {
            HStack(alignment: .top, spacing: 24) { l("Large", go, large.1); l("In dark, after training", done, large.1, dark: true); l("Rest", rest, large.1) }
            HStack(alignment: .top, spacing: 24) { l("Smallest", ease, large.0); l("Smallest, widest numbers", wide, large.0); l("Smallest, old score", old, large.0); l("Smallest, no score, dark", none, large.0, dark: true) }
        }
        save("small-and-lock") {
            HStack(alignment: .top, spacing: 24) { r("Ready", go, small.1); r("After training", done, small.1); r("Ease off", ease, small.1); r("Rest", rest, small.1) }
            HStack(spacing: 24) { r("Smallest", go); r("Ease off", ease); r("Rest", rest); r("Old score", old); r("No score yet", nothing); r("Show Body off", off); r("Widest", wide) }
            HStack(alignment: .top, spacing: 24) { f("Food left", go, small.1); f("In dark", go, small.1, dark: true); f("Over", over, small.1); f("Over, dark", over, small.1, dark: true) }
            HStack(spacing: 24) { f("Smallest", go); f("Over", over); f("Widest", wide); f("New day", old); f("No targets", nothing); f("Dark", go, dark: true) }
            HStack(spacing: 24) { lock("Go", go); lock("Ease off", ease); lock("Rest", rest); lock("Old score", old); lock("No score", none) }
            HStack(spacing: 24) { lock("Go, a larger phone", go, box: largeBox); lock("Ease off", ease, box: largeBox); lock("Old score", old, box: largeBox) }
        }
        save("one-colour") {
            HStack(spacing: 24) { m("Body", go, one: true); m("Body and food", ease, food: true, one: true); m("After training", done, one: true) }
            HStack(spacing: 24) { m("Rest", rest, one: true); m("Old score", old, one: true); m("No score yet", none, one: true) }
            HStack(alignment: .top, spacing: 24) { l("Large", done, large.0, one: true); r("Ready", rest, one: true); f("Food left", go, one: true); f("Over", over, one: true) }
        }
    }
}
