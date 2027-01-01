# The faces for a half full Sleep and ATP

Drawings only, Jan 1, 2027. Nothing here is built. Every number is made up.

Sergio, Jan 1, 2027, on `docs/design/jan01-medium-color`: "i like the half full look. We should change the eyes on them, half full sleep a bit more open, medium to what red is, then the red tired to look more tired. And maybe something to half full atp".

So half full is settled for a medium Sleep and a medium Tor. The cell is pale above and has its own color from the middle down. Orange goes. Three faces are left to pick. Good faces stay as they are.

## The three picks

![Today's card on a good, a medium and a bad day, for each face](1-pick-the-faces.png)

The picture is made for an iPhone. Each pick shows Today's card on a good, a medium and a bad day. Under each face are its three levels side by side.

| Pick | First face | Second face | Recommended |
| --- | --- | --- | --- |
| 1. Medium Sleep | **1A.** The eyes red has today: wide open, with a line under each | **1B.** Softer: three quarters open under a flat lid, no lines | **1B** |
| 2. Bad Sleep | **2a.** Heavy lids, and two lines under each eye | **2b.** Heavy lids with one line, a yawn, and the cap slipping down his head | **2b** |
| 3. Medium ATP | **3a.** One arm up as on a good day, one hanging as on a bad one | **3b.** One eye open and one half shut, arms on his hips as today | **3a** |

Why these three:

- **1B.** With 1B, lines under the eyes belong to a bad night alone. Each level then has one sign: shut and smiling, open under a lid, heavy with lines. 1A is what Sergio's words say, and it works too. Its wide eyes look more alarmed than a medium night is.
- **2b.** The slipping cap changes his outline, so a bad night shows on the watch and in one color, where the eyes are a few pixels. The yawn is what makes it fun. 2a says it with the eyes alone, and its two lines run together at watch size.
- **3a.** It says half charged with the two poses he already has. 3b reads as a wink, and it does not show at 26 wide.

Bad Tor stays as he is. The new medium Tor has one arm hanging as he has, but he is lime and half pale, and bad Tor is red.

## The three levels side by side

![Sleep and Tor at good, medium and bad, for today's face and each new one, on Night blue and Soft light](2-side-by-side.png)

The first column of each row is today's face in the half full cell.

- **Sleep** reads in order with every pair: the eyes go from shut, to open, to heavy.
- **1A beside 2a** is the closest pair: round eyes with one line, then lidded eyes with two. It holds at this size and is weak on the watch.
- **Tor** reads in order with both. In 3a his arms alone go up, half, down.

## Today's card on the four cards

![A medium and a bad day on Night blue, Soft light, Sunshine and Violet](3-four-cards.png)

The faces are drawn in ink and white, so they hold on all four cards. The white of the eyes is clear on the pale part of a medium Sleep and on red.

## The widgets, the watch and one color

![The large and Body widgets, the watch in Black and Light, and one color](4-widgets-and-watch.png)

Drawn with the app's own cell shapes, at the sizes of the built widgets and of the watch Ultra. These are not pictures of the built widgets or of a watch.

| Place | Cell size | What shows |
| --- | --- | --- |
| Large widget | 78 and 76 | every face reads, as on Today |
| Body widget | 74 and 101 | every face reads. Tor is largest here, and 3a is at its best |
| Watch, Black and Light | 57 | 1A and 1B are told apart. 2a's two lines run together. 2b's cap and yawn show |
| One color | 57 | the half still shows, as a dimmer upper part. 2b's cap shows. The eyes are faint in all |

Tor has no arms on the watch or in one color. So 3a is today's medium Tor there, and the half fill alone says medium.

## Where Tor is small

![Tor at 26 wide, the last 7 days, and three ways to draw a medium day as a dot](5-small-sizes.png)

- **Tor at 26 wide**, in the last 7 days and in a week of the week view. He has no arms and no number. The pale part is about 10 high with the eyes in it, and it is told from good and bad. Neither 3a nor 3b adds anything at this size.
- **A dot 8 wide**, for a day of a month or of 6 months. A dot cannot be pale above: pale lime on a white card looks empty.

What the dot could do:

| | A medium day | Told from good at 8 wide |
| --- | --- | --- |
| **D1. Half a dot** (recommended) | white above, lime below, in the ink ring | yes: it looks lighter than a full dot |
| D2. A lime middle | a white dot with a lime middle | yes, and about the same as D1 |
| D3. A smaller dot | lime, 5 wide | yes, but size has no meaning elsewhere |

**D1 is recommended.** It is the cell's own idea, and the key under the chart can show the same half dot beside "ease off". At 8 wide D1 and D2 look alike, so the choice is about the key. White is used, not pale lime, since the chart's card is white.

## The pale part of Sleep on Soft light

![A medium Sleep on Soft light with the first pale, a deeper pale, and a line](6-sleep-on-soft-light.png)

Soft light is nearly white, and so is a pale blue. Distances are in CIE Lab, where 30 is the floor for two colors with two meanings (`docs/three-cells.md`, "The two choices").

| | From the Soft light card | From Sleep's blue | From a white cell with no score |
| --- | --- | --- | --- |
| P1. The first pale, `#D9E4FF` | 9 | 34 | 17 |
| **P2. A deeper pale, `#C9D9FF`** (recommended) | 15 | 27 | 24 |
| P3. The deeper pale and a 1 px ink line where the blue starts | 15 | 27 | 24 |

- **No pale blue passes both.** Blue and the card are only about 40 apart. A pale that is 30 from blue is 12 or less from the card.
- **P2 is recommended**, and every other picture here is drawn with it. The pale part is a little plainer on Soft light, and the half is still clear on every card.
- What holds the cell on Soft light is its ink line, the white of its eyes and its number. A cell with no score has a dashed line and no eyes open.
- P3's line makes the cell busier and is not needed.

Tor's pale, `#ECFBB9`, stays. It is 43 from the Soft light card.

## The live number

The live number's Low range (15 to 44) has the medium look. It takes the half full body and the face picked in 3, on the iPhone and on the watch. Charged, Steady and Empty stay as they are.

## Build task

One pull request builds all of it. It waits for Sergio's picks, and is written for 1B, 2b, 3a, D1 and P2. A different pick changes only the step that names it.

**Build the half full medium cells and their faces.** In this order:

1. **Rules first.** `docs/three-cells.md`: medium is half full, not orange. That is the tables of "What he picked", "Sleep", "Tor's arms" and "Every colour, in one place", and the words of "The pages behind the cells", "The charts of Sleep and Load" and "Where colour cannot show". Add the two pales, `#C9D9FF` for Sleep and `#ECFBB9` for Tor, and the height where the color starts: 23 in the box of 56. Say the same in `docs/today-health.md`, `docs/look.md`, `docs/widgets.md`, `docs/widget-cells.md` and `docs/body.md`. The band word "Ease off" on the watch face stays sun, as today.
2. **FuelCore.** In `Face/CellLook.swift`, `orange` goes. A medium Sleep and a medium Tor get their good color, a pale one and the height 23. In `Face/Mito.swift`, the medium eyes are the lidded ones (1B) and the bad eyes the heavy ones with one line, with the slipped cap and the yawn (2b). In `Face/Tor.swift`, Ease off gets the pose with one arm up and one down (3a). The sizes are in `source/faces.js`: `eyeSoft`, `eyeHeavy`, `CAP_SLIPPED`, `YAWN` and `armsHalf`. FuelCore's tests of the cell colors and poses follow.
3. **The widgets and the watch.** `apple/Widget/CellParts.swift` and `apple/Widget/TorPart.swift` draw the half fill, the new eyes, the cap, the yawn and the arms. The half fill is drawn as Load under its aim is. In one color the upper part is dimmer, as Load's is. The band word's color in `apple/Watch/Look/Look.swift` does not change.
4. **The page.** In `page/style.css` the token `--orange` goes, and the two pales come in. In `page/today.js`: `SLEEP_LOOK`, `TOR_LOOK`, `TOR_POSES`, `cellEyes`, `sleepShapes` and `torShapes` draw the same as step 2, with `cellBody`'s pale and level for the half. `chartTor` is half full at 26 wide. The dot of a month and the key's "ease off" dot in `page/today.css` are half white and half lime (D1). `docs/three-cells/source/barbell.py` and `set.py` get the same values, since `test/today.test.mjs` holds the page to them.
5. **Tests.** `test/today.test.mjs` for the page's shapes and tokens, the browser test of `docs/look.md` for the tokens, and `swift test --package-path apple/FuelCore`.
6. **Pictures of the built screens.** `bash docs/widgets/source/render.sh` and `bash docs/three-cells/source/built.sh` draw the widgets and the cells again. Then one look at the watch itself, in Black and Light.

Checks for that task:

- A Sleep of 34 to 66 and Tor on Ease off are half full on Today, the pages behind them, the four widgets, the watch and the charts. Nothing is orange.
- Good cells and bad Tor look as they do today.
- The three levels are told apart on each of the four cards, on the watch in Black and Light, and in one color.
- The page and FuelCore draw the same shapes: the test that holds the page to `barbell.py` passes.

## Drawing the pictures again

From the repo root, with the Playwright of `test/browser` (1.66.1), its WebKit, and pngquant 3:

```
node docs/design/jan01-half-full-faces/source/draw.mjs
```

`draw.mjs` opens the app from this repo on the made-up phone of `test/browser`. `medium.js` of `docs/design/jan01-medium-color` makes the half full cell on the open page, and `faces.js` the faces. So Today's card and the charts are the app's own. The single cells, the widgets and the watch are drawn with the page's cell shapes. Nothing here changes the app.
