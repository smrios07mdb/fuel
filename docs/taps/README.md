# What opens when you tap a score on the watch, or a muscle

A design, Dec 27, 2026. Nothing here is built yet. Sergio saw the pictures on Dec 27 and chose "Build all 5 tasks", so the five tasks at the end are to be queued.

Sergio asked for it on Dec 24, about mTOR's screens: "make them all clickable". The pages behind Today are drawn and built (`docs/today-pages.md`). This file does the same for the two places that still opened nothing on Dec 25, and uses those pages' layout and words. It follows `docs/declutter.md`: names on top, no Ease off or Rest sticker, few words.

Every number, exercise and workout in the pictures is made up. The made-up day is Friday, Jan 18.

## What looks tappable and opens nothing

Checked on main on Dec 27 (commit `91490de`), in the code and on a made-up phone.

![The watch's Body screen, Sets per muscle and Day by day, as they are now](01-what-opens-nothing.png)

| # | Where | What a tap does now | In this design |
| --- | --- | --- | --- |
| 1 | Watch, Body: the Sleep, ATP and Load drawings | Nothing | Each opens a short page |
| 2 | Watch, Body: the HRV and Rest HR tiles | Nothing. They are drawn as the button under them is | Each opens the same short page. Its own build task |
| 3 | Progress, Sets per muscle: the three muscle rows | Nothing. Only "All 8 muscles" opens | Each opens that muscle's page |
| 4 | Progress, Sets per muscle, all muscles: every row | Nothing | The same page |
| 5 | Progress, Day by day: the seven day rows | Nothing. Only the lime "Open Thu, Jan 17" works | A day so far opens that day in Foods. No new page |

Looked at and left as they are, because they are facts with no arrow, or have a button that works:

| Where | What | Why it stays |
| --- | --- | --- |
| Foods | "kcal left" and "g protein left" at the top | Numbers with bars. "Carbs and fat" under them has the arrow |
| Foods | The name in a row of "Fits what is left" | Its "Add" button is the action. A whole row that logs food would log by accident |
| Train | "Last time" under an exercise, and the fibre blocks at the top | A line of text and a drawing of progress |
| Train | The rows of "Logged before the plan changed" | A list of old sets with no arrow. There is nothing more to show |
| Progress | The cards on Weight, Food and Training, and the rows of "Best set" | Figures and charts. The charts answer a touch with their values |
| Watch, Food | The cell ring | A drawing. The meal rows under it are the taps |
| Watch, Today's workout | The exercise rows and "+ 3 more" | The crown scrolls them, and "Start" is the one action |
| Watch, Done | The four tiles | `docs/watch-look.md` says "not tapped" |

Everything else on Foods, Train, Progress and the watch is a button and works. `source/audit.cjs` lists the boxes on the page that are no button, and a person reads the list.

## Watch: one short page per score

![Body now and with arrows, in Light and Black](02-watch-body.png)

- **The arrow means it opens a page**, as on Today. Each name gets it, and each tile.
- The whole column is the button: the name and its drawing, 60 by 79 points. A tile is about 90 by 48. Nothing else on Body moves.
- VoiceOver says the score as now and adds "Open" with the page's name.

![Sleep, ATP and Load in Light: as each opens, and the whole page](03-watch-pages-light.png)

![The same in Black](04-watch-pages-black.png)

Each page gives four answers in the same order:

1. **The number now**, in the same drawing as on Body.
2. **Normal for you or not**, in words, with one line under it. Then the bar from the iPhone pages: a band for the normal range, a full mark for now, an open mark for the usual.
3. **The week**: seven bars, today last and outlined.
4. **One line on what to do.** It is the last line, so the crown scrolls about one line to bring it in.

| Page | Under the words | The bar | The week | What to do |
| --- | --- | --- | --- | --- |
| Sleep | Hours asleep of hours needed | Normal range of the score | Seven nights. The dashed box is the normal range | When to be asleep |
| ATP | This morning's number. Tor shows the live one, as on Body | Normal range of the morning score | Seven mornings in Tor's three colours | The Load to aim for |
| Load | The aim | 0 to 21 with the aim in lime, as on Today | Seven days. Coral is a day over its aim | How much more fits, or reaches the aim |

No sentence says Go, Ease off or Rest. Tor's colour says it, here as on Body.

![The way back, Load under the aim, ATP on a low morning, and the HRV tile's page](05-watch-more.png)

- **The way back** is a tap on the top left corner, or a swipe from the left edge. The corner's tap area is 60 by 44 points.
- **The HRV and Rest HR tiles** open the same page with the number in place of a drawing. Rest HR reads the same way with its own numbers.
- Words are 14 or more. The words that answer and the last line are 16. The check in `source/draw.cjs` found nothing under 14 and no contrast under 4.5 to 1.

### When something is missing

![No night, fewer than 7 nights, no ATP, no aim and no Load](06-watch-empty.png)

| Page | What is missing | What it shows |
| --- | --- | --- |
| Sleep | No night read | "No sleep read", the normal range, the nights before with a gap, "Wear your watch to bed." |
| Sleep | Fewer than 7 nights | The score and hours, "No usual yet", "4 of 7 nights are in.", the nights so far |
| ATP | No score today | Tor asleep, "No ATP today", "Needs last night's readings.", the mornings before |
| ATP | Fewer than 7 nights | Tor asleep, "Learning your usual", "4 of 7 nights are in." No week |
| Load | No aim yet | The Load, "No aim yet", "4 of 7 days are in", the days so far |
| Load | None today | "No Load today", "Needs heart rate from your watch.", the days before |

No program changes nothing on these pages: no line on them names a workout. With Apple Health not connected, Body shows its own message as now and has nothing to open.

## Progress: one page per muscle

![The rows of Sets per muscle, now and with arrows](07-muscle-rows.png)

Each row becomes a button with the arrow. "On target" keeps its chip, with the arrow after it.

![One muscle on iPhone, in Light and Dark](08-muscle.png)

The page opens from a row and goes back to the same place. Four cards, in the order of the pages behind Today:

1. **Sets this week against the aim.** The row itself, larger: the number, the aim, the bar, how far short and when it was last trained.
2. **The last weeks.** One bar a week, up to 8, with the aim as the dashed box. The title states the finding. This week's bar is dashed until Sunday.
3. **Where the sets came from.** One row an exercise, with its sets and the day. A set that counts half says so. A row opens that exercise's chart in Training, which is built.
4. **What to add.** How many sets reach the aim, and what the next workout in the program brings. One row opens Train. There is no lime button.

![On aim, sets that count half, never trained, first week, and no program](09-muscle-states.png)

| State | What the page shows |
| --- | --- |
| On aim | "Nothing to add." and how many more sets stay inside the aim |
| Over the aim | The bar in coral, how many over, and "No more this week." Not drawn |
| Never trained | The first card and "What to add", which names the exercises for that muscle in the program |
| First week of a program | "No earlier week yet." in place of the chart |
| No program, or one without an aim | Progress has no "Sets per muscle" today, so there is no row to open. This stays |

### What each device shows

![iPad mini 6, upright and sideways, and Dark](10-muscle-ipad.png)

![The website on a small laptop and on a 32 inch monitor](11-muscle-website.png)

- **iPhone**, 390 wide: one column. Nothing scrolls sideways.
- **iPad mini 6**, upright (744 by 1133) and sideways (1133 by 744): two columns. Now and "What to add" on the left, the weeks and the exercises on the right.
- **Website**, from 1280 by 800 to 2560 by 1440: the same two columns, no wider than 1,040 and centred. The website has Progress, so it has this page.
- **Apple Watch**: nothing. The watch has no Progress.
- Text is 16 or more, but the "On target" chip, which is 14 as everywhere in the app. Rows and buttons are 44 or more.

**Dark** is drawn for every size. The iPhone app and the website are Light only today. Dark for the whole app is its own build (`docs/today-pages.md`, task 11), and this page does not wait for it. The watch pages are built in Light and Black, as the watch app has both.

## Day by day: the day rows

![The day rows now and with arrows](12-day-by-day.png)

A day so far gets the arrow and opens in Foods, as the lime button does for one day. Days to come stay as they are. The build keeps "931 of 2,600 so far" on one line, which the drawing does not.

## What mTOR already has, and what is new

**Nothing here needs a new reading.**

| For | Already there | New |
| --- | --- | --- |
| Watch pages | Today's three scores, the aim, the live ATP, this morning's ATP, the usual heart rate variability and its range, resting heart rate | The iPhone has the rest and does not send it yet: seven days of each score, each score's usual and normal range, hours asleep and needed, tonight's bedtime, and how many nights are in. The pack grows (`docs/watch-sync.md`, "Body in the pack"). The watch works nothing out |
| Muscle page | The ticked sets with their dates, each exercise's muscles and shares, the aim of the current program, the next workout | New sums in the page: sets by week for one muscle, sets by exercise, and what the next workout adds. Earlier weeks are held against the current program's aim |

**Needs new data, and is not in this design:** how sore a muscle is, and an injury. Both would need a note from Sergio. The first muscle picture marks this with a dashed box.

## Proposed build tasks

Each is one pull request. S is about half a day for a worker, M about a day.

| # | Task | Size |
| --- | --- | --- |
| 1 | iPhone to watch: the pack carries the week, the usual and the normal range of each score, the hours, the bedtime and the count of nights. `docs/watch-sync.md` first, then FuelCore with tests | M |
| 2 | Watch: the arrows on Body and the Sleep, ATP and Load pages, in Light and Black, with the way back, VoiceOver and the six empty states. Needs task 1. Its pictures need a watch simulator | M |
| 3 | Watch: the HRV and Rest HR tiles open the same page. Needs tasks 1 and 2 | S |
| 4 | Progress: each muscle row opens the muscle page, with its four cards, the states above, two columns from 700 wide, and tests | M |
| 5 | Progress, Day by day: a day so far opens that day in Foods | S |

Tasks 4 and 5 share `page/progress.js`, so they run one after the other. Tasks 1 to 3 share no file with them.

## Choices Claude made that Sergio has not been asked about

He was asked about the pictures as a whole, and said to build all five tasks. Ask before building anything here that turns out to matter:

- That the last line of a watch page needs about one line of scrolling. Smaller bars would fit it without.
- That the ATP page sets this morning's number against the normal range, while Tor shows the live one.
- Every line of advice: "Asleep by 10:50 PM.", "Aim for Load 11.5 to 14.5.", "1.9 more still fits.", "Nothing to change.", "No more this week."
- That the muscle page has no card of its own for "last trained". It is one line in the first card.
- That earlier weeks are held against today's aim, also weeks from an earlier program.
- That an exercise row opens its chart in Training, and that a day row opens Foods.

## How the pictures were made

`source/draw.cjs` opens the app from this repo on a made-up phone (`source/phone.cjs`) and takes each "now" picture from it. The proposed screens are drawn in that open page by `source/taps.js`, with the app's own styles, fonts and drawings. `source/small.py` then brings the files to 256 colours.

Two limits:

- The watch is drawn, since it only runs on a Mac. It is laid out from `apple/Watch/Body/BodyPage.swift` and `docs/watch-look.md`, at 211 by 257 points.
- Chromium took the pictures, not Safari, so a line may wrap a word earlier or later than on the iPhone.
