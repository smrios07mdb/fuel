# mTOR

The app is called mTOR. Fuel is its old name; the repo and the site address keep it.

The second score is shown as "ATP"; "Ready" in older briefs and pictures means ATP. The code and the data keep `ready`.

## How it fits

Read `docs/ARCHITECTURE.md` first: the parts, where data lives, publishing and failures.

- Training data and the backup file: `docs/training-data.md`. Phone and watch: `docs/watch-sync.md`. The look: `docs/look.md`.

## The page: `index.html` and `page/`

`index.html` holds the policy, the tab bar and the version, and loads the files of `page/`. They are plain scripts and styles that share one set of names, with no build step. Search them; do not read them whole. Each part of a script starts with `/* ---------- name ---------- */`.

| File, in the order they load | Holds |
| --- | --- |
| `page/style.css` | colour and size tokens (`docs/look.md`), the parts all screens share, Foods |
| `page/train.css` | Train, focus mode, the rest timer |
| `page/today.css` | Today, the pages opened from it, ATP opened, the week view |
| `page/style-last.css` | sheets, messages, Progress, the biology look, wide screens. Its rules go over the ones before |
| `page/data.js` | constants, dates, `seed`, `load`, `save`, day totals, targets, burn, Apple Health, the watch's entries and the pack |
| `page/foods.js` | Foods, the plus sheet, food editors and pickers, `usdaSearch`, pasted lines, recipes, weight |
| `page/tor-moves.js` | Tor's drawings of the exercises, and which name finds which, all inside `TOR_MOVES` |
| `page/train.js` | training targets, warm-ups, rest, the Train screen and its sheets |
| `page/today.js` | Today, its drawings, ATP opened, the week view |
| `page/readings.js` | the pages opened from Today: a health reading, Load, a workout, Sleep |
| `page/age.js` | Body age: its row on Today and its page |
| `page/progress.js` | Progress, its charts, the week, goal weight, training progress |
| `page/settings.js` | Settings, goals and targets, snapshots, the backup file, the iCloud copy, programs, old data, replace |
| `page/app.js` | `render`, and the buttons, notices, charts and sheets all screens share; then the start |

- What a tap does (`A`) is in the file of its screen, under "actions". A name is used in one file only.
- A script may use names from any file once the app runs. While it loads, only from the files before it.
- Keep a file under 1,500 lines. A test checks it.

## Rules for a change

- A new food or training rule goes in the page, never in Swift. The watch is sent the answer in the pack (`makePack`). The body scores are an exception: they are in `apple/FuelCore` (`docs/body.md`). So are three rules the watch applies itself: which daily target applies, the order of sets in a superset, and when a rest starts. A change to one of those must be made in the page and in FuelCore (`docs/ARCHITECTURE.md`).
- Do not number or rename the cache in `sw.js`. `.github/workflows/site.sh` puts the commit in `'fuel-local'` and the fingerprint of each file in `PRINTS` at publish, and publishing stops if either line differs.
- A new file the page needs goes in `SHELL` in `sw.js`. A script or style goes in `page/` and is loaded by `index.html`; the site and the iPhone app take that folder and `fonts/` whole. A file anywhere else also goes in `FILES` in `site.sh`, `apple/project.yml` and `apple/Phone/PageFiles.swift`.
- The repo is public. Every example, test and picture uses made-up data, never a real program, log or health reading.

## Commands

- Test: `node --test test/*.test.mjs` (Node 24, as in CI; nothing to install). CI runs it on pull requests, unless only text no test reads changed, on every push to main, and nightly.
- Add a test to the file of its page script (`test/foods.test.mjs` for `page/foods.js`; `app.js` and the start are `start-up`). What two files share is in `test/helpers.mjs`.
- A push to main runs this test and the browser test. If both pass, it publishes the site (`.github/workflows/publish.yml`).
- Browser test: `cd test/browser && npm ci && npx playwright install webkit && npm test`. Opens the app in WebKit on made-up data; CI runs it on pull requests, unless only text it does not read changed, on every push to main, and nightly. The app itself has no build step.

## iPhone and Watch apps (`apple/`)

- Install on the iPhone and watch: `bash apple/install.sh`. The team id is in `~/.config/fuel/signing.xcconfig`; never commit it.
- Changes to the apps on main go to TestFlight (`.github/workflows/testflight.yml`) at most every 3 hours, in one build for all merged since the last. `testflight-due.mjs` has the rule. A run by hand starts at once. The first comment of `testflight.yml` holds the rules for secrets.
- Before that upload, `apple.yml` opens both Release apps on a made-up year of data, over the last version sent (`test/apple/open.mjs`). The Xcode version is only in `.github/actions/xcode/action.yml`.
- On a pull request, `apple.yml` runs only the parts its changes can break. `.github/workflows/apple-parts.mjs` has the list with the reasons: add a line there for a new kind of file. Before TestFlight and nightly, everything runs.
- Why the live ATP is high or low: `node apple/why-atp.mjs` reads it from the paired iPhone, also a locked one. It prints real health data: never put that in a log, a pull request or the repo.
- Shared logic goes in `apple/FuelCore`, which imports Foundation only. `PictureWords` beside it reads the text on a picture with Vision, for the iPhone app only. Test: `swift test --package-path apple/FuelCore`.
- Install script test: `bash apple/install_test.sh`.
- The double tap on the iPhone's back: `node test/apple/double-tap.mjs` hands a made-up picture to the app in a simulator.
- Build: `xcodegen generate --spec apple/project.yml`, then build scheme `Fuel` or `FuelWatch` in `apple/Fuel.xcodeproj` with `CODE_SIGNING_ALLOWED=NO`. `.github/workflows/apple.yml` has the full commands.
- A worker does not boot an iPhone or watch simulator unless its task message says the Mac is free for it. Build without running, and use `swift test` on FuelCore, the node tests and the browser tests. List anything that still needs a simulator in the pull request as not tested. Once the Daedalus task "Put heavy jobs on the Mac in one line, at low priority" is live, simulator runs go through that line instead.
- `apple/project.yml` is the project. Never commit the `.xcodeproj`. New files in `Phone`, `PhoneWidget`, `Watch` and `Widget` are picked up by themselves.
- Info.plist keys and entitlements are in `apple/Config`, not in `project.yml`.
- Watch and phone sync follows `docs/watch-sync.md`. Change that file first when a rule changes.
- Before you rename anything, read "Names that never change" in `docs/watch-sync.md`: a changed one leaves the saved data behind.
- The repository is public, so workflows run on GitHub's runners, never a self-hosted one.
