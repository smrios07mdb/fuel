// Tests of page/data.js: saved data, Apple Health and the watch.
// Shared helpers are in helpers.mjs. Run: node --test test/data.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { read, flush, memoryStorage, memoryDb, openApp, fromPlus, logByPaste, text, replace, pickFile, importFile, editEntry, todayTotals, rounded, LINES, LINES_TOTAL, fillUp, DAMAGED, settle, putSnap, damagedWithSnapshot, usedPhone, PROGRAM_A, loadProgram, eraseAll, setClock, onTrain, shown, under, onExercise, block, phoneInbox, watchApp, arrive, tapTime, entryOf, meal, KEY, setEntry, watchWithProgram, slotHolds, swapped, healthApp, answer, readHealthNow, writePhone, connected, bodyPhone, made, zoneAt, warmEntry, typeWarm, LB, warmPack, burnApp, range, eatDays, moveTo, packTypes, packFaults } from './helpers.mjs';

const meals = app => app.json('S.meals.map(m => m.name)');

test('a save that fails shows a bar until a save works', async () => {
  const storage = memoryStorage();
  const app = openApp(storage);
  const before = meals(app);
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  await app.tap('seg', { s: 'meals' });
  await app.tap('editMeal', { id: app.run('S.meals[0].id') });
  const free = fillUp(storage);
  await app.tap('mealDel');
  assert.match(app.bar(), /Not saved\. Your last change is only on this screen\./);
  assert.match(app.bar(), /Try again[\s\S]*Back up now/);
  assert.doesNotMatch(text(app, '#toast'), /data-a="undo"/);
  await app.tap('retry');
  assert.match(app.bar(), /Not saved/, 'still full, so the bar stays');
  assert.deepEqual(meals(openApp(storage)), before, 'nothing was written');

  free();
  await app.tap('retry');
  assert.equal(app.bar(), '');
  assert.deepEqual(meals(openApp(storage)), before.slice(1));
});

test('undo and import keep their result on screen when the save fails', async () => {
  const storage = memoryStorage();
  const app = openApp(storage);
  app.run('S.targets.kcal = 2000; save()');
  const backup = JSON.stringify(openApp().json('S'));
  const free = fillUp(storage);
  await importFile(app, backup);
  assert.equal(app.run('S.targets.kcal'), 2600, 'the imported data, not the old data read back from storage');
  app.run('var back = keep(); S.targets.kcal = 1800; save(); back()');
  assert.equal(app.run('S.targets.kcal'), 2600);
  free();
  await app.tap('retry');
  assert.equal(openApp(storage).run('S.targets.kcal'), 2600);
});

test('saved data that cannot be read is kept, not written over', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage);
  assert.equal(storage.getItem('fuel.v1'), DAMAGED, 'untouched by opening the app');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED);
  assert.match(app.bar(), /Your saved data could not be read\. It has been kept\./);
  assert.match(app.bar(), /Restore a snapshot[\s\S]*Save the unreadable file/);

  await logByPaste(app, LINES);
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED);
  const reloaded = openApp(storage);
  assert.deepEqual(rounded(todayTotals(reloaded)), LINES_TOTAL);
  assert.match(reloaded.bar(), /could not be read/, 'still offered after a reload');

  storage.setItem('fuel.v1', '[1]'); // damaged a second time
  openApp(storage);
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED, 'the first copy stays');
  assert.equal(storage.getItem('fuel.v1.unreadable.1'), '[1]');
});

test('unreadable data is not written over when storage has no room for a copy', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const real = storage.setItem;
  storage.setItem = (k, v) => { if (k !== 'fuel.v1') throw new Error('full'); real(k, v); };
  const app = openApp(storage);
  await logByPaste(app, LINES);
  assert.equal(storage.getItem('fuel.v1'), DAMAGED);
  assert.match(app.bar(), /Not saved/);
  assert.match(app.bar(), /could not be read/);

  storage.setItem = real;
  await app.tap('retry');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED, 'copied before it is replaced');
  assert.deepEqual(rounded(todayTotals(openApp(storage))), LINES_TOTAL);
});

test('the unreadable text can be saved as a file, and importing a backup ends the notice', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage); // no IndexedDB here, so there is no snapshot to offer
  await app.tap('saveBad');
  assert.equal(await app.shared.text(), DAMAGED);
  assert.equal(app.bar(), '');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED);
  assert.equal(openApp(storage).bar(), '', 'stays answered after a reload');

  const other = memoryStorage();
  other.setItem('fuel.v1', DAMAGED);
  const second = openApp(other);
  await importFile(second, JSON.stringify(openApp().json('S')));
  assert.equal(second.bar(), '');
  assert.equal(openApp(other).bar(), '');
  assert.equal(other.getItem('fuel.v1.unreadable'), DAMAGED);
});

test('unreadable text too large to copy can be saved as a file, and then saving works again', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const real = storage.setItem;
  storage.setItem = (k, v) => { if (k.startsWith('fuel.v1.unreadable') && v === DAMAGED) throw new Error('full'); real(k, v); };
  const app = openApp(storage);
  const backup = JSON.stringify({ ...openApp().json('S'), targets: { kcal: 2000 } });
  await importFile(app, backup);
  await app.tap('retry');
  assert.equal(storage.getItem('fuel.v1'), DAMAGED, 'no copy, so not written over');
  assert.match(text(app, '#toast'), /Save the unreadable file first/);

  await app.tap('saveBad');
  assert.equal(await app.shared.text(), DAMAGED);
  assert.equal(app.bar(), '');
  assert.equal(openApp(storage).run('S.targets.kcal'), 2000);
  assert.equal(openApp(storage).bar(), '');
});

// A damaged phone whose storage has no room to keep a copy of the damaged text.
function noCopyPhone() {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const real = storage.setItem;
  storage.setItem = (k, v) => { if (v === DAMAGED) throw new Error('full'); real(k, v); };
  return storage;
}

test('with no copy kept, a download or a failed share replaces nothing until the file is confirmed', async () => {
  const failures = {
    'no file sharing': app => { app.context.navigator.canShare = () => false; },
    'a share already open': app => { app.context.navigator.share = async () => { throw Object.assign(new Error('busy'), { name: 'InvalidStateError' }); }; },
  };
  for (const [why, set] of Object.entries(failures)) {
    const storage = noCopyPhone(), app = openApp(storage);
    set(app);
    await app.tap('saveBad');
    assert.equal(storage.getItem('fuel.v1'), DAMAGED, why);
    assert.match(app.bar(), /Do you have the file\?.*cannot be undone[\s\S]*Yes, replace the data[\s\S]*Save the unreadable file/, why);
    assert.doesNotMatch(text(app, '#toast'), /File saved/, why);
    assert.match(openApp(storage).bar(), /could not be read/, 'closing the app keeps the original');

    await app.tap('badOk');
    assert.notEqual(storage.getItem('fuel.v1'), DAMAGED, why);
    assert.equal(app.bar(), '', why);
    assert.match(text(app, '#toast'), /File saved/, why);
  }
  const storage = noCopyPhone(), app = openApp(storage);
  app.context.navigator.share = async () => { throw Object.assign(new Error('dismissed'), { name: 'AbortError' }); };
  await app.tap('saveBad');
  assert.equal(storage.getItem('fuel.v1'), DAMAGED);
  assert.doesNotMatch(app.bar(), /Yes, replace/);
});

test('with a copy kept, a download still ends the notice', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage);
  app.context.navigator.canShare = () => false;
  await app.tap('saveBad');
  assert.equal(app.bar(), '');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED);
});

test('a training day has its own calories, carbs making up the rest, and follows the daily target when the goal moves it', async () => {
  const app = openApp();
  const on = () => app.json('[targetsOn(today()).kcal, targetsOn(today()).p, targetsOn(today()).c, targetsOn(today()).f]');
  app.run(`day(today()).train = true; S.targets.trainKcal = 2900`);
  assert.deepEqual(on(), [2600, 190, 290, 75], 'off: nothing changes');
  app.run('S.targets.trainOn = true');
  assert.deepEqual(on(), [2900, 190, 366, 75]);
  app.run('S.targets.kcal = 2400'); // only the daily kcal: the training day stays as it was
  assert.deepEqual(on(), [2900, 190, 366, 75]);
  app.run('S.targets.kcal = 2600');
  app.run('day(today()).train = false');
  assert.deepEqual(on(), [2600, 190, 290, 75]);

  app.run(`S.weights[today()] = 80; S.targets.goal = 'lose'; render()`);
  const [kcal, trainKcal] = app.json('[S.targets.kcal, S.targets.trainKcal]');
  assert.notEqual(kcal, 2600);
  assert.equal(trainKcal - kcal, 300);
});

// The values the app used while it was called Fuel. A changed one leaves the data under it behind.
test('the storage keys and file formats are the same as before the rename to mTOR', async () => {
  const db = memoryDb(), app = openApp(memoryStorage(), db);
  assert.deepEqual(app.json('[LS, HEALTH_ON, HEALTH_WRITE, REST_KEY, BAD, BAD_OPEN, BAD_DAY, BAD_SINCE, BAD_OFFER]'), [
    'fuel.v1', 'fuel.health', 'fuel.health.write', 'fuel.v1.rest', 'fuel.v1.unreadable', 'fuel.v1.unreadable.open',
    'fuel.v1.unreadable.day', 'fuel.v1.unreadable.since', 'fuel.v1.unreadable.offer',
  ]);
  assert.deepEqual(app.json('[BACKUP_FORMAT, ENTRY_FORMAT, PACK_FORMAT]'), ['fuel-backup', 'fuel-entry', 'fuel-pack']);
  await app.run(`Promise.all([snapList(), fileList()])`);
  assert.deepEqual([...db.dbs].map(([name, stores]) => [name, ...stores.keys()]), [['fuel', 'snaps'], ['fuel-files', 'files']]);
});

// docs/watch-flows.md: the watch workout flows that building tasks copy.
const flows = read('docs/watch-flows.md'), watchSync = read('docs/watch-sync.md');
const flowsSection = name => flows.split(`\n## ${name}\n`)[1].split('\n## ')[0];

test('docs/watch-flows.md has a dot for every page the watch app has', () => {
  const pages = [...read('apple/Watch/FuelWatchApp.swift').matchAll(/\.tag\(WatchPage\.(\w+)\)/g)]
    .map(m => m[1][0].toUpperCase() + m[1].slice(1));
  const count = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'][pages.length];
  const names = pages.slice(0, -1).join(', ') + ' and ' + pages.at(-1);
  assert.ok(flows.includes(`${count} dots at the foot of each page show ${names},`), `${count} dots: ${names}`);
});

// apple/FuelCore tests WatchPage itself (WatchPageTests). This reads what the watch app and the face parts do with it.
test('the watch pages are Body, Train, Food, Weight, Settings, and the app opens on Body or a running workout', () => {
  const order = ['body', 'train', 'food', 'weight', 'settings'];
  const app = read('apple/Watch/FuelWatchApp.swift');
  assert.deepEqual(read('apple/FuelCore/Sources/FuelCore/WatchPage.swift').match(/\n    case ([a-z, ]+)\n/)[1].split(', '), order);
  // The swipe order is the order in the TabView. The dots count the enum's.
  assert.deepEqual([...app.matchAll(/\.tag\(WatchPage\.(\w+)\)/g)].map(m => m[1]), order);
  assert.match(app, /@State private var page = WatchPage\.body\n/);
  assert.match(app, /\.onAppear \{[^}]*if model\.training\?\.session\?\.start != nil \{ \(page, inWorkout\) = \(\.train, true\) \}/);
  assert.ok(read('docs/watch-design.md').includes('Body, Train, Food, Weight and Settings'));
});

test('each watch face part opens its own page, whatever its place', () => {
  assert.match(read('apple/Watch/FuelWatchApp.swift'),
    /guard let linked = WatchPage\(link: url\) else \{ return \}\s*\(page, logged, asking, fixing\) = \(linked, nil, false, nil\)/);
  const parts = ['FuelWidget', 'BodyWidgets', 'ReadingWidgets'].map(name => read(`apple/Widget/${name}.swift`)).join('');
  assert.deepEqual(Object.fromEntries([...parts.matchAll(/struct (\w+): Widget \{[\s\S]*?\.widgetURL\(([\w.]+)\)/g)]
    .map(m => [m[1], m[2]])), {
    FuelFaceWidget: 'FaceNumbers.foodLink', ReadyWidget: 'BodyFace.link', LoadWidget: 'BodyFace.link', HRVWidget: 'BodyFace.link',
    ReadingsWidget: 'BodyFace.link', ReadingWidget: 'BodyFace.link',
  });
});

// The screen for Apple's score, on the one watch size there is (docs/watch-look.md). No test here can run Swift, so
// these read its sizes.
const appleScreen = read('apple/Watch/Body/AppleScreen.swift');

// Rows 40 high, as Sergio chose on Dec 27, 2026: no words of the Sleep row are in the fade, also on two lines.
test('on the watch the rows are 40 high and the words of the Sleep row sit above the fade at the foot of the list', () => {
  const of = (text, re) => Number(text.match(re)[1]);
  const screen = of(read('docs/watch-look.md'), /The screen is 211 by (\d+) points/);
  const [, black, light] = read('apple/Watch/Look/Parts.swift')
    .match(/func foot\(_ look: Look\) -> CGFloat \{ look == \.black \? (\d+) : (\d+) \}/);
  // The way back is this high, and the list starts a little up under it.
  const back = of(appleScreen, /\.frame\(height: (\d+), alignment: \.top\)/);
  const over = of(appleScreen, /\.padding\(\.bottom, -(\d+)\)/);
  const save = of(read('apple/Watch/Look/Parts.swift'), /struct PillStyle[\s\S]*?\.frame\(height: (\d+)\)/);
  const box = of(appleScreen, /private var box[\s\S]*?\.frame\(height: (\d+)\)/);
  const row = of(appleScreen, /private func row[\s\S]*?\.frame\(height: (\d+)\)/);
  const gap = of(appleScreen, /VStack\(spacing: (\d+)\) \{\s*box\n/);
  const fade = of(appleScreen, /let fade: CGFloat = (\d+)\n/); // one number: the sleep score or Undo is always below
  assert.ok(fade > 0);
  assert.ok(row >= 40);
  // "Higher than usual" goes under the part's name: two lines of 14 point words, 18 high each and drawn a little
  // together, in the middle of their row.
  const together = of(appleScreen, /VStack\(alignment: \.leading, spacing: -(\d+)\)/);
  const words = box + 2 * (gap + row) + gap + row / 2 + (2 * 18 - together) / 2;
  for (const foot of [black, light]) {
    const list = screen - Number(foot) - save - (back - over);
    assert.ok(words <= list - fade, `foot ${foot}: the words of the Sleep row end above the fade`);
  }
});

// VoiceOver on the watch. No test here can run Swift, so these read what the screens tell it.
test('VoiceOver can change the weight on the watch with a swipe, as far as the crown can', () => {
  const screen = read('apple/Watch/Food/WeightScreen.swift');
  assert.match(screen, /\.accessibilityElement\(children: \.ignore\)\s*\.accessibilityLabel\("Weight"\)/);
  assert.match(screen, /\.accessibilityValue\("\\\(BodyWeight\.text\(tenths: tenths\)\) \\\(unit\)"\)/);
  const [, from, through] = screen.match(/from: (\d+), through: (\d+), by: 1,/);
  assert.ok(screen.includes(`turned = Double(min(max(tenths + (direction == .increment ? 1 : -1), ${from}), ${through}))`));
});

test('with VoiceOver on, Meal logged and Saved on the watch stay until a double tap closes them', () => {
  for (const [file, id, name] of [
    ['apple/Watch/Food/LoggedScreen.swift', 'logged.id', 'Text(logged.name)'],
    ['apple/Watch/Body/AppleScreen.swift', 'saved?.id ?? ""', 'Text("Saved: '],
  ]) {
    const screen = read(file);
    assert.match(screen, /@Environment\(\\\.accessibilityVoiceOverEnabled\) private var voiceOver\n/, file);
    // VoiceOver is part of the task's id, so the wait starts again when it is turned off.
    assert.ok(screen.includes(`.task(id: failed || voiceOver ? "" : ${id}) {`), file);
    assert.match(screen.split('.task(id: failed')[1], /^[^\n]*\n[^\n]*!?voiceOver\b[^\n]*return/, file);
    // The way out that keeps what was logged: the name is a button.
    assert.match(screen.split(name)[1].split('\n            Text(')[0],
      /\.accessibilityAddTraits\(\.isButton\)\s*\.accessibilityHint\("Closes"\)\s*\.accessibilityAction \{ close\(\) \}/, file);
  }
  // While one of them is open, VoiceOver cannot reach the page under it, where a double tap could log another meal.
  const app = read('apple/Watch/FuelWatchApp.swift');
  assert.match(app, /private var covered: Bool \{ logged != nil \|\| asking \|\| fixing != nil \}/);
  assert.match(app, /\.tabViewStyle\([^\n]*\)\s*\.accessibilityHidden\(true, isEnabled: covered\)/);
  assert.match(app, /PageDots\([^\n]*\n\s*\.accessibilityHidden\(true, isEnabled: covered\)/);
});

test('back from a list of Apple\'s words the watch shows the number and the rows, not scrolled away', () => {
  assert.doesNotMatch(appleScreen, /scrollTo|ScrollViewReader|scrollPosition|defaultScrollAnchor/);
});

test('docs/watch-flows.md gives Skip warm-up a place now that More is gone', () => {
  assert.match(flowsSection('What this replaces'), /\| More,.*Skip warm-up.*sit in the opened exercise/);
  assert.match(flows, /While he is on a warm-up set, the opened current exercise has "Skip warm-up"/);
});

test('a swap on the watch never takes a done set back or leaves one out of view', () => {
  assert.match(flows, /It shows only while no working set of the exercise is done/);
  assert.match(flowsSection('5. Swap an exercise'), /"Swap" sits in every opened exercise that has no set done/);
  assert.match(watchSync, /The watch offers Swap only for an exercise with no set done/);
  assert.match(watchSync, /When an `undo` leaves no set of the exercise the watch swapped in, the phone puts back/);
  assert.match(flowsSection('3. End a workout'), /the iPhone puts back the exercise the slot held before/);
  assert.ok(!watchSync.includes('The watch has no Swap'));
});

test('Don’t save takes back what this session logged, numbers and all, and no set done before it', () => {
  const end = flowsSection('3. End a workout');
  assert.match(end, /`undo` for every `skip` entry it made since Start, and for every `set` entry of a set that was to do at Start/);
  assert.match(end, /A set that was done before Start.*stays as he last left it/);
  assert.match(watchSync, /Don't save sends `undo` for every `skip` entry made since Start/);
  assert.match(watchSync, /An `undo` of a `set` also clears that set's numbers when the watch's own `unset` came after it/);
});

test('docs/watch-flows.md says where Skip and Undo skip leave him', () => {
  for (const row of ['"Skip" on the one he is on', '"Skip" on another', '"Skip" on the last exercise with a set to do',
    '"Undo skip" on the one he was on when he skipped it', '"Undo skip" on another'])
    assert.ok(flows.includes(`\n| ${row} | `), row);
  assert.match(flows, /\| "Skip" on the last exercise with a set to do \| The end screen opens/);
});

test('the swapped state keeps the 14 point floor of docs/watch-flows.md', () => {
  const line = flowsSection('5. Swap an exercise').split('\n').find(l => l.startsWith('The "SWAPPED" chip'));
  const sizes = [...line.matchAll(/DM (?:Sans|Mono) \d00, (\d+)/g)].map(m => +m[1]);
  assert.equal(sizes.length, 2);
  assert.ok(sizes.every(size => size >= 14), line);
});

test('docs/watch-flows.md gives the rest line its unit and marks what Sergio has not approved', () => {
  assert.ok(flows.includes('"Set 2: 185 lb × 8"'));
  assert.match(flows, /Besides logging a set with Done, only these move him: "Go to this exercise", a swap, "Skip"/);
  assert.match(flows, /no workout screen leads to Body, Food, Weight or Settings until the workout ends/);
  assert.match(flowsSection('Not yet asked of Sergio'), /Swap is hidden once a set of the exercise is done/);
});

test('the older watch designs send the set screen and the rest screen to docs/watch-flows.md', () => {
  for (const path of ['docs/watch-design.md', 'docs/watch-look.md']) {
    const pointer = read(path).split('\n').find(l => l.includes('docs/watch-flows.md'));
    assert.match(pointer, /set screen's buttons, the rest screen,/, path);
  }
});

// The iPhone app gives the page window.fuelFiles (apple/Phone/bridge.js). test/browser/native.spec.mjs runs that file.
test('in the iPhone app the data goes to the phone’s files, and a failed write shows the Not saved bar', async () => {
  const files = memoryStorage(), browser = memoryStorage();
  let full = false;
  const phone = { ...files, setItem: (k, v) => { if (full) throw new Error('full'); files.setItem(k, v); } };
  const app = openApp(browser, undefined, phone);
  await logByPaste(app, LINES);
  assert.equal(browser.getItem('fuel.v1'), null);
  assert.deepEqual(rounded(todayTotals(openApp(browser, undefined, phone))), LINES_TOTAL);

  const before = files.getItem('fuel.v1');
  full = true;
  await logByPaste(app, LINES);
  assert.match(app.bar(), /Not saved\. Your last change is only on this screen\./);
  assert.equal(files.getItem('fuel.v1'), before);
});

test('in the iPhone app a damaged file is kept beside the data and not written over', async () => {
  const files = memoryStorage(), damaged = '{"v":1,"foods":[{"name":"Made up';
  files.setItem('fuel.v1', damaged);
  const app = openApp(memoryStorage(), undefined, files);
  assert.match(app.bar(), /Your saved data could not be read\. It has been kept\./);
  assert.equal(files.getItem('fuel.v1'), damaged);
  assert.equal(files.getItem('fuel.v1.unreadable'), damaged);
  await logByPaste(app, LINES);
  assert.equal(files.getItem('fuel.v1.unreadable'), damaged);
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
  assert.equal(app.localStorage.getItem('fuel.v1.unreadable'), null);
});

test('a file that would not open, as on a locked phone, opens by itself on return, and nothing is saved meanwhile', async () => {
  const files = memoryStorage(), writes = [];
  await logByPaste(openApp(memoryStorage(), undefined, files), LINES);
  const saved = files.getItem('fuel.v1');
  let locked = true;
  const phone = { ...files, getItem: k => { if (locked) throw new Error('locked'); return files.getItem(k); }, setItem: (k, v) => { writes.push(k); files.setItem(k, v); } };
  const app = openApp(memoryStorage(), undefined, phone);
  assert.match(app.screen(), /mTOR did not open/);
  app.fire('visibilitychange'); // still locked
  assert.match(app.screen(), /mTOR did not open/);
  assert.deepEqual(writes, []);

  locked = false;
  app.fire('visibilitychange');
  assert.doesNotMatch(app.screen(), /mTOR did not open/);
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
  assert.equal(files.getItem('fuel.v1'), saved);
});

// A newer mTOR may keep things this page knows nothing of, and one save here would drop them. So after a roll back
// its data is left alone. Every name here is made up.
test('data from a newer mTOR is not shown, saved over, copied, replaced or sent to the watch', async () => {
  const used = await usedPhone(), mine = used.json('S');
  const newer = JSON.stringify({ ...mine, v: 2, addedLater: ['Made up'] });
  const backup = JSON.stringify(mine);
  for (const inApp of [false, true]) {
    const files = memoryStorage(), db = memoryDb(), phone = phoneInbox(), writes = [];
    files.setItem('fuel.v1', newer);
    const watched = { ...files, setItem: k => writes.push(k), removeItem: k => writes.push(k) };
    const app = inApp ? openApp(memoryStorage(), db, watched, phone) : openApp(watched, db);
    const shown = () => assert.match(app.screen(), /This data is from a newer mTOR\. Update the app, then open it again\./);
    shown();
    assert.doesNotMatch(app.screen(), /<button/);
    assert.equal(app.run("document.body.classList.contains('unopened')"), true, 'the tabs are hidden');

    for (const t of ['foods', 'train', 'body', 'progress', 'settings', 'today']) { await app.tap('tab', { t }); shown(); }
    const onScreen = app.run('JSON.stringify(S)');
    await pickFile(app, backup); // Import backup
    app.run(`restoreSnap({ data: ${JSON.stringify(backup)}, t: 0 })`); // Restore a snapshot
    app.run('A.reset()'); // Erase all data
    await flush();
    assert.equal(app.sheet(), '', 'no sheet offers to replace the data');
    assert.equal(app.run('rep'), null);
    assert.equal(app.run('JSON.stringify(S)'), onScreen);
    if (inApp) arrive(app, phone, meal('n1', '2030-01-15'));
    app.context.document.hidden = true;
    app.fire('visibilitychange');
    app.run('sendPack()');
    await app.run('snapshot()');
    await flush();

    shown();
    assert.deepEqual(writes, []);
    assert.equal(files.getItem('fuel.v1'), newer);
    assert.equal((await app.run('snapList()')).length, 0, 'no snapshot');
    assert.deepEqual([phone.packs.length, phone.told.length, phone.inbox.length], [0, 0, inApp ? 1 : 0]);
  }
});

test('data with v:1 or with no v opens as before', async () => {
  const mine = (await usedPhone()).json('S'), { v, ...older } = mine;
  assert.equal(v, 1);
  for (const data of [mine, older]) {
    const storage = memoryStorage();
    storage.setItem('fuel.v1', JSON.stringify(data));
    const app = openApp(storage);
    assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
    assert.match(app.screen(), /Chicken rice bbq/);
  }
});

// Only seed() takes DATA_VERSION. Raise it without setting v on data a phone already has, and this fails: that data
// would still be saved as v:1, and a rolled back page would write over it.
test('data loaded or restored from v:1 is saved with the v this page writes', async () => {
  const { v, ...older } = (await usedPhone()).json('S');
  for (const data of [{ ...older, v: 1 }, older]) {
    const storage = memoryStorage();
    storage.setItem('fuel.v1', JSON.stringify(data));
    const app = openApp(storage);
    const savedAs = () => JSON.parse(storage.getItem('fuel.v1')).v ?? 1; // no v counts as 1
    await logByPaste(app, LINES);
    assert.equal(savedAs(), app.run('DATA_VERSION'), 'loaded data');
    await importFile(app, JSON.stringify(data));
    assert.equal(savedAs(), app.run('DATA_VERSION'), 'restored data');
  }
});

test('a backup or snapshot is read with every v up to the one this page writes, and none above', () => {
  const app = openApp(), { v, ...data } = app.json('S'), newest = app.run('DATA_VERSION');
  const read = v => app.run(`readData(${JSON.stringify(JSON.stringify({ ...data, v }))}) !== null`);
  for (let old = 1; old <= newest; old++) assert.equal(read(old), true, `v:${old}`);
  for (const bad of [newest + 1, 0, 1.5, '1']) assert.equal(read(bad), false, `v:${bad}`);
});

/* ---------- names that never change ---------- */
// docs/watch-sync.md holds the one list. An app with another id, group, address or file name starts with no data.
function frozen(name) {
  const table = read('docs/watch-sync.md').split('## Names that never change')[1].split('\n## ')[0];
  const row = table.split('\n').find(line => line.startsWith(`| ${name} |`));
  assert.ok(row, `docs/watch-sync.md has no "${name}" row`);
  return [...row.split('|')[2].matchAll(/`([^`]+)`/g)].map(m => m[1]);
}
test('the names that never change are the same in the code as in docs/watch-sync.md', () => {
  const check = (name, path, pattern, want) => {
    const found = [...read(path).matchAll(pattern)].map(m => m[1]);
    assert.deepEqual(found, want, `${name}: ${path} has "${found.join('", "') || 'nothing'}", docs/watch-sync.md says "${want.join('", "')}"`);
  };
  const [phone] = frozen('iPhone bundle id'), [watch, widget] = frozen('Watch and widget ids'), [phoneWidget] = frozen('iPhone widget id');
  const target = t => new RegExp(`^  ${t}:\\n(?:(?: {4}.*)?\\n)*? +PRODUCT_BUNDLE_IDENTIFIER: *(\\S+)`, 'gm');
  check('iPhone bundle id', 'apple/project.yml', target('Fuel'), [phone]);
  check('Watch bundle id', 'apple/project.yml', target('FuelWatch'), [watch]);
  check('Widget bundle id', 'apple/project.yml', target('FuelWidget'), [widget]);
  check('Bundle ids', 'apple/project.yml', /PRODUCT_BUNDLE_IDENTIFIER: *(\S+)/g, [phone, phoneWidget, watch, widget]);
  check('iPhone widget id', 'apple/project.yml', target('FuelPhoneWidget'), [phoneWidget]);

  const group = frozen('App group'), groups = /<string>(group\.[^<]*)<\/string>/g;
  check('App group', 'apple/Config/Watch.entitlements', groups, group);
  check('App group', 'apple/Config/Widget.entitlements', groups, group);
  check('App group', 'apple/Config/Phone.entitlements', groups, group);
  check('App group', 'apple/Config/PhoneWidget.entitlements', groups, group);
  check('App group', 'apple/FuelCore/Sources/FuelCore/AppInfo.swift', /appGroup = "([^"]*)"/g, group);

  const address = frozen('Page address in the app'), pages = 'apple/Phone/PageFiles.swift';
  check('Page address in the app', pages, /URL\(string: "([^"]*)"\)/g, address);
  check('Page address in the app', pages, /scheme = "([^"]*)"/g, [address[0].split(':')[0]]);

  const [file, key] = frozen('Data file and key'), store = 'apple/FuelCore/Sources/FuelCore/FileStore.swift';
  check('Data file', store, /dataFile = "([^"]*)"/g, [file]);
  check('Data key', store, /dataKey = "([^"]*)"/g, [key]);

  const folder = frozen('Data folder on the phone and watch');
  for (const path of ['apple/Phone/PageView.swift', 'apple/Phone/PhoneLink.swift', 'apple/Phone/Health/BodyReads.swift']) {
    check('Data folder', path, /applicationSupportDirectory\.appending\(path: "([^"]*)"\)/g, folder);
  }
  const face = 'apple/FuelCore/Sources/FuelCore/Face/';
  check('Data folder', face + 'FaceNumbers.swift', /folderName = "([^"]*)"/g, folder);

  const [hrv, ready, load] = frozen('Watch face part kinds for Body');
  check('Watch face part kind', face + 'FaceNumbers.swift', /let kind = "([^"]*)"/g, frozen('Watch face part kind'));
  check('Watch face part kind for HRV', face + 'HRVFace.swift', /let kind = "([^"]*)"/g, [hrv]);
  check('Watch face part kind for Ready', face + 'BodyFace.swift', /readyKind = "([^"]*)"/g, [ready]);
  check('Watch face part kind for Load', face + 'BodyFace.swift', /loadKind = "([^"]*)"/g, [load]);
  const [round, wide] = frozen('Watch face part kinds for readings');
  check('Watch face part kind for a reading', face + 'ReadingFace.swift', /roundKind = "([^"]*)"/g, [round]);
  check('Watch face part kind for two readings', face + 'ReadingFace.swift', /wideKind = "([^"]*)"/g, [wide]);
  // A round part on the face keeps the id of its reading.
  const chosen = read('apple/Widget/ReadingWidgets.swift').match(/case (hrv[^\n]*)\n/)[1].split(', ');
  assert.deepEqual(chosen, frozen('Readings a face part keeps'), 'the readings of the round part');

  check('iPhone widget kinds', face + 'WidgetFace.swift', /case \w+ = "(Fuel[^"]*)"/g, frozen('iPhone widget kinds'));

  const cloud = frozen('iCloud container');
  check('iCloud container', 'apple/Config/Phone.entitlements', /<string>(iCloud\.[^<]*)<\/string>/g, [...cloud, ...cloud]);
  check('iCloud container', 'apple/Config/Phone-Info.plist', /<key>(iCloud\.[^<]*)<\/key>/g, cloud);
  check('iCloud container', 'apple/FuelCore/Sources/FuelCore/CloudCopies.swift', /containerID = "([^"]*)"/g, cloud);

  // Retired with the Load look. An older watch still holds these two files, so no code may take their names again.
  const retired = frozen('Load look on the watch');
  assert.deepEqual(retired, ['load-look.txt', 'load-look.sent']);
  const sources = readdirSync(new URL('../apple/', import.meta.url), { recursive: true })
    .filter(path => path.endsWith('.swift') && !/(^|\/)(\.build|Tests)\//.test(path));
  assert.ok(sources.length > 50, 'the Swift sources were not found');
  for (const path of sources) {
    for (const name of retired) assert.ok(!read('apple/' + path).includes(name), `apple/${path} uses the retired ${name}`);
  }

  check('Apple’s scores on the phone', 'apple/FuelCore/Sources/FuelCore/AppleScores.swift', /let file = "([^"]*)"/g, frozen('Apple\'s scores on the phone'));

  const records = frozen('Live ATP records on the phone');
  check('Live ATP records on the phone', 'apple/FuelCore/Sources/FuelCore/ReadyRecord.swift', /public static let file = "([^"]*)"/g, records);
  check('Live ATP records in the Mac script', 'apple/why-atp.mjs', /'Library\/Application Support\/Fuel\/([^']*)'/g, records);

  const [backup, program] = frozen('File formats');
  check('Backup format', 'page/settings.js', /BACKUP_FORMAT='([^']*)'/g, [backup]);
  check('Program format', 'page/settings.js', /p\.format==='([^']*)'/g, [program]);
});

test('every test file a Swift file under apple/ names is there', () => {
  const named = readdirSync(new URL('../apple/', import.meta.url), { recursive: true })
    .filter(path => path.endsWith('.swift') && !/(^|\/)\.build\//.test(path))
    .flatMap(path => [...read('apple/' + path).matchAll(/\btest\/[\w./-]+\.mjs\b/g)].map(m => [`apple/${path}`, m[0]]));
  assert.ok(named.length > 0, 'no Swift file names a test file');
  const there = readdirSync(new URL('./', import.meta.url), { recursive: true }).map(file => 'test/' + file);
  assert.deepEqual(named.filter(([, file]) => !there.includes(file)), []);
});

const ENTRIES = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/entries.json'));

const skipEntry = (id, time, key = {}) =>
  entryOf(id, '2030-01-01', time, 'skip', { key: { block: 'made-up-a', cycle: 0, day: 0, slot: 0, ...key } });
const sets = app => app.json("S.training.blocks['made-up-a'].sets");
const mealsOn = (app, day) => app.json(`entries('${day}')`);

// what every kind of entry leaves behind, without the random ids
const synced = app => app.json(`{log:S.log['2030-01-01'].entries.map(e=>[e.name,e.kcal,e.group,e.from]),weights:S.weights,
  sets:S.training.blocks['made-up-a'].sets.map(x=>[x.set,x.done,x.weight,x.reps,x.date]).sort((a,z)=>a[0]-z[0]),
  skips:S.training.blocks['made-up-a'].skips,times:Object.fromEntries(Object.entries(S.training.blocks['made-up-a'].times).map(([k,{offset,...t}])=>[k,t])),warm:S.training.blocks['made-up-a'].warmSets.map(x=>[x.set,x.done,x.weight,x.reps]).sort((a,z)=>a[0]-z[0]),ids:Object.keys(S.synced).sort()}`);
const SYNCED = {
  log: [['Test stew', 400, 'Made-up bowl', 'a1'], ['Test bread', 120, 'Made-up bowl', 'a1']],
  weights: {},
  sets: [[0, true, 11.34, 9, '2030-01-01'], [1, false, null, 8, null]],
  skips: { '0|0|1': true },
  times: { '0|0': { start: 1893502920000, end: 1893503160000, from: 'a7', health: true } },
  warm: [[0, true, 13.608, 6], [1, false, null, null]],
  ids: ['a1', 'a10', 'a11', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'],
};

test('watch entries of every kind, delivered twice, out of order and after a restart, each show once', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, ...[...ENTRIES].reverse(), ...ENTRIES);
  assert.deepEqual(synced(app), SYNCED);
  assert.deepEqual(phone.inbox, [], 'all are in, so the inbox is empty');
  assert.deepEqual([...new Set(phone.told)].sort(), SYNCED.ids);

  arrive(app, phone, ...ENTRIES);
  assert.deepEqual(synced(app), SYNCED);
  const again = watchApp(phone, app.localStorage);
  arrive(again, phone, ...ENTRIES);
  assert.deepEqual(synced(again), SYNCED);
  assert.deepEqual(phone.inbox, []);
});

test('one at a time and newest first, the entries end the same', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  for (const e of [...ENTRIES].reverse()) arrive(app, phone, e);
  assert.deepEqual(synced(app), SYNCED);
});

test('a set and a meal added a day late keep the day they were done', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  assert.notEqual(app.run('today()'), '2020-03-02');
  arrive(app, phone, setEntry('b1', '2020-03-02', '18:00'), meal('b2', '2020-03-02'));
  assert.deepEqual(sets(app).map(x => [x.date, x.at]), [['2020-03-02', tapTime('2020-03-02', '18:00')]]);
  assert.equal(mealsOn(app, '2020-03-02').length, 1);
  assert.equal(app.json('entries(today())').length, 0);
  assert.equal(app.run("tickedOn('2020-03-02')"), true);
});

test('a workout past midnight keeps one date, also when the set before midnight arrives last', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, setEntry('b1', '2020-03-03', '00:10', { set: 1 }));
  arrive(app, phone, setEntry('b2', '2020-03-02', '23:50'));
  assert.deepEqual(sets(app).sort((a, b) => a.set - b.set).map(x => x.date), ['2020-03-02', '2020-03-02']);
  assert.deepEqual(app.json("S.training.blocks['made-up-a'].times['0|0']"),
    { start: tapTime('2020-03-02', '23:50'), end: tapTime('2020-03-03', '00:10'), offset: zoneAt(tapTime('2020-03-02', '23:50')) });
});

test('the app stopped between adding and confirming loses nothing and doubles nothing', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  phone.stopped = true;
  arrive(app, phone, meal('c1', '2030-01-01'), setEntry('c2', '2030-01-01', '13:00'));
  assert.equal(phone.inbox.length, 2, 'not confirmed, so still waiting');
  assert.equal(mealsOn(app, '2030-01-01').length, 1);

  phone.stopped = false;
  const again = watchApp(phone, app.localStorage);
  assert.equal(mealsOn(again, '2030-01-01').length, 1);
  assert.equal(sets(again).length, 1);
  assert.deepEqual(phone.inbox, []);
  assert.deepEqual(phone.told.sort(), ['c1', 'c2']);
  assert.deepEqual(phone.lastPack().added.sort(), ['c1', 'c2'], 'the pack tells the watch');
});

test('an entry is not confirmed until the save worked', async () => {
  const phone = phoneInbox(), files = memoryStorage();
  let full = false;
  const disk = { ...files, setItem: (k, v) => { if (full) throw new Error('full'); files.setItem(k, v); } };
  const app = openApp(memoryStorage(), undefined, disk, phone);
  const packs = phone.packs.length;
  full = true;
  arrive(app, phone, meal('d1', '2030-01-01'));
  app.run('window.fuelArrived()');
  assert.deepEqual(phone.told, []);
  assert.equal(phone.inbox.length, 1);
  assert.equal(phone.packs.length, packs, 'no pack shows what the file does not hold');

  full = false;
  app.run('window.fuelArrived()');
  assert.deepEqual(phone.told, ['d1']);
  assert.equal(mealsOn(openApp(memoryStorage(), undefined, files), '2030-01-01').length, 1);
});

test('a synced meal that was deleted stays deleted when the watch sends it again', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const today = app.run('today()'), e = meal('e1', today);
  arrive(app, phone, e);
  await editEntry(app, mealsOn(app, today)[0].id);
  await app.tap('entryDel');
  assert.equal(mealsOn(app, today).length, 0);
  arrive(app, phone, e);
  assert.equal(mealsOn(app, today).length, 0);
  assert.equal(mealsOn(watchApp(phone, app.localStorage), today).length, 0);
  assert.deepEqual(phone.inbox, []);
});

test('an entry from a newer watch app is kept, changes nothing and says to update', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const before = app.localStorage.getItem('fuel.v1'), newer = { ...meal('f1', app.run('today()')), version: 2 };
  arrive(app, phone, newer);
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  assert.deepEqual(phone.inbox, [JSON.stringify(newer)]);
  assert.deepEqual(phone.told, []);
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /Things to check[\s\S]*Update mTOR on your iPhone/);
  await app.tap('sp', { p: 'backup' });
  assert.match(app.screen(), /From your watch/);
  assert.match(app.screen(), /1 entry not added\. Update mTOR on your iPhone/);
});

// The iPhone app takes these out of the inbox before the page sees them. One from before it could do that leaves them to the page.
test('an iPhone app from before Apple’s scores keeps them for its update and changes nothing', async () => {
  const phone = phoneInbox(), app = watchApp(phone), before = app.localStorage.getItem('fuel.v1');
  const entries = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/apple-entries.json'));
  arrive(app, phone, ...entries);
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  assert.deepEqual(phone.inbox.map(text => JSON.parse(text)), entries);
  assert.deepEqual(phone.told, []);
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /Things to check[\s\S]*Update mTOR on your iPhone/);
});

// The Load look is gone (docs/watch-sync.md, "The Load look"), and an older watch app can still send a pick of one.
const lookEntry = (id, choice) => ({ format: 'fuel-entry', version: 2, id, at: 1893502800000, day: '2030-01-01', kind: 'look', choice });
// the saved data without the list of what came from the watch
const unsynced = app => app.json('(({synced,...rest})=>rest)(S)');

test('a look entry from an older watch changes nothing, is recorded and is confirmed, also a repeat', () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run('save()');
  const before = unsynced(app);
  // a word the page knew, one it never did, and none at all: nothing in it is read, so none waits for ever
  arrive(app, phone, lookEntry('l1', 'muscle'), lookEntry('l2', 'ribbon'), lookEntry('l3', undefined));
  assert.deepEqual(unsynced(app), before);
  assert.deepEqual(app.json('Object.keys(S.synced).sort()'), ['l1', 'l2', 'l3']);
  assert.deepEqual([phone.told, phone.lastPack().added, phone.inbox], [['l1', 'l2', 'l3'], ['l1', 'l2', 'l3'], []]);
  assert.ok(!('loadLook' in phone.lastPack()));

  const again = watchApp(phone, app.localStorage);
  arrive(again, phone, lookEntry('l1', 'muscle'));
  assert.deepEqual(unsynced(again), before);
  assert.deepEqual(phone.told.slice(3), ['l1'], 'the repeat is confirmed again');
  assert.deepEqual(phone.inbox, []);
});

test('a newer version of a look entry waits for an update, as any newer entry does', () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run('save()');
  const before = app.localStorage.getItem('fuel.v1'), newer = { ...lookEntry('l1', 'pulse'), version: 3 };
  arrive(app, phone, newer);
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  assert.deepEqual(phone.inbox, [JSON.stringify(newer)]);
});

test('the same set logged on both sides ends with the later one', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await app.tap('tab', { t: 'train' });
  await app.tap('trTick', { s: '0', i: '0' });
  const mine = sets(app)[0];
  arrive(app, phone, setEntry('g1', '2020-03-02', '18:00', {}, 40, 3));
  assert.deepEqual(sets(app).map(x => [x.done, x.at, x.date]), [[true, mine.at, mine.date]], 'the older watch set does not move the tick');

  await app.tap('trTick', { s: '0', i: '0' }); // unticked on the phone, later than the watch's tick
  arrive(app, phone, setEntry('g2', '2020-03-02', '18:00', {}, 40, 3));
  assert.equal(sets(app)[0].done, false, 'an older tick does not come back');

  arrive(app, phone, { ...setEntry('g3', '2030-01-01', '18:00', {}, 40, 3), at: Date.now() + 1000 });
  assert.deepEqual([sets(app)[0].done, sets(app)[0].weight, sets(app)[0].reps], [true, 40, 3]);
});

test('a set for a slot the program no longer has goes with the sets that are not in this program', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, setEntry('h1', '2030-01-01', '18:00', { slot: 7 }));
  assert.equal(sets(app).length, 0);
  assert.deepEqual(app.json("S.training.blocks['made-up-a'].unfit.map(x=>[x.slot,x.weight,x.done,x.date])"), [[7, 11.34, true, '2030-01-01']]);
  assert.deepEqual(phone.inbox, []);
  assert.ok(app.run('readData(madeBackup())'), 'and the backup still opens');
});

test('an entry for a block this phone does not have waits, is listed, and is added with its program', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  arrive(app, phone, setEntry('i1', '2030-01-01', '18:00'));
  assert.equal(phone.inbox.length, 1);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  assert.match(app.screen(), /1 entry not added\. For a training program this phone does not have/);
  assert.match(app.screen(), /Wobble press/);
  await loadProgram(app, PROGRAM_A);
  assert.equal(sets(app).length, 1);
  assert.deepEqual(phone.inbox, []);
});

test('Undo on the watch drops an entry not added yet, and takes back one that was', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run("S.weights['2030-01-01']=80;save()");
  const undo = (id, of) => entryOf(id, '2030-01-01', '12:30', 'undo', { of });
  // together, and the undo before its meal
  arrive(app, phone, meal('j1', '2030-01-01'), undo('j2', 'j1'));
  arrive(app, phone, undo('j4', 'j3'));
  arrive(app, phone, meal('j3', '2030-01-01'));
  assert.equal(mealsOn(app, '2030-01-01').length, 0);
  assert.deepEqual(phone.inbox, []);

  arrive(app, phone, meal('j5', '2030-01-01'), entryOf('j6', '2030-01-01', '12:00', 'weight', { kg: 81 }));
  assert.equal(app.run("S.weights['2030-01-01']"), 81);
  arrive(app, phone, undo('j7', 'j5'), undo('j8', 'j6'));
  assert.equal(mealsOn(app, '2030-01-01').length, 0);
  assert.equal(app.run("S.weights['2030-01-01']"), 80);
});

test('a weight typed on the phone after the watch’s stands', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run("S.weights['2020-03-02']=80;S.weighed={'2020-03-02':{at:" + tapTime('2020-03-02', '12:00') + '}};save()');
  arrive(app, phone, entryOf('k1', '2020-03-02', '07:00', 'weight', { kg: 82 }));
  assert.equal(app.run("S.weights['2020-03-02']"), 80);
  arrive(app, phone, entryOf('k2', '2020-03-02', '19:00', 'weight', { kg: 79 }));
  assert.equal(app.run("S.weights['2020-03-02']"), 79);
});

test('the backup carries what was added, and watch entries can be dropped after older data comes back', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const older = app.run('madeBackup()');
  arrive(app, phone, meal('l1', app.run('today()')));
  assert.deepEqual(Object.keys(JSON.parse(app.run('madeBackup()')).synced), ['l1']);

  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  assert.doesNotMatch(app.screen(), /From your watch/);
  await importFile(app, older);
  await app.tap('sp', { p: 'backup' });
  assert.match(app.screen(), /You brought back older data/);

  // the restore was two days ago, so there is a time between it and the tap
  const restored = app.run('S.replacedAt=Date.now()-2*DAY_MS');
  app.run('dropWatch()');
  assert.equal(phone.lastPack().dropBefore, restored, 'the pack tells the watch to drop what was made before the restore');
  arrive(app, phone, { ...meal('l2', app.run('today()')), at: restored - 60000 });
  assert.equal(app.json('entries(today())').length, 0);
  // made after the restore and before the tap: added, and the watch keeps it until then (WatchStore drops at < dropBefore)
  arrive(app, phone, { ...meal('l3', app.run('today()')), at: restored + 60000 });
  assert.equal(app.json('entries(today())').length, 1);
  assert.deepEqual(phone.inbox, []);
  assert.doesNotMatch(app.screen(), /You brought back older data/);
});

test('the offer to drop watch entries after older data comes back does not end with age', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await importFile(app, app.run('madeBackup()'));
  const restored = app.run('S.replacedAt=Date.now()-90*DAY_MS');
  await app.tap('sp', { p: 'backup' });
  assert.match(app.screen(), /data-a="dropWatch">Drop those watch entries/);
  await app.tap('dropWatch');
  await app.tap('dropWatch'); // the second tap confirms
  assert.equal(phone.lastPack().dropBefore, restored);
  arrive(app, phone, { ...meal('x1', app.run('today()')), at: restored - 60000 });
  assert.equal(app.json('entries(today())').length, 0);
  assert.doesNotMatch(app.screen(), /Drop those watch entries/);
});

test('nothing is added while data is being replaced, so the watch’s entries are not replaced with it', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const older = app.run('madeBackup()');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await pickFile(app, older);
  arrive(app, phone, meal('m1', app.run('today()')));
  assert.equal(phone.inbox.length, 1);
  await replace(app);
  assert.equal(app.json('entries(today())').length, 1);
  assert.deepEqual(phone.inbox, []);
});

test('undoing every watch entry of a set, its change too, leaves no numbers behind', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, setEntry('c1', '2020-03-02', '18:00', {}, 40, 3));
  arrive(app, phone, setEntry('c2', '2020-03-02', '18:01', {}, 45, 4));
  const undo = (id, of) => entryOf(id, '2020-03-02', '18:05', 'undo', { of });
  arrive(app, phone, undo('c3', 'c1'), undo('c4', 'c2'));
  assert.deepEqual(sets(app).map(x => [x.done, x.weight, x.reps]), [[false, null, null]]);
});

test('the watch’s Don’t save clears the numbers of a set it had unticked, also when the untick came first', async () => {
  const late = () => entryOf('d3', '2020-03-02', '18:09', 'undo', { of: 'd1' });
  const tick = () => setEntry('d1', '2020-03-02', '18:00', {}, 40, 3);
  const untick = () => entryOf('d2', '2020-03-02', '18:05', 'unset', { key: KEY });
  const kept = app => sets(app).map(x => [x.done, x.weight, x.reps]);
  for (const order of [[tick, untick], [untick, tick]]) {
    const phone = phoneInbox(), app = await watchWithProgram(phone);
    for (const made of order) arrive(app, phone, made());
    assert.deepEqual(kept(app), [[false, 40, 3]]);
    arrive(app, phone, late());
    assert.deepEqual(kept(app), [[false, null, null]]);
  }
});

test('the watch’s Don’t save also removes a set the program has no place for, when the untick came first', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone), key = { ...KEY, slot: 9 };
  arrive(app, phone, entryOf('f2', '2020-03-02', '18:05', 'unset', { key }));
  arrive(app, phone, setEntry('f1', '2020-03-02', '18:00', { slot: 9 }, 40, 3));
  assert.equal(app.json("S.training.blocks['made-up-a'].unfit").length, 1);
  arrive(app, phone, entryOf('f3', '2020-03-02', '18:09', 'undo', { of: 'f1' }));
  assert.equal(app.run("S.training.blocks['made-up-a'].unfit"), undefined);
});

test('numbers typed on the phone after the watch unticked a set stay through its Don’t save', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, setEntry('e1', '2020-03-02', '18:00', {}, 40, 3));
  arrive(app, phone, entryOf('e2', '2020-03-02', '18:05', 'unset', { key: KEY }));
  app.run(`(x=>{x.reps=5;byHand(x)})(S.training.blocks['made-up-a'].sets[0])`);
  arrive(app, phone, entryOf('e3', '2020-03-02', '18:09', 'undo', { of: 'e1' }));
  assert.deepEqual(sets(app).map(x => [x.done, x.reps]), [[false, 5]]);
});

test('a set ticked on the phone after the watch unticked it stands when the older watch set arrives', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, entryOf('o2', '2020-03-02', '18:05', 'unset', { key: KEY }));
  await app.tap('tab', { t: 'train' });
  await app.tap('trTick', { s: '0', i: '0' });
  const mine = sets(app);
  assert.equal(mine[0].early, undefined);
  arrive(app, phone, setEntry('o1', '2020-03-02', '18:00', {}, 40, 3));
  assert.deepEqual(sets(app).map(x => [x.done, x.at, x.date]), mine.map(x => [true, x.at, x.date]), 'the tick stands');
  assert.deepEqual(numbers(app), [40, 3], 'with the numbers lifted');
});

/* ---------- numbers a tick filled in, and an old skip ---------- */
const numbers = (app, set = 0) => (({ weight, reps }) => [weight, reps])(sets(app).find(x => x.set === set));
const tickHere = async (app, i = '0') => { await onTrain(app); app.run(`ui.tr={b:'made-up-a',c:0,d:0}`); await app.tap('trTick', { s: '0', i }); };
const typeHere = (app, field, value, i = '0') => app.fire('input', { dataset: { tw: field, s: '0', i }, value });

test('the watch’s numbers replace the ones a tick on the phone filled in', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await tickHere(app);
  const mine = sets(app)[0];
  assert.deepEqual([mine.weight, mine.reps], [11.34, 9], 'the suggestion');
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  assert.deepEqual(numbers(app), [33, 11]);
  assert.deepEqual([sets(app)[0].done, sets(app)[0].at, sets(app)[0].date], [true, mine.at, mine.date], 'the tick stays the phone’s');
  // the watch corrected the set, and what it sent comes in any order
  arrive(app, phone, setEntry('n3', '2020-03-02', '18:04', {}, 33, 12));
  arrive(app, phone, setEntry('n2', '2020-03-02', '18:02', {}, 32, 10));
  assert.deepEqual(numbers(app), [33, 12]);
  const file = app.json('JSON.parse(madeBackup())');
  assert.ok(app.run('!!readData(madeBackup())'), 'the backup opens');
  file.training.blocks['made-up-a'].sets[0].filled = { reps: { was: '9' } };
  assert.ok(!app.run(`readData(${JSON.stringify(JSON.stringify(file))})`), 'damaged');
});

test('a number the watch left blank keeps the one filled in', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await tickHere(app);
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, null, 11));
  assert.deepEqual(numbers(app), [11.34, 11]);
});

test('a number typed on the phone, before or after the tick, stands against an older watch set, and the other one is the watch’s', async () => {
  for (const before of [true, false]) {
    const phone = phoneInbox(), app = await watchWithProgram(phone);
    await onTrain(app);
    if (before) typeHere(app, 'reps', '6');
    await tickHere(app);
    if (!before) typeHere(app, 'reps', '6');
    arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
    assert.deepEqual(numbers(app), [33, 6]);
    typeHere(app, 'weight', '');
    arrive(app, phone, setEntry('n2', '2020-03-02', '18:05', {}, 34, 12));
    assert.deepEqual(numbers(app), [null, 6], 'also one cleared by hand');
  }
});

test('filled in numbers stay marked when the set is unticked, and the untick stands', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await tickHere(app);
  await tickHere(app);
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  assert.equal(sets(app)[0].done, false);
  await tickHere(app);
  assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, 33, 11]);
});

test('a weight from Use target or copied to an added set is not a typed one', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  await app.tap('trSheet', { s: '0' });
  await app.tap('trPanel', { p: 'how' });
  await app.tap('trUse', { s: '0' });
  await tickHere(app);
  await onExercise(app, '0', 'trAdd');
  await tickHere(app, '3');
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11), setEntry('n2', '2020-03-02', '18:03', { set: 3 }, 34, 10));
  assert.deepEqual([numbers(app), numbers(app, 3)], [[33, 11], [34, 10]]);
});

test('an Undo on the watch puts the filled in numbers back, and leaves the phone’s tick', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await tickHere(app);
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  arrive(app, phone, setEntry('n2', '2020-03-02', '18:01', {}, 33, 12));
  typeHere(app, 'weight', '70');
  const typed = numbers(app)[0];
  arrive(app, phone, entryOf('n3', '2020-03-02', '18:02', 'undo', { of: 'n1' }), entryOf('n4', '2020-03-02', '18:02', 'undo', { of: 'n2' }));
  assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, typed, 9]);
});

const unsetAt = (id, time) => entryOf(id, '2020-03-02', time, 'unset', { key: KEY });
const undoAt = (id, of) => entryOf(id, '2020-03-02', '18:30', 'undo', { of });

test('a delayed correction from the watch counts after a tick on the phone kept its first numbers', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  arrive(app, phone, unsetAt('n2', '18:03'));
  await tickHere(app);
  assert.deepEqual(numbers(app), [33, 11]);
  arrive(app, phone, setEntry('n3', '2020-03-02', '18:04', {}, 35, 8));
  assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, 35, 8]);
  arrive(app, phone, setEntry('n0', '2020-03-02', '17:58', {}, 30, 5));
  assert.deepEqual(numbers(app), [35, 8], 'an earlier one does not');
  arrive(app, phone, undoAt('n4', 'n3'));
  assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, 33, 11], 'an Undo puts back the numbers before');
  arrive(app, phone, setEntry('n5', '2020-03-02', '17:59', {}, 31, 6));
  assert.deepEqual(numbers(app), [33, 11], 'which are still the later ones');
  assert.ok(app.run('!!readData(madeBackup())'));
});

test('an Undo on the watch never blanks a set ticked on the phone since, in either order of arrival', async () => {
  for (const setFirst of [true, false]) {
    const phone = phoneInbox(), app = await watchWithProgram(phone);
    const both = [setEntry('n1', '2020-03-02', '18:00', {}, 33, 11), unsetAt('n2', '18:03')];
    for (const e of setFirst ? both : both.reverse()) arrive(app, phone, e);
    await tickHere(app);
    arrive(app, phone, undoAt('n3', 'n1'));
    assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, 33, 11]);
  }
  // one number typed before the set came, so the other one was blank until then
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, unsetAt('n2', '18:03'));
  await onTrain(app);
  typeHere(app, 'reps', '6');
  arrive(app, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  await tickHere(app);
  arrive(app, phone, undoAt('n3', 'n1'));
  assert.deepEqual([sets(app)[0].done, ...numbers(app)], [true, 33, 6]);
});

test('a set ticked before the mark existed keeps its numbers, as before', async () => {
  const phone = phoneInbox(), storage = memoryStorage(), app = await watchWithProgram(phone, storage);
  await tickHere(app);
  app.run(`delete blocks()['made-up-a'].sets[0].filled;save()`);
  const again = watchApp(phone, storage), was = sets(again);
  arrive(again, phone, setEntry('n1', '2020-03-02', '18:00', {}, 33, 11));
  assert.deepEqual(sets(again), was);
  assert.ok(again.run('!!readData(madeBackup())'));
});

test('a skip from the watch older than a ticked set of that exercise is ignored, and a later one counts', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const skip = (id, day, slot = 0) => entryOf(id, day, '18:00', 'skip', { key: { block: 'made-up-a', cycle: 0, day: 0, slot } });
  await tickHere(app);
  arrive(app, phone, skip('n1', '2020-03-02'), skip('n2', '2020-03-02', 1));
  assert.deepEqual(block(app, 'made-up-a').skips, { '0|0|1': true }, 'the other exercise has no set');
  assert.deepEqual(phone.inbox, []);
  assert.ok(phone.lastPack().added.includes('n1'), 'the watch is told it is in');
  arrive(app, phone, entryOf('n3', '2020-03-02', '18:01', 'undo', { of: 'n1' }));
  assert.equal(sets(app)[0].done, true);
  arrive(app, phone, { ...skip('n4', '2020-03-02'), at: Date.now() + 1000 });
  assert.equal(block(app, 'made-up-a').skips['0|0|0'], true);
});

/* Taps on the phone and the watch's entries in a made-up order, the same for a seed. The watch logs with the phone away,
   so its entries come late, in any order and some twice. Its numbers are 100 and up, never a suggestion or a typed one */
test('a random mix of taps and late watch entries keeps the lifted and the typed numbers and doubles nothing', async () => {
  const seeds = +process.env.MIX_SEEDS || 20;
  for (let seed = 1; seed <= seeds; seed++) {
    let n = seed * 7919;
    const rand = below => { n = (n * 48271) % 2147483647; return n % below; };
    const phone = phoneInbox(), storage = memoryStorage(), start = tapTime('2020-03-02', '18:00');
    let app = await watchWithProgram(phone, storage), sent = [], waits = [];
    const typed = {}, cameIn = {}, EX = ['wobble-press', 'teapot-row'];
    for (let step = 0; step < 40; step++) {
      const at = start + step * 60000, slot = rand(2), set = rand(2), k = slot + '.' + set, what = rand(10);
      const send = (kind, key, rest = {}) => waits.push({ ...entryOf(`m${step}`, '2020-03-02', '18:00', kind, { key: { block: 'made-up-a', cycle: 0, day: 0, slot, ...key }, ...rest }), at });
      if (rand(8) === 0) { app.fire('focusout', {}); app = watchApp(phone, storage); } // leaving saves what was typed
      setClock(app, new Date(at).toISOString());
      await onTrain(app);
      app.run(`ui.tr={b:'made-up-a',c:0,d:0}`);
      if (what < 3) { if (!block(app, 'made-up-a').skips[`0|0|${slot}`]) await app.tap('trTick', { s: '' + slot, i: '' + set }); }
      else if (what === 3) {
        app.fire('input', { dataset: { tw: 'reps', s: '' + slot, i: '' + set }, value: '' + (50 + step) });
        const x = sets(app).find(y => y.slot === slot && y.set === set);
        typed[k] = x.done ? { at, reps: 50 + step } : { at, open: true };
      } else if (what < 7) send('set', { set, exercise: EX[slot] }, { name: 'Made up', weight: 100 + step, reps: 100 + step });
      else if (what === 7) send('unset', { set, exercise: EX[slot] });
      else if (what === 8) send('skip', {});
      if (what === 9 || step === 39) { // the watch is near again: some or all of what waits comes in, and some of it twice
        const now = step === 39 ? waits : waits.filter(() => rand(2)), mixed = now.map(e => [rand(1000), e]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
        const before = new Map(sets(app).map(x => [x.slot + '.' + x.set, x])), had = block(app, 'made-up-a').skips;
        waits = waits.filter(e => !now.includes(e));
        for (const e of mixed) arrive(app, phone, e);
        arrive(app, phone, ...sent.filter(() => rand(4) === 0));
        sent = [...sent, ...now];
        for (const e of now) if (e.kind === 'set') (cameIn[e.key.slot + '.' + e.key.set] ||= []).push(e);
        for (const [slotKey] of Object.entries(block(app, 'made-up-a').skips)) if (!had[slotKey]) {
          const by = sent.find(e => e.id === block(app, 'made-up-a').skipFrom[slotKey]);
          assert.ok(![...before.values()].some(x => x.done && `0|0|${x.slot}` === slotKey && x.at > by.at && sets(app).some(y => y.slot === x.slot && y.set === x.set && y.at === x.at)), `seed ${seed}: an old skip`);
        }
      }
      const all = sets(app), where = `seed ${seed}, step ${step}`;
      assert.equal(new Set(all.map(x => [x.slot, x.set, x.exercise].join())).size, all.length, where + ': no set twice');
      for (const x of all) {
        const key = x.slot + '.' + x.set, t = typed[key], watch = cameIn[key] || [], last = watch.reduce((a, e) => (a && a.at > e.at ? a : e), null);
        if (last) assert.equal(x.weight, last.weight, `${where}: the weight of ${key} is the latest the watch logged`);
        if (last && !t) assert.equal(x.reps, last.reps, `${where}: the reps of ${key} are the latest the watch logged`);
        if (t && !t.open && !watch.some(e => e.at > t.at)) assert.equal(x.reps, t.reps, `${where}: the typed reps of ${key}`);
      }
    }
    assert.deepEqual(phone.inbox, [], `seed ${seed}`);
    assert.ok(app.run('!!readData(madeBackup())'), `seed ${seed}: the backup opens`);
  }
});

test('a weight from Health stands against an older watch weight and against its Undo', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const day = app.run('today()'), mine = () => app.run(`S.weights['${day}']`);
  const paste = async kg => { app.clipboard = `${day} weight=${kg}`; await fromPlus(app, 'paste'); };
  const weighed = (id, kg, at) => ({ ...entryOf(id, day, '00:00', 'weight', { kg }), at });
  await paste(180);
  const health = mine();
  arrive(app, phone, weighed('p1', 70, Date.now() - 60000));
  assert.equal(mine(), health, 'the older watch weight changes nothing');

  arrive(app, phone, weighed('p2', 75, Date.now() + 1000));
  assert.equal(mine(), 75);
  await paste(182);
  const newer = mine();
  arrive(app, phone, entryOf('p3', day, '00:00', 'undo', { of: 'p2' }));
  assert.equal(mine(), newer, 'the Undo on the watch leaves the Health weight');
});

test('a meal item edited on the phone stays when the watch undoes its entry', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const day = app.run('today()'), two = meal('q1', day);
  two.items = [two.items[0], { ...two.items[0], name: 'Test bread' }];
  arrive(app, phone, two);
  await editEntry(app, mealsOn(app, day)[0].id);
  app.run("document.querySelector('#eg').value='150';document.querySelector('#es').value='Dinner';document.querySelector('#ea').value=''");
  await app.tap('entryOk');
  arrive(app, phone, entryOf('q2', day, '12:30', 'undo', { of: 'q1' }));
  assert.deepEqual(mealsOn(app, day).map(e => [e.name, e.g, e.slot]), [['Test stew', 150, 'Dinner']]);
});

test('the pack names the day the Train tab would open on, not an earlier one left partly done', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const program = JSON.parse(PROGRAM_A);
  program.plans.usual.push({ ...program.plans.usual[1], name: 'Attic day' });
  await loadProgram(app, JSON.stringify(program));
  const day = app.run('today()');
  const done = (id, d, slot, set, exercise) => ({ ...setEntry(id, day, '10:00', { day: d, slot, set, exercise }), at: Date.now() });
  arrive(app, phone, done('t1', 0, 0, 0, 'wobble-press'), done('t2', 1, 0, 0, 'sofa-lift'), done('t3', 1, 0, 1, 'sofa-lift'));
  app.run('sendPack()');
  const { next, days } = phone.lastPack().program;
  assert.deepEqual(next, { cycle: 0, day: 2 });
  assert.deepEqual(next, app.json('(x => ({cycle: x.c, day: x.d}))(trStart(blocks()["made-up-a"]))'));
  assert.deepEqual(days.filter(d => d.cycle === 0).map(d => d.day), [0, 1, 2], 'day 2 was trained today, so it goes too');
});

test('the pack says what stands without a weight the watch logged', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run("S.weights['2030-01-01']=80;save()");
  arrive(app, phone, entryOf('s1', '2030-01-02', '07:00', 'weight', { kg: 81 }));
  app.run('sendPack()');
  assert.deepEqual(phone.lastPack().weight, { day: '2030-01-02', kg: 81, from: 's1', before: { day: '2030-01-01', kg: 80 } });
});

test('an entry sent again after a backup is restored on another phone is not added twice', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const sent = [meal('p1', '2030-01-01'), entryOf('p2', '2030-01-01', '07:00', 'weight', { kg: 81 })];
  arrive(app, phone, ...sent);
  const next = phoneInbox(), other = watchApp(next);
  await other.tap('tab', { t: 'settings' });
  await other.tap('sp', { p: 'backup' });
  await importFile(other, app.run('madeBackup()'));
  arrive(other, next, ...sent);
  assert.equal(mealsOn(other, '2030-01-01').length, 1);
  assert.deepEqual(other.json('S.weighed'), app.json('S.weighed'));
  assert.deepEqual(next.told.sort(), ['p1', 'p2']);
});

/* ---------- after a restore (docs/watch-sync.md, "After a restore") ---------- */
// The watch still holds these, and the phone had them all. It sends again what the pack asks for, as WatchStore does.
const sendAgain = (app, phone, entries) => {
  app.run('sendPack()');
  const { added, sendAgainFrom: from, dropBefore } = phone.lastPack();
  const again = entries.filter(e => from !== undefined && e.at >= Math.max(from, dropBefore) && !added.includes(e.id));
  for (const e of again) arrive(app, phone, e);
  arrive(app, phone, ...again); // twice, as the system may
  return again.map(e => e.id);
};
const restore = async (app, file) => { app.run(`openFile(${JSON.stringify(file)})`); await flush(); await replace(app); };
const blockA = app => app.json("(({program,...logs})=>logs)(blocks()['made-up-a'])");
// Set 1 and breakfast, a backup, then the rest of the evening.
const BEFORE = [meal('m1', '2030-01-01', '08:00', 300), setEntry('s1', '2030-01-01', '18:00')];
const AFTER = [
  meal('m2', '2030-01-01', '12:00'), entryOf('w1', '2030-01-01', '12:05', 'weight', { kg: 81 }),
  setEntry('s1b', '2030-01-01', '18:02', {}, 12, 8), setEntry('s2', '2030-01-01', '18:05', { set: 1 }), skipEntry('k1', '18:10', { slot: 1 }),
  entryOf('f1', '2030-01-01', '18:30', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, start: tapTime('2030-01-01', '17:55'), end: tapTime('2030-01-01', '18:30'), health: true }),
];
async function evening() {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  setClock(app, '2030-01-01T18:01:00');
  arrive(app, phone, ...BEFORE);
  const file = app.run('madeBackup()'), then = { block: blockA(app), meals: mealsOn(app, '2030-01-01') };
  setClock(app, '2030-01-01T19:00:00');
  arrive(app, phone, ...AFTER);
  return { phone, app, file, then };
}

test('after a restore the watch’s entries come back once each, and nothing is doubled', async () => {
  const { phone, app, file } = await evening();
  const evening1 = { block: blockA(app), kcal: app.run("sum(entries('2030-01-01')).kcal"), weights: app.json('S.weights') };
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), [], 'every entry the watch holds is listed');
  await restore(app, file);
  assert.equal(mealsOn(app, '2030-01-01').length, 1);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), AFTER.map(e => e.id));
  assert.deepEqual(blockA(app), evening1.block);
  assert.equal(app.run("sum(entries('2030-01-01')).kcal"), evening1.kcal);
  assert.deepEqual(app.json('S.weights'), evening1.weights);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), [], 'all confirmed');
});

// The iPhone's own backup brings back the saved data as it was. Nothing is tapped, so the page cannot tell.
test('after the iPhone is restored from its own backup the watch sends again what it holds, each once', async () => {
  const phone = phoneInbox(), storage = memoryStorage(), app = await watchWithProgram(phone, storage);
  setClock(app, '2030-01-01T18:01:00');
  arrive(app, phone, ...BEFORE);
  const backedUp = storage.getItem('fuel.v1');
  setClock(app, '2030-01-01T19:00:00');
  arrive(app, phone, ...AFTER);

  const restored = memoryStorage(), next = phoneInbox();
  restored.setItem('fuel.v1', backedUp);
  const other = watchApp(next, restored);
  setClock(other, '2030-01-01T20:00:00');
  assert.equal(mealsOn(other, '2030-01-01').length, 1);
  assert.deepEqual(sendAgain(other, next, [...BEFORE, ...AFTER]), AFTER.map(e => e.id));
  assert.equal(mealsOn(other, '2030-01-01').length, 2);
  assert.deepEqual(blockA(other), blockA(app));
  assert.deepEqual(other.json('S.weights'), app.json('S.weights'));
  // the same ids as on the old iPhone, so Apple Health replaces the meal and does not take it a second time
  const ids = a => a.json("entries('2030-01-01').map(e => e.id)");
  assert.deepEqual(ids(other), ids(app));
  assert.deepEqual(sendAgain(other, next, [...BEFORE, ...AFTER]), [], 'all confirmed');
  assert.equal(other.run('S.replacedAt'), undefined, 'and nothing says older data was brought back');
});

test('after Erase all data the watch sends nothing again', async () => {
  const { phone, app } = await evening();
  await eraseAll(app);
  await replace(app);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), []);
  assert.deepEqual(app.json('S.log'), {});
});

test('an undo the backup lacks takes its meal out again, and an entry undone before the restore stays out', async () => {
  const { phone, app, file } = await evening();
  const undos = [entryOf('u1', '2030-01-01', '18:40', 'undo', { of: 'm1' }), entryOf('u2', '2030-01-01', '18:41', 'undo', { of: 'm2' })];
  arrive(app, phone, ...undos);
  await restore(app, file);
  assert.equal(mealsOn(app, '2030-01-01').length, 1);
  sendAgain(app, phone, [...BEFORE, ...AFTER, ...undos]);
  assert.deepEqual(mealsOn(app, '2030-01-01'), []);
});

test('Drop those watch entries takes out what came back too, and leaves the backup and what was done since', async () => {
  const { phone, app, file, then } = await evening();
  await restore(app, file);
  sendAgain(app, phone, [...BEFORE, ...AFTER]);
  const since = meal('m3', '2030-01-01', '19:30', 150);
  setClock(app, '2030-01-01T19:31:00');
  arrive(app, phone, since);
  app.run('dropWatch()');
  // but for the mark that Apple Health has the workout, which the restore kept
  then.block.times['0|0'].health = true;
  assert.deepEqual(blockA(app), { ...then.block, saved: {}, skipFrom: {} }, 'set 1 has the numbers of the backup again');
  assert.deepEqual(mealsOn(app, '2030-01-01').map(e => e.kcal), [300, 150]);
  assert.deepEqual(app.json('S.weights'), {});
  assert.equal(phone.lastPack().sendAgainFrom, app.run('S.dropBefore'), 'nothing that was dropped');
  arrive(app, phone, ...AFTER);
  assert.deepEqual(mealsOn(app, '2030-01-01').map(e => e.kcal), [300, 150], 'a late copy changes nothing');

  // an older restore after that: what was dropped stays gone, and what was done since comes back
  setClock(app, '2030-01-01T20:00:00');
  await restore(app, file);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER, since]), ['m3']);
  assert.deepEqual(mealsOn(app, '2030-01-01').map(e => e.kcal), [300, 150]);
});

test('what was changed on the phone after an entry came back stays when the watch’s are dropped', async () => {
  const { phone, app, file } = await evening();
  await restore(app, file);
  sendAgain(app, phone, [...BEFORE, ...AFTER]);
  app.run(`{const x=blocks()['made-up-a'].sets.find(y=>y.set===1);x.weight=50;x.typed=Date.now();S.weights['2030-01-01']=79;save()}`);
  app.run('dropWatch()');
  assert.equal(sets(app).find(x => x.set === 1).weight, 50);
  assert.equal(app.json('S.weights')['2030-01-01'], 79);
  assert.equal(mealsOn(app, '2030-01-01').length, 1);
});

// Today, with Apple Health connected: a backup, then the watch's entries, the restore, and the entries again.
async function dropPhone(...entries) {
  const phone = writePhone(), watch = phoneInbox(), app = await connected(phone, memoryStorage(), watch);
  await loadProgram(app, PROGRAM_A);
  const file = app.run('madeBackup()'), t = app.run('today()'), at = (n, e) => ({ ...e, at: app.run('Date.now()') - n * 60000, day: t });
  const list = entries.map((e, i) => at(30 - i, e));
  arrive(app, watch, ...list);
  const turns = async () => { for (let i = 0; i < 12; i++) await flush(); }; // the safety copy takes a few
  app.run(`openFile(${JSON.stringify(file)})`); await turns(); await app.tap('repOk'); await turns();
  arrive(app, watch, ...list);
  assert.equal(app.json('S.late').length > 0, true);
  return { phone, watch, app, t };
}
const slotA = app => app.run("trSlot(blocks()['made-up-a'],0,0,0).id");

test('a weight typed on the phone after the watch’s came back is still written to Health when the watch’s are dropped', async () => {
  const { phone, app, t } = await dropPhone(entryOf('w1', '2030-01-01', '07:00', 'weight', { kg: 81 }));
  typeWeight(app, 176);
  const typed = app.json('[S.weights,S.weightBy,S.weightTyped,S.weighed]');
  app.run('dropWatch()');
  assert.deepEqual(app.json('[S.weights,S.weightBy,S.weightTyped,S.weighed]'), typed);
  assert.deepEqual(kgHeld(app, phone), [[t, app.json('S.weights')[t]]]);
});

test('a newer weight from the watch is still written to Health when the older ones are dropped, and with none the day is empty', async () => {
  for (const newer of [true, false]) {
    const { phone, watch, app, t } = await dropPhone(entryOf('w1', '2030-01-01', '07:00', 'weight', { kg: 81 }));
    if (newer) arrive(app, watch, { ...entryOf('w2', t, '07:00', 'weight', { kg: 79 }), at: app.run('S.replacedAt') + 1 });
    app.run('dropWatch()');
    assert.deepEqual(kgHeld(app, phone), newer ? [[t, 79]] : []);
    if (!newer) assert.deepEqual(app.json('[S.weights,S.weightTyped,S.weighed]'), [{}, {}, {}]);
  }
});

test('a swap that came back stays while a later set of that exercise is in the slot, from the phone or the watch', async () => {
  const back = swapped('s1');
  for (const later of ['phone', 'watch', 'none']) {
    const { watch, app, t } = await dropPhone(back);
    assert.equal(slotA(app), 'alt:mop-twirl');
    if (later === 'phone') app.run("ui.tr={b:'made-up-a',c:0,d:0};trToggle(0,1);save()");
    if (later === 'watch') arrive(app, watch, { ...swapped('s2', 1), at: app.run('S.replacedAt') + 1, day: t });
    app.run('dropWatch()');
    assert.equal(slotA(app), later === 'none' ? 'wobble-press' : 'alt:mop-twirl', later);
    assert.deepEqual(sets(app).filter(x => x.done).map(x => [x.set, x.exercise]), later === 'none' ? [] : [[1, 'alt:mop-twirl']], later);
    const b = block(app, 'made-up-a');
    assert.equal(!!b.times['0|0'], later !== 'none', 'a set that stays keeps the times of its workout');
  }
});

test('an exercise skipped again on the phone stays skipped when the watch’s skip is dropped', async () => {
  const { app } = await dropPhone(skipEntry('k1', '18:10'));
  app.run("ui.tr={b:'made-up-a',c:0,d:0};A.trBack({s:0});A.trSkip({s:0})");
  app.run('dropWatch()');
  assert.equal(block(app, 'made-up-a').skips['0|0|0'], true);
});

test('a finish that came back is dropped, and with a newer set the workout keeps the times Health has', async () => {
  const { phone, watch, app, t } = await dropPhone(setEntry('s1', '2030-01-01', '18:00'));
  const at = app.run('S.replacedAt');
  arrive(app, watch, { ...entryOf('f1', t, '18:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, start: at - 36e5, end: at - 1000, health: true }), at: at - 1000 });
  arrive(app, watch, { ...setEntry('s2', t, '18:00', { set: 1 }), at: at + 1 });
  assert.equal(app.run("trSaved(blocks()['made-up-a'],0,0)"), true);
  app.run('dropWatch()');
  assert.equal(app.run("trSaved(blocks()['made-up-a'],0,0)"), false);
  assert.deepEqual(block(app, 'made-up-a').times['0|0'], { start: at - 36e5, end: at - 1000, health: true, offset: zoneAt(at - 36e5) });
  app.run("for(const s of [0,1,2,3,4,5,6,7])blocks()['made-up-a'].skips['0|0|'+s]=true"); // done, so the phone would write it now
  assert.deepEqual(heldOf(app, phone, 'workout'), []);
});

test('a dropped finish that Health lacks leaves older times that cover a set ticked on the phone since', async () => {
  const finish = entryOf('f1', '2030-01-01', '18:20', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, start: tapTime('2030-01-01', '17:55'), end: tapTime('2030-01-01', '18:20') });
  for (const [ticked, end] of [['18:30', '18:30'], ['23:00', '18:00']]) { // the second is another sitting
    const phone = phoneInbox(), app = await watchWithProgram(phone);
    setClock(app, '2030-01-01T18:01:00');
    arrive(app, phone, setEntry('s1', '2030-01-01', '18:00'));
    const file = app.run('madeBackup()');
    setClock(app, '2030-01-01T18:25:00');
    arrive(app, phone, finish);
    await restore(app, file);
    sendAgain(app, phone, [finish]);
    setClock(app, `2030-01-01T${ticked}:00`);
    app.run("ui.tr={b:'made-up-a',c:0,d:0};trToggle(0,1);save()");
    app.run('dropWatch()');
    assert.deepEqual(block(app, 'made-up-a').times['0|0'], { start: tapTime('2030-01-01', '18:00'), end: tapTime('2030-01-01', end), offset: zoneAt(tapTime('2030-01-01', '18:00')) }, ticked);
  }
});

test('what was erased does not come back, not after a restore that follows either', async () => {
  const { phone, app, file } = await evening();
  await eraseAll(app);
  await replace(app);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), []);
  const since = meal('m4', '2030-01-01', '19:10', 100);
  setClock(app, '2030-01-01T19:20:00');
  arrive(app, phone, since);
  await restore(app, file);
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER, since]), ['m4'], 'only what was done after the erase');
  assert.deepEqual(mealsOn(app, '2030-01-01').map(e => e.kcal), [300, 100]);
});

test('entries on their way again when all is erased stay out', async () => {
  const { phone, app, file } = await evening();
  await restore(app, file);
  setClock(app, '2030-01-01T19:05:00');
  await eraseAll(app);
  await replace(app);
  arrive(app, phone, ...AFTER);
  assert.deepEqual(app.json('[S.log,S.weights]'), [{}, {}]);
  assert.deepEqual(phone.inbox, []);
});

test('a backup from before the watch and training brings the food back, and leaves the phone’s training alone', async () => {
  const { phone, app, file } = await evening();
  const { synced, weighed, training, ...older } = JSON.parse(file);
  older.log = {};
  app.run(`{const b=blocks()['made-up-a'];delete b.skips['0|0|1'];delete b.skipFrom['0|0|1'];save()}`); // brought back on the phone
  const block = blockA(app);
  await restore(app, JSON.stringify(older));
  assert.deepEqual(sendAgain(app, phone, [...BEFORE, ...AFTER]), ['m1', 'm2', 'w1']);
  assert.deepEqual(blockA(app), block);
  assert.deepEqual(mealsOn(app, '2030-01-01').map(e => e.kcal), [300, 400]);
  assert.deepEqual(app.json('S.weights'), { '2030-01-01': 81 });
});

test('a watch set for another exercise swaps the slot, unless the phone ticked a later set there', async () => {
  const slot = app => app.run("exIn(blocks()['made-up-a'],'0|0|0',slotAt(blocks()['made-up-a'].program,'0|0|0'))");
  const other = setEntry('q1', '2020-03-02', '18:00', { exercise: 'alt:mop-twirl' });
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, other);
  assert.equal(slot(app), 'alt:mop-twirl');

  const phone2 = phoneInbox(), app2 = await watchWithProgram(phone2);
  await app2.tap('tab', { t: 'train' });
  await app2.tap('trTick', { s: '0', i: '1' });
  arrive(app2, phone2, other);
  assert.equal(slot(app2), 'wobble-press');
  assert.deepEqual(sets(app2).map(x => [x.exercise, x.done]).sort(), [['alt:mop-twirl', true], ['wobble-press', true]]);
});

const takenBack = (id, of) => entryOf(id, '2020-03-02', '18:09', 'undo', { of });

test('when the watch takes back every set of a swapped-in exercise, the slot gets back what it held', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, swapped('s1'), swapped('s2', 1, '18:01'));
  arrive(app, phone, entryOf('s3', '2020-03-02', '18:05', 'unset', { key: { ...KEY, exercise: 'alt:mop-twirl' } }));
  const packed = () => phone.lastPack().program.days.find(d => d.cycle === 0 && d.day === 0).exercises[0];
  app.run('sendPack()');
  assert.equal(packed().before, 'wobble-press', 'the watch learns what will come back');
  const again = watchApp(phone, app.localStorage); // what the slot held is saved with the data
  arrive(again, phone, takenBack('s4', 's1'));
  assert.equal(slotHolds(again), 'alt:mop-twirl', 'the other set still holds the slot');
  arrive(again, phone, takenBack('s5', 's2'));
  assert.equal(slotHolds(again), 'wobble-press');
  assert.deepEqual(again.json("S.training.blocks['made-up-a'].swaps"), {});
  again.run('sendPack()');
  assert.deepEqual([packed().exercise, packed().swapped, packed().before], ['wobble-press', undefined, undefined]);

  // he had swapped on the phone, and a watch set of the programmed exercise took the slot
  const phone2 = phoneInbox(), app2 = await watchWithProgram(phone2);
  app2.run("blocks()['made-up-a'].swaps['0|0|0']='alt:mop-twirl';save()");
  arrive(app2, phone2, setEntry('t1', '2020-03-02', '18:00'));
  assert.equal(slotHolds(app2), 'wobble-press');
  arrive(app2, phone2, takenBack('t2', 't1'));
  assert.equal(slotHolds(app2), 'alt:mop-twirl');
});

test('a backup made after a watch swap still knows what the slot held', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, swapped('w1'));
  const backup = app.run('madeBackup()');
  const phone2 = phoneInbox(), app2 = watchApp(phone2);
  await app2.tap('tab', { t: 'settings' });
  await app2.tap('sp', { p: 'backup' });
  await importFile(app2, backup);
  assert.equal(slotHolds(app2), 'alt:mop-twirl');
  arrive(app2, phone2, takenBack('w2', 'w1'));
  assert.equal(slotHolds(app2), 'wobble-press');
});

test('a swap made or used on the phone stays when the watch takes its sets back', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, swapped('u1'));
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '1' }); // a set of it done on the phone
  arrive(app, phone, takenBack('u2', 'u1'));
  assert.equal(slotHolds(app), 'alt:mop-twirl');

  const phone2 = phoneInbox(), app2 = await watchWithProgram(phone2);
  arrive(app2, phone2, swapped('v1'));
  await onTrain(app2);
  await app2.tap('trOriginal', { s: '0' }); // away and back again, on the phone
  await onExercise(app2, '0', 'trSwap');
  await app2.tap('trSwapTo', { id: 'alt:mop-twirl' });
  arrive(app2, phone2, swapped('v2', 0, '23:00'));
  arrive(app2, phone2, takenBack('v3', 'v2'));
  assert.equal(slotHolds(app2), 'alt:mop-twirl');
});

test('every handled entry is recorded, and confirmed again each time it arrives', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const sent = [meal('r1', '2030-01-01'), entryOf('r2', '2030-01-01', '12:30', 'undo', { of: 'r1' }),
    setEntry('r3', '2030-01-01', '13:00', { slot: 9 })];
  arrive(app, phone, ...sent);
  assert.deepEqual(Object.keys(app.json('S.synced')).sort(), ['r1', 'r2', 'r3']);
  for (const e of sent) { // each alone, as when a confirmation was lost
    phone.told.length = 0;
    arrive(app, phone, e);
    assert.ok(phone.told.includes(e.id), e.id);
  }
  assert.equal(mealsOn(app, '2030-01-01').length, 0, 'the undone meal stays dropped');
  assert.equal(app.json("S.training.blocks['made-up-a'].unfit").length, 1);
  assert.deepEqual(phone.inbox, []);
});

test('a number typed on a ticked set stands against an older watch tick, and a removed set the watch ticked comes back', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const day = app.run('today()'), first = () => sets(app).find(x => x.set === 0);
  await app.tap('tab', { t: 'train' });
  await app.tap('trTick', { s: '0', i: '0' });
  const now = Date.now();
  app.run(`S.training.blocks['made-up-a'].sets[0].at=${now - 120000}`);
  app.fire('input', { dataset: { tw: 'reps', s: '0', i: '0' }, value: '6' });
  arrive(app, phone, { ...setEntry('s1', day, '12:00', {}, 40, 9), at: now - 60000 });
  assert.equal(first().reps, 6, 'the watch ticked before the correction');
  assert.notEqual(app.run('madeBackup()'), null);
  arrive(app, phone, { ...setEntry('s2', day, '12:00', {}, 40, 8), at: Date.now() + 60000 });
  assert.equal(first().reps, 8, 'and a later tick wins');

  await onExercise(app, '0', 'trRemove');
  arrive(app, phone, setEntry('s3', '2020-03-02', '18:00', { set: 2 }));
  assert.equal(sets(app).find(x => x.set === 2).done, true);
  assert.equal(app.run("trSlot(blocks()['made-up-a'],0,0,0).rows"), 3);
});

test('a watch set from before the phone’s ticks takes its own day, and only widens the workout', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const set = i => sets(app).find(x => x.set === i);
  const times = () => app.json("S.training.blocks['made-up-a'].times['0|0']");
  await app.tap('tab', { t: 'train' });
  await app.tap('trTick', { s: '0', i: '1' });
  const mine = set(1).at;
  arrive(app, phone, setEntry('t1', '2020-03-02', '18:00'));
  assert.equal(set(0).date, '2020-03-02');
  const offset = zoneAt(mine); // noted at the first set, and it stays
  assert.deepEqual(times(), { start: mine, end: mine, offset });
  // within 4 hours before the phone's tick: one workout, which starts earlier and ends where it did
  arrive(app, phone, { ...setEntry('t2', '2020-03-03', '10:00', { set: 2 }), at: mine - 3600000 });
  assert.deepEqual(times(), { start: mine - 3600000, end: mine, offset });
  assert.deepEqual([set(1).date, set(2).date], ['2020-03-03', '2020-03-03']);
});

test('an entry more than 60 days old is added once, and its id is kept 60 days from then', () => {
  const phone = phoneInbox(), app = watchApp(phone);
  const old = [meal('u1', '2020-03-02'), entryOf('u2', '2020-03-02', '07:00', 'weight', { kg: 82 })];
  arrive(app, phone, ...old);
  arrive(app, phone, meal('u3', '2030-01-01')); // a later entry is when old ids are cleared
  arrive(app, phone, ...old);
  assert.equal(mealsOn(app, '2020-03-02').length, 1);
  // a weight's time is not cleared with age, so an older one still does not replace it
  arrive(app, phone, entryOf('u4', '2020-03-02', '06:00', 'weight', { kg: 90 }));
  assert.equal(app.run("S.weights['2020-03-02']"), 82);
  app.run('S.synced.u1=Date.now()-61*DAY_MS');
  arrive(app, phone, meal('u5', '2030-01-01'));
  assert.equal(app.run("'u1' in S.synced"), false);
});

test('while a snapshot is on offer the watch’s entries wait, and Restore or Dismiss adds them', async () => {
  for (const answer of ['recover', 'recoverNo']) {
    const { db, storage } = await damagedWithSnapshot(), phone = phoneInbox();
    const app = openApp(storage, db, undefined, phone), day = app.run('today()');
    arrive(app, phone, meal('v1', day));
    await app.tap('saveBad');
    await settle();
    app.run('window.fuelArrived()');
    assert.match(app.screen(), /No data here yet/);
    assert.equal(phone.inbox.length, 1, 'not added to the starter data');

    const again = openApp(storage, db, undefined, phone);
    assert.equal(phone.inbox.length, 1, 'nor before the next open has found the snapshot');
    await settle();
    assert.deepEqual([phone.inbox.length, phone.told], [1, []]);
    await again.tap(answer);
    if (answer === 'recover') await again.tap('repOk');
    await settle();
    assert.deepEqual(phone.inbox, []);
    const lunch = again.json(`entries('${day}')`);
    assert.equal(lunch.filter(e => e.from === 'v1').length, 1);
    assert.equal(lunch.length, answer === 'recover' ? 3 : 1);
  }
});

test('a phone found empty holds the watch’s entries while it offers a snapshot, and adds them when it has none', async () => {
  const before = openApp(), db = memoryDb(), none = phoneInbox();
  const plain = openApp(memoryStorage(), memoryDb(), undefined, none);
  arrive(plain, none, meal('w1', '2030-01-01'));
  await settle();
  assert.deepEqual(none.inbox, []);

  await logByPaste(before, LINES);
  await putSnap(openApp(memoryStorage(), db), 'auto-2020-01-01', 1, JSON.stringify(before.json('S')));
  const phone = phoneInbox(), app = openApp(memoryStorage(), db, undefined, phone);
  arrive(app, phone, meal('w2', '2030-01-01'));
  await settle();
  assert.match(app.screen(), /No data here yet/);
  assert.equal(phone.inbox.length, 1);
});

test('the pack lists saved meals and recent foods most logged first', async () => {
  const phone = phoneInbox(), app = watchApp(phone);
  app.run(`const made=id=>({id,name:id,kcal:100,p:10,c:10,f:1}),meal=(name,id)=>({id:name,name,items:[{foodId:id,g:100}]});
    S.foods=['toast','wrap','eggs','stew'].map(made);
    S.meals=[meal('Old bowl','stew'),meal('Shake','stew'),meal('Big plate','stew')];
    let n=0;const ate=(ago,foodId,group,slot='Lunch')=>{const k=addDays(today(),-ago);
      (S.log[k]||(S.log[k]={entries:[]})).entries.push({id:'e'+n++,slot,foodId,name:foodId,g:100,kcal:100,p:10,c:10,f:1,...(group?{group}:{})})};
    ate(3,'wrap');ate(2,'wrap');ate(1,'eggs');ate(0,'toast');
    ate(2,'stew','Shake','Breakfast');ate(1,'stew','Shake','Breakfast');
    ate(1,'stew','Big plate');ate(1,'toast','Big plate');ate(1,'eggs','Big plate');
    ate(40,'stew','Old bowl');ate(41,'stew','Old bowl');ate(42,'stew','Old bowl')`);
  app.run('sendPack()');
  const { saved, recent } = phone.lastPack();
  assert.deepEqual(saved.map(m => m.name), ['Shake', 'Big plate', 'Old bowl'], 'a meal of three foods is one use, and old uses do not count');
  assert.deepEqual(recent.map(m => m.name), ['wrap', 'toast', 'eggs'], 'a tie keeps the newest first');
});

// The pack is written by the page and read by the watch: apple/FuelCore decodes this same file.
const PACK_FIXTURE = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack.json', import.meta.url);
test('the pack holds the targets, today, the meals and the days left, as the page works them out', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  app.run(`S.foods=[{id:'madeup1',name:'Test stew',kcal:133,p:10,c:13,f:4}];
    S.meals=[{id:'meal1',name:'Made-up bowl',items:[{foodId:'madeup1',g:300}]}];
    S.log[today()]={entries:[{id:'e1',slot:'Lunch',foodId:'madeup1',name:'Test stew',g:200,kcal:266,p:20,c:26,f:8}]};
    S.weights={'2030-01-01':82.5};S.targets.trainOn=true;S.targets.trainKcal=2900;S.synced={a1:1893502800000};
    setNote('wobble-press','Elbows in. Seat at 4.')`);
  arrive(app, phone, setEntry('n1', '2030-01-01', '18:00'), skipEntry('n2', '18:05', { cycle: 1, slot: 1 }));
  app.run('sendPack()');
  const pack = { ...phone.lastPack(), at: 1893506400000, day: '2030-01-01' };
  if (process.env.UPDATE_FIXTURES) writeFileSync(PACK_FIXTURE, JSON.stringify(pack, null, 1) + '\n');
  assert.deepEqual(pack, JSON.parse(readFileSync(PACK_FIXTURE, 'utf8')), 'run with UPDATE_FIXTURES=1 if the pack changed on purpose');

  const [first] = pack.program.days;
  assert.deepEqual(pack.program.days.map(d => [d.cycle, d.day]), [[0, 0], [0, 1], [1, 0], [1, 1]], 'this cycle and the next');
  assert.deepEqual(pack.program.next, { cycle: 0, day: 0 });
  const press = first.exercises[0];
  assert.equal(press.rest, 105);
  assert.equal(press.myNote, 'Elbows in. Seat at 4.');
  assert.ok(!('myNote' in first.exercises[1]), 'an exercise with no note has no field');
  assert.equal(press.warmups.length, 2);
  assert.match(press.target, /^Target: /);
  assert.deepEqual(press.rows.map(r => r.done), [true, false, false]);
  assert.deepEqual(pack.targets.train, { kcal: 2900, p: 190, c: 366, f: 75 });
  assert.ok(!('loadLook' in pack), 'the Load look is gone');
  const skipped = pack.program.days[2].exercises[1];
  assert.deepEqual([skipped.skipped, skipped.skipFrom], [true, 'n2']);
  assert.ok(!('skipFrom' in press), 'an exercise that is not skipped has no field');
});

test('the pack holds the readings ticked in Edit, in his order, and a change there sends a new one', async () => {
  const phone = phoneInbox(), storage = memoryStorage(), app = watchApp(phone, storage);
  app.run('sendPack()');
  assert.deepEqual(phone.lastPack().chosen, ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'], 'the six of a new install');
  app.run('editNumbers()'); // the sheet that Edit on Today opens
  let queued = null; // the harness runs no timers, so the pack that waits is kept here
  app.context.setTimeout = run => { queued = run; return 1; };
  const after = async (action, data) => {
    const sent = phone.packs.length;
    queued = null;
    await app.tap(action, data);
    assert.ok(queued, `${action} ${data.id} queues a pack`);
    queued();
    assert.equal(phone.packs.length, sent + 1);
    return phone.lastPack().chosen;
  };
  assert.deepEqual(await after('bodyRow', { id: 'weight' }), ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'weight']);
  assert.deepEqual(await after('bodyMove', { id: 'weight', n: '-1' }), ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'weight', 'burn']);
  for (const id of ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'weight']) await after('bodyRow', { id });
  assert.deepEqual(await after('bodyRow', { id: 'burn' }), [], 'none ticked is an empty list, not a missing field');
  const again = watchApp(phone, storage);
  again.run('sendPack()');
  assert.deepEqual(phone.lastPack().chosen, [], 'it stays over a reload');
});

// A pack the watch cannot read leaves it with nothing. So each field the watch asks for is held against data that is odd
// and still opens: Swift takes no null, no missing field, no fraction for a whole number, and no half of an emoji.
const ODD_FIXTURE = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack-odd.json', import.meta.url);
const HALF = '\ud83c'; // the first half of an emoji, as a cut in its middle leaves it
const oddProgram = () => {
  const p = JSON.parse(PROGRAM_A);
  p.unit = 'kg';
  p.warmup = { ramp: { 1: [{ percent: 47.5, reps: 'easy, until warm' }], 2: [{ percent: 35, reps: '9' }, { percent: 66.6, reps: '3-5' }] } }; // no general, rest or roundTo
  delete p.history; delete p.volume; delete p.guide; delete p.minuteCap;
  p.exercises['alt:mop-twirl'].name = 'Mop twirl ' + HALF;
  const [first] = p.plans.usual;
  delete first.minutes; delete first.slots[0].rest; delete first.slots[0].step;
  first.slots[0].reps = '6–8, then rest'; first.slots[0].rest = 62.5;
  p.cycles.forEach(c => { delete c.name; });
  return JSON.stringify(p);
};
const ODD_STATES = {
  'a new phone': '',
  'nothing but the food log': 'S.meals=[];S.foods=[];S.weights={}',
  'targets of zero, by percent': "Object.assign(S.targets,{kcal:0,p:0,c:0,f:0,mode:'pct',trainOn:true,trainFrom:'rest',trainDays:3,trainKcal:0})",
  'a marked day and nothing eaten': "S.log[today()]={entries:[],train:false}",
  'fractions, a deleted food, and no grams': `S.foods=[{id:'f1',name:'Stew ${HALF}',kcal:133.3333333333,p:0,c:0.1,f:1e-9}];
    S.meals=[{id:'m1',name:'${HALF} bowl',items:[{foodId:'f1',g:0.1},{foodId:'gone',g:10},{foodId:'f1',g:0}]},{id:'m2',name:'',items:[]}];
    S.log[today()]={entries:[{id:'e1',slot:'Lunch',foodId:'gone',name:'Gone',g:0,kcal:1/3,p:0,c:0,f:0,amt:'one ${HALF}'}]};S.weights={'2030-01-01':82.123456789}`,
};
const ODD_TRAINING = {
  'no set yet': '',
  'sets with holes, more sets than planned, no numbers, halves': `for(const [set,rest] of [[0,{weight:null,reps:null,done:true}],[4,{weight:20.4116,reps:8.5,done:true}],[2,{weight:null,reps:7,done:false}]])
    b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set,exercise:'wobble-press',name:'Wobble press',date:null,...rest});
    setNote('wobble-press','Seat at 4 ${HALF}')`,
  'a swap, a cut, a skip and a rest of his own': `b.swaps['0|0|0']='alt:mop-twirl';b.cuts['0|0|0']=9;b.cutFor['0|0|0']='alt:mop-twirl';b.skips['0|0|1']=true;b.skipFrom={'0|0|1':'n1'};
    b.swapFrom={'0|0|0':{was:'wobble-press',to:'alt:mop-twirl'}};b.rest['alt:mop-twirl']=33.3;b.steps['alt:mop-twirl']=0`,
  'warm-ups added, ticked and changed': `b.warmCounts['0|0|0']=99;b.warmTicks['0|0|0']=[true];
    b.warmSets.push({cycle:0,day:0,slot:0,set:1,exercise:'wobble-press',weight:0,reps:2.5,done:false})`,
  'every day done': `for(const x of trDays(b)){(b.saved||(b.saved={}))[trKey(x.c,x.d)]='n1'}`,
  'one answer after lifting': `b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',name:'Wobble press',weight:20,reps:8,done:true,date:today(),at:1});
    b.felt={'0|0':{effort:7}}`,
};
test('the watch can read every field of a pack made from odd data', async () => {
  const types = packTypes(), seen = new Set(), last = {};
  for (const [name, fields] of [['Pack', 'body'], ['Pack', 'added'], ['Exercise', 'rest'], ['Choice', 'rows'], ['Item', 'foodId'], ['Row', 'done']]) assert.ok(types[name][fields], `${name}.${fields} is read from Pack.swift`);
  for (const [state, code] of Object.entries(ODD_STATES)) {
    for (const [training, more] of [['no program', null], ...Object.entries(ODD_TRAINING)]) {
      const phone = phoneInbox(), app = watchApp(phone);
      setClock(app, '2030-01-01T12:00:00');
      if (more !== null) await loadProgram(app, oddProgram());
      app.run(code);
      if (more !== null) app.run(`{const b=blocks()['made-up-a'];${more}}`);
      app.run('save();sendPack()');
      assert.equal(app.run('okData(JSON.parse(JSON.stringify(S)))'), true, `${state}, ${training}: data that opens`);
      assert.deepEqual(packFaults(phone.lastPack(), types, seen), [], `${state}, ${training}`);
      last[state + training] = phone.lastPack();
    }
  }
  const asked = Object.entries(types).filter(([name]) => name in { Pack: 1, Macros: 1, Targets: 1, Meal: 1, Weight: 1, Program: 1, Position: 1, Workout: 1, Step: 1, Rest: 1, Exercise: 1, Load: 1, Row: 1, Warmup: 1, Choice: 1, Item: 1 })
    .flatMap(([name, fields]) => Object.entries(fields).filter(([, type]) => !type.endsWith('?')).map(([field]) => `${name}.${field}`));
  assert.deepEqual(asked.filter(field => !seen.has(field) && !field.startsWith('Step.')), [], 'every field the watch asks for had a value to check');
  const pack = { ...last['fractions, a deleted food, and no gramssets with holes, more sets than planned, no numbers, halves'], at: 1893506400000, day: '2030-01-01' };
  if (process.env.UPDATE_FIXTURES) writeFileSync(ODD_FIXTURE, JSON.stringify(pack, null, 1) + '\n');
  assert.deepEqual(pack, JSON.parse(readFileSync(ODD_FIXTURE, 'utf8')), 'run with UPDATE_FIXTURES=1 if the pack changed on purpose');
});

test('a text cut in the middle of an emoji keeps the rest of the pack, and the data keeps the text', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  app.run(String.raw`setNote('wobble-press','Seat 4 \ud83c');setNote('teapot-row','A \\ud83c typed out, and a whole 🍕');save();sendPack()`);
  const [press, row] = phone.lastPack().program.days[0].exercises;
  assert.deepEqual([press.myNote, row.myNote], ['Seat 4 \ufffd', 'A \\ud83c typed out, and a whole 🍕']);
  assert.equal(app.run("noteOf('wobble-press')"), 'Seat 4 ' + HALF);
});

// The rules are in FuelCore, where PackOutboxTests.swift tests them. This is where the apps call them.
test('the apps send the pack each time it can go, and ask for it on a watch that has none', () => {
  const phone = read('apple/Phone/PhoneLink.swift'), model = read('apple/Watch/WatchModel.swift'), food = read('apple/Watch/Food/FoodScreen.swift');
  const body = (swift, name) => swift.split(name)[1].split('\n    }\n')[0];
  assert.match(phone, /selector: #selector\(shown\), name: UIApplication\.willEnterForegroundNotification/);
  assert.match(body(phone, 'func shown()'), /outbox\.again\(\)/);
  assert.match(body(phone, 'activationDidCompleteWith'), /outbox\.again\(\)/);
  assert.match(phone, /func sessionWatchStateDidChange\(_ session: WCSession\) \{ outbox\.watchChanged\(\) \}/);
  assert.match(body(phone, 'didReceiveMessage'), /replyHandler\(outbox\.answer\(message\)/);
  assert.match(body(model, 'func retry()'), /askForPack\(tapped: true\)/);
  assert.match(body(model, 'activationDidCompleteWith'), /askQuietly\(\)/);
  assert.match(body(model, 'func askForPack('), /store\.pack == nil/);
  const message = food.split('struct NoPack')[1];
  assert.ok(message.indexOf('unread != nil') < message.indexOf('No data yet'), 'one that cannot be read is not called no data');
});

test('the pack reads the sets once, sorted by exercise, and is the same as when it searches them all', async () => {
  const app = await watchWithProgram();
  setClock(app, '2030-03-01T12:00:00');
  app.run(`{const b=blocks()['made-up-a'];
    for(const x of trDays(b).slice(0,-2))trDay(b,x.c,x.d).slots.forEach((s,i)=>{for(let n=0;n<s.sets;n++)
      b.sets.push({block:'made-up-a',cycle:x.c,day:x.d,slot:i,set:n,exercise:i%3===2?'alt:mop-twirl':s.exercise,name:'Made up',weight:20+x.c+n,reps:8+n,done:n%4!==3,date:addDays('2030-02-01',x.c*3+x.d),at:1896000000000+x.c*1e6+n})});
    b.sets.reverse()}`); // not in the order of the program
  assert.ok(app.run("blocks()['made-up-a'].sets.length") > 5);
  assert.equal(app.run('JSON.stringify(makePack())'), app.run('JSON.stringify(packNow())'));
  assert.equal(app.run('sortedSets'), null, 'the lists are only for making the pack');

  // sets of an exercise and a day the pack does not ask for: more of them must not mean more reading of each
  app.run(`{const b=blocks()['made-up-a'];reads=0;
    for(let i=0;i<50;i++)b.sets.push(Object.defineProperty({cycle:0,day:9,slot:9,set:0,done:true,weight:1,reps:1,date:'2030-02-01',at:1},'exercise',{enumerable:true,get(){reads++;return 'sofa-lift-2'}}))}`);
  app.run('packNow()');
  const before = app.run('reads');
  app.run('reads=0;makePack()');
  assert.equal(app.run('reads'), 50, 'once each, to sort them');
  assert.ok(before >= 200, `the search read them ${before} times`);
});

// docs/watch-sync.md, "Who skipped an exercise": the pack names the watch's skip, and an undo of an older one changes nothing.
test('the pack names the watch entry behind a skip, and none once the iPhone brought it back and skipped it again', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await app.tap('tab', { t: 'train' });
  const skip = () => { app.run('sendPack()'); const x = phone.lastPack().program.days[0].exercises[0]; return [x.skipped, x.skipFrom]; };
  assert.deepEqual(skip(), [false, undefined]);
  arrive(app, phone, skipEntry('k1', '12:00'));
  assert.deepEqual(skip(), [true, 'k1']);
  await app.tap('trSheet', { s: '0' });
  await app.tap('trBack', { s: '0' });
  assert.deepEqual(skip(), [false, undefined]);
  await app.tap('trSheet', { s: '0' });
  await app.tap('trSkip', { s: '0' });
  assert.deepEqual(skip(), [true, undefined]);
  arrive(app, phone, entryOf('k2', '2030-01-01', '12:10', 'undo', { of: 'k1' }));
  assert.deepEqual(skip(), [true, undefined], 'the iPhone\u2019s own skip stays');
});

test('Undo skip on the watch brings the exercise back on the iPhone, after a sync too', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const skip = () => { app.run('sendPack()'); const x = phone.lastPack().program.days[0].exercises[0]; return [x.skipped, x.skipFrom]; };
  arrive(app, phone, skipEntry('k1', '12:00'));
  assert.deepEqual(skip(), [true, 'k1']);
  arrive(app, phone, entryOf('k2', '2030-01-01', '12:10', 'undo', { of: 'k1' }));
  assert.deepEqual(skip(), [false, undefined]);
});

// docs/watch-sync.md, "Swap choices in the pack": the watch offers what the swap sheet offers.
// A made-up program with several things to swap the first slot to, one of them with history.
const swapProgram = () => {
  const program = JSON.parse(PROGRAM_A);
  Object.assign(program.exercises, {
    'ladle-press': { name: 'Ladle press', muscles: ['Imaginary'], rank: 9, cue: 'Elbows in.', rest: 130 },
    'pillow-fly': { name: 'Pillow fly', muscles: ['Imaginary'], rank: 8 },
    'kettle-push': { name: 'Kettle push', muscles: ['Imaginary'], rank: 1 },
  });
  program.history['ladle-press'] = { label: 'Attic block, cycle 4', sets: [{ load: 120, reps: 12 }, { load: 120, reps: 12 }] };
  return JSON.stringify(program);
};
const sheetChoices = app => [...app.sheet().matchAll(/data-a="trSwapTo" data-id="([^"]+)"/g)].map(m => m[1]);
const packedSlot = app => { app.run('sendPack()'); return app.phone.lastPack().program.days[0].exercises[0]; };
async function swapPhone() {
  const phone = phoneInbox(), app = watchApp(phone);
  await loadProgram(app, swapProgram());
  app.phone = phone;
  return app;
}

test('the pack offers for each exercise what the swap sheet offers, in its order, with each one’s last weight and reps', async () => {
  const app = await swapPhone();
  await app.tap('tab', { t: 'train' });
  await app.tap('trSheet', { s: '0' });
  await app.tap('trSwap', { s: '0' });
  const offered = sheetChoices(app);
  assert.equal(offered.length, 4);
  const press = packedSlot(app);
  assert.deepEqual(press.swaps.map(c => c.exercise), offered);
  assert.equal(press.swapped, undefined);
  const [ladle, pillow] = press.swaps;
  assert.deepEqual(ladle.lastSets.map(x => Math.round(x.weight / 0.45359237) + ' × ' + x.reps), ['120 × 12', '120 × 12']);
  assert.deepEqual(pillow.lastSets, []);
  assert.deepEqual([ladle.name, ladle.rest, ladle.cue, ladle.rows.length, ladle.rows.every(r => !r.done)],
    ['Ladle press', 130, 'Elbows in.', 3, true]);
  assert.match(ladle.last, /^Last time, Attic block, cycle 4: 120 lb × 12, 12$/);
});

test('each swap choice is the slot as the page fills it after that swap, without the cuts and warm-up ticks a swap drops', async () => {
  const app = await swapPhone();
  app.run(`(b=>{const k='0|0|0';b.cuts[k]=1;b.cutFor[k]='wobble-press';b.warmCounts[k]=1;b.warmTicks[k]=[true]})(blocks()['made-up-a'])`);
  const before = packedSlot(app), choice = before.swaps.find(c => c.exercise === 'ladle-press');
  assert.equal(before.rows.length, 2);
  await app.tap('tab', { t: 'train' });
  await app.tap('trSheet', { s: '0' });
  await app.tap('trSwap', { s: '0' });
  await app.tap('trSwapTo', { id: 'ladle-press' });
  const after = packedSlot(app);
  assert.equal(after.swapped, true);
  for (const key of ['exercise', 'name', 'rest', 'step', 'cue', 'last', 'target', 'lastSets', 'rows', 'warmups'])
    assert.deepEqual(choice[key], after[key], key);
});

test('a slot that holds another exercise offers the programmed one first', async () => {
  const app = await swapPhone();
  await app.tap('tab', { t: 'train' });
  await app.tap('trSheet', { s: '0' });
  await app.tap('trSwap', { s: '0' });
  await app.tap('trSwapTo', { id: 'ladle-press' });
  const slot = packedSlot(app);
  assert.deepEqual(slot.swaps.map(c => [c.exercise, c.original]),
    [['wobble-press', true], ['pillow-fly', undefined], ['kettle-push', undefined], ['alt:mop-twirl', undefined]]);
});

test('the pack carries each exercise’s own note, also on a swap choice, and a changed note goes with the next save', async () => {
  const app = await swapPhone();
  const notes = () => { const slot = packedSlot(app); return [slot.myNote, ...slot.swaps.map(c => [c.exercise, c.myNote])]; };
  assert.deepEqual(notes(), [undefined, ['ladle-press', undefined], ['pillow-fly', undefined], ['kettle-push', undefined],
    ['alt:mop-twirl', undefined]]);
  app.run(`setNote('wobble-press','Seat at 4.');setNote('ladle-press','Wide grip.')`);
  assert.deepEqual(notes().slice(0, 2), ['Seat at 4.', ['ladle-press', 'Wide grip.']]);
  app.run(`setNote('wobble-press','  ')`);
  assert.ok(!('myNote' in packedSlot(app)), 'a note taken out leaves no field');
  await app.tap('tab', { t: 'train' });
  await app.tap('trSheet', { s: '0' });
  assert.match(app.sheet(), /Stays with this exercise\. Shows on your watch\./);
});

// The entry is the one apple/FuelCore makes when a set is logged after a swap on the watch: its tests write these bytes.
test('a set logged after a swap on the watch reaches the phone under the swapped exercise', async () => {
  const entry = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/swap-entry.json'));
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  arrive(app, phone, entry);
  assert.equal(app.run("exIn(blocks()['made-up-a'],'0|0|0',slotAt(blocks()['made-up-a'].program,'0|0|0'))"), 'alt:mop-twirl');
  assert.deepEqual(sets(app).map(x => [x.slot, x.set, x.exercise, x.done, x.weight, x.reps]),
    [[0, 0, 'alt:mop-twirl', true, entry.weight, entry.reps]]);
  app.run('sendPack()');
  const slot = phone.lastPack().program.days.find(d => d.cycle === 0 && d.day === 0).exercises[0];
  assert.deepEqual([slot.exercise, slot.swapped, slot.rows[0].done, slot.swaps[0].exercise, slot.swaps[0].original],
    ['alt:mop-twirl', true, true, 'wobble-press', true]);
  assert.deepEqual(phone.told, [entry.id]);
});

// Apple Health in the iPhone app. The test is the phone: it notes what day each read starts at and answers it. Made up.
const healthPhone = () => {
  const phone = { asked: [], read: since => phone.asked.push(since) };
  return phone;
};

const NO_HEALTH = 'No Health data found. Check Settings, Health, Data Access.';
function madeHealth(app) {
  const t = app.run('today()'), y = app.run('addDays(today(),-1)');
  return {
    t, y,
    days: [
      { k: y, active: 612.4, resting: 1890.2, watchHours: 14 },
      { k: t, active: 90, resting: 700, kg: 81.6466, at: tapTime(t, '07:00'), fat: 18.24, lean: 66.4 },
    ],
    workouts: [{ day: y, name: 'Running', min: 32.2, kcal: 310.4 }, { day: y, name: 'Walking', min: 10 }],
  };
}
const healthData = app => app.json('({health:S.health,weights:S.weights,body:S.body,workouts:S.workouts})');
const snaps = db => [...db.dbs.get('fuel').get('snaps').values()].filter(x => x.why === 'before Apple Health');
const counted = storage => {
  const out = { writes: 0, ...storage, setItem: (k, v) => { if (k === 'fuel.v1') out.writes++; storage.setItem(k, v); } };
  return out;
};

test('Connect Apple Health reads 30 days, and weight and yesterday’s burn appear without pasting', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  assert.deepEqual(phone.asked, [], 'nothing is asked before Connect');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.match(app.screen(), />Connect Apple Health</);
  assert.match(app.screen(), /choose all/);
  await app.tap('healthRead');
  assert.deepEqual(phone.asked, [app.run('addDays(today(),-30)')]);
  assert.match(app.screen(), /Reading Apple Health/);

  const { t, y, days, workouts } = madeHealth(app);
  await answer(app, days, workouts);
  assert.deepEqual(healthData(app), {
    health: { [y]: { active: 612, resting: 1890, watchHours: 14 } }, // today is not finished, so no burn for it
    weights: { [t]: 81.647 },
    body: { [t]: { fat: 18.2, lean: 66.4 } },
    workouts: { [y]: [{ name: 'Running', min: 32, kcal: 310 }, { name: 'Walking', min: 10 }] },
  });
  assert.match(app.screen(), /Last read today at \d+:\d\d [AP]M\. mTOR reads by itself every day\./);
  assert.match(app.screen(), /<button class="btn" data-a="healthRead">Read Apple Health</, 'a spare button, not the filled one');
  assert.match(app.screen(), />Burn from your watch<\/span><span class="v">2,502 kcal, yesterday</);
  await app.tap('healthManual');
  assert.match(app.sheet(), />Burn from your watch</, 'the sheet where the watch’s number is typed');
  await app.tap('close');
  app.run('A.weigh({})');
  assert.match(app.sheet(), /data-a="healthRead">Read Apple Health</);
  await app.tap('close');
  assert.doesNotMatch(app.screen(), /Shortcut steps|Connect Apple Health/);
  await app.tap('tab', { t: 'foods' });
  assert.doesNotMatch(JSON.stringify(app.json('thingsToCheck()')), /Missing from Health|not connected/);
  assert.doesNotMatch(app.screen(), /Paste from Health/);
});

test('Settings says when Health was last read, also while mTOR was closed, and how far a first read is', async () => {
  const phone = healthPhone(), storage = memoryStorage(), db = memoryDb(), app = healthApp(phone, storage, db);
  const { days } = madeHealth(app), line = app => app.run('healthLine()');
  assert.equal(line(app), 'Apple Health is connected, and not read yet.');
  await readHealthNow(app, days);
  const at = (ago, h, m) => { const d = new Date(); d.setDate(d.getDate() - ago); return d.setHours(h, m, 0, 0); };
  const before = `Last read ${app.run('shortDate(addDays(today(),-3))')} at 9:05 AM. mTOR reads by itself every day.`;
  app.run(`S.healthRead.at=${at(3, 9, 5)};save()`);
  assert.equal(line(app), before);

  // The app read the body readings in the background since.
  phone.last = () => ({ at: at(0, 7, 10) });
  assert.equal(line(app), 'Last read today at 7:10 AM. mTOR reads by itself every day.');
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /Last read today at 7:10 AM/);
  phone.last = () => ({ at: at(1, 23, 30) });
  assert.equal(line(app), 'Last read yesterday at 11:30 PM. mTOR reads by itself every day.');
  phone.last = () => ({ at: at(4, 8, 0) });
  assert.equal(line(app), before, 'the later of the two counts');

  // A first read that was cut off, on an open page and then a read that came to the end.
  phone.last = () => ({ reached: '2024-03-01' });
  assert.match(line(app), /^mTOR is still reading older days, newest first\. It has gone back to March 2024\./);
  await app.tap('sp', { p: 'health' });
  assert.match(app.screen(), /It has gone back to March 2024/);
  phone.last = () => ({ reached: '2024-02-01' });
  app.run('healthTick()');
  assert.match(app.run("$('#leadp').textContent"), /February 2024/);

  // Locked, or an app from before this: what the page knows stands.
  for (const last of [() => { throw new Error('locked'); }, () => null, undefined]) {
    phone.last = last;
    assert.equal(line(app), before);
  }
  // A read by itself does not hide the time of the last one. A tap says it is reading.
  app.run('askHealth()');
  assert.match(line(app), /^Last read/);
  app.run('askHealth(true)');
  assert.equal(line(app), 'Reading Apple Health…');
});

test('once connected, the notice for a missing weight puts Enter by hand first and Read Apple Health second', async () => {
  const app = healthApp(healthPhone()), { y } = madeHealth(app);
  app.run(`S.weights['${y}']=80;save()`);
  const things = () => app.json('thingsToCheck()');
  const health = () => things().find(t => t.text.startsWith('Missing from Health'));
  // until it is connected, connecting is the thing to do
  assert.ok(things().some(t => t.text === 'Apple Health is not connected yet.'));
  assert.equal(health(), undefined);
  app.run("localStorage.setItem(HEALTH_ON,'1')");
  assert.deepEqual(health().btns.map(b => b[0]), ['Enter', 'Read Apple Health']);
});

test('a second read gives the same numbers and saves nothing, and looks back 7 days', async () => {
  const phone = healthPhone(), storage = counted(memoryStorage()), db = memoryDb(), app = healthApp(phone, storage, db);
  const { days, workouts } = madeHealth(app);
  await readHealthNow(app, days, workouts);
  const first = healthData(app), saved = storage.getItem('fuel.v1'), writes = storage.writes;

  await readHealthNow(app, days, workouts);
  assert.equal(phone.asked[1], app.run('addDays(today(),-7)'));
  assert.deepEqual(healthData(app), first);
  assert.equal(storage.writes, writes, 'nothing changed, so nothing was saved');
  assert.equal(storage.getItem('fuel.v1'), saved);

  // Opened again: the app reads by itself, from the last read that was saved. And again on coming back to the front.
  const again = healthApp(phone, storage, db);
  assert.equal(phone.asked[2], again.run('addDays(today(),-7)'));
  const opened = storage.writes;
  await answer(again, days, workouts);
  assert.deepEqual(healthData(again), first);
  assert.equal(storage.writes, opened);
  again.context.document.hidden = false;
  again.fire('visibilitychange');
  assert.equal(phone.asked.length, 4);
});

test('the first read takes a snapshot, covers every day since the first burn and shows the last 7 before and after', async () => {
  const phone = healthPhone(), db = memoryDb(), app = healthApp(phone, memoryStorage(), db);
  const day = n => app.run(`addDays(today(),-${n})`), { t } = madeHealth(app);
  // Sums pasted from the Shortcut: 45 days ago, 2 days ago and yesterday.
  app.run(`for(const n of [45,2,1])S.health[addDays(today(),-n)]={active:1000,resting:2000};save()`);
  await readHealthNow(app, [{ k: day(45), active: 500, resting: 1800 }, { k: day(1), active: 612, resting: 1890 }, { k: t, active: 1 }]);
  assert.deepEqual(phone.asked, [day(45)]);
  assert.equal(snaps(db).length, 1);
  assert.equal(JSON.parse(snaps(db)[0].data).health[day(1)].active, 1000, 'the copy is from before');
  assert.deepEqual(app.json(`S.health['${day(1)}']`), { active: 612, resting: 1890 });
  assert.deepEqual(app.json('S.healthRead.first.week.slice(-3).map(x=>[x.before,x.after])'), [[0, 0], [3000, 3000], [3000, 2502]]);
  assert.equal(app.run('S.healthRead.first.kept'), 1, '2 days ago had no total in Health');
  assert.match(app.sheet(), /Apple Health changed the burn from your watch on 1 of the last 7 days\./);
  assert.match(app.sheet(), /<td>3,000<\/td><td>2,502<\/td>/);
  assert.match(app.sheet(), /1 day had no total in Apple Health and keeps its old number\./);
  assert.match(app.sheet(), /It is on Backup, under Restore a snapshot\./);
  await app.tap('close');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.match(app.screen(), /Before and after the first read/);
  assert.ok(app.run(`readData(JSON.stringify(S))`), 'what was saved opens again');

  await readHealthNow(app, [{ k: day(1), active: 612, resting: 1890 }]);
  assert.equal(phone.asked[1], day(7));
  assert.equal(snaps(db).length, 1, 'no second snapshot');
});

test('a burn typed yesterday or today does not shorten the first read', async () => {
  for (const ago of [1, 0]) {
    const phone = healthPhone(), app = healthApp(phone);
    app.run(`S.health[addDays(today(),-${ago})]={active:600,resting:1800};save()`);
    app.run('A.healthRead()');
    assert.deepEqual(phone.asked, [app.run('addDays(today(),-30)')]);
  }
});

test('with no place for a safety copy the first read changes nothing, unless a backup was made today', async () => {
  const phone = healthPhone(), app = openApp(memoryStorage(), undefined, undefined, undefined, phone);
  const { y, days } = madeHealth(app);
  app.run(`S.health['${y}']={active:1000,resting:2000};save()`);
  await readHealthNow(app, days);
  assert.deepEqual(app.json(`S.health['${y}']`), { active: 1000, resting: 2000 });
  assert.match(text(app, '#toast'), /No safety copy could be made, so nothing was changed\. Back up, then tap Read Apple Health\./);
  app.run('S.meta.lastBackup=Date.now()');
  await readHealthNow(app, days);
  assert.equal(app.run(`S.health['${y}'].active`), 612);
});

test('a day Health changed or deleted is brought up to date', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  const { y, days, workouts } = madeHealth(app);
  await readHealthNow(app, days, workouts);
  await readHealthNow(app, [{ k: y, active: 700, resting: 1890, watchHours: 15 }], []);
  assert.deepEqual(app.json(`S.health['${y}']`), { active: 700, resting: 1890, watchHours: 15 });
  assert.deepEqual(app.json('S.workouts'), {});
});

test('workout energy does not change the day’s burn, and Energy lists the workouts', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  const { y, days } = madeHealth(app);
  await readHealthNow(app, days, []);
  const burn = () => app.json(`[healthTotal('${y}'),tdee().health7]`);
  const before = burn();
  await readHealthNow(app, days, [{ day: y, name: 'Running <b>', min: 32, kcal: 310 }]);
  assert.deepEqual(burn(), before);
  assert.deepEqual(before, [2502, 2502]);
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'food' });
  assert.match(app.screen(), /Their energy is already in the day’s burn\. It is never added again\./);
  assert.match(app.screen(), /Running &lt;b&gt;<small>\w{3} \d+ · 32 min<\/small><\/span><span class="k">310<small>kcal/);
});

test('with 7 full days the daily burn is the 7-day average times the correction, as before', () => {
  for (const hours of [undefined, 14, 10]) {
    const app = burnApp({ watch: range(0, 27), hours, before: 28 });
    app.run("for(let n=0;n<8;n++)S.health[addDays(today(),-n)].active=1500");
    // the 28 finished days average 3,125 kcal, and the last 7 days are 3,500
    assert.equal(app.burn(), Math.round(3500 * 2700 / 3125));
    assert.match(app.energy(), /From your watch, 7 days, corrected\./);
    assert.match(app.energy(), /Burn from your watch, 7-day average/);
    assert.doesNotMatch(app.energy(), /not counted/);
  }
});

test('a day with the watch on for 3 hours changes neither the average nor the correction', () => {
  const app = burnApp({ watch: range(1, 27), hours: 14, before: 28 }), get = () => app.json('[tdee().health,tdee().factor,tdee().best]');
  app.run('delete S.health[addDays(today(),-3)]');
  const without = get();
  app.short(3, 3);
  assert.deepEqual(get(), without);
  assert.equal(without[2], 2700);
  assert.match(app.energy(), /From your watch, 5 days, corrected\./);
  assert.match(app.energy(), /Watch worn 3 h, not counted/);
  app.short(3, 0);
  assert.match(app.energy(), /Watch not worn, not counted/);
  // typed in by hand it counts, whatever the watch had
  app.run("applyHealth([{k:addDays(today(),-3),active:1000,resting:2000}])");
  assert.match(app.energy(), /From your watch, 6 days, corrected\./);
  assert.doesNotMatch(app.energy(), /not counted/);
});

test('one counted day in the last 7 does not become the average', () => {
  const app = burnApp({ watch: [2, ...range(7, 27)], hours: 14 });
  app.run('S.health[addDays(today(),-2)].active=4000');
  // 8 days of the last 14: seven of 3,000 and one of 6,000
  assert.equal(app.run('tdee().health'), 3375);
  assert.match(app.energy(), /From your watch, 8 days of the last 14, corrected\./);
  assert.match(app.energy(), /Burn from your watch, 14-day average/);
});

test('one or two weeks without the watch keep the target within 100 kcal', () => {
  const target = app => { app.run("S.targets.goal='lose';S.targets.mode='g';syncGoal()"); return app.run('S.targets.kcal'); };
  const full = target(burnApp({ watch: range(1, 27), hours: 14, before: 28 }));
  assert.equal(full, 2200);
  for (const from of [8, 12, 15, 28]) {
    const off = burnApp({ watch: range(from, 27), hours: 14, before: 28 });
    assert.ok(Math.abs(target(off) - full) <= 100, `the last watch day ${from} days ago`);
    if (from >= 12) {
      assert.match(off.energy(), /From your food and weight, 28 days\. The watch has too few days\./);
      assert.match(off.run('targetNote()'), /Estimated daily burn is 2,700 kcal, from your food and weight\./);
    }
  }
});

// ---------- the watch correction over months ----------
// A made-up person who burns 2,700 while the watch says 3,000, lived one morning at a time. Each day they eat the target,
// and Lose, Maintain or Bulk says what that is. `trip` days have no food log and no scale, and 900 kcal too much.
// `part` is the share of the food that is logged. A new goal moves 1.5 kg of water within two weeks.
function lived(days, { goal = () => 'maintain', trip = () => false, part = () => 1, weighs = () => true } = {}) {
  const app = openApp(), out = [];
  app.run("S.weights['2029-12-31']=90;S.targets.p=150;S.targets.f=60");
  let kg = 90, water = 0, side = 0;
  for (let d = 0; d < days; d++) {
    const at = new Date(2030, 0, 1 + d), k = [at.getFullYear(), at.getMonth() + 1, at.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    setClock(app, k + 'T07:00:00');
    if (d && goal(d) !== goal(d - 1)) side = { lose: -1, maintain: 0, bulk: 1 }[goal(d)];
    if (d) app.run(`A.goal({g:'${goal(d)}'})`);
    else app.run(`S.targets.goal='${goal(0)}'`);
    water += (side * 1.5 - water) * 0.25;
    if (!trip(d) && weighs(d)) app.run(`S.weights['${k}']=${kg + water + Math.sin(d * 2.4) * 0.3}`);
    app.run('syncGoal()');
    const [burn, factor, target] = app.json('[tdee().best,tdee().factor,S.targets.kcal]');
    out.push({ burn, factor, target, kg });
    if (!trip(d)) app.run(`S.log['${k}']={complete:true,entries:[{id:'e${d}',slot:'Lunch',name:'Test stew',g:300,kcal:${target * part(d)},p:100,c:200,f:80}]}`);
    app.run(`S.health['${k}']={active:1000,resting:2000}`);
    kg += (target + (trip(d) ? 900 : 0) - 2700) / 7700;
  }
  return { app, out };
}
const weekMoves = out => out.slice(7).map((x, i) => Math.abs(x.burn - out[i].burn));
const steady = out => assert.ok(Math.max(...weekMoves(out)) <= 151, `moved ${Math.round(Math.max(...weekMoves(out)))} kcal in a week`);
const near = (out, kcal) => out.forEach((x, i) => assert.ok(Math.abs(x.burn - 2700) <= kcal, `day ${i}: ${Math.round(x.burn)}`));

test('two weeks away with no scale and no food log keep the burn and the target', () => {
  const { out } = lived(140, { trip: d => d >= 70 && d < 84 });
  steady(out);
  near(out.slice(70), 100);
  // until 22 of the last 28 days are complete again, the correction is the one from before
  assert.equal(new Set(out.slice(78, 92).map(x => x.factor)).size, 1);
});

test('a week of half logged food marked complete moves the target by 150 kcal a week at most', () => {
  const { out } = lived(130, { part: d => (d >= 70 && d < 77 ? 0.5 : 1) });
  steady(out);
  near(out.slice(120), 100);
});

for (const goal of ['bulk', 'lose']) {
  test(`the water of a new ${goal === 'bulk' ? 'bulk' : 'cut'} is not read as fat`, () => {
    const { out } = lived(140, { goal: d => (d < 70 ? 'maintain' : goal) });
    steady(out);
    near(out.slice(70), 110);
    assert.equal(new Set(out.slice(70, 91).map(x => x.factor)).size, 1, 'for 3 weeks the last good correction stays');
    assert.notEqual(out[95].factor, out[90].factor, 'then it learns again');
    // with no correction from before there is none for those 3 weeks
    const fresh = lived(40, { goal: d => (d < 12 ? 'maintain' : goal) }).out;
    assert.ok(fresh.slice(0, 33).every(x => x.factor === null));
    assert.ok(fresh[33].factor < 1);
    steady(fresh);
  });
}

test('a year logged well keeps its pace', () => {
  const { out } = lived(365, { goal: () => 'lose' }), pace = (out[364].kg - out[40].kg) / 324 * 7;
  near(out.slice(40), 60);
  assert.ok(Math.abs(pace + 500 * 7 / 7700) < 0.01, `${pace} kg a week`);
});

test('a correction is learned from 22 complete days and 12 weigh-ins, not from fewer', () => {
  const learned = (eaten, weighed) => {
    const app = burnApp({ watch: range(0, 27), eaten: eaten + 1 }); // today is not finished, so it teaches nothing yet
    app.run(`{S.weights={};for(let i=0;i<${weighed};i++)S.weights[addDays(today(),-1-2*i)]=80}`);
    return app.run('tdee().calibrated');
  };
  assert.deepEqual([learned(22, 12), learned(21, 12), learned(22, 11)], [true, false, false]);
});

// A made-up person at a steady 90 kg who eats 2,400 while the watch says 3,000, and opens mTOR each morning on Maintain.
// The log asks for a correction of 0.8, which is 600 kcal under the watch.
function opener({ done = () => true, weighs = () => true } = {}) {
  const storage = memoryStorage(), app = openApp(storage), at = d => app.run(`addDays('2030-01-01',${d})`);
  app.run("S.targets.goal='maintain';S.targets.p=150;S.targets.f=60");
  const morning = d => {
    setClock(app, at(d) + 'T07:00:00');
    app.run('syncGoal()');
    return app.json('[tdee().best,S.targets.kcal]');
  };
  const live = (d, complete = done(d), weighed = weighs(d)) => {
    const k = at(d), seen = morning(d);
    if (weighed) app.run(`S.weights['${k}']=90`);
    app.run(`S.log['${k}']={complete:${complete},entries:[{id:'e${d}',foodId:'stew',slot:'Lunch',name:'Test stew',g:300,kcal:2400,p:100,c:200,f:80}]};S.health['${k}']={active:1000,resting:2000};save()`);
    return seen;
  };
  return { app, storage, at, morning, live };
}
const inLog = app => Math.round(app.run('3000*correction()'));

for (const [what, days, how, putRight] of [
  ['many past days marked complete at once', 40, { done: () => false }, () => 'for(const x of Object.values(S.log))x.complete=true'],
  ['one old day that lifts the count to 22', 60, { done: d => d % 4 !== 3 }, at => `S.log['${at(31)}'].complete=true`],
  ['weigh-ins filled in later', 40, { weighs: () => false }, () => 'for(const k of Object.keys(S.log))S.weights[k]=90'],
]) {
  test(`${what} moves the target by 150 kcal a week at most`, () => {
    const { app, at, morning, live } = opener(how);
    for (let d = 0; d < days; d++) live(d);
    const before = morning(days);
    assert.deepEqual(before, [3000, 3000], 'no correction yet');
    app.run(`${putRight(at)};save();syncGoal()`);
    assert.ok(inLog(app) < 2650, `the log alone would move the target to ${inLog(app)}`);
    assert.deepEqual(app.json('[tdee().best,S.targets.kcal]'), before, 'not on the same day');
    const burns = [before[0]];
    for (let d = days; d < days + 40; d++) burns.push(live(d, true, true)[0]);
    steady(burns.map(burn => ({ burn })));
    assert.ok(Math.abs(burns.at(-1) - 2400) <= 10, `and it gets there: ${Math.round(burns.at(-1))}`);
  });
}

test('the correction in use is kept, goes with the backup, and data without it opens', () => {
  const { app, storage, at, morning, live } = opener();
  for (let d = 0; d < 26; d++) live(d);
  const [burn] = live(26);
  assert.equal(Math.round(burn), 2893); // on its way down from 3,000: five days have taught, 21 kcal each
  assert.deepEqual(app.json('S.usedCorrection.day'), at(26));
  const again = openApp(storage);
  setClock(again, at(26) + 'T20:00:00');
  assert.equal(again.run('tdee().best'), burn, 'the same after a reload');
  assert.deepEqual(app.json('readData(madeBackup()).usedCorrection'), app.json('S.usedCorrection'));
  assert.deepEqual(app.json('foodOf(readData(madeBackup())).usedCorrection'), app.json('S.usedCorrection'));
  const older = '(()=>{const j=backupData();delete j.usedCorrection;return readData(JSON.stringify(j))})()';
  assert.equal(app.run(`foodOf(${older}).usedCorrection`), undefined);
  assert.equal(app.run("(()=>{const j=backupData();j.usedCorrection={day:'soon',factor:1};return readData(JSON.stringify(j))})()"), null);
  // after a long break it moves 150 kcal at once, and no more
  app.run(`S.usedCorrection={day:'${at(26)}',factor:1}`);
  for (let d = 27; d < 60; d++) app.run(`S.log['${at(d)}']={complete:true,entries:[{id:'e${d}',foodId:'stew',slot:'Lunch',name:'Test stew',g:300,kcal:2400,p:100,c:200,f:80}]};S.weights['${at(d)}']=90;S.health['${at(d)}']={active:1000,resting:2000}`);
  assert.equal(Math.round(morning(60)[0]), 2850);
  // with none kept, as in data from before, the log's one is used as it is
  app.run('delete S.usedCorrection');
  assert.equal(Math.round(app.run('tdee().best')), inLog(app));
});

test('the day a goal changes is kept, goes with the backup, and data without it opens', () => {
  const app = openApp();
  setClock(app, '2030-03-01T09:00:00');
  app.run("A.goal({g:'lose'});A.goal({g:'bulk'});A.goal({g:'bulk'})");
  assert.deepEqual(app.json('S.goalDays'), { '2030-03-01': 'custom' });
  app.run("A.goal({g:'custom'})");
  assert.deepEqual(app.json('S.goalDays'), {}, 'put back on the same day is no change');
  app.run("A.goal({g:'lose'})");
  assert.deepEqual(app.json('readData(madeBackup()).goalDays'), { '2030-03-01': 'custom' });
  assert.deepEqual(app.json('foodOf(readData(madeBackup())).goalDays'), { '2030-03-01': 'custom' });
  assert.deepEqual(app.json('(()=>{const j=backupData();delete j.goalDays;return readData(JSON.stringify(j)).goalDays})()'), {});
  assert.equal(app.run('(()=>{const j=backupData();j.goalDays={soon:1};return readData(JSON.stringify(j))})()'), null);
  // calories typed over a goal end it, which is a change too
  setClock(app, '2030-04-01T09:00:00');
  app.fire('change', { value: '2400', dataset: { set: 'targets.kcal' } });
  assert.deepEqual(app.json('[S.targets.goal,S.goalDays]'), ['custom', { '2030-03-01': 'custom', '2030-04-01': 'lose' }]);
});

test('food and weight need 10 complete days and a weight trend. Then come the few watch days, then the formula', () => {
  const nine = burnApp({ watch: [1, 2], eaten: 9 });
  assert.equal(nine.burn(), 3000);
  assert.match(nine.energy(), /From your watch, only 2 days, not corrected yet\./);
  assert.match(burnApp({ watch: [1, 2], eaten: 10 }).energy(), /From your food and weight, 10 days\./);
  assert.match(burnApp({ watch: [1], weigh: false }).energy(), /From your watch, only 1 day, not corrected yet\./);
  const none = burnApp({ watch: [], eaten: 9 });
  none.short(1, 4);
  assert.equal(none.run('tdee().best===formulaTdee()&&tdee().best>0'), true);
  assert.match(none.energy(), /From your height, age and weight\. No watch days count yet\./);
  assert.match(burnApp({ watch: range(1, 6), eaten: 9 }).energy(), /From your watch, 6 days, not corrected yet\./);
});

test('a steep swing on the scale does not become the burn or the target', () => {
  // five weigh-ins over 10 days, each older one perDay away. 2,000 eaten then reads as a burn of 4,310, or of 460
  const swing = (perDay, ate = 2000) => {
    const app = burnApp({ watch: [], ate, weigh: false });
    app.run(`for(const n of [0,2,5,7,10])S.weights[addDays(today(),-n)]=80-n*${perDay};S.targets.goal='lose';S.targets.mode='g'`);
    return app;
  };
  for (const perDay of [-0.3, 0.2]) {
    const app = swing(perDay), formula = app.run('formulaTdee()');
    assert.equal(app.burn(), Math.round(formula), `${perDay} kg a day`);
    assert.match(app.energy(), /From your height, age and weight\./);
    app.run('syncGoal()');
    assert.equal(app.run('S.targets.kcal'), Math.round((formula - 500) / 10) * 10);
    app.run('S.health[addDays(today(),-1)]={active:1000,resting:2000}'); // 1 to 3 watch days come before the formula
    assert.equal(app.burn(), 3000);
  }
  // a slower change is still worked out from food and weight
  assert.equal(swing(-0.05, 2700).burn(), 3085);
  assert.equal(swing(0.05, 2700).burn(), 2315);
  // with no formula there is nothing to hold it against, so it is not used and the target stays
  const app = swing(0);
  app.run('S.profile.heightCm=0');
  const was = app.run('S.targets.kcal');
  app.run('syncGoal()');
  assert.deepEqual(app.json('[tdee().way,tdee().best,S.targets.kcal]'), ['', 0, was]);
});

test('a day Health was read for and has no burn of is not asked for again', async () => {
  const phone = healthPhone(), app = healthApp(phone), { t, y } = madeHealth(app);
  const older = app.run('addDays(today(),-2)'), day = { k: older, active: 612, resting: 1890, watchHours: 14 };
  const asks = () => /burn/.test(JSON.stringify(app.json('thingsToCheck()')));
  const wd = app.run(`parseD('${y}').toLocaleDateString('en-US',{weekday:'short'})`);
  await readHealthNow(app, [day]);
  assert.equal(asks(), false);
  assert.match(app.run('noWatchLine()'), new RegExp(`No watch data for ${wd}\\.`));
  // the last read was yesterday, so yesterday's burn may still come. The next read finds nothing, and redraws for it
  app.run(`S.healthRead.at=${tapTime(y, '21:00')};render()`);
  assert.equal(asks(), true);
  assert.equal(app.run('noWatchLine()'), '');
  const drawn = app.run('var drawn=0;const was_=showAdded;showAdded=()=>{drawn++;was_()};drawn');
  app.run('askHealth()');
  await answer(app, [day]);
  assert.equal(asks(), false);
  assert.equal(app.run('drawn'), drawn + 1);
  // a read that found nothing at all may lack permission, so the reminder stays
  app.run('S.healthRead.none=true');
  assert.equal(asks(), true);
});

test('a number typed by hand stays unless Health has one for that day', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  const { t, y } = madeHealth(app), older = app.run('addDays(today(),-2)');
  app.run(`S.health['${older}']={active:500,resting:1700};S.health['${y}']={active:1,resting:1};S.weights['${older}']=80;S.weights['${y}']=79;save()`);
  const days = [{ k: older, kg: 70, at: tapTime(older, '07:00'), fat: 20, lean: 55 }, { k: y, active: 612 }];
  await readHealthNow(app, days);
  assert.deepEqual(app.json('S.health'), { [older]: { active: 500, resting: 1700 }, [y]: { active: 612, resting: 1 } });
  assert.deepEqual(app.json('S.weights'), { [older]: 70, [y]: 79 }, 'Health has a weight for one of the two days');
  assert.deepEqual(app.json(`S.body['${older}']`), { fat: 20, lean: 55 });

  await app.tap('close');
  app.run(`openWeigh();document.querySelector('#wv').value='170';document.querySelector('#wf').value='25';A.saveW({src:'wv',fat:'wf'})`);
  assert.deepEqual(app.json(`[S.weights['${t}'],S.body['${t}']]`), [77.111, { fat: 25 }]);
  await readHealthNow(app, [{ k: t, kg: 81, at: tapTime(t, '07:00'), fat: 18, lean: 66 }]);
  assert.deepEqual(app.json(`[S.weights['${t}'],S.body['${t}']]`), [81, { fat: 18, lean: 66 }], 'the scale reading replaces the typed one');
});

test('a deleted weigh-in does not come back', async () => {
  const phone = healthPhone(), storage = memoryStorage(), db = memoryDb(), app = healthApp(phone, storage, db);
  const { t, days } = madeHealth(app);
  await readHealthNow(app, days);
  app.run(`A.delW({k:'${t}'})`);
  await readHealthNow(app, days);
  assert.deepEqual(app.json('[S.weights,S.body]'), [{}, {}]);
  const again = healthApp(phone, storage, db);
  await answer(again, days);
  assert.deepEqual(again.json('S.weights'), {});
  assert.deepEqual(again.json('S.weightBy'), { [t]: 'deleted' });
});

test('Health’s weight counts from when it was measured, so a later watch weight wins', async () => {
  const watch = phoneInbox(), phone = healthPhone(), app = healthApp(phone, memoryStorage(), memoryDb(), watch);
  const { t, days } = madeHealth(app); // weighed at 07:00
  const weighed = (id, kg, time) => entryOf(id, t, time, 'weight', { kg });
  await readHealthNow(app, days);
  assert.equal(app.run(`S.weighed['${t}'].at`), tapTime(t, '07:00'));
  arrive(app, watch, weighed('early', 70, '06:00'));
  assert.equal(app.run(`S.weights['${t}']`), 81.647, 'the older watch weight changes nothing');

  arrive(app, watch, weighed('later', 75, '08:00'));
  assert.equal(app.run(`S.weights['${t}']`), 75);
  assert.equal(app.run(`S.weightBy['${t}']`), tapTime(t, '08:00'));
  await readHealthNow(app, days);
  assert.equal(app.run(`S.weights['${t}']`), 75, 'and Health leaves it');

  arrive(app, watch, entryOf('back', t, '09:00', 'undo', { of: 'later' }));
  assert.deepEqual(app.json(`[S.weights['${t}'],S.weightBy]`), [81.647, {}], 'the Undo leaves no mark, so Health’s weight may change');

  // With no sync times, as in data from a backup without them, the mark keeps the watch weight's time.
  arrive(app, watch, weighed('again', 76, '10:00'));
  app.run('delete S.weighed');
  await readHealthNow(app, days);
  assert.equal(app.run(`S.weights['${t}']`), 76);
});

test('the app has no Paste from Health button, and a scale reading replaces a pasted weight', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  const { t, days } = madeHealth(app);
  await readHealthNow(app, days);
  await app.tap('close');
  for (const tabName of ['today', 'progress']) {
    await app.tap('tab', { t: tabName });
    assert.doesNotMatch(app.screen(), /Paste from Health/);
  }
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.doesNotMatch(app.screen(), /Paste from Health|data-a="paste"/);
  // Today's Paste, for food, still takes Shortcut lines.
  await app.tap('tab', { t: 'today' });
  app.clipboard = `${t} weight=170 lb`;
  await fromPlus(app, 'paste');
  assert.equal(app.run(`S.weights['${t}']`), 77.111);
  await readHealthNow(app, days);
  assert.equal(app.run(`S.weights['${t}']`), 81.647);
});

test('with no data the app says where to look, and the next read asks for 30 days again', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  await app.tap('healthRead');
  await answer(app);
  assert.equal(text(app, '#toast').includes(NO_HEALTH), true);
  assert.match(app.screen(), new RegExp(NO_HEALTH.replaceAll('.', '\\.')));
  await app.tap('healthRead');
  assert.equal(phone.asked[1], app.run('addDays(today(),-30)'));

  await answer(app, [], [], false);
  assert.match(text(app, '#toast'), /Apple Health could not be read\. Try again\./);
});

test('a backup carries the workouts and who set each weight, and its restore gets a first read again', async () => {
  const phone = healthPhone(), app = healthApp(phone);
  const { y, days, workouts } = madeHealth(app);
  await readHealthNow(app, days, workouts);
  app.run(`S.weightBy={'2020-01-02':'deleted','2020-01-03':1893502920000}`);
  const backup = app.json('backupData()');
  assert.equal(backup.healthRead, undefined);
  assert.deepEqual(backup.workouts, app.json('S.workouts'));
  assert.deepEqual(backup.weightBy, { '2020-01-02': 'deleted', '2020-01-03': 1893502920000 });
  assert.equal(backup.health[y].watchHours, 14);
  assert.ok(app.run(`readData(${JSON.stringify(JSON.stringify(backup))})`));
  assert.equal(app.run(`foodOf(readData(${JSON.stringify(JSON.stringify(backup))})).healthRead`), undefined);
  backup.workouts = { '2020-01-02': [{ name: 4, min: 1 }] };
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(backup))})`), null);
});

test('the web page keeps the Shortcut steps and Paste from Health', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.match(app.screen(), /Shortcut steps/);
  assert.match(app.screen(), />Paste from Health</);
  assert.doesNotMatch(app.screen(), /Connect Apple Health|Read Apple Health/);
});

// the app closed and opened again on the same phone: it reads Health first, then writes
async function reopened(phone, storage, watch = undefined) {
  const app = healthApp(phone, storage, memoryDb(), watch);
  await answer(app, [], []);
  return app;
}
// what Health should hold now, as the write after a save names it
const held = (app, phone) => { app.run('writeHealth()'); return phone.writes.at(-1).records; };
const heldOf = (app, phone, kind) => held(app, phone).filter(r => r.kind === kind);
const kgHeld = (app, phone) => heldOf(app, phone, 'weight').map(r => [r.day, r.kg]);
// The weigh-in sheet, as a tap on today's weight opens it, saved with this number.
const typeWeight = (app, pounds) => app.run(`A.weigh({});document.querySelector('#wd').value=today();
  document.querySelector('#wv').value='${pounds}';document.querySelector('#wf').value='';A.saveW({src:'wv',date:'wd',fat:'wf'})`);
// The app has no Paste button, so a meal goes in as the log sheet would put it.
const logMeal = (app, line) => app.run(`commitLog(parseLog(${JSON.stringify(line)},today()));save();render()`);
const STEW = '| Test stew | 300 | kcal=400 p=30 c=40 f=12';

test('a logged meal makes one Health record, and opening the app again names the same one', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = await connected(phone, storage);
  assert.deepEqual(held(app, phone), [], 'the foods a new phone starts with are not meals');
  logMeal(app, 'lunch ' + STEW);
  const t = app.run('today()'), [one, ...more] = held(app, phone);
  assert.deepEqual(more, []);
  const { id, ...rest } = one;
  assert.equal(id, app.run('entries(today())[0].id'));
  assert.deepEqual(rest, { kind: 'food', day: t, slot: 'Lunch', at: tapTime(t, '12:00'), name: 'Test stew', kcal: 400, p: 30, c: 40, f: 12 });
  const sent = phone.writes.length;
  app.run('writeHealth()');
  assert.equal(phone.writes.length, sent, 'nothing new, nothing sent');
  const again = await reopened(phone, storage);
  assert.deepEqual(held(again, phone), [one]);
});

test('an edit changes that Health record, a delete removes it, and Undo puts it back', async () => {
  const phone = writePhone(), app = await connected(phone);
  logMeal(app, 'dinner ' + STEW);
  const id = app.run('entries(today())[0].id');
  await editEntry(app, id);
  app.run(`document.querySelector('#eg').value='450';document.querySelector('#es').value='Dinner';document.querySelector('#ea').value=''`);
  await app.tap('entryOk');
  assert.deepEqual(held(app, phone).map(r => [r.id, r.kcal, r.p]), [[id, 600, 45]]);
  await editEntry(app, id);
  await app.tap('entryDel');
  assert.deepEqual(held(app, phone), []);
  await app.tap('undo');
  assert.deepEqual(held(app, phone).map(r => [r.id, r.kcal]), [[id, 600]]);
});

test('a weight typed in mTOR is written, and a weight read from Health or pasted is not written back', async () => {
  const phone = writePhone(), app = await connected(phone);
  const t = app.run('today()'), y = app.run('addDays(today(),-1)');
  await readHealthNow(app, [{ k: t, kg: 81.6466, at: tapTime(t, '07:00') }], []);
  assert.deepEqual(kgHeld(app, phone), [], 'from Health');
  // saved again as shown, to add nothing: still the same weigh-in
  typeWeight(app, '180');
  assert.deepEqual(kgHeld(app, phone), []);
  assert.equal(app.run('S.weights[today()]'), 81.647);
  app.run(`parseHealth('${y} weight=181')`);
  assert.deepEqual(kgHeld(app, phone), [], 'pasted from the Shortcut');
  typeWeight(app, '182');
  assert.deepEqual(kgHeld(app, phone), [[t, 82.554]]);
  assert.equal(held(app, phone)[0].id, 'weight.' + t);
  // Health's reading for the day takes the typed one's place, and mTOR's own record goes
  await readHealthNow(app, [{ k: t, kg: 81.9, at: tapTime(t, '07:30') }], []);
  assert.equal(app.run('S.weights[today()]'), 81.9);
  assert.deepEqual(kgHeld(app, phone), []);
});

test('a typed weight that Health has too is not written a second time', async () => {
  const phone = writePhone(), app = await connected(phone);
  const t = app.run('today()');
  typeWeight(app, '180');
  assert.deepEqual(kgHeld(app, phone), [[t, 81.647]]);
  await readHealthNow(app, [{ k: t, kg: 81.6466, at: tapTime(t, '07:00') }], []);
  assert.deepEqual(kgHeld(app, phone), []);
});

test('a deleted weigh-in is removed from Health, Undo puts it back, and the backup keeps which were typed', async () => {
  const phone = writePhone(), app = await connected(phone);
  const t = app.run('today()');
  typeWeight(app, '180');
  app.run('A.weigh({});A.delW({k:today()})');
  assert.deepEqual(kgHeld(app, phone), []);
  await app.tap('undo');
  assert.deepEqual(kgHeld(app, phone), [[t, 81.647]]);
  const backup = app.json('backupData()');
  assert.deepEqual(backup.weightTyped, { [t]: true });
  assert.ok(app.run(`readData(${JSON.stringify(JSON.stringify(backup))})`));
});

test('the phone writes food and weight that came from the watch, and its Undo removes them', async () => {
  const phone = writePhone(), watch = phoneInbox(), app = await connected(phone, memoryStorage(), watch);
  const t = app.run('today()');
  arrive(app, watch, meal('a1', t), entryOf('w1', t, '00:00', 'weight', { kg: 81 }));
  assert.deepEqual(held(app, phone).map(r => [r.kind, r.kcal ?? r.kg]), [['food', 400], ['weight', 81]]);
  arrive(app, watch, entryOf('u1', t, '00:01', 'undo', { of: 'w1' }), entryOf('u2', t, '12:01', 'undo', { of: 'a1' }));
  assert.deepEqual(held(app, phone), []);
});

// Health was connected 100 days ago, with one meal on each of these days back from today.
async function longConnected(phone = writePhone(), storage = memoryStorage()) {
  storage.setItem('fuel.health.write', JSON.stringify({ from: '2029-12-01' }));
  const app = healthApp(phone, storage);
  setClock(app, '2030-03-11T12:00:00');
  app.run(`for(const n of [0,1,30,31,90])day(addDays(today(),-n)).entries.push({id:'old'+n,slot:'Lunch',foodId:'madeup1',name:'Test stew',g:100,kcal:100,p:1,c:1,f:1});save()`);
  await readHealthNow(app, [], []);
  return app;
}
const ids = what => what.records.map(r => r.id).sort();

test('a save sends Health the last 30 days, marked as part of the list, and an open sends every day', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = await longConnected(phone, storage);
  const whole = phone.writes.at(-1);
  assert.deepEqual(ids(whole), ['old0', 'old1', 'old30', 'old31', 'old90']);
  assert.equal(whole.since, '2029-12-01');
  assert.ok(!('gone' in whole), 'the whole list has no gone');
  const sent = phone.writes.length;
  app.run('writeHealth()');
  assert.equal(phone.writes.length, sent, 'nothing new, nothing sent');

  // an old edit and an old delete, with one from today: the save sends today's, the next open the others
  app.run(`entries(addDays(today(),-90))[0].kcal=150;day(addDays(today(),-31)).entries=[];day(addDays(today(),-1)).entries=[];
    entries(today())[0].kcal=120;save();writeHealth()`);
  const part = phone.writes.at(-1);
  assert.equal(part.since, '2030-02-09');
  assert.deepEqual(part.records.map(r => [r.id, r.kcal]).sort(), [['old0', 120], ['old30', 100]]);
  assert.deepEqual(part.gone, ['old1'], 'only what was deleted in those days, never an older record');
  await reopened(phone, storage);
  const opened = phone.writes.at(-1);
  assert.ok(!('gone' in opened));
  assert.deepEqual(opened.records.filter(r => r.id === 'old90').map(r => r.kcal), [150]);
  assert.ok(!ids(opened).includes('old31'));
});

test('a workout that another time zone moves out of the last 30 days is not named as deleted', async () => {
  const phone = writePhone(), app = await longConnected(phone);
  await loadProgram(app, PROGRAM_A);
  app.run(`{const b=blocks()['made-up-a'],at=parseD('2030-02-09').getTime()+36e5;b.times['0|0']={start:at,end:at+36e5};
    b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',name:'Wobble press',weight:20,reps:9,done:true,date:'2030-02-09',at});save();writeHealth()}`);
  assert.ok(ids(phone.writes.at(-1)).includes('workout.made-up-a.0.0'));
  // two hours earlier is the day before, as after a flight west
  app.run(`blocks()['made-up-a'].times['0|0'].start-=72e5;save();writeHealth()`);
  assert.ok(!ids(phone.writes.at(-1)).includes('workout.made-up-a.0.0'));
  assert.deepEqual(phone.writes.at(-1).gone, []);
});

test('after a failed write, a replace or an Undo, Health is sent every day again', async () => {
  const phone = writePhone(), app = await longConnected(phone);
  const next = change => { app.run(`${change};writeHealth()`); return 'gone' in phone.writes.at(-1) ? 'part' : 'whole'; };
  const edit = 'entries(today())[0].kcal++;save()';
  assert.equal(next(edit), 'part');
  app.context.window.fuelHealthWritten(JSON.stringify({ ok: false, refused: [] }));
  assert.equal(next(''), 'whole');
  app.context.window.fuelHealthWritten(JSON.stringify({ ok: true, refused: [] }));
  assert.equal(next(edit), 'part');
  app.run('back=keep()');
  assert.equal(next(edit), 'part');
  assert.equal(next('back()'), 'whole');
  await eraseAll(app);
  await app.tap('repOk');
  await settle();
  assert.equal(next(''), 'whole');
  assert.deepEqual(phone.writes.at(-1).records, [], 'an erase takes every day out at once');
});

// Every set of the day on screen is ticked, or its exercise skipped.
const trainAll = (app, but = 0) => app.run(`ui.tr={b:'made-up-a',c:0,d:0};
  {const todo=[];for(const q of trSlots(blocks()['made-up-a'],0,0))for(let i=0;i<q.need;i++)todo.push([q.s,i]);
  todo.slice(0,todo.length-${but}).forEach(([s,i])=>trToggle(s,i));save()}`);
const setsOfDay = app => app.run(`trSlots(blocks()['made-up-a'],0,0).reduce((n,q)=>n+q.need,0)`);

test('a phone workout is written once every set is ticked or skipped, with its start and end', async () => {
  const phone = writePhone(), app = await connected(phone);
  await loadProgram(app, PROGRAM_A);
  trainAll(app, 1);
  assert.deepEqual(heldOf(app, phone, 'workout'), [], 'one set to go');
  const last = app.json(`trSlots(blocks()['made-up-a'],0,0).at(-1)`);
  app.run(`blocks()['made-up-a'].skips['0|0|${last.s}']=true;save()`);
  const [w] = heldOf(app, phone, 'workout'), times = app.json(`blocks()['made-up-a'].times['0|0']`);
  assert.deepEqual(w, { id: 'workout.made-up-a.0.0', kind: 'workout', day: app.run('today()'), at: times.start,
    name: app.run(`trDay(blocks()['made-up-a'],0,0).name`), start: times.start, end: times.end });
  assert.equal(w.kcal, undefined, 'calories are not guessed');
});

test('an unfinished workout is written on the next open more than 4 hours after its last tick', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = await connected(phone, storage);
  await loadProgram(app, PROGRAM_A);
  trainAll(app, setsOfDay(app) - 1);
  assert.deepEqual(heldOf(app, phone, 'workout'), []);
  // the clock cannot be moved, so the tick is: 5 hours back. The first day Health was connected goes with it
  storage.setItem('fuel.health.write', JSON.stringify({ from: app.run('addDays(today(),-2)') }));
  app.run(`{const b=blocks()['made-up-a'],t=b.times['0|0'];t.start-=18e6;t.end-=18e6;b.sets.forEach(x=>x.at&&(x.at-=18e6));save()}`);
  const again = await reopened(phone, storage);
  assert.equal(heldOf(again, phone, 'workout').length, 1);
});

test('a workout marked as written by the watch is not written by the phone', async () => {
  const phone = writePhone(), watch = phoneInbox(), app = await connected(phone, memoryStorage(), watch);
  await loadProgram(app, PROGRAM_A);
  trainAll(app);
  assert.equal(heldOf(app, phone, 'workout').length, 1);
  const { start, end } = app.json(`blocks()['made-up-a'].times['0|0']`);
  arrive(app, watch, entryOf('k1', app.run('today()'), '23:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, start, end, health: true }));
  assert.equal(app.run(`blocks()['made-up-a'].times['0|0'].health`), true);
  assert.deepEqual(heldOf(app, phone, 'workout'), []);
});

test('writing starts the day Health is connected, and a restore does not write older days', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = healthApp(phone, storage);
  app.run(`{const old=addDays(today(),-1);day(old).entries.push({id:'old1',slot:'Lunch',foodId:'madeup1',name:'Old stew',g:1,kcal:1,p:0,c:0,f:0});
    S.weights[old]=80;S.weightTyped[old]=true;save()}`);
  app.run('writeHealth()');
  assert.deepEqual(phone.writes, [], 'nothing before Health is connected');
  await readHealthNow(app, [], []);
  assert.deepEqual(phone.writes.at(-1), { since: app.run('today()'), records: [] });
  assert.deepEqual(JSON.parse(storage.getItem('fuel.health.write')), { from: app.run('today()') });
  const file = app.run('madeBackup()');
  app.run(`openFile(${JSON.stringify(file)})`);
  await flush();
  await app.tap('repOk');
  for (let i = 0; i < 8; i++) await flush();
  app.run('writeHealth(true)');
  assert.deepEqual(phone.writes.at(-1).records, []);
});

test('with the switch off, nothing is written', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = await connected(phone, storage);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.match(app.screen(), /data-a="healthWrite" role="switch" aria-checked="true"><span>Write to Apple Health</, 'on after connecting');
  await app.tap('healthWrite');
  assert.match(app.screen(), /aria-checked="false"/);
  const sent = phone.writes.length;
  logMeal(app, 'lunch ' + STEW);
  app.run('writeHealth();writeHealth(true)');
  const again = await reopened(phone, storage);
  again.run('writeHealth(true)');
  assert.equal(phone.writes.length, sent);
  await again.tap('tab', { t: 'settings' });
  await again.tap('sp', { p: 'health' });
  await again.tap('healthWrite');
  assert.deepEqual(phone.writes.at(-1).records.map(r => r.name), ['Test stew']);
});

test('a refused type is named on Settings, and a write that fails leaves the save alone', async () => {
  const phone = writePhone(), app = await connected(phone);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.doesNotMatch(app.screen(), /mTOR cannot write/);
  app.context.window.fuelHealthWritten(JSON.stringify({ ok: true, refused: ['Weight'] }));
  assert.match(app.screen(), /mTOR cannot write Weight\. Turn it on in Settings, Health, Data Access\./);
  app.context.window.fuelHealthWritten(JSON.stringify({ ok: true, refused: ['Protein', 'Weight'] }));
  assert.match(app.screen(), /mTOR cannot write Protein and Weight\. Turn them on in/);
  phone.write = () => { throw new Error('the phone could not do healthWrite'); };
  logMeal(app, 'lunch ' + STEW);
  app.run('writeHealth()');
  assert.equal(app.run('save.ok'), true);
  assert.equal(app.run('entries(today()).length'), 1);
});

test('a failed write by the phone is sent again at the next save', async () => {
  const phone = writePhone(), app = await connected(phone);
  logMeal(app, 'lunch ' + STEW);
  app.run('writeHealth()');
  const sent = phone.writes.length;
  app.context.window.fuelHealthWritten(JSON.stringify({ ok: false, refused: [] }));
  app.run('writeHealth()');
  assert.equal(phone.writes.length, sent + 1);
});

test('in another time zone only the worked-out times differ, which the phone does not count as an edit', async () => {
  const zone = process.env.TZ;
  try {
    // Set before connecting: Health writing starts at that day, which in UTC is a day ahead each New York evening.
    process.env.TZ = 'America/New_York';
    const phone = writePhone(), app = await connected(phone);
    logMeal(app, 'lunch ' + STEW);
    const [home] = held(app, phone);
    process.env.TZ = 'Asia/Tokyo';
    app.run('writeHealth(true)');
    const [away] = phone.writes.at(-1).records;
    assert.notEqual(away.at, home.at);
    assert.deepEqual({ ...away, at: 0 }, { ...home, at: 0 });
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
});

// What the page asks the phone to write. apple/FuelCore runs this same file against a stand-in for Apple Health.
const WRITE_FIXTURE = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/health-write.json', import.meta.url);
test('the list to write holds the food, the typed weight and the finished workout, as the page names them', async () => {
  const phone = writePhone(), storage = memoryStorage(), app = await connected(phone, storage);
  await loadProgram(app, PROGRAM_A);
  storage.setItem('fuel.health.write', JSON.stringify({ from: '2020-01-01' }));
  app.run(`S.log['2020-01-02']={entries:[{id:'meal1',slot:'Lunch',foodId:'madeup1',name:'Test stew',g:200,kcal:266,p:20,c:26,f:8}]};
    S.weights={'2020-01-02':82.5};S.weightTyped={'2020-01-02':true};
    {const b=blocks()['made-up-a'];b.times['0|0']={start:1577988000000,end:1577991600000};
     b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',name:'Wobble press',weight:20,reps:9,done:true,date:'2020-01-02',at:1577991600000})}
    save()`);
  app.run('writeHealth(true)'); // the whole list, as on open
  const { records } = phone.writes.at(-1);
  // the meal and the weigh-in have no time of their own, so theirs is named for the phone's time zone
  for (const r of records) if (r.kind !== 'workout') r.at += Date.parse(r.day + 'T00:00Z') - tapTime(r.day, '00:00');
  const request = { since: '2020-01-01', records };
  if (process.env.UPDATE_FIXTURES) writeFileSync(WRITE_FIXTURE, JSON.stringify(request, null, 1) + '\n');
  assert.deepEqual(request, JSON.parse(readFileSync(WRITE_FIXTURE, 'utf8')), 'run with UPDATE_FIXTURES=1 if the list changed on purpose');
});

test('the pack lets the watch show the scores once Apple Health is connected, with no switch', async () => {
  const sent = [], storage = memoryStorage();
  const watch = { waiting: () => [], added() {}, pack(text, scores) { sent.push([JSON.parse(text).format, scores]); } };
  const { app } = made(storage, bodyPhone(), watch);
  assert.deepEqual(sent.at(-1), ['fuel-pack', false]);
  storage.setItem('fuel.health', '1');
  app.run('sendPack()');
  assert.deepEqual(sent.at(-1), ['fuel-pack', true]);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.doesNotMatch(app.screen(), /Show Body/);
});

test('food keeps the time it was logged, also from the watch, and a backup with it can be read', async () => {
  const app = openApp(memoryStorage()), from = Date.now();
  logMeal(app, 'lunch ' + STEW);
  const at = app.run('entries(today())[0].at');
  assert.ok(at >= from && at <= Date.now());
  const copy = app.run('cloneEntry({...entries(today())[0],at:5}).at');
  assert.ok(copy >= from, 'food copied from another day was logged now');
  app.run(`ADD.meal({id:'w1',at:1234,day:'2020-01-02',slot:'Dinner',items:[{foodId:'x',name:'Stew',g:1,kcal:1,p:1,c:1,f:1}]})`);
  assert.equal(app.run("entries('2020-01-02')[0].at"), 1234);
  assert.equal(app.run('!!readData(JSON.stringify(backupData()))'), true);
  assert.equal(app.run("okEntry({...entries('2020-01-02')[0],at:'late'})"), false);
});

// docs/watch-sync.md, "The Load look": a saved pick is never an error, whatever it holds.
const OLD_PICKS = [{ choice: 'pulse', at: 1893502800000 }, { choice: 'daily', at: 1 }, { choice: 'ring', at: 1 }, { choice: 'pulse' },
  { choice: 'pulse', at: '1' }, {}, null, 'pulse', 7, ['pulse', 1]];

test('saved data, a snapshot and a backup open with any saved Load look, which is then dropped', async () => {
  const app = openApp();
  app.run('S.weights={\'2030-01-01\':82.5};save()');
  const data = app.json('S'), backup = app.json('backupData()');
  assert.ok(!('loadLook' in backup.settings));
  for (const loadLook of OLD_PICKS) {
    const at = JSON.stringify(loadLook), saved = JSON.stringify({ ...data, settings: { ...data.settings, loadLook } });
    const storage = memoryStorage();
    storage.setItem('fuel.v1', saved);
    const opened = openApp(storage);
    assert.deepEqual([opened.json('S.weights'), opened.json("'loadLook' in S.settings")], [data.weights, false], `saved: ${at}`);
    assert.ok(!('loadLook' in opened.json('backupData().settings')), `a new backup: ${at}`);
    assert.ok(!('loadLook' in opened.json('makePack()')), `a new pack: ${at}`);
    opened.run('save()');
    assert.ok(!('loadLook' in JSON.parse(storage.getItem('fuel.v1')).settings), `saved again: ${at}`);
    // a snapshot holds the data as saved, and a backup is the file: both are read by the same check
    for (const text of [saved, JSON.stringify({ ...backup, settings: { ...backup.settings, loadLook } })]) {
      const read = app.json(`readData(${JSON.stringify(text)})`);
      assert.ok(read && !('loadLook' in read.settings), `read back: ${at}`);
    }
    const other = openApp();
    await importFile(other, JSON.stringify({ ...backup, settings: { ...backup.settings, loadLook } }));
    assert.deepEqual([other.json('S.weights'), other.json("'loadLook' in S.settings")], [data.weights, false], `imported: ${at}`);
  }
});

// docs/watch-sync.md, "The two colours in the pack": Load's colour and the card, chosen in Settings.
const FIRST_COLOURS = { loadColour: 'grape', cardColour: 'night' };
const colours = app => app.json('({loadColour:S.settings.loadColour,cardColour:S.settings.cardColour})');
const tapColour = (app, k, v) => app.run(`A.pickColour(${JSON.stringify({ k, v })})`);

test('a new phone has Grape on Night blue, and each choice tapped is kept, sent in the pack and put in the backup', () => {
  const storage = memoryStorage(), app = openApp(storage);
  assert.deepEqual(colours(app), FIRST_COLOURS);
  assert.deepEqual(app.json('makePack().colours'), { load: 'grape', card: 'night' });
  assert.deepEqual(app.json('COLOUR_PICKS.loadColour.list.map(x=>x[1])'), ['Jade', 'Spring green', 'Grape', 'Sunny', 'Turquoise']);
  assert.deepEqual(app.json('COLOUR_PICKS.cardColour.list.map(x=>x[1])'), ['Night blue', 'Soft light', 'Sunshine', 'Violet']);
  for (const load of app.json('COLOUR_PICKS.loadColour.list.map(x=>x[0])')) for (const card of app.json('COLOUR_PICKS.cardColour.list.map(x=>x[0])')) {
    tapColour(app, 'loadColour', load);
    tapColour(app, 'cardColour', card);
    const pair = { loadColour: load, cardColour: card }, at = `${load} on ${card}`;
    assert.deepEqual(colours(app), pair, at);
    assert.deepEqual(colours(openApp(storage)), pair, `saved at once: ${at}`); // no Save button
    assert.deepEqual(app.json('makePack().colours'), { load, card }, `the pack: ${at}`);
    const backup = app.json('backupData()');
    assert.deepEqual([backup.settings.loadColour, backup.settings.cardColour], [load, card], `the backup: ${at}`);
    assert.ok(app.json(`!!readData(${JSON.stringify(JSON.stringify(backup))})`), `the backup reads: ${at}`);
    assert.deepEqual([app.json('cellPick.load'), app.json('cellPick.card')], [load, card], `Today reads it: ${at}`);
  }
  // a tap that is no choice changes nothing
  const before = colours(app);
  tapColour(app, 'loadColour', 'mint');
  tapColour(app, 'unit', 'kg');
  tapColour(app, '__proto__', 'jade');
  assert.deepEqual([colours(app), app.json('S.settings.unit')], [before, 'lb']);
});

test('a backup or a snapshot brings its two colours back, and the next pack has them', async () => {
  const app = openApp();
  app.run('S.weights={\'2030-01-01\':82.5};save()');
  tapColour(app, 'loadColour', 'turquoise');
  tapColour(app, 'cardColour', 'violet');
  const backup = JSON.stringify(app.json('backupData()')), saved = app.run('JSON.stringify(S)');
  // onto a phone that had made another pick
  const other = openApp();
  tapColour(other, 'loadColour', 'sunny');
  await importFile(other, backup);
  assert.deepEqual(colours(other), { loadColour: 'turquoise', cardColour: 'violet' });
  assert.deepEqual(other.json('makePack().colours'), { load: 'turquoise', card: 'violet' });
  assert.deepEqual([other.json('cellPick.load'), other.json('cellPick.card')], ['turquoise', 'violet']);
  // a snapshot holds the data as saved
  const read = app.json(`readData(${JSON.stringify(saved)})`);
  assert.deepEqual([read.settings.loadColour, read.settings.cardColour], ['turquoise', 'violet']);
});

test('data, a snapshot and a backup from before the colours, or with a word that is not known, open on Grape and Night blue', async () => {
  const app = openApp();
  app.run('S.weights={\'2030-01-01\':82.5};save()');
  const data = app.json('S'), backup = app.json('backupData()');
  const without = ({ loadColour, cardColour, ...rest }) => rest;
  // none at all, as every older phone and backup has it; then a word of a later version, and what is no word
  const OLD = [without, s => ({ ...without(s), loadColour: 'jade' }), s => ({ ...s, loadColour: 'mint', cardColour: 'pale' }), s => ({ ...s, loadColour: '', cardColour: 'Night blue' }),
    s => ({ ...s, loadColour: 7, cardColour: null }), s => ({ ...s, loadColour: ['jade'], cardColour: { card: 'soft' } }), s => ({ ...s, loadColour: 'constructor', cardColour: '__proto__' })];
  for (const [i, change] of OLD.entries()) {
    const want = i === 1 ? { loadColour: 'jade', cardColour: 'night' } : FIRST_COLOURS, at = `case ${i}`; // one known choice beside a missing one stays
    const storage = memoryStorage();
    storage.setItem('fuel.v1', JSON.stringify({ ...data, settings: change(data.settings) }));
    const opened = openApp(storage);
    assert.deepEqual([opened.json('S.weights'), colours(opened)], [data.weights, want], `saved: ${at}`);
    assert.deepEqual(opened.json('makePack().colours'), { load: want.loadColour, card: want.cardColour }, `its pack: ${at}`);
    assert.deepEqual([opened.json('cellPick.load'), opened.json('cellPick.card')], [want.loadColour, want.cardColour], `Today: ${at}`);
    const file = JSON.stringify({ ...backup, settings: change(backup.settings) });
    for (const text of [JSON.stringify({ ...data, settings: change(data.settings) }), file]) {
      const read = app.json(`readData(${JSON.stringify(text)})`);
      assert.ok(read, `read back: ${at}`);
      assert.deepEqual([read.settings.loadColour, read.settings.cardColour], [want.loadColour, want.cardColour], `read back: ${at}`);
    }
    const other = openApp();
    tapColour(other, 'loadColour', 'sunny');
    tapColour(other, 'cardColour', 'soft');
    await importFile(other, file);
    assert.deepEqual([other.json('S.weights'), colours(other)], [data.weights, want], `imported: ${at}`);
  }
  // a value that is not known is drawn as the first choice even before it is saved again
  app.run("S.settings.loadColour='mint';S.settings.cardColour='pale'");
  assert.deepEqual([app.json('cellPick.load'), app.json('cellPick.card'), app.json('makePack().colours')], ['grape', 'night', { load: 'grape', card: 'night' }]);
});

test('two windows: each keeps the other\'s colour, and for the same choice the later pick wins', () => {
  const storage = memoryStorage(), a = openApp(storage), b = openApp(storage);
  tapColour(a, 'loadColour', 'jade');
  tapColour(b, 'cardColour', 'sunshine');
  assert.deepEqual(colours(openApp(storage)), { loadColour: 'jade', cardColour: 'sunshine' });
  a.run('otherSaved()');
  tapColour(a, 'cardColour', 'soft');
  tapColour(b, 'cardColour', 'violet'); // later
  a.run('otherSaved()');
  for (const app of [a, b, openApp(storage)]) assert.deepEqual(colours(app), { loadColour: 'jade', cardColour: 'violet' });
});

test('a warm-up changed on the watch reaches the phone once, also when it comes twice, late or in the wrong order', async () => {
  const day = '2030-01-01', first = warmEntry('m1', day, '12:00', { weight: LB(40), reps: 8 });
  const second = warmEntry('m2', day, '12:05', { reps: 6 }), other = warmEntry('m3', day, '12:06', {}, 1);
  for (const sent of [[first, second, other], [other, second, first], [second, first, second, first, other]]) {
    const phone = phoneInbox(), app = await watchWithProgram(phone);
    for (const e of sent) arrive(app, phone, e);
    arrive(app, phone, ...sent);
    const warm = app.json("S.training.blocks['made-up-a'].warmSets");
    assert.equal(warm.length, 2);
    assert.deepEqual(warmPack(app).map(w => w.slice(1)), [['6', true], ['3', true]]);
    assert.equal(warmPack(app)[0][0], 40, 'the later change did not name the weight, so it stays');
    assert.deepEqual(phone.inbox, []);
    assert.deepEqual(Object.keys(app.json('S.synced')).sort(), ['m1', 'm2', 'm3']);
  }
});

test('of a warm-up changed on both sides the later one stands, for the tick, the weight and the reps each', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone), day = app.run('today()');
  await onTrain(app);
  typeWarm(app, 0, 'weight', '45');
  const now = Date.now(), at = (e, ms) => ({ ...e, at: now + ms });
  arrive(app, phone, at(warmEntry('n1', day, '12:00', { weight: LB(30), reps: 5 }), -60000));
  assert.deepEqual(warmPack(app)[0], [45, '5', true], 'ticked and its reps kept, but the weight typed since stays');
  arrive(app, phone, at(warmEntry('n2', day, '12:00', { weight: LB(50) }), 60000));
  assert.deepEqual(warmPack(app)[0], [50, '5', true]);
  arrive(app, phone, at(warmEntry('n3', day, '12:00', { done: false }), 120000));
  assert.deepEqual(warmPack(app)[0], [50, '5', false], 'taken back, with its numbers');
});

test('Don’t save on the watch takes back its warm-ups, and leaves what was changed on the phone since', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone), day = '2020-03-02';
  await onTrain(app);
  arrive(app, phone, warmEntry('o1', day, '12:00', { weight: LB(40), reps: 8 }), warmEntry('o2', day, '12:01', { reps: 7 }));
  typeWarm(app, 0, 'weight', '45');
  arrive(app, phone, takenBack('o3', 'o1'), takenBack('o4', 'o2'));
  assert.deepEqual(warmPack(app)[0], [45, '9', false]);
  // taken back before it arrives: it never shows
  arrive(app, phone, takenBack('o6', 'o5'));
  arrive(app, phone, warmEntry('o5', day, '12:00', {}, 1));
  assert.equal(warmPack(app)[1][2], false);
});

/* ---------- a workout saved on the watch is finished (docs/watch-sync.md, "When a workout is done") ---------- */
// The same two files the Swift test reads: what the watch sends for a Save with sets left, and the page's pack after it.
const SAVED_EARLY = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/saved-early.json'));
const SAVED_PACK = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack-saved.json', import.meta.url);
const SAVE_DAY = '2030-01-01';
const dayOne = app => block(app, 'made-up-a').sets.filter(x => x.cycle === 0 && x.day === 0);
const doneSets = app => dayOne(app).filter(x => x.done).map(x => `${x.slot}.${x.set}`).sort();
const trainDay = app => app.json('ui.tr && [ui.tr.c, ui.tr.d]');
const nextDay = app => app.json(`(x => [x.c, x.d])(trStart(blocks()['made-up-a']))`);
const saveEntry = (id, time = '12:10', key = {}, rest = {}) => entryOf(id, SAVE_DAY, time, 'workout', {
  key: { block: 'made-up-a', cycle: 0, day: 0, ...key }, start: tapTime(SAVE_DAY, '12:00'), end: tapTime(SAVE_DAY, time), ...rest });
async function watchOnSaveDay(phone = phoneInbox(), storage = memoryStorage()) {
  const app = watchApp(phone, storage);
  setClock(app, SAVE_DAY + 'T18:00:00');
  await loadProgram(app, PROGRAM_A);
  app.run('S.meals=[];save()'); // the seed's meals have new ids each run
  return app;
}

test('a Save with sets left finishes the day for the iPhone, Today and the pack the watch reads', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  assert.deepEqual(await onTrain(app) && trainDay(app), [0, 0]);
  arrive(app, phone, ...SAVED_EARLY);

  assert.deepEqual(doneSets(app), ['0.0', '0.1']);
  assert.deepEqual(block(app, 'made-up-a').skips, {}, 'the sets left are not skipped');
  assert.deepEqual(nextDay(app), [0, 1]);
  assert.deepEqual(trainDay(app), [0, 1], 'Train was on that day, and moved on');
  const today = app.json(`todayWorkout('${SAVE_DAY}')`);
  assert.deepEqual([today.name, today.done, today.did, today.sets], ['Kitchen day', true, 2, 5]);

  app.run('sendPack()');
  const pack = { ...phone.lastPack(), at: 1893506400000, day: SAVE_DAY };
  if (process.env.UPDATE_FIXTURES) writeFileSync(SAVED_PACK, JSON.stringify(pack, null, 1) + '\n');
  assert.deepEqual(pack, JSON.parse(readFileSync(SAVED_PACK, 'utf8')), 'run with UPDATE_FIXTURES=1 if the pack changed on purpose');
  assert.deepEqual(pack.program.next, { cycle: 0, day: 1 });
  assert.deepEqual(pack.program.days.map(d => d.saved), [true, undefined, undefined, undefined]);
});

test('the day saved with sets left opens again, and doing or unticking sets does not make it unfinished', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...SAVED_EARLY);
  await onTrain(app);
  await app.tap('trDaySheet');
  assert.match(shown(app.sheet()), /Kitchen day Day 1 · Done, 2 of 5 sets/);
  await app.tap('trPick', { d: 0 });
  assert.equal(shown(under(app.screen())), '2 of 5 sets done. Saved on your watch.');

  // the same entries again change nothing, and leave him on the day he opened
  arrive(app, phone, ...SAVED_EARLY);
  assert.deepEqual(trainDay(app), [0, 0]);

  app.run('trToggle(0,2);trToggle(1,0);trToggle(1,1);save();render()');
  assert.deepEqual(doneSets(app), ['0.0', '0.1', '0.2', '1.0', '1.1']);
  assert.deepEqual(nextDay(app), [0, 1]);
  app.run('for(const [s,i] of [[0,0],[0,1],[0,2],[1,0],[1,1]])trToggle(s,i);save();render()');
  assert.deepEqual(doneSets(app), []);
  assert.deepEqual(nextDay(app), [0, 1], 'no set is ticked, and it stays finished');
});

test('a Save from an older watch, with no set and nothing about Health, finishes the day too', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  setClock(app, SAVE_DAY + 'T12:30:00'); // well inside the 4 hours after which any workout counts
  arrive(app, phone, setEntry('o1', SAVE_DAY, '12:00'), saveEntry('o2'));
  assert.deepEqual(nextDay(app), [0, 1]);
  assert.deepEqual(app.json(`doneWorkouts('${SAVE_DAY}').map(w => w.name)`), ['Kitchen day'], 'the phone writes it to Health at once');
  arrive(app, phone, saveEntry('o3', '12:20', { day: 1 }));
  assert.deepEqual(nextDay(app), [1, 0]);
});

test('a workout saved before the phone kept a list of saves counts as finished', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...SAVED_EARLY);
  app.run(`delete S.training.blocks['made-up-a'].saved`);
  assert.deepEqual(nextDay(app), [0, 1]);
});

test('a workout saved before that list, and not in Health, stays finished when its sets change after', async () => {
  // opens the app on such a save, with these sets ticked on the watch
  const older = async (...entries) => {
    const phone = phoneInbox(), storage = memoryStorage(), was = await watchOnSaveDay(phone, storage);
    arrive(was, phone, ...entries, saveEntry('o2'));
    was.run(`delete S.training.blocks['made-up-a'].saved;save()`);
    const app = watchApp(phone, storage);
    setClock(app, SAVE_DAY + 'T18:00:00');
    await onTrain(app);
    app.run(`ui.tr={b:'made-up-a',c:0,d:0}`);
    assert.equal(block(app, 'made-up-a').times['0|0'].health, undefined);
    assert.deepEqual(block(app, 'made-up-a').saved, { '0|0': 'o2' });
    return { app, phone };
  };
  const from = app => block(app, 'made-up-a').times['0|0']?.from;
  const set = setEntry('o1', SAVE_DAY, '12:00');
  // the watch's times stay. Without their mark, only the list of saved days can say the day is finished
  const unmark = app => app.run(`delete blocks()['made-up-a'].times['0|0'].from`);

  const { app: unticked } = await older(set);
  unticked.run('trToggle(0,0);save()');
  assert.deepEqual([doneSets(unticked), from(unticked)], [[], 'o2']);
  unmark(unticked);
  assert.deepEqual(nextDay(unticked), [0, 1], 'every set unticked');

  const { app: ticked } = await older();
  ticked.run('trToggle(0,0);save()');
  assert.deepEqual([doneSets(ticked), from(ticked)], [['0.0'], 'o2']);
  unmark(ticked);
  assert.deepEqual(nextDay(ticked), [0, 1], 'a first set ticked');

  const { app: swapped } = await older(set);
  swapped.run(`trReplace(0,'alt:mop-twirl')`);
  assert.deepEqual([doneSets(swapped), from(swapped)], [[], 'o2']);
  unmark(swapped);
  assert.deepEqual(nextDay(swapped), [0, 1], 'its only exercise with sets swapped away');

  const { app: undone, phone } = await older(set);
  arrive(undone, phone, entryOf('o3', SAVE_DAY, '12:15', 'undo', { of: 'o2' }));
  assert.deepEqual(nextDay(undone), [0, 0], 'an Undo on the watch still opens it again');
});

test('a file whose workout names a damaged save still opens, and its backup does too', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...SAVED_EARLY);
  const file = app.json('JSON.parse(madeBackup())'), b = file.training.blocks['made-up-a'];
  delete b.saved;
  b.times['0|0'].from = 5;
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(file))}).training.blocks['made-up-a'].saved`), undefined);
});

test('the backup keeps which workouts were saved', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...SAVED_EARLY);
  const file = app.json('JSON.parse(madeBackup())');
  assert.deepEqual(file.training.blocks['made-up-a'].saved, { '0|0': 'r5' });
  assert.ok(app.run('!!readData(madeBackup())'), 'and it reads back');
  file.training.blocks['made-up-a'].saved = { '0|0': 5 };
  assert.ok(!app.run(`readData(${JSON.stringify(JSON.stringify(file))})`), 'damaged');
});

/* A replay in a made-up order, the same for a seed: the watch's entries arrive late, twice and shuffled, the app is
   opened again in between, and the sets left are ticked on the phone at any point. */
test('saves replayed in random orders lose no set, double none and leave the day finished', async () => {
  const all = [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]];
  for (let seed = 1; seed <= 25; seed++) {
    let n = seed;
    const rand = below => { n = (n * 48271) % 2147483647; return n % below; };
    const mix = list => list.map(x => [rand(1000), x]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const phone = phoneInbox(), storage = memoryStorage();
    let app = await watchOnSaveDay(phone, storage);
    const order = mix(all), onWatch = order.slice(0, 1 + rand(4)), onPhone = order.slice(onWatch.length).filter(() => rand(2));
    const entries = [...onWatch.map(([slot, set], i) => setEntry(`s${i}`, SAVE_DAY, `12:0${i}`,
      { slot, set, exercise: slot ? 'teapot-row' : 'wobble-press' })), saveEntry('w')];
    const steps = mix([...entries, ...entries.filter(() => rand(2)), ...onPhone]);
    for (const step of steps) {
      if (rand(3) === 0) { app = watchApp(phone, storage); setClock(app, SAVE_DAY + 'T18:00:00'); }
      if (!Array.isArray(step)) arrive(app, phone, step);
      else app.run(`ui.tr={b:'made-up-a',c:0,d:0};trToggle(${step[0]},${step[1]});save()`);
    }
    const expected = [...onWatch, ...onPhone].map(x => x.join('.')).sort();
    assert.deepEqual(doneSets(app), expected, `seed ${seed}`);
    assert.equal(dayOne(app).length, expected.length, `seed ${seed}: no set twice`);
    assert.deepEqual(nextDay(app), [0, 1], `seed ${seed}`);
    assert.deepEqual(phone.inbox, [], `seed ${seed}`);
  }
});

test('a date more than 11 months before today is written with its year, a newer one without', () => {
  const app = openApp();
  setClock(app, '2030-11-20T12:00:00');
  const short = k => app.run(`shortDate('${k}')`), long = k => app.run(`niceDate('${k}')`);
  assert.equal(short('2030-01-20'), 'Jan 20', '10 months old');
  assert.equal(long('2030-01-20'), 'Sun, Jan 20');
  assert.equal(short('2029-11-20'), 'Nov 20, 2029', '12 months old');
  assert.equal(long('2029-11-20'), 'Tue, Nov 20, 2029');
  assert.equal(short('2029-12-20'), 'Dec 20', 'exactly 11 months old, in the year before');
  assert.equal(short('2029-12-19'), 'Dec 19, 2029', 'a day more than 11 months');
});

test('the age of a date is counted across January 1, not by the year it is in', () => {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  const short = k => app.run(`shortDate('${k}')`);
  assert.equal(short('2029-12-31'), 'Dec 31', 'last year, two weeks old');
  assert.equal(short('2029-03-15'), 'Mar 15', '10 months old, last year');
  assert.equal(short('2029-01-15'), 'Jan 15, 2029', '12 months old');
  assert.equal(short('2030-01-01'), 'Jan 1');
  setClock(app, '2030-01-31T12:00:00'); // February has no 31st: 11 months before is its last day
  assert.equal(short('2029-02-28'), 'Feb 28');
  assert.equal(short('2029-02-27'), 'Feb 27, 2029');
});

// Each day's targets are kept (targetHistory), so a day that is over is judged by its own. 2030-03-04 is a Monday.
const kcalOn = (app, day) => app.run(`targetsOn('${day}').kcal`);

test('a day that is over keeps the target it had when the goal changes, and today follows the new one', () => {
  const app = openApp();
  moveTo(app, '2030-03-04');
  app.run('S.weights[today()] = 80; S.targetHistory = {}'); // only what these days keep
  eatDays(app, '2030-03-04', 3);
  moveTo(app, '2030-03-07');
  app.run("A.goal({ g: 'lose' })");
  const now = app.run('S.targets.kcal');
  assert.notEqual(now, 2600);
  assert.deepEqual(['2030-03-04', '2030-03-06', '2030-03-07', '2030-03-09'].map(d => kcalOn(app, d)), [2600, 2600, now, now]);
  // one entry for each change, not one for each day
  assert.deepEqual(app.json('Object.keys(S.targetHistory).filter(d => d >= "2030-03-04")'), ['2030-03-04', '2030-03-07']);
  app.run("A.goal({ g: 'custom' }); S.targets.kcal = 2600; S.targets.c = 290; save()"); // put back the same day: nothing to keep
  assert.deepEqual(app.json('Object.keys(S.targetHistory).filter(d => d >= "2030-03-04")'), ['2030-03-04']);
});

test('more burn on the watch moves the target with no tap, and past days keep theirs', () => {
  const app = openApp();
  const burn = (day, kcal) => app.run(`for (let i = 1; i <= 7; i++) S.health[addDays('${day}', -i)] = { active: ${kcal} - 2000, resting: 2000 }`);
  moveTo(app, '2030-03-04');
  burn('2030-03-04', 2800);
  app.run("setGoal('maintain'); render()");
  assert.equal(app.run('S.targets.kcal'), 2800);
  eatDays(app, '2030-03-04', 2, 2800);
  moveTo(app, '2030-03-08'); // the app was not opened on the 6th and 7th
  burn('2030-03-08', 3200);
  app.run('render()');
  assert.equal(app.run('S.targets.kcal'), 3200);
  assert.deepEqual(['2030-03-04', '2030-03-05', '2030-03-06', '2030-03-07', '2030-03-08'].map(d => kcalOn(app, d)), [2800, 2800, 2800, 2800, 3200]);
});

test('data from before targets were kept loads unchanged, and its older days go by the target of now', () => {
  const before = openApp();
  moveTo(before, '2030-03-04');
  eatDays(before, '2030-03-04', 2);
  const old = before.json('S');
  delete old.targetHistory;
  const storage = memoryStorage();
  storage.setItem('fuel.v1', JSON.stringify(old));
  const app = openApp(storage);
  const { targetHistory, ...rest } = app.json('S');
  assert.deepEqual(targetHistory, {});
  assert.deepEqual(rest, old);

  moveTo(app, '2030-03-06');
  app.run('S.targets.kcal = 2100; save()'); // the first change after the update: the days before it have nothing kept
  assert.deepEqual(['2030-03-04', '2030-03-05'].map(d => kcalOn(app, d)), [2100, 2100]);
  moveTo(app, '2030-03-07');
  app.run('S.targets.kcal = 2500; save()');
  assert.deepEqual(['2030-03-04', '2030-03-06', '2030-03-07'].map(d => kcalOn(app, d)), [2500, 2100, 2500]);
});

test('a past training day keeps its own calories and carbs, also when it is marked afterwards', () => {
  const app = openApp();
  moveTo(app, '2030-03-04');
  app.run('S.targets.trainOn = true; S.targets.trainKcal = 2900; day(today()).train = true; save()');
  eatDays(app, '2030-03-05', 1);
  moveTo(app, '2030-03-07');
  app.run('S.targets.trainOn = false; S.targets.kcal = 2000; S.targets.p = 150; save()');
  const on = d => app.json(`(t => [t.kcal, t.p, t.c, t.f, t.trainOn])(targetsOn('${d}'))`);
  assert.deepEqual(on('2030-03-04'), [2900, 190, 366, 75, true]);
  assert.deepEqual(on('2030-03-05'), [2600, 190, 290, 75, true]);
  app.run("day('2030-03-05').train = true");
  assert.deepEqual(on('2030-03-05'), [2900, 190, 366, 75, true]);
  assert.equal(on('2030-03-07')[0], 2000);
});

test('after a flight west, a change is not outlasted by what was kept on the later date', () => {
  const app = openApp();
  moveTo(app, '2030-03-05');
  app.run('S.targets.kcal = 2700; save()');
  moveTo(app, '2030-03-04'); // the clock is a date back
  app.run('S.targets.kcal = 2200; save()');
  moveTo(app, '2030-03-07');
  assert.equal(kcalOn(app, '2030-03-06'), 2200);
});

// Two windows of the website: two apps on one storage. Nothing tells one of the other's save here, unless a test does.
const log = (app, name) => app.run(`undoable('',()=>day(today()).entries.push(mkEntry({...S.foods[0],name:'${name}'},100,'Lunch')))`);
const logged = app => app.json('entries(today()).map(e=>e.name)');

test('two windows: a save takes in what the other saved, and an Undo takes back only its own', () => {
  const storage = memoryStorage(), a = openApp(storage), b = openApp(storage);
  log(a, 'one');
  log(b, 'two');
  assert.deepEqual(logged(b), ['one', 'two']);
  b.run('A.undo()');
  assert.deepEqual(logged(openApp(storage)), ['one']);
  // the other window's change comes while the Undo is offered
  log(b, 'three');
  log(a, 'four');
  b.run('otherSaved()');
  b.run('A.undo()');
  assert.deepEqual(logged(openApp(storage)).sort(), ['four', 'one']);
});

test('two windows: a save that another one wrote over at the same moment is put back', () => {
  const storage = memoryStorage(), a = openApp(storage), b = openApp(storage), before = storage.getItem('fuel.v1');
  log(a, 'one');
  storage.setItem('fuel.v1', before); // the other window did not see it yet
  log(b, 'two');
  a.run('otherSaved()');
  assert.deepEqual(logged(openApp(storage)), ['two', 'one']);
  const text = storage.getItem('fuel.v1');
  b.run('otherSaved()');
  assert.deepEqual(logged(b), ['two', 'one']);
  assert.equal(storage.getItem('fuel.v1'), text, 'with both in it, no window saves again');
  // so is one that a page from before this wrote over, which knows of no counts
  const { saves, ...old } = JSON.parse(before);
  storage.setItem('fuel.v1', JSON.stringify(old));
  a.run('otherSaved()');
  assert.ok(logged(openApp(storage)).includes('one'));
});

test('two windows: what each side changed is kept, down to the field', () => {
  const app = openApp(), merge = (was, mine, theirs) => app.json(`merge(${[was, mine, theirs].map(x => JSON.stringify(x)).join()})`);
  const row = (id, more) => ({ id, ...more });
  assert.deepEqual(merge({ a: 1, b: 1, c: 1 }, { a: 2, b: 1, c: 2 }, { a: 1, b: 3, c: 3 }), { a: 2, b: 3, c: 2 }, 'the same field in both: the one that saves last');
  assert.deepEqual(merge({ a: 1, b: 1 }, { b: 1 }, { a: 1 }), {}, 'deleted in one each');
  assert.deepEqual(merge([row('x', { g: 1 })], [], [row('x', { g: 2 })]), [row('x', { g: 2 })], 'deleted here, edited there');
  assert.deepEqual(merge([row('x', { g: 1 })], [row('x', { g: 2 })], []), [row('x', { g: 2 })], 'edited here, deleted there');
  assert.deepEqual(merge([row('x'), row('y')], [row('y')], [row('x')]), []);
  const day = (...ids) => ({ entries: ids.map(id => row(id)), complete: false });
  assert.deepEqual(merge({ d: day('x') }, {}, { d: day('x', 'y') }), { d: day('y') }, 'the only food of a day undone here, one added there');
  assert.deepEqual(merge({ d: day('x') }, { d: day('x', 'y') }, {}), { d: day('y') }, 'and the other way round');
  const set = more => ({ cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press', weight: null, reps: null, done: false, ...more });
  assert.deepEqual(merge([], [set({ weight: 20 })], [set({ reps: 8, done: true })]), [set({ weight: 20, reps: 8, done: true })], 'one set, half typed in each');
  assert.deepEqual(merge([false, false], [true, false], [false, true]), [true, true], 'ticks');
  assert.deepEqual(merge([0, 1], [0, 1], [1, 0]), [1, 0], 'an order');
  assert.deepEqual(merge([{ foodId: 'a', g: 1 }], [{ foodId: 'a', g: 1 }, { foodId: 'b', g: 1 }], [{ foodId: 'a', g: 2 }]), [{ foodId: 'a', g: 2 }, { foodId: 'b', g: 1 }], 'what is in a meal');
});

test('two windows: an entry’s grams and what they come to stay together', () => {
  const app = openApp(), merge = (was, mine, theirs) => app.json(`merge(${[was, mine, theirs].map(x => JSON.stringify(x)).join()})`);
  const eaten = (g, kcal, slot = 'Lunch') => [{ id: 'x', slot, g, kcal, p: g / 10, c: g / 5, f: g / 20 }];
  assert.deepEqual(merge(eaten(100, 200), eaten(100, 220), eaten(200, 400)), eaten(100, 220), 'both changed the amount: all five from the one that saves last');
  assert.deepEqual(merge(eaten(100, 200), eaten(100, 200, 'Dinner'), eaten(200, 400)), eaten(200, 400, 'Dinner'), 'only the other did, and the meal moved here');
  assert.deepEqual(merge(eaten(100, 200), eaten(150, 300), eaten(100, 200, 'Dinner')), eaten(150, 300, 'Dinner'));
});

test('a Health line for a date that does not exist is not read', () => {
  const app = openApp();
  assert.deepEqual(app.json("readHealth('2020-02-30 active=612 resting=1890\\n2020-13-01 weight=80 kg\\n2020-02-29 active=612 resting=1890')").map(o => o.k), ['2020-02-29']);
});

test('two windows: a window open on damaged data takes in what the other repaired, and an erase stays erased', () => {
  const storage = memoryStorage(), good = openApp(storage);
  log(good, 'one');
  const text = storage.getItem('fuel.v1');
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage);
  assert.match(app.bar(), /could not be read/);
  storage.setItem('fuel.v1', text);
  storage.removeItem('fuel.v1.unreadable.open');
  app.run('otherSaved()');
  assert.deepEqual(logged(app), ['one']);
  assert.equal(app.json('S.foods.length'), good.json('S.foods.length'), 'the foods of an empty phone are not added');
  assert.equal(app.bar(), '');
  good.run('S=seed();save()');
  app.run('otherSaved()');
  app.run('save()');
  assert.deepEqual(logged(openApp(storage)), []);
});

test('the iPhone app saves the data as it is, with no counts, and never looks for another window', () => {
  const files = memoryStorage(), app = openApp(memoryStorage(), undefined, files);
  log(app, 'one');
  assert.equal(files.getItem('fuel.v1'), app.run('JSON.stringify(S)'));
  const other = JSON.stringify({ ...app.json('S'), log: {} });
  files.setItem('fuel.v1', other);
  app.run('otherSaved()');
  assert.deepEqual(logged(app), ['one']);
  assert.equal(files.getItem('fuel.v1'), other);
});

// The meals the plus sheet and Foods offer, at a time of a made-up day.
const offeredAt = async (app, time) => {
  setClock(app, `2030-01-16T${time}:00`);
  app.run('ui.date = ui.now = today()');
  await app.tap('tab', { t: 'foods' });
  const filled = (app.screen().match(/class="btn pri[^"]*"[^>]*>/g) || []).map(b => (b.match(/data-slot="(\w+)"/) || [])[1]);
  await app.tap('navAdd');
  return { plus: app.sheet().match(/Food for (\w+)/)[1], filled, next: app.run('nextMeal(today())') };
};
// The stew is made up.
const logStew = (app, time, slot) => {
  setClock(app, `2030-01-16T${time}:00`);
  app.run(`if (!food('stew')) S.foods.push({ id: 'stew', name: 'Test stew', kcal: 100, p: 10, c: 5, f: 2, src: 'manual' });
    day(today()).entries.push(mkEntry(food('stew'), 100, '${slot}')); save()`);
};

test('a snack after midnight leaves the afternoon snack where it was', async () => {
  const app = openApp();
  logStew(app, '00:20', 'Snacks');
  assert.deepEqual(await offeredAt(app, '00:30'), { plus: 'snacks', filled: ['Breakfast'], next: 'Breakfast' });
  assert.deepEqual(await offeredAt(app, '07:30'), { plus: 'breakfast', filled: ['Breakfast'], next: 'Breakfast' });
  logStew(app, '08:00', 'Breakfast');
  logStew(app, '12:30', 'Lunch');
  // the Snacks row holds the night's food, so it has no Add button: Dinner does not take it over
  assert.deepEqual(await offeredAt(app, '15:30'), { plus: 'snacks', filled: [], next: 'Snacks' });
  assert.deepEqual(await offeredAt(app, '18:00'), { plus: 'dinner', filled: ['Dinner'], next: 'Dinner' });
  logStew(app, '15:40', 'Snacks');
  assert.deepEqual(await offeredAt(app, '15:45'), { plus: 'dinner', filled: ['Dinner'], next: 'Dinner' }, 'the afternoon snack counts');
});

test('only a snack logged before 4 AM on its own day is one of the night', () => {
  const app = openApp();
  const night = (slot, at, k = '2030-01-16') => app.run(`nightSnack('${k}', { slot: '${slot}', at: ${at && new Date(at).getTime()} })`);
  assert.equal(night('Snacks', '2030-01-16T00:00:00'), true);
  assert.equal(night('Snacks', '2030-01-16T03:59:00'), true);
  assert.equal(night('Snacks', '2030-01-16T04:00:00'), false);
  assert.equal(night('Snacks', '2030-01-16T23:30:00'), false);
  assert.equal(night('Snacks', '2030-01-16T00:20:00', '2030-01-15'), false, 'logged to the day before');
  assert.equal(night('Snacks', null), false, 'no time');
  for (const slot of ['Breakfast', 'Lunch', 'Dinner']) assert.equal(night(slot, '2030-01-16T00:20:00'), false, slot);
});

// Lunch and a snack on the day before, then a copy at `time`, 12:30 AM unless said: the whole day, or one meal repeated. The stew is made up.
const afterACopy = async (meal, time = '00:30') => {
  const app = openApp();
  logStew(app, '12:30', 'Lunch');
  logStew(app, '15:40', 'Snacks');
  app.run(`S.log['2030-01-15'] = S.log['2030-01-16']; delete S.log['2030-01-16']; save()`);
  setClock(app, `2030-01-16T${time}:00`);
  app.run('ui.date = ui.now = today()');
  await app.tap('tab', { t: 'foods' });
  if (meal) {
    await app.tap('addMeal', { slot: meal });
    await app.tap('copySlot', { k: '2030-01-15', slot: meal });
  } else {
    await app.tap('navAdd');
    await app.tap('copyPrev');
  }
  return app;
};
const sentFor = app => app.json(`healthRecords('2030-01-16').map(r => [r.slot, new Date(r.at).getHours(), r.waits === true])`);

test('a day copied after midnight leaves Dinner next in the afternoon', async () => {
  const app = await afterACopy();
  // for Apple Health each goes by its meal, and waits for that time: none goes as eaten at 12:30 AM
  assert.deepEqual(sentFor(app), [['Lunch', 12, true], ['Snacks', 15, true]]);
  assert.deepEqual(await offeredAt(app, '15:30'), { plus: 'dinner', filled: ['Dinner'], next: 'Dinner' });
  assert.equal(app.run('!!readData(JSON.stringify(backupData()))'), true, 'a backup with a copy can be read');
  // a snack really eaten that night is still one of the night
  logStew(app, '00:40', 'Snacks');
  assert.equal(app.run('nightSnack(today(), entries(today()).at(-1))'), true);
});

test('one snack repeated after midnight is still a snack of the night', async () => {
  const app = await afterACopy('Snacks');
  assert.equal(app.run('nightSnack(today(), entries(today())[0])'), true);
  assert.deepEqual(sentFor(app), [['Snacks', 0, false]]);
});

test('a snack repeated in the day is a copy, which waits for the afternoon', async () => {
  for (const time of ['04:00', '10:00']) {
    const app = await afterACopy('Snacks', time);
    assert.deepEqual(sentFor(app), [['Snacks', 15, true]], time);
  }
});

test('one other meal repeated is a copy, which waits for its time', async () => {
  const app = await afterACopy('Lunch');
  assert.deepEqual(sentFor(app), [['Lunch', 12, true]]);
});

// The watch has no page to draw here, so its words are read from the files that hold them.
test('the watch says that Apple Health did not save a workout, and names the resting heart rate "Rest HR"', () => {
  const swift = file => readFileSync(new URL(`../apple/Watch/${file}`, import.meta.url), 'utf8');
  const finish = swift('Workout/FinishScreen.swift'), body = swift('Body/BodyPage.swift');
  assert.match(finish, /"Apple Health did not save it\. Your sets are safe\."/);
  assert.match(finish, /Button\("Save without"\) \{ Task \{ await save\(summary, skipHealth: true\) \} \}/);
  assert.match(body, /tile\(\s*"Rest HR", face\.resting\.text/);
  assert.doesNotMatch(finish + body, /"Skip Health"|"Rest, day"/);
});

// A waiting Undo stays when the watch or Apple Health sends something (page/data.js, saveArrived). The food is made up.
const waiting = app => app.run('!!toast.undo') && /data-a="undo"/.test(text(app, '#toast'));
const names = app => app.json('entries(today()).map(e=>e.name)').sort();
const stored = storage => JSON.parse(storage.getItem('fuel.v1'));
// A lunch of oats on the two days before, so that Add on today's Lunch row logs it again.
const usualLunch = app => app.run(`S.foods.push({id:'oats1',name:'Test oats',kcal:370,p:13,c:68,f:7,src:'manual'});
  for(const n of [1,2])S.log[addDays(today(),-n)]={complete:false,entries:[mkEntry(food('oats1'),100,'Lunch')]};save()`);
const addUsualLunch = async app => { await app.tap('tab', { t: 'foods' }); await app.tap('addUsual', { slot: 'Lunch' }); };

test('a watch meal leaves the Undo of a usual meal, which then takes out only that meal', async () => {
  const watch = phoneInbox(), storage = memoryStorage(), app = watchApp(watch, storage), t = app.run('today()');
  usualLunch(app);
  await addUsualLunch(app);
  arrive(app, watch, meal('w1', t, '00:01'));
  assert.ok(waiting(app), 'the Undo is still there');
  arrive(app, watch, meal('w2', t, '00:02'));
  assert.ok(waiting(app), 'and after a second entry');
  await app.tap('undo');
  assert.deepEqual(names(app), ['Test stew', 'Test stew']);
  assert.deepEqual(names(watchApp(watch, storage)), ['Test stew', 'Test stew'], 'and so it is saved');
  assert.deepEqual(Object.keys(stored(storage).synced).sort(), ['w1', 'w2']);
  assert.equal(app.run('S.log[addDays(today(),-1)].entries.length'), 1);
});

test('new burn from Apple Health leaves the Undo, also when it moves the calorie target', async () => {
  const phone = healthPhone(), storage = memoryStorage(), app = await connected(Object.assign(writePhone(), phone), storage);
  const days = kcal => Array.from({ length: 14 }, (_, n) => ({ k: app.run(`addDays(today(),-${n + 1})`), active: kcal, resting: 1800, watchHours: 20 }));
  usualLunch(app);
  app.run("S.weights[today()]=90;setGoal('lose');save();render()");
  await readHealthNow(app, days(400), []);
  for (const [asked, kcal] of [[false, 900], [true, 1400]]) {
    const before = app.run('S.targets.kcal');
    await addUsualLunch(app);
    if (asked) await readHealthNow(app, days(kcal), []);
    else { app.run('askHealth()'); await answer(app, days(kcal), []); }
    assert.ok(app.run('S.targets.kcal') > before, 'the target moved with the burn');
    app.run('render()');
    assert.ok(waiting(app), `the meal's Undo is still there, asked: ${asked}`);
    assert.doesNotMatch(text(app, '#toast'), /Imported/);
    await app.tap('undo');
    assert.deepEqual(names(app), []);
    const saved = stored(storage);
    assert.deepEqual(Object.values(saved.health).map(h => h.active), Array(14).fill(kcal));
    assert.ok(saved.targets.kcal > before, 'and the target stays moved');
    assert.ok(!saved.log[app.run('today()')]?.entries.length);
  }
});

test('the Undo of a deleted food stays through a watch meal, and both foods are there after it', async () => {
  const watch = phoneInbox(), app = watchApp(watch), t = app.run('today()');
  app.run("day(today()).entries.push(mkEntry({...S.foods[0],name:'Test oats'},100,'Lunch'));save()");
  app.run("undoable('Deleted',()=>day(today()).entries.length=0)");
  arrive(app, watch, meal('w1', t, '00:01'));
  assert.ok(waiting(app));
  await app.tap('undo');
  assert.deepEqual(names(app), ['Test oats', 'Test stew']);
});

test('a deleted entry, meal group or weigh-in comes back by Undo, and what the watch sent meanwhile stays', async () => {
  const watch = phoneInbox(), app = watchApp(watch), t = app.run('today()');
  app.run(`day(today()).entries.push(mkEntry({...S.foods[0],name:'Test oats'},100,'Lunch'),mkEntry(S.foods[1],50,'Breakfast','Made-up bowl'));
    S.weights['2020-01-01']=80;save();ui.tab='foods';ui.fv='today';render()`);
  const id = app.run('entries(today())[0].id'), grouped = app.run('entries(today())[1].id');
  const removals = [
    () => app.run(`ctx.entry=entries(today()).find(e=>e.id==='${id}');ctx.entryDay=today();A.entryDel()`),
    () => app.run(`A.grpDel({id:'${grouped}'})`),
    () => app.run("A.delW({k:'2020-01-01'})"),
  ];
  for (const [n, remove] of removals.entries()) {
    const before = app.json('[entries(today()).map(e=>e.id).sort(),S.weights["2020-01-01"]]');
    remove();
    arrive(app, watch, meal('w' + n, t, '00:0' + n));
    assert.ok(waiting(app), `removal ${n}`);
    app.run('A.undo()');
    assert.deepEqual(app.json('[entries(today()).map(e=>e.id).sort(),S.weights["2020-01-01"]]'), [[...before[0], `w${n}i0`].sort(), 80], `removal ${n}`);
  }
});

test('the Undo goes when it could not keep what the watch or Apple Health sent', async () => {
  const watch = phoneInbox(), app = await watchWithProgram(watch), t = app.run('today()');
  // the watch logs the set that was just ticked here, later: taking the tick back would take the watch's set too
  app.run(`undoable('Set logged',()=>{const b=blocks()['made-up-a'];b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',weight:10,reps:8,done:true,date:today(),at:1})})`);
  arrive(app, watch, setEntry('s1', t, '23:59'));
  assert.ok(!waiting(app));
  assert.equal(app.run("blocks()['made-up-a'].sets[0].reps"), 9);

  // a restore: what comes next was added to the new data only
  app.run("undoable('Data replaced',()=>S.replacedAt=1)");
  arrive(app, watch, meal('w1', t, '00:01'));
  assert.ok(!waiting(app));

  // Health's weigh-in replaces the one typed here a moment ago
  const health = healthApp(healthPhone()), { days } = madeHealth(health);
  health.run("undoable('Weight saved',()=>{S.weights[today()]=70;typedWeight(today(),true)})");
  await readHealthNow(health, days);
  assert.ok(!waiting(health));
  assert.equal(health.run('S.weights[today()]'), 81.647);
});

test('after Erase all data a watch meal ends the Undo, and the erased data stays erased', async () => {
  const watch = phoneInbox(), app = watchApp(watch), t = app.run('today()');
  usualLunch(app);
  await eraseAll(app);
  await replace(app);
  assert.ok(waiting(app), 'the Undo of the erase');
  arrive(app, watch, meal('w1', t, '23:59'));
  assert.ok(!waiting(app));
  assert.deepEqual(app.json('Object.keys(S.log)'), [t]);
});

test('a weigh-in that reaches the goal ends the Undo of a goal weight just saved, and no other', async () => {
  for (const choice of ['switch', 'ask']) {
    // Losing, with one weigh-in two days ago. A watch weight today makes the 7-day average the middle of the two.
    const losing = () => {
      const watch = phoneInbox(), app = watchApp(watch), t = app.run('today()');
      app.run(`for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};
        S.settings.unit='kg';Object.assign(S.targets,{goal:'lose',goalKg:70,atGoal:'${choice}'});S.weights[addDays(today(),-2)]=80;save();ui.tab='settings';ui.sp='targets';render()`);
      return { app, weigh: kg => arrive(app, watch, entryOf('g1', t, '00:01', 'weight', { kg })) };
    };
    const saveGoalWeight = async app => { app.run("$('#gw').value='75'"); await app.tap('saveGoalW'); assert.ok(waiting(app)); };
    const goal = app => app.json('[S.targets.goal,S.targets.goalKg,S.goalReached?.kg??null]');

    const reached = losing();
    await saveGoalWeight(reached.app);
    reached.weigh(70);
    assert.ok(!waiting(reached.app), choice);
    assert.deepEqual(goal(reached.app), [choice === 'switch' ? 'maintain' : 'lose', 75, 75], choice);

    const short = losing();
    await saveGoalWeight(short.app);
    short.weigh(78);
    assert.ok(waiting(short.app), `${choice}: not reached yet`);
    short.app.run('A.undo()');
    assert.deepEqual(goal(short.app), ['lose', 70, null], choice);

    // a meal's Undo has nothing to do with the goal
    const other = losing();
    other.app.run("S.targets.goalKg=75;save();undoable('Added',()=>day(today()).entries.push(mkEntry(S.foods[0],100,'Lunch')))");
    other.weigh(70);
    assert.ok(waiting(other.app), choice);
    other.app.run('A.undo()');
    assert.deepEqual(goal(other.app), [choice === 'switch' ? 'maintain' : 'lose', 75, 75], choice);
    assert.deepEqual(names(other.app), []);
  }
});

test('any other save still ends a waiting Undo, also after an arrival', async () => {
  const watch = phoneInbox(), app = watchApp(watch), t = app.run('today()');
  usualLunch(app);
  await addUsualLunch(app);
  arrive(app, watch, meal('w1', t, '00:01'));
  app.run('save()');
  assert.ok(!waiting(app));
});

/* ---------- after lifting: effort, caffeine and the clock difference (docs/watch-sync.md, "After lifting") ---------- */
// What the watch sends for a workout in another time zone, and the page's pack after it. For the Swift side too.
const FELT_ENTRIES = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/felt-entries.json'));
const FELT_PACK = new URL('../apple/FuelCore/Tests/FuelCoreTests/Fixtures/pack-felt.json', import.meta.url);
const DAY_ONE = { block: 'made-up-a', cycle: 0, day: 0 };
const feltAt = (id, time, answers, key = DAY_ONE) => ({ ...entryOf(id, SAVE_DAY, time, 'felt', { key, ...answers }), version: 2 });
const feltOf = (app, k = '0|0') => app.json(`(blocks()['made-up-a'].felt||{})['${k}']||null`);
const timesOf = (app, k = '0|0') => app.json(`blocks()['made-up-a'].times['${k}']`);
const sentPack = (app, phone) => { app.run('sendPack()'); return phone.lastPack(); };
// answered or taken back on the iPhone, at a time of SAVE_DAY. The screens that do it are not built yet
const phoneSays = (app, field, value, time) =>
  app.run(`feltPut(blocks()['made-up-a'],0,0,'${field}',${JSON.stringify(value)},${tapTime(SAVE_DAY, time)});save()`);
const RECORD = { effort: 6, effortAt: FELT_ENTRIES[3].at, caffeine: false, caffeineAt: FELT_ENTRIES[2].at, from: { effort: 'f4', caffeine: 'f3' } };

test('the watch’s answers and clock difference are kept, and the pack shows them for a day trained today', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...FELT_ENTRIES);
  assert.deepEqual(feltOf(app), RECORD, 'the later effort, and the caffeine the change did not touch');
  assert.equal(timesOf(app).offset, 540);

  const pack = { ...sentPack(app, phone), at: 1893506400000, day: SAVE_DAY };
  if (process.env.UPDATE_FIXTURES) writeFileSync(FELT_PACK, JSON.stringify(pack, null, 1) + '\n');
  assert.deepEqual(pack, JSON.parse(readFileSync(FELT_PACK, 'utf8')), 'run with UPDATE_FIXTURES=1 if the pack changed on purpose');
  assert.deepEqual(pack.program.days[0].felt, { effort: 6, caffeine: false });
  assert.equal(pack.caffeineLast, false);
  assert.deepEqual(pack.program.days.slice(1).filter(d => 'felt' in d), []);

  setClock(app, '2030-01-02T09:00:00');
  const next = sentPack(app, phone);
  assert.deepEqual(next.program.days.filter(d => 'felt' in d), [], 'the next day the answers stay on the iPhone');
  assert.equal(next.caffeineLast, false);
});

test('the watch’s answers, newest first and sent twice, end the same and count once', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  arrive(app, phone, ...[...FELT_ENTRIES].reverse(), ...FELT_ENTRIES);
  assert.deepEqual(feltOf(app), RECORD);
  assert.equal(timesOf(app).offset, 540);
  assert.deepEqual(phone.inbox, []);

  phoneSays(app, 'effort', null, '23:00');
  const after = feltOf(app);
  arrive(app, phone, ...FELT_ENTRIES);
  assert.deepEqual(feltOf(app), after, 'a repeat changes nothing, also after a change on the iPhone');
  const again = watchApp(phone, app.localStorage);
  arrive(again, phone, ...FELT_ENTRIES);
  assert.deepEqual(feltOf(again), after);
});

test('the later answer wins, for effort and for caffeine each by itself', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  phoneSays(app, 'effort', 8, '12:20');
  arrive(app, phone, feltAt('g1', '12:10', { effort: 3, caffeine: true }));
  assert.deepEqual([feltOf(app).effort, feltOf(app).caffeine], [8, true], 'an older watch effort loses, its caffeine counts');
  assert.deepEqual(feltOf(app).from, { caffeine: 'g1' });

  arrive(app, phone, feltAt('g2', '12:30', { effort: 4 }));
  assert.deepEqual([feltOf(app).effort, feltOf(app).caffeine], [4, true]);

  // taking an answer back removes it and keeps its time, so an older one does not come back
  phoneSays(app, 'caffeine', null, '12:40');
  arrive(app, phone, feltAt('g3', '12:35', { caffeine: true }));
  assert.ok(!('caffeine' in feltOf(app)));
  assert.equal(feltOf(app).caffeineAt, tapTime(SAVE_DAY, '12:40'));
  assert.deepEqual(feltOf(app).from, { effort: 'g2' });
  arrive(app, phone, feltAt('g4', '12:50', { caffeine: false }));
  assert.equal(feltOf(app).caffeine, false);
});

test('an answer not given is never "no"', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  assert.equal(feltOf(app), null, 'a workout nobody answered has no record');
  assert.ok(!('caffeineLast' in sentPack(app, phone)));

  arrive(app, phone, setEntry('h0', SAVE_DAY, '12:00'), feltAt('h1', '12:10', { effort: 7 }));
  assert.ok(!('caffeine' in feltOf(app)));
  let pack = sentPack(app, phone);
  assert.deepEqual(pack.program.days[0].felt, { effort: 7 });
  assert.ok(!('caffeineLast' in pack));

  // with both taken back the day has no felt, and the last answer is the one before
  arrive(app, phone, feltAt('h2', '12:20', { caffeine: true }, { ...DAY_ONE, day: 1 }));
  arrive(app, phone, feltAt('h3', '12:30', { caffeine: false }));
  assert.equal(sentPack(app, phone).caffeineLast, false, 'the one answered latest');
  phoneSays(app, 'caffeine', null, '12:40');
  phoneSays(app, 'effort', null, '12:40');
  pack = sentPack(app, phone);
  assert.ok(!('felt' in pack.program.days[0]));
  assert.equal(pack.caffeineLast, true);
});

test('an answer that is not one stays in the inbox and changes nothing', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  const bad = [{}, { effort: 0 }, { effort: 11 }, { effort: 6.5 }, { effort: '6' }, { caffeine: 'no' }, { caffeine: 0 }]
    .map((answers, i) => feltAt('i' + i, '12:10', answers));
  bad.push({ ...feltAt('i9', '12:10', { effort: 5 }), version: 3 });
  arrive(app, phone, ...bad);
  assert.equal(app.run("blocks()['made-up-a'].felt"), undefined);
  assert.equal(phone.inbox.length, bad.length);
  assert.deepEqual(phone.told, []);
});

test('the watch’s clock difference replaces the one the iPhone noted', async () => {
  const zone = process.env.TZ;
  try {
    process.env.TZ = 'America/Bogota';
    const phone = phoneInbox(), app = await watchOnSaveDay(phone);
    arrive(app, phone, FELT_ENTRIES[0]);
    assert.equal(timesOf(app).offset, -300, 'its own, at the first set');
    arrive(app, phone, FELT_ENTRIES[1]);
    assert.equal(timesOf(app).offset, 540);

    // another time the same program day was done: its own times and clock stay
    const later = FELT_ENTRIES[1].at + 7 * 864e5;
    arrive(app, phone, { ...FELT_ENTRIES[1], id: 'j1', at: later, start: later - 36e5, end: later, offset: 60 });
    assert.equal(timesOf(app).offset, 540);

    // an older watch app sends none, and the iPhone's own stands
    arrive(app, phone, setEntry('j2', SAVE_DAY, '12:00', { day: 1 }));
    const { offset, ...old } = saveEntry('j3', '12:10', { day: 1 });
    arrive(app, phone, old);
    assert.equal(timesOf(app, '0|1').offset, -300);
  } finally {
    if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone;
  }
});

test('a tick on the iPhone notes the clock difference, and a workout from before has none', async () => {
  const app = await watchOnSaveDay();
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(timesOf(app).offset, zoneAt(timesOf(app).start));

  app.run("delete blocks()['made-up-a'].times['0|0'].offset");
  setClock(app, SAVE_DAY + 'T18:05:00');
  await app.tap('trTick', { s: '0', i: '1' });
  assert.ok(!('offset' in timesOf(app)), 'a later set does not add one');
});

test('answers sent again after a restore count once, and dropping the watch’s entries takes them out', async () => {
  const phone = phoneInbox(), app = await watchOnSaveDay(phone);
  const after = at => new Date(at + 60000).toISOString();
  setClock(app, after(FELT_ENTRIES[0].at));
  arrive(app, phone, FELT_ENTRIES[0]);
  const file = app.run('madeBackup()'); // before the finish and the answers
  setClock(app, after(FELT_ENTRIES.at(-1).at));
  arrive(app, phone, ...FELT_ENTRIES.slice(1));
  await restore(app, file);
  assert.equal(feltOf(app), null);
  sendAgain(app, phone, FELT_ENTRIES);
  assert.deepEqual(feltOf(app), RECORD);
  assert.equal(timesOf(app).offset, 540);

  app.run('dropWatch()');
  assert.equal(feltOf(app), null);
});

test('workouts saved before one had its kind are named by one read of the workouts alone, asked once', async () => {
  const phone = healthPhone();
  phone.named = [];
  phone.kinds = since => phone.named.push(since);
  const app = healthApp(phone), { days } = madeHealth(app), [old, older] = [120, 200].map(n => app.run(`addDays(today(),-${n})`));
  const done = (day, more) => ({ day, name: 'Workout', min: 33, kcal: 300, ...more });
  app.run(`S.workouts=${JSON.stringify({ [older]: [{ name: 'Running', min: 20 }], [old]: [
    { name: 'Workout', min: 33, kcal: 300 }, { name: 'Workout', min: 33, kcal: 300 }, { name: 'Workout', min: 12 }] })}`);
  await readHealthNow(app, days, []);
  assert.deepEqual(phone.named, [old], 'from the oldest that lacks a kind: a run is named by its name');
  const before = app.json('({health:S.health,weights:S.weights,body:S.body})');
  const answered = workouts => app.context.window.fuelHealthKinds(JSON.stringify({ ok: true, days: [], workouts }));
  // two alike in one day are told apart by their order, and the third is of no known kind
  answered([done(old, { kind: 'Jump rope' }), done(old, { kind: 'Table tennis' }), done(old, { min: 12, kcal: undefined })]);
  assert.deepEqual(app.json(`S.workouts['${old}'].map(w=>kindOf(w))`), ['Jump rope', 'Table tennis', 'Workout']);
  assert.equal(app.json('S.healthRead.kinds'), 1);
  assert.deepEqual(app.json('({health:S.health,weights:S.weights,body:S.body})'), before, 'no number changes');
  await readHealthNow(app, days, []);
  assert.deepEqual(phone.named, [old], 'not asked again');
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'food' });
  assert.match(app.screen(), /Jump rope<small>\w{3} \d+ · 33 min/);
  assert.match(app.screen(), /Run<small>\w{3} \d+ · 20 min/);
});

test('a new workout keeps its kind, and a read that found nothing asks again for the old ones', async () => {
  const phone = healthPhone();
  phone.named = [];
  phone.kinds = since => phone.named.push(since);
  const app = healthApp(phone), { days, y } = madeHealth(app), old = app.run('addDays(today(),-120)');
  app.run(`S.workouts={'${old}':[{name:'Workout',min:33}]}`);
  await readHealthNow(app, days, [{ day: y, name: 'Workout', kind: 'Jump rope', min: 33.2, kcal: 300 }]);
  assert.deepEqual(app.json(`S.workouts['${y}']`), [{ name: 'Workout', kind: 'Jump rope', min: 33, kcal: 300 }]);
  app.context.window.fuelHealthKinds(JSON.stringify({ ok: false, days: [], workouts: [] }));
  await readHealthNow(app, days, []);
  app.context.window.fuelHealthKinds(JSON.stringify({ ok: true, days: [], workouts: [] }));
  await readHealthNow(app, days, []);
  assert.deepEqual(phone.named, [old, old, old]);
  assert.equal(app.run('S.healthRead.kinds'), undefined);
});
