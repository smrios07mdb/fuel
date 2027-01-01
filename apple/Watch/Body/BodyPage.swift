import FuelCore
import SwiftUI
import WatchKit

/// Sleep, Tor as the ATP score and Load as three cells in one row under their names (`docs/three-cells.md`), the Load
/// to aim for and the readings against usual (`docs/body.md`, "Watch"). The block shows only to say what is missing: Tor
/// alone says the band.
struct BodyPage: View {
    @Environment(\.look) private var look
    let model: WatchModel
    /// Whether it is the page on screen. The pages beside it are drawn too.
    let shown: Bool
    /// Opens the screen for Apple's score.
    let ask: () -> Void

    var body: some View {
        // Drawn again each minute, so that a day's scores dim when it ends with nothing from the phone.
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                screen(
                    BodyFace(pack.body, live: model.ready, slept: model.slept, at: .now).coloured(by: pack),
                    ReadingList(pack, weight: watch.lastWeight, slept: model.slept, at: .now),
                    HRVFace(model.hrv, usual: pack.body?.rmssd, at: .now), needsUpdate: watch.needsUpdate)
            } else {
                NoPack(model: model)
            }
        }
        .onChange(of: shown, initial: true) {
            if shown { Task { await model.askForHealth() } }
        }
    }

    /// Tor shows the live ATP, as the face does. The Load aim is the morning's.
    /// `list` is nil with a pack from an iPhone app that sends none, which has the two tiles in its place.
    private func screen(_ face: BodyFace, _ list: ReadingList?, _ hrv: HRVFace, needsUpdate: Bool) -> some View {
        VStack(spacing: 0) {
            TopRow(label: "Body")
            // The numbers come first: the list starts on screen, and the crown goes down it.
            ScrollView {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        score("Sleep", face.sleepWords) {
                            SleepCellPart(cell: SleepCell(face), ground: ground, line: Self.line)
                        }
                        Spacer(minLength: 0)
                        // Tor has no arms here: they would touch Sleep and Load.
                        score(BodyScores.name, face.readyWords) {
                            TorPart(
                                tor: Tor(face), full: true, ground: look == .light ? .light : .black, line: Self.line)
                        }
                        Spacer(minLength: 0)
                        score("Load", face.loadWords) {
                            LoadCellPart(cell: LoadCell(face), choice: face.loadColour, ground: ground, line: Self.line)
                        }
                    }
                    .padding(.horizontal, Screen.side)
                    .padding(.top, 7)
                    if let aim = face.aim { aimLine(aim) }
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
                    let missing = needsUpdate
                        ? BodyFace.Block(title: "Update mTOR", line: "Update mTOR on your watch.") : face.screenBlock
                    if let list {
                        if let missing { block(missing).padding(.top, 8) }
                        ReadingRows(list: list)
                        // Under the list, so that the numbers are not pushed off the screen.
                        if !needsUpdate { morning(face).padding(.top, list.rows.isEmpty ? 0 : 4) }
                    } else {
                        if !needsUpdate { morning(face) }
                        if let missing { block(missing).padding(.top, 8) }
                        HStack(spacing: 6) {
                            tile("HRV", hrv.text, old: hrv.old, words: hrv.words)
                            tile(
                                "Rest HR", face.resting.text, old: face.resting.old,
                                words: restingWords(face))
                        }
                        .padding(.horizontal, Screen.side)
                        .padding(.top, 8)
                    }
                    askRow.padding(.top, 8)
                }
                .padding(.bottom, Screen.dots + 12)
            }
            .scrollBounceBehavior(.basedOnSize)
            .fadedFoot(8, clear: Screen.dots)
        }
    }

    /// "This morning 72" and why the live number last changed. Only with a live number: the morning ATP does not move.
    @ViewBuilder private func morning(_ face: BodyFace) -> some View {
        if let morning = face.morningSays {
            line(Text(morning).font(Type.sans(16, .bold)))
            if let why = model.why {
                line(Text(why.words).font(Type.sans(16))).accessibilityLabel(why.spoken)
            }
        }
    }

    private var ground: CellGround { look == .light ? .light : .black }

    /// How wide each of the three cells is on the Ultra, and the line round it in Light. On Black there is no line.
    private static let (cell, line) = (57.0, 1.7)

    /// How much of their size the three drawings keep: all of it on the Ultra, which the screen is laid out for, and less
    /// on a narrower watch, where the row would be wider than the screen and every line under it cut at both sides.
    private var fit: CGFloat {
        let room = WKInterfaceDevice.current().screenBounds.width - 2 * Screen.side
        return room >= 179 ? 1 : max(room, 0) / 180
    }

    /// Sleep, ATP or Load, about 60 wide, with its name over it. The three cells have one size.
    private func score(_ name: String, _ words: String, @ViewBuilder drawing: () -> some View) -> some View {
        VStack(spacing: 2) {
            Text(name).font(Type.sans(14)).foregroundStyle(look.muted)
            drawing().frame(width: Self.cell * fit, height: Self.cell * fit)
                .frame(width: 60 * fit, height: 60 * fit)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(words)
    }

    /// "Load aim 11.5 to 14.5". The Load itself is in the cell above it.
    private func aimLine(_ aim: BodyFace.Aim) -> some View {
        let lead = Text(aim.lead).font(Type.sans(16))
        return line(aim.range.map { Text("\(lead) \(Text($0).font(Type.sans(16, .bold)))") } ?? lead)
    }

    /// A plain line under the drawings.
    private func line(_ words: Text) -> some View {
        words
            .foregroundStyle(look.text)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Screen.side)
            .padding(.top, 6)
    }

    private var askRow: some View {
        Button(action: ask) {
            HStack(spacing: 0) {
                // One line on the Ultra. On a narrower watch it takes two, or it would be wider than the screen.
                Text("What does Apple say?").font(Type.sans(14, .bold))
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: fit == 1, vertical: true)
                // The arrow never touches the question mark.
                Spacer(minLength: 6)
                Image(systemName: "chevron.right").font(.system(size: 12, weight: .bold)).accessibilityHidden(true)
            }
            .foregroundStyle(look.text)
            .padding(.horizontal, 10)
            .padding(.vertical, fit == 1 ? 0 : 4)
            .frame(minHeight: 44)
            .background(look.card, in: RoundedRectangle(cornerRadius: 12))
            .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(look.line, lineWidth: look.border))
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .padding(.horizontal, Screen.side)
        .accessibilityHint("Saves Apple's Readiness score")
    }

    /// A plain card: what is missing, and what to do about it.
    private func block(_ words: BodyFace.Block) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(words.title).display(17).foregroundStyle(look.text)
            Text(words.line).font(Type.sans(14, .medium)).foregroundStyle(look.muted)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, look == .black ? 10 : 12)
        .padding(.vertical, 8)
        .background(look.card, in: RoundedRectangle(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(look.line, lineWidth: look.border))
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
