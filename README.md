# mTOR

One phone app for eating and training. It is a single-page web app with no account and no server.

Open [the site](https://smrios07mdb.github.io/fuel/) in Safari on iPhone, then tap Share, then Add to Home Screen. Use the Home Screen icon from then on. Safari and the icon can keep separate data.

## What it does

- **Today** (iPhone app only): Sleep, ATP (how recovered you are) and Load from Apple Health, one thing to do next, your day and six readings against your usual. A week view shows ATP and Load over time, and which habits help or hurt.
- **Logging food:** start on Foods or the plus button. Foods shows calories and protein left, and days you train can have their own targets. Add saved foods, meals or a USDA result, or paste lines.
- **Foods:** add and edit your saved ingredients, recipes and meals. You can search USDA for new ingredients there.
- **Train:** log each set of your program, with targets from last time, warm-ups and a rest timer.
- **Progress:** one page with this week, sets per muscle, and a line each for weight, food, ATP and a lift. A tap opens the full chart.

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

1. Join the [Apple Developer Program](https://developer.apple.com/programs/), which is paid. In Xcode, open Settings > Accounts and add that Apple ID. Then click **Manage Certificates**. If no Apple Development certificate is listed, click **+** and add one.
2. Create the file `~/.config/fuel/signing.xcconfig` with this line, using the id of your paid team. Do not use a free team, which Xcode marks as one:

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

Apps installed this way last a year. Run the command again before then to renew them. Keep the same team, because another one cannot update the installed app.

### Updates by TestFlight

With a paid Apple Developer Program account, merged changes to the apps go to TestFlight once the tests pass, at most every 3 hours. The iPhone and the watch then update by themselves, and the Mac is not needed. Until the steps below are done, the [TestFlight workflow](https://github.com/smrios07mdb/fuel/actions/workflows/testflight.yml) runs the tests, sends nothing and says so.

When a build is sent:

- **After a merge** that changes the apps, if the last build started 3 hours ago or more.
- **Later**, for a merge inside those 3 hours. GitHub looks every half hour, and one build takes everything merged since the last one. If nothing in the apps changed, it starts nothing.
- **Now**, by hand: open the TestFlight workflow, tap **Run workflow** and keep `main`.

A build that fails is tried once more after 3 hours, if its changes were not sent yet. If the same apps fail twice, they wait for the next merge that changes the apps, or a run by hand. A build that you cancel, or that hangs until GitHub stops it, counts as failed. So a cancelled build comes back only if its changes were not sent yet. It then comes back once, after 3 hours: cancel that one too to stop it.

Before anything is sent, GitHub opens both finished apps in simulators. Each opens on over a year of made-up data that the last version sent has saved and used. It must run for 30 seconds, show the right Sleep, ATP and Load, and still hold all that was saved. If one crashes, nothing is sent, and the crash report is in the log of the run. If the test's own program ends before it has judged the app, the app is opened once more, with a warning in the log. To run it on a Mac: `node test/apple/open.mjs phone`, or `watch`.

A pass does not cover:

- **Signing.** The app that is opened is built again from the same code, not the signed file that Apple gets.
- **A real iPhone or watch.** A simulator runs a Mac build of the code, and a real watch runs another kind still. Memory, speed and Bluetooth differ too.
- **Reading Apple Health, and iCloud Drive.** The readings are already in the app when it opens.
- **The iPhone and watch talking to each other**, and the widgets and watch face parts.

The version of Xcode for the tests, this check and the upload is in one place: `.github/actions/xcode/action.yml`.

Do this once, on the Mac, signed in as the owner of the developer account:

1. **Back up.** In the iPhone app, tap the gear on Today, then Backup, then **Back up now**. If the app was installed under another team, iOS may refuse to update it. Then delete it, install it again and import the backup.
2. **Register the apps.** Put the paid team's id in `~/.config/fuel/signing.xcconfig` and run `bash apple/install.sh` once. Xcode then registers the four bundle ids, Health and the shared group with Apple. The team id is on [the account page](https://developer.apple.com/account), under Membership details.
3. **Create the app record.** In [App Store Connect](https://appstoreconnect.apple.com/apps), click **+**, then **New App**. Choose iOS and the bundle id `io.github.smrios07mdb.fuel`. The SKU can be `fuel`. The name must be free on the App Store, so add a word if `mTOR` is taken. The name under the icon stays mTOR.
4. **Create the group.** Open the app, then **TestFlight**. Click **+** next to Internal Testing, name the group and keep **Enable automatic distribution** on. Add yourself with **Invite Testers**.
5. **Make the key.** In App Store Connect, open Users and Access > Integrations > App Store Connect API > **Team Keys**. Request access if it asks. Generate a key with the role **App Manager**, never Admin, because this repository is public. Download the key file, which Apple offers only once. Note the key id and the issuer id on that page.
6. **Make the certificate.** In Xcode, open Settings > Accounts, choose the team and click **Manage Certificates**. Click **+**, then **Apple Distribution**. Control-click the new certificate, choose **Export Certificate**, and save it as `mtor.p12` with a password.
7. **Make four profiles.** On [the profiles page](https://developer.apple.com/account/resources/profiles/list), click **+** and choose **App Store Connect** under Distribution. Do this for each bundle id below, with the certificate from step 6, and download each profile:
   - `io.github.smrios07mdb.fuel`, saved as `phone.mobileprovision`
   - `io.github.smrios07mdb.fuel.widget`, saved as `phone-widget.mobileprovision`
   - `io.github.smrios07mdb.fuel.watchkitapp`, saved as `watch.mobileprovision`
   - `io.github.smrios07mdb.fuel.watchkitapp.widget`, saved as `widget.mobileprovision`
8. **Add the secrets.** Four are for the key and the team, and six are for signing. An App Manager key cannot sign in Apple's cloud, so the certificate and the profiles are secrets too. In the folder with the files, run these. The ones with no file ask for the value:

   ```
   export GH_REPO=smrios07mdb/fuel
   gh secret set ASC_KEY_ID
   gh secret set ASC_ISSUER_ID
   gh secret set ASC_KEY < AuthKey_YOUR_KEY_ID.p8
   gh secret set APPLE_TEAM_ID
   base64 -i mtor.p12 | gh secret set DIST_CERTIFICATE
   gh secret set DIST_CERTIFICATE_PASSWORD
   base64 -i phone.mobileprovision | gh secret set PROFILE_PHONE
   base64 -i watch.mobileprovision | gh secret set PROFILE_WATCH
   base64 -i widget.mobileprovision | gh secret set PROFILE_WIDGET
   base64 -i phone-widget.mobileprovision | gh secret set PROFILE_PHONE_WIDGET
   ```

   Then move the files out of Downloads to a safe place, never into this repository.
9. **Send the first build.** Open [the TestFlight workflow](https://github.com/smrios07mdb/fuel/actions/workflows/testflight.yml), tap **Run workflow** and keep `main`.
10. **Install TestFlight on the iPhone** from the App Store. Accept the invitation Apple sends by email, then install mTOR. On its page in TestFlight, also install the watch app.
11. **Turn on automatic updates.** On the mTOR page in TestFlight, turn on **Automatic Updates**.

To see that an update arrived, open Settings in the iPhone app. The version and build are at the bottom. The build is the number of the workflow run, such as 12. If that run was run again, it is 12.2. Build 0 was installed from the Mac.

A TestFlight build works for 90 days. Settings in the iPhone app shows the last day, as a warning in the last 14 days. A new build comes by itself:

- Every Monday the [Fresh TestFlight build workflow](https://github.com/smrios07mdb/fuel/actions/workflows/testflight-fresh.yml) looks at the last build. Once that is 45 days old, it starts the TestFlight workflow on main, which tests and sends as always. If that fails, the next Monday tries again.
- While this repository is public, GitHub turns that Monday check off after 60 days with no activity here. By then one new build has gone out. After a longer quiet stretch, open the workflow, tap **Enable workflow**, then do step 9. A private repository does not have this limit.

The certificate and the profiles last a year. After that, do steps 6 and 7 again and replace those six secrets.

If you did these steps before the iPhone widgets came, do this once more, or nothing is sent:

1. Run `bash apple/install.sh`. Xcode then registers the widgets' id and adds the shared group to the iPhone app.
2. On [the profiles page](https://developer.apple.com/account/resources/profiles/list), open the iPhone app's profile, click **Edit**, then **Save**, and download it. Its old copy does not hold the group.
3. Make the profile for `io.github.smrios07mdb.fuel.widget`, as in step 7.
4. Set `PROFILE_PHONE` and `PROFILE_PHONE_WIDGET`, as in step 8. Then run the TestFlight workflow as in step 9.

To go back to an earlier build:

1. Back up first, as in step 1. An earlier build may not read everything a newer one saved.
2. In TestFlight, open mTOR and turn off **Automatic Updates**, or the newest build comes back.
3. Tap **Previous Builds**, choose the build and tap **Install**. Builds older than 90 days are gone.
4. Check the build in Settings. Turn automatic updates on again once a fixed build is out.

## Load a training program

mTOR ships with no program. A program is one file for one block of training. [docs/training-data.md](docs/training-data.md) describes its format.

1. Put the program file on the phone, for example in the Files app.
2. In mTOR, tap the gear (on Today in the iPhone app, on Foods on the website), then Training program.
3. Tap **Load program file** and choose it.

The first program you load becomes the current block. To change blocks, tap **Use this block**. Loading a block again updates its program and keeps your sets.

## Back up

1. Tap the gear (on Today in the iPhone app, on Foods on the website), then Backup.
2. Tap **Back up now**.
3. In the share sheet, choose Save to Files, then iCloud Drive.

The one file holds your food, weight and training, including your programs. Keep it private.

To restore it, or to move to another phone, open Backup and tap **Import backup**. mTOR shows the counts before and after, and asks before it replaces anything.

### New iPhone or new watch

1. If you still have the old iPhone, open mTOR on it and on the watch. Wait until Settings on the watch shows none waiting, then tap **Back up now**.
2. Set up the new iPhone with the same Apple Account and install mTOR from TestFlight. If the watch is still paired to a lost phone, Apple has you erase it.
3. Before you log anything, open Settings, Backup, **Import backup**, and pick the newest file in iCloud Drive, mTOR. Do this also if some data is already there, but only if the file is newer.
4. Connect Apple Health again, then open mTOR on the watch.
5. Check the last day and add what is missing. If a meal is then in Apple Health twice, delete the old one there.

### The daily copy in iCloud Drive

The iPhone app also makes this file by itself, at the first save of each day. It brings that day's file up to date when you leave the app. It is in Files, under iCloud Drive, in the mTOR folder, as `fuel-backup-<date>.json`.

- It keeps the newest 14 copies, and one from each of the last 6 months with a copy. Other files in the folder are left alone.
- When a new copy has fewer logged days than the one before, nothing is removed and Backup says so.
- An empty or new install does not replace a day's copy that holds more, and Backup says so. Nor does your own app after it lost much, such as after Erase all data.
- mTOR makes a day's file only once iCloud has said which copies it has. Until then it tries again later.
- Backup shows the newest copy that finished uploading. The backup reminder stops while that copy is under 2 days old.

The web app makes no such copy.

#### iCloud, once

The app needs its iCloud container on your developer account. Do this once, before the first install with it:

1. Run `xcodegen generate --spec apple/project.yml`, then open `apple/Fuel.xcodeproj` in Xcode.
2. Choose the **Fuel** target, then **Signing & Capabilities**, and pick your team.
3. Under **iCloud**, check that `iCloud.io.github.smrios07mdb.fuel` is ticked and not red. If it is red, click the reload button under the list.

The container can never be renamed or deleted.

If you made the TestFlight profiles before this step, make the iPhone one again: on [the profiles page](https://developer.apple.com/account/resources/profiles/list), edit it, save and download it. Put it in the `PROFILE_PHONE` secret, as in step 8 under [Updates by TestFlight](#updates-by-testflight). Without this, the upload fails. Profiles made after this step need nothing more.

## Updates and the way back

This is about the web app. For the iPhone and watch apps, see [Updates by TestFlight](#updates-by-testflight).

Every merge to main goes to [the site](https://smrios07mdb.github.io/fuel/) once the tests pass. The address and your data stay the same. The phone fetches an update the first time you open mTOR after it, and shows it the next time. To see that it arrived, open Settings and look for the version and its date at the bottom.

The first time an update opens, mTOR keeps a copy of your data as it was before. To bring it back, open Settings and tap **Data from before this update**. It keeps the last 5 of these copies.

To put the version from before an update back on the site:

1. In Settings, read the version, such as 71. On GitHub, open [Actions, Way back](https://github.com/smrios07mdb/fuel/actions/workflows/way-back.yml) and tap **Run workflow**.
2. Type `before-version-` and that number, such as `before-version-71`, and tap **Run workflow**. When it is done, open mTOR twice.

Your data is not changed by this. The next merge to main publishes main again, so fix or undo the bad change first. [All tags](https://github.com/smrios07mdb/fuel/tags) lists every version you can put back.

## Bring in old data

mTOR can read backups from the older workout trackers and from older versions of this app, also those made when it was called Fuel. Load each block's program first. Then open Settings, Bring in old data, and choose the backups together. Keep your own copies too: an mTOR backup does not include those original files.
