# Sleep rule: one candidate, not settled

Dec 29, 2026. This branch holds one candidate for the Sleep score. The study fuel-ffbe2df0 compares other Sleep scores, and its report decides the final rule. Do not merge before that. Delete this note when the rule is settled.

## The rule

`Sleep = hours × (1 - 0.2 × off your times - 0.2 × awake in bed)`

- `hours` is `100 × (asleep / needed - 0.3) / 0.7`, held to 0 to 100.
- Off your times runs from 0 to 1, and is 1 from 2 hours off the usual bedtime and wake time. Awake in bed is the share of the time in bed not asleep.
- The numbers are in `scores.json`: `hoursZeroAt`, `offTimesTake` and `awakeTakes`.

## Before and after, on made-up nights

7:45 needed, usual times and 90% asleep in bed, unless the row says otherwise.

| Night | Before | This rule |
| --- | --- | --- |
| 4 hours | 69 | 30 |
| 5 hours | 77 | 48 |
| 6 hours | 84 | 66 |
| 7 hours | 92 | 84 |
| 7:45 | 98 | 98 |
| 7:45, 2 hours or more off both times | 78 | 78 |
| 7:45, awake for 30% of the time in bed | 94 | 94 |

The target points it was fitted to (7 hours good, 5 medium, 4 bad) were the coordinator's, not Sergio's.

## What is left

1. Take the final rule from the study's report. Then change `SleepParts` in `BodyScores.swift`, `scores.json` and `docs/body.md`.
2. Measure again how much further Sleep moves from night to night. It is about 1.75 times for this rule. Two numbers come from it: `leastSpread.sleep` (9) for the morning ATP, and `sleepPointsAsOne` (1.75) for the live ATP.
3. If the parts change, change the points on the Sleep page (`BodySleep.points`, `partsCard` in `page/readings.js`).
4. Write the made-up year again: run `HomeYearTests` with `WRITE_YEAR` set to the full path of `Fixtures/home-year.txt`.
5. Decide whether "What helps, what hurts" still asks for a gap of 4 points for Sleep.
6. Run the tests, bring the pull request text up to date and take it out of draft.
