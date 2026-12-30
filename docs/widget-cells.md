# The wide iPhone widget with three cells

Sergio, Dec 30, 2026, on a picture of the medium Body widget: "i want all 3 cells on this widget". Until now it had Tor as a cell in the middle, and Sleep and Load as a name, a number and a bar.

**He picked layout A, three in a row, on Dec 30, 2026**, from the pictures below, over layout B. Nothing here is built yet. The last section is the change to build.

**This file settles the layout only.** Sergio said on Dec 30, 2026, at 14:09 UTC (9:09 AM in Bogota), that the Candy finish and the pink Load are out. The cells go back to the lime Tor, the blue Sleep, orange and red. Load's new colour is drawn in a task of its own. So every colour and the finish come from `docs/three-cells.md`, as it is after that task.

**The pictures still show the earlier colours**: the Candy finish, a pink Load and a soft light ground. Read them for where things stand and how large they are, not for colour. They are not drawn again here.

Every number in the pictures is made up.

![Today's widget beside the two layouts](widget-cells/0-today-and-the-two.png)

## What was drawn

Two layouts, each on a good day, a morning with little Load, a hard day and with no data yet. Each on a light, a dark, a tinted and a clear Home Screen, at real size.

| | A. Three in a row (picked) | B. Tor and two rows |
| --- | --- | --- |
| Picture | [every day and Home Screen](widget-cells/1-layout-a.png) | [every day and Home Screen](widget-cells/2-layout-b.png) |
| Where they stand | Sleep, Tor, Load, side by side | Tor on the left, Sleep over Load on the right |
| Tor, at 364 by 170 | 116 wide | 119 wide |
| Sleep and Load | 85 wide | 67 wide |
| Their numbers | Sleep 33, Load 29 | Sleep 26, Load 23 |
| Hours slept | "7:42 of 8:00", at 14 | "7:42 h", at 26 |
| Load's bar | 85 wide | 100 wide |
| On the smallest iPhone | Sleep 29, Load 25 | Sleep 23, Load 20 |

[Both on the smallest iPhone](widget-cells/3-smallest-iphone.png), 321 by 148, with the widest numbers, a Rest day with an aim that starts at 0, no aim yet, an old score and none.

**Why A was recommended.** Its Sleep and Load cells are a quarter larger, so their numbers read at arm's length. It has the order of Today, the large widget and the watch: Sleep, Tor, Load. In B, Load's number is 20 on the smallest iPhone, under the floor of 22 for a reading. What B did better: the hours slept in large type, and a wider bar for Load.

Both were drawn with the cells of `docs/three-cells.md` as it was on the branch of pull request 286.

## Layout A, as picked

### What it holds

- **Sleep** on the left: the sleeper with the Sleep score inside. Over it "Sleep". Under it a bar, then "7:42 of 8:00", the hours slept of the hours needed.
- **Tor** in the middle, the largest, with ATP inside. No name over him: Tor is ATP everywhere. He has his arms, in the pose of his colour.
- **Load** on the right: the cell with its barbell and Load inside. Over it "Load". Under it a bar, then "aim 11.5–14.5".
- Nothing else. The faint cell insides and the lighter blob behind Tor go: three cells fill the widget.

### Under, inside and over the aim

Load says it three times, so that it is clear without reading the numbers:

| Load | The cell | The bar under it | The words |
| --- | --- | --- | --- |
| Under its aim | filled from the foot, eyes open, small plates | the mark stands left of the aim | the aim |
| Inside | full, happy eyes, large plates | the mark stands in the aim | the aim |
| Over | eyes shut tight, a sweat drop, one more plate a side, a bent bar | the mark stands right of the aim | the aim |
| No aim yet | collars only | no bar | none |

The bar is the whole scale of 0 to 21, with today's aim marked on it. The mark has a white middle and stands at the Load so far. The colour of each state is in `docs/three-cells.md`.

### The ground, the colours and the finish

None is set here. `docs/three-cells.md` has them, as it is after the task that draws Load's new colour. What the layout needs from it:

- **A ground on which all three cells read**, on a light and on a dark Home Screen. A blue Sleep is lost on the widgets' violet `#5B2EFF`: the pictures show it on a light ground for that reason. That task, or the build, picks the ground with the new colours beside it.
- **A bar under Sleep** in the colour of the Sleep cell, and **Load's aim on its bar** in the colour of the Load cell, as `docs/three-cells.md` rules for the large widget.
- **Tinted and clear Home Screens.** iOS draws the widget in one colour. The one-colour rules of `docs/three-cells.md` hold. The bodies and the fills of the two bars are marked as the accent, so a tinted Home Screen gives them its colour. All else is white.
- **Tor has his arms in one colour too**, as a white line with open fists. `docs/three-cells.md` leaves them off in one colour only because the Lock Screen circle is 60 wide. Here there is room.

### Sizes

Each size follows from the widget's height `h` and width `w`, in points.

| | Rule | 364 by 170 | 338 by 158 | 321 by 148 |
| --- | --- | --- | --- | --- |
| Sleep and Load | half of `h`, rounded | 85 | 79 | 74 |
| Tor | 0.68 of `h`, rounded | 116 | 107 | 101 |
| Number in Sleep, in Tor, in Load | 22, 22 and 19 in the box of 56 | 33, 46, 29 | 31, 42, 27 | 29, 40, 25 |
| Space at the left and right edge | 16, or 12 when `w` is under 338 | 16 | 16 | 12 |

From the top, in the two side columns:

1. The name: 16 bold, in a line of 19.
2. 1 free, then the cell.
3. 5 free, then the bar: 10 high, as wide as the cell.
4. 2 free, then the words: 14, in a line of 17. The hours slept are bold.

These are 139 high at 170 and 128 at 148. They stand in the middle of the widget's height.

- **Tor** stands in the middle of the width. His middle is as high as the middle of Sleep and Load.
- **Sleep and Load** each stand in the middle of their column. A column runs from the space at the edge to where Tor's arms end. His arms reach 6.7 of his 56 a side, and 1 more for the line: 14.9 at 116 wide. The columns keep this room in every pose, so nothing moves when Tor changes colour.
- **The words** start at the left end of Sleep's bar and end at the right end of Load's bar. They may run on under Tor's arms: Tor ends above them.
- With these sizes, the widest numbers fit on the smallest iPhone: Sleep 100 after 10:48, ATP 100, Load 20.0, aim 16.5–19.5. Nothing comes nearer than 9.5 to the edge, where the dotted line is.
- Nothing is under 14.

### No data, and an old score

- **No score of today:** the three have a dashed line and two dashes. No arms, no bars, no words under them. "Open mTOR" stands under Tor, 14 bold, where the words would be.
- **An old score:** the three are dim and keep their numbers, with a solid line and shut eyes. No arms and no bars. "Open mTOR" under Tor.
- **Sleep or Load alone missing:** that cell is dashed with two dashes, with no bar and no words. The other two stay.
- **No aim yet:** Load has collars only, with no bar and no words under it.

### What stays

- What VoiceOver says, and that a tap opens Today.
- The medium widget "Body and food": Tor on violet, with kcal and protein left. It has no Sleep or Load.
- The large and small widgets and the Lock Screen.
- The scores and the aim rule.

## The change for task fuel-7b130e0c

One pull request. It builds the layout. It needs two things first: Load's new colour settled in `docs/three-cells.md`, and the build task there that puts the Sleep and Load cells in FuelCore. Every colour and the finish come from that file, never from the pictures here.

1. **Rules first.** In `docs/widgets.md`: the Body widget holds three cells in layout A, with the sizes above. Take out "The medium and small widgets draw no Sleep or Load cell" for this widget, and the widths 124 and 106 for it. "Body and food" keeps its lines. In `docs/three-cells.md`: the medium Body widget draws the Sleep and Load cells, and Tor has his arms there in one colour too.
2. **A view of its own.** In `apple/PhoneWidget/Views.swift`, the Body widget gets its own view for layout A. `MediumView` stays for "Body and food" and loses its Sleep and Load sides. In `PhoneWidgets.swift`, `BodyWidget` uses the new view.
3. **The cells.** Sleep and Load are the FuelCore drawings, at half the widget's height. Tor is 0.68 of the height, with his arms. Placed by "Sizes" above, with no organelles and no nucleus.
4. **Under the cells.** The same words as the large widget: the hours slept of the hours needed, and the aim. The same bars, as wide as the cell: `ScoreBar` and `ReadingBar` in `Parts.swift`, with Sleep's fill in the colour of the Sleep cell and Load's aim in the colour of the Load cell.
5. **The ground.** As `docs/three-cells.md` sets it for this widget. All three cells must read on it, on a light and on a dark Home Screen. If that file names none, ask Sergio before building.
6. **One colour.** For a tinted or clear Home Screen: no ground and no dotted line, the one-colour drawings, and the bodies and the two bar fills marked as the accent.
7. **Every state:** a good day, under and over the aim, an aim that starts at 0, no aim, an old score, no score, and Sleep or Load alone missing.
8. **Tests.** The test in `test/today.test.mjs` that holds Tor's widths in `docs/widgets.md` to the smallest iPhone takes the new widths, 116 and 101, and checks Sleep and Load at 85 and 74. A FuelCore or widget test holds: the three fit at 321 by 148 with the widest numbers, and nothing is under 14.
9. **Pictures of the built widget.** `bash docs/widgets/source/render.sh` draws `docs/widgets/built/medium.png` again, with light, dark and one colour. Compare where things stand with `widget-cells/1-layout-a.png`. The colours there are the earlier ones.

Not tested until then: the widget on a real tinted and a real clear Home Screen. The pictures here draw what iOS is said to do there. The first build on Sergio's iPhone shows it.

## Drawing the sheets again

From the repo root, with Playwright 1.66.1 where Node finds it:

```
python3 -B docs/widget-cells/source/wide.py . OUT_FOLDER
node docs/widget-cells/source/shot.cjs OUT_FOLDER docs/widget-cells
```

`wide.py` takes the cells from `docs/three-cells/source/barbell.py`, as it was on the branch of pull request 286 at commit 7b8bfb5. Give a copy of that commit in place of the first `.`. With a later `barbell.py` it draws the later colours.

`shot.cjs` stops when two parts of a widget meet, when a part reaches the dotted line, or when words are under 14.
