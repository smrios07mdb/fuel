# Architecture

mTOR is Sergio's app for food, weight, training and recovery. It has no account and no server of its own. Commands are in `CLAUDE.md`.

It runs three ways:

- **Web page:** `index.html` with the scripts and styles of `page/`, served by GitHub Pages. No build step.
- **iPhone app:** the same page in a web view. Swift adds files, Apple Health, iCloud Drive, widgets and the watch link. Today (Sleep, ATP and Load) is only here.
- **Watch app:** Swift. It logs food, weight and sets, also with the phone away. It shows the scores and has watch face parts.

The web page and the iPhone app do not sync. A backup file moves data between them. Shared Swift is in `apple/FuelCore`.

## Parts

```
   USDA food search
          ^  search words out, foods back
          |
   the page: screens, food and training rules
     in Safari: from GitHub Pages, data in browser storage
     in the iPhone app: reaches Swift through apple/Phone/bridge.js
          |
          v
   iPhone app (Swift) <---> Apple Health
     |  fuel.json    \----> iCloud Drive (daily backup file)
     |
     |  pack: answers, phone to watch
     |  entries: what was done, watch to phone
     v
   Watch app <------------> Apple Health
```

## One copy of the rules

Food and training rules are in the page. The watch is sent answers: totals, targets, saved meals and each set to do. That is the **pack** (`makePack`). The watch sends **entries** back, and the page adds them (`addEntries`). On its own the watch adds what still waits to the pack's numbers. It never works out progression.

Three rules are exceptions. The watch applies them itself, in `apple/FuelCore`: which daily target applies (training or rest day), the order of sets in a superset, and when a rest starts. A change to one of them must be made in the page and in FuelCore. Neither starts one before a superset partner. After the last set of a workout they differ today: the watch starts none, and the page does.

One number on Today is worked out in both too: weight's distance from his usual, in lb or kg. The page works it out for Today (`reading` in `page/today.js`), and FuelCore for the watch's pack (`PackBody.weightDiff`). A change to it must be made in both.

One name is worked out in both too. A workout done in mTOR is called by its program day, in the page (`trainedDay`) and in `TrainingLog.dayName`, by which a workout's page compares it.

The body scores are another exception. Swift works out Sleep, ATP and Load from Apple Health (`docs/body.md`), and both the watch and the iPhone move ATP through the day, with the same code in FuelCore (`docs/watch-sync.md`, "Live ATP on the iPhone").

## The watch correction

The daily burn is what the watch says, times a correction learned from food and weight (`correction` in `page/data.js`). With the goal Lose, Maintain or Bulk, the calorie target follows it. Only the page works it out: the watch gets the target in the pack.

- What one day teaches: the food eaten less the weight trend, over the watch's burn, from the 28 days up to it. It stays between 0.7 and 1.3.
- A day teaches only when 22 of those 28 days are complete, with 12 weigh-ins or more. The burn has to be there on 10 of the complete days, and the weigh-ins have to span 10 days. Otherwise the last correction stays. Before the first one there is none.
- For 3 weeks after a change of goal nothing is learned, because water comes and goes. After that only the days from a week after the change are used.
- It moves by at most 150 kcal a week, the first one too, which starts from no correction. The watch's own average can still move the target by more.
- Only finished days count, so logging today does not move it.

The page works it out again from the log each time, day by day from the first complete day, so a day put right later is right in it too.

Many days put right at once must not move the target at once. So the page keeps the correction in use, with its day (`usedCorrection`), and follows the log's one from there:

- By at most 150 kcal a week, so not on the same day, and by 150 at most after a break.
- A factor of `null` means the watch was not corrected. Then it starts from no correction.
- With nothing kept, as in data from before, the log's one is used as it is.

## Pace

Lose and Bulk each take a pace in percent of body weight a week (`targets.losePct`, `targets.bulkPct`, 0.1 to 1). The page suggests 0.6 and 0.25 and sets neither by itself. With none, the target is 500 kcal under or over the burn, as in data from before.

- The target is the burn plus `pct / 100 × weight × 7700 / 7` kcal, rounded to 10 (`planKcal` in `page/settings.js`). The watch gets it in the pack.
- The weight is the 7-day average on the Weight page: of the 7 days up to the last weigh-in (`lastAvg`), which "To go" uses too. So the target stays put when the weigh-ins stop. A past week goes by the weigh-ins up to its end. With no weigh-in at all the pace waits and the target takes 500 kcal.
- The goal date, the Pace card and the week summary plan by the same number. A past week goes by the pace kept in `targetHistory`, or by 500 kcal where none was kept.
- On pace: the 28-day trend is within 0.2 lb a week of plan, and it moved the planned way. A bulk gaining over 0.5% of body weight a week gets a warning.
- A change of pace is not a change of goal, so the watch correction goes on.

## Training days

With "Different targets on training days" on, a training day has its own calories and carbs. `targets.kcal` is the goal's calories, and `targets.trainKcal` less that is the extra a training day gets over another day. Both move together when the goal moves them or Kcal is typed.

`targets.trainFrom` says where the extra comes from, and `targets.trainDays` the training days a week (1 to 7, 1 to 6 for `rest`). The days follow the current program's cycle from Monday to Monday (`followProgramDays` in `page/settings.js`). `targets.trainPlan` keeps the program's number for the week with that Monday (`weekPlanDays`). Until the first set of the week is ticked, the number follows the program at once. So a new block, a new program file or another current block counts in this week, and so does a workout of the week before that arrives from the watch, is skipped or runs past midnight on Sunday. At that first set it is worked out once more, from the cycle of that set, so a workout missed the week before does not count. From then on, while the week has a ticked set, the number stays. Finishing the week's last workout or changing the program then changes the targets on the next Monday, and the week still averages the goal. Days already past keep their targets, so a number that changes after Monday can leave that week a little off the goal. A week with a ticked set and no number kept goes the same way: the cycle of its first ticked set in the current program, else of the workout up next. A choice made by hand under Daily targets counts at once. A typed number that differs from the program's stays (`targets.trainDaysOwn`); clearing the field goes back to the program's. A program number that does not fit the choice, or would leave rest days under 800 kcal, leaves the field empty, and Things to check says so (`daysLeftOut`).

Only the page starts a new week. Until mTOR is opened in it, the watch has the targets of the week before.

| `trainFrom` | Rest day | Training day | The plan |
| --- | --- | --- | --- |
| none, as in older data | `kcal` | `kcal` + extra | leaves the extra out |
| `top` | `kcal` | `kcal` + extra | counts extra × days / 7 a day |
| `rest` | `kcal` − extra × days / 7 | rest day + extra | the goal's own: a week averages `kcal` |

- Only the page works it out (`aimFor` in `page/data.js`): the watch gets the rest and training targets in the pack.
- A backup carries the choice with its targets. One with none, such as an older one, leaves none on the phone.
- With `rest` or `top` and no days yet, the targets are those of `top` and the plan leaves the extra out.
- The goal date, the Pace card and the week summary add what the plan counts. A past week goes by the `over` kept in `targetHistory`.

## At the goal weight

A cut or a bulk ends at the goal weight. Only the page works it out (`checkGoal` in `page/settings.js`): the watch gets the target in the pack.

- Reached: the 7-day average on the Weight page, as shown, is at or past the goal weight. It is the average of the 7 days up to the last weigh-in, which "To go" and the goal date use too. It also takes 2 weigh-ins or more in the last 7 days, so old ones alone stop nothing.
- It stays reached until the goal or the goal weight changes, so a small swing does not move the target.
- A cut or bulk that went to Maintain at the goal weight, by itself or with "Switch to Maintain" on the notice, starts again with a new goal weight that the average is not yet at or past. One already reached leaves Maintain. Picking another goal on Daily targets ends this.
- The choice on Daily targets (`targets.atGoal`, with none the same as `ask`): `ask` holds the target at Maintain until answered. `switch` sets the goal to Maintain. `keep` goes on. Each shows a notice.
- The answer "keep going" on a notice counts for that goal weight only. If the average is no longer at or past it, as after a wrong weigh-in is corrected, the answer drops the arrival, so the real one is noted later.
- While it holds, the target and the watch correction take the plan to be Maintain. A week's pace goes by the plan most of its days had, as after any change of goal (`goalOn` in `page/progress.js`).

## Where data lives

| Place | Holds | Backed up by |
| --- | --- | --- |
| Web: browser storage, key `fuel.v1` | all data | snapshots, a backup file saved by hand |
| iPhone: `fuel.json` | all data | `fuel.previous.json`, snapshots, iCloud copy, backup file, the iPhone's own backup |
| Snapshots, in browser or app | whole copies | nothing: gone with the app or Safari data |
| iPhone: `inbox.json` | entries not yet added | the watch keeps them until confirmed |
| iPhone: `Body`, `Apple`, `ATP` folders | scores, readings, typed Apple scores | nothing: left out of the iPhone's backup |
| iPhone: `watch-pack.json` | the last pack, without scores, for a watch that asks while the page is closed | the page makes a new one |
| Watch: `pack.json` | the last pack | the watch asks the iPhone for it |
| Watch: `pack.unread` | a pack the watch could not read, until one it can | the phone makes a new one |
| Watch: `entries.json` | entries made on the watch | the phone, once it confirms them |

- `fuel.previous.json` is the last readable data before the latest change. No screen reads it. If `fuel.json` were ever gone and it is not, the page is given it, so that starter data is never saved over a phone that has data (`FileStore.swift`).
- Snapshots: the last 7 days used, 3 from before an erase, import or restore, 3 from before a first read of Apple Health, and on the web 5 from before an update.
- The iCloud copy is made at the first save of a day, and that day's file is brought up to date when mTOR goes to the background. A day's file is made only once iCloud has listed the copies it has, and is not replaced by data that lost much of it (`CloudCopies.swift`). It keeps 14, plus one a month for 6 months.
- Apple scores typed on the watch are in the phone's `Apple` folder and nowhere else.

## Two windows

The website can be open in two windows. Each has its own copy of the data, and both save to the same place. So a window takes in what is stored before each save, and when another window saves (`page/data.js`, "two windows"). The iPhone app has one page and does none of this.

- It compares three texts: what both windows last had, what is here, and what is stored. A change made in only one of them is kept. When both changed the same field, the window that saves last wins. An eaten food’s grams, kcal, protein, carbs and fat count as one field, so they always match.
- A row deleted in one window and changed in the other stays, with the change.
- An open sheet keeps the data it was opened on. A save made in it stores both windows' changes, and closing it takes the rest in.
- The screen is drawn around a field being typed in, and in full once the field is left. A number that waits for its own Save button goes along. Nothing is drawn while a press is down.
- The stored text has `saves`, `{window: how many of its saves this text holds}`, for the last 50 windows. When a text lacks a save of this window, as after two saves at the same moment, the change is put back.
- A window that finds data from a newer mTOR stops saving and says so.

## Outside

- The only internet service the code calls is the USDA food search (`usdaSearch`). It sends the search words and the USDA key.
- Apple Health: the iPhone reads it and writes food, typed weights and workouts. The watch reads it and writes its workouts. On open the page sends the iPhone app every record since Health was connected. After a save it sends the last 30 days and names what was deleted in them, so an edit or delete of an older day reaches Health at the next open or read (`writeHealth`, `HealthWrite.swift`). A food copied from another day is first saved once its meal's time has come, at the next send after it.
- Also leaving or arriving: iOS uploads the iCloud copy, and the web page downloads its own files.

## Publish, install, go back

| Part | How it goes out | How to go back |
| --- | --- | --- |
| Web | merge to main, tests pass, `publish.yml` | GitHub Actions, "Way back", tag `before-version-N` |
| Apps by TestFlight | `testflight.yml`, started when `apple/`, `index.html`, `page/` or `fonts/` changed on main and the last build started 3 hours ago or more (`testflight-due.yml`), when the last build is 45 days old (`testflight-fresh.yml`), or by hand | TestFlight, "Previous Builds" |
| Apps from the Mac | `bash apple/install.sh` | check out an earlier commit, run it again |

Back up first: older code may not read newer data. `README.md` has the steps.

## How it fails

| What goes wrong | What Sergio sees |
| --- | --- |
| A save fails | a bar: "Not saved. Your last change is only on this screen." |
| Saved data is damaged | a bar: "Your saved data could not be read. It has been kept." |
| The data will not open, or is newer than the app | the screen "mTOR did not open". Data that would not open is tried again on return and every 2 seconds on screen, and shows by itself |
| Last night is not read from Apple Health yet, or that read failed | the last scores with their day, under "Reading Apple Health…" or "Apple Health could not be read. Try again." |
| USDA cannot be reached | a message under the search |
| The iCloud copy fails | the reason, on the Backup screen |
| The phone cannot add a watch entry | it waits, listed on Backup under "From your watch" |
| The watch app is older than the phone's | "Update mTOR on your watch" |
| A widget has no score for today | "Open mTOR" |
| Tests fail on main | nothing is published; the run on GitHub is red |
| The web server hands out a file of another version during an update | nothing: the old version stays, and the next visit tries again. `sw.js` holds the fingerprint of each file |
| A finished app crashes in the TestFlight check | nothing is sent. The same goes for a build that hangs or is cancelled. If its changes were not sent yet, it is tried once more after 3 hours, then waits for the next merge that changes the apps |
| An app is too old | it stops opening: 90 days by TestFlight, a year from the Mac. For TestFlight, Settings shows the last day and warns 14 days before |

## Food data, as stored

Food values are per 100 g. Weights are kg. Dates are `yyyy-mm-dd`.

```
foods:   [{id, name, kcal, p, c, f, serving: {label, g} or null, src, recipe?}]
meals:   [{id, name, items: [{foodId, g}]}]           saved meals
days:    [{id, name, entries}]                        saved whole days
log:     {date: {entries, complete, skip?, train?}}
entry:   {id, slot, foodId, name, g, kcal, p, c, f, group, at, amt?, from?}
weights: {date: kg}
targets: {kcal, p, c, f, mode, pp, pc, pf, goal, goalKg, trainOn?, trainKcal?, trainFrom?, trainDays?, trainDaysOwn?, trainPlan?, atGoal?, losePct?, bulkPct?}
```

A logged entry has its own numbers, for the grams eaten. Editing a food changes past entries and saved usual days only if Sergio chooses that. `seed` in `page/data.js` is only what a fresh install starts with. Its targets and profile are starting numbers, and the page says "Starting numbers. Set your own." on Daily targets, on Profile and under Things to check. It stops once a target differs, now or in `targetHistory`, and Profile also once a profile field differs (`startingTargets`). No mark is stored. Added later:

- `training`: every program and logged set. [Training data](training-data.md) describes it, and the backup file.
- `goalDays`: `{date: the goal before}`, the days the goal changed, or the plan stopped at the goal weight, for the watch correction. Data without it has had no change.
- `goalReached`: `{from, kg, day, seen?, keep?, switched?}`, the goal weight reached: the goal and weight it was reached with. Data without it has not reached one yet.
- `targetHistory`: `{date: {kcal, p, c, f, train?: {kcal, c}, pct?, over?}}`, the targets each day had (`kcal` is what a rest day got, `over` the calories a day the plan counted on top). A day that is over is judged by them, on Progress, in Foods and in the protein habit. Today goes by `targets`. An entry is made only on a day the targets differ from the entry before, and holds until the next. A day before the first entry goes by `targets`.
- `usedCorrection`: `{day, factor}`, the watch correction in use and the day it was last used. Data without it uses the log's one.
- `healthRead`: when Apple Health was last read.
- The watch bookkeeping: `synced`, `weighed`, `replacedAt` (when older data was brought back), `dropBefore`, `erasedAt` (when all was last erased), `late` (what the watch's older entries changed since the restore) and `inHealth` (workouts Apple Health has from the watch) ([phone and watch](watch-sync.md)).

The backup file holds `training`, `goalDays`, `goalReached`, `targetHistory`, `usedCorrection`, `synced` and `weighed` of these, not the others.

More: [training data and the backup file](training-data.md) · [phone and watch](watch-sync.md) · [the look](look.md) · [scores and readings](body.md).

## Health

- `ATP/live.json` on the iPhone (why the live ATP is what it is, 7 days): Daedalus needs no check. It is on Sergio's phone, has no schedule and can be lost without harm. By hand, `node apple/why-atp.mjs` says how old the newest record is.
- The Monday check for a fresh TestFlight build (`.github/workflows/testflight-fresh.yml`, schedule `41 14 * * 1`: Mondays at 14:41 UTC): Daedalus needs to check that the workflow is still enabled and that its last scheduled run succeeded within about 8 days. If it stops, the last build can reach 90 days and stop opening.
- The half-hourly look for merged changes that wait for TestFlight (`.github/workflows/testflight-later.yml`, schedule `13,43 * * * *`): Daedalus needs to check that the workflow is still enabled and that its last scheduled run succeeded within about 6 hours. If it stops, a change merged within 3 hours of a build waits for the next merge.
- The builds themselves (`.github/workflows/testflight.yml`, no schedule): Daedalus needs to check that the last finished run passed. The look starts them, not Sergio, so GitHub may send Sergio no email when one fails.
