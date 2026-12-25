import FuelCore
import SwiftUI

/// Load in a circle with today's aim outside it, Sleep and Ready beside it, the band's block and the two readings
/// (`docs/today-health.md`, "Watch", and `docs/body.md`, "Watch").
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

    /// `now` is the line with the live ATP. The numbers and the block are the morning one's.
    private func screen(_ face: BodyFace, _ hrv: HRVFace, now: String?, needsUpdate: Bool) -> some View {
        VStack(spacing: 0) {
            TopRow(label: "Body", large: true)
            // The circle and the block are on screen at once. It scrolls to the readings and the last row.
            ScrollView {
                VStack(spacing: 0) {
                    HStack(spacing: 8) {
                        loadCircle(face)
                        VStack(alignment: .leading, spacing: 6) {
                            beside("Sleep", face.sleep, face.sleepWords)
                            beside(BodyScores.name, face.ready, face.readyWords)
                        }
                        Spacer(minLength: 0)
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 6)
                    loadLine(face)
                    // Above the block and the readings, so that it shows as the screen opens.
                    if !needsUpdate, let warning = face.warning {
                        // Ink on sun in both looks: sun text cannot be read on the Light ground.
                        Text(warning).font(Type.sans(14, .bold)).foregroundStyle(Color.ink)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                            .padding(.horizontal, 10).padding(.vertical, 1)
                            .background(Color.sun, in: RoundedRectangle(cornerRadius: 10))
                            .padding(.horizontal, Screen.side)
                            .padding(.top, 4)
                    }
                    block(
                        needsUpdate ? .init(title: "Update mTOR", line: "Update mTOR on your watch.") : face.block,
                        needsUpdate ? nil : face.band?.colour, trend: needsUpdate ? nil : face.trend,
                        now: needsUpdate ? nil : now,
                        // Already said over the block.
                        saysAim: !needsUpdate && face.aimSays != nil)
                        .padding(.top, 8)
                    HStack(spacing: 6) {
                        tile("HRV", hrv.text, old: hrv.old, words: hrv.words)
                        tile(
                            face.restingDaily ? "Rest, day" : "Rest HR", face.resting.text, old: face.resting.old,
                            words: restingWords(face))
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 8)
                    askRow.padding(.top, 8)
                }
                .padding(.bottom, Screen.dots + 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(8, clear: Screen.dots)
        }
    }

    /// Today's Load in its ring, with the day's aim as a lime bracket outside it: `ring` in
    /// `docs/today-health/source/gen.py`. No aim, no bracket.
    private func loadCircle(_ face: BodyFace) -> some View {
        // In a circle of 112: the ring's middle is 41 out, and the bracket's 52.5.
        let ring = Circle().inset(by: 15)
        return ZStack {
            ring.stroke(look.line, lineWidth: 14)
            ring.stroke(look == .black ? look.card : .violetTint, lineWidth: 10)
            ring.trim(from: 0, to: face.load.part)
                .stroke(face.load.old ? Color.dim : .pink, lineWidth: 10)
                .rotationEffect(.degrees(-90))
            if let aim = face.loadAim {
                let bracket = Circle().inset(by: 3.5).trim(from: aim.lowerBound, to: aim.upperBound)
                bracket.stroke(Color.ink, style: StrokeStyle(lineWidth: 8, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                bracket.stroke(Color.lime, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            Text(face.load.text).display(30)
                .foregroundStyle(face.load.old ? look.old : look.text)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(width: 66)
        }
        .frame(width: 112, height: 112)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.loadWords)
    }

    /// Sleep or Ready, beside the circle. An old one is dimmed, and no number has no unit.
    private func beside(_ name: String, _ dial: BodyFace.Dial, _ words: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(name).font(Type.sans(14)).foregroundStyle(look.muted)
            HStack(alignment: .firstTextBaseline, spacing: 1) {
                Text(dial.text).display(22)
                if dial != .unknown { Text("%").font(Type.sans(14, .bold)) }
            }
            .foregroundStyle(dial.old ? look.old : look.text)
        }
        .lineLimit(1)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// "Load 1.2. Aim 6 to 8.", on two lines when the numbers are long.
    @ViewBuilder
    private func loadLine(_ face: BodyFace) -> some View {
        let words = [
            face.loadSays.map { Text($0).font(Type.sans(16, .bold)) },
            face.aimSays.map { Text($0).font(Type.sans(16)) },
        ].compactMap { $0 }
        if let first = words.first {
            words.dropFirst().reduce(first) { Text("\($0) \($1)") }
                .foregroundStyle(look.text)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Screen.side)
                .padding(.top, 6)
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

    /// In the band's colour, with its word and which way heart rate variability has gone. A plain card when there is
    /// no Ready today. `saysAim` leaves out the line with the Load range.
    private func block(_ words: BodyFace.Block, _ colour: Color?, trend: String?, now: String?, saysAim: Bool)
        -> some View
    {
        let title = Text(words.title).display(17).foregroundStyle(colour == nil ? look.text : .ink)
        return VStack(alignment: .leading, spacing: 1) {
            if let trend {
                let trend = Text(trend).font(Type.sans(14, .bold))
                    .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                // Beside the word, or under it where there is no room.
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 6) {
                        title.fixedSize()
                        Spacer(minLength: 0)
                        trend.fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 1) {
                        title
                        trend
                    }
                }
            } else {
                title
            }
            if !saysAim {
                Text(words.line).font(Type.sans(14, .medium))
                    .foregroundStyle(colour == nil ? look.muted : .inkOnColour)
                    .fixedSize(horizontal: false, vertical: true)
            }
            if let now {
                Text(now).font(Type.sans(14, .bold)).allowsTightening(true)
                    .foregroundStyle(colour == nil ? look.text : .ink)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, look == .black ? 10 : 12)
        .padding(.vertical, 8)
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
            Text(name).font(Type.sans(14, .bold)).foregroundStyle(look.muted)
            Text(value).display(17).foregroundStyle(old ? look.old : look.text)
        }
        .lineLimit(1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8 + look.border)
        .padding(.vertical, 7)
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
