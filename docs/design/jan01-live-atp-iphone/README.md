# The live ATP on the iPhone

Drawings and a spec, Jan 1, 2027. Every number is made up.

**Sergio picked B on Jan 1, 2027. Build tasks 1 and 2 are built:** the rules are in the docs, and Today and ATP opened show the live number. As built: [Today at 390](built/today-390.png), [at 320](built/today-320.png) and [with the largest text](built/today-large.png), and ATP opened [at 390](built/atp-390.png), and [at 320 and with the largest text](built/atp-320-large.png). Tasks 3 and 4, the widgets, are built too: [Body](../../widgets/built/live-medium.png), [Body and food](../../widgets/built/live-medium-food.png), [large](../../widgets/built/live-large.png), [small and Lock Screen](../../widgets/built/live-small-and-lock.png) and [in one colour](../../widgets/built/live-one-colour.png).

Sergio, Dec 31, 2026: "The iphone should show me the live ATP/readiness score, not just the watch". A second task, fuel-69bfa0d7, makes the iPhone work the number out by itself. This file decides how it looks on Today, on ATP opened and on the widgets. Sergio picks from the pictures before anything is built.

**This rests on that task, which is not in this branch.** It is pull request 349, open on Jan 1, 2027. Until it is merged, the iPhone app has no live number of its own: no `liveNow` for the page, no section "Live ATP on the iPhone" in `docs/watch-sync.md`, and no wake for a new heart rate. Everything here about when the number is worked out, and so how old it can be, is taken from that pull request and cannot be checked in this branch. Build tasks 2 and 3 need it first.

It starts from what the watch does (`docs/body.md`, "ATP through the day" and "The four ranges of the live number"): Tor shows the live number in its own four ranges, and the morning one is a plain line, "This morning 72". The number is mTOR's own estimate, and no screen calls it anything else.

## The one choice

Where the morning number stands on Today's card. Tor shows the live number in both.

| | B. A line of its own (recommended) | A. Under Tor |
| --- | --- | --- |
| The morning number | One line under the three cells: "This morning 72" | "Morning 72" under Tor, between the words under Sleep and under Load |
| The card | One line higher: about 34 points at the usual text | As high as today, when both numbers have one color |
| Two ranges | The line says so: "This morning 48, which sets the aim" | The words under Load become "morning aim 8.5–11.5", on two lines |
| An old number | "From 9:40 AM. This morning 72" | "from 9:40 AM" over "Morning 72", under Tor |
| Largest text, and a phone 320 wide | Fits. A long line wraps to two | Does not fit. Three lines of words stand side by side and meet |

**B is recommended.** It fits at every text size and width, it uses the watch's own words, and it has room to say whose aim it is. A keeps the card as high as it is, but its words already stand under 4 points apart at the usual size once the aim says "morning", and they meet at the largest text.

![Today's card in both versions, with the two numbers in one range and in different ranges](01-today-two-versions.png)

## 1. Today's card

What is the same in A and B:

- **Tor shows the live number**, as the watch does: the number before it is rounded, such as 64, not the whole ten. That is `shown` of the number the app hands the page (`liveNow`).
- **Tor has the live number's four ranges.** On the iPhone he keeps the colors and arms he has there:

| Range | Shown | Tor | Arms |
| --- | --- | --- | --- |
| Charged | 75 to 100 | lime, eyes open, a spark on each side of them | up |
| Steady | 45 to 74 | lime, eyes open | up |
| Low | 15 to 44 | orange, eyes half shut | hands on his hips |
| Empty | 0 to 14 | red, eyes shut | hanging |

- **Happy eyes stay.** Once Load is inside its aim, Tor has happy eyes in Charged and Steady. In Low and Empty his eyes go on saying the range.
- **The morning number has a dot** in the color Tor had in the morning: lime for Go, orange for Ease off, red for Rest. The dot is 10 points wide, with a line round it in the color of the text. It is not a second Tor, and no word is written beside it. VoiceOver says both numbers with their words: "ATP 64 now, Steady, this morning 72, Go".
- **The aim stays the morning's.** So does its bar under Load, and so does the Load cell.
- **The button stays the morning's.** It is lime after a Go or Ease off morning and plain after a Rest morning, as today. In the fourth drawing above, Tor is lime at 52 and the button is plain, because the morning said Rest. The morning line with its red dot stands right above the button.
- **The card's message is only there with no morning ATP**, as today. Then there is no live number either, so a message and a live number never stand together.
- A tap on Tor opens ATP, as today.

What differs when the two numbers are in different ranges:

| | Same color as the morning | Another color than the morning |
| --- | --- | --- |
| B | "This morning 72" | "This morning 48, which sets the aim" |
| A | "Morning 72", and "aim 11.5–14.5" under Load | "Morning 48", and "morning aim 8.5–11.5" under Load |

This is the watch's rule: Charged and Steady are both lime, as Go is, so after a Go morning nothing is added.

## 2. ATP opened

![ATP opened in every state](04-atp-opened.png)

Today the page has Tor with the morning number, and further down a card with the live one. Here they are one:

1. **Tor, at the top, is the live number.** Beside him: "Right now", "As of 2:05 PM." and "mTOR's own estimate."
2. **"What moves it"**: Activity, Vitals and Sleep with their marks, and the sentence that sets it against the morning number. These are the rows of today's live card, without its number.
3. **"This morning"**: the morning number with its dot and its word, how far it is from his usual, that it sets today's aim and does not move, and the 7 night trend. Under one thin line, "What made it" with the four bars, as today.
4. Last 7 days, today's Load, tonight's bedtime and "How ATP is worked out" follow, as they are.

- The morning's word, such as "Go", is written on this page and not on Today. Here it names the dot.
- When Tor has another color than the morning had, the Load card's title reads "The morning's aim is Load 8.5 to 11.5" in place of "Aim for Load 8.5 to 11.5".
- The line "A change on your watch can show here an hour late, or later" goes. The iPhone no longer waits for the watch.

## 3. The widgets

Seven widgets show ATP. All of them get the live number in Tor. "Food left" and the Load circle show no ATP and do not change.

![The Home Screen widgets](05-widgets-home-screen.png)

![The large widget, in light and dark](06-widget-large.png)

![The Lock Screen widgets](07-lock-screen.png)

| Widget | Just worked out | Old |
| --- | --- | --- |
| Body, medium | Tor in his range. Under him its time, "2:05 PM", on the line "Open mTOR" has today | Tor with no sure color. "from 9:40 AM" under him, in bold |
| Body and food, medium | Tor in his range. No time: no line is free | Tor with no sure color, a little smaller, and "from 9:40 AM" under him |
| Large | Tor in his range. Under him its time, level with the words under Sleep and Load | Tor with no sure color, and "from 9:40 AM" |
| ATP, small | Tor in his range, over Load | Tor with no sure color. "Open mTOR" and "from 9:40 AM" in the place of Load |
| Lock Screen, line | "ATP 64, Steady · Load 4.2" | "ATP 64 at 9:40 AM · Load 4.2", with no word |
| Lock Screen, box | Tor with the number. "ATP, Steady", "Load 4.2", "aim 11.5–14.5" | Fainter Tor with shut eyes. "At 9:40 AM" in place of the first line |
| Lock Screen, circle | Tor with the number | Fainter Tor with shut eyes. No room for a time: VoiceOver says "ATP was 64 at 9:40 AM" |

- **Tor follows Today's rule on every widget.** His color, eyes, sparks and arms go by the live number's range, never by the morning band. Once Load is inside its aim he has happy eyes in Charged and Steady only. In Low and Empty his eyes go on saying the range. The last row of the first picture shows it. This replaces the widgets' rule of today, which goes by the morning band. An old number and no number have shut eyes and no arms.
- **A tap opens Today**, as now. Opening mTOR works the number out again.
- **No widget writes the morning number.** A widget has one free line at most, and the time of the number matters more there. Today and ATP opened have it.
- **The aim on a widget stays "aim"**, also when Tor has another color than the morning had. "morning aim 8.5–11.5" does not fit under a cell 74 wide or in the box. This is a known limit: on a widget, nothing says that the aim is the morning's.
- **The Lock Screen keeps its words.** In one color Tor's eyes and sparks say the range, and the line and the box write the word: Charged, Steady, Low or Empty.
- **Sleep and Load stay** when the live number is old. They are the day's, and only the live number has aged. The small widget is the exception, since its time needs the place of Load.
- **A tinted or clear Home Screen** draws the widget in one color. The rules of `docs/three-cells.md` hold. The sparks are white there, as on the Lock Screen. This was not drawn.
- The widest time, "from 10:40 AM", fits each widget at its smallest size. The pictures show it.

### How old the number on a widget can be

![A widget through an afternoon](08-how-old-a-widget-can-be.png)

A widget is a still picture. It changes when mTOR hands iOS a new one.

| When | How old the number can be |
| --- | --- |
| mTOR is open | Minutes. The number is worked out at most every 5 minutes, and a widget of the app in front is drawn again at no cost |
| mTOR is closed, the iPhone in use | About an hour. Apple Health wakes mTOR for a new heart rate [once an hour at most](https://developer.apple.com/documentation/healthkit/hkhealthstore/enablebackgrounddelivery(for:frequency:withcompletion:)), when iOS allows it |
| The iPhone is locked | As old as the lock. Apple Health is closed while the iPhone is locked, so nothing is worked out until the unlock |

- **iOS also limits how often a closed app may redraw a widget**: [40 to 70 times a day](https://developer.apple.com/documentation/widgetkit/keeping-a-widget-up-to-date) for a widget he looks at often. An hourly wake asks for 24 at most, and a saved workout for a few more. So the hourly wake is the limit that counts, not this one.
- **Not known:** how often iOS really wakes mTOR on Sergio's iPhone. "Once an hour" is Apple's upper limit, and iOS may wake it less. The first week on his iPhone shows it.
- **The Lock Screen is where the number is oldest.** He looks at it while the iPhone is locked, which is when nothing can be worked out. So the Lock Screen widgets are the ones that most often show a time.
- **A widget turns old by itself.** With each new picture mTOR also plans the old one, for two hours after the number was worked out. iOS shows it then with no new read, which costs none of the 40 to 70.

## 4. Every state

![Today's card in every state, in both versions](02-today-every-state.png)

| State | When | Today and ATP opened | Widgets |
| --- | --- | --- | --- |
| Just worked out | Under an hour old on the pages, under two hours on a widget | Tor in his range, with the morning line | Tor in his range |
| Old | Past that | Tor keeps the number and loses his color: the dim body on Night blue, white on the other three cards, eyes shut, no arms. The time stands with it: "From 9:40 AM." ATP opened leaves out "What moves it": the three marks are as old as the number | The same Tor, with "from 9:40 AM" |
| None yet today | There is a morning ATP and no live number of that day | As today: Tor shows the morning number in its three bands, with no sparks and no morning line. ATP opened adds a card: "No live number yet." | As today |
| No morning ATP | Last night gave none | As today: the dashed Tor and the card's message. There is no live number without a morning one. ATP opened keeps its small card, now headed "Right now": "No live number today. It starts from this morning's ATP, and today has none." | As today: the dashed Tor and "Open mTOR" |
| Past midnight | He is still up | The day goes on (`docs/body.md`, "Past midnight"): "Tue, Jan 15, until you sleep", with the live number and the morning line | The day goes on, as the widgets do today |
| A day before today | He looks back | As today: that morning's number. No live number is kept for a past day | Widgets show no past day |

- **Old, on the pages, is rare.** Opening mTOR works the number out. It stays old only while Apple Health has nothing newer or could not be read. ATP opened says what is known: "mTOR has no newer readings from Apple Health yet."
- **One hour on the pages, two on a widget.** The pages keep the cut-off they have (`LIVE_FRESH`). A closed app is woken once an hour at most, so at one hour a widget would lose its color for some minutes of most hours. At two hours a wake was missed.
- **The next morning**, before mTOR has read the night, the widgets show the look they have today for an old score: the dim Tor with yesterday's morning number and "Open mTOR".

## Light and dark, sizes and text

- **The app has one look in light and in dark.** A test holds that (`with the phone set to dark, the app looks the same`). So Today and ATP opened are drawn once.
- **The widgets** take the card chosen in Settings, which is the same in light and dark. Only the lower half of the large widget changes, to ink paper. The Lock Screen is drawn in one color by iOS.
- **The other three cards**, and the largest text, which is 1.2 times the usual:

![The largest text, a phone 320 wide and the three other cards](03-today-text-size-and-cards.png)

- **No text is under 14.** On Today and ATP opened the new words are 16, as the words under Sleep and Load are. On the widgets they are 14, as the aim is.
- **One Tor with a score to a screen.** The morning number is a number with a dot. The small Tors in "Last 7 days" are the chart's marks, as today.
- **No colored bar on any edge.** Nothing new has one.
- iPad and a wide window: Today's card keeps its place in the left column, and the morning line of B stands under the three cells there too. Not drawn. The website has no Today. The watch does not change.

## Choices made here that Sergio has not been asked about

- B over A, above.
- The dot beside the morning number. Without it, nothing on Today says why the button is plain or the aim low after a poor morning.
- Two hours before a widget's number counts as old, and one hour on the pages.
- The time stands on a widget only where a line is free: always on Body and the large widget, and only once old on the others.
- Happy eyes only in the two lime ranges.
- The morning's word is written on ATP opened.

## Build tasks

Each is one pull request. **Before 2 and 3: task fuel-69bfa0d7 (pull request 349) must be merged.** It gives the page `liveNow` and works the number out on the iPhone. 1 comes first. 2 and 3 need 1, and 4 needs 3.

| # | Task | Size |
| --- | --- | --- |
| 1 | **Rules first.** Write the choice Sergio made into `docs/today-health.md` ("Tor is the ATP score", "The message"), `docs/today-pages.md` ("ATP: this morning and right now") and `docs/widgets.md`. Say in `docs/body.md` that the iPhone's Tor now has the four ranges | S |
| 2 | **Today and ATP opened**, in the page. Tor from `liveNow.shown` with the four ranges, sparks and arms. The morning line with its dot. The states of section 4, and the card drawn again when a number turns old while the page is open. ATP opened in its new order. The live card of today goes: its three marks move to "What moves it", and with no live number a small card says so, as in section 4. VoiceOver's words. Tests in `test/today.test.mjs`, and browser tests for 390 and 320 wide and the largest text | M |
| 3 | **The live number in the widgets' copy.** The app writes the number, its time and its word into the copy the widgets read, each time it works the number out, and asks for new pictures only when what a widget shows has changed. `WidgetFace` in FuelCore says which of the states of section 4 holds, and plans the old picture for two hours after. Tests for each state and for the planned picture | M |
| 4 | **The seven widgets.** Tor in his range with his sparks, in color and in one color. The time under Tor on Body and the large widget. The old look on all seven, with the words of the table in section 3. VoiceOver's words. `bash docs/widgets/source/render.sh` draws every state again, to compare with the pictures here | M |

Not in these tasks: the morning number on a widget, "morning aim" on a widget, and a gauge that shows where in its range the number stands.

Not tested by any of them: how often iOS wakes mTOR on a real iPhone, and a real tinted or clear Home Screen. The first build on Sergio's iPhone shows both.

## Drawing the pictures again

The scripts draw the proposal over the app as it was before the build, so run them at commit `aa052e51`. From the repo root, with the Playwright of `test/browser` (1.66.1) installed there, and pngquant 3:

```
node docs/design/jan01-live-atp-iphone/source/draw.mjs
```

- Today and ATP opened are the app itself, opened in WebKit on the made-up phone of `test/browser`. `source/live.js` makes the proposal on the open page. No file of the app is changed.
- The widgets are drawn by `source/widgets.js` with the page's own cells, at the sizes of `docs/widgets.md`. They are drawings, not the widgets' code.
- `draw.mjs` stops with a list when text is under 14, when words meet or leave their card or widget, or when a screen has more than one Tor with a score. Version A is drawn though it does not fit, and each such drawing says so under it.
