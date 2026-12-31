# What cost you sleep, late bedtimes and one morning tap

Drawings and a short spec, Dec 29, 2026. Nothing here is built. All numbers are made up.

Three additions, asked for after two studies of the Sleep score and the body readings:

1. **What cost you most**, on the Sleep page: the one or two things that took the most points.
2. **A bedtime row** in "What moved it" for heart rate variability and resting heart rate.
3. **A morning note**: how rested, drinks, ill. Asked before the scores show.

The Sleep score, its colours, ATP and the live number do not change.

Light is drawn first. Dark is drawn beside it and is not built: the app is Light only (`docs/look.md`).

## 1. What cost you most

![The Sleep page before, in versions A and B, and A in dark](01-what-cost-you.png)

Today the Sleep page has "What made 45": three parts that add up to the score. It says how the number is made. It does not say what to blame.

**A is recommended.** The new card takes the place of "What made 45". The three parts move into a row under it, "How 45 adds up", closed until tapped.

**B** keeps today's card open and changes only its title. It is less work. But the title says "34 points" above a row that says "57 of 100 points", and a quiet morning still shows three rows.

| | A | B |
| --- | --- | --- |
| Rows on a morning with two causes | 2 | 3 |
| Rows on a quiet morning | 0 | 3 |
| Numbers for hours on screen | one, 34 | two, 34 and 57 |
| The parts that add up | one tap away | always open |

### What the card says

![The card on different mornings](02-the-mornings.png)

- **A cost** is what the score would gain if that part alone were perfect. Hours: the score with all the hours needed, minus the score. Bedtime and time awake: what each took, the same number "How 45 adds up" shows.
- **At most two rows**, the largest first. A cost under 5 points has no row. On a tie: hours, then bedtime, then time awake.
- **No sum.** The costs need not add up to what is missing from 100. The row under the card has the parts that do.
- **Nothing to name** on a good night: "Nothing cost you much.", with the hours, the bedtime and the time awake in one line.
- **A part not counted yet** has no row. The card says why in one line.

| Cause | Row name | Second line | In the title |
| --- | --- | --- | --- |
| Hours | Short of what you needed | By 1:55. You needed 8:10. | Too little sleep |
| Bedtime, late | Late | Asleep at 12:30 AM, 1:20 after your usual. | a late bedtime |
| Bedtime, early | Early | Asleep at 8:00 PM, 3:10 before your usual. | an early bedtime |
| Time awake | Awake in the night | 1:05 awake after you fell asleep. | time awake |

- **Early is rare.** The first 40 minutes early are free and the rest takes little. It needs about 3 hours early to cost the 5 points of a row.
- The title joins the causes: "Too little sleep.", or "Too little sleep, then a late bedtime."
- "What moved it" on Sleep loses its bedtime row. The new card says it. The last-meal pattern stays. With no row left, the card is left out on Sleep: it must not say "Nothing stands out." under a card that names a late bedtime. Both versions do this.

**Why he needed more.** The hours line names a reason only when one of these holds. An ordinary day names none: a usual Load already adds about 25 minutes.

| Reason | When | The line |
| --- | --- | --- |
| A hard day | yesterday's Load was 13 or more, the hard day of the week view and of "What moved it" | "Yesterday was hard, so you needed 8:10." |
| A short night before | the night before added 20 minutes or more, so it was about 45 minutes short | "You slept short the night before, so you needed 8:10." |

- When both hold, the one that added more minutes is named. On a tie, the hard day.
- With no Load yesterday, a usual one is counted and no reason is named.
- In the pictures: 8:10 follows a Load of 14.5, which added 40 minutes, and a night before that added 20. The 7:35 of the other mornings follows a usual Load of 11.6, and names no reason.

**The made-up mornings follow the real rule.** `source/draw.cjs` works out each one with the Sleep rule and its numbers, and stops when a card shows a score or points the rule cannot give. Only "Causes the score does not have yet" is outside it.

**Built Dec 30, 2026** (task 2), in Light. From the browser test, in WebKit, on made-up data:

![The Sleep page of a bad night, as built](built/01-sleep-page-bad-night.png)

| Night | As built |
| --- | --- |
| Bad | ![Two rows and the heart line](built/02-bad-night.png) |
| Ordinary | ![One row](built/02-ordinary-night.png) |
| Good | ![No row, one line](built/02-good-night.png) |
| Good, heart slow | ![The heart line by itself](built/02-good-night-heart.png) |
| The row under it, opened | ![The three parts](built/02-how-45-adds-up-open.png) |
| 320 wide, largest text | ![The card at 320 wide and 1.2 text](built/07-320-wide-largest-text.png) |

### The heart line

Under the rows, below "Also last night, not in the score": "Your heart took long to settle. 2:10 to reach its low. Your usual is 50 minutes."

- It has no points and no chip. The heading says it is not in the score. ATP already counts the heart, so points here would count it twice.
- It shows when settling took an hour or more over his usual and 1.5 spreads over it. That is rare.
- Settling is the time from falling asleep until the heart rate, as the middle value of 30 minutes, first comes within 3 beats of the night's lowest. The usual is the mean of the 30 nights before, from 7 nights.
- It can show on a morning when nothing cost much.
- Sergio has not yet said yes to this line. The card works without it.

### Other causes

A second Sleep study (fuel-80637241) may change the parts of the score. The card does not care which parts there are.

- The app gives the page a list of costs, each with an id and whole points, already cut to those of 5 or more and to two.
- The page has the words for each id. An id it does not know has no row, so an older page never shows a wrong word.
- A new part needs a row name, a second line, a title phrase and an icon. Nothing else changes. Picture 2 shows two made-up ones.
- The same holds for "not in the score": a line needs a name and a second line. Drinks from the morning note is drawn as a later one.

## 2. A bedtime row in "What moved it"

![Heart rate variability before and after](03-bedtime-row.png)

![The card at its real size](04-bedtime-row-cards.png)

Going to sleep over an hour later than usual was the firmest mover the study found. The card looks at the day before, the last meal and a short night. It does not look at bedtime.

- **When it shows.** On heart rate variability and resting heart rate, the morning after he fell asleep over an hour later than his usual. Never for an early night.
- **What it says.** "Asleep at 12:30 AM. 1:20 after your usual of 11:10 PM." The chip has the gap after such nights, in ms or bpm, with its arrow.
- **Beside the other rows.** It is one more row of the same card, under the same two limits: 8 nights or more on each side, and a gap over the reading's usual change. Rows stay at three at most, the largest gap first, and the title names the largest.
- **90 days, not 30.** If one night in seven is late, 30 days hold about 4, and the row would never pass 8. This row alone counts the 90 days before. The note says so.
- **Its usual change** is taken from those same 90 days: the mean change from one night to the next, never less than the mean difference between any two of the nights. The other rows keep their 30.
- **Late and short nights are often the same nights.** Today two rows are marked only when their days are exactly the same (`sameAs`). That can never hold here, since this row counts 90 days and the short night row 30. So this pair gets a rule of its own:
  - Both are looked at over the 90 days before. Hours asleep are known for all of them.
  - Take the nights that were late, short (under 7 hours), or both. When 6 in 10 or more of them were both, the two are "mostly the same nights".
  - The lower of the two rows then says: "Mostly the same nights as “Asleep at 12:30 AM”, so either could be the reason."
  - The title names both when the two are mostly the same nights, both pushed the way the reading went, and one of them is the first row: "A late bedtime or a short night is the likely reason."
  - The share, 6 in 10, is a number in `scores.json` under `moved`. It is a starting point.
  - Other pairs keep today's rule.
- **A link, not proof.** The note under the rows says "Patterns from your own nights, not proof." Late nights come with drinks, weekends and hard days.
- With under 8 late nights in 90 days there is no row, and nothing says so.
- Sleep keeps no such row: bedtime is part of that score.

## 3. The morning note

![The morning note, versions A and B](05-morning-note.png)

Nothing records how rested he feels, so no Sleep score can be tested against it. Drinks can move a night's readings and look like the start of an illness. Three questions on one screen:

| Question | Answers |
| --- | --- |
| How rested do you feel? | 1 to 5. 1 is worn out, 5 is fully rested |
| Drinks last night? | Yes or No |
| Ill today? | Yes or No |

**A is recommended:** a card on Today, where the three scores will be. "Skip" is at its top. The rest of Today works, so breakfast can be logged first. Three taps and "Show my scores".

**B** is a sheet over Today with a word on each number. The scale is clearer. But it covers Today until it is closed, and it is taller: five rows where A has one.

| | A | B |
| --- | --- | --- |
| Skip on the first screen, 320 wide | yes, "Skip" at the top | yes, the close button |
| "Show my scores" on the first screen, 390 wide | yes | yes, with the usual and the largest text |
| "Show my scores" on the first screen, 320 wide | no, a scroll | no, a scroll |
| Today can be used while it waits | yes | no |

On a phone 320 wide, neither version shows "Show my scores" without a scroll (picture 7). Both show their skip.

Both follow these rules:

- **Before the scores.** While the note is open, Today holds back the three scores, "Health today" and "This week". My day and the tab bar stay.
- **Skipping is one tap**, and it is on the first screen of every phone at every text size: "Skip" at the top of A, the close button of B. "Show my scores" with nothing chosen skips too.
- **No nagging.** It is asked once a day. No message, no badge, no count on the gear. A skipped day is never asked again.
- **No answer is no answer.** A question left open is stored as nothing. A tap on a chosen answer clears it. Nothing is chosen at the start.
- **When it is asked.** Today is opened on the day itself, the night is in, and it is under 4 hours since he woke. After that, the scores show and the note can be added from the Sleep page.
- **When it is not.** No night yet, no sleep recorded, Apple Health not connected, or an earlier day.
- **A switch.** Settings, under "You": "Morning note", on at first. Where it is kept is under "What is stored".

### Where it appears first

**On the iPhone.** Three reasons:

1. The scores are worked out on the iPhone, and Today is where Sleep first shows in full. The page can hold all of it back with one rule.
2. Three questions fit one iPhone screen at the largest text. On the smallest watch they need a scroll.
3. The answers are saved with the rest of his data at once, with no message to wait for.

The watch can ask later (task 6). The widgets never ask: a widget has no room for three questions.

**What is not solved:** three places still show a number while the note is open.

- The watch face and the widgets go on showing Sleep and ATP.
- The tab bar stays, and the ATP row on Progress opens the week page with this morning's ATP on it.

If he looks at one of them before answering, the number has been seen. It is not known which he looks at first. Task 7 holds them back too, if he wants it.

### Fixing it later that day

![The note on the Sleep page](06-fix-it-later.png)

A card on the Sleep page, above "How Sleep is worked out": what he answered, what he left open, and "Change it". It opens the same three questions with "Save". A skipped day says "No note this morning." and "Add it". An earlier day shows the note and cannot be changed.

### As built

**Built Dec 30, 2026** (task 5), version A, in Light. From the browser test, on made-up data:

![The note on Today, as asked and after three taps](built/05-note-on-today.png)

| Part | As built |
| --- | --- |
| The Sleep page: skipped, one question open, answered | ![The three cards](built/06-note-on-sleep-page.png) |
| "Change it", and the same at 320 wide with the largest text | ![The sheet](built/06-change-it.png) |
| Today at 320 wide, 320 wide with the largest text, and 390 wide with the largest text | ![The first screen of each](built/07-note-320-wide-and-largest-text.png) |
| The switch in Settings | ![Morning note, on](built/08-switch-in-settings.png) |
| iPad mini upright | ![The note in the first column, My day beside it](built/08-ipad-upright.png) |

Where the build goes past the drawings:

- **The scores of a day before are never held back.** While the readings are read again, Today shows the last scores, and the note waits for the day's own night.
- **A page of scores left open the day before waits too**: the Sleep page, a reading, ATP opened or the week. A workout's page opens from My day as always.
- **A note he is answering stays** when the 4 hours end, until he taps "Show my scores" or "Skip".
- **The warning about a reading far above usual waits too.** It names what the night gave.
- **An earlier day with no answers has no card** on the Sleep page. Every day before the note existed would else say "No note that morning."
- **With the switch off, nothing offers to add a note.** A note given before still shows, and today's can be changed.
- **With no sleep recorded there is no card.** The note is never asked with no night.
- **The switch has a line under its name**: "Asks how you woke up before your scores show.", or "Off. Your scores show as mTOR opens."
- **On an iPad upright** the first column is as narrow as a small phone, so Yes and No go under their question there too.
- **After "Show my scores" or "Skip" Today goes to its top**, where the scores are.

## The largest text and 320 wide

![Each part at 320 wide and at the largest text](07-large-text-and-320.png)

Checked at 1.2 times, the most the app grows, on phones 390 and 320 wide. The script stops on text under 16 px that is no unit or chip, on anything to tap under 44, on words under a number and on anything wider than the screen.

- With larger text or under 360 wide, Yes and No go under their question.
- Under 360 wide, a chip of "What moved it" goes under its row's name at every text size. Today that happens only with larger text, and the new sentence about the same nights was squeezed to under 110 points.
- A phone 320 wide is 568 tall. There neither version shows "Show my scores" on the first screen, with the usual or the largest text. A scrolls with Today and B scrolls inside its sheet. Both show their skip on the first screen.
- Picture 7 draws both versions as the first screen, in their phone. Each single card is shown at the width it has on the phone.

## What is stored

In the saved data (`fuel.json`), beside `weights`:

```
mornings: { "2030-01-15": { at, rested, drinks, ill } }
```

- The key is the day he woke, the day the night belongs to.
- `at`: when it was last changed, milliseconds since 1970.
- `rested`: 1 to 5. `drinks` and `ill`: true or false.
- **A question with no answer has no field.** Never `false`, never `0`.
- **A skipped day** is a record with `at` alone. So "asked and skipped" and "never asked" stay apart, and a skipped day is not asked again.
- It is typed by him and Apple Health has no copy. So it is in the saved data, not in the `Body` folder, which is left out of every backup.

**The switch** is `settings.morningNote`, beside `unit`. Only `false` turns the note off. No value means on, so data from before the switch asks. A new phone starts with `true`, which puts the field among those the backup writes: the backup and Import carry it, and a switch turned off stays off after a restore.

**Backup.** `mornings` and the switch go into the backup file and the daily iCloud copy (`backupData`), and Import checks them (`okData`). Snapshots copy it. Erase all data removes it, and Undo brings it back. The backup `version` stays 2: an older mTOR reads such a file rightly and leaves the field out. The monthly study reads it from the daily copy.

**The website** has no Today tab, so it never asks. It keeps `mornings` through a save and a backup.

## How it moves between watch and iPhone

In the first build nothing moves: the note is asked and stored on the iPhone. `docs/watch-sync.md` changes first when task 6 is built, with these rules:

- **Pack.** `morning: { day, open, rested, drinks, ill }` for the phone's `day`. `open` is true while the note waits for an answer. A question with no answer has no field. An older watch app passes over it, so the pack's version stays 1.
- **Entry.** A new kind, `morning`, with `rested`, `drinks` and `ill`, each left out when not answered. Its `day` and `at` come from the watch at the tap, as for every entry.
- **Version 4.** An older iPhone app does not know the kind. A version it has not seen makes it keep the entry and say "Update mTOR on your iPhone", as it does for Apple's scores.
- **The page adds it**, not the app: it belongs in `fuel.json`. It goes through the inbox, one save, `synced` and the pack's `added`, like a meal.
- **Both answered.** The note with the later `at` wins whole. A skip never replaces answers.
- **After a restore** the watch sends it again with its other entries. `synced` stops a second add.
- **Nothing new is frozen.** No new file, folder or widget kind.

## Build tasks, in order

| # | Task | Where | Needs |
| --- | --- | --- | --- |
| 1 | The costs, the reason for a higher need (a hard day or a short night before, by the two limits above) and the heart's time to settle, worked out beside the score | FuelCore, `BodySleep.swift`, `scores.json` | nothing |
| 2 | "What cost you most" and "How 45 adds up" on the Sleep page. The bedtime row leaves "What moved it" on Sleep, and that card is left out there when it has no row | `page/readings.js` | 1 |
| 3 | The bedtime row for heart rate variability and resting heart rate: 90 days for its nights and its usual change, the "mostly the same nights" rule with its share in `scores.json`, and the title that names both. Under 360 wide the chip goes under the name | FuelCore, `BodyMoved.swift`, `scores.json`, `docs/body.md`, the icon in `page/readings.js`, `page/today.css` | nothing |
| 4 | `mornings` and `settings.morningNote` in the saved data, the backup, Import, snapshots and Erase | `page/data.js`, `page/settings.js`, `docs/training-data.md` | nothing |
| 5 | The note on Today, the card on the Sleep page and the switch in Settings | `page/today.js`, `page/readings.js`, `page/settings.js` | 4 |
| 6 | Later: the note on the watch | `docs/watch-sync.md` first, then the pack, the entry and a watch screen | 5 |
| 7 | Later, if wanted: the widgets, the watch and the ATP row on Progress hold the numbers back while the note is open | the pack, the widgets' copy, `page/progress.js` | 5 |
| 8 | Later: "Drinks last night" under "not in the score" | `page/readings.js` | 2, 5 |

Tasks 1 to 3 need no new data. Task 1 waits for the second Sleep study if that changes the parts.

Each task adds its tests: FuelCore tests for 1 and 3, page tests and a browser test at 1.2 and 320 wide for 2 and 5, a backup test for 4.

## What each device shows

| Device | Shows |
| --- | --- |
| iPhone | all three parts |
| iPad and a wide window of the iPhone app | the same cards, in the two columns the Sleep and reading pages already have. The note is a card at the top of Today's first column |
| Website on a computer | none: it has no Today, Sleep page or readings |
| Apple Watch | nothing new until task 6 |
| Widgets | nothing new |

## Choices Claude made that Sergio has not been asked about

1. **A for both.** The cost card takes the place of "What made 45", and the note is a card on Today.
2. **The heart line is drawn.** The study left it for him to decide.
3. **The note holds back "Health today" too**, not only the three scores. Heart rate variability and hours of sleep say as much as the score.
4. **The widgets, the watch and the ATP row on Progress still show the numbers** while the note is open (task 7 is the other way).
5. **The note is in the daily iCloud copy.** That is his own iCloud Drive. Drinks and illness are in it.
6. **Asked for 4 hours after waking**, every day, with a switch. The study asked for 90 days. A date to stop is not drawn.
7. **The bedtime row counts 90 days**, where the other rows count 30.
8. **"Skip" is a second button in A**, at the top, so skipping never needs a scroll. It is card colour: "Show my scores" stays the one lime button.
9. **"Mostly the same nights" is 6 in 10**, and "Yesterday was hard" needs a Load of 13 or more. Both are starting points.

## How the pictures were made

`node docs/design/dec29-sleep-causes/source/draw.cjs` opens the app from this repo on the made-up phone of `test/browser`, in Playwright's Chromium. "Before" is the app as it is. "After" is the same screen with the change made on the open page by `source/edits.js`, with the app's own styles and row helpers. `source/small.py` then brings the pictures to 256 colours.

Not checked: a real iPhone, VoiceOver, and WebKit. The pictures are from Chromium.
