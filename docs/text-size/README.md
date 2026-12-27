# mTOR with your iPhone's text size, and easier watch rows

Drawings only, for Sergio to choose from. Point 1 was built afterwards: see "The iPhone's text size" in `docs/look.md`. Point 2 is not built here.

The report on what is hard to read or tap left two points that change the look:

1. **iPhone.** mTOR keeps its own text sizes whatever text size the iPhone is set to. Should its text grow with the iPhone's, up to 1.2 times?
2. **Watch.** The three rows of "What does Apple say?" are 36 points high. Anything you tap should be 44 (`docs/look.md`, reading rule 5). Should they be 44?

All numbers in the pictures are made up.

**Since then:** Sergio chose 40 for point 2 on Dec 27, 2026, and it is built. See [the watch rows at 40](#built-the-watch-rows-at-40). Point 1 is not built.

## The two questions

| Point | Question | Advice |
| --- | --- | --- |
| 1 | Should mTOR's text follow your iPhone's text size, up to 1.2 times? | Yes, with the three fixes under "What a build must do" |
| 2 | How high should the three watch rows be: 40, 44, or 36 as now? | 40. At 44 the Sleep row is cut on your watch |

## Point 1: the iPhone at 1.2 times

Each picture is the real page, opened on made-up data at 390 points wide. Left is now. Right is the same screen with every text size times 1.2.

| Size now | At 1.2 times | Used for |
| --- | --- | --- |
| 12 | 14.4 | tab names |
| 14 | 16.8 | units, chips, chart axes |
| 16 | 19.2 | running text, row names, fields, buttons |
| 20 | 24 | card titles, the number at the end of a row |
| 28 | 33.6 | sheet titles |
| 40 | 48 | screen title, the hero number |

The marks on the right picture: coral is a break, sun is a text that takes more lines, and = is a text that keeps its size. The dashed line is the foot of the first screen, before you scroll. The tab bar covers the last 66 points above it.

### Today

![Today, now and at 1.2 times](01-today.png)

- **Better:** every word is larger: second lines go from 16 to 19.2, units and chips from 14 to 16.8, tab names from 12 to 14.4.
- **Worse:** "Breathing rate" breaks inside the word, as "Breathin" and "g rate". The Strength training row takes four lines where it took two. The second line of Kitchen day, "Planned, 5 sets", takes two lines where it took one. "Health today, against usual" takes two lines. The name "Heart rate variability" takes three lines where it took two, so its card is taller. The Health cards start under the first screen: their heading moves from 735 to 858 points down. The screen is 13% longer, 1,618 points against 1,433. The two lines under the bars, "7:42 of 8:00" and "aim 11.5–14.5", come to 14 points from the edge of the cell, where they had 24. That is close to its dotted membrane.
- **Keeps its size:** 84, 72 and 12.6, the numbers inside the three drawings. They grow with their drawing, not with the text.
- **Advice:** let it grow. Fix the word break first: a card's name should break between words only.

### Foods

![Foods, now and at 1.2 times](02-foods.png)

- **Better:** every word is larger. Nothing breaks and nothing is cut.
- **Worse:** three rows take one more line: "Chicken and rice" under Lunch, "Usually beef and pasta", and "Ground beef 90/10, cooked". "Fits what is left" moves from 852 to 974 points down. The screen is 12% longer.
- **Advice:** let it grow as it is. This screen needs no fix.

### Train, with a set being logged

![Train, now and at 1.2 times](03-train.png)

- **Better:** the set's numbers and names are larger. The fields keep their height, 48 and 56, and the typed weight still fits.
- **Worse:** the four buttons of the rest timer break onto two lines each: "−15 s", "+15 s", "Skip rest" and "Go to next". The rest timer grows from 118 to 130 points high, so it covers more of the list. The fields are 5 points narrower, since "lb" and "reps" beside them grew. The screen is 5% longer.
- **Advice:** let it grow, but keep the rest timer's four buttons at 16. They fit on one line only at that size.

### Settings

![Settings, now and at 1.2 times](04-settings.png)

- **Better:** every word is larger. Nothing breaks and nothing is cut.
- **Worse:** five rows take one more line, among them both notices under "Things to check". "Keep it safe" moves from 921 to 1,087 points down. The screen is 15% longer, the most of the four.
- **Advice:** let it grow as it is. This screen needs no fix.

### Where larger text breaks today's layout

Two places, on the four screens drawn:

1. **Today, the Health cards.** A long word in a card's name breaks in the middle. "Breathing rate" does at 1.2 times.
2. **Train, the rest timer.** Each of its four buttons takes two lines inside its pill.

Nothing runs off the screen, out of its card, or under another card. No screen scrolls sideways. The tab bar keeps its height, and its names fit at 14.4.

### What must not grow

- **The numbers inside the drawings:** Sleep, ATP and Load on Today. They are part of the drawing and already keep their size.
- **The rest timer's four buttons.** They stay at 16, or the timer needs a new layout of two rows.
- **Nothing past 1.2 times.** That is the largest the report advises, and these pictures show the layout only up to there.

### What a build must do

1. Read the iPhone's text size and scale the six sizes by it, up to 1.2 times.
2. Break a Health card's name between words only.
3. Keep the rest timer's four buttons at 16.

It changes one rule of `docs/look.md`: the six sizes become six sizes times the iPhone's setting. At the iPhone's usual setting nothing changes.

**My advice: yes.** At 1.2 times the layout holds on all four screens but for those two places, and both have a small fix. The cost is length: each screen is 5 to 15% longer, and more rows take two lines.

## Point 2: the watch rows at 44

Each screen is drawn on a Mac by the app's own view, with no simulator and no watch. The row height and the state it starts in are set in a temporary copy of the view. No Swift file of the app changed. Light is above and Black below. The state is a log with two words set, on the first log of a day.

Three heights are drawn: 36 as now, 44, and 40 in between. I added 40 because 44 does not fit on your watch.

### The largest watch

![The watch screen on the largest watch, rows 36, 44 and 40 high](05-watch-largest.png)

This is your watch, 211 by 257 points. It is the only size mTOR is laid out for (`docs/watch-look.md`, "Screen size").

- **Now, 36:** all three rows show whole, with the score and Save. A row and the gap under it take 39 points, under the 44 of the rule.
- **After, 44. Better:** each row meets the 44 rule. **Worse:** the Sleep row is cut. 22 of its 44 points show, and its words are half under the fade above Save. You must swipe to read or set Sleep. The crown sets the score on this screen, so it does not scroll the list. After each word you pick, the list is back at its top.
- **Between, 40. Better:** each row is 4 points higher, and a row with its gap takes 43. All three rows can be read with no swipe. **Worse:** it is still under 44. The lower 10 points of the Sleep row fade out above Save.
- **Advice: 40.** The screen was made so that the score, the three rows and Save show at once. 44 gives that up, and 40 keeps it.

Three rows of 44 need 187 points with the score box. The room above Save's fade is 165, so 22 are missing. I found no way to free them without making the score box or Save smaller.

### The smallest watch

![The watch screen on the smallest watch, rows 36, 44 and 40 high](06-watch-smallest.png)

A 40 mm watch, 162 by 197 points. mTOR is not laid out for it, and the picture shows why.

- **Now, 36:** only Fitness shows whole. The words of Vitals are cut, and Sleep is under Save. The rows are too narrow for their words: the view cuts both, to "Fitne…" and "Stea…", and "Apple says" to "Appl…".
- **After, 44. Better:** the one row that shows is easier to tap. **Worse:** the words of Vitals are hidden, so nothing says there are more rows but the fade.
- **Between, 40:** 13 of Vitals' 40 points show, and its words are hidden, as at 44.
- **Advice:** this size needs its own layout whatever the row height. Do not choose the height by this picture. Choose by your watch.

## How the pictures were made

- `source/draw.cjs` draws all six: `node docs/text-size/source/draw.cjs`, with Playwright 1.66.1 and its Chromium. `source/small.py` then brings them to 256 colours.
- **iPhone:** the script opens the app's own page on the made-up phone of `test/browser`. For the right picture it sets the page's six size tokens to 1.2 times, on the open page only. It then compares every text of the two and draws the marks. The checks are those of the browser tests, plus a word that breaks in the middle and a button whose words take two lines.
- **Watch:** `source/watch.sh` compiles the watch screen's own Swift file for the Mac and draws it, as `docs/widgets/source/render.sh` does for the widgets. `draw.cjs` runs it and lays the screens out. The script copies the view to a temporary folder and changes the copy only: the row height, and the state it starts in, a log of 7 with two words. `source/watch.swift` stands in for what a Mac does not have: the crown, the scrolling of the list, which is drawn at rest at its top, and the stored data, which is empty. The time at the top right is drawn in place of the system's.
- **Checked:** the words under each watch screen come from the sizes in the code. I measured the pictures against them: Save's top is at 203 and 143 points, the rows are where the sizes put them, and the last row's words are whole, cut or hidden as the words say.

## What is not known

- Only these four screens were drawn at 1.2 times. The sheets, Progress, focus mode and the pages opened from Today were not.
- The pictures are from Chromium at 390 points wide. The iPhone app uses WebKit, where a line may break one word sooner or later.
- The watch pictures are the app's own view on a Mac, not on a watch. They show the list before a swipe. How it scrolls, and the system's own parts, need the watch simulator before a build is merged.
- The report this follows was not at hand here. The 1.2 times and the 36 and 44 come from the task's brief.

## Built: the watch rows at 40

The app's own screen in the watchOS 27.2 simulator, with made-up data, at 36 and at 40. Only the three rows changed.

![Apple Watch Ultra 4, rows 36 and 40 high](built/watch-largest.png)

- **Your watch:** all three rows can be read as the screen opens. The lower edge of the Sleep row fades out above Save.

![Apple Watch SE 3, 40 mm, rows 36 and 40 high](built/watch-smallest.png)

- **The smallest watch:** as the screen opens, only Fitness can be read. After a short swipe, all three rows can. Some words are cut short, as at 36. mTOR is not laid out for this size.
