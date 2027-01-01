# A softer color for a medium Sleep and ATP

Drawings only, Jan 1, 2027. Nothing here is built. Every number is made up.

Sergio, Jan 1, 2027, on Today's card with Sleep and ATP both orange beside a lilac Load: "I don't know how much i love the orange. Maybe the orange level is just faded lime and green with the eyes/arms, and we keep only the red level."

So the medium level loses its orange and becomes a faded version of the good color. Medium is a Sleep of 34 to 66 and Tor on Ease off (`docs/three-cells.md`). Good and bad stay: blue, lime and red. The eyes and the arms of each level stay, and now carry more of the message.

## The one choice

![Today's card on Night blue in the three choices, with today's orange last](1-three-choices.png)

| | 1. Each fades its own color | 2. Both in one faded green (recommended) | 3. Half full |
| --- | --- | --- | --- |
| A medium Tor | pale lime `#E3FA99` | faded green `#C9FD99` | pale lime `#ECFBB9` above, lime from the middle down |
| A medium Sleep | pale blue `#D2E0FF` | faded green `#C9FD99` | pale blue `#D9E4FF` above, blue from the middle down |
| The bar under Sleep | pale blue | faded green | blue |
| Told from good at a glance | Tor yes. Sleep only just | yes, both | yes, and the only one that shows in one color |
| On the four cards | Sleep is nearly lost on Soft light | holds on all four | the pale part of Sleep is nearly lost on Soft light |
| Beside Load | a pale Sleep looks like Load under its aim | clear of all five | looks like Load under its aim, on purpose |
| At 26 wide and as a dot | weak as a dot | weak as a dot | weakest: the dot cannot show a half |

**Choice 2 is recommended.** It is the only one of the three that stays 30 or more from every color it is checked against. It is also nearest to what Sergio asked for. The rest of this file says how each was tested.

Choice 3 is my own idea: the cell keeps its color and is only half full, as Load is under its aim. It is the clearest at Today's size and the only one that still shows on the Lock Screen. It loses where Tor is smallest, and it puts three half-filled cells side by side on a medium morning.

[Today's orange by itself](0-orange-today.png), for comparison.

## How it was tested

Two colors with two meanings should be 30 or more apart in CIE Lab. That is the floor the cells already use (`docs/three-cells.md`, "The two choices"), and the measure is `apart` in `apple/FuelCore/Sources/FuelCore/Face/CellLook.swift`. `source/colours.mjs` prints every number below. A number under 30 is in bold.

| Medium | Color | Number on it | From good | From red | Nearest Load color | Nearest pale Load | Nearest card | From an old score | From no score |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Today: orange, Tor | `#FF8A1F` | 7.8 to 1 | 80 | 51 | 45 (Sunny) | 65 (pale Sunny) | 51 (Sunshine) | 112 | 85 |
| Today: orange, Sleep | `#FF8A1F` | 7.8 to 1 | 116 | 51 | 45 (Sunny) | 65 (pale Sunny) | 51 (Sunshine) | 112 | 85 |
| 1: pale lime, Tor | `#E3FA99` | 16.2 to 1 | 40 | 103 | 39 (Sunny) | **25** (pale Sunny) | **20** (Sunshine) | 113 | 50 |
| 1: pale blue, Sleep | `#D2E0FF` | 13.9 to 1 | 31 | 93 | 36 (Turquoise) | **19** (pale Turquoise) | **11** (Soft light) | 80 | **20** |
| 2: faded green, Tor | `#C9FD99` | 15.8 to 1 | 38 | 112 | 36 (Spring green) | 30 (pale Spring green) | 31 (Sunshine) | 115 | 54 |
| 2: faded green, Sleep | `#C9FD99` | 15.8 to 1 | 97 | 112 | 36 (Spring green) | 30 (pale Spring green) | 31 (Sunshine) | 115 | 54 |
| 3: upper part, Tor | `#ECFBB9` | 16.7 to 1 | 55 | 97 | 49 (Jade) | **12** (pale Sunny) | **25** (Sunshine) | 105 | 34 |
| 3: upper part, Sleep | `#D9E4FF` | 14.5 to 1 | 34 | 92 | 38 (Turquoise) | **19** (pale Turquoise) | **9** (Soft light) | 82 | **17** |

What the numbers say:

- **Orange is far from everything.** That is what a softer color gives up. Every faded color that keeps its cell's own hue is nearer to good than orange is: 31 to 55, where orange has 80 and 116. Choice 2's Sleep is the exception, at 97, since a green Sleep is far from a blue one.
- **A pale blue has no room.** Sleep's blue is already a light color. Blue and white are only 51 apart, so no pale blue can be 30 from both. At 31 from blue it is 20 from a white cell with no score, and 11 from the Soft light card.
- **Only muddy colors pass every test in Sleep's own blue or Tor's own lime**: an olive and a slate. Sergio ruled those out on Dec 30, 2026: "Most of the black, brown, cocoa, etc are terrible colors for these. I want something fun and pretty".
- **One light green passes every test.** `#C9FD99` was found by a search over light greens between lime and Spring green. It is 38 from lime, 97 from blue, and 30 or more from each card, each Load color and each pale Load.

## 1. At a glance, on Today's card

The picture at the top has five days for each choice: all good, both medium, both bad, and a medium cell beside a good one each way.

- **Choice 1.** A medium Tor beside a good Sleep reads at once. A medium Sleep reads as a blue that lost its color, and beside Load under its aim it is one of two pale cells.
- **Choice 2.** Both medium cells read at once, beside blue, lime and red. Sleep is no longer blue on a medium night. Its cap, its shape and its name still say Sleep, as they do in orange today.
- **Choice 3.** The line across the cell reads at once. On a medium morning all three cells are part pale, since Load is under its aim then too.

## 2. Where Tor is small: the charts

![The last 7 days, a month, and Tor at 26 wide, in each choice](2-small-sizes.png)

Tor is 26 wide in the last 7 days on ATP opened and in a week of the week view. He has no arms and no number there. A day of a month or of 6 months is a dot 8 wide.

| | Tor at 26 wide | A dot 8 wide |
| --- | --- | --- |
| Today: orange | clear | clear |
| 1 | told apart, but soft | not told at a glance: the pale dot looks empty |
| 2 | told apart, a little clearer than 1 | not told at a glance from lime |
| 3 | weakest: the pale part is a cap about 10 high, with the eyes in it | not told: a dot cannot show a half |

**This is the honest cost of a faded color.** In a month, a medium day is no longer told from a good one by its dot alone, in any of the three. What still says it: the dot stands lower on the chart, the key names the color, and a touch on the chart gives the value and the word. Red days stay as clear as today.

## 3. The widgets and the watch

![The Body and ATP widgets, the watch in Black and Light, and one color](3-widgets-and-watch.png)

These are drawn with the app's own cell shapes, at the sizes of the built widgets and of the watch Ultra. They are not pictures of the built widgets or of a watch.

- **Widgets on Night blue**: as on Today. All three choices read.
- **Watch, Black**: a cell has no line there, and every faded color is bright on black. All three read. Choice 1's pale blue and pale lime are both near white, so Sleep and Tor look more alike than in 2 or 3.
- **Watch, Light**: the ink line holds each cell. Choice 1's pale blue is close to the ground inside its line.
- **One color**, on the Lock Screen and a tinted watch face: no color shows, today or after. In choices 1 and 2 only the eyes say medium, as today. Choice 3 still shows, because its upper part is dimmer.

## 4. For eyes that mix up red and green

![Each choice as seen with no green cones and with no red cones](4-red-green-eyes.png)

| Medium | From good: no green cones | no red cones | From red: no green cones | no red cones |
| --- | --- | --- | --- | --- |
| Today: orange, Tor | **18** | 36 | 31 | 52 |
| Today: orange, Sleep | 115 | 107 | 31 | 52 |
| 1: pale lime, Tor | 34 | 42 | 32 | 56 |
| 1: pale blue, Sleep | 32 | **28** | 64 | 54 |
| 2: faded green, Tor | 35 | 42 | 31 | 56 |
| 2: faded green, Sleep | 87 | 90 | 31 | 56 |
| 3: upper part, Tor | 47 | 58 | 36 | 51 |
| 3: upper part, Sleep | 35 | 31 | 63 | 54 |

- **Orange is the weak one here.** With no green cones, an orange Tor is only 18 from a lime one. Each faded Tor is 34 or more, because it differs from lime in lightness, not in hue.
- **Red stays apart.** Each faded color is 31 or more from red for both kinds of eye, as orange is.
- The first green tried for choice 2 was a deeper one, `#AED97E`. It was only 19 from red with no green cones, so it was dropped for the lighter `#C9FD99`.

## 5. Not switched off, old or missing

![A medium cell beside an old score and no score, on the four cards](5-not-off-old-or-missing.png)

An old score is the dim body with a dim number. No score has a dashed line and two dashes, on a dim body on Night blue and a white one on the light cards.

- **Old.** No choice comes near it: every faded color is 80 or more from the dim body. A faded cell is lighter than a good one, and an old one is darker.
- **Missing.** Choice 1's pale blue Sleep is 20 from a white cell with no score, and 11 from the Soft light card. On Soft light it looks empty. Its solid line, its eyes and its number are what say it has a score. Choice 3 has the same weak spot in its upper part only. Choice 2 is 54 from white.

## 6. Beside Load's five colors, on the four cards

![Today's card on a medium day, in each of Load's colors and on each card, for the three choices](6-load-and-cards.png)

Each card is a medium day with Load under its aim. Load is pale then, with its color rising from the foot, so that is the Load a faded cell is most like. The last column is Load with no aim, in lilac.

| | Nearest Load color | Nearest pale Load | Night blue | Soft light | Sunshine | Violet |
| --- | --- | --- | --- | --- | --- | --- |
| 1: pale lime | 39 (Sunny) | **25** (pale Sunny) | 118 | 58 | **20** | 176 |
| 1: pale blue | 36 (Turquoise) | **19** (pale Turquoise), **21** (pale Grape) | 79 | **11** | 69 | 115 |
| 2: faded green | 36 (Spring green) | 30 (pale Spring green) | 121 | 63 | 31 | 180 |
| 3: upper part, lime | 49 (Jade) | **12** (pale Sunny) | 109 | 43 | **25** | 161 |
| 3: upper part, blue | 38 (Turquoise) | **19** (pale Turquoise), **22** (pale Grape) | 81 | **9** | 67 | 117 |

- **Choice 1** puts a pale Sleep beside a pale Load with two meanings: medium, and not filled yet. With Grape, the color a new install has, they are 21 apart.
- **Choice 2** is clear of all five colors, their pale tints and lilac. Its nearest is Spring green, at 36, and that pair is two greens side by side.
- **Choice 3** is near Load's pale tints on purpose: pale means not full on all three cells.
- **Violet**: no faded color is near it, so none needs the light edge. In choice 3 a medium Sleep keeps the light edge its blue has today.

## 7. Clearer eyes

![The half-open eye as it is, and with a lid line](7-clearer-eyes.png)

The medium eye is a half circle, 5.2 wide in the box of 56. At 26 wide it is just over 2 px. With less color to lean on, it gets a lid line: a straight ink line across its top, 7.6 long and 1.9 thick, on Tor and on Sleep.

- At 26 wide the medium eyes become two short dashes, where good has two dots and bad two thin curves.
- In one color it is the only sign of medium in choices 1 and 2, and the lid line makes it plainer. The picture has a panel for them and one for choice 3, which has its dimmer upper part as well.
- **Recommended with any choice.** The arms stay as they are: hands on his hips is already unlike flexing and hanging.

## 8. The live number

![Tor in the live number's four ranges, in each choice](8-live-number.png)

The live number has four ranges (`docs/body.md`, "The four ranges of the live number"). Two are good, so only one changes:

| Range | Shown | Today | After, with choice 2 |
| --- | --- | --- | --- |
| Charged | 75 to 100 | lime, eyes open, two sparks | the same |
| Steady | 45 to 74 | lime, eyes open | the same |
| Low | 15 to 44 | orange, on the iPhone and on the watch, eyes half shut. Only the band word beside him on the watch face is sun | faded green, eyes half shut with the lid line. The band word is faded green too |
| Empty | 0 to 14 | red, eyes shut | the same |

Charged and Steady are still told apart by the sparks alone, as today.

## Every other place orange means medium

With choice 2. Nothing else in the app uses the orange of the cells.

| Place | Today | Becomes |
| --- | --- | --- |
| The Sleep cell: Today, the top of the Sleep page, the large widget, the Body widget, the watch's Body screen | orange | faded green |
| Tor: Today, the top of ATP opened, the large, Body, Body and food and ATP widgets, the watch's Body screen and face parts | orange | faded green. His fists too |
| The bar under Sleep: Today, the large widget and the Body widget | orange on a medium night | faded green |
| Tor in a chart, 26 wide: the last 7 days on ATP opened, and a week of the week view | orange | faded green |
| The dots of a month and of 6 months | orange | faded green |
| The key under those charts, "ease off" | an orange dot | a faded green dot |
| The band word on the watch face's rectangle, "Ease off" | sun text on a dark face, not orange | faded green text. Go stays lime and Rest stays coral |
| The live number in Low, on the watch | Tor is orange, as on the iPhone. The band word beside him is sun (the row above) | Tor and the word are faded green |
| The dot beside "This morning 48", once the live number is on the iPhone (`docs/design/jan01-live-atp-iphone`) | orange | faded green |
| The example in Settings, under "Colors" | shows a good day | no change |
| The Lock Screen, a tinted Home Screen and a tinted watch face | one color | no change, but for the lid line |

Sun stays where it means something else: not synced, a reading worse than usual, and Lowering.

The faded green is 15.8 to 1 under ink, and 18.0 to 1 as text on black. It is 1.1 to 1 on a light ground, so it is never text there. No light ground has the band word in color today.

## Recommendation

**Choice 2, with the lid line.**

- It is what Sergio asked for: a faded lime and green, with the eyes and the arms, and only red kept.
- It passes every distance test. Choices 1 and 3 each fail on the Soft light card and beside Load's pale tints.
- It is one color with one meaning. A faded green cell says medium on Sleep and on Tor, as orange does today.
- It is the smallest build. The color is one value. The lid line is a small drawing change, in the page and in the one eye function the iPhone widgets and the watch share.

What it gives up, said plainly:

- A medium day is quieter than in orange, everywhere. That is the wish.
- A medium dot in a month is not told from a good one at a glance.
- In one color, medium is still said by the eyes alone. Only choice 3 would change that.

## Build tasks

Each is one pull request. They wait for Sergio's pick. These are written for choice 2.

1. **Rules first.** In `docs/three-cells.md`: every place that says orange for medium says faded green `#C9FD99`. That is the tables of "What he picked", "Sleep", "Tor's arms" and "Every colour, in one place", and the words of "The pages behind the cells", "The charts of Sleep and Load" and "The two choices", and "The finish and the colours" gets the lid line. The same words in `docs/today-health.md`, `docs/look.md`, `docs/widgets.md`, `docs/widget-cells.md` and `docs/body.md`, where the band word and the live number's Low go from sun to faded green.
2. **The color in FuelCore, and the eyes.** In `Face/CellLook.swift`, the medium color becomes faded green under a name of its own, and `orange` goes. `BodyFace.Band.colour` in `apple/Watch/Look/Look.swift` takes it for Ease off, in place of sun. The lid line goes in the half-open case of the eye function in `apple/Widget/TorPart.swift`, which draws the eyes of Tor and, through `CellParts.swift`, of Sleep. `Face/Tor.swift` and `Face/Mito.swift` only say which eyes a cell has, and do not change. FuelCore's tests of the cell colors run on the new value.
3. **The page.** In `page/style.css` the token `--orange` becomes a token named for what it says, with the new value. `SLEEP_LOOK` and `TOR_LOOK` in `page/today.js`, the dots and the key in `page/today.css`, and the half-open eye in `torShapes` and `cellEyes` follow. `docs/three-cells/source/barbell.py` gets the new named value, since `test/today.test.mjs` holds the page's tokens to it, and the browser test of `docs/look.md` holds the new token.
4. **Pictures of the built screens.** `bash docs/widgets/source/render.sh` and `bash docs/three-cells/source/built.sh` draw the widgets and the cells again. Then one look at the watch itself, in Black and Light.

If Sergio picks choice 3 instead, tasks 2 and 3 grow: the half fill is new drawing code for Sleep and Tor in FuelCore and in the page, and a rule for the dots, which cannot show it.

## Drawing the pictures again

From the repo root, with the Playwright of `test/browser` (1.66.1), its WebKit, and pngquant 3:

```
node docs/design/jan01-medium-color/source/draw.mjs
node docs/design/jan01-medium-color/source/colours.mjs
```

`draw.mjs` opens the app from this repo on the made-up phone of `test/browser`. `medium.js` makes each choice on the open page, so Today's card and the charts are the app's own. The single cells, the widgets and the watch are drawn with the page's cell shapes. `colours.mjs` prints the tables of distances. Nothing here changes the app.
