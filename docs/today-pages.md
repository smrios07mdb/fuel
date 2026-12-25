# The page behind each card on Today

This is a design, not a build. Nothing here is in the app yet. Sergio asked for it on Dec 24, 2026, with a screenshot of Today: "we will have to do several of these screens with fable to make them all clickable." Building starts after his yes, as the tasks at the end of this file.

Every number, meal and workout in the pictures is made up. The made-up day is Tuesday, Jan 15, at 2:10 PM: a walk in the morning, Push day done at 1:10 PM, an easy day before it.

`docs/today-pages/source/gen.py` draws every picture and holds the exact sizes and chart code. It reuses the approved drawings of Tor, the Sleep bean, the Load heart and the icons. `source/shot.cjs` takes the pictures and lists every text size under 16 and any contrast under 4.5 to 1. On Dec 25 it found none under 4.5, and nothing under 16 but units, chips and tab names.

The look follows `docs/today-health.md` and its reading rules. Where the two files differ on Today itself, that file wins.

## Everything on Today you can tap

![Today now, what each tap does, and Today with the arrows](today-pages/01-what-you-can-tap.png)

This is what is on main on Dec 25, 2026, read from the page's own code.

| # | On Today | What a tap does today | Where it leads in this design |
| --- | --- | --- | --- |
| 1 | Day arrows | Go one day back or forward | Stays |
| 2 | Gear | Opens Settings | Stays |
| 3 | Sleep drawing | Nothing | New: the Sleep page |
| 4 | ATP, Tor | Opens ATP | Stays, with the live number added |
| 5 | Load heart | Nothing | New: the Load page |
| 6 | The message | Only its button works: Start or Continue workout, Open Foods, Connect Apple Health, Try again | Stays. The words open nothing |
| 7 | My day, Sleep row | Nothing | New: the Sleep page, the same as 3 |
| 8 | My day, a walk or a workout from another app | Nothing | New: the workout page |
| 9 | My day, a workout done in mTOR | Nothing. While it is planned and not done, the row opens it in Train | New: the workout page, with a row to its sets in Train. The planned row stays as it is |
| 10 | Each health tile: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn | Nothing | New: one shared reading page |
| 10 | The four tiles behind Edit: wrist temperature, VO2 max, weight, hours of sleep | Nothing | The same reading page. Hours of sleep opens the Sleep page |
| 11 | Edit | Opens the sheet that chooses and orders the tiles | Stays |
| 12 | This week | Opens the week, month and 6 months | Stays |
| 13 | How ATP is worked out | Opens ATP, the same page as 4 | Stays |
| | The notice for a wrist temperature or breathing rate far from usual | Nothing | New: that reading's page |
| | The tabs and the plus | Change the screen, open the add sheet | Stay |

Seven things open something today and six do not. After this design every one of them leads somewhere.

## How a card says "tap me", and the way back

![The arrow, the pressed look, rows, the three drawings and the back button](today-pages/02-tap-and-back.png)

- **One rule: a small arrow means it opens a page.** A tile has it in its top right corner. A row has it at its right end, as "This week" has today. Each of the three drawings has it beside its name.
- The whole tile, row or column is the button, never the arrow alone. Each is 44 points or more.
- While a finger is on it, a tile or card sinks into its shadow. In Dark it lightens.
- A tile with two dashes still has its arrow. Its page says why there is no reading.
- **The way back** is the round button at the top left, as on ATP today, or a swipe from the left edge. The tab bar stays, with Today lit. Back returns to the same place on Today, not to its top.
- A page opens for the day that was on Today. The date stands above the page's name.
- VoiceOver says the tile as before and adds "Open" with the page's name.

## One page for every health tile

![Heart rate variability, in Light and Dark](today-pages/03-reading.png)

![The other five tiles in the same layout](today-pages/04-six-readings.png)

One layout serves all ten readings. It gives five answers, always in this order, one card each:

1. **What is it now.** The icon, the number with its unit, the same chip as on the tile, and one sentence that says what the reading is.
2. **Is that normal for you.** The title says it in words. Under it is the bar from ATP: a pink band for the normal range, a full mark for now and an open mark for the usual. The normal range is the middle half of the last 30 days.
3. **How it has moved.** Week, Month and 6 months, as on the week view, with the same rules for which values are written. The title states the finding. Two lines under the chart give the last 7 and the last 30 days against the time before.
4. **What moved it.** The title names the likely reason. Each row is one thing from mTOR's own log, with what it usually does to this reading and the day counts. The note says it is a pattern, not proof.
5. **What you can do.** One sentence as the title, then one or two plain lines. When another page helps, one row leads to it. There is no lime button, so a page never competes with Today's one button.

Steps and Burn grow through the day. Their second card shows today so far as a line against a usual day, by the clock.

What each reading says:

| Reading | Good side | What it is, in one sentence | What moved it draws on | What you can do |
| --- | --- | --- | --- | --- |
| Heart rate variability | above | The small changes in time between heartbeats, read while you sleep | yesterday's Load, last meal time, hours asleep | fits a hard session, or go easier |
| Resting heart rate | below | Your lowest steady heart rate while asleep | the same three | 5 bpm or more above usual is a sign to go easier |
| Breathing rate | near | Breaths a minute while asleep | hard days before it | a jump of 1 or more: take that day easy |
| Sleep on time | above | How close bedtime and wake time were to your usual | bedtime and wake time against the usual | tonight's bedtime |
| Steps | above | Steps today, from watch and iPhone | walks, and steps by the hour against usual | minutes of walking to catch up |
| Burn | neither | What the body used, at rest and moving | each workout's kcal | nothing. It says Foods uses its own figure |
| Wrist temperature | near | How far last night was from your usual | not drawn | not drawn |
| VO2 max | above | Apple's estimate, not taken daily | not drawn | not drawn |
| Weight | neither | The last weigh-in | not drawn. Its row leads to the weight chart on Progress | not drawn |

No page gives a diagnosis. The words for wrist temperature, VO2 max and weight are still to write, with the build.

## ATP: this morning and right now

![ATP in Light and Dark, and with no live number](today-pages/05-atp.png)

The page that is built stays, in the same order. Three things are new:

- **Right now.** The live ATP from the watch, as a plain number with its word, the time it is from, and "mTOR's own estimate". Under it are its three parts, Activity, Vitals and Sleep, each with its mark: Raising, Neutral or Lowering. One sentence says why it differs from the morning number.
- Tor shows the morning number, as on Today, so Tor is on the screen once.
- **Last 7 days**, a Tor a day, with a row to the week view.
- Each of the four bars under "What made this morning's 72" has an arrow and opens that reading's page. Sleep opens the Sleep page.

The live number is always a whole ten, as the watch works it out. With no watch, or before its first number of the day, the card says so and how to get one.

## Sleep

![Sleep in Light and Dark](today-pages/06-sleep.png)

Opens from the Sleep drawing and from the Sleep row. From top to bottom:

1. The bean, hours asleep against hours needed, and the score against the usual.
2. **What made 84.** The three parts of the score as points that add up: Hours out of 60, On time out of 20, Asleep in bed out of 20.
3. **Last night.** One bar of the night's stages with their lengths. It shows only when the watch recorded stages, and the note says they are not in the score.
4. **Why you needed 8:00.** Where the need starts, what short nights added and what yesterday's Load added.
5. How it has moved, what moved it and what you can do, as on a reading page. What you can do is tonight's bedtime.

## Load

![Load in Light and Dark](today-pages/07-load.png)

Opens from the Load heart. From top to bottom:

1. The heart, whether Load is under, on or over the aim, the aim and the usual full day.
2. **Today so far.** Load through the day as a line, with the aim as a lime band and a usual day as a thin line.
3. **What made 12.6.** Each workout's share of the day's effort, and the rest of the day. A note says why Loads do not add up.
4. **Why the aim is 11.5 to 14.5.** The ATP word, the usual Load and the spread.
5. How it has moved, with days over their aim in coral and the words "over that day's aim". Then what you can do.

## A row of My day

![A walk, a workout done in mTOR, and Dark](today-pages/08-workout.png)

One page for a walk, a workout from another app and a workout done in mTOR:

1. Its Load, its time, and how it compares with the usual workout of that name.
2. Heart rate through it as a line, with steady and hard as bands.
3. What made its Load: minutes that were easy, steady and hard, and what lifting added. A note says whether Load came from heart rate or from the effort score.
4. The last three of that name.
5. What you can do. A workout done in mTOR has a row to its sets in Train.

## A day without a reading

![Today with empty tiles, the reading page with no reading, no usual yet, and Sleep with no night](today-pages/09-no-reading.png)

- The tile shows two dashes and no chip, as today, and keeps its arrow.
- The page shows two dashes, says why in one line and what to do in the next. The usual, the normal range and the days before still show. The chart leaves a gap for the day.
- With fewer than 7 nights the number shows with the chip "No usual yet". The second card says how many nights are in.
- With no reading at all, on any day, the page shows only its first card.
- Before Apple Health is connected Today has no tiles, so there is nothing to open.

## What each device shows

- **iPhone**: every page above. The pictures are 390 wide and nothing scrolls sideways.
- **iPad mini, upright**: two columns, as in the picture below. Sideways keeps the two columns, no wider than 1,040 points and centred.
- **Computers**: nothing. The website has no sleep or heart readings, so it has no Today and none of these pages.
- **Apple Watch**: no change. Its Body screen stays as it is.

![The reading page on an iPad mini, upright](today-pages/10-ipad.png)

**Dark.** The pictures show every page in Light and in Dark. The iPhone app is Light only today: only the widgets follow the phone's setting. So Dark is a build of its own, for the whole app, and these pages do not wait for it. The Dark colours are the ones `docs/widgets.md` gives its paper widgets.

## What mTOR already has, and what it does not

**Already kept on the phone**, so these need no new data: every reading by day, the usual and the normal range, the three scores and their parts, hours needed and why, sleep stages when the watch records them, heart rate by the minute, steps and burn by the hour, each workout with its Load, and the live ATP records the watch sends.

**New sums on those readings.** None of these needs new data, but each needs new code in FuelCore, with tests:

- a reading over a week, a month and 6 months, with its finding;
- the pattern rows under "What moved it" for a reading. Today the habits are held against ATP and Sleep only;
- each workout's share of the day's Load, and Load by the hour;
- a workout's minutes by effort, and the usual Load of workouts of one name;
- the three parts of Sleep as points, and the parts of the hours needed.

**Shown nowhere yet.** The live ATP records reach the iPhone, but the page never sees them. They can be up to an hour old, so the card always says its time.

**Needs new data, and is not in this design.** Alcohol, caffeine, illness and stress would need a daily note from Sergio. The first reading picture marks this with a dashed box. It is not built and not in the tasks.

## Proposed build tasks, in order

Each is one pull request. S is about half a day for a worker, M about a day, L two or more.

| # | Task | Size |
| --- | --- | --- |
| 1 | The arrows on Today and one empty page with the back button, which returns to the same place | S |
| 2 | FuelCore: one reading over a week, a month and 6 months, with usual, normal range and finding | M |
| 3 | The reading page for the ten readings, without "What moved it": now, normal, how it moved, what you can do, and the empty states | M |
| 4 | Steps and Burn through the day against a usual day | S |
| 5 | The Sleep page: the three parts, the stages, the need, the nights | M |
| 6 | The Load page: the day's line, the shares, the aim and the days | M |
| 7 | The workout page, with the row to Train | M |
| 8 | ATP: the live number from the watch's records, the last 7 days, arrows on the bars | M |
| 9 | "What moved it" on the reading and Sleep pages: the patterns for each reading | L |
| 10 | The two columns on iPad | S |
| 11 | Dark for the whole iPhone app. Only if Sergio wants it | L |

Tasks 1 to 3 make every tile open a useful page. The rest can follow in any order.

## Choices Claude made that Sergio has not been asked about

He is asked about the pictures as a whole. Ask before building anything here that turns out to matter:

- that the words of the message open nothing, and only its button does;
- that the pages have no lime button;
- that "What moved it" names a likely reason. It always says it is a pattern, not proof;
- that the live ATP shows on the iPhone, where no screen showed it before;
- that a workout done in mTOR opens this page first, and Train from a row on it;
- that hours of sleep opens the Sleep page and has no reading page of its own;
- every sentence of advice under "What you can do".
