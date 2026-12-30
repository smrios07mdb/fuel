# A drawing for each kind of workout

Drawings, Dec 30, 2026. Set B of round two is built. All numbers are made up.

Sergio asked on Dec 30, 2026, on the workout rows of My day: "Can we create icons for all the ones I normally do? Or keep the same icon?" The answer is one drawing for each kind.

## What is built

**Sergio picked B on Dec 30, 2026**, after seeing both sets: Tor with the biology props, on all 17. He was told that some small props blur on the watch, and said they may be bolder and simpler there, as the same drawing. Tor is his original flat lime, with no Candy finish.

![The 17 as the page draws them](06-built-on-the-page.png)

The page drew this picture. The last two squares are the white one of a workout not done yet, and the general drawing that a kind with no drawing of its own gets.

- **iPhone, iPad and computer:** the 44 point square at the start of each workout's row in My day, at the top of the workout's page, and on a workout's row in "What moved it". The website has no Today, so it shows none.
- **Which drawing:** `KIND_ICONS` in `page/today.js` is the one place that says it. Every kind the app can name has one of the 17. A racket sport has the racket, a martial art the glove, Pilates and stretching the yoga pose. All others have Tor flexing.
- **A workout done in mTOR** has Tor lifting on lilac. Its lime square is gone: Tor is lime. Its row still has the program day's name and its sets.
- **A workout planned and not done yet** has Tor lifting on white, with its "Not done yet" chip.
- **Apple Watch:** the watch shows a workout in one place, when a lifting session done on it ends. So it has the one drawing, Tor lifting, beside the workout's name on "End workout?" and on "Done".

![Tor lifting on the watch](07-built-on-the-watch.png)

On the watch the drawing fills a 24 point square, the height of the name's line, so both screens keep their height. Tor is as large there as in the 32 point square of the sheets, which had a margin round him. The lines are a little bolder and each mitochondrion has one fold. The picture shows it at 24, at 32 and large.

`docs/look.md`, "Workout drawings", has the rule.

## Round two: Tor does each workout

Sergio, Dec 30, 2026, on round one: "can they be more biology related to fit the theme? Can it be tor doing them maybe?" So Tor does each of the 17, in two versions. He picks from the pictures before anything is built.

Tor is as settled in `docs/three-cells.md`: the app's lime, flat, with ink arms and round fists. The first sheets drew him in the Candy finish. Sergio dropped Candy on Dec 30, 2026, so the pictures here were drawn again without it. Here he also has legs and feet, drawn the same way. His face is two eyes and a smile.

### A: Tor doing each workout

![A: Tor doing each workout](03-tor-a.png)

### B: Tor with props from biology

![B: Tor with props from biology](04-tor-b.png)

The poses are the same in both. This is what differs:

| Number | Kind | A | B |
| --- | --- | --- | --- |
| 1 | Jump rope | a rope | a rope of DNA |
| 2 | Weights | a bar with two plates | the plates are mitochondria |
| 3 | Run | a dotted ground | he runs on a strand of DNA |
| 4 | Walk | a stroll | he walks a small mitochondrion on a lead |
| 5 | Bike | two wheels | the wheels are cells with a nucleus |
| 6 | Swim | kicking feet | a flagellum, and bubbles |
| 7 | Rowing | a boat | the boat is a mitochondrion |
| 8 | Elliptical | a dashed loop under the pedals | the loop is a ring of DNA |
| 9 | Stairs | white steps | the steps are base pairs on a strand |
| 10 | HIIT | a star jump | a star jump with bolts of energy |
| 11 | Core | a plank on a mat | the mat is a muscle fibre |
| 12 | Yoga or stretching | cross-legged on a mat | a dotted membrane round him |
| 13 | Boxing | two gloves | he punches a virus |
| 14 | Tennis or padel | a racket and a ball | the ball is a cell |
| 15 | Soccer | a ball | the ball is a cell |
| 16 | Hike | a peak with a flag | the peaks are a pulse |
| 17 | Any other workout | he flexes | he flexes over a pulse |

### My day with three workouts, in A and in B

![My day in A and in B](05-my-day-tor.png)

The page's own code drew both cards. The times and Loads are made up.

### What to weigh

- The grounds are those of round one. Lime reads on all four, as Tor's ink line parts him from the ground.
- Tor takes about half of the square, so each prop is smaller than in round one. At 44 points every kind can be told apart. At 32 points on the watch the poses with a large prop still read, such as Weights, Bike, Swim and Stairs. Run, Walk, HIIT and Soccer are close to each other there.
- B's props add detail. At 32 points the DNA and the mitochondria are a texture more than a shape.
- A workout done in mTOR has a lime square today. Tor is lime, so that square needs another sign when this is built.

## Round one: a thing for each kind

Drawn first, with no Tor. Kept to compare.

### The set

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

### The rules they follow

- The look's own shape (`docs/look.md`): a 2 point ink outline, flat colour, a rounded square with an ink border.
- No letters, no Apple symbols, no emoji.
- Every drawing has its own shape, so none is told apart by colour alone.
- Four grounds, one for each family: yellow `#FFC736` for fast cardio, lilac `#B5A1FF` for strength, aqua `#3DDBCB` for water and outdoors, pink `#FF9BDD` for sport, yoga and the rest.
- None of the four is Tor's lime, Sleep's blue, or the orange and red that mean medium and bad.
- Inside a drawing: white, and violet or yellow for one small part.
- A workout done in mTOR keeps its lime square, which says it was done here.

The four grounds are colours the look has already. Here they sort the kinds into families and carry no other meaning. `docs/look.md` gets that line when the set is built.

### My day with three workouts

![My day with three workouts](02-my-day.png)

The page's own code drew this card, with the new drawings put in. The times and Loads are made up.

## Source

Round two: `source/tor.mjs` holds Tor and the 17 poses, `source/tor-sheet.mjs` draws pictures 3 and 4, and `source/tor-myday.mjs` draws each half of picture 5. Both take `A` or `B` before the name of the picture.

Round one: `source/icons.mjs` holds the drawings. `source/sheet.mjs` draws picture 1 and `source/myday.mjs` draws picture 2, with Playwright's Chromium:

```
PLAYWRIGHT=<a folder with node_modules/playwright-core> node source/sheet.mjs <this repo> 01-all-icons.png
PLAYWRIGHT=<the same> node source/myday.mjs <this repo> 02-my-day.png
```

Pictures 2 and 5 need the names of kinds in `page/today.js`.
