import FuelCore
import SwiftUI
import WidgetKit

// Each widget of `docs/widgets.md`. The words and numbers come ready from `WidgetFace`. A view fills the whole widget,
// and is laid out for the smallest iPhone first: `compact` is up to 165 high.

// MARK: Medium

/// Body: Sleep, Tor and Load side by side, each a cell with its number inside (`docs/widget-cells.md`, layout A). Under
/// Sleep its bar and the hours slept, under Load its bar and the aim. A missing one never hides the other two.
struct BodyView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    @Environment(\.loadColour) private var loadColour
    let face: WidgetFace

    /// Where the three stand, from the widget's size.
    struct Sizes {
        /// Sleep and Load, and Tor.
        let side, tor: CGFloat
        /// The space at the left and right edge, and the width of the column Sleep or Load stands in the middle of.
        let edge, column: CGFloat
        /// The name, 1 free, the cell, 5 free, the bar, 2 free and the words.
        static let (name, bar, words): (CGFloat, CGFloat, CGFloat) = (19, 10, 17)

        init(_ size: CGSize) {
            side = (size.height * 0.5).rounded()
            tor = (size.height * 0.68).rounded()
            edge = size.width < 338 ? 12 : 16
            // A column ends where Tor's arms end. They reach 6.7 of his 56 a side, and 1 more for the line, in every
            // pose, so nothing moves when he changes colour.
            column = (size.width - tor) / 2 - (tor * 6.7 / 56 + 1) - edge
        }

        /// How high a side column is.
        var height: CGFloat { Self.name + 1 + side + 5 + Self.bar + 2 + Self.words }
        /// The middle of the cells, and of the words under them, from the middle of the widget.
        var cells: CGFloat { Self.name + 1 + side / 2 - height / 2 }
        var words: CGFloat { height / 2 - Self.words / 2 }
    }

    var body: some View {
        GeometryReader { box in
            let sizes = Sizes(box.size)
            let ground: CellGround = oneColour ? .tint : .card(card)
            ZStack {
                // In one colour there is no ground and no dotted line.
                if !oneColour { Membrane(compact: box.size.height < 165) }
                HStack(spacing: 0) {
                    sleep(sizes, ground).frame(width: sizes.column)
                    Spacer(minLength: 0)
                    load(sizes, ground).frame(width: sizes.column)
                }
                .padding(.horizontal, sizes.edge)
                // His middle is as high as the middle of Sleep and Load.
                TorScore(face: face, width: sizes.tor, place: .mediumWidget, armsInOneColour: true)
                    .offset(y: sizes.cells)
                if face.band == nil {
                    Text(WidgetFace.open).font(Type.sans(14, .bold)).row(Sizes.words).fixedSize()
                        .offset(y: sizes.words)
                } else if let line = LiveLine(face) {
                    line.offset(y: sizes.words)
                }
            }
            .frame(width: box.size.width, height: box.size.height)
        }
        .foregroundStyle(oneColour ? .white : Color(card.text))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.bodyWords)
    }

    /// With no Sleep score the cell is dashed, and has no bar and no words.
    private func sleep(_ sizes: Sizes, _ ground: CellGround) -> some View {
        let cell = SleepCell(face)
        let scored = face.sleep != .unknown
        let words: Text? =
            if !scored || face.asleep == .unknown {
                nil
            } else if let need = face.needed {
                Text("\(Text(face.asleep.text).font(Type.sans(14, .bold))) of \(need)").font(Type.sans(14))
            } else {
                // A copy from an app that did not say how much sleep was needed.
                Text("\(face.asleep.text) \(face.asleep.unit)").font(Type.sans(14))
            }
        return column(
            "Sleep", sizes, bar: scored ? face.sleptPart.map { .slept($0, cell.colour ?? CellLook.sleepBlue) } : nil,
            words: words, alignment: .leading
        ) {
            SleepCellPart(cell: cell, ground: ground)
        }
    }

    /// With no Load the cell is dashed. While there is an aim, its bar stays, without the mark, and so do its words.
    private func load(_ sizes: Sizes, _ ground: CellGround) -> some View {
        let mark = face.load == .unknown ? nil : face.load.part
        return column(
            "Load", sizes, bar: face.aimPart.map { .load(aim: $0, mark: mark, loadColour.colour) },
            words: face.aim.map { Text($0).font(Type.sans(14)) }, alignment: .trailing
        ) {
            LoadCellPart(cell: LoadCell(face), choice: loadColour, ground: ground)
        }
    }

    /// The words start at the left end of Sleep's bar and end at the right end of Load's. They may run on under Tor's
    /// arms: Tor ends above them.
    private func column(
        _ name: String, _ sizes: Sizes, bar: ReadingBar.Content?, words: Text?, alignment: Alignment,
        @ViewBuilder cell: () -> some View
    ) -> some View {
        VStack(spacing: 0) {
            Text(name).font(Type.sans(16, .bold)).row(Sizes.name)
            cell().frame(width: sizes.side, height: sizes.side).padding(.top, 1)
            Group {
                if let bar { ReadingBar(content: bar, height: Sizes.bar) } else { Color.clear }
            }
            .frame(width: sizes.side, height: Sizes.bar)
            .padding(.top, 5)
            Color.clear.frame(width: sizes.side, height: Sizes.words)
                .overlay(alignment: alignment) { words?.row(Sizes.words).fixedSize() }
                .padding(.top, 2)
        }
    }
}

/// Body and food: Tor large in the middle of a cell, as the ATP score, with the kcal left on his left and the protein
/// left on his right.
struct MediumView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            let tor = MediumTor.width(face, compact: compact)
            // Tor's arms reach past his box: 6.7 of his 56 a side, and 1 more for the line. No reading goes under them,
            // in any pose, so nothing moves when he changes colour.
            let middle = tor * (1 + 2 * 6.7 / 56) + 2
            let edge: CGFloat = compact ? 14 : 18
            let gap: CGFloat = 2
            let column = (box.size.width - 2 * edge - middle) / 2 - gap
            let bar = min(column, compact ? 82 : 90)
            ZStack {
                Organelles()
                Membrane(compact: compact)
                MediumTor(face: face, compact: compact)
                HStack(spacing: 0) {
                    // With a score there, the words are not under Tor.
                    Stat(
                        name: "Kcal", reading: face.kcalReading, bar: face.kcal.map { .kcal($0.eaten, over: $0.over) },
                        under: face.kcal == nil && face.band != nil ? WidgetFace.open : nil, barWidth: bar
                    )
                    .frame(width: column, alignment: .leading)
                    Spacer(minLength: 0)
                    Stat(
                        name: "Protein", reading: face.proteinReading, bar: face.protein.map { .protein($0.eaten) },
                        right: true, barWidth: bar
                    )
                    .frame(width: column, alignment: .trailing)
                }
                .padding(.horizontal, edge)
            }
        }
        .foregroundStyle(oneColour ? .white : Color(card.text))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.bodyFoodWords)
    }
}

/// Tor on its nucleus, with "Open mTOR" on its foot when there is no score of today, and the time of an old live
/// number.
private struct MediumTor: View {
    let face: WidgetFace
    let compact: Bool

    /// With no score of today, or an old live number, Tor is a little smaller, to leave room for the words under him.
    static func width(_ face: WidgetFace, compact: Bool) -> CGFloat {
        face.live?.old != true && face.band != nil ? compact ? 106 : 124 : compact ? 98 : 116
    }

    var body: some View {
        let width = Self.width(face, compact: compact)
        VStack(spacing: 0) {
            TorScore(face: face, width: width, place: .mediumWidget)
                .background {
                    Nucleus().padding(
                        compact
                            ? EdgeInsets(top: -4, leading: -1, bottom: -3, trailing: -2)
                            : EdgeInsets(top: -8, leading: -4, bottom: -6, trailing: -5))
                }
            if face.band == nil {
                Text(WidgetFace.open).font(Type.sans(14, .bold)).row(17).fixedSize()
            } else if face.live?.old == true {
                // No line is free for the time of a number that is not old.
                LiveLine(face)
            }
        }
    }
}

/// When the live number was worked out, under Tor: "2:05 PM", and "from 9:40 AM" in bold once it is old. Nil with none.
private struct LiveLine: View {
    let text: String
    let old: Bool

    init?(_ face: WidgetFace) {
        guard let line = face.liveLine else { return nil }
        (text, old) = (line, face.live?.old == true)
    }

    var body: some View { Text(text).font(Type.sans(14, old ? .bold : .medium)).row(17).fixedSize() }
}

// MARK: Large

/// The cell on top, four health cells on dotted paper under it.
struct LargeView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    @Environment(\.loadColour) private var loadColour
    let face: WidgetFace

    /// The cell's part of the height. The rest is for the four cells, which need 146.
    static func top(_ height: CGFloat) -> CGFloat { min(192, height - 146) }

    var body: some View {
        GeometryReader { box in
            let top = Self.top(box.size.height)
            VStack(spacing: 0) {
                cell(compact: top < 192).frame(height: top)
                paper(compact: top < 192).frame(maxHeight: .infinity, alignment: .top)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.largeWords)
    }

    /// The three scores under their names, with a bar under Sleep and under Load, and under ATP only the time of a live
    /// number. Tor alone says Go, Ease off or Rest, or the live range. With no score of today, "Open mTOR" is at the
    /// foot.
    private func cell(compact: Bool) -> some View {
        // Where the cell is lower, all three shrink alike.
        let scale: CGFloat = compact ? 80 / 88 : 1
        let (row, drawing, tor) = (88 * scale, 78 * scale, 76 * scale)
        let ground: CellGround = oneColour ? .tint : .card(card)
        let sleep = SleepCell(face)
        return ZStack {
            Organelles(large: true, foot: face.band == nil, timed: face.live != nil)
            Membrane()
            VStack(spacing: 0) {
                HStack(alignment: .top, spacing: 0) {
                    score("Sleep") {
                        SleepCellPart(cell: sleep, ground: ground).frame(width: drawing, height: drawing)
                            .frame(height: row)
                    } under: {
                        if let part = face.sleptPart, let need = face.needed {
                            ReadingBar(content: .slept(part, sleep.colour ?? CellLook.sleepBlue)).frame(width: 76)
                                .padding(.top, 2)
                            Text("\(face.asleep.text) of \(need)").font(Type.sans(14)).row(17)
                        } else if face.asleep != .unknown {
                            // A copy from an app that did not say how much sleep was needed.
                            Text("\(face.asleep.text) \(face.asleep.unit)").font(Type.sans(14)).row(17)
                        }
                    }
                    score("ATP") {
                        TorScore(face: face, width: tor, place: .largeWidget).frame(height: row)
                    } under: {
                        // Level with the words under Sleep and Load, which have 2 and a bar of 11 over them.
                        if let line = LiveLine(face) { line.padding(.top, 13) }
                    }
                    score("Load") {
                        LoadCellPart(cell: LoadCell(face), choice: loadColour, ground: ground)
                            .frame(width: drawing, height: drawing).frame(height: row)
                    } under: {
                        if let aim = face.aim, let part = face.aimPart {
                            let mark = face.load == .unknown ? nil : face.load.part
                            ReadingBar(content: .load(aim: part, mark: mark, loadColour.colour)).frame(width: 76)
                                .padding(.top, 2)
                            Text(aim).font(Type.sans(14)).row(17)
                        }
                    }
                }
                if face.band == nil {
                    Spacer(minLength: 0)
                    Text(WidgetFace.open).display(22).row(26)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.leading, 6)
                }
            }
            // The row starts at the top of the card, with a score and without one.
            .frame(maxHeight: .infinity, alignment: .top)
            .padding(EdgeInsets(top: compact ? 11 : 12, leading: 16, bottom: compact ? 10 : 12, trailing: 16))
        }
        .foregroundStyle(oneColour ? .white : Color(card.text))
    }

    private func score(_ name: String, _ drawing: () -> some View, @ViewBuilder under: () -> some View) -> some View {
        VStack(spacing: 0) {
            Text(name).font(Type.sans(16, .bold)).row(19)
            drawing()
            under()
        }
        .frame(maxWidth: .infinity)
    }

    private func paper(compact: Bool) -> some View {
        let gap: CGFloat = compact ? 6 : 8
        return Grid(horizontalSpacing: gap, verticalSpacing: gap) {
            GridRow {
                HealthCell(icon: .hrv, name: "HRV", reading: face.hrv, chip: face.hrvChip, compact: compact)
                HealthCell(icon: .resting, name: "Resting", reading: face.resting, chip: face.restingChip, compact: compact)
            }
            GridRow {
                HealthCell(
                    icon: .breathing, name: "Breathing", reading: face.breathing, chip: face.breathingChip,
                    compact: compact)
                HealthCell(icon: .burn, name: "Burn", reading: face.burn, chip: face.burnChip, compact: compact)
            }
        }
        .padding(.horizontal, 11)
        .padding(.top, compact ? 6 : 9)
    }
}

/// One reading against its usual, in a cell on the paper.
private struct HealthCell: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let icon: IconDrawing
    let name: String
    let reading: WidgetFace.Reading
    let chip: WidgetFace.Chip?
    let compact: Bool

    var body: some View {
        let dark = scheme == .dark
        let shape = RoundedRectangle(cornerRadius: 16)
        VStack(alignment: .leading, spacing: compact ? 1 : 2) {
            HStack(spacing: 7) {
                IconTile(icon: icon, size: 28)
                Text(name).font(Type.sans(14, .bold)).row(17)
            }
            // A long number leaves out its unit first, and is then a little smaller.
            ViewThatFits(in: .horizontal) {
                numbers(24, unit: true)
                numbers(24, unit: false)
                numbers(22, unit: false)
            }
        }
        .foregroundStyle(oneColour || dark ? .white : Color.ink)
        .padding(.horizontal, compact ? 9 : 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .frame(height: compact ? 63 : 71)
        .background {
            if oneColour {
                shape.fill(.white.opacity(0.1))
            } else {
                shape.fill(dark ? Color.inkCell : .white)
                shape.strokeBorder(dark ? Color.inkLine : .ink, lineWidth: 2)
            }
        }
    }

    private func numbers(_ size: CGFloat, unit: Bool) -> some View {
        HStack(spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(reading.text).display(size).row(25)
                if unit, !reading.unit.isEmpty { Text(reading.unit).font(Type.sans(14, .medium)).row(17) }
            }
            .fixedSize()
            Spacer(minLength: 2)
            if let chip { ChipView(chip: chip) }
        }
    }
}

struct LargeGround: View {
    let card: ScoreCard

    var body: some View {
        GeometryReader { box in
            let top = LargeView.top(box.size.height)
            ZStack(alignment: .top) {
                Paper()
                Color(card.ground).frame(height: top)
                Color(card.edge).frame(height: 2).offset(y: top - 2)
                PaperEdge()
            }
        }
    }
}

// MARK: Small

struct SmallReadyView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.card) private var card
    @Environment(\.loadColour) private var loadColour
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            let tor: CGFloat = compact ? 84 : 100
            ZStack(alignment: .top) {
                Organelles()
                Membrane(compact: compact)
                TorScore(face: face, width: tor, place: .smallWidget)
                    .background {
                        Nucleus().padding(
                            compact
                                ? EdgeInsets(top: -3, leading: -4, bottom: -2, trailing: -5)
                                : EdgeInsets(top: -6, leading: -6, bottom: -5, trailing: -7))
                    }
                    .padding(.top, compact ? 11 : 13)
                foot
                    .padding(.horizontal, compact ? 16 : 18)
                    .padding(.bottom, compact ? 14 : 17)
                    .frame(maxHeight: .infinity, alignment: .bottom)
            }
            .frame(width: box.size.width, height: box.size.height)
        }
        .foregroundStyle(oneColour ? .white : Color(card.text))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.smallWords)
    }

    /// Today's Load over its bar, where the aim has Load's colour. With no score of today, "Open mTOR" and why. With an
    /// old live number, "Open mTOR" and its time.
    @ViewBuilder private var foot: some View {
        if let why = face.band == nil ? face.noScore : face.live?.old == true ? face.liveLine : nil {
            VStack(spacing: 0) {
                Text(WidgetFace.open).display(22).minimumScaleFactor(0.9).row(23)
                Text(why).font(Type.sans(14, .medium)).row(16)
            }
        } else {
            VStack(spacing: 0) {
                HStack(alignment: .firstTextBaseline) {
                    Text("Load").font(Type.sans(14, .bold)).row(17)
                    Spacer(minLength: 4)
                    Text(face.load.text).display(22).row(24)
                }
                Group {
                    if let aim = face.aimPart {
                        let mark = face.load == .unknown ? nil : face.load.part
                        ReadingBar(content: .load(aim: aim, mark: mark, loadColour.colour))
                    } else {
                        Color.clear
                    }
                }
                .frame(height: 11)
                .padding(.top, 3)
            }
        }
    }
}

struct SmallFoodView: View {
    @Environment(\.oneColour) private var oneColour
    @Environment(\.colorScheme) private var scheme
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            VStack(alignment: .leading, spacing: 0) {
                if let kcal = face.kcal, let protein = face.protein {
                    amount(kcal.text, "kcal", kcal.word)
                    MitochondrionBar(part: kcal.eaten, over: kcal.over).padding(.top, 6)
                    Spacer(minLength: 0)
                    if protein.met {
                        Text("Protein met").display(24).minimumScaleFactor(0.9).row(32)
                    } else {
                        amount(protein.text, "g protein", "left")
                    }
                } else {
                    Text(WidgetFace.open).display(22).minimumScaleFactor(0.85).row(32)
                    MitochondrionBar(part: 0, over: false).padding(.top, 6)
                    Spacer(minLength: 0)
                    Text("No targets yet").font(Type.sans(14, .bold)).row(32)
                }
                BeadChain(filled: face.beadsFilled).padding(.top, 6)
            }
            .padding(.vertical, box.size.height < 165 ? 14 : 16)
            .padding(.horizontal, box.size.height < 165 ? 14 : 16)
        }
        .foregroundStyle(oneColour || scheme == .dark ? .white : Color.ink)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.foodWords)
    }

    /// The words go in two short lines when the number leaves no room for one.
    private func amount(_ number: String, _ unit: String, _ word: String) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(number).display(30).row(32)
                Text("\(unit) \(word)").font(Type.sans(14, .bold)).row(17)
            }
            .fixedSize()
            HStack(spacing: 5) {
                Text(number).display(30).row(32)
                VStack(alignment: .leading, spacing: 0) {
                    Text(unit).font(Type.sans(14, .bold)).row(15)
                    Text(word).font(Type.sans(14, .bold)).row(15)
                }
            }
            .fixedSize()
        }
    }
}

struct PaperGround: View {
    var body: some View {
        ZStack {
            Paper()
            PaperEdge()
        }
    }
}

// MARK: Lock screen

struct LockBoxView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            // Tor at 56 and the longest line need about 170.
            let compact = box.size.width < 170
            HStack(spacing: compact ? 5 : 9) {
                TorScore(face: face, width: compact ? 46 : 56, place: .lockScreen)
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(face.lockBox.enumerated()), id: \.offset) { i, line in
                        Text(line).font(Type.sans(14, i == 0 ? .bold : .medium)).row(16)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
            .padding(.horizontal, compact ? 6 : 8)
            .frame(width: box.size.width, height: box.size.height)
        }
        .environment(\.oneColour, true)
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.scoreWords)
    }
}

struct LockCircleView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            TorScore(face: face, width: min(box.size.width, box.size.height) * 66 / 76, place: .lockScreen)
                .frame(width: box.size.width, height: box.size.height)
        }
        .environment(\.oneColour, true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.readyWords)
    }
}

/// The Load cell beside Tor's circle: 60 wide in a circle of 76, by the rules for one colour. Colour cannot say under,
/// inside or over the aim there, so the fill, the plates, the eyes and the bent bar say it.
struct LoadCircleView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let side = min(box.size.width, box.size.height) * 60 / 76
            LoadCellPart(cell: LoadCell(face), ground: .tint).frame(width: side, height: side)
                .frame(width: box.size.width, height: box.size.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.loadCircleWords)
    }
}
