# The page behind each card on Today

This is the design. Tasks 1 to 10 and 12 of "Proposed build tasks" are built ("Task 1, as built", "Task 3, as built", "Task 4, as built", "Task 5, as built", "Task 6, as built", "Task 7, as built", "Task 8, as built", "Task 9, as built", "Task 10, as built" and "Task 12, as built" below). Sergio asked for it on Dec 24, 2026, with a screenshot of Today: "we will have to do several of these screens with fable to make them all clickable." Building starts after his yes, as the tasks at the end of this file.

Every number, meal and workout in the pictures is made up. The made-up day is Tuesday, Jan 15, at 2:10 PM: a walk in the morning, Push day done at 1:10 PM, an easy day before it.

`docs/today-pages/source/gen.py` draws every picture and holds the exact sizes and chart code. It reuses the approved drawings of Tor, the Sleep bean, the Load heart and the icons. `source/shot.cjs` takes the pictures and lists every text size under 16 and any contrast under 4.5 to 1. On Dec 25 it found none under 4.5, and nothing under 16 but units, chips and tab names.

The look follows `docs/today-health.md` and its reading rules. Where the two files differ on Today itself, that file wins.

## Everything on Today you can tap

![Today now, what each tap does, and Today with the arrows](today-pages/01-what-you-can-tap.png)

This is what was on main on Dec 25, 2026, read from the page's own code. Since Dec 26 the card has no message on a day with a score, and row 13 is gone from Today (`today-health.md`). Since Dec 29, 2026 the readings are rows of one card, not tiles, and My day has no Sleep row. Where this file says a reading's tile, read its row.

| # | On Today | What a tap does today | Where it leads in this design |
| --- | --- | --- | --- |
| 1 | Day arrows | Go one day back or forward | Stays |
| 2 | Gear | Opens Settings | Stays |
| 3 | Sleep drawing | Nothing | New: the Sleep page |
| 4 | ATP, Tor | Opens ATP | Stays, with the live number added |
| 5 | Load cell | Nothing | New: the Load page |
| 6 | The message | Only its button works: Start or Continue workout, Open Foods, Connect Apple Health, Try again | Stays. The words open nothing |
| 7 | My day, Sleep row | Nothing | New: the Sleep page, the same as 3 |
| 8 | My day, a walk or a workout from another app | Nothing | New: the workout page |
| 9 | My day, a workout done in mTOR | Nothing. While it is planned and not done, the row opens it in Train | New: the workout page, with a row to its sets in Train. The planned row stays as it is |
| 10 | Each health tile: heart rate variability, resting heart rate, breathing rate, sleep on time, steps, burn | Nothing | New: one shared reading page |
| 10 | The four tiles behind Edit: wrist temperature, VO2 max, weight, hours of sleep | Nothing | The same reading page. Hours of sleep opens the Sleep page |
| 11 | Edit | Opens the sheet that chooses and orders the readings: one list, "Shown on Today" and then "Hidden", whose rows are dragged. Holding a reading on Today opens it too, with that row lifted | Stays |
| 12 | Last 7 days | Opens the week, month and 6 months | Stays |
| 13 | How ATP is worked out | Opens ATP, the same page as 4 | Stays |
| | The notice for a wrist temperature or breathing rate far above usual | Nothing | New: that reading's page |
| | The tabs and the plus | Change the screen, open the add sheet | Stay |

Seven things open something today and six do not. After this design every one of them leads somewhere.

## How a card says "tap me", and the way back

![The arrow, the pressed look, rows, the three drawings and the back button](today-pages/02-tap-and-back.png)

- **One rule: a small arrow means it opens a page.** A tile has it in its top right corner. A row has it at its right end, as "Last 7 days" has today. Each of the three drawings has it beside its name.
- The whole tile, row or column is the button, never the arrow alone. Each is 44 points or more.
- While a finger is on it, a tile or card sinks into its shadow. In Dark it lightens.
- A tile with two dashes still has its arrow. Its page says why there is no reading.
- **The way back** is the round button at the top left, as on ATP today, or a swipe from the left edge. The tab bar stays, with Today lit. Back returns to the same place on Today, not to its top.
- A page opens for the day that was on Today. The date stands above the page's name.
- VoiceOver says the tile as before and adds "Open" with the page's name.

### Task 1, as built

Each new card has its arrow and opens a page that so far holds the day, its name and its number. ATP and "Last 7 days" also return to the same place on Today. On made-up data:

![Today as drawn and as built](today-pages/built/today-arrows.png)

![A tile under a finger, and a page not yet built](today-pages/built/tap-and-back.png)

## Shorter pages, as built on Dec 26

Task 2 of `docs/declutter.md`. It wins over the pictures and lists further down, which show the pages with more words.

![ATP, Sleep, Load, heart rate variability and a walk](declutter/built/pages.png)

- **What explains is closed.** What a score or a reading means is one row at the foot of its page: "How ATP is worked out", "How Sleep is worked out", "How Load is worked out", "What heart rate variability is". A tap opens it in place, and it stays open until the page is left for Today. Weight has none.
- **"Why you needed 8:00" and "Why the aim is 11.5 to 14.5"** are closed the same way, under their own names.
- **No Go, Ease off or Rest sticker on ATP.** Tor's colour and eyes say it. VoiceOver still hears the word.
- **Tonight, on ATP**, gives the whole need, with what Load added: "For 7:55 of sleep."
- **What moved it** keeps the fact and the chip of each row. The days a pattern was counted from come with the app's answer and are not shown.
- **Said once.** The Load aim and the bedtime are not repeated on heart rate variability, nor the day's Load on a workout. A workout says where its Load came from only when minutes are missing.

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

**Sleep on time is a mean of 7 nights**, on its tile and so on its page. The sentence under the number says so, and the mark on the bar says "last 7 nights". The chart has one dot a night, and last night is one of the seven. "What moved it" names the nights that pulled the mean down, not last night's bedtime alone.

What each reading says:

| Reading | Good side | What it is, in one sentence | What moved it draws on | What you can do |
| --- | --- | --- | --- | --- |
| Heart rate variability | above | The small changes in time between heartbeats, read while you sleep | yesterday's Load, last meal time, hours asleep, a late bedtime | fits a hard session, or go easier |
| Resting heart rate | below | Your lowest steady heart rate while asleep | the same four | 5 bpm or more above usual is a sign to go easier |
| Breathing rate | near | Breaths a minute while asleep | hard days before it | more than 1 above your usual: take that day easy |
| Sleep on time | above | How close bedtime and wake time were to your usual, as the mean of the last 7 nights | the nights furthest off, and last night | tonight's bedtime |
| Steps | above | Steps today, from watch and iPhone | steps by the hour against usual, with the hours of a walk | a short walk. It says steps are in none of the three scores |
| Burn from your watch | neither | What the body used, at rest and moving | burn by the hour against usual, and the kcal of another app's workout | nothing. It says Foods uses your daily burn |
| Wrist temperature | near | The temperature of your wrist while you slept | nothing. The card drops out | more than 0.5 °C above your usual: take that day easy |
| VO2 max | above | Apple's estimate of how much oxygen your body can use in hard exercise | nothing. The card drops out | where Apple's estimate comes from |
| Weight | neither | Your weigh-in on this day | nothing. The card drops out | weigh at the same time each morning |

No page gives a diagnosis.

### Wrist temperature, VO2 max and weight

![The three pages without all five cards](today-pages/11-three-more.png)

- **Wrist temperature** has no "What moved it". Its band is not a normal range: it is within 0.5 °C of your usual, where Today never shows a notice. Above it, a notice also needs the night to be more than 2.5 spreads above your usual: far more than your nights usually differ. A night below your usual never shows a notice.
- **VO2 max** is not taken every day. It has no normal range, no week and no "What moved it". The number says its day, and the chart shows Month and 6 months.
- **Weight** has no range, no chart and no "What moved it". One row leads to the chart Progress already draws. With no weigh-in that day, the page shows two dashes and says to log one.

### Task 3, as built

The reading page. "What moved it" came with task 9 and the line through the day for Steps and Burn with task 4. On made-up data, drawn beside built:

![Heart rate variability, resting heart rate and breathing rate](today-pages/built/readings-night.png)

![Sleep on time, steps and burn](today-pages/built/readings-day.png)

![Wrist temperature, VO2 max and weight](today-pages/built/readings-three.png)

Two sentences have changed since these pictures (Dec 29, 2026). "What you can do" for breathing rate and wrist temperature no longer says a rise "can come before you feel ill". It says more than 1 breath a minute, or more than 0.5 °C, above your usual "can show as an illness starts". Breathing rate's last card now says ATP counts a change either way, and only a rise shows a notice. Pictures 04 and 11 above have the new words.

![No reading, and no usual yet](today-pages/built/readings-empty.png)

Where the pages differ from the pictures:

- A sentence that only repeats what the picture shows is left out: "near its top" and "in its lower half" under the range, "The number at the top is the mean of these 7", and a second "Wear your watch" on a day with a card for that.
- VO2 max and weight say the usual as the second card's title, as their chip already says above or below.
- Sleep on time says when to be asleep, not when to be in bed: the app works out no time to be in bed by.
- With no usual yet, the card counts earlier nights, since today's is not part of a usual.
- Steps says its usual is what was reached "by this time", not by a clock time.
- A reading in its range says "Inside your normal range", not "Right on your usual".
- Saving now refreshes an open page, so a weigh-in logged from the Weight page shows on it at once.
- With older readings but none in the last 30 days, VO2 max says that, not "No VO2 max yet".
- Far behind on steps, the page suggests a walk without saying it closes the gap.
- With no weigh-in on any day, "Log weight" sits in the first card, so the page stays one card.

### Task 4, as built

The second card of Steps and Burn is today so far as a line against a usual day, by the clock. On made-up data, drawn beside built:

![Steps and burn through the day](today-pages/built/day-lines.png)

![A past day, too few days, and no steps yet](today-pages/built/day-states.png)

Where it differs from the pictures:

- The title gives the difference with its unit: "680 steps behind a usual day at 2:10 PM."
- "A usual full day is 11,200 steps" is left out under the chart, which says it.
- A past day is drawn to midnight, and its title says how the day ended.
- With fewer than 7 earlier days there is no usual line, and the title says how many are in.
- With nothing read today, the title says what a usual day had by the last read.
- Before 7 AM the line starts at midnight, not at 6 AM.
- Where today's line reaches the words "usual day", they go under the chart.
- Steps and Burn now say what their number is used for also with no reading and no usual.

### Task 9, as built

"What moved it" on the reading pages and on Sleep. FuelCore finds the rows, and `docs/body.md`, "What moved a reading", gives the rules and the two limits. On made-up data, drawn beside built:

![Heart rate variability, resting heart rate and breathing rate](today-pages/built/what-moved-night.png)

![Sleep on time, steps and burn](today-pages/built/what-moved-day.png)

![Sleep](today-pages/built/what-moved-sleep.png)

Where the cards differ from the pictures:

- The gaps drawn are smaller than the limits let through, so the made-up ones here are larger. On most days the card will be one line: "Nothing stands out."
- Rows come with the largest gap first.
- Breathing rate speaks of the two days before, not of a day earlier in the week.
- The titles of Steps and Burn name the hours. The rows name the workouts in them, with the program day's name for a workout done in mTOR.
- A stretch of hours shows its total, not steps an hour.
- On Burn, another app's workout has a row with its own kcal only when it was in hours the card already names, and only while there are fewer than three rows.
- On Sleep, the bedtime has no row: "What cost you most" says it. With no row left, the card is left out there, so it never says "Nothing stands out." under a card that names a late bedtime.
- There is no card while a usual is still being learned.

## ATP: this morning and right now

Since Jan 1, 2027 Tor at the top is the live number (`docs/design/jan01-live-atp-iphone`, section 2; "The live number on Today" in `docs/today-health.md` has Tor's rules). [The page in every state](design/jan01-live-atp-iphone/04-atp-opened.png), drawn before it was built.

With a live number the page is, in order:

1. **Tor is the live number.** Beside him: "Right now", "As of 2:05 PM." and "mTOR's own estimate." VoiceOver says its word too.
2. **"What moves it"**: Activity, Vitals and Sleep, each with its mark: Raising, Neutral or Lowering. One sentence sets it against the morning number.
3. **"This morning"**: the morning number with its dot and its word, "72, Go", how far it is from his usual, that it sets today's aim and does not move, and the 7 night heart rate variability trend. Under one thin line, "What made it" with the four bars. Each has an arrow and opens that reading's page; Sleep opens the Sleep page.
4. **Last 7 days**, a Tor a day, with a row to the week view. Then today's Load, tonight's bedtime and "How ATP is worked out".

When Tor has another colour than the morning had, the Load card's title reads "The morning's aim is Load 8.5 to 11.5" in place of "Aim for Load 8.5 to 11.5".

| The live number | The page |
| --- | --- |
| Under an hour old | as above |
| Older, from today | Tor keeps it and loses his colour. Beside him: "Earlier today", "It was 64 at 9:40 AM." and "mTOR has no newer readings from Apple Health yet." No "What moves it": the three marks are as old as the number |
| None yet today | Tor keeps the morning number, and the page is in the morning's order, with "What made this morning's 72". A small card says "No live number yet." |
| No morning ATP | The dashed Tor and why. A small card headed "Right now": "No live number today. It starts from this morning's ATP, and today has none." |
| A day before today | that morning's number, and no live card |

The live card of Dec 26, which showed the watch's record under a Tor with the morning number, is gone, and with it the line that a change on the watch can show late: the iPhone works the number out itself.

### Task 8, as built

As it was until Jan 1, 2027.

The live card, the last 7 days and the arrows on the four bars, in Light. On made-up data, drawn beside built:

![ATP with a live number under an hour old](today-pages/built/atp.png)

![The live card when the number is older, from an earlier day, or not there](today-pages/built/atp-not-fresh.png)

![ATP on a day with no score](today-pages/built/atp-no-score.png)

Where the page differs from the pictures:

- The sentence on why the two numbers differ names the part that moves it, not the workout: a record holds no workout.
- Vitals says "Readings by night and day", as it uses more than heart readings, and some are from the night.
- The line "Normal for you is 55 to 71" and the title over the four bars are not built. They are not among the three new things.
- Dark is task 11.

### Task 12, as built

The card it describes was replaced on Jan 1, 2027 ("ATP: this morning and right now" above). The watch still sends its check time, which FuelCore reads into `liveNow`.


The watch now also says when it last checked its number (`docs/watch-sync.md`, "Why ATP is what it is"). The card looks the same. Only what counts as fresh changed:

- **"Right now" goes by the newer of two times**: when the number last changed, and when the watch last found it unchanged. The card shows that time: "Your watch had this at 2:05 PM."
- **The cut-off stays one hour**, in one place, `LIVE_FRESH` in `page/today.js`. Apple Health may wake the watch app only once an hour for each kind of reading. A shorter limit would call a number old that the watch itself still shows. A longer one would call it current after the watch may have seen a new reading.
- Past the hour the card gives the time the number changed, as before: "It was 60, Steady, at 9:40 AM."
- A record from an older watch app has no check time and goes by its own time alone.
- The check time rides on messages the watch sends anyway: a change of the number, and anything logged on the watch. On a quiet stretch neither happens, so the card can still say "earlier today" while the number on the watch is unchanged.

## Sleep

![Sleep in Light and Dark](today-pages/06-sleep.png)

Opens from the Sleep drawing and from the Sleep row. From top to bottom:

1. The bean, hours asleep against hours needed, and the score against the usual.
2. **What cost you most** (`design/dec29-sleep-causes`, section 1, since Dec 30, 2026). The one or two things that took the most points, the largest first, each with its points: too little sleep, a late or an early bedtime, time awake. The hours row names why more was needed, after a hard day or a short night before. A good night says "Nothing cost you much." and has no row. Under the rows, "Also last night, not in the score" says when the heart took long to settle. The app gives the costs and the page has the words: a cost the page has no words for has no row. Under the card, the row **How 84 adds up** is closed until tapped: the three parts of the score as points that add up, Hours out of 100, then what Bedtime and Time awake took away. (The picture is from before: it shows "What made 84" open, with Hours, On time and Asleep in bed.)
3. **Last night.** One bar of the night's stages, then each stage's length and its percent of the whole bar. The percents add up to 100. Under each, quietly, its usual percent: "usual 15%", the average of the 30 nights before, from 7 nights with stages. Before that, one line says how many nights are left. A stage well away from its usual says so in words, "well above usual 8%", with no judgement and no advice. It shows only when the watch recorded stages, and the note says they are not in the score.
4. **Why you needed 8:00.** Where the need starts, what yesterday's Load and the night before added, and what naps took off.
5. How it has moved, what moved it and what you can do, as on a reading page. What you can do is tonight's bedtime.

Bedtime is never a pattern for Sleep, because Sleep is worked out from it (`docs/body.md`). It shows as a part of the score. A pattern still needs a gap of 4 points or more.

### Task 5, as built

The Sleep page. "What moved it" came with task 9. It opens from the Sleep drawing, the Sleep row, hours of sleep and the Sleep bar on ATP. On made-up data, drawn beside built:

![The Sleep page, drawn and built](today-pages/built/sleep.png)

![No night, drawn and built, and a night with no stages](today-pages/built/sleep-empty.png)

Where the page differs from the pictures:

- The line that adds up the points is left out, and so are sentences that only repeat the numbers above them. Time awake says how long it was.
- Before 3 earlier nights, Bedtime is not counted yet, and takes nothing.
- A past day says "That night" and gives no bedtime.
- With no night, the advice to wear the watch is under "What you can do" and not also in the first card.
- After midnight, until the night is in, the pages stay on the day before when it had an ATP (`docs/body.md`, "Past midnight"). When it had none, no page says the watch was not worn: "Your night's sleep is not in yet." The bedtime is for that night (`docs/body.md`).
- With no night in 6 months, the page is its first card only.
- The Sleep bar on ATP has an arrow, because it now opens something.
- It is Light only, like the rest of the iPhone app.

## Load

![Load in Light and Dark](today-pages/07-load.png)

Opens from the Load cell. From top to bottom:

1. The Load cell on the chosen card (`docs/three-cells.md`, "The pages behind the cells"), whether Load is under, on or over the aim, the aim and the usual full day.
2. **Today so far.** Load through the day as a line, with the aim as a lime band and a usual day as a thin line.
3. **What made 12.6.** Each workout's share of the day's effort, and the rest of the day. "How Load is worked out" says why Loads do not add up. The shares and the walk estimate come from Load's own rule, so they are not the Loads divided by each other.
4. **Why the aim is 11.5 to 14.5.** The ATP word, the usual Load and the spread.
5. How it has moved, in Load's chosen colour, with days over their aim in red and the words "over that day's aim". Then what you can do. The colours of every chart of Load and Sleep are in `docs/three-cells.md`, "The charts of Sleep and Load".

### Task 6, as built

The Load page. FuelCore works out the hours, the shares and the titles of the days (`docs/body.md`, "What the Load page is given"). On made-up data, drawn beside built:

![The Load page](today-pages/built/load.png)

![Load with no aim yet and with no Load](today-pages/built/load-empty.png)

Where the page differs from the pictures:

- With no aim, today's line and the shares still show, with no band and no "Why the aim", as the table under "A day without a reading" says. Picture 12 leaves them out.
- The aim starts after 7 **full** days, so today is not counted, and the page says "Once 7 full days are in".
- "Last 6 full days" stands where the picture has "Last 7 days". A day that is not over is in no mean, as on the Steps page.
- "Why the aim" also says the ends are rounded to halves. On light days, where a floor holds the aim, it gives the aim without claiming the plain rule.
- When today's Load already adds to tonight's sleep need, the page says by how many minutes.
- With no Load there is no "Why the aim", as in the picture.
- A day before today has no "What you can do".

## A row of My day

![A walk, a workout done in mTOR, and Dark](today-pages/08-workout.png)

One page for a walk, a workout from another app and a workout done in mTOR:

1. Its Load, its time, and how it compares with the usual workout of that name.
2. Heart rate through it as a line, over the five heart rate zones as bands.
3. What made its Load: the minutes in each zone, and what lifting added. A note says whether Load came from heart rate or from the effort score.
4. The last three of that name.
5. What you can do. A workout done in mTOR has a row to its sets in Train.

A workout done in mTOR also has "How it felt" under its Load: effort, caffeine and when it started, with "Change" or "Add" (`docs/design/dec29-effort/README.md`, section 5).

### Task 7, as built

On made-up data, drawn beside built, in Light:

![A walk, a workout done in mTOR and one from another app](today-pages/built/workout.png)

![A workout with no heart rate, with no Load, and not read yet](today-pages/built/workout-missing.png)

Where the pages differ from the pictures:

- The title over the minutes does not repeat the Load: "Zone 3 made most of it", not "They make the 3.4".
- A walk that "stayed under 129 bpm" fits every day, not "an easy walk like this": most of its minutes count for Load. The number is where hard minutes start for him.
- A lift's heart rate card says what its minutes were, as a walk's does. "Up and down with each set" is not something the minutes show.
- On a lift, the zones that count nothing "add no heart rate points": lifting still adds its own.
- With only two earlier ones, the title says whether the later one was higher or lower.
- A workout known only from its ticks in Train says "Not read yet" until Apple Health is read after its end, with no Load, as that would be from lifting time alone. An open page moves to Health's own workout once it comes in.

### Five heart rate zones

Sergio, Dec 30, 2026: "This should have hr zones", and no drawings first. Zones took the place of easy, steady and hard, which the pictures above still show.

![A made-up run in Apple's zones, and a walk in mTOR's own](today-pages/built/workout-zones.png)

- A zone with minutes has a row: its name, its range in bpm and its minutes. "No heart rate" keeps a row of its own. The bar has the same parts in the same order.
- A zone with no minutes has no row. One muted line under the rows names them, as "No minutes in Zones 4 and 5" (Dec 31, 2026, `docs/design/dec31-after-the-week`, fix 1). The picture above is from before that.
- The chart has the zones as bands, each with its number and a line where it starts. A band under 13 points high has no number. The chart then keeps a key under it.
- The tones go from nearly white to the full Load color he chose. No zone is told by its tone alone: the number or the name is beside it. A part of the bar too narrow for its number is known by its place, which is the order of the rows.
- The title names the zone that made most of the Load, by the points its minutes earned.
- One note says which zones count nothing, or from what heart rate the first one counts, that Zone 5 counts most, and whose zones these are. `docs/body.md`, "What a workout's page is given", has where they come from.
- The watch shows no minutes by effort, so nothing changed there.

## A day without a reading

![Today with empty tiles, the reading page with no reading, no usual yet, and Sleep with no night](today-pages/09-no-reading.png)

- The tile shows two dashes and no chip, as today, and keeps its arrow.
- The page shows two dashes, says why in one line and what to do in the next. The usual, the normal range and the days before still show. The chart leaves a gap for the day.
- With fewer than 7 nights the number shows with the chip "No usual yet". The second card says how many nights are in.
- With no reading at all, on any day, the page shows only its first card.
- Before Apple Health is connected Today has no tiles, so there is nothing to open.
- With no ATP today, Today shows no Load aim, because the aim comes from ATP.

![ATP with no score, Load with no aim and with no Load, and a workout with no heart rate, no Load or not yet read](today-pages/12-no-score.png)

| Page | What is missing | What it shows |
| --- | --- | --- |
| ATP | No score | Tor asleep and why. No bars and no live number, which a small card says. The days before, today's Load and tonight's bedtime stay |
| ATP | Fewer than 7 nights | "Learning your usual" and how many nights are in, as on the built page |
| Load | No aim: under 7 days of Load | "No aim yet" and how many days are in. No band on the chart and no "Why the aim" |
| Load | No aim: no ATP this morning | The same, with "The aim comes from this morning's ATP, and today has none." |
| Load | No Load | Two dashes, what Load needs, and the days before. No day line and no shares |
| Workout | No heart rate | The Load from the effort score, and that it did. No heart rate line |
| Workout | No heart rate and no effort score | Two dashes, "That is not zero.", and where to set an effort score |
| Workout | Done in mTOR, not read from Apple Health yet | Its sets and "Not read yet", with the row to Train |

## What each device shows

- **iPhone**: every page above. The pictures are 390 wide and nothing scrolls sideways.
- **iPad mini, upright**: two columns, as in the picture below. Sideways keeps the two columns, no wider than 1,040 points and centred.
- **Computers**: nothing. The website has no sleep or heart readings, so it has no Today and none of these pages.
- **Apple Watch**: no change. Its Body screen stays as it is.

![The reading page on an iPad mini, upright](today-pages/10-ipad.png)

### Task 10, as built

Two columns from 700 wide, 20 apart, on every page opened from Today but the week view. The iPhone app is still for iPhone only (`docs/today-health.md`, "iPad and the website"), so an iPad shows this once it has an app of its own. On made-up data, upright and sideways:

![Heart rate variability](today-pages/built/ipad-reading.png)

![Sleep](today-pages/built/ipad-sleep.png)

![Load](today-pages/built/ipad-load.png)

![A workout done in mTOR](today-pages/built/ipad-workout.png)

![ATP](today-pages/built/ipad-atp.png)

Picture 10 draws only the reading page. The others keep its rule: what it is now and what to do on the left, how it moved and why on the right.

| Page | Left | Right |
| --- | --- | --- |
| A reading | Now, Against your usual, What you can do | How it has moved, What moved it |
| Sleep | The bean, What cost you most, How the score adds up, Last night, What you can do | Why you needed the hours, How it has moved, What moved it |
| Load | The Load cell, Today so far, What made it, What you can do | Why the aim, How it has moved |
| A workout | Its Load, How it felt, Heart rate, What you can do | What made it, The last three |
| ATP | Tor, What moves it, Today, Tonight | This morning with what made it, Last 7 days |

- Only the place of a card changes. The cards stay in the iPhone's order in the page, which is the order VoiceOver and the keyboard follow.
- With nothing for the right, as while an answer is awaited, the cards stand on the left, so the page does not jump when the answer comes.
- The charts are drawn anew when the iPad is turned.

**Dark.** The pictures show every page in Light and in Dark. The iPhone app is Light only today: only the widgets follow the phone's setting. So Dark is a build of its own, for the whole app, and these pages do not wait for it. The Dark colours are the ones `docs/widgets.md` gives its paper widgets.

## What mTOR already has, and what it does not

**Already kept on the phone**, so these need no new data: every reading by day, the usual and the normal range, the three scores and their parts, hours needed and why, sleep stages when the watch records them, heart rate by the minute, steps and burn by the hour, each workout with its time and Load, the kcal of workouts other apps recorded, and the live ATP records the watch sends.

**Not kept:** the steps of one walk, and the kcal of a workout done in mTOR. So the Steps and Burn pages use totals by the hour. Only another app's workout shows its own kcal.

**New sums on those readings.** None of these needs new data, but each needs new code in FuelCore, with tests:

- a reading over a week, a month and 6 months, with its finding;
- the pattern rows under "What moved it" for a reading. Today the habits are held against ATP and Sleep only;
- each workout's share of the day's Load, and Load by the hour;
- steps and burn in a stretch of hours, against the usual for those hours;
- a workout's minutes by effort, and the usual Load of workouts of one name;
- the three parts of Sleep as points, and the parts of the hours needed.

**Shown on ATP opened.** The live ATP records reach the iPhone, and since Jan 1, 2027 the iPhone also works the number out itself. The app gives the page the one that counts, with its time, and an old one always says it.

**Changed in what the watch sends.** To say that a number is still current, the watch also sends the time it last checked it, not only the time it changed. That was task 12.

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
| 12 | The watch sends when it last checked the live number, so the card can say it is current. Only if Sergio wants it | M |

Tasks 1 to 3 make every tile open a useful page. The rest can follow in any order.

## Choices Claude made that Sergio has not been asked about

He is asked about the pictures as a whole. Ask before building anything here that turns out to matter:

- that the words of the message open nothing, and only its button does;
- that the pages have no lime button;
- that "What moved it" names a likely reason. It always says it is a pattern, not proof;
- that the live ATP shows on the iPhone, where no screen showed it before;
- that a workout done in mTOR opens this page first, and Train from a row on it;
- that hours of sleep opens the Sleep page and has no reading page of its own;
- every sentence of advice under "What you can do";
- that the page says "Right now" only for a number worked out, or checked by the watch, under an hour ago;
- that the band for wrist temperature is where Today never shows a notice, not a normal range.
