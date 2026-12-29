import FuelCore
import SwiftUI
import WidgetKit

// Each widget of `docs/widgets.md`. The words and numbers come ready from `WidgetFace`. A view fills the whole widget,
// and is laid out for the smallest iPhone first: `compact` is up to 165 high.

// MARK: Medium

/// Tor large in the middle of a cell, as the ATP score, with one reading on each side of it: Sleep and Load, or the
/// kcal and protein left.
struct MediumView: View {
    let face: WidgetFace
    /// Kcal and protein, in place of Sleep and Load.
    let food: Bool

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            let tor = MediumTor.width(face, compact: compact)
            let proud = face.mood == .proud
            // Tor's body fills the middle of its box. Its raised arms reach past the box, and no reading goes under them.
            let middle = tor * (proud ? 1.2 : 0.86)
            let edge: CGFloat = compact ? 14 : 18
            let gap: CGFloat = proud ? 3 : compact ? 2 : 6
            let column = (box.size.width - 2 * edge - middle) / 2 - gap
            let bar = min(column, compact ? 82 : 90)
            ZStack {
                Organelles()
                Membrane(compact: compact)
                MediumTor(face: face, compact: compact)
                HStack(spacing: 0) {
                    left(bar).frame(width: column, alignment: .leading)
                    Spacer(minLength: 0)
                    right(bar).frame(width: column, alignment: .trailing)
                }
                .padding(.horizontal, edge)
            }
        }
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(food ? face.bodyFoodWords : face.bodyWords)
    }

    private func left(_ bar: CGFloat) -> Stat {
        guard food else {
            return Stat(name: "Sleep", reading: face.asleep, bar: face.sleptPart.map { .slept($0) }, barWidth: bar)
        }
        // With a score there, the words are not under Tor.
        return Stat(
            name: "Kcal", reading: face.kcalReading, bar: face.kcal.map { .kcal($0.eaten, over: $0.over) },
            under: face.kcal == nil && face.band != nil ? WidgetFace.open : nil, barWidth: bar)
    }

    private func right(_ bar: CGFloat) -> Stat {
        guard food else {
            let mark = face.load == .unknown ? nil : face.load.part
            return Stat(
                name: "Load", reading: face.loadReading, bar: face.aimPart.map { .load(aim: $0, mark: mark) },
                right: true, barWidth: bar)
        }
        return Stat(
            name: "Protein", reading: face.proteinReading, bar: face.protein.map { .protein($0.eaten) }, right: true,
            barWidth: bar)
    }
}

/// Tor on its nucleus, with "Open mTOR" on its foot when there is no score of today.
private struct MediumTor: View {
    let face: WidgetFace
    let compact: Bool

    /// With no score of today Tor is a little smaller, to leave room for the words under it.
    static func width(_ face: WidgetFace, compact: Bool) -> CGFloat {
        face.band != nil ? compact ? 106 : 124 : compact ? 98 : 116
    }

    var body: some View {
        let width = Self.width(face, compact: compact)
        VStack(spacing: 0) {
            TorScore(face: face, width: width)
                .background {
                    Nucleus().padding(
                        compact
                            ? EdgeInsets(top: -4, leading: -1, bottom: -3, trailing: -2)
                            : EdgeInsets(top: -8, leading: -4, bottom: -6, trailing: -5))
                }
            if face.band == nil {
                Text(WidgetFace.open).font(Type.sans(14, .bold)).row(17).fixedSize()
            }
        }
    }
}

// MARK: Large

/// The cell on top, four health cells on dotted paper under it.
struct LargeView: View {
    @Environment(\.oneColour) private var oneColour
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

    /// The three scores under their names, with a bar under Sleep and under Load and nothing under ATP. Tor alone says
    /// Go, Ease off or Rest. With no score of today, "Open mTOR" is at the foot.
    private func cell(compact: Bool) -> some View {
        // Where the cell is lower, all three shrink alike.
        let scale: CGFloat = compact ? 80 / 88 : 1
        let (row, drawing, tor) = (88 * scale, 78 * scale, 76 * scale)
        let ground: DrawingGround = oneColour ? .tint : .violet
        return ZStack {
            Organelles()
            Membrane()
            VStack(spacing: 0) {
                HStack(alignment: .top, spacing: 0) {
                    score("Sleep") {
                        MitoPart(mito: Mito(face), ground: ground).frame(width: drawing, height: drawing)
                            .frame(height: row)
                    } under: {
                        if let part = face.sleptPart, let need = face.needed {
                            ScoreBar(fill: part)
                            Text("\(face.asleep.text) of \(need)").font(Type.sans(14)).row(17)
                        } else if face.asleep != .unknown {
                            // A copy from an app that did not say how much sleep was needed.
                            Text("\(face.asleep.text) \(face.asleep.unit)").font(Type.sans(14)).row(17)
                        }
                    }
                    score("ATP") {
                        TorScore(face: face, width: tor).frame(height: row)
                    } under: {
                        EmptyView()
                    }
                    score("Load") {
                        LoadPart(drawing: LoadDrawing(face), ground: ground)
                            .frame(width: drawing, height: drawing).frame(height: row)
                    } under: {
                        if let aim = face.aim, let part = face.aimPart {
                            ScoreBar(aim: part, mark: face.load == .unknown ? nil : face.load.part)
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
            .padding(EdgeInsets(top: compact ? 11 : 12, leading: 16, bottom: compact ? 10 : 12, trailing: 16))
        }
        .foregroundStyle(.white)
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
    var body: some View {
        GeometryReader { box in
            let top = LargeView.top(box.size.height)
            ZStack(alignment: .top) {
                Paper()
                Color.violet.frame(height: top)
                Color.ink.frame(height: 2).offset(y: top - 2)
                PaperEdge()
            }
        }
    }
}

// MARK: Small

struct SmallReadyView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let compact = box.size.height < 165
            let tor: CGFloat = compact ? 84 : 100
            ZStack(alignment: .top) {
                Organelles()
                Membrane(compact: compact)
                TorScore(face: face, width: tor, arms: false)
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
        .foregroundStyle(.white)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.scoreWords)
    }

    /// Today's Load over its bar, where the aim is the lime part. With no score of today, "Open mTOR" and why.
    @ViewBuilder private var foot: some View {
        if face.band == nil {
            VStack(spacing: 0) {
                Text(WidgetFace.open).display(22).minimumScaleFactor(0.9).row(23)
                Text(face.noScore).font(Type.sans(14, .medium)).row(16)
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
                        ReadingBar(content: .load(aim: aim, mark: face.load == .unknown ? nil : face.load.part))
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
                TorScore(face: face, width: compact ? 46 : 56, arms: false)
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
            TorScore(face: face, width: min(box.size.width, box.size.height) * 66 / 76, arms: false)
                .frame(width: box.size.width, height: box.size.height)
        }
        .environment(\.oneColour, true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.readyWords)
    }
}

/// The heart beside Tor's circle: 60 wide in a circle of 76, by the rules for one colour.
struct LoadCircleView: View {
    let face: WidgetFace

    var body: some View {
        GeometryReader { box in
            let side = min(box.size.width, box.size.height) * 60 / 76
            LoadPart(drawing: LoadDrawing(face), ground: .tint).frame(width: side, height: side)
                .frame(width: box.size.width, height: box.size.height)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.loadCircleWords)
    }
}
