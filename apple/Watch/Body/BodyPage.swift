import FuelCore
import SwiftUI

/// Sleep, Ready and Load from the phone, the Load to aim for, and the two readings (`docs/body.md`, "Watch").
struct BodyPage: View {
    @Environment(\.look) private var look
    let model: WatchModel
    /// Whether it is the page on screen. The pages beside it are drawn too.
    let shown: Bool
    /// Opens the screen for Apple's score.
    let ask: () -> Void

    var body: some View {
        // Drawn again each minute, so that yesterday's scores dim at midnight with nothing from the phone.
        TimelineView(.everyMinute) { time in
            if let watch = model.watch, let pack = watch.pack {
                screen(
                    BodyFace(pack.body, at: .now), HRVFace(model.hrv, usual: pack.body?.rmssd, at: .now),
                    now: model.ready.flatMap { $0.day == Day.name(time.date) ? $0.words : nil },
                    needsUpdate: watch.needsUpdate)
            } else {
                NoPack(model: model)
            }
        }
        .onChange(of: shown, initial: true) {
            if shown { Task { await model.askForHealth() } }
        }
    }

    /// `now` is the line with the live ATP. The dial and the block are the morning one's.
    private func screen(_ face: BodyFace, _ hrv: HRVFace, now: String?, needsUpdate: Bool) -> some View {
        // The line with the live ATP and a warning under the tiles each take room: the rows close up for one, and the
        // dials and tiles get smaller for both.
        let warning = needsUpdate ? nil : face.warning
        let extra = (warning == nil ? 0 : 1) + (now == nil || needsUpdate ? 0 : 1)
        let gap: CGFloat = [10, 6, 4][extra]
        return VStack(spacing: 0) {
            TopRow(label: "BODY")
            // It scrolls to the last row. All above it is on screen at once.
            ScrollView {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        dial(face.sleep, "SLEEP", .pink, face.sleepWords, small: extra == 2)
                        Spacer(minLength: 0)
                        dial(face.ready, "ATP", face.band?.colour ?? .pink, face.readyWords, small: extra == 2)
                        Spacer(minLength: 0)
                        dial(face.load, "LOAD", .pink, face.loadWords, small: extra == 2)
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, gap)
                    block(
                        needsUpdate ? .init(title: "Update mTOR", line: "Update mTOR on your watch.") : face.block,
                        needsUpdate ? nil : face.band?.colour, trend: needsUpdate ? nil : face.trend,
                        now: needsUpdate ? nil : now)
                        .padding(.top, gap + 2)
                    HStack(spacing: 6) {
                        tile("HRV", hrv.text, old: hrv.old, words: hrv.words, small: extra == 2)
                        tile(
                            face.restingDaily ? "REST HR, DAY" : "REST HR", face.resting.text, old: face.resting.old,
                            words: restingWords(face), small: extra == 2)
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, gap)
                    if let warning {
                        // Ink on sun in both looks: sun text cannot be read on the Light ground.
                        Text(warning).font(Type.sans(12, .bold)).foregroundStyle(Color.ink)
                            .lineLimit(1).minimumScaleFactor(0.7)
                            .padding(.horizontal, 10).frame(height: 18)
                            .background(Color.sun, in: Capsule())
                            .padding(.horizontal, Screen.side)
                            .padding(.top, 3)
                    }
                    askRow.padding(.top, gap)
                }
                .padding(.bottom, Screen.dots + 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(8, clear: Screen.dots)
        }
    }

    private var askRow: some View {
        Button(action: ask) {
            HStack(spacing: 0) {
                Text("What does Apple say?").font(Type.sans(14, .bold)).fixedSize()
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).accessibilityHidden(true)
            }
            .foregroundStyle(look.text)
            .padding(.horizontal, 10)
            .frame(height: 44)
            .background(look.card, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(look.line, lineWidth: look.border))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, Screen.side)
        .accessibilityHint("Saves Apple's Readiness score")
    }

    /// Old scores have no colour of their own.
    private func dial(_ dial: BodyFace.Dial, _ name: String, _ fill: Color, _ words: String, small: Bool) -> some View {
        VStack(spacing: 3) {
            ScoreDial(
                dial: dial, size: small ? 52 : 60, line: small ? 5 : 6, number: 17, fill: dial.old ? .dim : fill,
                track: look == .black ? look.card : .violetTint, edge: look.line,
                text: dial.old ? look.old : look.text)
            Text(name).label().foregroundStyle(look.muted).frame(height: 11)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// In the band's colour, with its word and which way heart rate variability has gone. A plain card when there is
    /// no Ready today.
    private func block(_ words: BodyFace.Block, _ colour: Color?, trend: String?, now: String?) -> some View {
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
            if let now {
                Text(now).font(Type.sans(14, .bold)).allowsTightening(true)
                    .foregroundStyle(colour == nil ? look.text : .ink)
                    .frame(height: 18)
            }
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, look == .black ? 10 : 12)
        .frame(height: (look == .black ? 50 : 54) + (now == nil ? 0 : 16))
        .background(colour ?? look.card, in: RoundedRectangle(cornerRadius: 14))
        .overlay {
            if look == .light || colour == nil {
                RoundedRectangle(cornerRadius: 14).strokeBorder(look.line, lineWidth: look.border)
            }
        }
        .padding(.horizontal, Screen.side)
        .accessibilityElement(children: .combine)
    }

    private func tile(_ name: String, _ value: String, old: Bool, words: String, small: Bool) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(name).label().foregroundStyle(look.muted).frame(height: 13)
            Text(value).display(17).foregroundStyle(old ? look.old : look.text).frame(height: 17)
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8 + look.border)
        .frame(height: small ? 43 : look == .black ? 47 : 49)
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
