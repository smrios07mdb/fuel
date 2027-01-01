# iPhone widgets, in the cell look

Sergio approved these on Dec 24, 2026 at 9:10 AM Eastern ("Build all of them"). They are built in `apple/PhoneWidget`. What they say comes from `WidgetFace.swift` in FuelCore, and `docs/widgets/built` shows them as drawn by that code.

His words, the same morning, on the plain widgets in `docs/body/iphone-widgets.png`: "I want the icon to be larger with info like the whoop screenshot I sent you", then "It looks good, but where are my cells drawings and making it funky?"

This file replaces the "iPhone widgets" section of `docs/body.md` and its picture. The scores, the bands and how they are worked out still come from `docs/body.md` and the shared core. Every number in the pictures is made up.

**Less on the widgets (Dec 26, 2026).** `docs/declutter.md` has the pass and its pictures. Sergio: "Build them all, but: put sleep, atp, load at the top [...] No need for the kitchen days text and similar, make it clean. [...] I like bars for sleep and load. I don't want any text below the 3 icons related to go workout rest day, etc." Then, on the pictures: "Names at the top. No ease off and no rest stickers". This wins over `docs/declutter.md`, which kept those two stickers, and over the older pictures below:

- No Home Screen widget writes Go, Ease off or Rest, and none has a band sticker. Tor's colour and eyes say it. The lock screen, which has one colour, still writes the word, and VoiceOver still reads it.
- The large widget's cell has "Sleep", "ATP" and "Load" above their drawings, a bar under Sleep with the hours slept of the hours needed ("7:42 of 8:00"), a bar under Load with today's aim in lime and a mark at the Load so far, and nothing under ATP. The sentence is gone. With no score of today it says "Open mTOR" at the foot.

**Tor larger on the medium and small widgets (Dec 29, 2026).** Sergio approved the drawings in `docs/design/dec29-calmer`, "8. Widgets", with choice A: a larger Tor and two readings. This wins over everything older here about these two sizes. The large widget and the lock screen stay as they are.

- **Body** holds Tor, Sleep and Load. Heart rate variability and Burn stay on the large widget and on Today. Since Dec 30, 2026 it shows them as three cells in a row: the next section and `docs/widget-cells.md` have that, and win over the four points below for Body.
- **Body and food** holds Tor, kcal left and protein left. Sleep and Load leave it. Its ground is the card chosen in Settings, as for every widget below.
- On "Body and food", each reading is a name, a number and a bar, with no icon. Kcal's bar is aqua and striped, and full in coral when over. Protein's is lime. The section on the two cells below has the bars of Sleep and Load.
- The aim is not written as numbers on "Body and food" and on the small widget. VoiceOver still reads it. Body writes it under Load.
- The small widget no longer says "ATP": Tor is ATP everywhere. Below Tor are "Load", its number and its bar.
- A number too long for its side is drawn a little smaller. Longer still, "left" or "over" goes up beside the name ("Kcal left").
- With no Load aim there is no Load bar.

![The medium Body widget, as built](widgets/built/medium.png)

![The medium Body and food widget, as built](widgets/built/medium-food.png)

![The small widgets and the lock screen, as built](widgets/built/small-and-lock.png)

**Sleep and Load are two cells beside Tor (picked Dec 29 and 30, 2026, built on the iPhone widgets).** `docs/three-cells.md` has the pictures, and `docs/today-health.md`, "Sleep is a cell asleep" and "Load is a cell with a barbell", the rules. This wins over the mitochondrion and the heart below, which the widgets no longer draw. `apple/Widget/CellParts.swift` draws both cells from the shapes and colours of FuelCore. [Each widget under its drawing](widgets/built/beside-the-sheets.png), on a good day, a morning with Load 4.2, a hard day, with no aim and with no score.

Every widget draws the two choices made in Settings on the iPhone, which reach it in its copy (`docs/watch-sync.md`, "The two colours in the pack"). With none there, it draws what a new install has: Grape on Night blue. They read both from `WidgetFace` (`card` and `loadColour`) and nowhere else.

- The large widget draws both cells, 78 wide, in place of the mitochondrion and the heart. The Lock Screen's Load circle draws the Load cell in one colour, 60 wide in the circle of 76. There the fill, the plates, the eyes and the bent bar say under, inside and over the aim: under it the cell is brighter from the foot up to the Load and has small plates, inside it is one tone with happy eyes and large plates, and over it the eyes are shut tight, a plate is added a side and the bar bends.
- One bar on every widget: the card's line round its empty part, which is white, or the card itself on Night blue. On a white bar a colour has an ink line of 1 where it ends, and so do the kcal and the protein bars of "Body and food".
- The bar under Sleep takes the cell's colour: blue on a good and on a medium night, red on a bad one. It is on the large and medium widgets. The small widget has no Sleep.
- Today's aim on Load's bar has Load's chosen colour, in place of lime, on the large, medium and small widgets.
- The small widget draws no Sleep or Load cell. The medium Body widget gets all three cells: `docs/widget-cells.md` has that layout.
- Tor is half full of lime on Ease off, and a red melted puddle on Rest (`docs/three-cells.md`, "A medium cell" and "A bad Tor"). He has arms all day on the large, medium and small widgets, in the pose of his level: flexing on Go, hands on his hips on Ease off, lying on the ground on Rest. So the small widget gets arms: Tor is 100 wide there with nothing beside him. The Lock Screen has none, and nor has a widget drawn in one colour, but for Body, where there is room. This wins over rule 3 below, but for its happy eyes.
- **The widgets take the card chosen in Settings**: Night blue, Soft light, Sunshine or Violet, as Today's scores card does. On Violet a cell near the card has a thin light edge. Sergio chose this on Dec 30, 2026 ("Follow the card"). A new install has Night blue. Their text, the line of a cell and the bars follow the card (`docs/three-cells.md`, "Every colour, in one place"). The four health cells in the lower half of the large widget keep their look.
- The cells are plain, one flat colour each, with every colour from the tables in `docs/three-cells.md`. Load has the colour chosen in Settings. On a tinted or clear Home Screen and on the Lock Screen the body is flat, in the one colour at 36%, and neither choice shows.

[The widgets and the Lock Screen with the three cells](three-cells/settled/4-on-the-iphone.png)

**Tor shows ATP in every widget, in place of the ATP circle.** Sergio chose this on Dec 25, 2026 ("Use Tor everywhere"). `docs/today-health.md`, "Tor is the ATP score", has the rules, and `tor` in `docs/tor-everywhere/source/gen.py` the shapes. `apple/Widget/TorPart.swift` draws Tor for the widgets and the round watch face part. For ATP and Tor the pictures below win over the older ones. For Sleep and Load on the large widget, the next section wins over them. The third shows the lock box, small and medium widgets on the smallest iPhone, where Tor is narrower.

![The widgets with Tor](tor-everywhere/5-widgets.png)

![Ease off and Rest](tor-everywhere/6-widget-states.png)

![The smallest iPhone](tor-everywhere/9-widgets-smallest.png)

`docs/widgets/source/gen.py` draws every older picture and holds the exact sizes, colours and SVG paths. Read it before you build a piece. The score circles and the icons come from `docs/today-health/source/gen.py`.

**In the large widget, Sleep is a mitochondrion and Load is a heart, in place of their circles** ([picture](cell-looks/7-heart-small.png)). Sergio chose both on Dec 25, 2026. `docs/today-health.md`, "Sleep is a mitochondrion" and "Load is a heart", has the rules. It was built that way until Dec 30, 2026. The two cells of `docs/three-cells.md` replaced these drawings, on the widgets and on the watch, and `apple/Widget/CellParts.swift` draws both. For Sleep and Load the cells win over this paragraph and the pictures below.

As built today, on made-up data: [the Load cell on the large widget](widgets/built/large-load.png).

- Each is 78 wide, beside Tor's 76, in the place of its ring. Where the cell is lower, on a smaller iPhone, all three shrink alike.
- An old score and no score: the unlit shapes with two dashes.
- The medium and small widgets show Sleep and Load with their bars (above). The lock screen's line and box show them in words.

**The Lock Screen has a second circle, for Load** ([picture](cell-looks/8-heart-lock-screen.png), [as built, with the Load cell](widgets/built/lock-load.png)). Sergio asked for it on Dec 25, 2026 ("One for here as well").

- It is a widget of its own, in the circle size only, so that it can stand beside Tor's circle. The list calls it "Load". Its kind is `FuelPhoneLoad`, one of the "Names that never change" in `docs/watch-sync.md`.
- The heart is 60 wide in the circle of 76, on the same faint ground as Tor's circle, and drawn by the rules for one colour: brighter up to Load, white marks at the aim, and solid white above a thin gap for what is over it.
- With no score, or an old one: the unlit heart with two dashes, and VoiceOver says "Open mTOR". Else it says what the watch's round Load part says. A tap opens Today.

| Picture | What it shows |
| --- | --- |
| ![On your iPhone](widgets/on-your-iphone.png) | Home screen, the large widget, lock screen |
| ![Every widget](widgets/every-widget.png) | Each widget beside the earlier plain one |
| ![How it changes](widgets/how-it-changes.png) | The medium widget in Go, Go after training, Ease off, Rest. The small widget and the lock box in Ease off and Rest |

`bash docs/widgets/source/render.sh` draws `docs/widgets/built` on a Mac from the widgets' own code: every state, the smallest and a larger size, dark, and one colour. Run it after a change to a widget.

**Tor shows the live ATP (picked Jan 1, 2027, built).** `docs/design/jan01-live-atp-iphone`, section 3, has the drawings and what each of the seven widgets shows. It wins over rules 3 and 4 below and the lock screen row. As built: [Body](widgets/built/live-medium.png), [Body and food](widgets/built/live-medium-food.png), [large](widgets/built/live-large.png), [small and Lock Screen](widgets/built/live-small-and-lock.png) and [in one colour](widgets/built/live-one-colour.png).

- While a widget has a live number, Tor shows it in its own four ranges, with their colours, eyes, sparks and arms (`docs/today-health.md`, "The live number on Today"), never by the morning band. Once Load is inside its aim he has happy eyes in Charged and Steady only, also on the Lock Screen.
- With none yet today, he goes by the morning band. So does a number of another day, and there is none without a morning ATP.
- A number two hours old or more loses its colour: the dim body on Night blue, white on the other three cards, shut eyes, no arms and no z. Its time is written where the table in the design says. The widget plans that picture itself (`WidgetFace.plan`).
- On Body and the large widget the time of a fresh number stands under Tor. On the large widget the faint mitochondrion under it is then smaller and lower.
- No widget writes the morning number, and the aim stays "aim".
- The Lock Screen writes the range's word in place of Go, Ease off or Rest.
- VoiceOver says "ATP, 64 of 100, Steady", or of an old one "ATP was 64 at 9:40 AM". On Body and the large widget it says "As of 2:05 PM" too.

## What makes a widget a cell

1. The ground is the card chosen in Settings, Night blue on a new install (it was violet, `#5B2EFF`, until Dec 30, 2026), with the card's edge 2 px wide, and a wobbly dotted line 6 px inside it, in the card's faint colour: the membrane. iOS cuts the widget's outer shape, so the edge itself stays plain and the wobble is the dotted line.
2. Faint cell insides behind the numbers, in the card's faint colour only (`organelles` in the source), but on Body, which three cells fill. On the large widget the mitochondrion is under ATP: at the right the aim is written: a mitochondrion, a few vesicles, one strand. They never sit under text.
3. Tor, once per widget, with the ATP number inside. The small Tor over the circle or beside the line goes. Rest wins: on Rest, Tor is melted with tired eyes whatever the Load. On Go or Ease off, Tor flexes once Load is inside today's aim, except on the small widget and the lock screen, which have no room for arms.
4. No band sticker. Tor takes the band's colour: lime for Go, half full of lime for Ease off, red for Rest. The band comes from the shared core, never a cutoff of the widget's own.
5. On the large widget, each of the four health readings has its cell biology icon from `ICONS`, on its tint, 28 px. The medium and small widgets have no icons.

## The widgets

| Widget | Size | Holds |
| --- | --- | --- |
| A. Body | Medium | Three cells in a row (`docs/widget-cells.md`, layout A). Tor in the middle, 116 wide (101 on the smallest iPhone), with his arms. Left: the Sleep cell, 85 wide (74 on the smallest iPhone), under "Sleep", over its bar and the hours slept of the hours needed. Right: the Load cell, as wide, under "Load", over its bar and the aim. No blob and no faint cell insides. List this one first. |
| B. Body and food | Medium | Tor in the middle, 124 wide (106 on the smallest iPhone, and a little less with no score of today), on a lighter blob (the nucleus), with his arms. Left: kcal left. Right: protein left. Each is a name, a number and a bar. |
| Large | Large | The cell on top: "Sleep", "ATP" and "Load" above the Sleep cell, Tor 76 wide with his arms, and the Load cell; a bar under Sleep and under Load. Under it, on dotted paper, four health cells: HRV, resting heart rate, breathing, burn, each with an up, down or same chip against usual. |
| ATP | Small | Tor in the middle at the top, 100 wide (84 on the smallest iPhone), with his arms. Below, "Load", its number and its bar. |
| Food left | Small | Dotted paper ground. Kcal left over the striped mitochondrion bar, protein left over the bead chain. |
| Lock screen | Line, box, circle | iOS draws these in one colour. Line: "ATP 72, Go · Load 4.2". Box: Tor with the number, 56 wide (46 on the smallest iPhone), beside three 14 px lines: "ATP, Ease off", "Load 4.2", "aim 10.5–12.5". Circle: Tor with the number. A second circle, for Load, is a widget of its own (above). In one colour Tor's body is that colour at 36%, with white eyes and number, so the eyes carry Go, Ease off or Rest. |

A tap opens Today. Food left opens Foods.

## Rules

- Load runs from 0 to 21 (Sergio chose this on Dec 24, 2026). The rule is in `docs/body.md`.
- The Load aim has its own line, never beside the number: "aim 11.5–14.5". Keep the word aim, join the ends with a short dash, and never write "of". A Rest aim starts at 0 and reads "aim 0–10.5" in every widget, not "under 10.5".
- Draw each size to fit the smallest iPhone that runs iOS 18, then let larger phones add space. There the small widget is 148 × 148 pt, the medium 321 × 148 and the lock box 153 × 68. The large widget was drawn only at 364 × 382, not at its smallest, 321 × 324.
- Widgets are still pictures. Tor and the bars change when the numbers change; nothing moves by itself. Do not promise or fake animation.
- Sizes: readings 22 px or more; labels, units and the aim 14, and the names on the medium widgets 16; nothing under 14. The lock box is all 14. This is the one place a label may be 14: `docs/today-health.md` rule 1 holds everywhere else.
- No score yet: Tor is a dashed outline, asleep, with two dashes. An old score keeps its number in a dim Tor with a solid line and shut eyes, as on the round watch part: body `#1B1638`, line and number `#8C84B8`. Only no score is dashed. Both have no band colour, and the words "Open mTOR". On the lock screen the body is at 22% in both, and VoiceOver says "Open mTOR".
- Food on a new day, before the app has saved anything for it: show the day's full target as left, as the watch does, never yesterday's amount. Use the rest day target unless the day is already a training day. With no saved targets, show "Open mTOR".
- Over the kcal target: the amount over, with "over" in place of "left" ("120 over", "120 kcal over"), never a minus sign. The Food left bar is full, in coral.
- Protein target met: "Met" in place of the grams on the medium widget, over a full bar. "Protein met" on Food left, with every bead filled.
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
