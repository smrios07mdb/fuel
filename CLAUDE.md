# mTOR

The app is called mTOR. Fuel is its old name; the repo and the site address keep it.

The second score is shown as "ATP"; "Ready" in older briefs and pictures means ATP. The code and the data keep `ready`.

## How it fits

Read `docs/ARCHITECTURE.md` first: the parts, where data lives, publishing and failures.

- Training data and the backup file: `docs/training-data.md`. Phone and watch: `docs/watch-sync.md`. The look: `docs/look.md`.

## `index.html`

It is very large. Search it; do not read it whole. CSS comes first, its colour and size tokens at the top (`docs/look.md`). Each part of the script starts with `/* ---------- name ---------- */`:

| Name | Holds |
| --- | --- |
| helpers | constants, dates, numbers |
| state | `seed` (what a fresh install starts with; `docs/ARCHITECTURE.md` names what is added later), `load`, `save`, unreadable data, midnight |
| domain | day totals, targets, burn, Apple Health, pasted lines, snapshots, file checks, programs, replace and undo |
| the backup file, the daily copy in iCloud Drive | what their names say |
| old data | old backups; also what fits today, recipes, goal weight, week summary |
| the watch | adding the watch's entries, making the pack |
| views | `render`, Foods |
| progress, training progress, today | those screens |
| train, targets, warm-ups, rest | the training rules |
| the Train screen | Train, and also Settings (`vSettings`) |
| sheets | editors and pickers, `usdaSearch` |
| actions | what each tap does (`A`) |

## Rules for a change

- A new food or training rule goes in the page, never in Swift. The watch is sent the answer in the pack (`makePack`). The body scores are an exception: they are in `apple/FuelCore` (`docs/body.md`). So are three rules the watch applies itself: which daily target applies, the order of sets in a superset, and when a rest starts. A change to one of those must be made in the page and in FuelCore (`docs/ARCHITECTURE.md`).
- Do not number or rename the cache in `sw.js`. `.github/workflows/site.sh` puts the commit in `'fuel-local'` at publish, and publishing stops if that line differs.
- A new file the page needs goes in `SHELL` in `sw.js`, and in `FILES` in `site.sh` unless it is in `fonts/`. For the iPhone app, add it in `apple/project.yml` and `apple/Phone/PageFiles.swift` too.
- The repo is public. Every example, test and picture uses made-up data, never a real program, log or health reading.

## Commands

- Test: `node --test test/app.test.mjs test/site.test.mjs` (Node 24, as in CI; nothing to install). CI runs it on pull requests, unless only text no test reads changed, on every push to main, and nightly.
- A push to main runs this test and the browser test. If both pass, it publishes the site (`.github/workflows/publish.yml`).
- Browser test: `cd test/browser && npm ci && npx playwright install webkit && npm test`. Opens the app in WebKit on made-up data; CI runs it on pull requests, unless only text it does not read changed, on every push to main, and nightly. The app itself stays one `index.html` with no build step.

## iPhone and Watch apps (`apple/`)

- Install on the iPhone and watch: `bash apple/install.sh`. The team id is in `~/.config/fuel/signing.xcconfig`; never commit it.
- A push to main that changes the apps also sends them to TestFlight (`.github/workflows/testflight.yml`). Its first comment holds the rules for secrets.
- Before that upload, `apple.yml` opens both Release apps on a made-up year of data, over the last version sent (`test/apple/open.mjs`). The Xcode version is only in `.github/actions/xcode/action.yml`.
- Why the live ATP is high or low: `node apple/why-atp.mjs` reads it from the paired iPhone, also a locked one. It prints real health data: never put that in a log, a pull request or the repo.
- Shared logic goes in `apple/FuelCore`, which imports Foundation only. Test: `swift test --package-path apple/FuelCore`.
- Install script test: `bash apple/install_test.sh`.
- Build: `xcodegen generate --spec apple/project.yml`, then build scheme `Fuel` or `FuelWatch` in `apple/Fuel.xcodeproj` with `CODE_SIGNING_ALLOWED=NO`. `.github/workflows/apple.yml` has the full commands.
- A worker does not boot an iPhone or watch simulator unless its task message says the Mac is free for it. Build without running, and use `swift test` on FuelCore, the node tests and the browser tests. List anything that still needs a simulator in the pull request as not tested. Once the Daedalus task "Put heavy jobs on the Mac in one line, at low priority" is live, simulator runs go through that line instead.
- `apple/project.yml` is the project. Never commit the `.xcodeproj`. New files in `Phone`, `PhoneWidget`, `Watch` and `Widget` are picked up by themselves.
- Info.plist keys and entitlements are in `apple/Config`, not in `project.yml`.
- Watch and phone sync follows `docs/watch-sync.md`. Change that file first when a rule changes.
- Before you rename anything, read "Names that never change" in `docs/watch-sync.md`: a changed one leaves the saved data behind.
- The repository is public, so workflows run on GitHub's runners, never a self-hosted one.
