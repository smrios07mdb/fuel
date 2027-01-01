import Foundation

/// A colour of the three cells: red, green and blue in one number, as `0x8FB1FF`, and how solid it is.
public struct CellColour: Equatable, Hashable, Sendable {
    public let hex: UInt32
    /// From 0, see-through, to 1.
    public let opacity: Double

    public init(_ hex: UInt32, opacity: Double = 1) { (self.hex, self.opacity) = (hex, opacity) }

    public static let white = CellColour(0xFFFFFF)

    /// Red, green and blue, each from 0 to 255.
    public var parts: [Double] { [16, 8, 0].map { Double((hex >> $0) & 0xFF) } }

    /// As in the tables of `docs/three-cells.md`: "#8FB1FF".
    public var text: String { String(format: "#%06X", hex) }

    /// So many parts of this colour in 1, and the rest white. Load under its aim is 0.34 of its colour.
    public func mixedWithWhite(_ share: Double) -> CellColour {
        let mixed = parts.map { UInt32((255 * (1 - share) + $0 * share).rounded()) }
        return CellColour(mixed[0] << 16 | mixed[1] << 8 | mixed[2])
    }

    private var linear: [Double] {
        parts.map { $0 / 255 }.map { $0 <= 0.04045 ? $0 / 12.92 : pow(($0 + 0.055) / 1.055, 2.4) }
    }

    private var light: Double { zip([0.2126, 0.7152, 0.0722], linear).map(*).reduce(0, +) }

    /// How well one reads on the other, from 1 to 21. Text needs 4.5 and a line 3.
    public func contrast(with other: CellColour) -> Double {
        let (low, high) = (min(light, other.light), max(light, other.light))
        return (high + 0.05) / (low + 0.05)
    }

    /// How far two colours are from each other, in CIE Lab. Lime and red are 125 apart, Sleep's blue and its pale 27.
    public func apart(from other: CellColour) -> Double {
        func lab(_ colour: CellColour) -> [Double] {
            let c = colour.linear
            let x = (0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.9505
            let y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
            let z = (0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.089
            func f(_ t: Double) -> Double { t > 0.008856 ? cbrt(t) : 7.787 * t + 16 / 116 }
            return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
        }
        return sqrt(zip(lab(self), lab(other)).map { ($0 - $1) * ($0 - $1) }.reduce(0, +))
    }
}

/// Every colour of the three cells, in one place: the three tables of `docs/three-cells.md`, "Every colour, in one
/// place". The finish is plain: one flat colour inside the line. A new pick changes only a value here.
public enum CellLook {
    /// The eyes, the number, the barbell and the four lines, on every cell colour and every card.
    public static let ink = CellColour(0x14102B)
    /// The line of a cell on Night blue, and the thin edge of a cell near the Violet card.
    public static let lightLine = CellColour(0xF1ECFF)
    /// Sleep from its good step up.
    public static let sleepBlue = CellColour(0x8FB1FF)
    /// Tor on Go.
    public static let lime = CellColour(0xC6F432)
    /// Medium is half full, in the good colour: Sleep between its two steps and Tor on Ease off are pale above
    /// `halfFrom`, and blue or lime from there down.
    public static let sleepBluePale = CellColour(0xC9D9FF)
    public static let limePale = CellColour(0xECFBB9)
    /// Where the colour of a medium cell starts, in the box of 56: between the eyes and the number.
    public static let halfFrom = 23.0
    /// Bad: Sleep under its medium step, Tor on Rest, Load over its aim.
    public static let red = CellColour(0xFF3B52)
    /// Load with no aim.
    public static let lilac = CellColour(0xB5A1FF)
    /// An old score: the body, then its line and its number. No score on a dark ground has the same body and line.
    /// The page's `muted`: the number of an old live number on a white Tor.
    public static let muted = CellColour(0x4A4563)
    public static let dimBody = CellColour(0x1B1638)
    public static let dimLine = CellColour(0x8C84B8)
    /// The two dashes of no score on a dark ground.
    public static let dimDashes = CellColour(0xC3BCE0)

    /// The part of Load's colour in the pale tint that is not filled yet under the aim. The rest is white.
    public static let paleShare = 0.34
    /// A cell under this far from the Violet card, in CIE Lab, gets the light edge. It is 1 px wide at every size.
    public static let edgeNear = 90.0
    public static let edgeWidth = 1.0
    /// What a number needs on its colour, and a line on its ground.
    public static let reads = 4.5
    public static let seen = 3.0

    /// Tor's colour in each band. Ease off has the colour of Go, and half of it: tell them apart by the band.
    public static func colour(_ band: BodyFace.Band) -> CellColour {
        switch band {
        case .go, .easeOff: lime
        case .rest: red
        }
    }

    /// What is above `halfFrom` of Tor. Nil where he is all one colour.
    public static func pale(_ band: BodyFace.Band) -> CellColour? { band == .easeOff ? limePale : nil }
}

/// Load's colour, a choice in Settings. It changes the Load cell inside and under its aim, and the aim on Load's bar.
/// Red over the aim and lilac with no aim stay, whatever the choice.
public enum LoadColour: String, CaseIterable, Codable, Sendable {
    case grape, jade, spring, sunny, turquoise

    /// What a new install has.
    public static let first = LoadColour.grape

    /// The choice as it was saved. Nothing saved, or a word this version does not know, is the first one.
    public init(saved: String?) { self = saved.flatMap(LoadColour.init(rawValue:)) ?? .first }

    public var name: String {
        switch self {
        case .grape: "Grape"
        case .jade: "Jade"
        case .spring: "Spring green"
        case .sunny: "Sunny"
        case .turquoise: "Turquoise"
        }
    }

    /// Inside the aim, the fill under it, and the aim on Load's bar.
    public var colour: CellColour {
        switch self {
        case .grape: CellColour(0xBC5CFF)
        case .jade: CellColour(0x00B894)
        case .spring: CellColour(0x3EE06A)
        case .sunny: CellColour(0xFFD93D)
        case .turquoise: CellColour(0x22D3EE)
        }
    }

    /// What is not filled yet under the aim.
    public var pale: CellColour { colour.mixedWithWhite(CellLook.paleShare) }
}

/// The card, a choice in Settings: the ground of Today's scores card and of the iPhone widgets, with their text, their
/// lines and their bars. The watch has no card.
public enum ScoreCard: String, CaseIterable, Codable, Sendable {
    case night, soft, sunshine, violet

    /// What a new install has.
    public static let first = ScoreCard.night

    /// The choice as it was saved. Nothing saved, or a word this version does not know, is the first one.
    public init(saved: String?) { self = saved.flatMap(ScoreCard.init(rawValue:)) ?? .first }

    public var name: String {
        switch self {
        case .night: "Night blue"
        case .soft: "Soft light"
        case .sunshine: "Sunshine"
        case .violet: "Violet"
        }
    }

    public var ground: CellColour {
        switch self {
        case .night: CellColour(0x141B4D)
        case .soft: CellColour(0xF3EEFF)
        case .sunshine: CellColour(0xFFE680)
        case .violet: CellColour(0x5B2EFF)
        }
    }

    /// Only Night blue is dark: there a cell's line is light, and no score is drawn as on Black.
    public var dark: Bool { self == .night }

    /// What is written on it.
    public var text: CellColour {
        switch self {
        case .night, .violet: .white
        case .soft, .sunshine: CellLook.ink
        }
    }

    /// The card's own border.
    public var edge: CellColour { self == .night ? CellColour(0x4B4180) : CellLook.ink }

    /// The line of a cell, of Tor's arms and of a bar.
    public var line: CellColour { dark ? CellLook.lightLine : CellLook.ink }

    /// The empty part of a bar. Nil on Night blue, where the card shows through.
    public var track: CellColour? { dark ? nil : .white }

    /// The line at the two ends of the aim on Load's bar, and where Sleep's fill ends, 1 px wide. Nil on Night blue,
    /// where each colour stands on the card itself.
    public var aimEdge: CellColour? { dark ? nil : CellLook.ink }

    /// The dotted line and the faint cell insides of a widget.
    public var faint: CellColour {
        switch self {
        case .night: CellColour(0xF1ECFF, opacity: 0.3)
        case .soft: CellColour(0x5B2EFF, opacity: 0.38)
        case .sunshine: CellColour(0x14102B, opacity: 0.3)
        case .violet: CellColour(0xFFFFFF, opacity: 0.6)
        }
    }

    /// The thin light edge outside the ink line of a cell of this colour: only on Violet, round a cell that is near the
    /// card. Round the body only, never the nightcap, the arms or the barbell.
    public func lightEdge(round colour: CellColour) -> CellColour? {
        self == .violet && colour.apart(from: ground) < CellLook.edgeNear ? CellLook.lightLine : nil
    }
}

/// What a cell stands on.
public enum CellGround: Equatable, Hashable, Sendable {
    /// Today's scores card and the iPhone widgets.
    case card(ScoreCard)
    /// The watch's two looks. A watch face is as Black.
    case light, black
    /// One colour: a tinted or clear Home Screen, the Lock Screen and a tinted watch face. Only how solid white is
    /// counts there, and neither choice shows.
    case tint

    /// An old score and no score look the same on these.
    var dark: Bool {
        switch self {
        case .card(let card): card.dark
        case .black: true
        case .light, .tint: false
        }
    }
}

/// The colours one cell is drawn in, on one ground.
public struct CellPaint: Equatable, Sendable {
    /// The body. Under its aim, Load has it from the foot up to the fill only, and a medium Sleep or Tor has it from
    /// `CellLook.halfFrom` down.
    public let body: CellColour
    /// What is above that height: not filled yet of Load, and the pale half of a medium cell. It must not be drawn
    /// under the filled part as well. In one colour both are see-through, and the two together would be more solid
    /// than the body is inside the aim.
    public let pale: CellColour
    /// The line round the body. Nil on Black and in one colour.
    public let line: CellColour?
    /// No score: the line is dashed, 4 on and 4 off.
    public let dashed: Bool
    /// The light edge outside the line, on Violet. Nil elsewhere.
    public let edge: CellColour?
    /// The eyes, the number, the sparks and Load's four lines.
    public let ink: CellColour
    /// Sleep's nightcap, and its own line. The cap is white, so its line stays ink on Night blue.
    public let cap: CellColour
    public let capLine: CellColour?
    /// The barbell, and the darker line under it where it crosses the body: on Black and in one colour.
    public let bar: CellColour
    public let barCase: CellColour?
    /// Each fist of Load, and the line round it. The fist has the body's colour, and is white in one colour.
    public let fist: CellColour
    public let fistLine: CellColour

    /// A score of today, in its colour.
    public init(_ colour: CellColour, pale: CellColour? = nil, on ground: CellGround) {
        let ink = CellLook.ink
        switch ground {
        case .tint:
            self = Self.oneColour(solid: 0.36, pale: 0.16, cap: 0.9)
        case .black:
            (body, self.pale, line, dashed, edge, self.ink) = (colour, pale ?? colour, nil, false, nil, ink)
            (cap, capLine, bar, barCase, fist, fistLine) = (.white, nil, .white, ink, colour, ink)
        case .light:
            (body, self.pale, line, dashed, edge, self.ink) = (colour, pale ?? colour, ink, false, nil, ink)
            (cap, capLine, bar, barCase, fist, fistLine) = (.white, ink, ink, nil, colour, ink)
        case .card(let card):
            (body, self.pale, line, dashed, self.ink) = (colour, pale ?? colour, card.line, false, ink)
            edge = card.lightEdge(round: colour)
            (cap, capLine, bar, barCase, fist, fistLine) = (.white, ink, ink, nil, colour, card.line)
        }
    }

    /// An old score: the same on every card and for every choice.
    public static func old(on ground: CellGround) -> CellPaint {
        if ground == .tint { return oneColour(solid: 0.22, pale: 0.22, cap: 0.5) }
        let (fill, line) = (CellLook.dimBody, CellLook.dimLine)
        return CellPaint(
            body: fill, pale: fill, line: line, dashed: false, edge: nil, ink: line, cap: fill, capLine: line,
            bar: line, barCase: nil, fist: fill, fistLine: line)
    }

    /// A live number too old to say its range, on a widget's card: Tor loses his colour, as on Today. The dim body on a
    /// dark ground, and white with an ink line on a light one.
    public static func aged(on ground: CellGround) -> CellPaint {
        if ground.dark || ground == .tint { return old(on: ground) }
        let (fill, line, ink) = (CellColour.white, CellLook.ink, CellLook.muted)
        return CellPaint(
            body: fill, pale: fill, line: line, dashed: false, edge: nil, ink: ink, cap: fill, capLine: line, bar: ink,
            barCase: nil, fist: fill, fistLine: line)
    }

    /// No score: white with a dashed ink line on a light ground, and the dim body on a dark one.
    public static func noScore(on ground: CellGround) -> CellPaint {
        if ground == .tint { return oneColour(solid: 0.22, pale: 0.22, cap: 0.5) }
        let (fill, line, ink) =
            ground.dark
            ? (CellLook.dimBody, CellLook.dimLine, CellLook.dimDashes) : (.white, CellLook.ink, CellLook.ink)
        return CellPaint(
            body: fill, pale: fill, line: line, dashed: true, edge: nil, ink: ink, cap: fill, capLine: line, bar: ink,
            barCase: nil, fist: fill, fistLine: line)
    }

    /// The body is the one colour at `solid`, flat, and the rest white.
    private static func oneColour(solid: Double, pale: Double, cap: Double) -> CellPaint {
        func white(_ opacity: Double) -> CellColour { CellColour(0xFFFFFF, opacity: opacity) }
        return CellPaint(
            body: white(solid), pale: white(pale), line: nil, dashed: false, edge: nil, ink: .white, cap: white(cap),
            capLine: nil, bar: white(0.92), barCase: CellColour(0, opacity: 0.5), fist: .white,
            fistLine: CellColour(0, opacity: 0.55))
    }

    private init(
        body: CellColour, pale: CellColour, line: CellColour?, dashed: Bool, edge: CellColour?, ink: CellColour,
        cap: CellColour, capLine: CellColour?, bar: CellColour, barCase: CellColour?, fist: CellColour,
        fistLine: CellColour
    ) {
        (self.body, self.pale, self.line, self.dashed, self.edge, self.ink) = (body, pale, line, dashed, edge, ink)
        (self.cap, self.capLine, self.bar, self.barCase) = (cap, capLine, bar, barCase)
        (self.fist, self.fistLine) = (fist, fistLine)
    }
}

/// What the three cells share in their box of 56. All of it is Tor's.
public enum CellBox {
    public static let box = 56.0
    /// Every body stands from 2 to 54, as Tor does.
    public static let head = 2.0
    public static let foot = 54.0
    /// The two eyes, and their height.
    public static let eyes = [21.5, 34.5]
    public static let eyeHeight = 14.5
    /// The number's baseline.
    public static let baseline = 40.0
    /// The size of Sleep's and Tor's number. Three characters are 0.8 of it.
    public static let numberSize = 22.0

    /// A round part of a drawing.
    public struct Round: Equatable, Sendable {
        public let centre: Tor.Point
        public let radius: Double
    }

    /// The line under a tired eye, as corners: from `half` left of `x` at the height `y`, dipping, to `half` right.
    static func bag(x: Double, y: Double, half: Double) -> [Tor.Point] {
        let (from, dip, to) = (Tor.Point(x: x - half, y: y), Tor.Point(x: x, y: y + 2), Tor.Point(x: x + half, y: y))
        return (0...8).map { i in
            let t = Double(i) / 8
            let u = 1 - t
            return Tor.Point(
                x: u * u * from.x + 2 * u * t * dip.x + t * t * to.x, y: u * u * from.y + 2 * u * t * dip.y + t * t * to.y)
        }
    }

    /// One curve with two handles, as a line of `steps` pieces. Without the point it starts at.
    static func curve(
        _ a: Tor.Point, _ b: Tor.Point, _ c: Tor.Point, _ d: Tor.Point, steps: Int = 16
    ) -> [Tor.Point] {
        (1...steps).map { i in
            let t = Double(i) / Double(steps)
            let u = 1 - t
            let k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]
            return Tor.Point(
                x: k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x,
                y: k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y)
        }
    }
}
