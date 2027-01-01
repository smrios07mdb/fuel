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

/// The same day on another card, or with another colour for Load.
private func on(_ card: ScoreCard, _ face: WidgetFace, _ load: LoadColour = .first) -> WidgetFace {
    var face = face
    (face.card, face.loadColour) = (card, load)
    return face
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

/// A medium night, Tor on Ease off and Load over its aim.
private let hard = face(body(41, "Ease off", 17.3, 11.5, 14.5) { ($0.sleep, $0.asleep) = (48, 5.1 * 3600) })
/// Under 7 days of Load: a score, and no aim yet.
private let noAim = face(body(72, "Go", 6.3, 0, 0) { ($0.from, $0.to) = (nil, nil) })
/// Sleep and Load, but no ATP.
private let noATP = face(body(nil, nil, 4.2, 0, 0))
/// No sleep, no ATP and no Load.
private let noScore = face(body(nil, nil, 0, 0, 0) { ($0.sleep, $0.load, $0.asleep, $0.needed) = (nil, nil, nil, nil) })
private let noSleep = face(body(72, "Go", 12.6, 11.5, 14.5) { ($0.sleep, $0.asleep, $0.needed) = (nil, nil, nil) })
private let noLoad = face(body(72, "Go", 0, 11.5, 14.5) { $0.load = nil })
private let restOver = face(body(31, "Rest", 12.2, 0, 10.5) { ($0.sleep, $0.asleep) = (20, 3.1 * 3600) })
/// The five days of `docs/three-cells.md`, in its order.
private let days: [(String, WidgetFace)] = [
    ("A good day", done), ("A morning with Load 4.2", go), ("A hard day", hard), ("No aim yet", noAim),
    ("No score", noScore),
]

/// Load as a cell, on the large widget and in the lock screen circle, in every state.
@MainActor private func loads() {
    let over = face(body(72, "Go", 17.3, 11.5, 14.5))
    save("large-load") {
        HStack(alignment: .top, spacing: 24) {
            l("In your aim", done, large.1); l("Over aim", over, large.1)
            l("Rest day", rest, large.1); l("Rest day, over", restOver, large.1)
        }
        HStack(alignment: .top, spacing: 24) {
            l("Under aim", go, large.1); l("No score", noScore, large.1)
            l("One colour", done, large.1, one: true); l("One colour, over", over, large.1, one: true)
        }
        HStack(alignment: .top, spacing: 24) {
            l("Smallest, in your aim", done, large.0); l("Smallest, old score", old, large.0)
            l("Smallest, no aim yet", noAim, large.0); l("Smallest, one colour, under", go, large.0, one: true)
        }
    }
    save("lock-load") {
        HStack(spacing: 24) {
            circles("Under aim", go); circles("In your aim", done); circles("Over aim", over)
            circles("Far over", face(body(72, "Go", 20.9, 11.5, 14.5)))
        }
        HStack(spacing: 24) {
            circles("Rest day", rest); circles("Rest day, over", restOver); circles("No aim yet", noAim)
            circles("No score", noScore)
        }
        HStack(spacing: 24) { circles("Old score", old) }
    }
}

// MARK: The live number

/// At 2:30 PM, with a live number worked out at `hour`:`minute` of that day.
private func lived(
    _ number: Double, _ word: String, at hour: Int = 14, _ minute: Int = 5, load: Double = 4.2, morning: Double = 72,
    band: String = "Go", from: Double = 11.5, to: Double = 14.5, asleep: Double = 7.7 * 3600
) -> WidgetFace {
    func time(_ hour: Int, _ minute: Int) -> Date {
        Calendar.current.date(from: DateComponents(year: 2030, month: 6, day: 20, hour: hour, minute: minute))!
    }
    var record = WidgetRecord(
        scores: true, body: body(morning, band, load, from, to) { $0.asleep = asleep }, food: food())
    record.live = .init(day: "2030-06-20", number: number, word: word, at: time(hour, minute))
    return WidgetFace(record, at: time(14, 30))
}

/// The states of `docs/design/jan01-live-atp-iphone`, section 4.
private let liveStates: [(String, WidgetFace)] = [
    ("Just worked out", lived(64, "Steady")), ("Charged", lived(88, "Charged")),
    ("Low, after a Go morning", lived(38, "Low")),
    ("Empty", lived(12, "Empty", band: "Rest", from: 0, to: 10.5)),
    ("Old", lived(64, "Steady", at: 10, 40)), ("None yet today", go), ("No morning ATP", noATP),
]
private let liveInside: [(String, WidgetFace)] = [
    ("Steady, inside the aim", lived(64, "Steady", load: 12.6)), ("Low, inside the aim", lived(38, "Low", load: 12.6)),
]
/// The widest time beside the widest words.
private let liveWide = lived(
    100, "Charged", at: 10, 40, load: 12.2, from: 10.5, to: 12.5, asleep: 10.8 * 3600)

/// Every widget that shows ATP with a live number, at its smallest size.
@MainActor private func live() {
    func rows(_ states: [(String, WidgetFace)], @ViewBuilder _ one: @escaping (String, WidgetFace) -> some View) -> some View {
        VStack(alignment: .leading, spacing: 20) {
            HStack(alignment: .top, spacing: 20) { ForEach(states.prefix(4), id: \.0) { one($0.0, $0.1) } }
            HStack(alignment: .top, spacing: 20) { ForEach(states.dropFirst(4), id: \.0) { one($0.0, $0.1) } }
        }
    }
    save("live-medium") { rows(liveStates + liveInside + [("Widest, old", liveWide)]) { a($0, $1) } }
    save("live-medium-food") { rows(liveStates) { b($0, $1) } }
    save("live-large") {
        rows(liveStates) { l($0, $1, large.0) }
        HStack(spacing: 20) {
            l("On a larger phone, old", liveStates[4].1, large.1); l("In dark", liveStates[0].1, large.0, dark: true)
            l("Violet, old", on(.violet, liveStates[4].1), large.0); l("Widest, old", liveWide, large.0)
        }
    }
    save("live-small-and-lock") {
        rows(liveStates + liveInside) { r($0, $1) }
        rows(liveStates + liveInside) { lock($0, $1) }
        HStack(spacing: 20) {
            r("Soft light, old", on(.soft, liveStates[4].1)); r("Sunshine, old", on(.sunshine, liveStates[4].1))
            r("Violet, Low", on(.violet, liveStates[2].1)); r("Larger, old", liveStates[4].1, small.1)
        }
    }
    save("live-one-colour") {
        HStack(spacing: 20) { ForEach(liveStates.prefix(5), id: \.0) { r($0.0, $0.1, one: true) } }
        HStack(spacing: 20) { ForEach([liveStates[1], liveStates[4]], id: \.0) { a($0.0, $0.1, one: true) } }
        HStack(spacing: 20) { b("Charged", liveStates[1].1, one: true); b("Old", liveStates[4].1, one: true) }
    }
}

// MARK: Beside the sheets

/// A piece of a drawn sheet, at the size it shows a point: `scale` pixels.
private func drawn(_ file: String, _ x: Int, _ y: Int, _ width: Int, _ height: Int, scale: CGFloat) -> some View {
    let sheet = NSBitmapImageRep(data: try! Data(contentsOf: URL(filePath: "docs/" + file)))!.cgImage!
    let piece = sheet.cropping(to: CGRect(x: x, y: y, width: width, height: height))!
    return Image(decorative: piece, scale: scale).interpolation(.high)
}

/// The Load circle of the Lock Screen, as iOS frames it.
private func circle(_ face: WidgetFace) -> some View {
    LoadCircleView(face: face).frame(width: 76, height: 76).background(.white.opacity(0.2), in: Circle())
        .padding(10).background(Color(hex: 0x3A4A6A), in: RoundedRectangle(cornerRadius: 16))
}

/// A widget as built, under the sheet's drawing of the same day. Nil where no sheet draws it.
private func pair(_ what: String, _ sheet: (some View)?, @ViewBuilder built: () -> some View) -> some View {
    func note(_ text: String) -> some View {
        Text(text).font(Type.sans(14, .bold)).foregroundStyle(Color.ink).fixedSize()
    }
    return VStack(alignment: .leading, spacing: 6) {
        note(sheet == nil ? "\(what): not on a sheet" : "\(what): the sheet")
        sheet
        note("\(what): built")
        built()
    }
}

/// The top of the large widget: the three cells. The four readings under them did not change.
private func top(_ face: WidgetFace) -> some View {
    let size = large.1
    return Shown(name: "", size: size, face: face) { LargeView(face: face) } ground: { LargeGround(card: face.card) }
        .frame(height: 196, alignment: .top).clipped()
}

/// The five days of the task, each widget under its drawing from `docs/three-cells/settled/4-on-the-iphone.png` and
/// `docs/widget-cells/1-layout-a.png`.
@MainActor private func beside() {
    let (a, phone) = ("widget-cells/1-layout-a.png", "three-cells/settled/4-on-the-iphone.png")
    // The iPhone sheet's hard day has other made-up numbers than the wide widget's.
    let hardPhone = face(body(48, "Ease off", 17.3, 11.5, 14.5) { ($0.sleep, $0.asleep) = (48, 3.033 * 3600) })
    let none: Image? = nil
    func wide(_ y: Int) -> some View { drawn(a, 86, y + 30, 728, 340, scale: 2) }
    func tall(_ y: Int) -> some View { drawn(phone, 40, y, 728, 392, scale: 2) }
    func little(_ x: Int, _ y: Int) -> some View { drawn(phone, x, y, 340, 340, scale: 2) }
    func round(_ x: Int, _ y: Int) -> some View { drawn(phone, x, y + 20, 150, 150, scale: 150.0 / 96) }
    func bare(_ face: WidgetFace, _ size: CGSize, @ViewBuilder _ view: () -> some View) -> some View {
        Shown(name: "", size: size, face: face) { view() } ground: { CardGround(card: face.card) }
    }
    func row(
        _ name: String, _ day: WidgetFace, phone other: WidgetFace? = nil, _ w: (some View)?, _ l: (some View)?,
        _ s: (some View)?, _ c: (some View)?
    ) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(name).display(22).foregroundStyle(Color.ink)
            HStack(alignment: .top, spacing: 24) {
                pair("Medium, Body", w) { bare(day, medium.1) { BodyView(face: day) } }
                pair("Large, its cells", l) { top(other ?? day) }
                pair("Small", s) { bare(other ?? day, small.1) { SmallReadyView(face: other ?? day) } }
                pair("Lock Screen", c) { circle(other ?? day) }
            }
        }
    }
    save("beside-the-sheets") {
        row("A good day", done, wide(428), tall(5380), little(405, 11652), round(245, 14800))
        row("A morning with Load 4.2 (the wide sheet drew 1.8)", go, wide(960), tall(6304), little(42, 11652), round(74, 14800))
        row("A hard day", hard, phone: hardPhone, wide(1494), tall(7229), little(42, 12014), round(417, 14800))
        row("No aim yet", noAim, none, none, none, round(589, 14800))
        row("No score", noScore, wide(2026), none, none, round(589, 15088))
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
    let face: WidgetFace
    var dark = false
    var oneColour = false
    @ViewBuilder let content: Content
    @ViewBuilder let ground: Ground

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: 24)
        VStack(alignment: .leading, spacing: 8) {
            if !name.isEmpty { Text(name).font(Type.sans(14, .bold)).foregroundStyle(Color.ink).fixedSize() }
            alone(
                content
                    .frame(width: size.width, height: size.height)
                    .background { if oneColour { Color(hex: 0x3A4A6A) } else { ground } }
                    .clipShape(shape)
                    .containerShape(shape)
                    .environment(\.oneColour, oneColour)
                    .environment(\.card, face.card)
                    .environment(\.loadColour, face.loadColour)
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

/// A. Body.
private func a(_ name: String, _ face: WidgetFace, _ size: CGSize = medium.0, one: Bool = false) -> some View {
    Shown(name: name, size: size, face: face, oneColour: one) { BodyView(face: face) } ground: { CardGround(card: face.card) }
}
/// B. Body and food.
private func b(_ name: String, _ face: WidgetFace, _ size: CGSize = medium.0, one: Bool = false) -> some View {
    Shown(name: name, size: size, face: face, oneColour: one) { MediumView(face: face) } ground: { CardGround(card: face.card) }
}
private func l(_ name: String, _ face: WidgetFace, _ size: CGSize, dark: Bool = false, one: Bool = false) -> some View {
    Shown(name: name, size: size, face: face, dark: dark, oneColour: one) { LargeView(face: face) } ground: { LargeGround(card: face.card) }
}
private func r(_ name: String, _ face: WidgetFace, _ size: CGSize = small.0, one: Bool = false) -> some View {
    Shown(name: name, size: size, face: face, oneColour: one) { SmallReadyView(face: face) } ground: { CardGround(card: face.card) }
}
private func f(_ name: String, _ face: WidgetFace, _ size: CGSize = small.0, dark: Bool = false, one: Bool = false)
    -> some View
{
    Shown(name: name, size: size, face: face, dark: dark, oneColour: one) { SmallFoodView(face: face) } ground: { PaperGround() }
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
        // A. Body: the five days on the card a new install has, at real size, then the other cards and what can be missing.
        save("medium") {
            HStack(spacing: 24) { ForEach(days.prefix(3), id: \.0) { a($0.0, $0.1, medium.1) } }
            HStack(spacing: 24) { ForEach(days.suffix(2), id: \.0) { a($0.0, $0.1, medium.1) }; a("Rest, an aim from 0", rest, medium.1) }
            HStack(spacing: 24) { a("Soft light", on(.soft, done), medium.1); a("Sunshine", on(.sunshine, done), medium.1); a("Violet", on(.violet, done), medium.1) }
            HStack(spacing: 24) { a("Soft light, a hard day", on(.soft, hard), medium.1); a("Sunshine, under aim", on(.sunshine, go), medium.1); a("Violet, no score", on(.violet, noScore), medium.1) }
            HStack(spacing: 24) { a("Smallest", done); a("Smallest, widest numbers", wide); a("Smallest, rest, over", restOver) }
            HStack(spacing: 24) { a("Sleep and Load, no ATP", noATP); a("Old score", old); a("All but Sleep", noSleep) }
            HStack(spacing: 24) { a("All but Load", noLoad); a("No aim yet", noAim); a("No score", noScore) }
            HStack(spacing: 24) { a("Jade on Soft light", on(.soft, go, .jade)); a("Sunny on Sunshine", on(.sunshine, go, .sunny)); a("Turquoise on Violet", on(.violet, go, .turquoise)) }
        }
        // All 20 pairs of Load's colour and the card, on A. Body: Load inside its aim, then under it, where the pale
        // part shows. A row is a colour of Load and a column is a card.
        for (name, day) in [("twenty-pairs", done), ("twenty-pairs-under-the-aim", go)] {
            save(name) {
                ForEach(LoadColour.allCases, id: \.self) { load in
                    HStack(spacing: 24) {
                        ForEach(ScoreCard.allCases, id: \.self) { card in
                            a("\(load.name) on \(card.name)", on(card, day, load), medium.1)
                        }
                    }
                }
            }
        }
        save("medium-food") {
            HStack(spacing: 24) { b("B. Body and food", go); b("Over kcal, protein met", over); b("Nothing saved", nothing) }
            HStack(spacing: 24) { b("No targets", noTargets); b("Widest numbers", wide); b("Widest numbers, flexing", wideFlexed) }
            HStack(spacing: 24) { b("Ease off", ease); b("Rest", rest); b("Old score", old) }
            HStack(spacing: 24) { b("Soft light", on(.soft, go)); b("Sunshine", on(.sunshine, ease)); b("Violet", on(.violet, rest)) }
            HStack(alignment: .top, spacing: 24) { b("On a larger phone", done, medium.1); b("On a larger phone, a hard day", hard, medium.1) }
        }
        loads()
        live()
        beside()
        save("large") {
            HStack(alignment: .top, spacing: 24) { ForEach(days.prefix(3), id: \.0) { l($0.0, $0.1, large.1) } }
            HStack(alignment: .top, spacing: 24) { ForEach(days.suffix(2), id: \.0) { l($0.0, $0.1, large.1) }; l("In dark, rest", rest, large.1, dark: true) }
            HStack(alignment: .top, spacing: 24) { l("Soft light", on(.soft, done), large.1); l("Sunshine", on(.sunshine, hard), large.1); l("Violet", on(.violet, go), large.1) }
            HStack(alignment: .top, spacing: 24) { l("Smallest", ease, large.0); l("Smallest, widest numbers", wide, large.0); l("Smallest, old score", old, large.0); l("Smallest, no score, dark", none, large.0, dark: true) }
        }
        save("small-and-lock") {
            HStack(alignment: .top, spacing: 24) { r("A good day", done, small.1); r("A morning with Load 4.2", go, small.1); r("A hard day", hard, small.1); r("No aim yet", noAim, small.1); r("No score", noScore, small.1) }
            HStack(alignment: .top, spacing: 24) { r("Rest", rest, small.1); r("Soft light", on(.soft, done), small.1); r("Sunshine", on(.sunshine, done), small.1); r("Violet", on(.violet, hard), small.1) }
            HStack(spacing: 24) { r("Smallest", go); r("Ease off", ease); r("Rest", rest); r("Old score", old); r("No score yet", nothing); r("Show Body off", off); r("Widest", wide) }
            HStack(alignment: .top, spacing: 24) { f("Food left", go, small.1); f("In dark", go, small.1, dark: true); f("Over", over, small.1); f("Over, dark", over, small.1, dark: true) }
            HStack(spacing: 24) { f("Smallest", go); f("Over", over); f("Widest", wide); f("New day", old); f("No targets", nothing); f("Dark", go, dark: true) }
            HStack(spacing: 24) { lock("Go", go); lock("Ease off", ease); lock("Rest", rest); lock("Old score", old); lock("No score", none) }
            HStack(spacing: 24) { lock("Go, a larger phone", go, box: largeBox); lock("Ease off", ease, box: largeBox); lock("Old score", old, box: largeBox) }
        }
        save("one-colour") {
            HStack(spacing: 24) { ForEach(days.prefix(3), id: \.0) { a($0.0, $0.1, medium.1, one: true) } }
            HStack(spacing: 24) { ForEach(days.suffix(2), id: \.0) { a($0.0, $0.1, medium.1, one: true) }; a("Rest, an aim from 0", rest, medium.1, one: true) }
            HStack(spacing: 24) { b("Body and food", ease, one: true); a("Smallest, old score", old, one: true); a("Smallest, all but Load", noLoad, one: true) }
            HStack(alignment: .top, spacing: 24) { l("Large", done, large.0, one: true); r("ATP", rest, one: true); f("Food left", go, one: true); f("Over", over, one: true) }
        }
    }
}
