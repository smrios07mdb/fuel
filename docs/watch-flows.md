# Watch workout flows

How Sergio moves through a workout on the watch. He asked for this after his first real sessions with it, on Dec 23 and 24, 2026. He approved flows 1 to 4 on Dec 23 at 8:13 PM Eastern ("Looks good") and asked for Swap in the same message, which is flow 5. Mid workout on Dec 24 he asked to see the other exercises and their weights without leaving the one he was on, and at 9:45 AM Eastern he picked "weights on every row". Building tasks copy this file and the pictures in `docs/watch-flows/`. They do not invent a flow. Every exercise and number in the pictures is made up. What he has not approved is listed at the end.

One size, as in `docs/watch-look.md`: 211 by 257 points, drawn at 2x. Sergio uses the Light look, so the pictures are Light. Black is built from the same layouts with the Black colours in `docs/watch-look.md`.

## What this replaces

| Before | Now |
| --- | --- |
| Exercise list behind a swipe down. Names cut, no weights, a tap jumped at once | The Workout screen, opened by a button on every set |
| More, behind a swipe left: Skip exercise, Change a set, End workout, and Skip warm-up during a warm-up | Gone. Skip, Swap and Skip warm-up sit in the opened exercise, End workout at the foot of the Workout screen |
| Skip showed a "Skipped" screen with Undo for 4 seconds | Gone. "Undo skip" sits in the opened exercise |
| "Change a set": a list of the current exercise's sets | Gone. Tap a done set in any opened exercise, or "Change" on the rest screen |
| End workout asked "Tap again to end", then offered only Save | One screen with Save workout, Don't save and Go back |
| No Swap on the watch | Swap in an opened exercise with no set done |
| Today hid exercises after three, and "Other day" was a small label | Today scrolls, shows page dots, and "Other day" is a button |

Where this file and `docs/watch-design.md` or `docs/watch-look.md` differ on these screens, this file wins. Colours, fonts, the set boxes, the rest ring and every screen not named here stay as those files say. The fibre blocks of `docs/look-culture-screens.md` stand wherever a picture here shows plain set bars.

## The rules that hold on every screen

1. Everything Sergio can do has a button he can see. A swipe is only ever a second way.
2. Looking never moves him. Opening an exercise on the Workout screen does not change the exercise he is on. Besides logging a set with Done, only these move him: "Go to this exercise", a swap, "Skip" on the one he is on, "Undo skip" on the one he was on when he skipped it, and "Undo set". "Undo set" puts him on the first set still to do of that exercise when it is the exercise he is on, when the set's "Done" started the rest he is in, or when no set is on screen. It never moves him to a skipped exercise. Else he stays where he is.
3. A weight on a new screen or line always carries its unit, "lb" or "kg", the one the set screen uses. The "Last", "Aim" and "Next" lines that the set and rest screens already have stay as `docs/watch-look.md` writes them.
4. A name takes up to two lines. A name too long for two lines ends in "...", and VoiceOver reads all of it.
5. Text sizes follow the reading rules in `docs/today-health.md`: nothing new under 14, and names and reps at 16. The top row keeps its size from `docs/watch-look.md`.
6. Nothing he taps is under 44 high. The two exceptions are the set rows in an opened exercise, 38 high, and the "Change" line on the rest screen, 36 high with a tap that reaches 40.

## 1. See every exercise and its weights

![See every exercise and its weights](watch-flows/1-see-the-workout.png)

The set screen's foot has two buttons: "Workout", 82 wide, and the lime "Done". Double Tap and the Action button still do Done.

"Workout" opens the Workout screen. A swipe down on the set screen opens it too.

| Workout screen | An exercise opened | The crown shows the rest |
| --- | --- | --- |
| ![Workout](watch-flows/workout-light.png) | ![Opened](watch-flows/workout-open-light.png) | ![Scrolled](watch-flows/workout-open-scrolled-light.png) |

**The list.** One row per exercise, in workout order, scrolled so the current exercise shows. The top label is the workout's name. Each row has:

- the circle from `docs/watch-look.md` (done, current, to do), with the sets done under it, "2/3";
- the full name;
- the weight line. A set that is done shows what was logged. A set still to do shows its aim.

The current exercise's row has the white card and ink border. A skipped exercise shows "SKIPPED" in place of the count and its name in the muted colour.

How the weight line is written:

| Sets | Line |
| --- | --- |
| Same weight, same reps | "185 lb × 8" |
| Same weight, reps differ | "95 lb × 8, 8, 7" |
| Weights differ, same reps | "50, 50, 45 lb × 10" |
| Both differ | every set in full, "50 × 10, 50 × 10, 45 × 12 lb", on two lines if it needs them |
| No weight | the reps alone, "8, 8, 7 reps" |

**An opened exercise.** A tap on a row opens it in place as a card and closes any other. A tap on its name closes it. The card has the circle, count and name, then one row per set: the set's number, the weight with its unit, and the reps. A done set has the lime tick and a small arrow. The set he is on has the "NOW" chip.

Under the sets:

| Exercise | Buttons |
| --- | --- |
| The one he is on | "Swap" and "Skip" |
| Another, not finished | lime "Go to this exercise", then "Swap" and "Skip" |
| Finished | none |
| Skipped on the watch, and that skip still stands | "Undo skip" |
| Skipped on the iPhone, not the one he is on | lime "Go to this exercise" |

**Swap.** It shows only while no working set of the exercise is done. After the first one, "Skip" takes the full width. Warm-up sets do not count. Undoing every done set brings "Swap" back.

**Skip warm-up.** While he is on a warm-up set, the opened current exercise has "Skip warm-up" above "Swap" and "Skip". It passes over the warm-ups left and shows the first working set, as More did.

**Skip and Undo skip.** Both keep him on the Workout screen, with that exercise still open. A rest that is running keeps running.

| Tap | What happens |
| --- | --- |
| "Skip" on the one he is on | The next exercise with a set to do, in the order the watch takes today, becomes the current one. A swipe right shows its set |
| "Skip" on another | He stays on the one he was on |
| "Skip" on the last exercise with a set to do | The end screen opens. "Go back" returns to the Workout screen, with "Undo skip" |
| "Undo skip" on the one he was on when he skipped it | It is the current one again, at its first set still to do |
| "Undo skip" on another | He stays on the one he was on |

"Go to this exercise" makes that exercise the current one, at its first set still to do, and shows its set screen. The exercise he left keeps its done sets and stays in the list with the rest still to do.

![The current exercise, opened](watch-flows/workout-current-light.png)

A tap on the "NOW" set, or a swipe right, goes back to the set screen with nothing changed.

Sizes, Light look:

| Part | Size |
| --- | --- |
| Row | side edge 9; name DM Sans 500, 16; count DM Mono 14, muted |
| Weight line | number Bricolage Grotesque 800, 18; unit DM Sans 500, 14, muted; reps DM Sans 500, 16 |
| Opened card | white, 2 pt ink border, hard ink shadow, corners 14; name DM Sans 700, 16 |
| Set row | 38 high, dashed ink line above; number Bricolage 22; unit 14, muted; reps DM Sans 700, 16 |
| "Go to this exercise" | 44 high, lime, as the Done button; text DM Sans 700, 15 |
| "Swap", "Skip" | 44 high, side by side, 6 apart, 1.5 pt ink border, no shadow; text DM Sans 700, 15. One alone takes the full width |
| "Skip warm-up" | as "Swap" and "Skip", full width |
| "NOW" chip | ink, white DM Mono 500, 14 |

## 2. Fix or undo a set

![Fix or undo a set](watch-flows/2-fix-a-set.png)

Two ways in.

**On the rest screen.** A dashed line above the two buttons shows the set just logged, "Set 2: 185 lb × 8", with "Change" at its right. The rest dots stay a circle with this line under them.

**On the Workout screen.** Open any exercise and tap a done set.

**Warm-up sets work the same way**, since Dec 25, 2026: "Warm-up 1: 95 lb × 8" with "Change" on the rest screen, and a tap on a done "W" row. The top label is then "CHANGE WARM-UP 1", or "CHANGE W1" beside the heart rate, where the long one does not fit. A warm-up passed over with "Skip warm-up" was not done, so it has no tick and nothing to change.

![Warm-up sets, Black and Light](watch-flows/warm-ups.png)

Both open the change screen: the set screen with the top label "CHANGE SET 2" and two buttons, "Undo set" and lime "Save". Save keeps the new numbers. Undo set makes the set to do again. Either one returns him to the screen he came from: the rest screen with its timer still running, or the Workout screen with that exercise still open.

| Rest | Change a set |
| --- | --- |
| ![Rest](watch-flows/rest-light.png) | ![Change a set](watch-flows/change-set-light.png) |

## The set and rest screens, since Dec 29, 2026

Sergio approved these on Dec 29, 2026 (`docs/design/dec29-calmer/README.md`, sections 5 and 6).

**The set screen.** The boxes open on the target, so the target sentence is not written under them. What can stand there:

- "Target updates after sync.", while the target waits for the iPhone. The boxes may then hold old numbers.
- The last time, in a superset.
- "Swapped in for today only", on a swapped exercise.

With nothing there the boxes are 75 high, unless the name takes two lines or his note is above them. A tap on the name opens the whole target.

**The rest screen.** Under the dots is one line for what comes next, "Next: set 3, 185 × 8". There is no "Recharging." and no "of 2:00": the dots show how far the rest is, and VoiceOver says both times. A name too long for one line takes up to three, and the dots are then an oval.

## 3. End a workout

![End a workout](watch-flows/3-end-workout.png)

"End workout" is the last thing on the Workout screen, under the last exercise. It opens the end screen at once and asks nothing first.

| Foot of the Workout screen | End workout? | Don't save |
| --- | --- | --- |
| ![Foot](watch-flows/workout-end-light.png) | ![End](watch-flows/end-light.png) | ![Don't save](watch-flows/dont-save-light.png) |

The end screen is the question. Top label "END WORKOUT?", the workout's name, the time and sets tiles, and "92 avg bpm, 18 kcal". Three buttons:

- "Save workout", lime. Double Tap presses this one, and never the other two.
- "Go back" returns to the Workout screen. Nothing is lost.
- "Don't save" asks once more: "Delete these 6 sets?", "They will not count anywhere. This cannot be undone.", with "Keep" and "Delete". The number counts the sets Delete takes back. Keep returns to the end screen. Delete ends the workout with nothing written to Apple Health.
- When no set was ticked on the watch, but some are done, "Don't save" asks "Delete this workout?" and says the sets done on the iPhone stay. When only warm-up sets were done or changed on the watch, it asks "Delete these 2 warm-up sets?" and says "The weight and reps you set go too. This cannot be undone." With no set done, and no warm-up set done or changed, there is nothing to lose, so it does not ask.

**What Delete takes back.** The watch sends `undo` for every `skip` entry it made since Start, and for every `set` entry of a set that was to do at Start. The same goes for warm-up sets. The number counts them only when there is no other set to take back. Those sets lose their numbers, so they never show as "last time" or set a target. A set that was done before Start, such as on the iPhone, stays as he last left it on the watch: changed numbers stay, and an undone set stays to do. A swap goes with its sets: when none of the swapped-in exercise is left, the iPhone puts back the exercise the slot held before. `docs/watch-sync.md` has the rules.

After Save workout, "How hard?" asks once how hard it was and whether he had caffeine, with "Skip" and "Save". Then the Done screen of `docs/watch-look.md` shows, with "Close". The rest of that day, the last row of Train's list opens the question again, to add or fix an answer. `docs/design/dec29-effort/README.md`, sections 1 and 2, has the screens.

When the last set of the workout is done, the end screen opens by itself, as the Done screen did before.

## 4. Train and the pages

The workout page is titled "Train", as the iPhone's tab is (Dec 30, 2026). The pictures here still say "Today".

![Today and the pages](watch-flows/4-today.png)

- Five dots at the foot of each page show Body, Train, Food, Weight and Settings, and which one he is on.
- The crown scrolls every exercise of the day. There is no "+ 2 more" line.
- "Other day" is a button beside the lime "Start". Both are 44 high.

![Today](watch-flows/today-light.png)

During a workout, a swipe right no longer leaves to the pages. It goes back one screen, and on the set screen it does nothing. So no workout screen leads to Body, Food, Weight or Settings until the workout ends. A tap on a watch face part still opens Food or Body, as today: the workout goes on, and Train leads back to it.

## 5. Swap an exercise

![Swap an exercise](watch-flows/5-swap-exercise.png)

"Swap" sits in every opened exercise that has no set done and is not skipped. Hiding it after that means a swap on the watch never removes a logged set or leaves one out of view. The iPhone can still swap then, with its warning and Undo.

"Swap" opens the swap list: top label "SWAP", then the same choices the iPhone offers for that exercise, in the same order, each with "Last 120 lb × 12" or "Not done yet". The crown shows more.

A tap on a choice puts it in the slot for this workout only and shows its set screen, with its own last numbers, a sun "SWAPPED" chip, and "Swapped in for today only". Swapping an exercise he is not on also moves him to it. Swap again, before a set is done, and the original exercise is first in the list.

| Swap list | The set after a swap |
| --- | --- |
| ![Swap list](watch-flows/swap-light.png) | ![Swapped](watch-flows/set-swapped-light.png) |

The "SWAPPED" chip is sun with an ink border, DM Mono 500, 14. "Swapped in for today only" is DM Sans 500, 14, muted.

The pack from the iPhone needs a new optional list of swap choices for each exercise. `docs/watch-sync.md` has the rules for a swap. With no list from the iPhone, the watch shows no Swap button.

## Not drawn

- The Black look of these screens.
- A skipped exercise, opened, with "Undo skip".
- The opened exercise during a warm-up, with "Skip warm-up".
- A weight line where weights and reps both differ.
- The Workout screen during a superset and a warm-up. Warm-up sets are listed first in the opened exercise, marked "W" where a working set has its number.

## Not yet asked of Sergio

Claude chose these. He has not approved them.

- The Workout screen opens with every exercise closed.
- New text is 14 or more, and names are 16.
- The lower buttons on the end screen are 44.
- A swipe right no longer leaves a workout for the pages.
- The end screen opens by itself after the last set.
- Swap is hidden once a set of the exercise is done.
- The rest screen offers "Change" for a warm-up set too.
- Skip and Undo skip stay on the Workout screen, and the "Skipped" screen is gone.
- "Undo set" moves him as rule 2 says, to the first set still to do.
- "Skip warm-up" sits in the opened exercise.
- The swap list ends with a "Back" button, so a swipe is not the only way out.
- On a swapped set screen, a name too wide for one line drops to 17, the picture's size, before it takes two.
- A swap made on the iPhone also shows the "SWAPPED" chip on the watch.
- Delete leaves a set that was done before Start.
- "Don't save" asks "Delete this workout?" when there are done sets and none to delete, and does not ask when no set is done.
