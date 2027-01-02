import CoreGraphics
import FuelCore
import Foundation
import ImageIO
import Vision

/// Reads the text on a picture with Vision, on this device. The picture stays in memory and goes nowhere. It is apart
/// from FuelCore, which the watch has too and which imports Foundation only.
public enum PictureText {
    /// What a picture of Apple's Readiness page says. Nil when it has neither a score that can be read nor the parts of
    /// the page under a heading.
    public static func readiness(in picture: Data) async throws -> AppleReading? {
        guard let source = CGImageSourceCreateWithData(picture as CFData, nil),
            let image = CGImageSourceCreateImageAtIndex(source, 0, nil)
        else { return nil }
        return try await readiness { try await lines(in: image, $0, scale: $1) }
    }

    /// `look` gives the lines on a part of the picture, at a scale, or on all of it. A test hands in recorded ones.
    static func readiness(
        isolation: isolated (any Actor)? = #isolation,
        look: (_ box: AppleReading.Box?, _ scale: Double) async throws -> [[PictureWord]]
    ) async throws -> AppleReading? {
        let lines = try await look(nil, 1)
        let first = AppleReading(lines)
        if first?.score != nil { return try await ring(first, on: lines, look: look) }
        // Vision often passes over a digit that stands alone, and finds it with less around it. So the card is looked
        // at again in a few ways, and every one that finds a score must find the same. Vision gives the same words another
        // height when it looks closer, and the height tells the score from small numbers. So the look under the card's name
        // takes that name from the closer look before it, not from the first one.
        var found: [AppleReading] = []
        for card in AppleReading.cards(lines) {
            for scale in [1, 0.7, 0.5] {
                var known = lines
                for top in [card.place.top - 0.03, card.under] {
                    var box = card.place
                    box.top = max(top, 0)
                    let again = try await look(box, scale)
                    known = known.map { $0.filter { !box.contains($0) } } + again
                    if let reading = AppleReading(known), reading.score != nil { found.append(reading) }
                }
            }
        }
        // Two scores on one picture say nothing for sure.
        let reading = found.isEmpty ? first : Set(found.map(\.score)).count == 1 ? found[0] : nil
        return try await ring(reading, on: lines, look: look)
    }

    /// The number in the ring beside Sleep Score can be passed over too. It is looked for in the same few ways, and
    /// every one that finds a number must find the same.
    private static func ring(
        _ reading: AppleReading?, isolation: isolated (any Actor)? = #isolation, on lines: [[PictureWord]],
        look: (_ box: AppleReading.Box?, _ scale: Double) async throws -> [[PictureWord]]
    ) async throws -> AppleReading? {
        guard var reading, reading.sleepScore == nil, let box = AppleReading.ring(lines) else { return reading }
        var found: Set<Int> = []
        for scale in [1, 0.7, 0.5] {
            let known = lines.map { $0.filter { !box.contains($0) } } + (try await look(box, scale))
            if let value = AppleReading(known)?.sleepScore { found.insert(value) }
        }
        if found.count == 1 { reading.sleepScore = found.first }
        return reading
    }

    /// The lines of text on `box` of the picture, or on all of it: each word with its place on the whole picture.
    static func lines(
        in image: CGImage, _ box: AppleReading.Box? = nil, scale: Double = 1
    ) async throws -> [[PictureWord]] {
        let wide = Double(image.width)
        var (part, origin) = (image, (x: 0.0, y: 0.0))
        if let box {
            let rect = CGRect(
                x: box.left * wide, y: box.top * wide, width: (box.right - box.left) * wide,
                height: (box.foot - box.top) * wide
            ).integral.intersection(CGRect(x: 0, y: 0, width: image.width, height: image.height))
            guard rect.width > 50, rect.height > 50, let cut = image.cropping(to: rect),
                let small = scale == 1 ? cut : scaled(cut, by: scale)
            else { return [] }
            (part, origin) = (small, (rect.minX / wide, rect.minY / wide))
        }
        var request = RecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.recognitionLanguages = [Locale.Language(identifier: "en-US")]
        request.automaticallyDetectsLanguage = false
        let (across, down) = (Double(part.width) / scale / wide, Double(part.height) / scale / wide)
        return try await request.perform(on: part).compactMap { seen in
            guard let text = seen.topCandidates(1).first else { return nil }
            return text.string.split(separator: " ").compactMap { word in
                let box = (text.boundingBox(for: word.startIndex..<word.endIndex)?.boundingBox ?? seen.boundingBox).cgRect
                // Vision measures from the foot of the picture.
                return PictureWord(
                    String(word), x: origin.x + box.minX * across, y: origin.y + (1 - box.maxY) * down,
                    width: box.width * across, height: box.height * down, sure: Double(text.confidence))
            }
        }
    }

    private static func scaled(_ image: CGImage, by scale: Double) -> CGImage? {
        let (wide, high) = (Int(Double(image.width) * scale), Int(Double(image.height) * scale))
        let space = CGColorSpace(name: CGColorSpace.sRGB)!
        let canvas = CGContext(
            data: nil, width: wide, height: high, bitsPerComponent: 8, bytesPerRow: 0, space: space,
            bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
        canvas?.interpolationQuality = .high
        canvas?.draw(image, in: CGRect(x: 0, y: 0, width: wide, height: high))
        return canvas?.makeImage()
    }
}
