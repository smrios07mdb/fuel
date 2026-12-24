# Train: the pieces the approved picture left out

Drawn by Fable on Dec 24, 2026, in the hand of `docs/today-health/train.png`. Every name and number is made up.
Sergio approved these on a card on Dec 24, 2026, about 4:03 PM Eastern ("Yes, build from these").

Source: `docs/today-health/source/train_gaps.py`, beside the `gen.py` and `base.py` it needs.
Run `python3 train_gaps.py <fonts folder>`, then `node shot.cjs 2`. Every shape is a class from `gen.py`;
the few new ones are in `EXTRA` at the top of `train_gaps.py`. Pictures are in `docs/today-health/train/`: 13 single
screens (01 to 13) and `00-not-current-top.png`.

One difference from the approved picture: these load DM Sans 400, 500 and 700 as the app does, so row names are bold
(reading rule 2). `gen.py` loads only 400, which is why the approved picture shows them plain.

## Where each piece sits

1. **The dots beside the day** (01, 02). Sheet title is the day's name, the block's name under it.
   One card: Focus, Go to next set (its line names the exercise and set), Program guide (only if the program has one).
   Then "Cycle and day": two round arrows with "Cycle 1 of 2" and under it name, phase and "Loads stay" joined by a dot.
   An arrow with nowhere to go is dashed and flat. The cycle note is one muted line under it.
   Days are rows, not chips: the day's name, then "Day 1 · 1 of 9 sets done". The day on screen has the chip "Open now",
   a finished day has a lime tick and the word "Done", the others an arrow.
   With 2 or more blocks: a "Training block" row that unfolds to one radio row per block ("Current" under the current one).
   "Not current" is a white chip beside the block's name in the sheet and beside the set count on the page (00).
   "Reset order" is its own one-row card at the bottom, only when the order was changed.
2. **Warm-ups** (03, 04). The day's "General warm-up" is a card above the open exercise: title, "1 of 3 done", one row per
   step with its amount or "Optional" and a 44 point circle (dashed, or lime with a tick). When every step that is not
   optional is ticked it folds to one line with a small tick; a tap unfolds it. An exercise's own warm-up sits between
   "Last time" and set 1: a line "Warm-up, 2 sets" with minus and plus (only when the program allows a range), then one
   line per set in the shape of a set line: "Warm-up 1", "50% of 60 lb" under it, weight, reps, circle. With no weight
   known the weight is left out, the line under says "50% of your working weight", and one line says
   "Type a weight for set 1 to see the warm-up weights." Warm-ups are not blocks in the fibre strip.
3. **Extra lines on the open card** (05), in this order under the name, each only when it exists: the safety flag as a sun
   chip; the note; "Swapped in for X, this workout only." with the link "Use original"; "Superset with X. They take turns.";
   the technique, its name in bold; then "Last time". In "Next", a superset partner's second line says "Superset with X".
4. **How to do it** (06) unfolds in place in the exercise sheet, its arrow turning down. Seven labelled parts, each left out
   when empty: The plan, Last time (in full, with cycle and date), Target with the "Use target" button, Cue, For this day
   (the slot note), How to progress (the rule), Load step (a field with its unit and "added each time").
5. **Rest time and Move up or down** (07) unfold in place too. Rest time: minus, the time, plus, and when it differs from
   the program "The program says 1:30 min." with "Use program time". Move: "Move up" and "Move down", the one that cannot
   be used dashed and flat, and "It is 1st of 3 today."
6. **Below Next** (08, 09). "Done" lists finished exercises: name, "3 sets: 45 lb × 7, 7 and 6 reps", small tick, arrow.
   A tap opens it again as the open exercise. A skipped exercise sits in the same list with the chip "Skipped" and
   "Not done today". Opened, its card says "Skipped today. Its sets do not count." and has one white button, "Bring back".
   "Logged before the plan changed" is the last section, with one muted line and one row per set.
7. **Day done** (10). In place of the open card: "Push day is done.", "9 sets logged in 48 min. Started Tue, Jan 15.", proud
   Tor, the lime "Open the next day" and under it "Next is Day 2, Pull day." With no next day there is no button.
   The cycle note is a small card under it. Then "Done" with every exercise, the general warm-up first.
8. **Correcting a done set, and no note** (11, 12, 13). A tap on a done set opens it in place: "Set 1, done", the two fields,
   "Save" and "Mark not done", both white. While it is open the set to do next is a plain dashed line, "Set 2, next", so
   the screen has no lime button until the correction is saved or closed. With no note the card shows nothing
   under the name. The sheet's empty note field reads "Seat height, grip, a cue".

## New words

"Cycle and day", "Open now", "One exercise fills the screen", "Back to the program's order", "Current",
"Warm-up 1" (was W1), "Warm-up, 2 sets", "50% of 60 lb" (was "of your working weight" when the weight is known),
"They take turns.", "The plan", "For this day", "How to progress" (kept), "added each time", "The program says 1:30 min.",
"It is 1st of 3 today.", "Not done today", "Skipped today. Its sets do not count.",
"The program changed. These sets keep their old name.", "Push day is done.", "Next is Day 2, Pull day.",
"Set 1, done", "Save", "Mark not done", "Set 2, next", "Seat height, grip, a cue".

## Choices Claude made

- Days are rows, not chips, so each is 16 px text and a full-width tap.
- The cycle note is in the day sheet and on Day done, not on the page while training.
- "Use target" is only inside How to do it, as the brief says.
- No "Add a note" line on the card: the note is added from the dots.
- Day done reuses proud Tor and adds the minutes the workout took.

## Every action Train has today, and where it is now

Focus, Go to next set, Program guide, cycle arrows, day pick, block pick, Reset order: the day's dots.
General warm-up tick and fold, warm-up set tick, fewer or more warm-up sets: on the page.
Type weight and reps, tick a set: the open card. Untick or change a done set: tap it.
Add set, Remove set, Skip, Swap, rest time shorter or longer, Use program time, Move up, Move down, Use target,
Load step, the notes: the exercise's dots. Use original: the "Swapped in" line. Bring back: the skipped card.
Open the next day: Day done.
