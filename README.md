# Fuel

One phone app for eating and training. It is a single-page web app with no account and no server.

Open [the site](https://smrios07mdb.github.io/fuel/) in Safari on iPhone, then tap Share, then Add to Home Screen. Use the Home Screen icon from then on. Safari and the icon can keep separate data.

## What it does

- **Today:** calories and protein left, today's workout and your weight. Days you train can have their own targets.
- **Logging food:** start on Today. Add saved foods, meals or a USDA result, or paste lines.
- **Foods:** add and edit your saved ingredients, recipes and meals. You can search USDA for new ingredients there.
- **Train:** log each set of your program, with targets from last time, warm-ups and a rest timer.
- **Progress:** the week at a glance, and charts for weight, food and lifts.

It opens with no network after the first visit. Only the USDA food search needs one.

## Where your data lives

Your log stays on the phone, in the browser's storage for this site. Fuel does not upload or sync it. A USDA search sends the words you search for.

Fuel keeps snapshots on the phone for the last 7 days you used it. Clearing Safari data or deleting the app removes the log and the snapshots. Only a backup file survives that.

This repository holds no training program and nobody's log. The tests use made-up data.

## Load a training program

Fuel ships with no program. A program is one file for one block of training. [docs/training-data.md](docs/training-data.md) describes its format.

1. Put the program file on the phone, for example in the Files app.
2. In Fuel, tap the gear on Today, then Training program.
3. Tap **Load program file** and choose it.

The first program you load becomes the current block. To change blocks, tap **Use this block**. Loading a block again updates its program and keeps your sets.

## Back up

1. Tap the gear on Today, then Backup.
2. Tap **Back up now**.
3. In the share sheet, choose Save to Files, then iCloud Drive.

The one file holds your food, weight and training, including your programs. Keep it private.

To restore it, or to move to another phone, open Backup and tap **Import backup**. Fuel shows the counts before and after, and asks before it replaces anything.

## Bring in old data

Fuel can read backups from the older workout trackers and from older Fuel versions. Load each block's program first. Then open Settings, Bring in old data, and choose the backups together. Keep your own copies too: a Fuel backup does not include those original files.
