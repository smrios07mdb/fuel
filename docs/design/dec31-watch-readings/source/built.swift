// The built screens in built/: the watch's Body page with its list, in the states of part 2. Every number is made up.
// built.sh beside this file puts the stand-ins of watch.swift above this code and runs it.

// MARK: The built screens

nonisolated(unsafe) var out = URL(fileURLWithPath: ".")
let wide: CGFloat = 211, high: CGFloat = 257, corner: CGFloat = 52
let lbPerKg = 2.204_622_621_8

@MainActor func render(_ view: some View, _ size: CGSize) -> NSBitmapImageRep {
    let host = NSHostingView(rootView: view)
    host.frame = CGRect(origin: .zero, size: size)
    let window = NSWindow(contentRect: host.frame, styleMask: [.borderless], backing: .buffered, defer: false)
    window.contentView = host
    window.backgroundColor = .clear
    host.layoutSubtreeIfNeeded()
    RunLoop.main.run(until: Date().addingTimeInterval(0.25))
    host.layoutSubtreeIfNeeded()
    let bitmap = NSBitmapImageRep(
        bitmapDataPlanes: nil, pixelsWide: Int(size.width * 2), pixelsHigh: Int(size.height * 2), bitsPerSample: 8,
        samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    bitmap.size = host.bounds.size
    host.cacheDisplay(in: host.bounds, to: bitmap)
    return bitmap
}

struct Shot {
    let title: String
    let image: NSImage
    let size: CGSize
}

@MainActor func shot(_ title: String, _ model: WatchModel, look: Look, height: CGFloat = 257) -> Shot {
    let whole = ZStack(alignment: .top) {
        look.ground
        BodyPage(model: model, shown: true) {}.frame(width: wide, height: height, alignment: .top)
        if height == high { PageDots(count: WatchPage.allCases.count, current: 0) }
        if look == .light { Clock().environment(\.look, .light) } else {
            Text("9:41").label(10, medium: true).foregroundStyle(look.text)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                .padding(.top, 13).padding(.trailing, 21)
        }
    }
    .frame(width: wide, height: height)
    .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
    .environment(\.look, look)
    let size = CGSize(width: wide, height: height)
    let image = NSImage(size: size)
    image.addRepresentation(render(whole, size))
    return Shot(title: title, image: image, size: size)
}

@MainActor func sheet(_ name: String, _ title: String, _ rows: [[Shot]]) {
    let view = VStack(alignment: .leading, spacing: 22) {
        Text(title).display(22)
        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
            HStack(alignment: .top, spacing: 18) {
                ForEach(Array(row.enumerated()), id: \.offset) { _, one in
                    VStack(alignment: .leading, spacing: 6) {
                        Text(one.title).font(Type.sans(14, .bold)).frame(width: wide, height: 36, alignment: .bottomLeading)
                        Image(nsImage: one.image).resizable().frame(width: one.size.width, height: one.size.height)
                    }
                }
            }
        }
    }
    .foregroundStyle(Color.ink)
    .padding(24)
    let width = rows.map { CGFloat($0.count) * (wide + 18) - 18 }.max()! + 48
    let height = rows.map { $0.map(\.size.height).max()! + 42 + 22 }.reduce(0, +) + 48 + 30
    let whole = view.frame(width: width, height: height, alignment: .topLeading).background(Color(hex: 0xEDE6FB))
        .environment(\.colorScheme, .light)
    let bitmap = render(whole, CGSize(width: width, height: height))
    try! bitmap.representation(using: .png, properties: [:])!.write(to: out.appending(path: "\(name).png"))
    print(name, Int(width), Int(height))
}

@MainActor func watch(_ pack: Data?) -> WatchModel {
    let folder = FileManager.default.temporaryDirectory.appending(path: "mtor-built-\(UUID().uuidString)")
    try! FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let model = WatchModel(folder: folder, pack: pack)
    model.hrv = [(5.0, 58.0), (3, 66), (1, 63)].map { HRVReading(at: Date().addingTimeInterval(-$0.0 * 3600), ms: $0.1) }
    return model
}

@main struct Draw {
    static let ten = ["hrv", "resting", "breathing", "onTime", "steps", "burn", "asleep", "weight", "wrist", "vo2max"]
    static let six = ["hrv", "resting", "breathing", "onTime", "steps", "burn"]

    static func n(_ id: String, _ value: Double?, _ diff: Double? = nil, _ tone: String? = nil, usual: Double? = 1)
        -> BodyScreen.Number
    { BodyScreen.Number(id: id, value: value, usual: usual, diff: diff, tone: tone) }

    static var numbers: [BodyScreen.Number] {
        var vo2 = n("vo2max", 46.2, 0.4, "good")
        vo2.measured = Day.name(Date().addingTimeInterval(-19 * 86_400))
        return [
            n("hrv", 62, 4, "good"), n("resting", 51, -2, "good"), n("breathing", 14.6, 0.8, "look"),
            n("steps", 6240, 410, "good"), n("onTime", 86, -5, "look"), n("burn", 1480, -60), n("wrist", 35.8, 0.1),
            vo2, n("weight", nil), n("asleep", 25_920, -1440, "look"),
        ]
    }

    @MainActor static func main() throws {
        out = URL(fileURLWithPath: CommandLine.arguments[1])
        let page = try Data(contentsOf: URL(fileURLWithPath: "apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json"))
        _ = NSApplication.shared
        let fonts = URL(fileURLWithPath: "fonts")
        for file in (try? FileManager.default.contentsOfDirectory(at: fonts, includingPropertiesForKeys: nil)) ?? []
        where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
        let rules = try JSONDecoder().decode(
            ScoreSettings.self,
            from: Data(contentsOf: URL(fileURLWithPath: "apple/FuelCore/Sources/FuelCore/scores.json")))
        let today = Day.name(.now), before = Day.name(Date().addingTimeInterval(-86_400))
        let ago = { (hours: Double) in Date().addingTimeInterval(-hours * 3600).timeIntervalSince1970 * 1000 }

        func pack(_ body: PackBody?, chosen: [String]?, weight: Pack.Weight? = nil) -> Data {
            var pack = try! JSONDecoder().decode(Pack.self, from: page)
            (pack.body, pack.chosen) = (body, chosen)
            pack.weight = weight ?? Pack.Weight(day: Day.name(Date().addingTimeInterval(-3 * 86_400)), kg: 82.5)
            return try! JSONEncoder().encode(pack)
        }
        func body(_ day: String, _ numbers: [BodyScreen.Number]? = Draw.numbers, counted: Double? = nil) -> PackBody {
            var body = PackBody(day: day)
            body.sleep = PackBody.Score(day: day, value: 84)
            body.ready = PackBody.Ready(day: day, value: 72, band: "Go", from: 11.5, to: 14.5, trend: "level")
            body.load = PackBody.Score(day: day, value: 12.6)
            body.loadTop = 21
            body.resting = PackBody.Resting(day: day, value: 51)
            body.rmssd = PackBody.Usual(mean: 60, low: 48, high: 72)
            (body.numbers, body.counted) = (numbers, counted ?? ago(0.1))
            return body
        }
        func byDay(_ look: Look, warned: Bool, chosen: [String] = Draw.six) -> WatchModel {
            var scores = body(today)
            var usuals = PackBody.Live()
            usuals.wake = ago(1)
            (usuals.sleep, usuals.recentSleep, usuals.load, usuals.recentLoad) = (80, 80, 10, 10)
            scores.live = usuals
            if warned { scores.warnings = [BodyScores.Warning(id: "wrist", diff: 0.8)] }
            let model = watch(pack(scores, chosen: chosen))
            model.ready = LiveReady(scores, nil, now: .now, settings: rules, calendar: .current)
            model.why = LiveWhy.Line(words: "Weights saved. 7 spent", spoken: "Weights saved. 7 points spent")
            return model
        }

        var day: [[Shot]] = []
        for (look, name) in [(Look.light, "Light"), (Look.black, "Black")] {
            day.append([
                shot("\(name): before the live ATP", watch(pack(body(today), chosen: six)), look: look),
                shot("By day, as it opens", byDay(look, warned: false), look: look),
                shot("By day, with a warning", byDay(look, warned: true), look: look),
                shot("All ten, by day", byDay(look, warned: false, chosen: ten), look: look, height: 940),
            ])
        }
        sheet("1-main-screen", "Numbers first. Built screens, made-up numbers.", day)

        var states: [[Shot]] = []
        for (look, name) in [(Look.light, "Light"), (Look.black, "Black")] {
            var resting = n("resting", 54, 1, "look")
            resting.daily = true
            let late = numbers.map { $0.id == "resting" ? resting : $0 }
            let waiting = watch(pack(
                body(today, late, counted: ago(2.4)), chosen: ["resting", "steps", "burn", "weight", "vo2max"]))
            _ = waiting.log(Entry.weight(tenths: 1814, unit: "lb"))
            let old = body(before, counted: ago(26))
            let oldWeight = watch(pack(old, chosen: ["asleep", "weight", "wrist"]))
            _ = oldWeight.log(Entry.weight(tenths: 1814, unit: "lb"))
            let first = [n("hrv", 62, usual: nil), n("resting", 51, usual: nil), n("onTime", 86, usual: nil)]
            states.append([
                shot("\(name): late steps, weight just logged", waiting, look: look, height: 620),
                shot("Nothing new today", watch(pack(old, chosen: six)), look: look, height: 660),
                shot("Weight logged, rest old", oldWeight, look: look, height: 480),
                shot("The first weeks", watch(pack(body(today, first), chosen: ["hrv", "resting", "onTime"])), look: look, height: 360),
            ])
            states.append([
                shot("\(name): none chosen in Edit", watch(pack(body(today), chosen: [])), look: look, height: 330),
                shot(
                    "Too wide for one line",
                    watch(pack(
                        body(today, [n("steps", 16_240, 10_410, "good"), n("burn", 2480, 1060)]),
                        chosen: ["steps", "burn"])), look: look, height: 330),
                shot("An older iPhone app", watch(pack(body(today, nil), chosen: nil)), look: look, height: 330),
                shot("No sync yet", watch(nil), look: look),
            ])
        }
        sheet("2-states", "Missing, old or not here yet. Built screens, made-up numbers.", states)
    }
}
