import CoreText
import SwiftUI

/// The page's own fonts, copied from `fonts/` at build time. Sizes are those of `docs/watch-look.md`, in
/// points, and do not grow with the system's text size: each screen is laid out as its picture.
enum Type {
    /// Call once, before the first screen is drawn.
    static func register() {
        let folder = Bundle.main.url(forResource: "fonts", withExtension: nil)
        let files = folder.flatMap { try? FileManager.default.contentsOfDirectory(at: $0, includingPropertiesForKeys: nil) }
        for file in files ?? [] where file.pathExtension == "woff2" {
            CTFontManagerRegisterFontsForURL(file as CFURL, .process, nil)
        }
    }

    enum Sans: String {
        case regular = "DMSans9pt-Regular"
        case medium = "DMSans9pt-Medium"
        case bold = "DMSans9pt-Bold"
    }

    static func sans(_ size: CGFloat, _ weight: Sans = .regular) -> Font {
        .custom(weight.rawValue, fixedSize: size)
    }
}

extension Text {
    /// Titles and numbers: Bricolage Grotesque 800, a little tighter.
    func display(_ size: CGFloat) -> Text {
        font(.custom("BricolageGrotesque96ptExtraBold-ExtraBold", fixedSize: size)).kerning(-0.02 * size)
    }

    /// Labels and chips: DM Mono. Give the words in capitals.
    func label(_ size: CGFloat = 10, medium: Bool = false) -> Text {
        font(.custom(medium ? "DMMono-Medium" : "DMMono-Regular", fixedSize: size)).kerning(0.04 * size)
    }
}
