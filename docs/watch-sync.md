# Watch sync

How the iPhone app and the watch app trade data. The sync is built to these rules. When a rule changes, change this file first.

Function names below are from the page in December 2026. The page's part is under "the watch" in `page/data.js`. The shared Swift part is in `apple/FuelCore/Sources/FuelCore`: `Entry`, `Pack`, `PackOutbox`, `Wire`, `Inbox`, `WatchStore`, `Sync`, and `Training/` for the workout. The file store is `FileStore.swift`.

## Names that never change
Changing any of these strands data that is already on the phone or watch. This is the only list of them, and `test/data.test.mjs` checks the code against it.

| Name | Value | Why it is frozen |
| --- | --- | --- |
| iPhone bundle id | `io.github.smrios07mdb.fuel` | a new id is a new app with an empty data folder and new Health permissions |
| Watch and widget ids | `io.github.smrios07mdb.fuel.watchkitapp`, `io.github.smrios07mdb.fuel.watchkitapp.widget` | same |
| iPhone widget id | `io.github.smrios07mdb.fuel.widget` | same, from the first build that has it |
| App group | `group.io.github.smrios07mdb.fuel` | the watch face reads the watch app's data through it, and the iPhone widgets read their copy (below) |
| iCloud container | `iCloud.io.github.smrios07mdb.fuel` | the daily copies of the backup are in it |
| Signing team | the paid team | another team cannot update the installed app: it must be deleted first, and its data goes with it |
| Page address in the app | `fuel://app/` | snapshots and kept originals (IndexedDB) belong to this address |
| Data file and key | `fuel.json`, `fuel.v1` | read by every version |
| Data folder on the phone and watch | `Fuel` | `fuel.json` and the waiting entries are in it |
| Watch face part kind | `FuelFace` | a new kind drops the part already on the watch face |
| Watch face part kinds for Body | `FuelHRV`, `FuelReady`, `FuelLoad` | same, from the first build that has them |
| Watch face part kinds for readings | `FuelReading`, `FuelReadings` | same, from the first build that has them |
| Readings a face part keeps | `hrv`, `resting`, `breathing`, `onTime`, `steps`, `burn`, `asleep`, `weight`, `wrist`, `vo2max` | a round part on the face keeps the id it was added with, in `ReadingIntent` |
| iPhone widget kinds | `FuelPhoneBody`, `FuelPhoneBodyFood`, `FuelPhoneLarge`, `FuelPhoneReady`, `FuelPhoneFood`, `FuelPhoneLock`, `FuelPhoneLoad` | a new kind drops the widget already on the Home Screen or lock screen |
| Load look on the watch | `load-look.txt`, `load-look.sent` | retired: nothing reads or writes them. An older install still holds them, so no new file takes either name |
| Apple's scores on the phone | `Apple/scores.json` | in the data folder. They are typed by hand and are nowhere else |
| Live ATP records on the phone | `ATP/live.json` | in the data folder. `apple/why-atp.mjs` on the Mac reads it there, also from an older app |
| File formats | `fuel-backup`, `fuel-program` | old files must keep opening |

The name on screen is mTOR. These keep the old name on purpose.

## Five kinds of message
- **Pack** (phone to watch): everything the watch needs to work alone. Only the newest matters, so send it with `updateApplicationContext`.
- **Ask** (watch to phone): "send me the pack", from a watch that has none. The only message sent with `sendMessage`, and its reply is the pack ("When the watch has no pack" below).
- **Entry** (watch to phone): one thing Sergio did on the watch. Each must arrive, in order, so send it with `transferUserInfo`, which the system queues and keeps across restarts. Never `sendMessage`: it needs both apps awake, and an entry it could not deliver is gone. An ask may use it: nothing is lost when one fails.
- **Workout under way** (watch to phone): when the mTOR workout on the watch began, or that there is none. Only the newest matters, so send it with `updateApplicationContext`, and only when it changed. Nothing confirms it ("Live ATP on the iPhone" below).
- **ATP record** (watch to phone): why the live ATP is what it is. Losing one costs nothing, so nothing confirms it. Its rules are in "Why ATP is what it is" below, and the next lines are not about it.

The pack and the entry carry `format` and `version`, like backups do, inside the JSON and beside it in the message, so a side can tell a newer message without opening it. An entry travels as `{format, version, entry: <JSON bytes>, id}`, a pack as `{format, version, pack: <zlib bytes>}`. The pack is compressed because two cycles of workouts are mostly repeated text, and the system limits the size of an application context. A side that sees a higher version keeps the message, changes nothing, and shows "Update mTOR on your iPhone" or "on your watch". The watch app can be a version behind the phone after an install, so this will happen.

## Pack
`makePack` in `page/data.js` makes it and `Pack.swift` reads it. `test/data.test.mjs` writes one from made-up data to `apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json`, and the Swift tests read that file, so the two cannot drift apart.

- `at`, `day` (the phone's date), `unit`.
- `targets: {rest, train}`, each `{kcal, p, c, f}`, with `training` and `mark` for `day`. Both targets travel, so the watch is right after midnight with the phone off.
- `eaten`: the totals of `day`.
- `saved` and `recent` meals, each `{name, items}`, most logged in the last 30 days first; a tie keeps saved meals in the order they were made and recent foods newest first. The watch shows them in the order given. `weight`: the newest, `{day, kg}`. When the watch logged it, also `from` (that entry's id) and `before`, the weight that stands without it, for an Undo on the watch.
- `program`: `next`, the day the page's Train tab would open on, and every day left in that cycle and the next, plus any day trained today, a finished one too, with warm-ups, rest times, last time, target, and what a tap on Done would log for each set. Loads are kg. An exercise may also carry its swap choices ("Swap choices in the pack" below). A day saved on the watch carries `saved: true` ("When a workout is done" below).
- An exercise, and each swap choice, may carry `myNote` ("Your note in the pack" below).
- `felt`, on a day trained today, and `caffeineLast` ("After lifting in the pack" below).
- `added`: the ids of the entries now in the data. This is the confirmation (below). The app adds the ids of Apple's scores to the page's.
- `dropBefore` and `sendAgainFrom`: see "After a restore".
- No `loadLook`: an older iPhone app sends one, and the watch ignores it ("The Load look" below).
- `colours`: Load's colour and the card, as chosen in Settings ("The two colours in the pack" below).
- `chosen`: the readings ticked in Edit on Today, in his order ("Today's readings in the pack" below).
- `body`: Sleep, Ready and Load, which the app adds (below). The page does not write it.


A pack is made after each save that worked, and only from data that opened. A burst of saves, such as typing, makes one.

### Getting the pack out
`PackOutbox` in FuelCore holds the newest pack and sends it. `PhoneLink` gives it the system's link, and a test gives it a stand-in.

- It sends after each save, when the scores change, each time mTOR comes to the front, and when the system says something about the watch changed: paired, the watch app installed, the link up. While one of these is missing it waits, and the log says which.
- **Each send is new to the system.** Beside the pack goes `sent`, the time of the send. Developers report that the system does not deliver a context equal to the last one, and a watch app installed again has lost that one. An older watch app passes over the field.
- **The last pack is kept on the iPhone** in `watch-pack.json`, with whether scores may be shown, and out of the iPhone's backup. The system can start mTOR in the background, where the page does not run and makes no pack. The kept one is used there only: to answer an ask, and for a watch app that was just installed. It holds no Sleep, ATP or Load.
- **A pack the system refuses** is sent again smaller: first without swap choices, then with only the next workout and those begun. The log names each refusal.
- **Scores that cannot be written** (not a number) stay out, and the rest goes.
- The page takes half of an emoji out of every text in the pack. A text can be cut in the middle of one, and Swift then refuses the whole pack.

### When the watch has no pack
- The watch asks with `sendMessage`: `{format: "fuel-ask", version: 1}`. It asks on "Try again", as the app opens, and when the iPhone comes in reach. The last two say nothing when they fail.
- `sendMessage` from the watch also wakes mTOR on an iPhone in the pocket, so the answer comes within seconds when both are near. The iPhone must have been unlocked once since it was started.
- The reply is the message a pack travels in. It is the largest of the sizes above that fits in a reply, which takes far less than a context: 65 KB, developers report, where a context takes 262 KB. With no pack, the reply has none. The iPhone also sends the pack as a context, which is still the normal way: it comes when the watch app was closed meanwhile, and brings the swap choices when the reply had none.
- The watch takes a reply only when it is newer than the pack it holds. So a late one never replaces a newer or fuller pack.
- With no answer in 15 seconds, the watch says so and what to do. An older iPhone app gives no answer.

### A pack the watch cannot read
- It is never shown as "No data yet". The watch says that it could not be read, and to update mTOR on both. The log names the field and what is wrong with it, never the value. The iPhone's log does the same before the pack leaves.
- The last readable pack stays, and the watch works from it. Entries that wait stay and are sent.
- The unreadable one is kept in `pack.unread` and read again when the app starts, as an update may read it. The next readable pack removes it.

### When a workout is done
Sergio chose on Dec 25, 2026: saving a workout on the watch finishes it, also with sets left.

- **One rule, on both sides.** A day of the program is done when it was saved on the watch, or when every set is ticked or skipped.
- The sets left stay unticked, not skipped. The day can still be opened and its sets done. Doing or unticking them later does not make it unfinished again.
- The iPhone keeps which days were saved in `saved` (`docs/training-data.md`). The `workout` entry says it, so an older watch app finishes a workout too: it sends nothing new.
- A day saved on the watch carries `saved: true` in the pack, so the watch does not offer it as next once its own entry is confirmed and gone. Any other day has no field.
- An older watch app passes over the field, and a new watch app with an older iPhone app gets none. So the pack's version stays 1.
- On the watch, a saved day with sets left stays under "Other day" on the day it was trained. After that it is on the iPhone only.
- Don't save sends no `workout` entry, so it finishes nothing. A day saved before stays done.

### Swap choices in the pack
- `swaps`, on an exercise: what the watch may swap it to. These are the choices the page's swap sheet offers (`trChoices`), in its order, all of them, also those behind "Show all". Each is `{exercise, name, rest, step?, cue, last, target, lastSets, rows, warmups}`, worked out as the page would fill the slot right after that swap. `lastSets` is its last weight and reps, empty when it has none. So the watch can show and log it with the phone off.
- When the slot holds another exercise than the program's, the programmed one comes first, marked `original: true`, and the exercise carries `swapped: true`.
- An exercise with nothing to swap to has no `swaps`. The watch then shows no Swap button, also for a pack from an older iPhone app.
- When a set from the watch swapped the slot, the exercise also carries `before`: what the phone puts back when the watch takes back every set of it. The watch then does not read that as a swap made on the phone.
- An older watch app passes over these fields, so the pack's version stays 1.
- The system limits the size of the message. When it refuses a pack, the iPhone sends it again without `swaps`: the watch loses Swap and keeps everything else ("Getting the pack out" above).

### Warm-up sets in the pack
- `warmups`, on an exercise and on each swap choice: each warm-up set as it stands, `{percent, reps, weight, done}`. `weight` and `reps` are the changed numbers where he changed them, on either side, else the suggestion worked out from the program. `reps` is text, such as "8" or "8-10".
- Nothing in the pack says which of the two a number is, and the watch does not need to know: it sends back only what is turned on it. So there is no new field, an older watch app shows the changed numbers too, and the pack's version stays 1.
- A pack from an older iPhone app carries the suggestions, read as before.

### Who skipped an exercise
- `skipFrom`, on a skipped exercise: the id of the `skip` entry that made the skip. The page keeps it (`docs/training-data.md`). A skip made on the iPhone has no field, also one made there after "Bring back" took the watch's own skip away.
- While the pack holds the day, the watch offers "Undo skip" for two skips only: its own that still waits, and its own that the pack names here. Its `undo` can take back no other, so for any other skip it shows the buttons of an exercise skipped on the iPhone (`docs/watch-flows.md`, "Under the sets").
- The pack leaves a day out once every exercise in it is done or skipped and no set in it was done today. The watch then decides from its own copy of the workout, the last one a pack gave it. It offers "Undo skip" for its own skip, also a confirmed one. It does not when the skip is confirmed and that copy showed the exercise skipped without naming it. A copy that names a skip since undone on the watch does not count. The copy can be older than a change on the iPhone. An `undo` of a skip the iPhone has replaced since takes nothing back there.
- A pack from an older iPhone app has no such field, so there "Undo skip" goes once a pack that holds the day has the skip.
- An older watch app passes over the field and offers "Undo skip" as before. So the pack's version stays 1.

### Your note in the pack
- `myNote`, on an exercise and on each swap choice: the note Sergio typed for that exercise on the iPhone. It belongs to the exercise, not to the slot, so a swap choice carries its own. An exercise with no note has no field. Never an empty one.
- It is not `note`, which every exercise already carries: the program's words for that exercise on that day.
- The watch only shows it: under the exercise name on the set screen, and whole on the note screen. It is typed and changed on the iPhone, so no entry carries it back.
- An older watch app passes over it, and a new watch app with an older iPhone app gets no field and shows nothing. So the pack's version stays 1.
- A change to a note is a save, so the next pack carries it.

### After lifting in the pack
After a workout he says how hard it was, 1 to 10, and whether he had caffeine before it (`docs/design/dec29-effort/README.md`). The page owns these answers. The watch works out nothing: it shows what the pack says and sends what he tapped.

- `felt`, on a day trained today, a finished one too: the answers the iPhone holds for that workout, `{effort, caffeine}`. An answer not given, or taken back, has no field. With neither, the day has no `felt`. `caffeine: false` means he said no, never that he did not answer.
- `caffeineLast`, at the top of the pack: his last caffeine answer, `true` or `false`, the one answered latest in any block. It only marks that half of the choice. It is no answer for any workout. Not there before the first answer.
- The watch shows its own waiting `felt` entries on top of the pack, as with sets.
- An older watch app passes over both, and a new watch app with an older iPhone app gets neither. So the pack's version stays 1.

### Today's Load aim in the pack
The aim is `from` and `to` of `body.ready` ("Body in the pack" below). They have travelled since the first Body pack, so there is no second field for it: two fields for one range could disagree.
- It is today's aim only when `ready.day` is today. Then the Body screen marks it on the Load drawing (`docs/body.md`, "Watch"), and says it in words. An earlier day's aim is not shown.
- No `to` means no aim: too few days of Load. The watch then marks no aim and says none. No `from`, or 0, means the range starts at nothing: "Load aim under 8."
- A pack with no `loadTop` is from an older iPhone app, and its `from` and `to` run to 10.

### The Load look
Load has one drawing, the heart (`docs/today-health.md`, "Load is a heart"), so there is no pick to keep. The cell with a barbell that replaces the heart (`docs/three-cells.md`, picked Dec 29, 2026) is one drawing too, and changes none of these rules. The setting "Load look" is gone from the iPhone and the watch. These rules are for what older versions saved and send.

- **A saved pick is never an error.** The page opens data, a snapshot or a backup with any `loadLook` in its settings: a known word, an unknown one, or something damaged. It ignores it, drops it, and writes none in a new backup.
- New packs and new copies for the widgets have no `loadLook`. The watch app and the widgets ignore one from an older iPhone app. An older watch app that gets a pack without it goes on with its own choice.
- **The kind `look` is known**, on the phone and on the watch, at version 2, also after the choice is gone. The page's `ENTRY_KINDS` and `Entry.swift` have it, from the watch build of the three looks. The heart's builds keep it. An older watch app can still send one, and one can still wait on the watch or in the phone's inbox after the update. The page changes nothing, records the id in `synced` and confirms it, so that it never waits for ever. The watch must still be able to read a waiting one, or it could not read the entries kept beside it. The watch sends a waiting one as it was saved, with its `choice`. No app makes a new one.
- `load-look.txt` and `load-look.sent` on the watch are no longer read or written.

### The two colours in the pack
Settings on the iPhone has two choices for the scores (`docs/three-cells.md`, "The two choices"): Load's colour and the card. The page owns both. The watch and the widgets only draw what they are sent.

- **Where they are kept.** `settings.loadColour` and `settings.cardColour` in the data, each the word of its choice in the tables of `docs/three-cells.md`: `grape`, `jade`, `spring`, `sunny` or `turquoise`, and `night`, `soft`, `sunshine` or `violet`. A new phone has `grape` and `night`. They are in every backup and snapshot with the other settings.
- **In the pack:** `colours: {load, card}`, the same two words, in every pack. A tap on a choice is a save, so the next pack carries it.
- **The later pick wins.** Only the iPhone makes a pick, and each pack and each copy for the widgets holds the page's two choices whole. Only the newest pack counts, so the watch and the widgets draw the last pick. Bringing back a backup or a snapshot is a pick too: its two choices replace the phone's and go out in the next pack. In two browser windows the one that saves last keeps its pick, as for every field.
- **A word that is not known is the first choice, never an error.** Data, a snapshot or a backup with no choice, an unknown word or something that is no word opens, and that choice is `grape` or `night`. So data and backups from before the choices open as before. The watch app and the widgets read the pack the same way: no `colours`, or a word they do not know, is the first choice. A later version may add a choice, and an older watch app then draws Grape until it updates.
- **The watch** has no card: it keeps Black and Light, and reads `load` only. The Body screen and the round Load face part draw Load in it (`BodyFace.coloured(by:)`). The Body screen reads the pack each time it is drawn. A pack that changes the colour and no score has the round Load part drawn again; one that changes a score draws all the face parts again, as before. A tinted face shows no choice.
- **The widgets** read both from their copy (below), which takes `colours` from each pack. A copy from before the choices has none, and the widgets then stand on Night blue with Grape.
- An older watch app passes over `colours`, and a new watch app with an older iPhone app gets none. So the pack's version stays 1.
- The names are not those of the Load look below. `loadLook`, `load-look.txt` and `load-look.sent` stay retired.

### Today's readings in the pack
Today's list "Health today, against usual" goes to the watch (`docs/design/dec31-watch-readings/README.md`). The iPhone works it all out. The watch shows what it is sent and works out none of it.

- `chosen`, at the top of the pack: the ids of the readings ticked in Edit on Today, in his order. The page owns it, as Edit is kept in the page's own storage, and a change there sends a new pack. With none ticked it is an empty list. No field means an iPhone app from before it: the watch then shows its two tiles. Body age has a row on Today but is never in this list: it is of the week, not of today.
- The ids: `hrv`, `resting`, `breathing`, `steps`, `onTime`, `burn`, `wrist`, `vo2max`, `weight` and `asleep`. The watch passes over one it does not know.
- `body.numbers`: all ten readings of `body.day`, ticked or not, each as Today gets it (`BodyScreen.Number`): `{id, value, usual, diff, tone, measured, nights, daily}`. A field that is not known is left out. With no value for any of them, such as on a phone with no readings, `numbers` itself is left out.
  - `value` and `usual` are rounded as they are shown. Heart rate variability is ms, wrist temperature degrees C, hours of sleep are seconds, weight is kg.
  - `diff` is `value` less `usual`, 0 for "same". Weight's is in his unit, lb or kg, as Today shows it: each side is turned into the unit and rounded to one decimal before one is taken from the other. That rule is in the page too (`reading` in `page/today.js`).
  - `tone` is the colour, "good" or "look". No field is neither.
  - `measured` is the day of a VO2 max that is from another day than `body.day`. `daily` is true when resting heart rate is Apple's value for the day. `nights` is the count behind sleep on time.
- `body.counted`: the time that steps and burn were counted up to, milliseconds since 1970. It is the last read of Apple Health, never later than the end of `body.day`. No field means nothing was read that day.
- While Apple Health is not connected, `numbers` and `counted` are left out, as the scores are.
- Two things the watch settles itself, as they change with no new pack. Steps and burn say "so far" for an hour after `counted`, then the time, "by 2:10 PM". A weight logged on the watch today (its day, or later) shows at once, without a difference from usual until a pack brings a list with that weight. One of the list's own day stays so, in the old colour, once that day is over. A weight taken back on the watch leaves two dashes.
- These usuals are Today's, over 30 days. The ones in `live` cover 49, so the two are never mixed.
- These fields change at every read of Apple Health. The watch app does not have the ATP and Load face parts drawn again for a pack in which only they changed. The face parts of Today's readings show them, so those two are drawn again when `chosen`, `numbers`, `counted`, the day of `body` or `off` changed, or the newest weight the watch knows. The parts read the pack and the entries from the app group, and work out no number (`docs/body.md`, "Watch").
- An older watch app passes over all three, and a new watch app with an older iPhone app gets none. So the pack's version stays 1.

### Body in the pack
The scores are worked out in Swift from the readings on the phone, so the app adds `body` to the page's pack before it sends it. `PackBody.swift` makes it. A field that is not known is left out, never zero.

The scores of the watch and the widgets are worked out again only when something they come from has changed: training, weights, age, the Health readings, the day or whether Apple Health is connected (`ScoreInputs`). Else the last ones go out again. So a save of food alone works out none. After the app starts they are worked out once.

- `day`: the phone's date when it was worked out. Past midnight it stays the day before while that one goes on (`docs/body.md`, "Past midnight"), and so does all of `body`. The pack's own `day`, for food, is the date.
- `sleep` and `load`: each `{day, value}`. `ready`: `{day, value, band, from, to, trend}`, with the band's word, the Load to aim for, and `trend`, "up", "level" or "down": heart rate variability over the 7 nights up to that day. Each is the newest one of the last 7 days with the day it belongs to, because on some days one is there and another is not.
- `loadTop`: the top of the scale that `load`, `from` and `to` are on, 21. Left out means 10: the pack is from a phone app before Dec 24, 2026, whose Load ran from 0 to 10. The watch fills its Load drawing and the round face part to `value / loadTop`, and marks the aim on that part at `ready.from / loadTop` to `ready.to / loadTop`, so it never needs to know which rule the phone uses.
- `why`: why `day` has no Ready, when learning is not why: "noSleep", "noHRV" or "fewHRV". The watch passes over a word it does not know.
- `warnings`: the readings of `day` that are far above usual, each `{id, diff}`, `id` "wrist" or "breathing" and `diff` above zero. An older iPhone app also sent one far below usual, with `diff` below zero: the watch does not show it. The watch shows them on that day only.
- `learning`: true while Ready has too few nights to judge one by.
- `rmssd`: his usual heart rate variability (RMSSD) `{mean, low, high}` from the 30 days before, by the rules in `docs/body.md`. The reading itself is not in the pack: the watch reads that from its own Apple Health. Older builds sent `hrv`, the usual of SDNN, another measure. Neither side reads the other's.
- `resting`: `{day, value, daily}`, the newest resting heart rate. `daily` is true when it is Apple's value for the day.
- `live`: what the watch needs to move ATP through the day (`docs/body.md`, "ATP through the day"). Sent only when `day` has a Ready. Every field in it can be missing, and then its part of the rule changes nothing:
  - `wake`: when he woke, milliseconds since 1970.
  - `resting` and `top`: the two heart rates that Load is measured between today.
  - `points` and `pointsAtWake`: today's effort points so far, and what they were when he woke, from effort after midnight. The watch takes one from the other and puts what is left on the Load curve, without the quick start (`docs/body.md`, "Load"). It never works them out of a Load.
  - `loadAtWake`: `pointsAtWake` on that curve. Only older watch apps count it, and take it out of `load` of today.
  - `load`, `active` and `sleep`: his usual Load, active calories (kcal) and Sleep. `recentLoad`, `recentActive` and `recentSleep`: the same over the last 7 days before `day`, the newest counting most. `load` and `recentLoad` are without the quick start. `sleep` and `recentSleep` are sent nearer to last night's Sleep than they are, so that an older watch app gets the same live number (`docs/body.md`, "Sleep in the pack"). Never show them as his usual. Last night's own Sleep is `sleep` of the pack, when that is of today.
  - `inputs`: `{sleep, usualSleep, recentSleep, training, active}`, the new inputs of the live number (`docs/body.md`, "New inputs for the live number"). `sleep` is last night's separate sleep score, 0 to 100, with his usual and the last 7 nights of the same score. `training` is the last 7 days against the last 28, in percent: -35 is 35% below. `active` is yesterday's active calories, kcal. A day with none of them has no `inputs`.
  - `heart`: his usual heart rate at rest by day, the whole day as one, `{mean, spread}`. Only older watch apps count it.
  - `heartByHour`: the same for each hour of the clock, a list of 24, each `{mean, spread}` or null. The watch sets the heart rate of each full hour at rest against it.
  - `hoursAwake`: his usual hours from waking to going to bed.
  - `bedtime`: his usual bedtime, in minutes from midnight of the day he wakes up on: -120 is 10 PM the evening before.
  - `zone`: the name of the time zone that most of the nights behind `bedtime` were slept in. The watch counts `bedtime` only while its own clock matches that zone's.
  - `hrvByHour`: his usual heart rate variability (RMSSD) by day, a list of 24, one for each hour of the clock, each `{mean, spread}` or null. `rmssd` above is the night's usual, and the two are never mixed.
  - `night`: last night's readings, each with the usual it is set against: `hrv`, `resting`, `breathing`, `wrist` and `oxygen`, each `{value, mean, spread}`.
  - These usuals cover 49 days and nights of 4 hours or more, but for `hoursAwake`, `bedtime` and `zone`: those cover every night of the 28 days before, from 10 (`docs/body.md`, "Up past his usual"). The rest of `body` keeps its 30 days.
- `numbers` and `counted`: Today's readings ("Today's readings in the pack" above).
- `off`: true while Apple Health is not connected on the phone. The three scores, `learning`, `why`, `warnings`, `live`, `numbers` and `counted` are then left out. It is sent also when there are no readings at all.

With no readings, `body` still holds `day`, so the watch can tell a phone that has nothing from one that was not opened today.

While the two sides differ: a new watch app reads an old phone's Load on 0 to 10 and fills the ring right. An old watch app passes over `loadTop` and still divides by 10, so its Load ring is full from 10 up. Its numbers, its aim and its words are right, because it shows them as sent. It mends itself when the watch app updates. Refusing the pack over a ring would cost the watch its food and training, so the version does not go up for this.

`live` is newer than the rest of `body`. An old watch app passes over it and keeps showing the morning ATP. A new watch app with an old phone gets no `live`, so it works out no live number and shows the morning ATP too.

`active`, `recentActive`, `hrvByHour` and `night` are newer than the rest of `live`. A new watch app with a phone that does not send them leaves those readings out and works out the rest: the night's readings then count for nothing until the iPhone app updates. An older watch app passes over them and moves its number by its own older rule.

`inputs` is newer still. The iPhone always sends it, and the switch in the watch app's own `scores.json` says whether it counts, so the two apps need not agree on the switch. An older watch app passes over it. A watch app with the switch on and an older iPhone app, which sends none, uses the old inputs for Sleep and for the recent days. What it changes in Vitals needs nothing from the iPhone. The sleep score never mixes: last night, the usual and the recent nights are all three the new one or all three the old one.

`heartByHour`, `hoursAwake`, `bedtime` and `zone` are the newest. A new watch app with an older iPhone app gets none of them: it reads no heart rate at rest by day and takes nothing off for a late night, and the rest is as before. An older watch app passes over them and moves its number by its own older rule, from `heart` and `hrvByHour`.

The pack's version stays 1: `body` is a new field, a watch app that does not know it passes over it, and a pack without it is read as before. The version goes up only when an older watch would read a pack wrongly.

The app sends the pack again each time the scores changed: after a read of Apple Health, and after a save, because the minutes of a workout logged in mTOR add to Load. It sends the page's newest pack with the last known `body` at once, then once more if `body` turns out different. The last `body` is kept in `Body/watch.json` on the phone, so a restart does not send a pack without scores. One kept by an older app has no `loadTop`, so it still reads right.

## The copy for the iPhone widgets
The iPhone widgets are a part of their own and cannot open the phone app's folder. The app group is on the iPhone too, for this copy only. A group on the iPhone and the same group on the watch are two separate folders: nothing crosses between them.

- `fuel.json`, the waiting entries, the readings and their backups stay where they are. Nothing in them moves.
- `Fuel/widget.json` in the group is a small copy of what the widgets show, and nothing else: today's scores and readings with their day, how long that day goes on past midnight with nothing newer (`until`, 24 hours after he woke), the two daily targets, what was eaten, with its day, and what waits from the watch. `WidgetRecord.swift` in FuelCore makes and reads it.
- Only the phone app writes it, whole, and a widget only reads it. Losing it loses nothing: the next save or read of Apple Health makes it again.
- The food half comes from the page's pack, the scores from the readings, worked out as the Body screen does. The app writes the file only when something in it changed.
- **`live`: the live ATP**, as `{day, number, word, at}`: the one that counts, as Today has it ("Which live number counts" below). The app takes it after each time the iPhone works the number out, after each record from the watch, and with the scores. It is there only beside a morning ATP of the same day, and is gone with "Erase all data" and while Apple Health is not connected.
- **The system is asked to redraw the widgets only when a picture changes** (`WidgetFace.redraws`), as it draws a closed app's widgets only so often in a day. The minute of a live number is part of the picture: two widgets write it, and on all of them it says when the number turns old.
- **What waits from the watch counts at once**, also while the page is closed. When an entry arrives, the app adds up what waits in the inbox, by the entry's own day, and writes it to `waiting`, beside the page's numbers and never into them (`WidgetWaiting.swift`). The widget shows the page's numbers for today plus what waits for today.
  - A meal adds its kcal and protein, once, however often it was sent. A waiting set makes its day a training day, dated by the 4 hour rule below. A day marked by hand stays as marked.
  - An entry in the page's `synced`, one from before `dropBefore`, and one the page would not add count as nothing. A waiting undo drops its entry, and takes a meal the page already has off again.
  - Each pack from the page replaces its numbers and has `waiting` worked out again in the same write. If the inbox or `fuel.json` cannot be read then, nothing waits until the next entry or save: a meal may be missing for a while, but is never counted twice.
  - A meal logged after midnight counts for the new day, before the page has been opened on it. One for yesterday does not change today.
- While the readings are read again after an update, the last scores stay, with their day, here and in the pack.
- While Apple Health is not connected the scores are taken out of the file at once. After a restart in the background the app does not know yet whether it is, so the file keeps the last answer in `scores`.
- It can be read while the phone is locked, once it has been unlocked since it was started, because the lock screen shows it. The readings themselves stay closed. It is left out of the phone's backup.
- A file the widget cannot read counts as none, and the widget says "Open mTOR".
- A file from an older app has `loadLook`, the pick of a Load look. It is passed over, and no new file has one.
- `colours`: the two choices of the last pack, `{load, card}` ("The two colours in the pack" above). They stay while a pack cannot be read. A file from before them has none: Night blue and Grape.

## Entry
```
{ format: "fuel-entry", version: 1, or 2 for the kinds "apple", "look", "warmup" and "felt", or 3 for an "apple" with words,
  id:   made on the watch, never reused,
  at:   when it was done, milliseconds since 1970,
  day:  the watch's own local date then, yyyy-MM-dd,
  kind: "meal" | "weight" | "set" | "unset" | "skip" | "undo" | "workout" | "apple" | "look" | "warmup" | "felt",
  ...the fields of that kind }
```
- `at` and `day` come from the watch at the moment of the tap. The phone never replaces them with the time it adds the entry. Today the page stamps its own clock (`trToggle` uses `Date.now()`, a meal goes to the day on screen), so the page needs "add this entry" functions that take `at` and `day`. Without them a Monday workout synced on Tuesday is dated Tuesday.
- A set is named by `block, cycle, day, slot, set, exercise`, the same key the page and Bring in old data use. Sets have no id of their own and need none. In an entry these sit in `key`, because the program's `day` (a number) and the entry's `day` (a date) would otherwise have the same name. `skip` names `block, cycle, day, slot`, `workout` and `felt` name `block, cycle, day`.
- The fields by kind: `meal` has `slot`, `items` (each `foodId, name, g, kcal, p, c, f, amt?`) and `group` (the saved meal's name). `weight` has `kg`. `set` has `key, name, weight, reps`. `unset` and `skip` have `key`. `undo` has `of`. `workout` has `key, start, end, health, offset` ("The clock difference" below). `apple` has `score, marks, words, sleepScore, ours`, or only `of` ("Apple's score" below). `look` has `choice` ("The Load look" above). `warmup` has `key, done, weight, reps` ("Warm-up sets" below). `felt` has `key, effort, caffeine` ("After lifting" below). An empty field is left out.
- `health: true` on a workout says the watch wrote it to Health. The page keeps that on the workout's times, so the phone never writes it a second time.
- A set's 4 hour rule (same workout, same date past midnight) is applied by the page from `at`. It compares both ways, since the phone may already hold later ticks. A set takes the date of a tick up to 4 hours before it, else its entry's `day`, and ticks up to 4 hours after it take that date. With other sets ticked, the workout's start and end only widen, and only for a tick within 4 hours of them. In a workout the watch saved (its times have `from` or `health`), no set changes them, from either side: only another `workout` entry does. Unticking every set or swapping an exercise keeps them too. New times would be a second workout in Health.
- The watch applies the same rule to its own entries, to tell which day a waiting set makes a training day. The entry's `day` is sent as it is. A tick made on the iPhone has no time on the watch, so a set after one counts on its own day there until the iPhone takes it in.
- `undo` names the `id` it undoes. If that entry has not been added yet, both are dropped, also when the undo arrives first. If it was added, the meal or set comes out, the weight goes back to what it was, a skipped exercise comes back. What was changed on the phone since stays, also a meal item edited there: the edit ends its tie to the entry. An `unset` has no undo: the watch sends the set again. An `undo` of a `set` also clears that set's numbers when the watch's own `unset` came after it. What was changed on the phone since still stays.
- `skip` is the whole exercise, the page's Skip exercise (`skips` in the block). One older than a ticked set of that exercise is ignored. Neither side skips one set: a set not done is not sent, and stays open on the phone.
- There is no kind for a swap. The watch offers Swap only for an exercise with no set done, so a swap there never takes a done set back or leaves one under another exercise. A set names its exercise, so the phone follows a swap from the first set of the new exercise (table below). A swap made on the phone reaches the watch in the next pack. When the watch swaps out an exercise, it sends `undo` for the `set` entries it made for it in that workout, which he had unticked, also the ones from before it was opened again, so their numbers do not count as a last time. How long the watch holds its own swap is under "A workout on the watch".
- The phone notes what a slot held before a watch set swapped it (`swapFrom` in the block). When an `undo` leaves no set of the exercise the watch swapped in, the phone puts back the exercise noted. A set of it still done, or with numbers, keeps the swap, such as one ticked on the phone. A swap made or changed on the phone also stays.
- Weights are kg. The pack says which unit to show.

### Warm-up sets
The kind `warmup` is a warm-up set of an exercise, ticked, unticked or changed on the watch. It is not for the general warm-up list, which the watch does not tick.

- `key` names it as `block, cycle, day, slot, exercise, warmup`, with `warmup` counted from 0. It has no `set`, so a warm-up can never be taken for a working set.
- `done` is always there: true for a tick or a change, false for a tick taken back. `weight` (kg) and `reps` are there only when he turned them. One left out means "not touched", never "blank": the phone keeps what it has, a changed number or the suggestion.
- **The later change wins, for the tick, the weight and the reps each by itself.** The page keeps when each was last changed on either side. So a tick that arrives late does not take back a weight typed on the phone since.
- **A tick on the iPhone saves the numbers its boxes showed**, so the pack sends them as that set's weight and reps. Nobody typed them: they carry no time, so a number turned on the watch replaces them, also one turned before the tick. Unticking, on either side, takes them away.
- The page keeps them in `warmSets` (`docs/training-data.md`), each under its exercise. A warm-up never swaps a slot: one of an exercise the phone's slot does not hold is kept, and shows once the slot takes that exercise, with its first working set.
- `undo` of one, which only Don't save sends, takes back what that entry changed: the tick goes, and a number follows the suggestion again. What was changed on the phone since stays.
- A warm-up is in no count: not in the sets done, the targets, last time, load steps, progress, the date or the length of a workout. It is for that workout only.
- Setting a number back to the suggestion is done on the phone. A number turned on the watch stays as turned.
- "Skip warm-up" sends nothing: the ones passed over were not done, and stay unticked on both sides.
- **An older iPhone app** does not know the kind. So it has version 2: that app keeps it in its inbox, changes nothing and says "Update mTOR on your iPhone". The update then adds it. **An older watch app** never makes one, and keeps its warm-up ticks to itself.

### After lifting
The kind `felt` is how hard a workout felt and whether he had caffeine before it, answered on the watch.

- `key` names the workout as `block, cycle, day`.
- `effort` is a whole number from 1 to 10. `caffeine` is true or false. An entry has one of the two or both. A field left out means "not touched", never "no".
- `at` is the moment of Save. A change on the watch sends the kind again. Skip and Don't save send none: the question comes only after a save.
- **A change sends only what he changed.** A field that already shows on the watch was not touched, so it cannot replace a later answer from the iPhone that the watch has not seen. A change is always given a later `at` than the entries before it about that workout, also when the watch's clock was set back.
- **The later answer wins, for effort and for caffeine each by itself**, as for a warm-up's tick and numbers. The page keeps when each was last answered or taken back, on either side (`felt` in `docs/training-data.md`). So an answer that arrives late does not replace a later one, and does not bring back one taken back on the iPhone since.
- An answer is kept whether or not the day has a set ticked, and also when the program no longer has that day.
- The watch sends no `undo` of one.
- **Its version is 2**, as for `warmup`. An iPhone app from before it keeps the entry in its inbox, changes nothing and says "Update mTOR on your iPhone". An older watch app never sends one.
- Nothing is written to Apple Health (`docs/design/dec29-effort/README.md`, "Apple Health").

### The clock difference
So that a workout keeps the time of day it had where he trained, the device that starts it also saves how far its clock was from UTC.

- `offset`, in the `workout` entry: the minutes the watch's clock was ahead of UTC at Start. It is -300 five hours behind UTC, and 540 nine hours ahead.
- The page keeps it in the workout's `times`. A workout started on the iPhone gets the iPhone's own, at its first tick.
- **The watch's wins.** When the sets arrive before the `workout` entry, the iPhone has already noted its own at the first of them. The entry's `offset` replaces it, as its start and end replace the times. An entry for another time the same program day was done changes neither.
- An older iPhone app passes over it. An older watch app sends none: the iPhone's own then stands, if it noted one.
- Nothing is dated again from it (`day` stays the watch's date).

### Apple's score
The kind `apple` is Apple's Readiness as Sergio typed it (`docs/body.md`, "Apple's score beside ours").

- `score` is 0 to 10. `marks` is `{activity, vitals, sleep}`, each "raising", "lowering" or "notShown", which is his answer that Apple does not show that part. `activity` is the part Apple calls Fitness. A missing mark, or no `marks` at all, means he did not say which heading it was under: that is then unknown, not neutral.
- `words` is `{activity, vitals, sleep}`, Apple's own word for each part: for `activity` "reduced", "steady" or "increased" (shown as Lower than usual, Steady and Higher than usual), for `vitals` "favorable", "typical", "slightlyOff" or "notablyOff", for `sleep` "aboveUsual", "aboutUsual" or "belowUsual", and "other" for any of them. `sleep` can also be "veryHigh", "high", "ok", "low" or "veryLow", which are Apple's levels of a sleep score: the double tap saves one when Apple's page says only the level, and scores typed before Jan 1, 2027 can have one. The watch's list has none of them, and no comparison takes one of those ids. `docs/body.md`, "Apple's words", says which are assumed. A part with no word has no field, and none at all means no `words`. A part marked "notShown" has no word. A word says nothing about the mark, and a mark nothing about the word.
- The phone keeps a word it does not know as it came, so a new word needs only a new watch app, not a new version.
- `sleepScore` is Apple's sleep score, 0 to 100. It is on one log of a day, the first that gets one, whether typed on the watch or read from a picture. `ours` is `{value, morning, activity, vitals, sleep}`: the live ATP then, the morning one, and its three parts from -1 to 1, one with nothing known left out. Older scores have `load, heart, nap, history` in place of the three, and keep them. `at` is the moment of Save.
- Taking one back is an entry of the same kind with `of`, the id it takes back, and no `score`. It has the version of the entry it takes back. It is not an `undo`, because the page handles those and the page never sees these.
- **The app adds them, not the page.** They stay out of `fuel.json`, which goes to iCloud Drive each day. `AppleScores.swift` moves them from the inbox to `Apple/scores.json`: when one arrives, also with the page closed, and each time the page asks what waits. It writes that file first and drops them from the inbox after, so a stop in between only repeats the step.
- Each counts once. An id that is there already changes nothing. A score taken back stays out, also when the two arrive the other way round. Both ids go into the pack's `added` for 60 days from when they last arrived, and that is what the watch waits for.
- **One read from a screenshot on the iPhone** (`docs/body.md`, "A double tap on the iPhone") goes straight into `Apple/scores.json`, with `read: true` beside it and the same fields. No pack names its id, as the watch never sent it. Within 5 minutes of one the iPhone read, another picture only fills in that one's missing marks, words and sleep score, under the same id. A picture with the same score as one typed on the watch within two minutes fills that one in the same way, and the phone notes `pictured: true` beside it. A picture with no score may then fill it too, up to 5 minutes after it. A picture with another score changes nothing. With the same score, a part or a sleep score that differs stays as it is, and the rest is added. A new one is not saved within two minutes of one that stands. When one from the watch arrives later and is that near, only the watch's counts, until it is taken back. Undo on the iPhone takes back one by its id, or only what the second picture added to it.
- **The sleep score counts once a day.** The watch does not know what the iPhone read, and may ask for it again. Then the first one of that day counts.
- Changes to the page's data do not touch them: not Erase, not a restore. Only `dropBefore` does, for one that still waits on the watch.
- **An older iPhone app** does not know the kind. So these entries have version 2: the older app keeps them in its inbox, changes nothing, and says "Update mTOR on your iPhone". The watch goes on holding them. After the update the app finds them in the inbox and adds them.
- **An iPhone app from before the words** knows version 2 and would take such an entry, drop its words and confirm it, so the watch would forget them. So an entry with words has version 3, and that app keeps it the same way until it is updated. One with no words stays at version 2, which every app with Apple's scores takes at once. An undo has the version of the score it takes back: else an older app would take the undo, and could forget it before it gets the score.
- **An older watch app** from before the words never sends them, only marks, which the phone takes as before. One from before Jan 1, 2027 sends the five Sleep levels, which any iPhone app with the words keeps. It passes over an id in `added` that it does not know.
- A score saved before the words keeps its marks and reads as no word.

## Adding entries on the phone
1. The app writes each arriving entry to the inbox file first, whole or not at all.
2. The page adds every waiting entry in `at` order, then saves **once**. One save for 30 sets, not 30 saves: each save writes the whole data file twice.
3. Only after that save succeeded does the page say which ids are in (`window.fuelWatch.added`). The app drops them from the inbox, and the next pack carries them in `added`. That pack, sent with `updateApplicationContext`, is the confirmation: the watch then forgets them. One message carries both the totals and the ids, so the watch can never count an entry both in the total and as waiting, and a lost confirmation is repeated by the next pack.
4. Every entry the page has handled is in `synced`: added, put in `unfit`, either half of an undo, or made before `dropBefore`. A repeat changes nothing and is confirmed again, each time it arrives. An undo that arrives first records both ids, so its entry is dropped when it comes, also alone. An entry that waits stays in the inbox and is not recorded: a block the phone lacks, a newer version, or unreadable.
5. `synced: {id: when it was added}` lives inside the saved data. Snapshots copy all of it. A backup writes `synced` and `weighed` beside the usual fields (`backupData`), and Import checks both (`okData`). So an entry sent again after a restore is not added twice ("After a restore" below). The backup `version` stays 2, as an older mTOR still reads such a file rightly. `docs/training-data.md` lists both.
6. An id is removed 60 days after it was added, or the list in the pack would grow forever. The watch stops sending at the first pack with the id. Only a watch that got no pack for those 60 days could add one twice.
7. The watch keeps an entry until the phone confirms it, or until Sergio has the phone drop it. It does not give up with age, and Settings on the watch shows how many wait. The phone adds an entry older than 60 days like any other.
8. Adding goes through `saveArrived()` (`page/data.js`), as what Apple Health sends does. A waiting Undo stays. Tapping it takes its change back and merges the entries in again, as for a second window (`docs/ARCHITECTURE.md`, "Two windows"). The Undo is dropped when it could not keep both: the entries and its change touched the same thing, its change was a restore or an erase, or the entries reached the goal while its change touched the goal, goal weight or pace. So an Undo takes its copy of the data with `keep()` before it changes anything. One without a copy is dropped, as at any other save.
9. The page adds nothing while saved data could not be read, while a snapshot is on offer after that or on a phone found empty, or while the sheet that replaces the data is open. The data is about to change under it. The entries stay in the inbox, unconfirmed, and are added after Restore or Dismiss.
10. To know which side is later, the data also keeps when a set was unticked (`off` on the set), when a number was typed on a ticked set (`typed`), which numbers the phone filled in (`filled`), when a weight was typed (`weighed: {day: {at}}`), and which entry made what (`from`).

The watch sends an entry with `transferUserInfo` when it is made. It sends it again on a later open or pack while no pack has its id and the system no longer holds it, at most once an hour while it runs. The hour ends when a pack has the id, so an entry lost in a restore goes again at once.

## After a restore
Restore a snapshot and Import backup put older data on the phone. So does a restore of the iPhone from its own backup, which mTOR cannot see. Sergio chose on Dec 26, 2026 that the watch then sends back what it logged since.

- **Every pack asks.** `sendAgainFrom` is in each pack, a time in milliseconds since 1970. So an iPhone restored from its backup gets the entries back with no step on the phone. In daily use it changes nothing: every entry the watch holds as confirmed is in `added`, which keeps an id far longer than the watch keeps the entry.
- **The watch** lets each entry wait again that it still holds as confirmed, was done at or after `sendAgainFrom`, and is not in `added`. It holds a confirmed entry for 2 days, so older ones are lost with the restore. One that waits again is like any other that waits: it counts in the numbers and stays until the phone has it.
- **Nothing is doubled.** The restored data brings its own `synced`, so what the backup holds is confirmed and not sent. What comes twice is added once. Undos come back too: one of a meal that the backup holds takes it out again.
- **What was dropped or erased on purpose stays gone.** The phone keeps `dropBefore` and `erasedAt`, the time of the last Erase, through every later restore. `sendAgainFrom` is the later of the two, or 0. So after an erase nothing from before it is sent again. An erase after a restore also sets `dropBefore` to the time of that restore, for what is on its way again. An Undo of the erase brings back the data and these times as they were.
- **"Drop those watch entries"** on Backup drops every entry from before the restore: what waits on the watch, what waits in the inbox, and what was added since the restore. For the last, the phone notes in `late` what each of them changed, and puts that back. What was changed since, on the phone or by a newer entry, stays. What belongs together goes or stays as one: a day's weight with who set it and when, a skip with the entry behind it, and a swap, which stays while a set of that exercise is left in the slot.
- **A backup without training** leaves the phone's training as it is. Its entries then stay in `synced`, so only food and weights come again.
- **Apple Health.** A workout that the watch wrote (`health`) can be in the backup without that mark, when the backup was made halfway. The restore marks each workout in the new data that overlaps one, so the phone does not write it a second time. `inHealth` keeps the start and end of those workouts for the next restore, which may hold one that this data lacks. A workout that "Drop those watch entries" takes out goes in it too, because it is still in Apple Health. When a set ticked since is left in it, the workout keeps those times and the mark. Erase all data removes the list.
- **An older watch app** passes over `sendAgainFrom` and sends nothing again, as before. **An older iPhone app** sends it only after Restore or Import backup, or not at all. A watch app sends nothing again for a pack without it. So the pack's version stays 1.
- **A food from a watch meal has an id made from the entry's**: the entry's id, `i` and the food's place in the meal. So the same meal added again on a restored phone has the same ids, and the record written to Apple Health replaces the old one instead of adding a second.
- **A `felt` entry is sent again like any other**, and counts once.
- **An older backup** has no `synced`. It is from before the watch sent anything, so it holds no entry that could be doubled.

## Cases to decide in tests, not later
| Case | Rule |
| --- | --- |
| Same set logged on both | the later `at` wins. Unticking counts, on either side. Numbers the phone only filled in are the exception, in the next row |
| Weight or reps the phone filled in: a tick's suggestion, Use target, or the weight copied to an added set | they are a guess, so the watch's numbers replace them, also from an older set. The phone's tick or untick, its time and its date stay. Each number goes by itself: a typed one stands, and one the watch left blank changes nothing. Of several watch sets the latest counts, in any order, also after a tick on the phone kept an earlier one's numbers. An `undo` of the set puts back the number before it, but never leaves a ticked set blank. A set from before this mark (`filled`) keeps its numbers |
| A skip from the watch older than a ticked set of the exercise in that slot | ignored: he did it after all. It is still confirmed. A skip later than every ticked set counts |
| Weight or reps typed on the phone | on a ticked set, the typed numbers stand against a watch tick or untick made before the typing. On an unticked set, typing is not a log: the watch's tick replaces the numbers |
| A warm-up changed on both | the later change wins, for its tick, its weight and its reps each by itself |
| Effort or caffeine answered on both | the later answer wins, for each by itself. Taking one back on the iPhone counts as later too |
| A workout started in one time zone and synced in another | the watch's `offset` replaces the one the iPhone noted |
| Set removed on the phone, then the watch's tick of it arrives | the watch wins: the set comes back, because it was lifted |
| Same day's weight on both | the later wins, for the same reason |
| What the phone writes to Apple Health | food and typed weights, also those the watch sent: the watch writes neither. A weight from Health is not written back. A workout the watch wrote (`health`) is left to the watch |
| A weight from Apple Health and one from the watch | Health's counts from the time it was measured, not the time it was read, so a later watch weight wins. Health replaces a weight typed or pasted on the phone for that day, and never brings back one deleted on the phone |
| Swapped on the watch, no set of the new exercise yet | the phone is not told, and keeps its own. The watch keeps its swap for that workout |
| Swapped on the watch, then the phone swaps that slot or ticks a set of it before any set of the new exercise | the phone's wins: the watch drops its swap with the next pack |
| Swapped on the watch with the phone away | the sets name the new exercise, and the phone's slot takes it when they arrive, as in the next row. Until then the watch shows the new exercise, also after the workout |
| Swapped back on the watch after unticking every set, and nothing ticked since | the watch sends `undo` for the sets it logged there. With none left done or with numbers, the phone puts back the exercise it held before them. Else it keeps the one it was last told of |
| A set for another exercise than the slot holds, such as after a swap on the phone | the slot takes the set's exercise, because that one was lifted. If the phone ticked a later set there, its exercise stays and the watch's set is kept under its own |
| Entry for a slot the program no longer has | goes to `unfit`, as Bring in old data does. Never dropped silently |
| Entry for a block the phone does not have | kept in the inbox and listed on the Backup screen |
| Meal names a saved food deleted on the phone | still added: the entry carries its own kcal and grams |
| Phone restored from an older backup | the watch sends again what it still holds and the backup lacks, about 2 days ("After a restore" above). It is told to drop entries only if Sergio says so on the phone: Backup offers it after an import or restore, and keeps offering it until he uses it, however long ago that was. The pack then carries `dropBefore`, the time of the restore. Entries made after it are added as usual |
| Watch erased or app reinstalled | waiting entries are lost. The watch shows the count that waits, so he can open the phone first |
| Watch app installed again, and nothing new saved on the iPhone | the same pack goes again, also with the page closed, and the watch asks for it |
| A pack comes that the watch cannot read | it says so and names the field in its log. The last readable pack and what waits stay |
| Clocks differ, or he travels | `day` is the watch's local date. Nothing is re-dated |
| Pack older than the entries the watch already holds | the watch keeps showing its own waiting numbers on top of the pack |

## What the watch may work out by itself
Nothing about progression, and none of the scores. The live ATP is the one exception ("Live ATP on the watch" below). Targets come from the pack. It does add up what is left today and which sets are done: the pack's numbers plus its own waiting entries, each counted once. For what is left, it rounds the target and the amount eaten before it takes one from the other, as the page does. A waiting undo of an entry the phone already has is taken off the pack's numbers, sets, skips and weight. An entry the phone once confirmed and no longer lists, after an erase, counts as nothing on the pack's day. After a restore it waits again, and counts. The next workout is the pack's `next`, passed over only when the watch's own entries finish it, or the pack marks it `saved` ("When a workout is done" above). For a day that depends on sets still waiting, the watch shows its own last numbers and "Target updates after sync" (already in the watch training task). If that proves annoying on the wrist, the fix is to let the phone app add entries in the background, not to copy the rules into Swift.

## A workout on the watch
The sets are entries and nothing else is: `workout.json`, beside `entries.json`, holds only where he is (the workout, the warm-ups passed over with "Skip warm-up", the next set, the rest, the swaps, which sets were done at Start, the ids of the `set`, `skip` and `warmup` entries made since, when the end screen opened, and a save or a Don't save under way). Losing it loses no set.

- A swap is for one workout. The watch holds it until a pack shows the slot with that exercise, or shows the phone had a set of it. It also drops it when the phone swapped the slot, or ticked a set of it, with no set of the new exercise waiting. The phone putting `before` back after the watch's own `undo` is not such a swap: the watch keeps its newer one, also one back to the exercise the pack still shows.
- After the workout, or when it is opened again, a waiting set still gives its slot that exercise, as the phone will take it: also a set unticked since. Only an `undo` takes that back. It needs the pack to offer the exercise, and no set done there that was not taken back on the watch.
- A set is written as an entry before the next set shows. A tick that cannot be written says so, and the screen stays on that set.
- An entry about a set is always given a later `at` than the ones before it about the same set, also when the watch's clock was set back. The phone keeps the later one, so a change can never lose to what it changes.
- Changing a done set sends the set again. Taking a tick back sends `unset`. Undoing a skip sends `undo`, and only the watch's own skip can be undone there ("Who skipped an exercise" above). A warm-up set ticked, changed or taken back sends `warmup`, and the watch shows what waits on top of the pack, as with sets.
- Don't save sends `undo` for every `skip` entry made since Start, and for every `set` and `warmup` entry of one that was to do at Start. A set that was done at Start gets no `undo`: it stays as he last left it. No `workout` entry is sent, nothing is written to Health, and the live session is dropped.
- The watch keeps those ids itself. It forgets a confirmed entry after 2 days, and a workout can stay open longer.
- Don't save goes in steps. The watch notes it, saves every `undo` in one write of `entries.json`, and then the workout is over. A stop before that write leaves the note, and the next open finishes the job. So no set is left half taken back, and none comes back. When a write fails, nothing is deleted and the workout goes on.
- A workout started by an older app has no list of the sets done at Start. The update takes it then: the sets that show as done and have no `set` entry made since Start.
- When the end screen opens, the watch notes the time. The length shows, and saves, up to then. Leaving the screen for the workout or another page clears it.
- A pack that takes the done sets from more than 0 to 0 while the end screen is open ends the workout as Don't save does: an `undo` for each `set` and `skip` entry it would take back, no `workout` entry, nothing in Health, and the live session dropped. Not once a Save has started. Not for a day the pack no longer holds: the watch's copy of it may be older than what it logged.
- A workout goes on from its own copy when a pack no longer holds it, such as after another program was loaded. Its sets keep the block they were done in.
- Save goes in steps, each noted on the watch before the next: the end time, the workout in Health, the `workout` entry, then the workout is over. The entry's id is made when the workout starts, and the Health workout carries `watch-workout.<that id>`. Before writing, the watch asks Health whether it has that id. So a stop at any point ends with one workout in Health and one entry.
- `health` is set only when Health has the watch's workout. When Health is refused the field is left out, and the phone writes the workout as it does its own.
- If the phone wrote the workout first, because it had every set before the `workout` entry came, it takes its own copy out again once `health` arrives.
- A workout ended more than 4 hours after its last set ends at that set.

## Heart rate variability on the watch
The newest reading does not wait for the phone. The watch app and its face parts both read it from the watch's Apple Health.

- The measure is RMSSD, as Ready's, so it needs watchOS 27.
- `rmssd.json`, beside `entries.json`, keeps today's readings and the newest one. Either side writes it, whole. (Older builds kept SDNN in `hrv.json`, which nothing reads now.) When Health cannot be read, such as with the watch off the wrist and locked, it still has the last ones. Losing it loses nothing.
- Only the watch app may ask for permission. It asks when the Body screen first opens.
- A face part asks for a new reading every 20 minutes, and the system decides when it gets one. Health also wakes the app for a new reading, once an hour at most.
- The number always goes with the time of the reading, or is dimmed when it is from before today. It is never called live.

## Live ATP on the watch
The watch moves ATP through the day by itself, because the iPhone may be away. The rule is in `docs/body.md`, "ATP through the day". The morning ATP and the usuals come from the pack.

- It reads from the watch's Apple Health: heart rate as one mean a minute, today's workouts, and since he woke sleep, active calories and heart rate variability (RMSSD, which needs watchOS 27) with the steps around each reading. Active calories stop at the start of a workout under way in mTOR, until it is over. Blood oxygen comes from the iPhone, in `night`. The workout under way, or being saved, is taken from `workout.json`, and the finished ones from the `workout` entries in `entries.json`. So a workout that Health never got counts too. One that Health returns as well is taken from Health.
- `live.json`, beside `entries.json`, keeps what was read of today. Either side writes it, whole. A read goes on 2 hours before the end of the last one, so it stays small and still picks up readings that came late. Losing it loses nothing: the next read takes the whole day.
- A reading that fails, such as on a locked watch, leaves what was kept. The five are read apart, so one that fails does not hold up the others.
- `live-why.json`, beside it, keeps why the number last changed, for the one line on the Body screen (`docs/body.md`, "Why the live number changed"): the day, the number at each look of the day at which it had changed (300 at most), the newest saved workout seen, the hours napped, whether the heart rate was far over, the words about the hours up, and the line itself as shown and as VoiceOver says it. Either side writes it, whole, after each read, and only when something in it changed. The hours napped and whether the heart rate was far over are worked out from Apple Health. It keeps no raw sample. Losing it loses only the line, until the next change. Nothing of it goes to the iPhone. It is removed when Apple Health is off on the phone.
- A workout read on the watch may carry a `kind`, such as "Run", for that line. Its `name` stays "Strength training" or "Workout", which is all Load asks. The iPhone sets a `kind` only in its own day records, for the page (`docs/body.md`).
- With no morning ATP for today, or no `live` in the pack, nothing is read.
- The day goes on past midnight (`docs/body.md`, "Past midnight"). Then `live.json` still begins at the midnight of the day he woke up on, and its minutes run past 1440. After a flight west it begins at the last midnight the watch then had, and `atp` in it is the date of the ATP it was read for. One that begins at the midnight before he woke goes on from there only for that `atp`. `slept` in it is true once 2 hours or more of the next night are read. The day is over at that, when a pack brings another `day` in `body`, or 24 hours after `live.wake`, whichever is first.
- An older watch app with a newer iPhone app dims the scores at midnight, as it did, and says to open mTOR on the iPhone.
- Only the watch app may ask for permission. It asks when the Body screen is open, for heart rate variability, heart rate, active calories, steps, sleep and workouts together. Until he answers, the face shows the morning ATP.
- The ATP face part asks for a refresh every 20 minutes, and the system decides when it gets one. It reads again only when the last read is over 5 minutes old, so two ATP parts on one face cost one read.
- Health also wakes the watch app for a new reading of any of the five. watchOS allows one wake an hour for each kind, and four an hour in all while a part of mTOR is on the face. So a new reading can take up to an hour to show, and the 20 minute refresh often comes first.
- Heart rate and calories change all the time, so for those the app reads at most every 5 minutes. For the other three it reads at once.
- The app also reads at once when an mTOR workout ends, and when it comes to the front. It has the face drawn again only if the number it shows changed, which can be inside one whole score.

## Live ATP on the iPhone
Sergio, Dec 31, 2026: "The iphone should show me the live ATP/readiness score, not just the watch". The iPhone works the number out by itself, with the same rule (`LiveReady.swift`), from its own Apple Health. It does not wait for the watch.

**What reaches the iPhone.** Apple Health carries the watch's readings over by itself. Apple gives no time for that and no way to ask for it. Measured on Sergio's own data, as times only:

| What the rule uses | On the iPhone |
| --- | --- |
| Heart rate | The newest was 5 minutes old in one export made on the iPhone. The watch itself saves half of them within seconds, 9 in 10 within 4 minutes and nearly all within 11 |
| Active calories | 7 minutes old in the same export |
| Heart rate variability | 20 minutes old. The watch saves half within 7 minutes, and nearly all within 26. By day it weighs nothing in the rule |
| Sleep | After he is up, as on the watch |
| A finished workout | Apple Health carries it. The watch's own entry often comes first, so that one counts too |
| The workout under way in mTOR | Never by Apple Health. So the watch says when one began, and that it is over |
| The morning ATP and the usuals | The iPhone makes them. The watch gets the same ones in the pack |

That is one moment with the iPhone in use. With the watch out of reach, readings can come hours late. So the iPhone reads the whole day each time, and not only the last 2 hours as the watch does.

**When it is worked out** (`LiveRuns.swift`). Nothing runs on a clock.
- When mTOR is opened or comes to the front.
- When Apple Health has a new heart rate: at most every 5 minutes while mTOR is open, and once an hour at most while it is closed, when iOS allows it. It is the small read alone, not the one of all body readings.
- When a workout is over, in Apple Health or by the watch's entry, and when the scores it goes by have changed. New scores alone ask Apple Health only when the last read is 5 minutes old.
- When Apple Health ends the asking for new heart rates or for new workouts with an error, the iPhone asks again at the next unlock, or when mTOR comes to the front.
- Apple Health is closed while the phone is locked. Then nothing is worked out, and it is made up for at the unlock, or when mTOR is opened. If one of the reads fails, the last number stays with its time: one from a part of the readings would be wrong.

**What is kept.** `mine` in `ATP/live.json`: one record, the newest, made as the watch's are, with `watch` empty. `at` is when it was worked out, and `read` the time of its newest heart rate. It has the file's rules: no reading in it, out of every backup, cleared by "Erase all data" and while Apple Health is not connected, gone after 7 days. What was read of the day is in memory only.

**Which live number counts** (`LiveNumber.swift`). The page is given one, as `liveNow`, with where it is from, when it was worked out and the time of its newest heart rate. In this order:

1. Only a number of the day on the screen counts, which past midnight is the day he woke up on. With one such number, that one counts.
2. With one made from another morning ATP than today's, the other counts: it has older scores behind it.
3. With newest heart rates more than 10 minutes apart, the newer one counts.
4. Else the one worked out last counts.

- **The same readings give the same number on both**, as both run the same code on the same scores at the same minute. A test holds them together over a made-up day.
- So the two screens differ only for a reason: one side has readings, a saved workout or a morning ATP that the other does not have yet, runs another version of mTOR, or worked its number out at another time. The watch always shows its own.
- 10 minutes, because the watch takes a heart rate about every 5 minutes at rest and hands them over in groups. A few more minutes must not win over what came since, such as the hours up.
- An older watch app does not say how new its readings are. Then the time it looked stands for it.
- The workout under way counts on neither side until it is saved. One with an older watch app, or begun while the watch could not reach the iPhone, lowers the iPhone's number as its calories come in, until the watch's word is there.
- No screen shows `liveNow` yet. ATP opened goes on showing the watch's newest record.

## Why ATP is what it is
The Mac often cannot reach the watch. So the watch tells the iPhone what the number is made of, and the Mac reads that from the iPhone. ATP opened on the iPhone shows the newest record (`docs/today-pages.md`, "ATP: this morning and right now"). `ReadyRecord.swift` has both ends.

**On the watch**
- A record is made when the whole score changes: the live ATP times 10, the morning ATP, the day, or the watch app's build. Past midnight the day is still the one he woke up on, while it goes on. The parts move all day and are no change by themselves, and neither is the finer number the watch shows, which can move by several points inside one whole score with no new record. So the newest record explains the whole score on the watch as it was when it last changed.
- A record is `{at, day, value, morning, band, activity, vitals, sleep, late, watch}`. `late` is what hours up past his usual took off, out of 100. It is left out when nothing did, and from an older watch app. An older iPhone app drops it. Each part is `{number, mark, readings}`, and `readings` holds what each reading gave, from -1 to 1, by its name in `LiveReady.swift`. A reading that is not known is left out. `watch` is the watch app's version and build. `shown` is the number before rounding, as the watch shows it, and `read` the time of the newest heart rate behind it. An older watch app sends neither. **No heart rate, sleep or other reading from Apple Health is in it**, only that time.
- `value` is the whole score times 10, also when the watch shows the number before rounding (`docs/body.md`, "The four ranges of the live number").
- `band` is the word of the live number's range, as the watch app that made the record names it. A watch app from before the four ranges (`docs/body.md`, "The four ranges of the live number") puts the morning ATP's word there. So nothing reads it: the iPhone app and the Mac script work the word out from `value` by their own `scores.json`. The name stays, as older apps on either side expect it.
- The face part works the number out by itself while the app sleeps, and cannot send. It leaves its records in `atp-face.json`, beside `entries.json`, and only it writes that file. The app takes them from there the next time it runs, and keeps what waits in `atp-app.json`. At most 50 wait in each, the newest ones. Both are left out of backups.
- It is sent with `transferUserInfo`, as `{format: "fuel-atp", version: 1, records: <JSON bytes>}`. All that waits goes as one message, at most one every 10 minutes, and none while the system still holds the last. The app does not wake for it: it sends when it is awake anyway. So a change can reach the iPhone up to an hour late, or later with the iPhone away.
- When a pack says `off`, both files are deleted.
- **When it last checked.** A number that stays the same makes no record, so the watch also says when it last worked the number out. That is `check`, an optional field beside `format` in a message: JSON bytes of `{at, checked}`. `at` is the time of the record that the number still matches, and `checked` is when the watch app last worked it out and got the same, both in milliseconds since 1970. It also has `shown` and `read` as they were at `checked`, and the phone puts them on the record with it.
- `check` goes only in messages the watch sends anyway: with the records, and with each entry. It never causes a message, a wake, a read of Apple Health or a write to a file. So while nothing changes and nothing is logged, no new time arrives. The watch app keeps it in memory only. After a restart there is none until the number has been worked out once.
- The time is of the watch app's own check. The face part's checks are not in it: noting one would cost a write each time. The app checks when it comes to the front, so an entry logged there carries a fresh one. A check may rest on readings up to 5 minutes old ("Live ATP on the watch" above).

**On the iPhone**
- The app adds its own version and build as `phone`, and keeps the records of the last 7 days in `ATP/live.json`: `{format: "mtor-atp", version: 1, off, cleared, records, mine}`. `mine` is the number the iPhone worked out itself ("Live ATP on the iPhone" above). A record that is there already, by its `at`, changes nothing.
- A `check` puts its time on the record with the same `at`, as that record's optional `checked`, unless a later one is there. With no such record it is dropped: the watch may have a newer number that is still on its way, and a check must never make an older one look current. A `checked` later than the phone's clock counts as now.
- The page never reads the file. The app hands it the newest record with its answer for today (`live` in `BodyScreen.swift`): `at`, `checked` when there is one, `day`, `value`, `band` and each part's mark, and nothing else. `band` there is the word the iPhone worked out. A past day gets none. After records arrive the app tells an open page to ask again.
- They are outside `fuel.json`, so they are in no backup file and not in iCloud Drive. The folder is left out of the iPhone's own backup.
- **The file can be read while the phone is locked, once it has been unlocked since it was started.** This is weaker than the `Body` folder, which is closed while the phone is locked. It holds for this file only, and it is why there are no readings in it. A Mac that is paired with the iPhone can read it then.
- "Erase all data" clears it: the page calls `fuelWatch.erased()` once the erase is saved. Records from before that moment that arrive later stay out. If the file cannot be written then, it is cleared before the next change to it. An Undo of the erase does not bring the records back.
- While Apple Health is not connected, which the page says with each pack (`scores: false`), the file is empty with `off` true and takes nothing in. The app cannot see access being taken away in the iPhone's Settings. Then the records go after 7 days.
- Until the page has said it for the first time after the update, its last word to the widgets counts.

**While the two sides differ.** An older iPhone app passes over a message with a format it does not know, and an older watch app sends none: then the file has no records. An iPhone app that gets a higher version passes over it, and nobody is told, as nothing he typed is lost. A new field in a record does not raise the version. Nor does `check`: an older iPhone app passes over it and takes the entry or the records as before. With an older watch app no record has a `checked`, and the ATP page goes by `at` alone.

**On the Mac**, `node apple/why-atp.mjs` copies the file, prints it in plain words with its age, and deletes its copy. It writes nothing to the phone. When it cannot read, it says why.

## Tests without simulators
The page's rules are tested in `test/data.test.mjs`, the two ends in `FuelCoreTests/SyncTests.swift` and `PackOutboxTests.swift`. `data.test.mjs` also reads the fields in `Pack.swift` and holds a pack from odd data against each. One of those is `Fixtures/pack-odd.json`, which the Swift tests read. `Fixtures/entries.json` is read by both: the Swift tests check the watch writes exactly that, and the Node tests add it. `Fixtures/felt-entries.json` (a workout from another time zone, and the answers after it) and `Fixtures/pack-felt.json` (the page's pack after them) are for the same two sides.

`transferUserInfo` has a history of not delivering between simulators. So the rules above live in `FuelCore` behind a small "transport" that tests replace: deliver twice, out of order, drop the confirmation, restart either side. The simulator check at the end of the goal then only has to prove the wiring.
