# Training data

Training lives in blocks. Each block has its own program and its own logs: the same slot number can mean a different exercise in two blocks, so nothing is shared between them.

The app ships with no program, rules, warm-up steps or guide. They all come from a program file, loaded on Settings, Training program, Load program file.

`test/browser/made-up-program.json` is a whole example.

## Program file

One JSON file describes one block. A file that breaks any rule below is refused whole: "This is not a training program file. Nothing was changed."

A **name** below is 1 to 64 letters, digits, `-` or `_`, starting with a letter or digit. Fields marked * are required. Extra fields are allowed and ignored.

| Field | Type | Meaning |
| --- | --- | --- |
| `format` * | `"fuel-program"` | says what the file is |
| `version` * | `1` | version of this format |
| `block` * | name | the block id. Loading the same id again updates that block |
| `name` * | text | shown on screen |
| `mark` | text, number or `null` | tells which old backups belong to this block: the value they carry, or `null` (or no field) for backups that carry no mark |
| `unit` * | `"lb"` or `"kg"` | unit of every load step in this file |
| `exercises` * | object, by name | every exercise the file uses, and any offered only as a swap |
| `rules` * | object, by name | progression rules |
| `plans` * | object, by name | lists of training days |
| `cycles` * | list, at least 1 | the block in order |
| `warmup` | object | warm-up steps |
| `minuteCap` | number above 0 | longest a workout should take |
| `guide` | text | plain text, shown as written |

### Exercise

`name` * (text). Optional: `muscles` (list of text, main one first), `equipment` (text), `rank` (number, higher is offered first as a swap), `cue` (text).

### Rule

`kind` * and `text` * (the rule in words). The kinds:

| `kind` | When the last logged sets call for more |
| --- | --- |
| `double` | add reps up to `repsHigh` on every set, then add `step` and start again at `repsLow` |
| `every-set` | add `step` to every set, same reps |
| `fixed-reps` | add `step` to the heaviest load and use it on every set, same reps |
| `reps` | add reps only. At the top, make the exercise harder some other way |

A cycle with `hold` overrides every rule: loads stay.

### Plan and day

A plan is a list of days, at least 1. A day has `name` *, `slots` * (at least 1) and an optional `minutes` (estimate).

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
| `rest` | seconds | rest after a set |
| `step` | number above 0, in `unit` | load added when the rule calls for it |
| `warmups` | `{"min","usual","max"}`, whole numbers from 1 | how many warm-up sets: the allowed range and the usual count |
| `superset` | text | two slots of a day with the same text alternate |
| `technique`, `note` | text | shown with the slot |

### Cycle

`plan` * (name in `plans`). Optional: `name`, `note`, `hold` (`true` for a cycle where loads do not go up).

### Warm-up

Both parts are optional.

- `general`: list of `{"text" *, "amount"}`, done once per workout.
- `ramp`: warm-up sets before an exercise. Keys `"1"` to `"9"` are the number of warm-up sets, and each holds that many `{"percent" *, "reps" *}`: the percent of the working load, and reps as text.

## How training is stored

Training is part of the app's saved data (`localStorage` key `fuel.v1`), under `training`. It is not there until a program has been loaded.

```
training: {
  current: block id,
  blocks: {
    <block id>: {
      program:      the program file as loaded
      sets:         []   logged sets
      times:        {}   "cycle|day"      -> {start, end}   milliseconds since 1970
      skips:        {}   "cycle|day|slot" -> true
      swaps:        {}   "cycle|day|slot" -> exercise id used instead
      order:        {}   "cycle|day"      -> slot numbers in the order done
      rest:         {}   exercise id      -> rest seconds
      steps:        {}   exercise id      -> load step in kg
      warmTicks:    {}   "cycle|day|slot" -> [true/false] by warm-up set
      generalTicks: {}   "cycle|day"      -> [true/false] by general warm-up step
      warmCounts:   {}   "cycle|day|slot" -> number of warm-up sets
    }
  }
}
```

`cycle`, `day`, `slot` and `set` count from 0: the place in `cycles`, in that cycle's plan, in that day's `slots`, and among that slot's sets.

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
| `date` | `yyyy-MM-dd`, or `null` if unknown |

Weights are always kg in storage. `unit` in a program only says how to read the file's steps.

## What happens to training

- **A second program** adds a block. The first one loaded is the current block. Use this block changes that.
- **The same block again** replaces its `program` only. Logs are never removed, even for slots or exercises the new program no longer has.
- **Backups and snapshots** include training. Restoring one that has `training` replaces training with it. Restoring one that has none, such as a backup made by an older Fuel, leaves training as it is.
- **Erase all data** removes training. **Undo** brings it back, and also undoes loading a program or changing the current block.
