# The note after lifting: effort and caffeine

Drawings and a short spec, Dec 29, 2026. Nothing here is built. All numbers are made up.

Sergio asked on Dec 29, 2026 for one tap after lifting for how hard it felt, 1 to 10: "Ok, but also time of day collected automatically and if I took caffeine or not". The aim is to test, in about three months, whether Sleep, ATP and Load say anything about how a session goes.

**Approved by Sergio on Dec 30, 2026, 7:20 AM Eastern:** watch version A, the crown. The effort is not saved to Apple Health during the test.

## What it is

After a workout is saved, mTOR asks two things once: how hard it was, 1 to 10, and whether he had caffeine before it. The app saves the start time by itself. Either answer can be left out. No answer is stored as no answer.

| Number | Word |
| --- | --- |
| 1 to 3 | Easy |
| 4 to 6 | Moderate |
| 7 and 8 | Hard |
| 9 and 10 | All out |

These are the four words Apple's own effort screen uses, so a number reads the same in mTOR and in Fitness. Apple's pages name the words but not which numbers each covers. The numbers above are to be checked against his watch in the build.

## 1. The watch: two versions

![The watch, two versions](01-watch.png)

**A, the crown, is chosen.** One screen. The crown sets the number, a tap answers caffeine, and Save stores both. Every button is 44 points high. He sees both answers before Save. It works as Log weight does.

B was two screens and two taps with no Save. Its number tiles were 38 points high and as narrow as 35, and a wrong tap was stored at once. It is not built.

How A behaves:

- **The number starts empty**, as a dashed box with "?". The first click of the crown shows 5. Each click after is one step, and it stops at 1 and 10. With VoiceOver, a swipe up or down does the same.
- **Caffeine starts with neither half chosen.** The half he answered last time has a dashed outline, and "Last: yes" stands above it. It is still not an answer until he taps it. With no earlier answer there is no outline and no "Last".
- **Save** is locked until there is one answer. With one answer it stores that one, and the other stays not answered. Double Tap does Save.
- **Skip** closes the screen and stores nothing.
- The heights, top to foot: 31 for the top row, 4, the box 72, 7, the label 18, 3, the switch 44, 21, the buttons 44, 13. That is 257.

## 2. Where it sits on the watch

![Where it sits on the watch](02-watch-around.png)

| Step | What happens |
| --- | --- |
| End workout? | As now. "Save workout" saves the workout first, also to Apple Health, as now |
| How hard? | Shows once, right after the save worked, also after "Save without". The workout is safe already, so nothing here can lose it |
| Done | Says the answer back: "Effort 7. Caffeine: yes." |
| Skip, a lowered wrist, the app closed | Nothing is stored. The question does not come back by itself: no buzz, no notification, no count on Settings |
| Later that day | Today's list ends with one row for the workout saved today. A tap opens the same screen, with his answers filled in and "Back" in place of "Skip" |
| The next day | The row is gone from the watch. The iPhone can still add or change it |

**Done, with and without the chip.** Right after Save the iPhone does not have the workout yet, so Done usually shows the "Not synced" chip. Then the answer takes the place of "Saved on the watch" under the chip: the chip already says where the workout is. Once the iPhone has it, the answer is a second line under "Saved to Apple Health". After Skip, Done is as now.

**The answer on Done has no effort word.** It is one line, about 177 points wide. With the word, "moderate" takes about 210 and is cut off. There is no room for a second line under the chip. The longest answer without it, "Effort 10. Caffeine: yes.", takes about 145. The word is on the question, in the box the crown turns.

**The row on Today.** It is the last row of the list the crown scrolls, under the exercises. So the name, the "Not synced yet" chip with its count, the buttons and the page dots keep their place, and nothing gives way. It is one line, the day's name and "Effort 7" or "Add effort", in a tap 44 high. With a short list it shows at once. With the chip and a name on two lines, the list has room for one row, as now, and the row is a turn of the crown away. A day name too long for the row takes a second line.

Black is built from the same layout with the Black colours of `docs/watch-look.md`. The first picture shows both.

A workout with no set done is not saved, so it is not asked about.

## The watch as built

Drawn from the app's own views on a Mac, at 211 × 257, with made-up data. No simulator and no watch.

![The watch as built, Light](05-watch-built-light.png)

![The watch as built, Black](06-watch-built-black.png)

The last picture of each is not in the drawings above. It is the last workout of a program, saved today: there is no list then, so the row stands under "No workout waiting".

## 3. The iPhone

![The iPhone](03-iphone.png)

**Which card a Train day shows** depends on two things: whether the workout is answered, and whether it was today. Answered means effort, caffeine or both. A workout is today's when a set of it was ticked today. A workout is over when every set is done or skipped, or the watch saved it.

| The workout on that day | Today | An earlier day |
| --- | --- | --- |
| Over, not answered | The card "After lifting", at the top of the day | No card |
| Over, answered | The same card "After lifting", with the answers filled in | "How it felt" (section 5), at the top of the day |
| Sets left on the iPhone, not answered | One row under the open exercise: "How hard was it?" It opens the card in a sheet | No card and no row |
| Sets left on the iPhone, answered | The same row, saying the answer | "How it felt", at the top of the day |

- **A day shows one of these at most.** A day with no set ticked shows none.
- **An earlier day with no answer never asks** on Train. On the iPhone, with Apple Health connected, the workout's page still offers "Add" (section 5). The website cannot add an answer after the day.
- **Saved on the watch with sets left**, the card sits under "Saved on your watch."
- **Focus mode** has the card "After lifting" under "Workout done", today only. With sets left it has no card and no row: it shows the next set to do. "Close" leads to Train.
- **The row is there from the first tick**, so a workout stopped early on the iPhone can be answered that day. This matters for the test: the days he stops early are the ones most worth having.
- **Effort:** ten buttons in two rows, 48 high. One tap answers. The card's title then says it: "7 of 10, hard."
- **Caffeine:** a choice of No and Yes with its label above. The half he answered last time is dashed, and the line under it says "Last time: yes. A tap answers."
- **Each tap is saved at once**, with a message and Undo. A tap on the chosen number or half takes the answer back.
- **Nothing to skip.** The card and the row block nothing. Left alone, they store nothing. There is no reminder and nothing under "Things to check".
- **A workout done on the watch** shows the watch's answers on its Train day once they arrive, also with sets left. The card "After lifting" says "Answered on your watch."

## 4. The time

There is nothing to do for the time.

- **The start counts.** It is the first tick on the iPhone, or Start on the watch. The app already saves it with the end.
- **It is kept as the clock read where he trained.** The device that starts the workout also saves how far its clock is from UTC, in minutes. So a workout at 6 PM in another time zone stays 6 PM, wherever it is read later. Nothing is dated again, as now.
- **A workout logged later** has the time of the typing, not of the lifting. One whose sets were all ticked within 10 minutes counts as logged later. Its time of day is "not known" in the new card ("Started: not known") and in the test, and nowhere else. The top card of the workout's page keeps the times of the ticks, as now. Effort and caffeine can still be answered. The 10 minutes are a guess.
- **A workout from before this** has no saved clock difference. Its time of day is read in the zone the phone is in then. That is right unless he trained while travelling.
- **When he answered** is saved too. So the test can leave out an answer given days later.

## 5. A past workout

![Where it shows afterwards](04-afterwards.png)

- **The day on Train**, on every device. From the day after the workout, a day that has an answer shows a card "How it felt" at its top: the effort in its title, then "Caffeine before" and "Started". "Change" opens the card of section 3 in a sheet. This is the place that works for any past day: Train's day list opens it.
- **The workout's page, on the iPhone only.** The page opened from My day on Today has the same card under the Load. A workout with no answer says "Not answered yet." and offers "Add".

| Device | What it shows |
| --- | --- |
| iPhone app | Sections 3 and 5: the card or row on Train, the card on the day afterwards, and the card on the workout's page |
| Website, on an iPad mini upright (744 × 1133) or sideways (1133 × 744) | Train only: the card, the row and "How it felt" on the day, in Train's two columns. It has no Today and no Apple Health, so it has no workout page |
| Website, on a computer from 1280 × 800 to 2560 × 1440 | The same as the iPad, as the picture shows at 1280 |
| Apple Watch | Sections 1 and 2 |

The iPhone app is built for the iPhone alone, so an iPad or a computer reaches mTOR only as the website. A browser test of the workout's page at those widths would prove nothing: no such screen exists there.

## What is stored

In the block, beside `times` (`docs/training-data.md`):

```
felt: { "cycle|day": { effort, effortAt, caffeine, caffeineAt, from } }
```

| Field | Meaning |
| --- | --- |
| `effort` | 1 to 10. Not there when not answered |
| `caffeine` | `true` or `false`. Not there when not answered. Never `false` for no answer |
| `effortAt`, `caffeineAt` | when each was last answered or taken back, in milliseconds since 1970 |
| `from` | `{effort, caffeine}`: the watch entry behind each, only those from the watch |

And in the workout's `times`: `offset`, the minutes between the clock and UTC at the start.

- Skip stores nothing. A workout nobody answered has no record.
- Taking an answer back removes the value and keeps its time, so an older answer from the watch does not come back.
- It is in the backup file and the daily iCloud copy with the rest of the block. `felt` has to be added to the block's fields in the backup and to the check that opens one. The backup's version stays 2. An older mTOR opens such a file and leaves the note out.
- Erase, Undo, snapshots and restore treat it as they treat `times`.

## Between watch and iPhone

`docs/watch-sync.md` changes first. The rules to add:

- **Watch to iPhone:** a new entry kind, `felt`, with `key` (`block, cycle, day`), and `effort`, `caffeine` or both. A field left out means "not touched", never "no". `at` is the moment of Save. A change on the watch sends the kind again.
- **Its version is 2**, as for `warmup`. An iPhone app from before it keeps the entry in its inbox, changes nothing and says "Update mTOR on your iPhone". An older watch app never sends one.
- **The later answer wins, for effort and for caffeine each by itself**, as for a warm-up's tick and numbers.
- **The clock difference** goes in the `workout` entry as `offset`. The watch notes it at Start. An older iPhone app passes over it.
- **The watch's clock difference wins.** When the sets arrive before the `workout` entry, the iPhone has already noted its own at the first of them. The entry's `offset` replaces it, as its start and end replace the times.
- **iPhone to watch, in the pack:** a day trained today carries `felt` with the answers the iPhone holds. The pack also has `caffeineLast`, his last caffeine answer, for the dashed half. The watch shows its own waiting entries on top, as with sets. An older watch app passes over both, so the pack's version stays 1.
- Don't save sends no `felt`: the question comes only after a save.
- After a restore, a `felt` entry is sent again like any other, and counts once.
- This is a rule the page owns. The watch works out nothing: it shows what the pack says and sends what he tapped.

## Apple Health

**It can be done.** Apple's HealthKit has had a workout effort score since iOS 18 and watchOS 11, which are the oldest versions mTOR runs on. An app writes a sample of the type [`workoutEffortScore`](https://developer.apple.com/documentation/healthkit/hkquantitytypeidentifier/workouteffortscore) in the unit [`appleEffortScore()`](https://developer.apple.com/documentation/healthkit/hkunit/appleeffortscore()), then ties it to the workout with [`relateWorkoutEffortSample(_:with:activity:)`](https://developer.apple.com/documentation/healthkit/hkhealthstore/relateworkouteffortsample(_:with:activity:completion:)). It needs a new permission, asked once.

**It is not done during the test.** Sergio chose this. mTOR already reads that score back. ATP's Activity part leaves out a workout with no effort score, which today is every lift (`docs/body.md`, "Activity: Training Load as a percent"). Saving his answers there would make lifting count in ATP. ATP would then partly rest on the answers it is tested against.

Not known, from Apple's pages:

- Whether the iPhone app may tie a score to a workout that the watch app saved. The pages for these calls have no text beyond the declarations.
- Which numbers each of Apple's four words covers.

After the test, the answers kept in mTOR can be sent to Apple Health in one go. Apple's steps for rating by hand are in ["Start a workout on Apple Watch"](https://support.apple.com/guide/watch/start-a-workout-apdd16e8761a/watchos).

## For the test in three months

- This note gives, for each workout: effort, caffeine, the start as a time of day, and when he answered. All are in the backup file.
- **Sleep, ATP and Load of a day are in no backup.** They are worked out on the phone from Apple Health. The test's report (fuel-5f19406e) has to get them from the phone and join them by day.
- An answer is his own, typed with no number on screen to copy. Last time's effort is never shown on the question, so it cannot pull the answer.

## Build tasks

In this order. Tasks 2 and 3 can run side by side.

1. **Store and rules, in the page.** `docs/watch-sync.md` and `docs/training-data.md` first. Then `felt`, `offset`, the `felt` entry, the two pack fields, the backup and the shared fixtures. Tests in `test/data.test.mjs` and `test/settings.test.mjs`: later answer wins by field, not answered is never no, a repeat counts once, the watch's clock difference replaces the iPhone's, a restore, an older backup.
2. **The iPhone screens.** The card on Train and under "Workout done", the row for a day with sets left, "How it felt" on a day afterwards and on the workout's page, the sheet behind "Change", the message with Undo. Browser tests of Train at 390, 744 and 1280 wide and at the largest text size, and of the workout's page at 390 only.
3. **The watch's shared code, in FuelCore.** The entry kind, reading the pack fields, and the waiting answers on top of the pack. The watch also notes the clock difference at Start, keeps it with the workout in `workout.json`, and sends it as `offset` in the `workout` entry. Swift tests on the shared fixtures, one of them for a workout started in another time zone.
4. **The watch screens.** The question after Save, the line on Done, the row on Today and the fix. Both looks. Drawn on the Mac against these pictures. Still to check on his wrist: the crown's first click, that the answer on Done clears the button with and without the chip, and the row at the end of Today's list.
5. **After the test: Apple Health.** First a check on his devices that the score can be tied to the watch's workout. Then the permission, the write, and the rule that keeps ATP honest.

## How the pictures are made

`source/draw.cjs` draws all four. The watch screens are drawings in points, with the colours and sizes of `docs/watch-look.md`. "End workout?" is the picture drawn from the watch's own views. The iPhone pictures are the app itself on made-up data, with the new card added to the open page. The iPad and computer pictures are the website, opened without the iPhone app's link, so they show what a browser there really has. The script stops when words are too wide for their one line on the watch.
