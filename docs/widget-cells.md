# The wide iPhone widget with three cells

Sergio, Dec 30, 2026, on a picture of the medium Body widget: "i want all 3 cells on this widget". Until now it had Tor as a cell in the middle, and Sleep and Load as a name, a number and a bar.

**He picked layout A, three in a row, on Dec 30, 2026**, from the pictures below, over layout B. Nothing here is built yet. The last section is the change to build.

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

Both are taken from the settled cells of `docs/three-cells.md`, which is on the branch of pull request 286: the shapes, set 3's colours, the Candy finish and Tor's arms.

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
| Under its aim | pale pink, filled with pink from the foot, eyes open, small plates | the mark stands left of the pink part | the aim |
| Inside | orchid pink, happy eyes, large plates | the mark stands in the pink part | the aim |
| Over | red, eyes shut tight, a sweat drop, one more plate a side, a bent bar | the mark stands right of the pink part | the aim |
| No aim yet | lilac, collars only | no bar | none |

The bar is the whole scale of 0 to 21. The pink part is today's aim. The mark has a white middle and stands at the Load so far.

### The ground

The widget moves from violet to the card Sergio picked with set 3. On violet, the blue Sleep cell is lost.

| Home Screen | Ground | Edge | Dotted line | Words | Cell line |
| --- | --- | --- | --- | --- | --- |
| Light | soft light `#F3EEFF` | ink `#14102B`, 2 | violet `#5B2EFF` at 38% | ink | ink |
| Dark | ink `#14102B` | `#4B4180`, 2 | `#F1ECFF` at 30% | white | `#F1ECFF` |
| Tinted, clear | the one iOS gives | none | none | white | none |

- **Bars.** Light: an ink outline, 2, on white. Dark: an outline in `#F1ECFF`, with nothing behind. The fill under Sleep is the bar colour of Sleep's row: blue, orange or red. Load's aim is the bar colour of Load's row, `#F87FE4`. The mark is white with an ink line. `docs/three-cells.md` has the rows.
- **Dark, with no score.** The three are the dim body `#1B1638` with a dashed line `#8C84B8`, as on Black on the watch.
- **Tinted and clear.** iOS draws the widget in one colour. The one-colour rules of `docs/three-cells.md` hold: no Candy, bodies at 36%, what is not filled of Load at 16%, white eyes, numbers, lines and barbell. The bodies and the fills of the two bars are marked as the accent, so a tinted Home Screen gives them its colour. All else is white. Load's aim on its bar is the accent at 70%.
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

- **No score of today:** the three are white with a dashed line and two dashes. No arms, no bars, no words under them. "Open mTOR" stands under Tor, 14 bold, where the words would be.
- **An old score:** the three are dim and keep their numbers, with a solid line and shut eyes. No arms and no bars. "Open mTOR" under Tor.
- **Sleep or Load alone missing:** that cell is dashed with two dashes, with no bar and no words. The other two stay.
- **No aim yet:** Load is lilac, with no bar and no words under it.

### What stays

- What VoiceOver says, and that a tap opens Today.
- The medium widget "Body and food": Tor on violet, with kcal and protein left. It has no Sleep or Load.
- The large and small widgets and the Lock Screen.
- The scores, the aim rule and the colours of `docs/three-cells.md`.

## The change for task fuel-7b130e0c

One pull request. It needs build task 2 of `docs/three-cells.md` first: Sleep, Load and Tor in the Candy finish in FuelCore, with every colour of its table.

1. **Rules first.** In `docs/widgets.md`: the Body widget holds three cells in layout A, on the soft light card, with the sizes above. Take out "The medium and small widgets draw no Sleep or Load cell" for this widget, and the widths 124 and 106 for it. "Body and food" keeps its lines. In `docs/three-cells.md`: the medium Body widget draws the Sleep and Load cells, and Tor has his arms there in one colour too.
2. **A view of its own.** In `apple/PhoneWidget/Views.swift`, the Body widget gets its own view for layout A. `MediumView` stays for "Body and food" and loses its Sleep and Load sides. In `PhoneWidgets.swift`, `BodyWidget` uses the new view.
3. **The cells.** Sleep and Load are the FuelCore drawings of build task 2, at half the widget's height. Tor is 0.68 of the height, with his arms. Placed by "Sizes" above, with no organelles and no nucleus.
4. **Under the cells.** The same words as the large widget: the hours slept of the hours needed, and the aim. The same bars, as wide as the cell: `ScoreBar` and `ReadingBar` in `Parts.swift`, with Sleep's fill in the cell's colour and Load's aim in pink.
5. **The ground.** Soft light with an ink edge and ink words on a light Home Screen. Ink `#14102B` with the edge `#4B4180`, white words and the light cell line on a dark one. The dotted line as in "The ground". It follows light and dark, as the paper widgets do.
6. **One colour.** For a tinted or clear Home Screen: no ground and no dotted line, the one-colour drawings, and the bodies and the two bar fills marked as the accent.
7. **Every state:** a good day, under and over the aim, an aim that starts at 0, no aim, an old score, no score, and Sleep or Load alone missing.
8. **Tests.** The test in `test/today.test.mjs` that holds Tor's widths in `docs/widgets.md` to the smallest iPhone takes the new widths, 116 and 101, and checks Sleep and Load at 85 and 74. A FuelCore or widget test holds: the three fit at 321 by 148 with the widest numbers, and nothing is under 14.
9. **Pictures of the built widget.** `bash docs/widgets/source/render.sh` draws `docs/widgets/built/medium.png` again, with light, dark and one colour. Put them beside `widget-cells/1-layout-a.png` in the pull request.

Not tested until then: the widget on a real tinted and a real clear Home Screen. The pictures here draw what iOS is said to do there. The first build on Sergio's iPhone shows it.

## Drawing the sheets again

From the repo root, with Playwright 1.66.1 where Node finds it:

```
python3 -B docs/widget-cells/source/wide.py . OUT_FOLDER
node docs/widget-cells/source/shot.cjs OUT_FOLDER docs/widget-cells
```

`wide.py` takes the cells from `docs/three-cells/source/barbell.py`. That file is on the branch of pull request 286. Until it is on main, give a copy of that branch in place of the first `.`.

`shot.cjs` stops when two parts of a widget meet, when a part reaches the dotted line, or when words are under 14.
