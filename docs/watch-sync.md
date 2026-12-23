# Watch sync

How the iPhone app and the watch app trade data. The sync is built to these rules. When a rule changes, change this file first.

Function names below are from `index.html` in December 2026. The file store is `apple/FuelCore/Sources/FuelCore/FileStore.swift`.

## Names that never change
Changing any of these strands data that is already on the phone or watch.

| Name | Value | Why it is frozen |
| --- | --- | --- |
| iPhone bundle id | `io.github.smrios07mdb.fuel` | a new id is a new app with an empty data folder and new Health permissions |
| Watch and widget ids | `...fuel.watchkitapp`, `...fuel.watchkitapp.widget` | same |
| App group | `group.io.github.smrios07mdb.fuel` | the watch face reads the watch app's data through it |
| Signing team | the paid team | another team cannot update the installed app: it must be deleted first, and its data goes with it |
| Page address in the app | `fuel://app/` | snapshots and kept originals (IndexedDB) belong to this address |
| Data file and key | `fuel.json`, `fuel.v1` | read by every version |
| File formats | `fuel-backup`, `fuel-program` | old files must keep opening |

The name on screen is mTOR. These keep the old name on purpose.

## Two kinds of message
- **Pack** (phone to watch): everything the watch needs to work alone. Only the newest matters, so send it with `updateApplicationContext`.
- **Entry** (watch to phone): one thing Sergio did on the watch. Each must arrive, in order, so send it with `transferUserInfo`, which the system queues and keeps across restarts. Never `sendMessage`: it needs both apps awake.

Both carry `format` and `version`, like backups do. A side that sees a higher version keeps the message, changes nothing, and shows "Update mTOR on your iPhone" or "on your watch". The watch app can be a version behind the phone after an install, so this will happen.

## Entry
```
{ format: "fuel-entry", version: 1,
  id:   made on the watch, never reused,
  at:   when it was done, milliseconds since 1970,
  day:  the watch's own local date then, yyyy-MM-dd,
  kind: "meal" | "weight" | "set" | "unset" | "skip" | "undo" | "workout",
  ...the fields of that kind }
```
- `at` and `day` come from the watch at the moment of the tap. The phone never replaces them with the time it adds the entry. Today the page stamps its own clock (`trToggle` uses `Date.now()`, a meal goes to the day on screen), so the page needs "add this entry" functions that take `at` and `day`. Without them a Monday workout synced on Tuesday is dated Tuesday.
- A set is named by `block, cycle, day, slot, set, exercise`, the same key the page and Bring in old data use. Sets have no id of their own and need none.
- A set's 4 hour rule (same workout, same date past midnight) is applied by the page from `at`, in `at` order.
- `undo` names the `id` it undoes. If that entry has not been added yet, both are dropped.
- Weights are kg. The pack says which unit to show.

## Adding entries on the phone
1. The app writes each arriving entry to the inbox file first, whole or not at all.
2. The page adds every waiting entry in `at` order, then saves **once**. One save for 30 sets, not 30 saves: each save writes the whole data file twice.
3. Only after that save succeeded does the phone tell the watch which ids are in. The watch then forgets them.
4. The list of ids already added lives inside the saved data (`synced: {id: at}`), so it travels with backups and snapshots. Ids older than 60 days are removed: the watch stops sending an entry once it is confirmed, and gives up on one older than that.
5. Adding goes through `save()`, which already cancels a waiting Undo. An Undo that kept a copy from before the entries arrived must never be able to run.

## Cases to decide in tests, not later
| Case | Rule |
| --- | --- |
| Same set logged on both | the later `at` wins |
| Entry for a slot the program no longer has | goes to `unfit`, as Bring in old data does. Never dropped silently |
| Entry for a block the phone does not have | kept in the inbox and listed on the Backup screen |
| Meal names a saved food deleted on the phone | still added: the entry carries its own kcal and grams |
| Phone restored from an older backup | confirmed watch entries newer than the backup are gone with it. The watch is told to drop its waiting entries only if Sergio says so on the phone |
| Watch erased or app reinstalled | waiting entries are lost. The watch shows the count that waits, so he can open the phone first |
| Clocks differ, or he travels | `day` is the watch's local date. Nothing is re-dated |
| Pack older than the entries the watch already holds | the watch keeps showing its own waiting numbers on top of the pack |

## What the watch may work out by itself
Nothing about progression. Targets come from the pack. For a day that depends on sets still waiting, the watch shows its own last numbers and "Target updates after sync" (already in the watch training task). If that proves annoying on the wrist, the fix is to let the phone app add entries in the background, not to copy the rules into Swift.

## Tests without simulators
`transferUserInfo` has a history of not delivering between simulators. So the rules above live in `FuelCore` behind a small "transport" that tests replace: deliver twice, out of order, drop the confirmation, restart either side. The simulator check at the end of the goal then only has to prove the wiring.
