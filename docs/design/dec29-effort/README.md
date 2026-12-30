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
| Done | As now, with one more line when he answered: "Effort 7, hard. Caffeine: yes." With the "Not synced" chip there is no room, and the line is left out |
| Skip, a lowered wrist, the app closed | Nothing is stored. The question does not come back by itself: no buzz, no notification, no count on Settings |
| Later that day | Today has one row for the workout saved today. A tap opens the same screen, with his answers filled in, "Back" in place of "Skip" |
| The next day | The row is gone from the watch. The iPhone can still add or change it |

Black is built from the same layout with the Black colours of `docs/watch-look.md`. The first picture shows both.

A workout with no set done is not saved, so it is not asked about.

## 3. The iPhone

![The iPhone](03-iphone.png)

- **Where:** a card under "Workout done", in focus mode and on Train, on the day of the workout.
- **Effort:** ten buttons in two rows, 48 high. One tap answers. The card's title then says it: "7 of 10, hard."
- **Caffeine:** a choice of No and Yes with its label above. The half he answered last time is dashed, and the line under it says "Last time: yes. A tap answers."
- **Each tap is saved at once**, with a message and Undo. A tap on the chosen number or half takes the answer back.
- **Nothing to skip.** The card blocks nothing. Left alone, it stores nothing. There is no reminder and nothing under "Things to check".
- A workout done on the watch shows the watch's answers in the same card once they arrive.

## 4. The time

There is nothing to do for the time.

- **The start counts.** It is the first tick on the iPhone, or Start on the watch. The app already saves it with the end.
- **It is kept as the clock read where he trained.** The device that starts the workout also saves how far its clock is from UTC, in minutes. So a workout at 6 PM in another time zone stays 6 PM, wherever it is read later. Nothing is dated again, as now.
- **A workout logged later** has the time of the typing, not of the lifting. One whose sets were all ticked within 10 minutes counts as logged later: its time of day is "not known", on its page and in the test. Effort and caffeine can still be answered. The 10 minutes are a guess.
- **A workout from before this** has no saved clock difference. Its time of day is read in the zone the phone is in then. That is right unless he trained while travelling.
- **When he answered** is saved too. So the test can leave out an answer given days later.

## 5. A past workout

The workout's page, opened from My day on Today, has a card "How it felt" under the Load: the effort in its title, then "Caffeine before" and "Started". "Change" opens the card of section 3 in a sheet. A workout with no answer says "Not answered yet." and offers "Add". This works for any day, not only today.

![A past workout on wider screens](04-wide.png)

| Screen | What it shows |
| --- | --- |
| iPhone | The card under "Workout done". The "How it felt" card second on the workout's page |
| iPad mini, upright (744 × 1133) | The page's two columns. The card is second in the left one |
| iPad mini, sideways (1133 × 744), and computers from 1280 × 800 to 2560 × 1440 | The page's two columns, as the computer in the picture. The card is second in the left one |
| Apple Watch | Sections 1 and 2 |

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
- **The clock difference** goes in the `workout` entry as `offset`. An older iPhone app passes over it.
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

1. **Store and rules, in the page.** `docs/watch-sync.md` and `docs/training-data.md` first. Then `felt`, `offset`, the `felt` entry, the two pack fields, the backup and the shared fixtures. Tests in `test/data.test.mjs` and `test/settings.test.mjs`: later answer wins by field, not answered is never no, a repeat counts once, a restore, an older backup.
2. **The iPhone screens.** The card under "Workout done" and on Train, the card on the workout's page, the sheet behind "Change", the message with Undo. Browser tests at 390, 744 and 1280 wide and at the largest text size.
3. **The watch's shared code, in FuelCore.** The entry kind, reading the pack fields, and the waiting answers on top of the pack. Swift tests on the shared fixtures.
4. **The watch screens.** The question after Save, the line on Done, the row on Today and the fix. Both looks. Drawn on the Mac against these pictures. Still to check on his wrist: the crown's first click, and that the line on Done clears the button.
5. **After the test: Apple Health.** First a check on his devices that the score can be tied to the watch's workout. Then the permission, the write, and the rule that keeps ATP honest.

## How the pictures are made

`source/draw.cjs` draws all four. The watch screens are drawings in points, with the colours and sizes of `docs/watch-look.md`. "End workout?" is the picture drawn from the watch's own views. The iPhone, iPad and computer pictures are the app itself on made-up data, with the new card added to the open page.
