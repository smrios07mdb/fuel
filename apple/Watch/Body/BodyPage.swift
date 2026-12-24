import FuelCore
import SwiftUI

/// Sleep, Ready and Load from the phone, the Load to aim for, and the two readings (`docs/body.md`, "Watch").
struct BodyPage: View {
    @Environment(\.look) private var look
    let model: WatchModel
    /// Whether it is the page on screen. The pages beside it are drawn too.
    let shown: Bool

    var body: some View {
        // Drawn again each minute, so that yesterday's scores dim at midnight with nothing from the phone.
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                screen(
                    BodyFace(pack.body, at: .now), HRVFace(model.hrv, usual: pack.body?.rmssd, at: .now),
                    needsUpdate: watch.needsUpdate)
            } else {
                NoPack(model: model)
            }
        }
        .onChange(of: shown, initial: true) {
            if shown { Task { await model.askForHRV() } }
        }
    }

    private func screen(_ face: BodyFace, _ hrv: HRVFace, needsUpdate: Bool) -> some View {
        // With a warning under the tiles, the rows above close up to leave it room.
        let warning = needsUpdate ? nil : face.warning
        return VStack(spacing: 0) {
            TopRow(label: "BODY")
            HStack(spacing: 0) {
                dial(face.sleep, "SLEEP", .pink, face.sleepWords)
                Spacer(minLength: 0)
                dial(face.ready, "READY", face.band?.colour ?? .pink, face.readyWords)
                Spacer(minLength: 0)
                dial(face.load, "LOAD", .pink, face.loadWords)
            }
            .padding(.horizontal, Screen.side)
            .padding(.top, warning == nil ? 10 : 6)
            block(
                needsUpdate ? .init(title: "Update mTOR", line: "Update mTOR on your watch.") : face.block,
                needsUpdate ? nil : face.band?.colour, trend: needsUpdate ? nil : face.trend)
                .padding(.top, warning == nil ? 12 : 8)
            HStack(spacing: 6) {
                tile("HRV", hrv.text, old: hrv.old, words: hrv.words)
                tile(
                    face.restingDaily ? "REST HR, DAY" : "REST HR", face.resting.text, old: face.resting.old,
                    words: restingWords(face))
            }
            .padding(.horizontal, Screen.side)
            .padding(.top, warning == nil ? 10 : 6)
            if let warning {
                // Ink on sun in both looks: sun text cannot be read on the Light ground.
                Text(warning).font(Type.sans(12, .bold)).foregroundStyle(Color.ink)
                    .lineLimit(1).minimumScaleFactor(0.7)
                    .padding(.horizontal, 10).frame(height: 18)
                    .background(Color.sun, in: Capsule())
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 3)
            }
            Spacer(minLength: 0)
        }
    }

    /// Old scores have no colour of their own.
    private func dial(_ dial: BodyFace.Dial, _ name: String, _ fill: Color, _ words: String) -> some View {
        VStack(spacing: 3) {
            ScoreDial(
                dial: dial, size: 60, number: 17, fill: dial.old ? .dim : fill,
                track: look == .black ? look.card : .violetTint, edge: look.line,
                text: dial.old ? look.old : look.text)
            Text(name).label().foregroundStyle(look.muted).frame(height: 11)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// In the band's colour, with its word and which way heart rate variability has gone. A plain card when there is
    /// no Ready today.
    private func block(_ words: BodyFace.Block, _ colour: Color?, trend: String?) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: 4) {
                Text(words.title).display(17)
                    .foregroundStyle(colour == nil ? look.text : .ink)
                if let trend {
                    Spacer(minLength: 0)
                    Text(trend).font(Type.sans(12, .bold))
                        .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                }
            }
            .frame(height: 17)
            Text(words.line).font(Type.sans(12, .medium))
                .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                .frame(height: 15)
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, look == .black ? 10 : 12)
        .frame(height: look == .black ? 50 : 54)
        .background(colour ?? look.card, in: RoundedRectangle(cornerRadius: 14))
        .overlay {
            if look == .light || colour == nil {
                RoundedRectangle(cornerRadius: 14).strokeBorder(look.line, lineWidth: look.border)
            }
        }
        .padding(.horizontal, Screen.side)
        .accessibilityElement(children: .combine)
    }

    private func tile(_ name: String, _ value: String, old: Bool, words: String) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(name).label().foregroundStyle(look.muted).frame(height: 13)
            Text(value).display(17).foregroundStyle(old ? look.old : look.text).frame(height: 17)
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8 + look.border)
        .frame(height: look == .black ? 47 : 49)
        .background(look.card, in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(look.line, lineWidth: look.border))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    private func restingWords(_ face: BodyFace) -> String {
        guard face.resting != .unknown else { return "Resting heart rate, no number yet" }
        return "Resting heart rate \(face.resting.text) beats a minute"
            + (face.restingDaily ? ", Apple's value for the day" : "") + (face.resting.old ? ", from an earlier day" : "")
    }
}

extension Look {
    fileprivate var border: CGFloat { self == .black ? 1 : 2 }
}
