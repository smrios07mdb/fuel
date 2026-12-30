# A drawing for each kind of workout

Drawings, Dec 30, 2026. Nothing here is built. All numbers are made up.

Sergio asked on Dec 30, 2026, on the workout rows of My day: "Can we create icons for all the ones I normally do? Or keep the same icon?" The answer is one drawing for each kind.

## 1. The set

![All 17 drawings, in light and dark](01-all-icons.png)

Each drawing is shown large and at its real size: the 44 point square of a row on the iPhone, and a 32 point square on the watch.

| Number | Kind | Drawing | Ground |
| --- | --- | --- | --- |
| 1 | Jump rope | a rope with two handles | yellow |
| 2 | Weights | a dumbbell | lilac |
| 3 | Run | a running shoe | yellow |
| 4 | Walk | a walker | aqua |
| 5 | Bike | a bicycle | aqua |
| 6 | Swim | a swimmer over two waves | aqua |
| 7 | Rowing | two crossed oars | aqua |
| 8 | Elliptical | the machine | yellow |
| 9 | Stairs | steps and an arrow up | yellow |
| 10 | HIIT | a stopwatch with a bolt | yellow |
| 11 | Core | a plank | lilac |
| 12 | Yoga or stretching | a lotus | pink |
| 13 | Boxing | a glove | lilac |
| 14 | Tennis or padel | a racket and a ball | pink |
| 15 | Soccer | a ball | pink |
| 16 | Hike | two peaks and a sun | aqua |
| 17 | Any other workout | a pulse in a circle | pink |

## 2. The rules they follow

- The look's own shape (`docs/look.md`): a 2 point ink outline, flat colour, a rounded square with an ink border.
- No letters, no Apple symbols, no emoji.
- Every drawing has its own shape, so none is told apart by colour alone.
- Four grounds, one for each family: yellow `#FFC736` for fast cardio, lilac `#B5A1FF` for strength, aqua `#3DDBCB` for water and outdoors, pink `#FF9BDD` for sport, yoga and the rest.
- None of the four is Tor's lime, Sleep's blue, or the orange and red that mean medium and bad.
- Inside a drawing: white, and violet or yellow for one small part.
- A workout done in mTOR keeps its lime square, which says it was done here.

The four grounds are colours the look has already. Here they sort the kinds into families and carry no other meaning. `docs/look.md` gets that line when the set is built.

## 3. My day with three workouts

![My day with three workouts](02-my-day.png)

The page's own code drew this card, with the new drawings put in. The times and Loads are made up.

## What each screen shows

- iPhone: the 44 point square at the start of each workout row in My day, and at the top of the workout's own page.
- iPad and computer: the same square and row. The website has no Today, so it shows none.
- Apple Watch: the same drawing in a 32 point square, where a workout shows.

## Source

`source/icons.mjs` holds the drawings. `source/sheet.mjs` draws picture 1 and `source/myday.mjs` draws picture 2, with Playwright's Chromium:

```
PLAYWRIGHT=<a folder with node_modules/playwright-core> node source/sheet.mjs <this repo> 01-all-icons.png
PLAYWRIGHT=<the same> node source/myday.mjs <this repo> 02-my-day.png
```

Picture 2 needs the names of kinds in `page/today.js`.
