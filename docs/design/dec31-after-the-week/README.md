# After the week

A design check, Dec 31, 2026. Drawings and a short spec. Nothing here is built. All numbers are made up.

Many changes merged this week: the three cells, the Sleep stages as percents, the note after lifting, heart rate zones, Tor on Train, the morning note and the two colors in Settings. Every screen was drawn again as it is on main and read beside the approved drawings in `docs/design` and `docs/three-cells.md`.

What Sergio settled stays as it is: the three cells with their plain finish, blue Sleep, lime Tor with his arms, Load's color and the card from Settings, orange for medium and red for bad.

## What was read

| Where | How many | How |
| --- | --- | --- |
| iPhone app | 115 screens and states, at the usual text and at the largest, 1.2 times | The real page in WebKit at 390 wide |
| iPhone app, not in that walk | The morning note at 390 and 320 wide and at the largest text. Today and the Sleep page on each of the four cards, on a good day and after a bad night | The same |
| iPhone widgets | Every widget and state on the four cards, in light and dark, and in one color | The widgets' own code, drawn on a Mac |
| Watch app | 39 screens and states, in the Light look and five in the Black look | The app's own views, drawn on a Mac |

## What was found

Five faults are real. Each is drawn below, today beside the fix.

| # | Where | The fault | The fix | Result |
| --- | --- | --- | --- | --- |
| 1 | A workout's page | The zones are numbered on the chart, again in a key, again on a bar, then listed in five rows, also those with no minutes | The key goes. Zones with no minutes share one line | About 100 points shorter for a walk |
| 2 | Load, Sleep, ATP, Last 7 days | The cell has the color chosen in Settings. Every chart of that score is pink, and over the aim is coral where the cell is red | Load's and Sleep's charts take the color of their cell | One color for one score |
| 3 | Focus mode | With no note, only "Last time" stands beside Tor, and the target waits under him. "None yet" is said twice | The target stands beside Tor. "None yet" is said once | 40 to 50 points shorter. The lime button is higher |
| 4 | Today | Before the readings are in: nine rows of dashes. In the first week: nine chips that say "No usual yet" | One line in place of the rows. The heading says "no usual yet" once | 9 repeats to 1 |
| 5 | Watch, Body | "Aim 11.5 to 14.5" stands under Sleep and names no score | "Load aim 11.5 to 14.5" | The line says whose aim it is |

No box, card or row in these fixes has a colored bar on its edge.

## 1. A workout's page says its zones once

![A workout's page, today and the fix](01-zones-once.png)

| Part | Why | What happens |
| --- | --- | --- |
| The key under the chart, "Zone 1 2 3 4 5" | The bands of the chart carry the same numbers, in the same tones | Removed |
| A row for a zone with no minutes, "Zone 5, 154 bpm and up, 0 min" | It adds a row and says nothing happened | Removed. One muted line names them: "No minutes in Zones 4 and 5" |
| The bar over the rows | It shows the share of each zone that had minutes | Unchanged |
| The rows of zones with minutes | They give the bpm range of each zone | Unchanged |
| The note under the rows | It says how zones count for Load | Unchanged |
| VoiceOver | The key is already hidden from it. The chart's label names the minutes in each zone | Unchanged |

When every zone has minutes, no line is added. When no zone has minutes, the card is as it is today for a workout with no heart rate.

## 2. Load's and Sleep's charts take the color of their cell

![The Load and Sleep pages, today and the fix](02-charts-in-the-cell-colour.png)

This week Load got a color of its own, chosen in Settings, and Sleep got its blue. The zones on a workout's page follow Load's color. The other charts were left pink, the look's color for body readings.

| Part | Today | The fix |
| --- | --- | --- |
| Load page, "Today so far": the line's dot and the area under it | Pink, pale pink | Load's color, Load's pale color |
| Load page, "How it has moved": the bars | Pink | Load's color |
| The same bars on a day over its aim, and "over that day's aim" in the key | Coral `#FF6B5E` | Red `#FF3B52`, as the Load cell over its aim |
| ATP opened, "Aim for Load": the part done so far | Pink | Load's color |
| Last 7 days, the Load bars and "Load" in the key | Pink | Load's color |
| Sleep page, "How it has moved": the bars | Pink | Sleep blue `#8FB1FF` |
| "Today's aim", the lime band and its key | Lime | Unchanged |
| The stages of last night: Deep, Core, REM | Violet, pink, aqua | Unchanged. They are parts of one night, not the score |
| The pages of the nine health readings | Pink | Unchanged. Pink stays the color of a body reading |
| "What made 12.6" on the Load page | Lime and pink, one for each workout | Unchanged |

Every bar keeps its ink border and its number, so no value is told by color alone.

This changes one rule of the look ("Daily body readings: pink dots"). It is built only on Sergio's yes: see "The choice for Sergio".

## 3. Focus mode fills the hole beside Tor

![Focus mode, today and the fix](03-beside-tor.png)

| Part | Why | What happens |
| --- | --- | --- |
| The target, under Tor's tile | With no flag, note or technique line, only "Last time" stands beside the tile. Half the row is empty | The target stands beside Tor, under "Last time" |
| "Last time: none yet" above "No history yet. Pick a weight…" | It says the same thing twice | Removed whenever the target starts with "No history yet." |
| An exercise with a flag, a note, a swap, a superset or a technique line | The words beside Tor are already as tall as he is | The target stays under him, as today |
| The card on Train | It has no target line, so it has no hole | Unchanged, but for "none yet" above |

The rule for the build: the target goes beside the tile when "Last time" is the only line there, or when no line is left there.

One thing was tried and dropped. Letting the words of the Train card run round the tile made the card 20 points taller, not shorter. The card stays as it is.

## 4. Today says "nothing yet" once

![Today, today and the fix](04-nothing-yet-once.png)

| Part | Why | What happens |
| --- | --- | --- |
| Nine rows with a dash each, while no reading is in | Nine rows that say nothing, under a card that already says "Still reading Apple Health." | One line in a card: "No readings from Apple Health yet today." The heading is "Health today" |
| "Edit" beside the heading, in that state | There are no rows to edit | Hidden until a reading is in |
| A day with some readings in and some not | A dash beside a number says which one is missing | Unchanged: the rows show, with dashes |
| Nine chips "No usual yet", in the first week | The same words nine times. Names wrap to two lines beside them | No chip. One line under the heading: "No usual yet: 4 of 7 nights are in." |
| The heading "Health today, against usual", in the first week | There is no usual yet | "Health today" |
| A reading that has no usual while the others have one | The chip tells that row apart | Unchanged: it keeps its chip |

The rows open their pages as today. An earlier day with no readings shows the same one line, without "yet today": "No readings from Apple Health that day."

## 5. The watch says whose aim it is

![The watch's Body screen, today and the fix](05-watch-load-aim.png)

| Part | Why | What happens |
| --- | --- | --- |
| "Aim 11.5 to 14.5" | It stands at the left, under Sleep. On the iPhone and the widgets the aim stands under Load | "Load aim 11.5 to 14.5" |
| "Aim under 10.5" | The same | "Load aim under 10.5" |
| "Morning aim", when the live number moved to another band | "Morning Load aim 11.5 to 14.5" needs a second line on the smallest watch | Unchanged for now |
| The line's place, size and weight | They fit the screen | Unchanged |
| VoiceOver | It reads the line | It reads "Load aim" |

## The choice for Sergio

| Choice | Recommended | The other way |
| --- | --- | --- |
| Fix 2: the charts of Load and Sleep | They take the color of their cell. A color picked in Settings then shows on every chart of Load | Keep pink for every chart, as the color of the body. Then only "over the aim" changes, from coral to the cell's red |

## Light and dark

| Where | Light | Dark |
| --- | --- | --- |
| iPhone app | The app has the Light look only (`docs/look.md`). Fixes 2 and 4 are drawn on a light card, Soft light | The same fixes on the dark card, Night blue. Fixes 1 and 3 have no card on screen and are drawn once |
| Watch | The Light look | The Black look, in picture 5 |
| Widgets | No fault found | No fault found |

## Each size

| Device | What changes |
| --- | --- |
| iPhone | Fixes 1 to 4 |
| iPad and a wide window of the iPhone app | The same cards in their two columns. Each fix is inside one card |
| Website on an iPad mini (744 × 1133, 1133 × 744) or a computer (1280 × 800 to 2560 × 1440) | Fix 3 only. The website has Train and focus mode. It has no Today and no pages behind it |
| Apple Watch | Fix 5 |
| The largest text, 1.2 times | Pictures 1 and 3 show it. Fix 4 removes the rows that wrapped most |

## Smaller ones, not drawn

| Where | What |
| --- | --- |
| Last 7 days, in its week, month and 6 months, at the usual text size | The text-size check reports that "ATP" runs out of its chart. It passes at the largest text, the only size it runs at on GitHub |
| Sleep page and ATP opened | One advice in two wordings: "Be asleep by 10:45 PM tonight. That gets you the 8:00 you need." and "Asleep by 10:50 PM. For 7:55 of sleep." The two times differ only in the made-up data: both pages read one value |
| Sleep page | A length of time is written three ways: "6:48 asleep", "3:50 h" and "7:42 of 8:00" |
| Sleep page | What he needed, "8:00", is on the first screen twice, and again on the row "Why you needed 8:00" |
| Watch, Body | "Morning aim" names no score either (fix 5) |

Still open from `docs/design/dec30-one-app`, and not drawn again: three names for resting heart rate, "no data yet" in three wordings, and no "ATP" above Tor on the medium widget.

## Looked at and left alone

- **The widgets.** Every state on the four cards, in light and dark. They match Today and `docs/widgets.md`.
- **The watch**, but for fix 5: Body in every state, Train, a set, rest, the note after lifting, Done, Food, Weight and Settings.
- **The morning note**, at 390 and 320 wide and at the largest text. "Skip" is on the first screen of each. On a phone 320 wide "Show my scores" needs a scroll, as its spec says.
- **The note after lifting** on Train, in focus mode and on the watch. It follows `docs/design/dec29-effort`.
- **Colors in Settings.** The card and Load's color reach Today, the three pages, the widgets and the watch.
- **Tor on the Train card.** As approved in `docs/design/dec30-tor-on-train`.
- **The largest text.** The walk finds no clash and no sideways scroll on any of the 115 screens at 1.2 times.
- **A finished workout on Train.** "After lifting" stands above the lime cell, so "Open the next day" is on the second screen. That order was approved, and the note is the next step there.

## Build tasks, in order

One pull request each. Every task is under half a day. Tasks 1 and 2 share `page/readings.js` and `page/today.css`: build 1 first. Task 4 shares `page/today.js` with task 2: build it after. Tasks 3 and 5 share no file with the others.

| # | Task | Touches | Tests | Note |
| --- | --- | --- | --- | --- |
| 1 | A workout's page: no key under the chart, one line for zones with no minutes | `page/readings.js` (the heart rate chart and the "What made" card), `page/today.css` (the key's rules) | `test/readings.test.mjs`, `test/browser/workout-pages.spec.mjs` | The line reads "No minutes in Zone 5", "in Zones 4 and 5", "in Zones 1, 4 and 5" |
| 2 | Load's and Sleep's charts in the color of their cell | `docs/look.md` and `docs/three-cells.md` first. Then `page/today.css`, `page/readings.js`, `page/today.js` | `test/readings.test.mjs`, `test/today.test.mjs`, `test/browser/load-page.spec.mjs`, `sleep-page.spec.mjs`, `week.spec.mjs` | Only on Sergio's yes. Load's color reaches a chart the way the zones get it. The table of fix 2 lists every chart, and the four that do not change |
| 3 | Focus mode: the target beside Tor, and "none yet" once | `page/train.js` (the open exercise) | `test/train.test.mjs`, `test/browser/train-tor.spec.mjs`, `train-focus.spec.mjs` at 390 and 320 wide and at the largest text | The lime button must stay above Previous and Next on the fullest card, as today |
| 4 | Today: one line with no readings, and "no usual yet" once in the first week | `page/today.js` (the health rows and their chip), `docs/today-health.md` | `test/today.test.mjs`, `test/browser/today.spec.mjs` | A day with some readings keeps its rows. A single reading with no usual keeps its chip |
| 5 | Watch: "Load aim" | `docs/watch-look.md` first. Then the aim's words in `apple/FuelCore` (`BodyFace`), and its tests | `swift test --package-path apple/FuelCore` | "Morning aim" stays. Draw the screen with `source/watch.sh` and check the smallest watch before the pull request |

No task changes a rule of food or training, what is stored, or what the iPhone sends the watch.

## Not pictured

- The fixes on an iPad or a computer. Each is inside one card, which keeps its width there.
- The watch with "Morning aim", and the watch at its smallest size.
- A real iPhone or watch. The iPhone screens are the real page in WebKit. The watch screens are the app's own views drawn on a Mac.

## Drawing them again

The pictures need the Playwright of `test/browser` (1.66.1) with its WebKit and Chromium, pngquant 3.0.3 and the Swift of Xcode. `<today>` is the day the commands run on, as 2026-12-31.

```
cd test/browser && npm ci && npx playwright install webkit chromium && cd ../..
export NODE_PATH=$PWD/test/browser/node_modules
node docs/design/dec30-one-app/source/pack.cjs <today> <pack.json>
bash docs/design/dec31-after-the-week/source/watch.sh <watch> <pack.json> <today>
AFTER=1 bash docs/design/dec31-after-the-week/source/watch.sh <watch after> <pack.json> <today>
node docs/design/dec31-after-the-week/source/fixes.mjs <watch> <watch after>
```

The screens that were read are drawn by the commands of `docs/design/dec30-one-app`, "Drawing them again", and by `source/extra.mjs` for the morning note and the four cards.

| File in `source/` | Does |
| --- | --- |
| `fixes.mjs` | Draws the five pictures. "Today" is the live page. "The fix" is the same page, changed in the browser |
| `extra.mjs` | Takes the screens the text-size walk does not reach |
| `watch.sh` | Draws the watch app's own views on a Mac, with no simulator. `AFTER=1` draws fix 5 |
