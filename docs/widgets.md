# iPhone widgets, in the cell look

Sergio approved these on Dec 24, 2026 at 9:10 AM Eastern ("Build all of them"). They are built in `apple/PhoneWidget`. What they say comes from `WidgetFace.swift` in FuelCore, and `docs/widgets/built` shows them as drawn by that code.

His words, the same morning, on the plain widgets in `docs/body/iphone-widgets.png`: "I want the icon to be larger with info like the whoop screenshot I sent you", then "It looks good, but where are my cells drawings and making it funky?"

This file replaces the "iPhone widgets" section of `docs/body.md` and its picture. The scores, the bands and how they are worked out still come from `docs/body.md` and the shared core. Every number in the pictures is made up.

**Tor shows ATP in every widget, in place of the ATP circle.** Sergio chose this on Dec 25, 2026 ("Use Tor everywhere"). `docs/today-health.md`, "Tor is the ATP score", has the rules, and `tor` in `docs/tor-everywhere/source/gen.py` the shapes. `apple/Widget/TorPart.swift` draws Tor for the widgets and the round watch face part. For ATP and Tor the pictures below win over the older ones. For Sleep and Load on the large widget, the next section wins over them. The third shows the lock box, small and medium widgets on the smallest iPhone, where Tor is narrower.

![The widgets with Tor](tor-everywhere/5-widgets.png)

![Ease off and Rest](tor-everywhere/6-widget-states.png)

![The smallest iPhone](tor-everywhere/9-widgets-smallest.png)

`docs/widgets/source/gen.py` draws every older picture and holds the exact sizes, colours and SVG paths. Read it before you build a piece. The score circles and the icons come from `docs/today-health/source/gen.py`.

**In the large widget, Sleep is a mitochondrion and Load has its three looks, in place of their circles** ([picture](cell-looks/5-watch-and-widget.png)). Sergio chose this on Dec 25, 2026. `docs/today-health.md`, "Sleep is a mitochondrion" and "Load has three looks", has the rules. It is built: `apple/Widget/MitoPart.swift` draws Sleep and `apple/Widget/LoadPart.swift` draws Load, the same drawing as the round watch face part. For these two it wins over the pictures below.

**Load becomes a heart** ([picture](cell-looks/7-heart-small.png)), in place of the three looks. Sergio chose this on Dec 25, 2026. `docs/today-health.md`, "Load is a heart", has the rules. It is not built on the widgets yet. Until it is, the lines below on the Load look stand, without the choice: the iPhone app no longer has one, so the widget shows the look of the day.

As built, on made-up data: [the muscle](widgets/built/large-muscle.png), [the pulse](widgets/built/large-pulse.png) and [the bundle](widgets/built/large-bundle.png).

- Each is 78 wide, beside Tor's 76, in the place of its ring. Where the cell is lower, on a smaller iPhone, all three shrink alike. The names and the lines under them stay.
- The Load look is the one of the day, or the one chosen in Settings. The widget changes it at midnight, with the phone closed too.
- An old score and no score: the unlit shapes with two dashes.
- The medium and small widgets show Sleep and Load as words with an icon, and stay as they are. So do the lock screen's line and box, in words.

**The Lock Screen gets a second circle, for Load** ([picture](cell-looks/8-heart-lock-screen.png)). Sergio asked for it the same day ("One for here as well"). Not built yet.

- It is a widget of its own, in the circle size only, so that it can stand beside Tor's circle. The list calls it "Load". Its kind is `FuelPhoneLoad`. The build adds that to "Names that never change" in `docs/watch-sync.md`, because a test there compares the list with the code.
- The heart is 60 wide in the circle of 76, on the same faint ground as Tor's circle, and drawn by the rules for one colour: brighter up to Load, white marks at the aim, and solid white above a thin gap for what is over it.
- With no score, or an old one: the unlit heart with two dashes, and VoiceOver says "Open mTOR". Else it says what the watch's round Load part says. A tap opens Today.

| Picture | What it shows |
| --- | --- |
| ![On your iPhone](widgets/on-your-iphone.png) | Home screen, the large widget, lock screen |
| ![Every widget](widgets/every-widget.png) | Each widget beside the earlier plain one |
| ![How it changes](widgets/how-it-changes.png) | The medium widget in Go, Go after training, Ease off, Rest. The small widget and the lock box in Ease off and Rest |

`bash docs/widgets/source/render.sh` draws `docs/widgets/built` on a Mac from the widgets' own code: every state, the smallest and a larger size, dark, and one colour. Run it after a change to a widget.

## What makes a widget a cell

1. Violet ground (`#5B2EFF`), a 2 px ink line at the edge, and a wobbly dotted white line 6 px inside it: the membrane. iOS cuts the widget's outer shape, so the edge itself stays plain and the wobble is the dotted line.
2. Faint cell insides behind the numbers, in darker violet only (`organelles` in the source): a mitochondrion, a few vesicles, one strand. They never sit under text.
3. Tor, once per widget, with the ATP number inside. The small Tor over the circle or beside the line goes. Rest wins: on Rest, Tor's eyes are shut whatever the Load. On Go or Ease off, Tor flexes once Load is inside today's aim, except on the small widget and the lock screen, which have no room for arms.
4. The band as a tilted lab sticker: GO lime, EASE OFF yellow, REST coral. Tor takes the same colour. The band comes from the shared core, never a cutoff of the widget's own.
5. Each reading has its cell biology icon from `ICONS`, on its tint, 28 to 30 px.

## The widgets

| Widget | Size | Holds |
| --- | --- | --- |
| A. Body | Medium | Tor in the middle, 106 wide (90 on the smallest iPhone), on a lighter blob (the nucleus), sticker on the foot. Left: Sleep, HRV. Right: Load with today's aim on its own line under it, Burn. List this one first. |
| B. Body and food | Medium | The same, with Sleep and Load on the left and kcal left and protein left on the right. |
| Large | Large | The cell on top: Sleep as a mitochondrion, Tor 76 wide, Load in the day's look (with today's aim marked, and in words under its name), one short line, the sticker. Under it, on dotted paper, four health cells: HRV, resting heart rate, breathing, burn, each with an up, down or same chip against usual. |
| ATP | Small | Tor top left, 86 wide (68 on the smallest iPhone). The sticker beside, not on Tor; EASE OFF takes two lines. Below, "ATP", Load, and the aim on its own line. |
| Food left | Small | Dotted paper ground. Kcal left over the striped mitochondrion bar, protein left over the bead chain. |
| Lock screen | Line, box, circle | iOS draws these in one colour. Line: "ATP 72, Go · Load 4.2". Box: Tor with the number, 56 wide (46 on the smallest iPhone), beside three 14 px lines: "ATP, Ease off", "Load 4.2", "aim 10.5–12.5". Circle: Tor with the number. A second circle, for Load, is a widget of its own and not built yet (above). In one colour Tor's body is that colour at 36%, with white eyes and number, so the eyes carry Go, Ease off or Rest. |

A tap opens Today. Food left opens Foods.

## Rules

- Load runs from 0 to 21 (Sergio chose this on Dec 24, 2026). The rule is in `docs/body.md`.
- The Load aim has its own line, never beside the number: "aim 11.5–14.5". Keep the word aim, join the ends with a short dash, and never write "of". A Rest aim starts at 0 and reads "aim 0–10.5" in every widget, not "under 10.5".
- Draw each size to fit the smallest iPhone that runs iOS 18, then let larger phones add space. There the small widget is 148 × 148 pt, the medium 321 × 148 and the lock box 153 × 68. The small medium uses 9 × 12 pt padding, 28 px icons and a narrower middle column (`.M.c` in the source). The large widget was drawn only at 364 × 382, not at its smallest, 321 × 324.
- Widgets are still pictures. Tor and the sticker change when the numbers change; nothing moves by itself. Do not promise or fake animation.
- Sizes: readings 22 px or more; labels, units and the aim 14; nothing under 14. The lock box is all 14. This is the one place a label may be 14: `docs/today-health.md` rule 1 holds everywhere else.
- No score yet: Tor is a dashed outline, asleep, with two dashes. An old score keeps its number in a dim Tor with a solid line and shut eyes, as on the round watch part: body `#1B1638`, line and number `#8C84B8`. Only no score is dashed. Both have no band colour and no sticker, and the words "Open mTOR". On the lock screen the body is at 22% in both, and VoiceOver says "Open mTOR".
- Food on a new day, before the app has saved anything for it: show the day's full target as left, as the watch does, never yesterday's amount. Use the rest day target unless the day is already a training day. With no saved targets, show "Open mTOR".
- Over the kcal target: the amount over, with "over" in place of "left" ("120 over", "120 kcal over"), never a minus sign. The Food left bar is full, in coral.
- Protein target met: "Met" in place of the grams on the medium widget, "Protein met" on Food left, with every bead filled.
- The violet cell is the same in light and dark. The two paper widgets (Food left, the lower half of Large) turn to ink paper in dark, with white text and these colours. `every-widget.png` draws both.

| Part, in dark | Colour |
| --- | --- |
| Ground, and its dots | `#14102B`, dots `#2B2547` |
| Widget edge | `#4B4180` |
| Health cells | fill `#221A47`, border `#4B4180` |
| Lime chips | unchanged, ink text |
| "Same" chip and the burn chip | fill `#14102B`, border `#4B4180`, white text and arrow |
| Mitochondrion bar | empty part `#221A47`, border `#4B4180`; the aqua stripes stay |
| Bead chain | line `#8C84B8`; filled beads stay lime; empty beads fill `#221A47` with a dashed `#8C84B8` edge |
| Icon tiles | unchanged |
- iOS can also show Home Screen widgets tinted or clear, in one colour. Check each widget there: readings and Tor must stay readable, and the organelles may be dropped. This was not drawn.
- The line widget above the clock is plain text; iOS styles it.
