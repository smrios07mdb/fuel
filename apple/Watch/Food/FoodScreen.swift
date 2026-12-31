import FuelCore
import SwiftUI
import WatchKit

/// What is left today beside a small cell ring, then the saved meals and recent foods of the pack. One tap on a row
/// logs it.
struct FoodScreen: View {
    @Environment(\.look) private var look
    let model: WatchModel
    let logged: (Logged) -> Void
    @State private var failed = false

    var body: some View {
        // Drawn again each minute, so that the numbers start again after midnight with nothing from the phone.
        TimelineView(.everyMinute) { _ in
            if let watch = model.watch, let pack = watch.pack {
                list(watch, pack)
            } else {
                NoPack(model: model)
            }
        }
        .alert("Not saved. Try again.", isPresented: $failed) {}
    }

    private func list(_ watch: WatchStore, _ pack: Pack) -> some View {
        VStack(spacing: 0) {
            TopRow(label: "Food").padding(.bottom, 4)
            ScrollView {
                VStack(spacing: 0) {
                    if watch.needsUpdate {
                        Text("Update mTOR on your watch")
                            .font(Type.sans(16)).foregroundStyle(look.text).padding(.bottom, 6)
                    } else if watch.unread != nil {
                        Unread().padding(.bottom, 6)
                    }
                    // Plain values, not the store: it is the same object after a tap, so a view given it would
                    // not be drawn again.
                    let day = Day.name(.now)
                    if let target = watch.targets(on: day) {
                        LeftToday(eaten: watch.eaten(on: day), target: target)
                    }
                    section("Saved", pack.saved, saved: true)
                    section("Recent", pack.recent, saved: false)
                }
                .padding(.horizontal, Screen.side)
                .padding(.bottom, Screen.dots + 12)
            }
            .fadedFoot(12, clear: Screen.dots)
        }
    }

    @ViewBuilder
    private func section(_ title: String, _ meals: [Pack.Meal], saved: Bool) -> some View {
        if !meals.isEmpty {
            Text(title).font(Type.sans(14, .bold))
                .foregroundStyle(look.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
                // Less room over "Saved", right under the ring, so that two meals fit above the foot.
                .frame(height: saved ? 18 : 22, alignment: .bottom)
                .padding(.leading, 4)
                .padding(.bottom, 3)
            ForEach(Array(meals.enumerated()), id: \.offset) { _, meal in
                MealRow(meal: meal) { log(meal, saved: saved) }
                    .overlay(alignment: .top) { RowLine().allowsHitTesting(false) }
            }
        }
    }

    private func log(_ meal: Pack.Meal, saved: Bool) {
        let entry = Entry.meal(meal, saved: saved)
        guard model.log(entry) else { return failed = true }
        WKInterfaceDevice.current().play(.click)
        logged(Logged(id: entry.id, name: meal.name, total: meal.total))
    }
}

/// The cell ring, then kcal left, or over, with the protein left under it. The ring fills aqua as kcal are eaten.
private struct LeftToday: View {
    @Environment(\.look) private var look
    let eaten, target: Pack.Macros

    var body: some View {
        let kcal = Remaining(target: target.kcal, eaten: eaten.kcal)
        let protein = Remaining(target: target.p, eaten: eaten.p)
        HStack(spacing: 10) {
            CellRing(part: Remaining.eaten(left: target.kcal - eaten.kcal, target: target.kcal))
            VStack(alignment: .leading, spacing: 0) {
                number(kcal, "kcal", size: 24, colour: look.text)
                // Protein's number is lime on black. Lime cannot be read on white.
                number(protein, "g protein", size: 20, colour: look == .black ? .lime : .ink)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.leading, 4)
        .padding(.top, 1)
    }

    private func number(_ remaining: Remaining, _ unit: String, size: CGFloat, colour: Color) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 4) {
            // A wide number gets smaller, and the words beside it stay whole and 14.
            Text(remaining.amount.formatted()).display(size).foregroundStyle(colour)
                .minimumScaleFactor(0.7)
            Text("\(unit) \(remaining.word)").font(Type.sans(14)).foregroundStyle(look.muted)
                .fixedSize()
        }
        .lineLimit(1)
        .frame(height: size + 3)
        .accessibilityElement(children: .combine)
    }
}

/// The whole row is the tap.
private struct MealRow: View {
    @Environment(\.look) private var look
    let meal: Pack.Meal
    let tap: () -> Void

    var body: some View {
        let total = meal.total
        Button(action: tap) {
            HStack(spacing: 6) {
                MealMolecule(total: total)
                VStack(alignment: .leading, spacing: 0) {
                    Text(meal.name).font(Type.sans(16, .bold)).foregroundStyle(look.text)
                        .lineLimit(2).multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("\(Int(total.p.rounded())) g protein").font(Type.sans(14)).foregroundStyle(look.muted)
                        .lineLimit(1)
                }
                Spacer(minLength: 0)
                VStack(alignment: .trailing, spacing: 0) {
                    Text(Int(total.kcal.rounded()).formatted()).display(16).foregroundStyle(look.text)
                    Text("kcal").font(Type.sans(14)).foregroundStyle(look.muted)
                }
                .fixedSize()
            }
            .padding(.vertical, 5)
            .frame(minHeight: 48)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

/// A watch that never received a pack, or whose data could not be read.
struct NoPack: View {
    let model: WatchModel

    var body: some View {
        if model.watch == nil {
            MessageScreen(title: "Not read", text: "The data on your watch could not be read. It is kept.")
        } else if model.watch?.needsUpdate == true {
            MessageScreen(title: "Update mTOR", text: "Update mTOR on your watch", retry: model.retry)
        } else if model.watch?.unread != nil {
            MessageScreen(
                title: "Not readable",
                text: "This watch cannot read what your iPhone sent. Update mTOR on both, then try again.",
                retry: model.retry, asking: model.ask == .asking)
        } else {
            MessageScreen(
                title: "No data yet", text: text, tor: true, retry: model.retry, asking: model.ask == .asking)
        }
    }

    private var text: String {
        switch model.ask {
        case .quiet, .asking: "Open mTOR on your iPhone once, near the watch. After that the watch works alone."
        case .noAnswer: "Your iPhone did not answer. Unlock it, bring it near and open mTOR."
        case .nothingThere: "Your iPhone has nothing to send yet. Open mTOR on it, then try again."
        }
    }
}

/// The newest pack could not be read, and the watch works from the one before it.
struct Unread: View {
    @Environment(\.look) private var look

    var body: some View {
        Text("New iPhone data could not be read. Update mTOR on both.")
            .font(Type.sans(16)).foregroundStyle(look.text)
            .fixedSize(horizontal: false, vertical: true)
    }
}
