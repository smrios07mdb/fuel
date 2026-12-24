# mTOR

One phone app for eating and training. It is a single-page web app with no account and no server.

Open [the site](https://smrios07mdb.github.io/fuel/) in Safari on iPhone, then tap Share, then Add to Home Screen. Use the Home Screen icon from then on. Safari and the icon can keep separate data.

## What it does

- **Today:** calories and protein left, today's workout and your weight. Days you train can have their own targets.
- **Logging food:** start on Today. Add saved foods, meals or a USDA result, or paste lines.
- **Foods:** add and edit your saved ingredients, recipes and meals. You can search USDA for new ingredients there.
- **Train:** log each set of your program, with targets from last time, warm-ups and a rest timer.
- **Progress:** the week at a glance, and charts for weight, food and lifts.
- **Body** (iPhone app only): Sleep, Ready and Load from Apple Health, each reading against your usual. A week view shows Ready and Load over time, and which habits help or hurt. Turn it on in Settings, Apple Health.

It opens with no network after the first visit. Only the USDA food search needs one.

## Where your data lives

Your log stays on the phone, in the browser's storage for this site. mTOR does not upload or sync it. A USDA search sends the words you search for.

mTOR keeps snapshots on the phone for the last 7 days you used it. Clearing Safari data or deleting the app removes the log and the snapshots. Only a backup file survives that.

This repository holds no training program and nobody's log. The tests use made-up data.

## iPhone and Watch apps

The `apple/` folder holds an iPhone app, a watch app and a watch face part. The iPhone app shows the same mTOR page as the web app and keeps its data in a file on the phone. The watch app logs food, weight and workouts. The watch face part shows the calories left today, and its rectangular shape also shows protein left.

The iPhone app starts with no data. In the web app, tap **Back up now**. Then tap **Import backup** in the iPhone app. After that, log in one of them only, because they do not sync.

The iPhone app has the same name and icon as the web app on your Home Screen.

You need a Mac with Xcode, XcodeGen (`brew install xcodegen`), an iPhone on iOS 18 or later and an Apple Watch on watchOS 11 or later.

### Set up once

1. In Xcode, open Settings > Accounts and add your Apple ID. A free one is enough. Then click **Manage Certificates**. If no Apple Development certificate is listed, click **+** and add one.
2. Create the file `~/.config/fuel/signing.xcconfig` with this line, using your team id:

   ```
   DEVELOPMENT_TEAM = YOUR_TEAM_ID
   ```

   To find the id, run `bash apple/install.sh` once. It prints the command.
3. Connect the iPhone to the Mac with a cable, unlock it and tap **Trust**.
4. On the iPhone, open Settings > Privacy & Security > Developer Mode and turn it on. The iPhone restarts, then asks you to confirm.
5. On the watch, open Settings > Privacy & Security > Developer Mode and turn it on. The watch restarts, then asks you to confirm.

Developer Mode shows up only after the device has been connected to a Mac with Xcode. If it is missing, open Xcode > Window > Devices and Simulators and wait there.

### Install

1. Keep the iPhone and the watch unlocked, near each other and near the Mac.
2. Run `bash apple/install.sh`. It builds the apps and installs them on both. Run it again to update.
3. If the iPhone will not open the app, open Settings > General > VPN & Device Management. Tap your developer account, then **Trust**.

With a free Apple ID, the apps stop opening after 7 days. Run the command again to renew them.

## Load a training program

mTOR ships with no program. A program is one file for one block of training. [docs/training-data.md](docs/training-data.md) describes its format.

1. Put the program file on the phone, for example in the Files app.
2. In mTOR, tap the gear on Today, then Training program.
3. Tap **Load program file** and choose it.

The first program you load becomes the current block. To change blocks, tap **Use this block**. Loading a block again updates its program and keeps your sets.

## Back up

1. Tap the gear on Today, then Backup.
2. Tap **Back up now**.
3. In the share sheet, choose Save to Files, then iCloud Drive.

The one file holds your food, weight and training, including your programs. Keep it private.

To restore it, or to move to another phone, open Backup and tap **Import backup**. mTOR shows the counts before and after, and asks before it replaces anything.

## Updates and the way back

Every merge to main goes to [the site](https://smrios07mdb.github.io/fuel/) once the tests pass. The address and your data stay the same. The phone fetches an update the first time you open mTOR after it, and shows it the next time. To see that it arrived, open Settings and look for the version and its date at the bottom.

The first time an update opens, mTOR keeps a copy of your data as it was before. To bring it back, open Settings and tap **Data from before this update**. It keeps the last 5 of these copies.

To put the version from before an update back on the site:

1. In Settings, read the version, such as 71. On GitHub, open [Actions, Way back](https://github.com/smrios07mdb/fuel/actions/workflows/way-back.yml) and tap **Run workflow**.
2. Type `before-version-` and that number, such as `before-version-71`, and tap **Run workflow**. When it is done, open mTOR twice.

Your data is not changed by this. The next merge to main publishes main again, so fix or undo the bad change first. [All tags](https://github.com/smrios07mdb/fuel/tags) lists every version you can put back.

## Bring in old data

mTOR can read backups from the older workout trackers and from older versions of this app, also those made when it was called Fuel. Load each block's program first. Then open Settings, Bring in old data, and choose the backups together. Keep your own copies too: an mTOR backup does not include those original files.
