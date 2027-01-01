// The watch face pictures in built/: the parts of Today's readings as built, on a face like Sergio's, and each round
// part large. Every number is made up. face.sh beside this file runs it.

import AppKit
import SwiftUI

@testable import FuelCore

let lime = Color.lime
let sheetGround = Color(hex: 0xEDE6FB)
let now = Date()
let today = Day.name(now)

// MARK: The made-up numbers

func number(_ id: String, _ value: Double?, _ diff: Double? = nil, _ tone: String? = nil, usual: Double? = 1)
    -> BodyScreen.Number
{ BodyScreen.Number(id: id, value: value, usual: usual, diff: diff, tone: tone) }

var numbers: [BodyScreen.Number] {
    var vo2 = number("vo2max", 46.2, 0.4, "good")
    vo2.measured = Day.name(now.addingTimeInterval(-19 * 86_400))
    return [
        number("hrv", 62, 4, "good"), number("resting", 51, -2, "good"), number("breathing", 14.6, 0.8, "look"),
        number("steps", 6240, 410, "good"), number("onTime", 86, -5, "look"), number("burn", 1480, -60),
        number("wrist", 35.8, 0.1), vo2, number("weight", 82.5, -0.4), number("asleep", 25_920, -1440, "look"),
    ]
}

func pack(
    _ list: [BodyScreen.Number] = numbers, chosen: [String] = ["hrv", "resting"], day: String = today,
    counted: Date = now.addingTimeInterval(-300), off: Bool? = nil
) -> Pack {
    let page = URL(fileURLWithPath: "apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json")
    var pack = try! JSONDecoder().decode(Pack.self, from: Data(contentsOf: page))
    var body = PackBody(day: day)
    (body.numbers, body.counted, body.off) = (list, counted.timeIntervalSince1970 * 1000, off)
    (pack.body, pack.chosen, pack.unit) = (body, chosen, "lb")
    return pack
}

let weighed = Pack.Weight(day: today, kg: 82.5)

func item(_ id: String, _ pack: Pack = pack(), weight: Pack.Weight? = weighed) -> ReadingFace.Item {
    ReadingFace.item(id, pack, weight: weight, at: now)
}

func wide(_ pack: Pack = pack(), weight: Pack.Weight? = weighed) -> ReadingFace.Wide {
    ReadingFace.wide(pack, weight: weight, at: now)
}

// MARK: A face

enum Place { case reading(String), atp, other }

/// ATP as it is on his face now, drawn by its own part.
@MainActor func atp(_ ground: FaceGround) -> some View {
    var body = PackBody(day: today)
    body.ready = .init(day: today, value: 72, band: "Go")
    return TorPart(
        tor: Tor(BodyFace(body, at: now)), full: ground != .tint, ground: ground == .light ? .card : .black)
}

/// 211 by 257 points, with six round places and one wide one. The grey shapes are other apps' parts.
struct Face: View {
    static let spots: [CGPoint] = [
        CGPoint(x: 51, y: 53), CGPoint(x: 105, y: 45), CGPoint(x: 159, y: 53), CGPoint(x: 51, y: 211),
        CGPoint(x: 105, y: 219), CGPoint(x: 159, y: 211),
    ]
    let places: [Place]
    let middle: ReadingFace.Wide
    let ground: FaceGround

    var body: some View {
        let other = ground == .light ? Color(hex: 0xDCD7CC) : Color(hex: 0x2A2A2E)
        ZStack(alignment: .topLeading) {
            ground == .light ? Color(hex: 0xFBF7FF) : Color.black
            // The system's own time.
            (Text("10:09").foregroundStyle(ground.text) + Text(":30").foregroundStyle(Color(hex: 0x2F8CFF)))
                .font(Type.sans(47, .medium)).kerning(-1.4)
                .frame(width: 211, height: 52).offset(y: 80)
            ForEach(Array(places.enumerated()), id: \.offset) { index, place in
                Group {
                    switch place {
                    case .reading(let id): RoundReading(item: item(id), ground: ground)
                    case .atp: atp(ground)
                    case .other: Circle().fill(other)
                    }
                }
                .frame(width: 40, height: 40)
                .position(Self.spots[index])
            }
            WideReadings(wide: middle, ground: ground)
                .frame(width: 160, height: 46)
                .offset(x: 26, y: 136)
        }
        .frame(width: 211, height: 257)
        .clipShape(RoundedRectangle(cornerRadius: 52, style: .continuous))
    }
}

// MARK: The sheets

@MainActor func save(_ view: some View, _ name: String, _ out: URL) {
    let renderer = ImageRenderer(
        content: view.padding(24).background(sheetGround).foregroundStyle(Color.ink)
            .environment(\.colorScheme, .light))
    renderer.scale = 2
    let bitmap = NSBitmapImageRep(cgImage: renderer.cgImage!)
    try! bitmap.representation(using: .png, properties: [:])!.write(to: out.appending(path: "\(name).png"))
    print(name, bitmap.pixelsWide, bitmap.pixelsHigh)
}

func caption(_ title: String, _ words: String = "", width: CGFloat) -> some View {
    VStack(alignment: .leading, spacing: 1) {
        Text(title).font(Type.sans(14, .bold))
        if !words.isEmpty { Text(words).font(Type.sans(12)).foregroundStyle(Color(hex: 0x4A4563)) }
    }
    .frame(width: width, alignment: .leading)
    .fixedSize(horizontal: false, vertical: true)
}

func heading(_ words: String) -> some View { Text(words).display(20).padding(.top, 10) }

@MainActor func faces() -> some View {
    let five: [Place] = [.reading("breathing"), .reading("steps"), .reading("burn"), .other, .other, .atp]
    let eight = ["breathing", "onTime", "steps", "burn", "asleep", "wrist"].map { Place.reading($0) }
    let shots: [(String, String, [Place], FaceGround)] = [
        ("Five numbers and ATP", "Two in the wide place, three round", five, .dark),
        ("Eight numbers", "Every place given to mTOR", eight, .dark),
        ("On a light face", "Arrows turn ink", five, .light),
        ("On a face of one colour", "Apple takes the colours", five, .tint),
    ]
    /// The wide part at 2.5 times, as it is on a face and as the card in the Smart Stack.
    func big(_ title: String, _ content: ReadingFace.Wide, _ ground: FaceGround = .dark) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            caption(title, width: 400)
            WideReadings(wide: content, ground: ground)
                .frame(width: 160, height: 46)
                .scaleEffect(2.5)
                .frame(width: 420, height: 140)
                .background(ground == .light ? Color(hex: 0xFBF7FF) : .black, in: RoundedRectangle(cornerRadius: 24))
        }
    }
    let late = now.addingTimeInterval(-2.4 * 3600)
    let yesterday = Day.name(now.addingTimeInterval(-86_400))
    return VStack(alignment: .leading, spacing: 14) {
        Text("The numbers on your watch face, as built").display(26)
        Text("Drawn on a Mac from the parts’ own views. Made-up numbers. The grey shapes are other apps’ places.")
            .font(Type.sans(14))
        HStack(alignment: .top, spacing: 16) {
            ForEach(Array(shots.enumerated()), id: \.offset) { _, shot in
                VStack(alignment: .leading, spacing: 8) {
                    caption(shot.0, shot.1, width: 211)
                    Face(places: shot.2, middle: wide(), ground: shot.3)
                }
            }
        }
        heading("The wide part, also the Smart Stack card")
        HStack(spacing: 16) {
            big("Today", wide())
            big("Steps and burn", wide(pack(chosen: ["steps", "burn"])))
            big("Counted over an hour ago", wide(pack(chosen: ["steps", "burn"], counted: late)))
        }
        HStack(spacing: 16) {
            big("Nothing new today: VO2 max still counts", wide(pack(chosen: ["asleep", "vo2max"], day: yesterday), weight: nil))
            big("No usual yet, and no weight today", wide(pack([number("hrv", 62, usual: nil)], chosen: ["hrv", "weight"]), weight: nil))
            big("The longest words", wide(pack([number("wrist", 35.8, -0.2), number("asleep", 25_920, -4500, "look")], chosen: ["wrist", "asleep"])))
        }
        HStack(spacing: 16) {
            big("None ticked in Edit", wide(pack(chosen: [])))
            big("Apple Health not connected", wide(pack(off: true)))
            big("Nothing from the iPhone yet", ReadingFace.wide(nil, weight: nil, at: now))
        }
        HStack(spacing: 16) {
            big("Counted over an hour ago, light face", wide(pack(chosen: ["steps", "burn"], counted: late)), .light)
            big("Nothing new today, light face", wide(pack(chosen: ["hrv", "resting"], day: yesterday)), .light)
        }
    }
}

@MainActor func rounds() -> some View {
    func one(_ content: ReadingFace.Item, _ ground: FaceGround, _ side: CGFloat) -> some View {
        RoundReading(item: content, ground: ground)
            .frame(width: side, height: side)
            .padding(side / 10)
            .background(ground == .light ? Color(hex: 0xFBF7FF) : Color.black, in: RoundedRectangle(cornerRadius: side / 5))
    }
    func large(_ title: String, _ content: ReadingFace.Item, _ ground: FaceGround = .dark, words: String = "") -> some View {
        VStack(alignment: .leading, spacing: 5) {
            one(content, ground, 120)
            caption(title, words, width: 144)
        }
    }
    let ids = ReadingFace.ids
    func grid(_ ground: FaceGround) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            ForEach([0, 5], id: \.self) { start in
                HStack(alignment: .top, spacing: 12) {
                    ForEach(ids[start..<start + 5], id: \.self) { large(ReadingFace.name($0), item($0), ground) }
                }
            }
        }
    }
    let first = pack([number("resting", 51, usual: nil)])
    let old = pack(day: Day.name(now.addingTimeInterval(-86_400)))
    let late = pack(counted: now.addingTimeInterval(-2.4 * 3600))
    return VStack(alignment: .leading, spacing: 12) {
        Text("The round part, one for each number").display(26)
        Text("Drawn on a Mac from the part’s own view, three times its size in the face pictures. Made-up numbers.")
            .font(Type.sans(14))
        heading("On a dark face")
        grid(.dark)
        heading("On a light face")
        grid(.light)
        heading("On a face of one colour")
        grid(.tint)
        heading("At the size in the face pictures, 40 points")
        ForEach(Array([FaceGround.dark, .light, .tint].enumerated()), id: \.offset) { _, ground in
            HStack(spacing: 6) { ForEach(ids, id: \.self) { one(item($0), ground, 40) } }
        }
        heading("Missing, old and not fresh")
        HStack(alignment: .top, spacing: 12) {
            large("No number", item("weight", weight: nil), words: "two dashes")
            large("Nothing new today", item("hrv", old), words: "dim, no arrow")
            large("Counted over an hour ago", item("steps", late), words: "dim, no arrow")
            large("VO2 max, days old", item("vo2max", old), words: "full, with its arrow")
            large("No usual yet", item("resting", first), words: "no arrow")
        }
        HStack(alignment: .top, spacing: 12) {
            large("No number", item("weight", weight: nil), .light)
            large("Nothing new today", item("hrv", old), .light)
            large("Counted over an hour ago", item("steps", late), .light)
            large("VO2 max, days old", item("vo2max", old), .light)
            large("No usual yet", item("resting", first), .light)
        }
    }
}

@main struct Draw {
    @MainActor static func main() {
        let out = URL(fileURLWithPath: CommandLine.arguments[1])
        _ = NSApplication.shared
        let fonts = URL(fileURLWithPath: "fonts")
        for file in (try? FileManager.default.contentsOfDirectory(at: fonts, includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        save(faces(), "3-watch-face", out)
        save(rounds(), "4-round-parts", out)
    }
}
