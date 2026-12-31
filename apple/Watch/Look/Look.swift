import FuelCore
import SwiftUI

/// The two looks of `docs/watch-look.md`, picked on the Settings screen and kept on the watch. Views read it
/// with `@Environment(\.look)`.
enum Look: String, CaseIterable {
    case black, light

    static let key = "look"

    var name: String { self == .black ? "Black" : "Light" }
    var ground: Color { self == .black ? Color(hex: 0x000000) : Color(hex: 0xFBF7FF) }
    var card: Color { self == .black ? Color(hex: 0x221A47) : Color(hex: 0xFFFFFF) }
    /// Text on the ground and on cards.
    var text: Color { self == .black ? Color(hex: 0xFFFFFF) : .ink }
    /// Second lines and labels.
    var muted: Color { self == .black ? Color(hex: 0xC3BCE0) : Color(hex: 0x4A4563) }
    /// A number from an earlier day.
    var old: Color { self == .black ? .dim : muted }
    /// Card borders and dashed row lines.
    var line: Color { self == .black ? Color(hex: 0x4B4180) : .ink }
    /// Light's buttons, focused box and violet block stand on a hard ink shadow.
    var shadow: Color { self == .black ? .clear : .ink }
    /// The chosen part of a switch, and the words on it.
    var chosen: Color { self == .black ? .white : .ink }
    var chosenText: Color { self == .black ? .ink : .white }
}

extension Color {
    static let lime = Color(hex: 0xC6F432)
    static let violet = Color(hex: 0x5B2EFF)
    static let aqua = Color(hex: 0x3DDBCB)
    static let pink = Color(hex: 0xFF9BDD)
    static let pinkTint = Color(hex: 0xFFE4F5)
    static let sun = Color(hex: 0xFFC736)
    /// The Rest band of Ready.
    static let coral = Color(hex: 0xFF6B5E)
    /// What is still to do, or not of today.
    static let dim = Color(hex: 0x8C84B8)
    static let ink = Color(hex: 0x14102B)
    /// Small labels on lime and pink.
    static let inkOnColour = Color(hex: 0x2B2547)
    static let violetTint = Color(hex: 0xE4DAFF)

    init(hex: UInt32) {
        self.init(
            .sRGB, red: Double(hex >> 16 & 0xFF) / 255, green: Double(hex >> 8 & 0xFF) / 255,
            blue: Double(hex & 0xFF) / 255)
    }
}

extension EnvironmentValues {
    @Entry var look = Look.black
}

extension BodyFace.Band {
    var colour: Color {
        switch self {
        case .go: .lime
        case .easeOff: .sun
        case .rest: .coral
        }
    }
}
