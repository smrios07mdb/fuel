# Training data

Training lives in blocks. Each block has its own program and its own logs: the same slot number can mean a different exercise in two blocks, so nothing is shared between them.

The app ships with no program, rules, warm-up steps or guide. They all come from a program file, loaded with Load program file on Settings, Training program, or on Train before the first program.

`test/browser/made-up-program.json` is a whole example.

## Program file

One JSON file describes one block. A file that breaks any rule below is refused whole: "This is not a training program file. Nothing was changed."

A **name** below is 1 to 64 letters, digits, `-`, `_` or `:`, starting with a letter or digit. Fields marked * are required. Extra fields are allowed and ignored.

| Field | Type | Meaning |
| --- | --- | --- |
| `format` * | `"fuel-program"` | says what the file is |
| `version` * | `1` | version of this format |
| `block` * | name | the block id. Loading the same id again updates that block |
| `name` * | text | shown on screen |
| `mark` | text, number or `null` | tells which old backups belong to this block: the value they carry, or `null` (or no field) for backups that carry no mark |
| `unit` * | `"lb"` or `"kg"` | unit of every load in this file: steps, warm-up rounding and history |
| `exercises` * | object, by name | every exercise the file uses, and any offered only as a swap |
| `rules` * | object, by name | progression rules |
| `plans` * | object, by name | lists of training days |
| `cycles` * | list, at least 1 | the block in order |
| `warmup` | object | warm-up steps |
| `minuteCap` | number above 0 | longest a workout should take |
| `history` | object, by exercise name | sets logged before this block |
| `volume` | object | how weekly sets per muscle are counted |
| `guide` | text | plain text, shown as written |

### Exercise

`name` * (text).

| Optional field | Type | Meaning |
| --- | --- | --- |
| `muscles` | list of text | main one first |
| `equipment` | text | what it needs |
| `rank` | number | higher is offered first as a swap |
| `rankNote` | text | where the rank comes from, shown with it: `"Shelf pick"` |
| `standsFor` | text | the exercise it takes the place of: `"Sofa lift"` |
| `inProgram` | `true` or `false` | the program's author lists it, so the swap list can mark it |
| `swap` | `true` or `false` | `false`: never offered as a swap |
| `rest` | seconds | used in place of a slot's `rest` wherever this exercise is, until changed on the phone |
| `volume` | object, muscle to number above 0 | how much of one set counts for each muscle: `{"Imaginary": 1, "Pretend": 0.5}` |
| `cue` | text | how to do it |
| `drawing` | text | the drawing Tor does on the open card, tried when the name finds none: `"curl-spider"`. The words are the keys in `page/tor-moves.js`; one not there shows no drawing |

### Rule

`kind` * and `text` * (the rule in words). The kinds:

| `kind` | When the weight may go up ("Last time and targets") |
| --- | --- |
| `double` | add reps up to `repsHigh` on every set, then add `step` and start again at `repsLow` |
| `every-set` | add `step` to every set, at the planned reps |
| `fixed-reps` | add `step` to the heaviest load and use it on every set, at the planned reps |
| `reps` | add reps only. At the top, make the exercise harder some other way |

A cycle with `hold` overrides every rule: loads do not go up.

A slot without `step` has no load to add, so give it a `reps` rule.

### Plan and day

A plan is a list of days, at least 1. A day has `name` * and `slots` * (at least 1). Optional: `minutes` (estimate), `tag` (a label such as `"K"`) and `short` (a shorter name). mTOR adds `keptHold` (`true` or `false`) to a day kept from an earlier program ("The same block again"): it stands in place of the cycle's `hold` for that day.

### Slot

| Field | Type | Meaning |
| --- | --- | --- |
| `exercise` * | name in `exercises` | the programmed exercise |
| `sets` * | whole number, 1 or more | working sets |
| `reps` * | text | as shown, such as `"8-10"` |
| `rule` * | name in `rules` | how it progresses |
| `repsLow`, `repsHigh` | whole numbers | the range, for the rules. `repsLow` is not above `repsHigh`. Both are required when the rule is `double` and the plan is used by a cycle without `hold` |
| `setReps` | list of text | reps set by set, when they differ |
| `effort` | text | target effort |
| `rest` | seconds | rest after a set. None before the set of a superset partner that has fewer sets done and no warm-up set left |
| `step` | number above 0, in `unit` | load added when the rule calls for it |
| `warmups` | `{"min","usual","max"}`, whole numbers from 1 | how many warm-up sets: the allowed range and the usual count |
| `superset` | text | two slots of a day with the same text alternate. Next is the one with a warm-up set left, else the one with the fewest sets done, as on the watch |
| `technique`, `note` | text | shown with the slot |
| `restText` | text | the rest as the program words it, shown instead of the seconds: `"about a kettle boil"` |
| `flag` | text | a warning or marker shown on the slot: `"Mind the lamp"` |
| `minutes` | number above 0 | estimate for this slot |

### Cycle

`plan` * (name in `plans`). Optional: `name`, `note`, `phase` (a short label shared by several cycles, such as `"Settling in"`), `hold` (`true` for a cycle where loads do not go up).

### Warm-up

All parts are optional.

- `general`: list of `{"text" *, "amount", "optional"}`, done once per workout. It counts as done without the steps marked `"optional": true`.
- `ramp`: warm-up sets before an exercise. Keys `"1"` to `"9"` are the number of warm-up sets, and each holds that many `{"percent" *, "reps" *}`: the percent of the working load, and reps as text.
- `roundTo`: a number in `unit`. Warm-up loads are rounded to the nearest multiple of it, and are never below it.
- `rest`: `{"between", "last"}` in seconds. Ticking a warm-up set starts this rest: `between` before the next warm-up set, `last` before the first working set. Where the program gives no time, the rest running before it ends.

### History

Sets done before the block, so its first cycle has something to work from. Each key is a name in `exercises`. A value is `{"label", "sets" *}`: `label` says where the sets are from, and `sets` is at least one `{"load", "reps"}`. Loads are in `unit`. Either number is `null` or left out when it was blank. History is used for an exercise while this block has no last time for it (below), before the sets of another block. Its numbers are not offered when its reps are far from the plan's. For a plan that names no number, a log of another block with the same plan text comes before it (below).

```
"history": { "wobble-press": { "label": "Attic block, cycle 4", "sets": [{ "load": 25, "reps": 9 }, { "load": null, "reps": 8 }] } }
```

### Last time and targets

The last time for an exercise is its newest logged sets in an earlier cycle of the same block, found by exercise id. A cycle with `hold` is passed over when an earlier cycle without it has a log, so a lighter rest cycle does not lower the next target. When none has a log, a `hold` cycle counts. A set is logged when it is ticked, or has both a weight and reps that nobody but you put there. So a set you unticked does not count while it still holds a number the app filled in (`filled`, below).

- The programmed exercise looks at the same day only.
- A swapped exercise looks at every day, also the other days of the current cycle. It takes a weight and reps only from a session of a similar rep range (below): one of this block, else the `history` when the reps it holds are similar, else one of the other blocks. A session with a weight comes first. Such sets raise the weight only when they also make the reps of the slot the exercise was swapped into. With no similar session, last time is still shown, but no weight or reps are taken from it. The target then asks for a weight you can lift for the lowest reps.
- Within a cycle the same day comes first, then days in order. On the same day the same slot comes first.
- With no such log, the programmed exercise takes the `history`, unless the reps it holds and the reps the slot plans are known and not similar. Where the plan names no number, the other blocks come first, and the `history` only when they have no log with the same plan text. Else it takes the last time from the other blocks, up to the day of this workout: the newest session of a similar rep range, one with a weight first. A `hold` cycle counts there only when no other with a similar range does. Such sets raise the weight only when they also make the reps this block plans. A session with no date does not count. When the other block's program no longer has the slot, its sets are judged by this block's slot.
- With no similar rep range anywhere, last time is still shown (the `history`, else the newest session of the other blocks), but no weight or reps are taken from it, as for a swap.

Two rep ranges are similar when their middles are at most 2 reps apart: 10-12 and 8-10 are, 10-12 and 4-6 are not. A plan that names no number, such as "AMRAP" or "Max", is similar to a plan with the same text, capitals aside. A session's range is the plan of its day, or the reps logged where that program or that day's slot no longer has the exercise.

A set is judged by the plan it was done under: the reps and set count of its day, kept when the program is loaded again ("The same block again", under "What happens to training"). Where that day now has another exercise in the set's place, the day's slot with the same exercise judges it.

The target comes from those sets and the slot's rule. Every rule reads the reps, and the first of these that fits decides:

1. **Lighter.** Reps fell short in the last session and in the one before it: every load goes down by as many whole load steps as fit in 10% of it, and by at least one. So the drop is at most 10%, or one step where a step is more than that. Without a load step it is in steps of the warm-up `roundTo`, else 5 lb or 2.5 kg. A load the steps would take to nothing stays. This also goes in a `hold` cycle.
2. **Hold.** A `hold` cycle keeps the loads.
3. **Same weight.** A planned set is not logged, has blank reps or is short of its reps. For `double` and `reps` a set must reach `repsHigh`, of the last session's slot and of this one. For the others it must make the reps the last session's slot planned. A logged set added to the plan that is short also counts here. `fixed-reps` also needs every planned set done at the heaviest load. With `double`, where every planned set already reaches this range's top and only a higher top in the last session's range holds the weight, the target says so: same weight to start this block, or for the lower reps within one block.
4. **Same weight after a break.** The exercise has no dated log in the 14 days up to this workout, in any block.
5. **Two more reps first.** The load step is over 10% of the lightest planned set's load: it is added once every planned set has 2 reps more than the plan's top. The top is `repsHigh` for `double`, else the highest number the set plans. His own load step follows the same rule. A load of 0 has no percent, so it is left out.
6. **Up**, or for reps only, make it harder.

A set is short when it has fewer reps than the slot's `setReps` for it, else `repsLow`, else the first number in `reps`. Only planned sets make a session short, and a set not logged or with blank reps does not. A `hold` cycle is never short. The planned sets are the slot's `sets` less the ones removed with Remove set.

Ticking a set fills its empty fields. A done set stays as it is: a number you cleared stays empty, on the watch too, and Use target passes the set over. The load comes from the target, else from last time (never from another rep range). The reps are the first of these that gives a number:

- What the target names: `repsLow` after a raise or a harder start, the planned reps at the same weight or lighter, 2 more than them where a big step asks for it, one more than the best set for `reps`, `repsHigh` when no load was logged.
- The set's `setReps`.
- Last time.

A `hold` cycle, and a raise with `every-set` or `fixed-reps`, fill in the plan's own reps: the set's `setReps`, else the slot's `reps`. Where that is a range, last time's reps are kept within it.

With a load to lift, a tick never puts in fewer reps than the set is short of (above), so a number the app filled in is never a miss. A `reps` target with a load does not ask for fewer than `repsLow` either.

Warm-up loads are a percent of the heaviest load typed today, else of the target, else of last time (again never of a swapped exercise's other rep range). That is the suggestion. The weight and reps of each warm-up set can be changed for that workout, on the iPhone or the watch. A changed one stays as typed, and one left alone keeps following the suggestion until it is ticked on the iPhone. Warm-up sets are in no count, target or last time.

### Weekly volume

A set counts for each muscle by the exercise's `volume`. A swapped exercise without `volume` counts as the programmed one. `volume` at the top of the file says how to show the totals. All its parts are optional.

| Field | Meaning |
| --- | --- |
| `cycleDays` | days a cycle really takes, to turn a cycle's sets into sets a week |
| `target` | sets a week to aim for |
| `low` | below this a muscle is marked as short. Progress shows Sets per muscle only with it |
| `high` | above this a muscle is marked as high. Without it, or below `low`, none is |
| `muscles` | the muscles to list, in order |

```
"volume": { "cycleDays": 8.5, "target": 12, "low": 6, "high": 16, "muscles": ["Imaginary", "Pretend"] }
```

An exercise with `muscles` and no `volume` counts 1 set for each of them. `docs/today-health.md`, "The counting rule", has how Progress counts.

## How training is stored

Training is part of the app's saved data (`localStorage` key `fuel.v1`), under `training`. It is not there until a program has been loaded.

```
training: {
  current: block id,
  notes:   {}            exercise id -> his own note on it. Not there before the first note
  blocks: {
    <block id>: {
      program:      the program file as loaded, plus the days kept from before ("The same block again")
      cycle:        0    the cycle an older tracker had on screen. Train picks its own day
      sets:         []   logged sets
      unfit:        []   sets brought from an older tracker that the program has no place for. Not there when there are none
      times:        {}   "cycle|day"      -> {start, end, offset}   start and end in milliseconds since 1970
      felt:         {}   "cycle|day"      -> {effort, effortAt, caffeine, caffeineAt, from}, "After lifting"
                         below. Not there before the first answer
      cuts:         {}   "cycle|day|slot" -> number of planned sets removed
      cutFor:       {}   "cycle|day|slot" -> exercise id that cut was made for
      skips:        {}   "cycle|day|slot" -> true
      swaps:        {}   "cycle|day|slot" -> exercise id used instead
      swapFrom:     {}   "cycle|day|slot" -> {was, to}: the watch swapped the slot from was to to
                         (docs/watch-sync.md). Not there before the watch has
      saved:        {}   "cycle|day"      -> the watch entry that saved the workout, which finishes it. Not there
                         before the watch has
      order:        {}   "cycle|day"      -> slot numbers in the order done
      rest:         {}   exercise id      -> rest seconds
      steps:        {}   exercise id      -> load step in kg
      warmSets:     []   warm-up sets ticked or changed, below
      warmTicks:    {}   "cycle|day|slot" -> [true/false] by warm-up set, from before warmSets. Read where a set has no
                         record there, and no longer written
      generalTicks: {}   "cycle|day"      -> [true/false] by general warm-up step
      warmCounts:   {}   "cycle|day|slot" -> number of warm-up sets
      skipFrom:     {}   "cycle|day|slot" -> the watch entry that skipped it. Not there before the watch has
    }
  }
}
```

`offset` is the minutes the clock was ahead of UTC at the start, where he trained: -300 five hours behind, 540 nine hours ahead. So the start reads as the same time of day in any zone. The watch's replaces the one the iPhone noted (`docs/watch-sync.md`, "The clock difference"). A workout from before Dec 30, 2026 has none, and its time of day is read in the zone the phone is in then. A workout brought from an older tracker has none either.

A workout's `times` cover its first sitting: a set ticked more than 4 hours later does not move them. In a workout the watch saved, no tick moves them, and unticking or swapping does not delete them. A workout the watch finished also has `health: true`, when the watch wrote it to Health, and `from`, the entry that said so. A restore keeps the `health` mark (`docs/watch-sync.md`, "After a restore"). A day is done when it is in `saved`, or its `times` have `from`, or every set is ticked or skipped (`docs/watch-sync.md`, "When a workout is done"). A workout saved before Dec 25, 2026 has only `from`: when the data is opened, that is copied into `saved`.

`notes` belongs to the exercise, not to a block, so a new block that uses the same exercise id shows the note. An emptied note is removed. It is in the backup with the rest of `training`, and data saved before it existed loads as before.

A logged set belongs to a slot only while the slot holds the same `exercise`. After a changed program is loaded, the others are listed on their day under the `name` they were logged with.

A cut counts only while the slot holds the exercise in `cutFor`, so a changed program cannot move it to another exercise. A cut saved before `cutFor` existed is tied, when the app opens, to the exercise then in its slot. It is dropped if the program has no such slot.

`cycle`, `day`, `slot` and `set` count from 0: the place in `cycles`, in that cycle's plan, in that day's `slots`, and among that slot's sets.

A warm-up set in `warmSets` has `cycle`, `day`, `slot`, `set` and `exercise` as a logged set has, `done`, and `weight` (kg) and `reps`, each `null` while it follows the suggestion. A tick on the iPhone saves the numbers its boxes showed, and marks them in `filled` (`{weight: {}, reps: {}}`) as numbers nobody typed: unticking blanks them again. `at`, `weightAt` and `repsAt` say when the tick, the weight and the reps were last changed. A filled number has no time of its own. `from` names the watch entry behind each: `{done, weight, reps}`, only those from the watch. An untouched warm-up has no record. Data and backups from before Dec 25, 2026 have no `warmSets` and open as before.

### After lifting

`felt` holds what he answered about a workout (`docs/design/dec29-effort/README.md`). The key is the workout's `"cycle|day"`, as in `times`.

| Field | Meaning |
| --- | --- |
| `effort` | how hard it felt, a whole number from 1 to 10. Not there when not answered |
| `caffeine` | `true` or `false`: caffeine before it. Not there when not answered. Never `false` for no answer |
| `effortAt`, `caffeineAt` | when each was last answered or taken back, in milliseconds since 1970 |
| `from` | `{effort, caffeine}`: the watch entry behind each, only those from the watch. Not there with none |

- A workout nobody answered has no record. Skip stores nothing.
- Taking an answer back removes the value and keeps its time, so an older answer from the watch does not come back.
- The later answer wins, for effort and for caffeine each by itself (`docs/watch-sync.md`, "After lifting").
- An answer stays when the workout's sets are unticked and its `times` go.
- Train shows them on the day, and the iPhone also on the workout's page (`docs/design/dec29-effort/README.md`, sections 3 and 5). On the day of the workout Train has a card once it is over, and one row while sets are left. Later only an answered day has "How it felt". A day with no set ticked shows none.
- A workout whose sets were all ticked within 10 minutes was logged later: its start shows as not known, there only.
- Nothing is written to Apple Health.

A made-up block with something in each part:

```
{ "program": { ... }, "cycle": 1,
  "sets": [{ "block": "made-up-a", "cycle": 0, "day": 0, "slot": 0, "set": 0, "exercise": "wobble-press",
             "name": "Wobble press", "weight": 20, "reps": 9, "done": true, "date": "2030-01-15" }],
  "times": { "0|0": { "start": 1894700000000, "end": 1894702400000, "offset": -300 } },
  "felt": { "0|0": { "effort": 7, "effortAt": 1894702500000, "caffeine": false, "caffeineAt": 1894702500000 } },
  "cuts": { "0|0|0": 1 },
  "cutFor": { "0|0|0": "wobble-press" },
  "skips": { "0|0|1": true },
  "swaps": { "0|1|0": "alt:mop-twirl" },
  "order": { "0|0": [1, 0] },
  "rest": { "wobble-press": 105 },
  "steps": { "wobble-press": 2.5 },
  "warmSets": [{ "cycle": 0, "day": 0, "slot": 0, "set": 0, "exercise": "wobble-press",
                 "weight": 9.072, "reps": null, "done": true, "at": 1894700100000, "weightAt": 1894700090000 }],
  "warmTicks": { "0|0|0": [true, false] },
  "generalTicks": { "0|0": [true, false] },
  "warmCounts": { "0|0|0": 2 } }
```

A set:

| Field | Type |
| --- | --- |
| `block` | block id |
| `cycle`, `day`, `slot`, `set` | whole numbers |
| `exercise` | exercise id |
| `name` | exercise name at the time, so history stays readable if the program changes |
| `weight` | kg, like bodyweight, or `null` |
| `reps` | number or `null` |
| `done` | the tick |
| `date` | `yyyy-MM-dd`, or `null` if unknown. A set ticked within 4 hours of the day's last tick takes the same date, also after midnight. Later than that, it is the day it was ticked |
| `at` | when the set was ticked, in milliseconds since 1970. Not there on an unticked set or one brought from an older tracker |
| `brought` | `true` on a set brought from an older tracker. It stays when the set is edited or ticked. Not there on other sets |
| `off` | when the set was unticked, so an older tick from the watch does not put it back. Not there on a ticked set |
| `from` | the watch entry that last logged the set (`docs/watch-sync.md`). Gone once the phone changes it |
| `wasFrom` | the watch entry that logged the set before the watch unticked it, so an Undo of that entry can still clear the numbers. Gone once the watch logs the set again or the phone changes it |
| `typed` | when a weight or reps was last typed on the ticked set, so an older tick from the watch does not put the numbers back |
| `filled` | which numbers nobody typed, `{weight, reps}`: blank, or put in by the app, so an older set from the watch replaces them (`docs/watch-sync.md`). A field is `{}`, or has `at` once the number is the watch's: when it was logged, so only a later watch set replaces it. If that set was older than the tick here, `from` is its entry, and `was` and `wasAt` are the number before and its `at`, for an Undo. Gone once it is typed over. Not there on a set from before the mark |
| `early` | `true` while an untick from the watch is here and its set has not arrived. Gone once the set arrives or the phone ticks, fills or types into it |

Weights are always kg in storage. `unit` in a program only says how to read the file's loads: steps, rounding and history.

## Data from an older tracker

An older single-page tracker kept its program inside the page and its logs in one saved object. Settings, Bring in old data reads backups of it, together with an mTOR backup. Import backup reads one of them alone, and takes it to the same check. This is where each kind of data goes.

| Kind of data | Where it goes |
| --- | --- |
| Exercises, swap options, rules, plans, cycles, phases, warm-up steps, time limit, guide | the program file |
| Last sets of the block before, rest times carried into the block, muscle shares | `history`, exercise `rest`, `volume` |
| Cycle on screen | `cycle` |
| Sets with load, reps and tick | `sets` |
| Start and end of each workout | `times` |
| Skipped slots, swaps, changed exercise order | `skips`, `swaps`, `order` |
| Changed rest times and load steps | `rest`, `steps` |
| Warm-up ticks, general warm-up ticks, chosen number of warm-up sets | `warmTicks`, `generalTicks`, `warmCounts` |
| Which block a backup is from | `mark` in the program file |
| Version of the old saved object | not kept |
| Time of the last change, used to sync | not kept |
| Sync address and password | not kept: mTOR does not sync training |

A tracker backup has `logs` and `sess`. Its `meso` field, or the lack of one, picks the block whose program has that `mark`. With no such program nothing comes in.

Three differences matter when bringing old logs in:

- Old logs hold loads and reps as text, often blank. A blank is `null`.
- Old logs have no date on a set. It comes from the workout's start time, or is `null`.
- An old changed order may name only the first slot of a superset. `order` lists every slot.

A set goes to `unfit` when the program has no such cycle, day or slot, or does not know the exercise done there. It has `cycle`, `day`, `slot`, `set`, `weight`, `reps`, `done`, `date`, and `exercise`: the id it was swapped for, or `""`. Bring in old data lists these.

### What bringing in changes

- A tracker backup fills only the training of its block. A set already on the phone stays; a blank one is filled. Sets match by cycle, day, slot, set and exercise, so the same file twice adds nothing. A set with the `brought` mark matches by cycle, day, slot and set alone, so it is not added again after it is edited or ticked, or after the program names another exercise for its slot. A blank one is filled. It takes the backup's exercise when the backup names a swap, or has undone the swap the set came in under. A program change alone leaves its exercise. A swap the program does not know puts the filled set in `unfit`.
- An mTOR backup replaces food, weight and the daily targets, those of past days too. The phone keeps its own profile, settings, backup date and training.
- Two backups of one block read as one. Where both have a workout or an exercise, the newer one's stands.
- An exact copy of each file is kept in IndexedDB (`fuel-files`), apart from the data and the snapshots. Erase all data leaves it.

## The backup file

Back up now makes `mtor-backup-<date>.json`. The iPhone app's daily copy in iCloud Drive is the same file, named `fuel-backup-<date>.json`. It is the saved data, training included, with three fields about the file:

| Field | Meaning |
| --- | --- |
| `format` | `"fuel-backup"` |
| `version` | `2`. A file from before versions has no `format` or `version` and counts as older |
| `app` | `"mTOR"`. Import does not read it. A backup made when the app was called Fuel has no `app`, may be named `fuel-backup-<date>.json`, and opens the same |

It holds food (`foods`, `meals`, `days`, `log`), `weights`, `mornings` (the morning notes, below), `weightTyped` (the days whose weight was typed in mTOR, so only those go to Apple Health), `health`, `body`, `targets`, `goalDays` (the days the goal changed), `goalReached` (the goal weight reached), `targetHistory` (the targets each past day had), `usedCorrection` (the watch correction in use), `profile`, `settings` (the USDA key among them), `meta` and `training`, as stored above. It also holds `synced` and `weighed`, the watch entries already added and when each weight was taken (`docs/watch-sync.md`). So an empty phone gets every block with its program, sets, `unfit` sets, workout times with their clock difference, the answers after lifting (`felt`), cuts, skips, swaps, order, rest times, load steps and warm-ups. Import refuses a `felt` with `null`, `0` or a word as an answer. An older mTOR reads a backup with `felt` rightly and leaves it out, so `version` stays 2.

- At the top of the data and in `profile`, `settings`, `meta`, `targets` and each block, only the fields mTOR writes go in. So a sync address added there by something else is left out.
- `settings.loadColour` and `settings.cardColour` are the two choices for the scores (`docs/watch-sync.md`, "The two colours in the pack"). Data and backups from before them have neither, and a word that is not known counts as none: Grape and Night blue.
- `profile.birth` is the birth date he typed, yyyy-MM-dd, for body age while Apple Health gives none. A new phone has none. A backup without one leaves the phone's in place.
- `settings.ageLevel` is the level of body age, `{ vo2max, day, whoopAge }` (`docs/body.md`, "The level"), with `set`, `read` and `before`, the level before it, for the page. A new phone has none. A backup without one leaves the phone's in place, and erase takes it away. A file with a damaged one is refused. An older mTOR opens a backup that has it, so `version` stays 2.
- Each `program` goes in with the fields under Program file only, at every level. A field of the file's own, such as a sync address, is left out, however it is named or nested. A new program field has to be added to `programFields` too.
- Records (foods, meals, days, entries, health and body days, sets) are copied as stored. mTOR writes no sync address into them.
- The original files of old trackers (`fuel-files`) are not in it, nor are snapshots, unreadable data, the running rest or the Week or Charts choice. The Backup screen says the original files are not in it.
- Before the file is offered it is read back as Import backup reads it, and every row of counts must match the phone. If not, no file is made.
- Raise `version` when an older mTOR could no longer read the file rightly. A file with a higher version is refused: "This backup is from a newer mTOR. Update mTOR, then try again."

### The morning note

`mornings` is in the saved data beside `weights`: `{ "2030-01-15": { at, rested, drinks, ill } }`. He types it, and Apple Health has no copy.

| Field | Meaning |
| --- | --- |
| the key | the day he woke, the day the night belongs to |
| `at` * | when the note was last changed, milliseconds since 1970 |
| `rested` | 1 to 5. 1 is worn out, 5 is fully rested |
| `drinks`, `ill` | `true` or `false` |

- A question with no answer has no field. Import refuses a file with `null`, `0` or a word there.
- A skipped day is a record with `at` alone. So a day asked and skipped is told from one never asked.
- `settings.morningNote` is the switch. Only `false` turns the note off. Data and backups from before it have no value, and that means on. A new phone starts with `true`.
- Both are in the backup file, the daily copy in iCloud Drive and every snapshot. A backup from before them opens as before, with no notes. Erase all data removes the notes and turns the switch on again, and Undo brings both back.
- An older mTOR reads a backup with notes rightly and leaves them out, so `version` stays 2.
- For the daily copy, a day with a note is a logged day, a skipped one too (`CloudCopies.swift`). So notes alone get a copy, and a day's copy from another phone that holds a note this one lacks is left as it is.
- Back up now reads the file back and makes none if its notes differ from the phone's. They have no row in the counts.
- Bring in old data leaves this phone's notes and switch as they are.
- The website asks for no note. It keeps `mornings` through a save and a backup.

Import backup takes each file to its own steps:

| File | What happens |
| --- | --- |
| mTOR backup of this version, or older | replaces the data, after the counts and a safety copy. Without `training`, the phone's training stays and the sheet says so |
| Meso backup of either block | Bring in old data's check: it fills only the block whose program has its `mark` |
| mTOR backup of a newer version | refused, nothing changes |
| anything else, or damaged | refused, nothing changes |

The backup reminder on Today counts food, weigh-ins and training blocks.

## What happens to training

- **A second program** adds a block. The first one loaded is the current block. Use this block changes that.
- **Loading the next block** makes it current once the current one is finished: its last day is done, or has a ticked set. A set never ticked on an earlier day does not matter. A last day that is not done, and was ticked in the last 4 hours, is still being trained.
- **The same block again** replaces its `program`. Logs are never removed or changed, even for slots or exercises the new program no longer has.
  - A day that is done keeps its old plan. So does a day with a ticked set and sets left, unless it was ticked in the last 4 hours. So a finished day stays finished, and its sets are judged as they were done.
  - A day not started takes the new plan, and so does the one in progress.
  - A kept day goes into the new program as a plan named `kept:<cycle>`. It brings the exercises and rules the new file lacks: such an exercise gets `swap: false`, and a rule of the same name and another `kind` gets a new name.
  - A started day is matched to the new program's day of the same name. With none, it takes the day at its place if that name is new, as after a rename. Days not started fill the other places in the new order. So no day is offered twice or left out.
  - A cycle takes the new file's `hold`. A kept day done under the other setting says so in `keptHold`. So a finished day of a cycle now marked lighter still counts as a normal one.
  - A day already changed by a program loaded before mTOR kept old days is not brought back.
- **Backups and snapshots** include training. Restoring one that has `training` replaces training with it. Restoring one that has none, such as a backup made before mTOR had training, leaves training as it is.
- **Erase all data** removes training. **Undo** brings it back, and also undoes loading a program or changing the current block.
