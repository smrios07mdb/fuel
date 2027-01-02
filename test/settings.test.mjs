// Tests of page/settings.js: Settings, backups, programs and old data.
// Shared helpers are in helpers.mjs. Run: node --test test/settings.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { flush, memoryStorage, memoryDb, openApp, fromPlus, logByPaste, text, replaceOff, replace, pickFile, importFile, todayTotals, rounded, LINES, LINES_TOTAL, fillUp, DAMAGED, settle, putSnap, damagedWithSnapshot, usedPhone, PROGRAM_A, PROGRAM_B, loadProgram, training, logSets, withTwoBlocks, eraseAll, setClock, block, phoneInbox, watchApp, arrive, tapTime, entryOf, setEntry, writePhone, connected, openBody, words, eatDays, moveTo, meal, addProgramTo, onTrain, onExercise, openNote } from './helpers.mjs';

// Back up now, on Settings, Backup, and back to Foods.
async function backUp(app) {
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('export');
  app.run("ui.tab='foods';ui.sp=null;render()");
}

test('a backup file restores the log on a phone with no data', async () => {
  const old = openApp();
  await logByPaste(old, LINES);
  old.clipboard = '2020-01-02 active=612 resting=1890 weight=180 lb'; // Health lines import on the first tap
  await fromPlus(old, 'paste');
  await backUp(old);
  assert.ok(old.shared, 'export hands a file to the share sheet');

  const fresh = openApp();
  assert.deepEqual(todayTotals(fresh), { kcal: 0, p: 0, c: 0, f: 0 });
  await importFile(fresh, await old.shared.text());

  const reloaded = openApp(fresh.localStorage);
  assert.deepEqual(rounded(todayTotals(reloaded)), LINES_TOTAL);
  assert.deepEqual(reloaded.json('S.health["2020-01-02"]'), { active: 612, resting: 1890 });
  assert.equal(Math.round(reloaded.run('S.weights["2020-01-02"]') * 100) / 100, 81.65);
});

test('Settings and each of its pages open with the round Back and the title beside it', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'settings' });
  const top = (title, act) => new RegExp(`^<div class="readytop"><button class="btn round" ${act} aria-label="Back to ([^"]+)"><svg[^]*?</svg></button><div><h1>${title}</h1></div></div>`);
  assert.equal(app.screen().match(top('Settings', 'data-a="home"'))?.[1], 'Foods', 'the website has no Today');
  for (const [id, [title]] of Object.entries(app.run('Object.fromEntries(Object.entries(SP).map(([k,v])=>[k,[v[0]]]))'))) {
    await app.tap('sp', { p: id });
    assert.equal(app.screen().match(top(title, 'data-a="sp" data-p=""'))?.[1], 'Settings', title);
    assert.doesNotMatch(app.screen(), /‹|class="btn sm back"/, title);
    await app.tap('sp', { p: '' });
  }
  assert.match(app.screen(), top('Settings', 'data-a="home"'));
});

test('erase shows what goes, waits for the tap, and can be undone', async () => {
  const app = openApp();
  await logByPaste(app, LINES);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('reset');
  await flush();
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL, 'opening the sheet changes nothing');
  await replace(app);
  assert.deepEqual(todayTotals(app), { kcal: 0, p: 0, c: 0, f: 0 });
  await app.tap('undo');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
});

test('a settings screen keeps its first line up to date as fields are saved', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'targets' });
  app.fire('change', { dataset: { set: 'targets.kcal' }, value: '2200' });
  assert.match(text(app, '#leadp'), /2,200 kcal/);

  await app.tap('sp', { p: 'usda' });
  app.fire('input', { id: 'ukey', dataset: {}, value: 'made-up-key' });
  assert.match(text(app, '#leadp'), /your own USDA key/);
  assert.doesNotMatch(text(app, '#leadb'), /Add your key/);
});

const STARTING = 'Starting numbers. Set your own.';
const settingsPage = async (app, p) => { await app.tap('tab', { t: 'settings' }); if (p) await app.tap('sp', { p }); return app.screen(); };
const change = (app, set, value, str) => app.fire('change', { dataset: { set, ...(str && { str: '1' }) }, value });
// The line under Things to check, with the names of its buttons. null when there is none.
const startingLine = app => app.json(`thingsToCheck().filter(t=>t.text==='${STARTING}').map(t=>t.btns.map(b=>b[0]))`)[0] || null;

test('a new phone says its targets and profile are starting numbers, until each is changed', async () => {
  const app = openApp();
  await settingsPage(app, 'targets');
  assert.match(text(app, '#leadp') || app.screen(), /Starting numbers\. Set your own\. Your target is 2,600 kcal a day/);
  assert.match(await settingsPage(app, 'profile'), /<p id="leadp">Starting numbers\. Set your own\. Add a weight/);
  assert.match(await settingsPage(app), /Things to check[\s\S]*Starting numbers\. Set your own\.[\s\S]*>Daily targets<\/button>[\s\S]*>Profile<\/button>/);
  assert.deepEqual(startingLine(app), ['Daily targets', 'Profile']);

  await settingsPage(app, 'profile');
  change(app, 'profile.age', '41');
  assert.doesNotMatch(text(app, '#leadp'), /Starting numbers/, 'gone as the field is saved');
  assert.deepEqual(startingLine(app), ['Daily targets']);
  assert.match(await settingsPage(app, 'targets'), /Starting numbers/);
  change(app, 'targets.kcal', '2200');
  assert.doesNotMatch(text(app, '#leadp'), /Starting numbers/);
  assert.equal(startingLine(app), null);
  assert.doesNotMatch(await settingsPage(app), /Starting numbers/);
});

test('someone who set targets never sees "Starting numbers", on Profile neither', async () => {
  const set = {
    calories: 'S.targets.kcal=2200', protein: 'S.targets.p=150', goal: "S.targets.goal='maintain'", 'goal weight': 'S.targets.goalKg=80',
    'training days': 'S.targets.trainOn=true', 'choice at the goal': "S.targets.atGoal='keep'",
    'back to the first numbers on a later day': "S.targetHistory={'2020-01-01':{kcal:2200,p:190,c:190,f:75}}",
  };
  for (const [what, code] of Object.entries(set)) {
    const app = openApp();
    app.run(`${code};save()`);
    const again = openApp(app.localStorage);
    assert.equal(startingLine(again), null, what);
    for (const p of ['targets', 'profile', null]) assert.doesNotMatch(await settingsPage(again, p), /Starting numbers/, `${what}, ${p}`);
  }
});

test('targets that were never set still say so with food logged, a changed unit and after an erase', async () => {
  const app = openApp();
  await logByPaste(app, LINES);
  app.run("S.settings.unit='kg';save()");
  assert.deepEqual(startingLine(openApp(app.localStorage)), ['Daily targets', 'Profile']);
  change(app, 'targets.kcal', '2200');
  await eraseAll(app);
  await replace(app);
  assert.deepEqual(startingLine(app), ['Daily targets', 'Profile']);
});

test('erase names the foods and meals left as the starter ones', async () => {
  const app = await usedPhone();
  await eraseAll(app);
  assert.match(app.sheet(), /<th scope="row">Foods<\/th><td>16<\/td><td>15 starter foods<\/td>/);
  assert.match(app.sheet(), /<th scope="row">Saved meals<\/th><td>4<\/td><td>4 starter meals<\/td>/);
  await pickFile(app, JSON.stringify(openApp().json('S')));
  assert.doesNotMatch(app.sheet(), /starter/, 'a backup brings its own');
});

test('VoiceOver is told whether targets are in grams or percent, and which goal is picked', async () => {
  const app = openApp();
  const picked = () => [...app.screen().matchAll(/data-a="(tmode|goal)" data-.="([a-z]+)"[^>]*aria-pressed="true"/g)].map(m => m.slice(1).join(' '));
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'targets' });
  const first = app.run("S.targets.goal||'custom'");
  assert.deepEqual(picked(), ['tmode g', 'goal ' + first]);
  await app.tap('tmode', { m: 'pct' });
  await app.tap('goal', { g: 'lose' });
  assert.deepEqual(picked(), ['tmode pct', 'goal lose']);
});

test('a backup imported over saved meals and targets can be undone', async () => {
  const app = openApp();
  app.run(`S.meals.push({ id: 'm1', name: 'Test bowl', items: [{ foodId: S.foods[0].id, g: 50 }] }); S.targets.kcal = 2000; save()`);
  const fresh = JSON.stringify(openApp().json('S'));
  await importFile(app, fresh);
  assert.equal(app.run('S.targets.kcal'), 2600);
  await app.tap('undo');
  assert.equal(app.run('S.targets.kcal'), 2000);
  assert.ok(app.json('S.meals').some(m => m.name === 'Test bowl'));
});

const snapKeys = async app => [...await app.run('snapList().then(all => all.map(x => x.k))')];

test('after seven days of new snapshots, the one from before the damage is still there', async () => {
  const db = memoryDb(), storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  storage.setItem('fuel.v1.unreadable.day', '2020-01-02'); // damaged once before, too
  const app = openApp(storage, db);
  for (const [i, k] of ['auto-2019-12-31', 'auto-2020-01-01', 'auto-2020-06-01', 'auto-2020-06-02'].entries()) await putSnap(app, k, i + 1);
  await logByPaste(app, LINES);
  for (let i = 1; i <= 7; i++) await putSnap(app, 'new-2099-01-0' + i, Date.now() + i * 1000);
  await app.tap('saveBad');
  await settle();
  await app.run('snapshot()'); // the delayed one, which the harness does not run by itself
  const kept = await snapKeys(app);
  assert.ok(kept.includes('auto-2020-06-02'), 'the newest from before this damage');
  assert.ok(kept.includes('auto-2020-01-01'), 'the newest from before the first damage');
  assert.ok(!kept.includes('auto-2020-06-01') && !kept.includes('auto-2019-12-31'), 'the other old ones still make room');

  const reopened = openApp(storage, db);
  await reopened.run('snapshot()');
  assert.ok((await snapKeys(reopened)).includes('auto-2020-06-02'), 'also after a reload');
});

const reopen = async (storage, db) => { const app = openApp(storage, db); await settle(); return app; };

test('saving the unreadable file with nothing logged keeps offering the snapshot until it is dismissed', async () => {
  const { app, db, storage } = await damagedWithSnapshot();
  await app.tap('saveBad');
  await settle();
  assert.equal(app.bar(), '');
  assert.match(app.screen(), /No data here yet\. A snapshot from .* exists\./);
  assert.equal(text(app, '#toast').includes('Backup screen'), false);

  const again = await reopen(storage, db);
  assert.match(again.screen(), /No data here yet/, 'still offered on the next open');
  await again.tap('recoverNo');
  assert.doesNotMatch((await reopen(storage, db)).screen(), /No data here yet/);
});

test('restoring the offered snapshot brings the log back and ends the offer', async () => {
  const { app, db, storage } = await damagedWithSnapshot();
  await app.tap('saveBad');
  await settle();
  await app.tap('recover');
  await app.tap('repOk');
  await settle();
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
  const again = await reopen(storage, db);
  assert.doesNotMatch(again.screen(), /No data here yet/);
  await again.tap('tab', { t: 'settings' });
  await again.tap('sp', { p: 'backup' });
  await again.tap('reset'); // erased later: the old offer does not come back
  await replace(again);
  await settle();
  assert.doesNotMatch((await reopen(storage, db)).screen(), /No data here yet/);
});

test('logging while the snapshot is offered keeps the offer, also over later opens', async () => {
  const { app, db, storage } = await damagedWithSnapshot();
  await app.tap('saveBad');
  await settle();
  await logByPaste(app, LINES);
  const stillOffered = /A snapshot from [^<]* still exists\. Restoring it replaces what is on this phone now\./;
  assert.match(app.screen(), stillOffered);
  assert.doesNotMatch(app.screen(), /No data here yet/);

  // a later day's snapshot of the new data is newer, and is not the one offered
  await putSnap(app, 'auto-2099-01-01', Date.now() + 1000, app.run('JSON.stringify(S)'));
  const again = await reopen(storage, db);
  assert.match(again.screen(), stillOffered);
  assert.equal(again.run('ui.recover.k'), 'auto-2020-01-01');
  await again.tap('recoverNo');
  assert.doesNotMatch((await reopen(storage, db)).screen(), /A snapshot from/);
});

test('saving the unreadable file with data logged says where the snapshots are', async () => {
  const { app, db, storage } = await damagedWithSnapshot();
  await logByPaste(app, LINES);
  await app.tap('saveBad');
  await settle();
  assert.match(text(app, '#toast'), /File saved\. Snapshots are on the Backup screen\./);
  assert.doesNotMatch(app.screen(), /No data here yet/);
  assert.doesNotMatch((await reopen(storage, db)).screen(), /No data here yet/);
});

test('kept copies can be saved and deleted on Backup, and erase says they remain', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.v1', DAMAGED);
  openApp(storage);
  storage.setItem('fuel.v1', '[1]');
  const app = openApp(storage);
  await logByPaste(app, LINES);
  await app.tap('saveBad'); // the notice ends, the copies stay

  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  assert.match(app.screen(), /Save the unreadable file 1[\s\S]*Save the unreadable file 2/);
  await app.tap('saveBad', { k: 'fuel.v1.unreadable' });
  assert.equal(await app.shared.text(), DAMAGED);

  await app.tap('reset');
  await flush();
  await replace(app);
  assert.match(text(app, '#toast'), /Unreadable data is still on Backup/);
  assert.equal(storage.getItem('fuel.v1.unreadable.1'), '[1]');

  await app.tap('delBad');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED, 'the first tap only asks');
  await app.tap('delBad');
  assert.equal(storage.getItem('fuel.v1.unreadable'), null);
  assert.equal(storage.getItem('fuel.v1.unreadable.1'), null);
  assert.doesNotMatch(app.screen(), /unreadable/);
});

test('a delete that fails part way leaves every copy that is still there on Backup', async () => {
  for (const stuck of ['fuel.v1.unreadable', 'fuel.v1.unreadable.1']) {
    const storage = memoryStorage(), remove = storage.removeItem;
    storage.setItem('fuel.v1', DAMAGED);
    openApp(storage);
    storage.setItem('fuel.v1', '[1]');
    const app = openApp(storage); // the notice is about the newer copy
    let failing = true;
    storage.removeItem = k => { if (failing && k === stuck) throw new Error('stuck'); return remove(k); };

    await app.tap('tab', { t: 'settings' });
    await app.tap('sp', { p: 'backup' });
    await app.tap('delBad');
    await app.tap('delBad');
    assert.match(text(app, '#toast'), /could not be deleted/);
    const left = ['fuel.v1.unreadable', 'fuel.v1.unreadable.1'].filter(k => storage.getItem(k) !== null);
    assert.ok(left.includes(stuck), stuck);
    assert.deepEqual([...app.screen().matchAll(/data-a="saveBad" data-k="([^"]*)"/g)].map(m => m[1]), left, stuck);
    // the notice stays only while the copy it offers to save is still there
    assert.equal(/could not be read/.test(app.bar()), left.includes('fuel.v1.unreadable.1'), stuck);

    failing = false;
    await app.tap('delBad');
    await app.tap('delBad');
    assert.equal(storage.getItem('fuel.v1.unreadable'), null, stuck);
    assert.equal(storage.getItem('fuel.v1.unreadable.1'), null, stuck);
    assert.doesNotMatch(app.screen(), /unreadable/);
  }
});

test('Back up now on the failed-save bar says the file was saved', async () => {
  const storage = memoryStorage();
  const app = openApp(storage);
  fillUp(storage);
  await logByPaste(app, LINES);
  await app.tap('export');
  assert.ok(app.shared);
  assert.match(text(app, '#toast'), /Backup saved/);
  assert.match(app.bar(), /Not saved/);
});

const BAD_FILE = /This file cannot be used\. Nothing was changed\./;
const ROWS = ['Food days', 'Food entries', 'Weigh-ins', 'Foods', 'Saved meals', 'Health days', 'Body days'];
// The two columns of counts on the open sheet, as { row: [on this phone, after] }.
const counts = app => Object.fromEntries([...app.sheet().matchAll(/<tr><th scope="row">(.*?)<\/th><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
  .map(([, row, now, after]) => [row, [+now, parseInt(after, 10)]])); // after an erase some say what they are: "4 starter meals"
const BEFORE_AND_AFTER_ERASE = {
  'Food days': [1, 0], 'Food entries': [2, 0], 'Weigh-ins': [1, 0], Foods: [16, 15], 'Saved meals': [4, 4], 'Health days': [1, 0], 'Body days': [1, 0],
};

test('import, restore and erase each show all seven counts before anything changes', async () => {
  const app = await usedPhone();
  const mine = app.localStorage.getItem('fuel.v1');
  const empty = JSON.stringify(openApp().json('S'));
  const open = {
    import: () => pickFile(app, empty),
    restore: async () => {
      app.run(`ui.snaps = [{ k: 'auto-x', t: Date.now(), why: '', days: 0, data: ${JSON.stringify(empty)} }]; sheet('Snapshots', '<button data-a="snapRestore">x</button>')`);
      await app.tap('snapRestore', { k: 'auto-x' });
    },
    erase: async () => { await app.tap('tab', { t: 'settings' }); await app.tap('sp', { p: 'backup' }); await app.tap('reset'); },
  };
  for (const [name, run] of Object.entries(open)) {
    await run();
    await flush();
    assert.deepEqual(Object.keys(counts(app)), ROWS, name);
    assert.deepEqual(counts(app), BEFORE_AND_AFTER_ERASE, name);
    assert.equal(app.localStorage.getItem('fuel.v1'), mine, `${name}: nothing changes before the tap`);
    await app.tap('close');
    assert.equal(app.sheet(), '');
    await app.tap('repOk').catch(() => {}); // a late tap after Cancel does nothing
    assert.equal(app.localStorage.getItem('fuel.v1'), mine, `${name}: Cancel changes nothing`);
  }
});

test('the replace sheet ends with its lime button, and Erase all data ends with Cancel', async () => {
  const order = app => [...text(app, '#repfoot').matchAll(/<button class="btn( pri| sun)? full" data-a="(\w+)"/g)].map(m => m[2] + (m[1] || ''));
  const app = await usedPhone(); // no IndexedDB here, so no safety copy: Back up now is the lime button until it has worked
  await pickFile(app, JSON.stringify(openApp().json('S')));
  assert.deepEqual(order(app), ['repOk', 'close', 'export pri']);
  await app.tap('export');
  assert.deepEqual(order(app), ['export', 'close', 'repOk pri']);
  assert.ok(app.run(`document.body.classList.contains('shut')`), 'the second tap of a double tap does not reach the new button');

  const fresh = openApp(); // nothing of its own: nothing to copy
  await pickFile(fresh, JSON.stringify(openApp().json('S')));
  assert.deepEqual(order(fresh), ['close', 'repOk pri']);

  fresh.run(`askReplace({ next: seed(), why: 'before erase', erase: true, title: 'Erase all data', micro: 'Backup' })`);
  assert.deepEqual(order(fresh), ['repOk sun', 'close']);
});

test('with no safety copy, the replace button stays off until a backup file is saved', async () => {
  const app = await usedPhone();
  await pickFile(app, JSON.stringify(openApp().json('S')));
  assert.match(text(app, '#repfoot'), /No safety copy could be made\. Back up first\./);
  assert.ok(replaceOff(app));
  await app.tap('repOk');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);

  app.run(`navigator.share = async () => { throw Object.assign(new Error('closed'), { name: 'AbortError' }) }`);
  await app.tap('export');
  assert.ok(replaceOff(app), 'closing the share sheet saved no file');

  app.run(`navigator.share = async () => {}`);
  await app.tap('export');
  assert.ok(!replaceOff(app));
  await app.tap('repOk');
  assert.deepEqual(todayTotals(app), { kcal: 0, p: 0, c: 0, f: 0 });
});

test('a damaged file is refused whole, and the log stays the same', async () => {
  const app = await usedPhone();
  app.run(`S.days.push({ id: 'd1', name: 'Test day', entries: entries(today()).map(({ id, ...e }) => e) }); save()`);
  const good = app.localStorage.getItem('fuel.v1');
  const key = app.run('today()');
  const damage = {
    'foods missing': j => { delete j.foods; },
    'log missing': j => { delete j.log; },
    'log is null': j => { j.log = null; },
    'log is a list': j => { j.log = []; },
    'a food without a name': j => { delete j.foods[3].name; },
    'a food with text for kcal': j => { j.foods[3].kcal = '52'; },
    'a serving without grams': j => { j.foods.find(f => f.serving).serving = { label: 'egg' }; },
    'a recipe without items': j => { j.foods[0].recipe = {}; },
    'a meal item without grams': j => { delete j.meals[0].items[0].g; },
    'meals is not a list': j => { j.meals = {}; },
    'a day without entries': j => { delete j.log[key].entries; },
    'an entry that is null': j => { j.log[key].entries[1] = null; },
    'an entry with no kcal': j => { j.log[key].entries[1].kcal = null; },
    'an entry in no meal': j => { j.log[key].entries[0].slot = 'Brunch'; },
    'a log day that is no date': j => { j.log.yesterday = j.log[key]; },
    'a usual day with a damaged entry': j => { delete j.days[0].entries[0].g; },
    'a weight that is text': j => { j.weights['2020-01-02'] = '81'; },
    'a health day that is a number': j => { j.health['2020-01-02'] = 2500; },
    'body fat that is text': j => { j.body['2020-01-02'].fat = 'x'; },
    'a target that is text': j => { j.targets.kcal = '2600'; },
    'settings that are a list': j => { j.settings = []; },
    'another version': j => { j.v = 2; },
    'a food id with markup': j => { j.foods[0].id = '"><img src=x onerror=alert(1)>'; },
    'a meal id with markup': j => { j.meals[0].id = 'a"b'; },
    'a meal item naming a food with markup': j => { j.meals[0].items[0].foodId = '<b>'; },
    'a usual day id with markup': j => { j.days[0].id = '<b>'; },
    'an entry id with markup': j => { j.log[key].entries[0].id = '"><img src=x onerror=alert(1)>'; },
    'an entry naming a food with markup': j => { j.log[key].entries[0].foodId = '<b>'; },
    'an unknown unit': j => { j.settings.unit = 'stone'; },
    'a unit with markup': j => { j.settings.unit = '<img src=x onerror=alert(1)>'; },
    'an unknown sex': j => { j.profile.sex = 'x'; },
    'an unknown macro mode': j => { j.targets.mode = 'oz'; },
    'an unknown goal': j => { j.targets.goal = 'shred'; },
  };
  const files = Object.entries(damage).map(([name, hurt]) => { const j = JSON.parse(good); hurt(j); return [name, JSON.stringify(j)]; });
  files.push(['cut off half way', good.slice(0, good.length / 2)], ['not an object', '[1]'], ['empty', '']);
  for (const [name, contents] of files) {
    app.run(`document.querySelector('#toast').innerHTML = ''`);
    await pickFile(app, contents);
    assert.match(text(app, '#toast'), BAD_FILE, name);
    assert.equal(app.sheet(), '', `${name}: no sheet opens`);
    assert.equal(app.localStorage.getItem('fuel.v1'), good, name);
  }
  await pickFile(app, good);
  assert.ok(counts(app)['Food days'], 'the undamaged file is accepted');
});

test('erase and import still open on a phone whose saved log has a day without entries', async () => {
  const saved = openApp().json('S');
  saved.log = { '2020-01-02': { complete: false }, '2020-01-03': null };
  saved.body = { '2020-01-02': null };
  delete saved.meals[0].items;
  const storage = memoryStorage();
  storage.setItem('fuel.v1', JSON.stringify(saved));
  const app = openApp(storage);
  const empty = JSON.stringify(openApp().json('S'));
  for (const [name, open] of Object.entries({
    erase: async () => { await app.tap('tab', { t: 'settings' }); await app.tap('sp', { p: 'backup' }); await app.tap('reset'); },
    import: () => pickFile(app, empty),
  })) {
    await open();
    await flush();
    assert.deepEqual(counts(app)['Food days'], [0, 0], name);
    assert.deepEqual(counts(app)['Food entries'], [0, 0], name);
    assert.deepEqual(counts(app)['Body days'], [0, 0], name);
    await app.tap('close');
  }
  await importFile(app, empty);
  assert.deepEqual(app.json('S.log'), {});
});

test('a backup from an older version, and one that names deleted foods, can still be imported', async () => {
  const app = await usedPhone();
  const j = app.json('S');
  for (const k of ['days', 'meta', 'body']) delete j[k];
  j.targets = { kcal: 2400, p: 180, c: 250, f: 70 };
  j.foods = j.foods.filter(f => f.name !== 'Egg, whole'); // still named by a saved meal and a logged entry
  const fresh = openApp();
  await importFile(fresh, JSON.stringify(j));
  assert.equal(fresh.run('S.targets.kcal'), 2400);
  assert.deepEqual(rounded(todayTotals(fresh)), LINES_TOTAL);
});

const BAD_PROGRAM = /This is not a training program file\. Nothing was changed\./;
const setNames = app => Object.values(training(app).blocks).map(b => b.sets.map(s => s.name));

test('a second program adds a block, and the same block again changes only its program', async () => {
  const app = await withTwoBlocks();
  assert.deepEqual(Object.keys(training(app).blocks), ['made-up-a', 'made-up-b']);
  assert.equal(training(app).current, 'made-up-a', 'the first block loaded stays current');

  const newer = JSON.parse(PROGRAM_A);
  newer.name = 'Made-up block A, again';
  newer.plans.usual[0].slots.shift(); // the slot with a logged set is gone from the program
  await loadProgram(app, JSON.stringify(newer));
  const blocks = training(app).blocks;
  assert.equal(Object.keys(blocks).length, 2);
  assert.equal(blocks['made-up-a'].program.name, 'Made-up block A, again');
  assert.deepEqual(setNames(app), [['Wobble press'], ['Stair hop']]);

  await app.tap('undo');
  assert.equal(training(app).blocks['made-up-a'].program.name, 'Made-up block A');
  assert.deepEqual(setNames(openApp(app.localStorage)), [['Wobble press'], ['Stair hop']]);
});

// Block A with every set ticked long ago, but for the very first one. `left` sets of its last day are not ticked either
async function trainedA(left = 0, lastSets = 1) {
  const app = openApp(), program = JSON.parse(PROGRAM_A);
  program.plans.easy[1].slots[0].sets = lastSets;
  await loadProgram(app, JSON.stringify(program));
  app.run(`{const b=S.training.blocks['made-up-a'];
    trDays(b).forEach(({c,d})=>trDay(b,c,d).slots.forEach((x,s)=>{for(let i=0;i<x.sets;i++)
      b.sets.push({block:'made-up-a',cycle:c,day:d,slot:s,set:i,exercise:x.exercise,name:x.exercise,weight:20,reps:9,done:true,date:'2020-01-02',at:1})}));
    b.sets.shift();b.sets.splice(b.sets.length-${left},${left});save()}`);
  return app;
}

test('a block whose last day is trained is finished when the next one is loaded, though an old set was never ticked', async () => {
  for (const [left, lastSets] of [[0, 1], [1, 2]]) { // the last day done, then with a set of it left long ago
    const app = await trainedA(left, lastSets);
    await loadProgram(app, PROGRAM_B);
    assert.equal(training(app).current, 'made-up-b');
    await loadProgram(app, PROGRAM_A);
    assert.equal(training(app).current, 'made-up-b', 'the finished block, loaded again, does not take over');
  }
});

test('a block whose last day is not trained stays current when the next one is loaded', async () => {
  const app = await trainedA(1);
  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-a');
});

test('a last day still being trained keeps its block current, until 4 hours after the last tick', async () => {
  const app = await trainedA(2, 2);
  setClock(app, '2030-01-15T18:00:00');
  app.run("ui.tab='train';ui.tr={b:'made-up-a',c:2,d:1};render()");
  await app.tap('trTick', { s: '0', i: '0' });
  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-a');
  setClock(app, '2030-01-15T22:30:00');
  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-b');
});

test('a last day taken up again more than 4 hours later keeps its block current', async () => {
  const app = await trainedA(3, 3);
  const tick = async (time, i) => {
    setClock(app, `2030-01-15T${time}:00`);
    app.run("ui.tab='train';ui.tr={b:'made-up-a',c:2,d:1};render()");
    await app.tap('trTick', { s: '0', i });
  };
  await tick('08:00', '0');
  await tick('18:00', '1'); // the workout's times keep the morning's end, and one set is left
  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-a');
});

test('a file that is not a whole training program changes nothing', async () => {
  const app = await withTwoBlocks();
  const saved = app.localStorage.getItem('fuel.v1');
  const damage = {
    'another format': p => { p.format = 'something-else'; },
    'another version': p => { p.version = 2; },
    'no block id': p => { delete p.block; },
    'a block id with markup': p => { p.block = '"><img src=x>'; },
    'a block id that is a built-in name': p => { p.block = '__proto__'; },
    'no name': p => { p.name = ' '; },
    'a mark that is a list': p => { p.mark = []; },
    'an unknown unit': p => { p.unit = 'stone'; },
    'no exercises': p => { delete p.exercises; },
    'an exercise without a name': p => { delete p.exercises['sofa-lift'].name; },
    'an unknown kind of rule': p => { p.rules.climb.kind = 'guess'; },
    'a plan with no days': p => { p.plans.usual = []; },
    'a day with no slots': p => { p.plans.usual[0].slots = []; },
    'a slot naming no exercise': p => { p.plans.usual[0].slots[0].exercise = 'constructor'; },
    'a slot naming no rule': p => { p.plans.usual[0].slots[0].rule = 'none'; },
    'sets that are text': p => { p.plans.usual[0].slots[0].sets = '3'; },
    'a rep range upside down': p => { Object.assign(p.plans.usual[0].slots[0], { repsLow: 11, repsHigh: 7 }); },
    'a double rule with no range': p => { delete p.plans.usual[0].slots[0].repsLow; delete p.plans.usual[0].slots[0].repsHigh; },
    'a double rule with half a range': p => { delete p.plans.usual[0].slots[0].repsHigh; },
    'a hold cycle that no longer holds, over a double rule with no range': p => { p.cycles[2].hold = false; },
    'a usual warm-up count outside its range': p => { p.plans.usual[0].slots[0].warmups.usual = 5; },
    'no cycles': p => { p.cycles = []; },
    'a cycle naming no plan': p => { p.cycles[0].plan = 'missing'; },
    'a ramp with too few steps': p => { p.warmup.ramp['2'].pop(); },
    'a guide that is not text': p => { p.guide = {}; },
    'an exercise rest of nothing': p => { p.exercises['wobble-press'].rest = 0; },
    'a muscle share that is text': p => { p.exercises['wobble-press'].volume.Imaginary = '1'; },
    'a swap flag that is text': p => { p.exercises['teapot-row'].swap = 'no'; },
    'history of an exercise the file does not have': p => { p.history.ghost = p.history['wobble-press']; },
    'history with no sets': p => { p.history['wobble-press'].sets = []; },
    'a history load that is text': p => { p.history['wobble-press'].sets[0].load = '25'; },
    'a weekly target that is text': p => { p.volume.target = '12'; },
    'a weekly top that is text': p => { p.volume.high = '16'; },
    'a warm-up rounding of nothing': p => { p.warmup.roundTo = 0; },
    'a warm-up rest that is text': p => { p.warmup.rest.between = '35'; },
    'a flag that is not text': p => { p.plans.usual[0].slots[0].flag = 1; },
    'a slot estimate of nothing': p => { p.plans.usual[0].slots[0].minutes = 0; },
    'a day tag that is not text': p => { p.plans.usual[0].tag = 1; },
    'a phase that is not text': p => { p.cycles[0].phase = 1; },
  };
  const files = Object.entries(damage).map(([name, hurt]) => { const p = JSON.parse(PROGRAM_A); hurt(p); return [name, JSON.stringify(p)]; });
  files.push(['cut off half way', PROGRAM_A.slice(0, PROGRAM_A.length / 2)], ['an mTOR backup', saved], ['a list', '[1]'], ['empty', '']);
  for (const [name, contents] of files) {
    app.run(`document.querySelector('#toast').innerHTML = ''`);
    await loadProgram(app, contents);
    assert.match(text(app, '#toast'), BAD_PROGRAM, name);
    assert.equal(app.localStorage.getItem('fuel.v1'), saved, name);
  }
});

test('a backup from before training leaves it in place, and a newer one carries it', async () => {
  const app = await withTwoBlocks();
  const mine = training(app);
  await importFile(app, JSON.stringify(openApp().json('S')));
  assert.deepEqual(training(app), mine);
  assert.deepEqual(training(openApp(app.localStorage)), mine);

  await app.tap('export');
  const other = openApp();
  await importFile(other, await app.shared.text());
  assert.deepEqual(training(openApp(other.localStorage)), mine);
});

test('a backup with damaged training is refused whole', async () => {
  const app = await withTwoBlocks();
  const good = app.localStorage.getItem('fuel.v1');
  const damage = {
    'a set in the wrong block': t => { t.blocks['made-up-a'].sets[0].block = 'made-up-b'; },
    'a weight that is text': t => { t.blocks['made-up-a'].sets[0].weight = '20'; },
    'a current block that is not there': t => { t.current = 'constructor'; },
    'no current block among blocks': t => { t.current = null; },
    'a program under another id': t => { t.blocks['made-up-a'].program.block = 'x'; },
    'a damaged program': t => { delete t.blocks['made-up-a'].program.cycles; },
    'a cut made for no exercise': t => { t.blocks['made-up-a'].cutFor = { '0|0|0': 2 }; },
    'a skip for no slot': t => { t.blocks['made-up-a'].skips = { first: true }; },
    'a cycle on screen that is text': t => { t.blocks['made-up-a'].cycle = '1'; },
  };
  for (const [name, hurt] of Object.entries(damage)) {
    const j = JSON.parse(good);
    hurt(j.training);
    app.run(`document.querySelector('#toast').innerHTML = ''`);
    await pickFile(app, JSON.stringify(j));
    assert.match(text(app, '#toast'), BAD_FILE, name);
    assert.equal(app.localStorage.getItem('fuel.v1'), good, name);
  }
});

test('training alone counts as own data: erase shows it, takes it, and Undo brings it back', async () => {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  assert.equal(app.run('hasData()'), true, 'snapshots are taken');
  assert.equal(app.run('hasOwn()'), true, 'a replace takes a safety copy first');
  await loadProgram(app, PROGRAM_B);
  logSets(app);
  const mine = training(app);

  await eraseAll(app);
  assert.deepEqual(counts(app)['Training blocks'], [2, 0]);
  assert.deepEqual(counts(app)['Training sets'], [2, 0]);
  await replace(app);
  assert.equal(training(app), null);
  await app.tap('undo');
  assert.deepEqual(training(openApp(app.localStorage)), mine);
});

test('every part of a program is kept, and ids with a colon and the cycle on screen survive a backup', async () => {
  const app = await withTwoBlocks();
  assert.deepEqual(training(app).blocks['made-up-a'].program, JSON.parse(PROGRAM_A));
  assert.equal(training(app).blocks['made-up-a'].cycle, 0);
  app.run(`Object.assign(S.training.blocks['made-up-a'], { cycle: 2, swaps: { '0|0|1': 'alt:mop-twirl' }, rest: { 'alt:mop-twirl': 45 } }); save()`);
  const mine = training(app);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('export');
  const other = openApp();
  await importFile(other, await app.shared.text());
  assert.deepEqual(training(openApp(other.localStorage)), mine);
});

test('a history number may be left out when it was blank', async () => {
  const p = JSON.parse(PROGRAM_A);
  delete p.history['wobble-press'].sets[0].load;
  delete p.history['wobble-press'].sets[1].reps;
  const app = openApp();
  await loadProgram(app, JSON.stringify(p));
  assert.deepEqual(training(openApp(app.localStorage)).blocks['made-up-a'].program, p);
});

test('training saved without a cycle on screen starts at the first cycle', async () => {
  const app = await withTwoBlocks();
  const j = JSON.parse(app.localStorage.getItem('fuel.v1'));
  delete j.training.blocks['made-up-a'].cycle;
  app.localStorage.setItem('fuel.v1', JSON.stringify(j));
  assert.equal(training(openApp(app.localStorage)).blocks['made-up-a'].cycle, 0);
});

// Old data: made-up backups with the shape of the two Meso trackers' and of mTOR's.
const at = day => new Date(`2029-03-${day}T18:00:00`).getTime();
const oldSet = (w, r, done) => ({ w, r, done });
// For block A, whose program carries the mark "teapot". Loads are in lb.
const MESO_A = {
  rev: 3, meso: 'teapot', ci: 1, ts: at(20),
  logs: {
    '0|0|0': [oldSet('20', '9', true), oldSet('22,5', '8', false), oldSet('', '', false)],
    '0|0|1': [oldSet('', '13', true)],
    '1|0|0': [oldSet('25', '7', true)],
    '1|1|0': [oldSet('15', '', false)],                              // no workout time: No date
    '7|0|0': [oldSet('5', '5', true)],                               // the program has no cycle 8
  },
  sess: { '0|0': { s: at('02'), e: at('02') + 36e5 }, '1|0': { s: at(10), e: at(10) + 18e5 } },
  skip: { '1|0|1': true },
  swap: { '1|0|0': 'alt:mop-twirl' },
  ord: { '1|0': [1, 0] },
  rest: { 'wobble-press': 135, 'alt:mop-twirl': 60 },
  inc: { 'wobble-press': 2.5, 'teapot-row': null },
  wu: { '0|0|0': [true, false] }, wun: { '0|0|0': 1 }, gw: { '0|0': [true, false] },
  sync: { url: 'https://sync.example.test', k: 'made-up-token' }, syncUrl: 'https://sync.example.test',
};
// For block B, which has no mark, as this backup has no meso field. Loads are in kg.
const MESO_B = {
  rev: 3, ci: 0, ts: at(21),
  logs: { '0|0|0': [oldSet('40', '15', true), oldSet('42.5', '15', true)], '0|1|0': [oldSet('30', '21', true)] },
  sess: { '0|0': { s: at('05'), e: at('05') + 24e5 }, '0|1': { s: at('06'), e: at('06') + 24e5 } },
  skip: {}, swap: {}, ord: {}, rest: { 'bucket-carry': 45 }, inc: {}, wu: {}, wun: {}, gw: {},
};
const TEXT_A = JSON.stringify(MESO_A, null, 1), TEXT_B = JSON.stringify(MESO_B);

// Another made-up phone's mTOR backup, with food, weight and a field mTOR does not have.
async function fuelBackup() {
  const app = openApp();
  await logByPaste(app, LINES);
  app.run('S.weights[today()]=80.5;S.health[today()]={active:500,resting:1800};S.targets.kcal=2150;save()');
  const data = app.json('S');
  data.settings.syncUrl = 'https://sync.example.test';
  data.syncUrl = 'https://sync.example.test';
  return JSON.stringify(data);
}

const file = (text, name) => new File([text], name);
async function chooseOld(app, texts) {
  app.context.chosen = texts.map((t, i) => file(t, `made-up-${i + 1}.json`));
  await app.run('bringIn(chosen)');
  for (let i = 0; i < 5; i++) await flush();
}
async function bringInOld(app) {
  await app.tap('repOk');
  for (let i = 0; i < 20; i++) await flush();
}
// The check's tables: { title: { row: [in your files, on this phone, after] } }
const tables = app => Object.fromEntries([...app.sheet().matchAll(/<h2 class="t">([^<]+)<\/h2><\/div><table class="counts">(.*?)<\/table>/g)]
  .map(([, title, body]) => [title, Object.fromEntries([...body.matchAll(/<tr><th scope="row">([^<]+)<\/th>(.*?)<\/tr>/g)]
    .map(([, row, cells]) => [row, [...cells.matchAll(/<td>([^<]*)<\/td>/g)].map(c => Number(c[1].replace(/,/g, '')))]))]));
const column = (app, i) => Object.fromEntries(Object.entries(tables(app)).map(([t, rows]) => [t, Object.fromEntries(Object.entries(rows).map(([r, v]) => [r, v[i]]))]));
const keptNames = db => [...(db.dbs.get('fuel-files')?.get('files').values() || [])].map(f => f.name).sort();

async function oldPhone() {
  const db = memoryDb(), app = openApp(memoryStorage(), db);
  await loadProgram(app, PROGRAM_A);
  await loadProgram(app, PROGRAM_B);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'bring' });
  return { app, db };
}

test('three old backups match on every row, and the same files again change no count', async () => {
  const { app, db } = await oldPhone(), files = [TEXT_A, TEXT_B, await fuelBackup()];
  const before = app.localStorage.getItem('fuel.v1');
  await chooseOld(app, files);
  assert.match(app.sheet(), /After matches your files on every row\. Nothing has changed yet\./);
  assert.deepEqual(tables(app)['Made-up block A'], {
    Workouts: [4, 0, 4], 'Exercise logs': [5, 0, 5], Sets: [7, 0, 7], 'No date': [2, 0, 2], 'Not in this program': [1, 0, 1],
  });
  assert.deepEqual(tables(app)['Made-up block B'], {
    Workouts: [2, 0, 2], 'Exercise logs': [2, 0, 2], Sets: [3, 0, 3], 'No date': [0, 0, 0], 'Not in this program': [0, 0, 0],
  });
  assert.deepEqual(tables(app)['Food and weight'], {
    'Food days': [1, 0, 1], 'Food entries': [2, 0, 2], 'Weigh-ins': [1, 0, 1], Foods: [16, 15, 16],
    'Saved meals': [4, 4, 4], 'Health days': [1, 0, 1], 'Body days': [0, 0, 0],
  });
  assert.deepEqual(column(app, 0), column(app, 2));

  await app.tap('close'); // Cancel
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  assert.deepEqual(keptNames(db), []);

  await chooseOld(app, files);
  await bringInOld(app);
  const kept = () => { const { saves, ...data } = JSON.parse(app.localStorage.getItem('fuel.v1')); return data; }; // saves: a count of the saves
  const brought = kept(), inFiles = () => column(app, 0);
  assert.deepEqual(keptNames(db), ['made-up-1.json', 'made-up-2.json', 'made-up-3.json']);
  assert.equal(app.json('S.targets.kcal'), 2150);

  await chooseOld(app, [...files, ...files]);
  assert.deepEqual(column(app, 1), inFiles());
  assert.deepEqual(column(app, 2), inFiles());
  await bringInOld(app);
  assert.deepEqual(kept(), brought);
  assert.equal(keptNames(db).length, 3);
});

test('a file kept before the rename is listed as an mTOR backup, and saves as the same file', async () => {
  const app = openApp(memoryStorage(), memoryDb()), name = 'fuel-backup-2029-03-02.json', contents = '{"made":"up"}\n';
  app.context.bytes = await new File([contents], name).arrayBuffer();
  await app.run(`filesDb('readwrite', st => { st.put({ k: 'old', t: 1866000000000, name: '${name}', kind: 'Fuel backup', bytes }); })`);

  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'bring' });
  await flush();
  assert.match(text(app, '#keptfiles'), /fuel-backup-2029-03-02\.json<small>mTOR backup · added /);
  assert.doesNotMatch(text(app, '#keptfiles'), /Fuel/);

  await app.tap('saveOld', { k: 'old' });
  assert.equal(app.shared.name, name);
  assert.equal(await app.shared.text(), contents);
});

test('the same slot in both blocks keeps its own exercise and sets, and each set has the exercise really done', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A, TEXT_B]);
  await bringInOld(app);
  const a = block(app, 'made-up-a'), b = block(app, 'made-up-b');
  const slot = (bl, c, d, s) => bl.sets.filter(x => x.cycle === c && x.day === d && x.slot === s)
    .map(x => [x.set, x.exercise, x.weight, x.reps, x.done, x.date]);
  assert.deepEqual(slot(a, 0, 0, 0), [
    [0, 'wobble-press', 9.072, 9, true, '2029-03-02'], [1, 'wobble-press', 10.206, 8, false, '2029-03-02'],
    [2, 'wobble-press', null, null, false, '2029-03-02'],
  ]);
  assert.deepEqual(slot(b, 0, 0, 0), [[0, 'stair-hop', 40, 15, true, '2029-03-05'], [1, 'stair-hop', 42.5, 15, true, '2029-03-05']]);
  assert.deepEqual(slot(a, 1, 0, 0), [[0, 'alt:mop-twirl', 11.34, 7, true, '2029-03-10']]);
  assert.deepEqual(slot(a, 1, 1, 0), [[0, 'sofa-lift', 6.804, null, false, null]]);
  assert.deepEqual(a.times, { '0|0': { start: at('02'), end: at('02') + 36e5 }, '1|0': { start: at(10), end: at(10) + 18e5 } });
  assert.deepEqual([a.skips, a.swaps, a.order], [{ '1|0|1': true }, { '1|0|0': 'alt:mop-twirl' }, { '1|0': [1, 0] }]);
  assert.deepEqual([a.rest, a.steps], [{ 'wobble-press': 135, 'alt:mop-twirl': 60 }, { 'wobble-press': 1.134 }]);
  assert.deepEqual([a.warmTicks, a.generalTicks, a.warmCounts], [{ '0|0|0': [true, false] }, { '0|0': [true, false] }, { '0|0|0': 1 }]);
  assert.deepEqual(b.rest, { 'bucket-carry': 45 });

  // the set the program has no place for is kept, listed, and survives an mTOR backup of this phone
  assert.deepEqual(a.unfit, [{ cycle: 7, day: 0, slot: 0, set: 0, weight: 2.268, reps: 5, done: true, date: null, exercise: '' }]);
  assert.match(app.screen(), /Not in this program.*Cycle 8 · Day 1 · Exercise 1.*Set 1 · No date · ticked<br>5 lb · 5 reps/s);
  assert.ok(app.run('readData(JSON.stringify(S))'));
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /sync|made-up-token/);
});

test('a Meso backup fills only training, an mTOR backup only food and weight, and Undo takes both back', async () => {
  const { app } = await oldPhone();
  await app.tap('tab', { t: 'today' });
  await logByPaste(app, 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'bring' });
  const food = () => app.json('[S.log, S.foods, S.weights, S.targets]'), trained = () => app.json('S.training');
  let was = food();
  await chooseOld(app, [TEXT_A]);
  assert.equal(tables(app)['Food and weight'], undefined);
  await bringInOld(app);
  assert.deepEqual(food(), was);

  was = trained();
  await chooseOld(app, [await fuelBackup()]);
  assert.match(app.sheet(), /Your mTOR backup replaces the food and weight on this phone\./);
  await bringInOld(app);
  assert.deepEqual(trained(), was);
  assert.equal(app.json('S.targets.kcal'), 2150);
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /sync/);
  await app.tap('undo');
  assert.equal(app.json('S.targets.kcal'), 2600);
  assert.match(app.localStorage.getItem('fuel.v1'), /Test stew/);
});

test('with no program for a block nothing comes in, and it says to load one first', async () => {
  const app = openApp(memoryStorage(), memoryDb());
  await loadProgram(app, PROGRAM_B);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'bring' });
  const before = app.localStorage.getItem('fuel.v1');
  await chooseOld(app, [TEXT_A, TEXT_B, await fuelBackup()]);
  assert.match(app.screen(), /Load the program for this block first\..*No program on this phone fits made-up-1\.json\./s);
  assert.equal(app.sheet(), '');
  assert.equal(app.localStorage.getItem('fuel.v1'), before);

  await loadProgram(app, PROGRAM_A);
  assert.doesNotMatch(app.screen(), /Load the program for this block first/);
});

test('sets already on this phone stay, and the backup fills the rest', async () => {
  const { app } = await oldPhone();
  app.run(`S.training.blocks['made-up-b'].sets.push(
    {block:'made-up-b',cycle:0,day:0,slot:0,set:0,exercise:'stair-hop',name:'Stair hop',weight:50,reps:12,done:true,date:'2029-04-01',at:1},
    {block:'made-up-b',cycle:0,day:0,slot:0,set:1,exercise:'stair-hop',name:'Stair hop',weight:null,reps:null,done:false,date:null});save()`);
  await chooseOld(app, [TEXT_B]);
  assert.deepEqual(tables(app)['Made-up block B'].Sets, [3, 2, 3]);
  await bringInOld(app);
  assert.deepEqual(block(app, 'made-up-b').sets.map(x => [x.day, x.set, x.weight, x.reps]), [[0, 0, 50, 12], [0, 1, 42.5, 15], [1, 0, 30, 21]]);
});

test('two backups of one block count once, and the newer one wins', async () => {
  const { app } = await oldPhone();
  const older = { ...MESO_B, ts: at(12), logs: { '0|0|0': [oldSet('35', '15', true)], '1|0|0': [oldSet('20', '15', true)] }, sess: {} };
  await chooseOld(app, [TEXT_B, JSON.stringify(older)]);
  assert.deepEqual(tables(app)['Made-up block B'].Sets, [4, 0, 4]);
  await bringInOld(app);
  assert.deepEqual(block(app, 'made-up-b').sets.map(x => [x.cycle, x.day, x.set, x.weight]),
    [[0, 0, 0, 40], [0, 0, 1, 42.5], [1, 0, 0, 20], [0, 1, 0, 30]]);
});

test('a file that is neither backup, or a damaged one, is refused and nothing changes', async () => {
  const { app } = await oldPhone(), before = app.localStorage.getItem('fuel.v1');
  const fuel = await fuelBackup();
  const damaged = JSON.stringify({ ...MESO_B, logs: { '0|0|0': 'ten reps' } });
  for (const files of [['not json'], [TEXT_B, damaged], [TEXT_A, PROGRAM_A], [fuel, JSON.stringify({ ...JSON.parse(fuel), weights: {} })]]) {
    await chooseOld(app, files);
    assert.equal(app.sheet(), '');
    assert.match(text(app, '#toast'), /Nothing was changed\./);
    assert.equal(app.localStorage.getItem('fuel.v1'), before);
  }
});

test('nothing comes in when no copy of the files can be kept', async () => {
  const app = openApp(); // no IndexedDB
  await loadProgram(app, PROGRAM_B);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'bring' });
  await chooseOld(app, [TEXT_B]);
  await replace(app);
  for (let i = 0; i < 10; i++) await flush();
  assert.match(text(app, '#toast'), /No copy of your files could be kept\. Nothing was changed\./);
  assert.deepEqual(block(app, 'made-up-b').sets, []);
});

test('a set that had no place is counted once after a program that has one is loaded', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  assert.equal(block(app, 'made-up-a').unfit.length, 1);

  const longer = JSON.parse(PROGRAM_A);
  while (longer.cycles.length < 8) longer.cycles.push({ plan: 'usual' });
  await loadProgram(app, JSON.stringify(longer));
  await chooseOld(app, [TEXT_A]);
  assert.deepEqual(tables(app)['Made-up block A'].Sets, [7, 7, 7]);
  assert.deepEqual(tables(app)['Made-up block A']['Not in this program'], [0, 1, 0]);
  await bringInOld(app);
  const a = block(app, 'made-up-a');
  assert.equal(a.sets.length, 7);
  assert.equal(a.unfit, undefined);
  assert.doesNotMatch(app.screen(), /Not in this program/);
});

test('the same file adds nothing after the program changes the exercise in a slot', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  const sets = () => block(app, 'made-up-a').sets.map(x => [x.cycle, x.day, x.slot, x.set, x.exercise, x.weight]);
  const was = sets();

  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots[0].exercise = 'sofa-lift';
  await loadProgram(app, JSON.stringify(changed));
  await chooseOld(app, [TEXT_A]);
  assert.deepEqual(tables(app)['Made-up block A'].Sets, [7, 7, 7]);
  assert.deepEqual(tables(app)['Made-up block A']['Exercise logs'], [5, 5, 5]);
  assert.match(app.sheet(), /After matches your files on every row/);
  await bringInOld(app);
  assert.deepEqual(sets(), was);
});

// Block A with another exercise in the first slot of its first day.
async function changeSlot(app) {
  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots[0].exercise = 'sofa-lift';
  await loadProgram(app, JSON.stringify(changed));
}
const firstSlot = app => block(app, 'made-up-a').sets.filter(x => x.cycle === 0 && x.day === 0 && x.slot === 0)
  .map(x => [x.set, x.exercise, x.weight, x.reps, x.done]);

test('a brought-in set that was edited or ticked here is not added again under the slot’s new exercise', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  // as typing does, then a tick on a set that came in unticked
  app.run(`const [a, b] = S.training.blocks['made-up-a'].sets; a.weight = 12; a.reps = 6; Object.assign(b, { done: true, at: Date.now() }); save()`);
  const was = block(app, 'made-up-a').sets;
  await changeSlot(app);
  await chooseOld(app, [TEXT_A]);
  assert.deepEqual(tables(app)['Made-up block A'].Sets, [7, 7, 7]);
  await bringInOld(app);
  assert.deepEqual(block(app, 'made-up-a').sets, was);
});

test('a brought-in blank set is filled by a newer backup, not joined by a second one', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  await changeSlot(app);
  const newer = { ...MESO_A, ts: at(25), logs: { ...MESO_A.logs, '0|0|0': [...MESO_A.logs['0|0|0'].slice(0, 2), oldSet('30', '6', true)] } };
  await chooseOld(app, [JSON.stringify(newer)]);
  assert.deepEqual(tables(app)['Made-up block A'].Sets, [7, 7, 7]);
  await bringInOld(app);
  assert.deepEqual(firstSlot(app).at(-1), [2, 'wobble-press', 13.608, 6, true]);
  assert.equal(block(app, 'made-up-a').sets.length, 6);
});

// Block A's backup with its blank third set filled, and the slot swapped to `id`.
const filledUnder = id => JSON.stringify({ ...MESO_A, ts: at(25), swap: { ...MESO_A.swap, '0|0|0': id },
  logs: { ...MESO_A.logs, '0|0|0': [...MESO_A.logs['0|0|0'].slice(0, 2), oldSet('30', '6', true)] } });
const thirdSet = app => block(app, 'made-up-a').sets.filter(x => x.cycle === 0 && x.day === 0 && x.slot === 0 && x.set === 2)
  .map(x => [x.exercise, x.name, x.weight, x.reps, x.done]);

test('a blank set filled by a backup that names a swap takes that exercise', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  await chooseOld(app, [filledUnder('alt:mop-twirl')]);
  await bringInOld(app);
  assert.deepEqual(thirdSet(app), [['alt:mop-twirl', 'Mop twirl', 13.608, 6, true]]);
  assert.equal(block(app, 'made-up-a').sets.length, 6);
});

test('a blank set filled under a swap the program does not know goes to the sets not in the program', async () => {
  const { app } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  const was = thirdSet(app);
  await chooseOld(app, [filledUnder('no-such-lift')]);
  await bringInOld(app);
  assert.deepEqual(thirdSet(app), was);
  assert.equal(block(app, 'made-up-a').sets.length, 6);
  assert.deepEqual(block(app, 'made-up-a').unfit.filter(x => x.cycle === 0).map(x => [x.set, x.exercise, x.weight, x.reps]),
    [[2, 'no-such-lift', 13.608, 6]]);
});

test('a blank swapped set takes the programmed exercise when a newer backup has the swap undone', async () => {
  const { app } = await oldPhone();
  const swapped = { ...MESO_A, swap: { '0|0|0': 'alt:mop-twirl' }, logs: { '0|0|0': [oldSet('', '', false)] } };
  await chooseOld(app, [JSON.stringify(swapped)]);
  await bringInOld(app);
  assert.equal(block(app, 'made-up-a').sets[0].exercise, 'alt:mop-twirl');
  await chooseOld(app, [JSON.stringify({ ...swapped, ts: at(25), swap: {}, logs: { '0|0|0': [oldSet('30', '6', true)] } })]);
  await bringInOld(app);
  assert.deepEqual(block(app, 'made-up-a').sets.map(x => [x.exercise, x.name, x.weight, x.reps, x.done]),
    [['wobble-press', 'Wobble press', 13.608, 6, true]]);
});

test('sets brought in before they were marked are marked when the app opens', async () => {
  const { app, db } = await oldPhone();
  await chooseOld(app, [TEXT_A]);
  await bringInOld(app);
  app.run(`for (const x of S.training.blocks['made-up-a'].sets) delete x.brought; save()`);
  const again = openApp(app.localStorage, db);
  again.run(`S.training.blocks['made-up-a'].sets[0].weight = 12; save()`);
  await changeSlot(again);
  await chooseOld(again, [TEXT_A]);
  assert.deepEqual(tables(again)['Made-up block A'].Sets, [7, 7, 7]);
});

test('an mTOR backup leaves this phone’s settings, profile and backup date, and says what targets change', async () => {
  const { app } = await oldPhone();
  app.run(`S.settings.usdaKey='made-up-own-key';S.settings.unit='kg';S.profile.age=44;S.profile.heightCm=181;S.meta.lastBackup=${at(15)};save()`);
  const own = () => app.json('[S.settings, S.profile, S.meta]'), was = own();
  await chooseOld(app, [await fuelBackup()]);
  assert.match(app.sheet(), /Your mTOR backup replaces the food and weight on this phone\./);
  assert.match(app.sheet(), /Your daily targets change to those in your mTOR backup\. Calories: 2,600 kcal now, 2,150 kcal after\./);
  assert.match(app.sheet(), /This phone keeps its own profile and settings/);
  await replace(app);
  for (let i = 0; i < 20; i++) await flush();
  assert.equal(app.json('S.targets.kcal'), 2150);
  const [settings, profile, meta] = own();
  assert.deepEqual([settings, profile], was.slice(0, 2));
  assert.ok(meta.lastBackup >= was[2].lastBackup, 'not the old file’s date');
});

test('the list of sets not in the program names the exercise a set was swapped to', async () => {
  const { app } = await oldPhone();
  const swapped = { ...MESO_B, swap: { '0|0|0': 'wobble-press', '0|1|0': 'no-such-lift' } };
  await chooseOld(app, [JSON.stringify(swapped)]);
  await bringInOld(app);
  // one swap the other block names, one no program knows
  assert.match(app.screen(), /Swapped for Wobble press/);
  assert.match(app.screen(), /Swapped for an exercise your programs do not name/);
  assert.doesNotMatch(app.screen(), /no-such-lift/);
});

test('the training day targets and marks survive a backup, and an older mTOR backup leaves them on the phone', async () => {
  const old = openApp();
  await logByPaste(old, LINES);
  old.run('S.targets.trainOn = true; S.targets.trainKcal = 2900; day(today()).train = false; save()');
  await backUp(old);
  const app = openApp();
  await importFile(app, await old.shared.text());
  assert.deepEqual(app.json('[S.targets.trainOn, S.targets.trainKcal, S.log[today()].train]'), [true, 2900, false]);

  for (const bad of ['S.targets.trainOn = "yes"', 'S.targets.trainKcal = "2900"', 'S.log[today()].train = 1']) {
    const x = openApp(app.localStorage);
    assert.equal(x.run(`(() => { ${bad}; return readData(JSON.stringify(S)); })()`), null, bad);
  }

  // an mTOR backup from before training days carries neither field: bringing it in keeps this phone's
  const plain = openApp();
  await logByPaste(plain, LINES);
  app.context.older = plain.run('JSON.stringify(S)');
  assert.deepEqual(app.json('(() => { const t = bringNext(readData(older), []).targets; return [t.trainOn, t.trainKcal]; })()'), [true, 2900]);
});

test('an mTOR backup with the training day switch off does not say an untouched phone’s targets change', async () => {
  const old = openApp();
  await logByPaste(old, LINES);
  old.run('S.targets.trainOn = false; S.targets.trainKcal = 0; save()'); // switched on and off again, a field cleared
  const app = openApp();
  app.context.older = old.run('JSON.stringify(S)');
  const change = () => app.run('targetChange(bringNext(readData(older), []))');
  assert.equal(change(), null);

  old.run('S.targets.trainOn = true; S.targets.trainKcal = 2900');
  app.context.older = old.run('JSON.stringify(S)');
  assert.match(change(), /training days: off now, on after\. Training day calories: same as other days now, 2,900 kcal after\./);
});

// The one backup file.
test('the backup file carries its version and no sync address, and reading it keeps neither extra field', async () => {
  const program = { ...JSON.parse(PROGRAM_A), sync: { url: 'https://sync.example.test' }, syncUrl: 'https://sync.example.test' };
  const app = openApp();
  await loadProgram(app, JSON.stringify(program));
  app.run(`for (const o of [S, S.settings, S.meta, S.targets, S.profile, S.training.blocks['made-up-a']]) o.syncUrl = 'https://sync.example.test'; save()`);
  await backUp(app);
  const text = await app.shared.text(), file = JSON.parse(text);
  assert.deepEqual([file.format, file.version, file.app], ['fuel-backup', 2, 'mTOR']);
  assert.doesNotMatch(text, /sync/);
  assert.deepEqual(file.training.blocks['made-up-a'].program, JSON.parse(PROGRAM_A));

  const other = openApp();
  await importFile(other, text);
  assert.doesNotMatch(other.localStorage.getItem('fuel.v1'), /sync|fuel-backup|"version":2|"app":/);
});

test('a backup made when the app was called Fuel, with the old name inside and in its file name, opens with every entry', async () => {
  const before = openApp();
  await loadProgram(before, PROGRAM_A);
  await logByPaste(before, LINES);
  before.run(`S.weights['2029-03-02']=81.2; S.health['2029-03-02']={active:600,resting:1800}; S.body['2029-03-02']={fat:18};
    S.training.blocks['made-up-a'].sets=[{block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',name:'Wobble press',weight:20,reps:9,done:true,date:'2029-03-02',at:1866000000000}]; save()`);
  const old = before.json('backupData()');
  delete old.app; // a Fuel file names the app only in its format

  const app = openApp();
  app.fire('change', { id: 'imp', files: [new File([JSON.stringify(old)], 'fuel-backup-2029-03-02.json')], dataset: {} });
  await app.reading;
  await flush();
  await replace(app);
  for (const part of ['foods', 'meals', 'log', 'weights', 'health', 'body', 'training']) {
    assert.deepEqual(app.json(`S.${part}`), before.json(`S.${part}`), part);
  }
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
});

test('a sync address at any depth of a program, under any name, stays out of the backup, and every documented field goes in', async () => {
  const full = JSON.parse(PROGRAM_A), slot = Object.values(full.plans)[0][0].slots[0];
  // every documented field, so that leaving one out of the backup shows
  Object.assign(full, { minuteCap: 90, guide: 'Made-up guide.', volume: { cycleDays: 8.5, target: 12, low: 6, high: 16, muscles: ['Imaginary'] } });
  Object.assign(full.exercises['wobble-press'], { muscles: ['Imaginary'], equipment: 'Broom', rank: 2, rankNote: 'Shelf pick', standsFor: 'Sofa lift',
    inProgram: true, swap: false, rest: 100, volume: { Imaginary: 1 }, cue: 'Slowly.', drawing: 'curl-spider' });
  Object.assign(Object.values(full.plans)[0][0], { minutes: 40, tag: 'K', short: 'Kit' });
  Object.assign(slot, { repsLow: 8, repsHigh: 10, setReps: ['10', '8'], effort: 'Easy', rest: 90, step: 5, warmups: { min: 1, usual: 1, max: 2 },
    superset: 'A', technique: 'Paused', note: 'Mind it', restText: 'a kettle boil', flag: 'Lamp', minutes: 6 });
  Object.assign(full.cycles[0], { name: 'One', note: 'Start', phase: 'Settling in', hold: true });
  full.warmup = { general: [{ text: 'Hop', amount: '2', optional: true }], ramp: { 1: [{ percent: 50, reps: '8' }] }, roundTo: 5, rest: { between: 30, last: 60 } };
  full.history = { 'wobble-press': { label: 'Attic block', sets: [{ load: 25, reps: null }] } };

  const planted = JSON.parse(JSON.stringify(full)), at = { server: 'https://sync.example.test' };
  const s = Object.values(planted.plans)[0][0].slots[0];
  for (const o of [planted, planted.exercises['wobble-press'], Object.values(planted.rules)[0], Object.values(planted.plans)[0][0], s, s.warmups,
    planted.cycles[0], planted.warmup, planted.warmup.general[0], planted.warmup.ramp[1][0], planted.warmup.rest,
    planted.history['wobble-press'], planted.history['wobble-press'].sets[0], planted.volume]) {
    Object.assign(o, { settings: at, syncUrl: at.server, address: at.server });
  }

  const app = openApp();
  await loadProgram(app, JSON.stringify(planted));
  await backUp(app);
  const text = await app.shared.text();
  assert.doesNotMatch(text, /example\.test/);
  assert.deepEqual(JSON.parse(text).training.blocks['made-up-a'].program, full);
});

test('a file that does not read back with the phone’s counts is not offered, and the backup date stays', async () => {
  const app = await usedPhone();
  app.run('S.weights[today()] = NaN'); // written to a file as null, which Import would refuse
  await backUp(app);
  assert.equal(app.shared, null);
  assert.equal(app.run('S.meta.lastBackup'), 0);
  assert.match(text(app, '#toast'), /No backup was made: the file did not match this phone\. Restore a snapshot, then try again\./);

  app.run('S.weights[today()] = 80; readData = () => seed()'); // reads back, but with other counts
  await backUp(app);
  assert.equal(app.shared, null);
});

test('the backup reminder counts training, with no food or weight logged', async () => {
  const app = openApp();
  assert.equal(app.run('backupDue()'), false);
  await loadProgram(app, PROGRAM_A);
  assert.equal(app.run('backupDue()'), true);
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /Things to check[\s\S]*No backup yet\./);
  await app.tap('export');
  assert.equal(app.run('backupDue()'), false);
});

test('a newer backup is refused by Import and by Bring in old data, and an older one says training stays', async () => {
  const { app } = await oldPhone(), before = app.localStorage.getItem('fuel.v1');
  const fuel = await fuelBackup();
  const newer = JSON.stringify({ ...JSON.parse(fuel), format: 'fuel-backup', version: 3, v: 2 });
  for (const pick of [() => pickFile(app, newer), () => chooseOld(app, [TEXT_B, newer])]) {
    app.run(`document.querySelector('#toast').innerHTML = ''`);
    await pick();
    assert.match(text(app, '#toast'), /This backup is from a newer mTOR\. Update mTOR, then try again\./);
    assert.equal(app.sheet(), '');
    assert.equal(app.localStorage.getItem('fuel.v1'), before);
  }

  await pickFile(app, fuel);
  assert.match(app.sheet(), /This older backup has no training\. Your training stays as it is\./);
  await app.tap('close');
  await pickFile(app, JSON.stringify({ ...JSON.parse(fuel), format: 'fuel-backup', version: 2 }));
  assert.match(app.sheet(), /This backup has no training\. Your training stays as it is\./);
});

/* ---------- the daily copy in iCloud Drive ---------- */
// The iPhone app gives the page window.fuelCloud. apple/FuelCore tests the folder and the files. All data is made up.
function cloudPhone(last = null) {
  const phone = { sent: [], checks: 0 };
  phone.cloud = { last: () => last, check() { phone.checks++; }, copy(day, text) { phone.sent.push({ day, text }); } };
  return phone;
}
function openCloud(phone = cloudPhone(), storage = memoryStorage()) {
  const app = openApp(storage, undefined, undefined, undefined, undefined, phone.cloud);
  app.arrives = status => app.run(`window.fuelCloudStatus(${JSON.stringify(JSON.stringify({ waiting: false, fewer: false, ...status }))})`);
  return app;
}
const logSomething = app => logByPaste(app, 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12');
const ago = (app, n) => app.run(`addDays(today(), -${n})`);
const reminded = app => app.run('thingsToCheck().some(t => t.btns.some(b => b[1].includes("snooze")))');
async function backupScreen(app) {
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  return app.screen();
}
const leadOf = app => app.run(`backupText()`);

test('the first save of a day sends one copy to iCloud Drive, and a second save sends none', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  app.run('dailyCopy()'); // the app's timer
  assert.equal(phone.sent.length, 0, 'not before the app has looked in the folder');
  app.arrives({});
  assert.equal(phone.sent.length, 1);
  assert.equal(phone.sent[0].day, app.run('today()'));
  app.arrives({ day: phone.sent[0].day, waiting: true });
  app.run('S.targets.p = 200; save(); dailyCopy()');
  assert.equal(phone.sent.length, 1);
  assert.equal(app.run('S.meta.lastBackup'), 0, 'the date of Back up now is not the copy’s');
  assert.ok(JSON.parse(phone.sent[0].text).meta.lastBackup > 0, 'the file carries its own age');
});

test('a copy made for iCloud Drive opens with Import backup and the counts match', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  app.run('S.weights[today()] = 80; save()');
  app.arrives({});
  const other = openApp();
  await importFile(other, phone.sent[0].text);
  const counts = a => a.json('COUNTS.map(([name, n]) => [name, n(S)])');
  assert.deepEqual(counts(other), counts(app));
});

test('a copy whose counts do not match is not sent, and the warning shows', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  app.run('readData = () => null; toast.undo = null'); // the read-back fails, with no Undo waiting
  app.arrives({});
  assert.equal(phone.sent.length, 0);
  assert.match(text(app, '#toast'), /the file did not match this phone/);
  assert.match(leadOf(app), /^Not copied to iCloud Drive\. No backup was made/);
});

test('the backup reminder stops only while an uploaded copy is under 2 days old', async () => {
  const app = openCloud();
  await logSomething(app);
  await app.tap('tab', { t: 'today' });
  app.arrives({});
  assert.ok(reminded(app), 'no copy');
  app.arrives({ day: ago(app, 0), waiting: true });
  assert.ok(reminded(app), 'a copy not yet uploaded');
  app.arrives({ day: ago(app, 0), problem: 'full' });
  assert.ok(reminded(app), 'a failed upload');
  for (const [days, on] of [[0, false], [1, false], [2, true]]) {
    app.arrives({ day: ago(app, days), uploaded: ago(app, days) });
    app.run('render()');
    assert.equal(reminded(app), on, `uploaded ${days} days ago`);
  }
});

test('an older uploaded copy is named in Things to check and in Settings, not called no backup', async () => {
  const app = openCloud();
  await logSomething(app);
  const row = () => app.screen().match(/data-p="backup">([\s\S]*?)<\/button>/)[1].replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').trim();
  const settings = async () => { await app.tap('tab', { t: 'settings' }); await app.tap('sp', { p: '' }); return row(); };
  app.arrives({ day: ago(app, 0), waiting: true });
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /No backup yet\./);
  assert.equal(await settings(), 'Backup'); // the top of the page says No backup yet
  app.run("S.meta.snooze = today(); heldEntries = [{ why: 'newer' }]; render()"); // that line put off, and another thing to check
  assert.doesNotMatch(app.screen(), /No backup yet\./);
  assert.match(await settings(), /Never backed up/); // so the row says it
  app.run("S.meta.snooze = ''; heldEntries = []; render()");

  app.arrives({ day: ago(app, 0), uploaded: ago(app, 3), problem: 'full' });
  assert.match(app.screen(), /Newest copy in iCloud Drive: [^<]*3 days ago\./);
  assert.doesNotMatch(app.screen(), /No backup yet/);
  assert.equal(await settings(), 'Backup');
  app.run("S.meta.snooze = today(); heldEntries = [{ why: 'newer' }]; render()");
  assert.match(await settings(), /Copied to iCloud Drive [^<]*3 days ago/);
  app.run("S.meta.snooze = ''; heldEntries = []; render()");

  // Back up now since that copy: its own date is the one to say
  app.run('S.meta.lastBackup = Date.now() - 864e5; render()');
  assert.match(row(), /Last backup .*1 day ago/);
});

test('a backup is counted by date: last night\u2019s was yesterday, not today', async () => {
  const app = openApp();
  await logSomething(app);
  await app.tap('tab', { t: 'settings' });
  const at = (made, now) => { setClock(app, now); app.run(`S.meta.lastBackup=new Date('${made}').getTime();render()`); return app.json('[backupAge(),backupDue()]'); };
  assert.deepEqual(at('2030-01-14T23:00:00', '2030-01-15T08:00:00'), [1, false]);
  assert.match(app.screen(), /Last backup Jan 14, 1 day ago/);
  assert.match(app.run('fileText()'), /1 day ago\./);
  assert.deepEqual(at('2030-01-15T00:10:00', '2030-01-15T23:50:00'), [0, false]);
  assert.match(app.screen(), /Backed up today/);
  assert.deepEqual(at('2030-01-08T23:00:00', '2030-01-15T08:00:00'), [7, true], 'the reminder comes on the seventh day');
  assert.equal(at('2030-03-09T12:00:00', '2030-03-11T00:30:00')[0], 2, 'also over a clock change');
});

test('a warning about the copy waits for a waiting Undo to end', async () => {
  for (const warning of ['fewer logged days', 'did not match this phone']) {
    const app = openCloud(), later = [];
    await logSomething(app);
    app.context.setTimeout = fn => (later.push(fn), 0);
    if (warning === 'fewer logged days') app.arrives({ day: ago(app, 0), uploaded: ago(app, 0), fewer: true });
    else { app.run('readData = () => null'); app.arrives({}); }
    assert.match(text(app, '#toast'), /data-a="undo"/, warning);
    assert.ok(app.run('!!toast.undo'), warning);
    app.run('toast.undo = null'); // its six seconds are over
    for (const fn of later.splice(0)) fn();
    assert.ok(text(app, '#toast').includes(warning), warning);
  }
});

test('the copy last seen uploaded keeps the reminder off as the app opens', async () => {
  const storage = memoryStorage(), first = openCloud(cloudPhone(), storage);
  await logSomething(first);
  const phone = cloudPhone(first.run('today()')), app = openCloud(phone, storage);
  await app.tap('tab', { t: 'today' });
  assert.ok(!reminded(app));
  assert.equal(phone.checks, 1, 'and it looks again');
});

// mTOR goes to the background, or is closed: iOS tells the page it is hidden, and the app calls fuelClosing too
function leave(app) {
  app.context.document.hidden = true;
  app.fire('visibilitychange');
  app.run('window.fuelClosing()');
  app.context.document.hidden = false;
}

test('a meal and a workout logged after the day’s first copy are in the one sent on leaving', async () => {
  const phone = cloudPhone(), watch = phoneInbox();
  const app = openApp(memoryStorage(), undefined, undefined, watch, undefined, phone.cloud);
  app.arrives = status => app.run(`window.fuelCloudStatus(${JSON.stringify(JSON.stringify(status))})`);
  await loadProgram(app, PROGRAM_A);
  await logSomething(app);
  app.arrives({});
  assert.equal(phone.sent.length, 1);
  const day = app.run('today()');
  app.arrives({ day });

  arrive(app, watch, meal('c1', day, '19:00', 650), setEntry('c2', day, '18:00'),
    entryOf('c3', day, '18:30', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, start: tapTime(day, '17:55'), end: tapTime(day, '18:30') }));
  app.run('dailyCopy()'); // the timer after that save: the day has its copy
  assert.equal(phone.sent.length, 1, 'not at each save');
  leave(app);
  assert.equal(phone.sent.length, 2, 'once, though both the page and the app say it left');
  const sent = JSON.parse(phone.sent[1].text);
  assert.equal(phone.sent[1].day, day);
  assert.ok(sent.log[day].entries.some(e => e.kcal === 650), 'the meal');
  assert.equal(sent.training.blocks['made-up-a'].sets.filter(x => x.done).length, 1, 'the set');
  assert.ok(sent.training.blocks['made-up-a'].times['0|0'], 'the workout');
  assert.equal(app.run('S.meta.lastBackup'), 0);

  leave(app);
  assert.equal(phone.sent.length, 2, 'nothing changed since');
  app.run('S.targets.p = 210; save()');
  leave(app);
  assert.equal(phone.sent.length, 3);
});

test('leaving sends the copy also before the first answer about the folder, and after it was cut short last time', async () => {
  const storage = memoryStorage(), first = openCloud(cloudPhone(), storage);
  await logSomething(first);
  const phone = cloudPhone(), app = openCloud(phone, storage); // opened again, with nothing new to save
  leave(app);
  assert.equal(phone.sent.length, 1);
  assert.equal(JSON.parse(phone.sent[0].text).log[app.run('today()')].entries.length, 1);
});

test('a copy that could not be written is sent again on leaving', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  app.arrives({});
  leave(app);
  assert.equal(phone.sent.length, 1, 'sent already');
  app.arrives({ day: ago(app, 0), problem: 'write' });
  assert.match(leadOf(app), /could not be written\. mTOR tries again when you next leave the app\./);
  leave(app);
  assert.equal(phone.sent.length, 2);
  app.arrives({ day: ago(app, 0), uploaded: ago(app, 0) });
  leave(app);
  assert.equal(phone.sent.length, 2);
});

test('a copy that was not written, with iCloud off, out of reach or not listed yet, is sent again on leaving', async () => {
  for (const [problem, said] of [['off', /iCloud Drive is off/], ['unreachable', /cannot be reached/],
    ['unlisted', /has not listed your copies yet\. mTOR tries again when you next leave the app\./]]) {
    const phone = cloudPhone(), app = openCloud(phone);
    await logSomething(app);
    app.arrives({});
    leave(app);
    assert.equal(phone.sent.length, 1, problem);
    app.arrives({ problem }); // the answer to that copy
    assert.match(leadOf(app), said);
    app.arrives({}); // a later look is fine
    leave(app);
    assert.equal(phone.sent.length, 2, problem);
    leave(app);
    assert.equal(phone.sent.length, 2, `${problem}: and then no more`);
  }
});

test('with iCloud off leaving sends nothing, and a copy left as it was is said on Backup', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  app.arrives({ problem: 'off' });
  await logSomething(app);
  leave(app);
  assert.equal(phone.sent.length, 0);

  await backupScreen(app);
  app.arrives({ day: ago(app, 0), uploaded: ago(app, 0), kept: true });
  assert.match(text(app, '#cloudsec'), /has entries this iPhone lacks, so mTOR left it as it was\./);
});

test('the Backup screen says where the copy stands, and the app saves with iCloud off', async () => {
  const storage = memoryStorage(), phone = cloudPhone(), app = openCloud(phone, storage);
  app.arrives({ problem: 'off' });
  await logSomething(app);
  app.run('dailyCopy()');
  assert.equal(phone.sent.length, 0);
  assert.equal(Object.keys(JSON.parse(storage.getItem('fuel.v1')).log).length, 1, 'saved');
  assert.match(await backupScreen(app), /Not copied to iCloud Drive\. iCloud Drive is off for mTOR\./);

  app.arrives({ day: ago(app, 0), uploaded: ago(app, 3), waiting: true });
  assert.equal(leadOf(app), 'Waiting to upload to iCloud Drive.');
  assert.match(text(app, '#cloudsec'), /Newest copy in iCloud Drive: .*3 days ago\./);

  for (const [problem, reason] of [['full', 'storage is full'], ['unreachable', 'cannot be reached'],
    ['write', 'could not be written'], ['upload', 'did not take the upload']]) {
    app.arrives({ day: ago(app, 0), problem });
    assert.match(leadOf(app), new RegExp(`^Not copied to iCloud Drive\\. .*${reason}`), problem);
  }

  app.arrives({ day: ago(app, 0), uploaded: ago(app, 0), fewer: true });
  assert.match(leadOf(app), /^Newest copy in iCloud Drive: .*today\.$/);
  assert.match(text(app, '#cloudsec'), /fewer logged days than the one before\. All older copies were kept\./);
});

test('in a browser nothing is said about iCloud Drive copies', async () => {
  const app = openApp();
  await logSomething(app);
  const screen = await backupScreen(app);
  assert.match(screen, /Your data lives only on this phone\./);
  assert.match(screen, /No backup file yet\./);
  assert.doesNotMatch(screen, /Newest copy|Waiting to upload|Not copied/);
});

test('erasing all data tells the iPhone app to clear its ATP records, and nothing else does', async () => {
  const phone = phoneInbox();
  let erased = 0;
  phone.erased = () => { erased++; };
  const app = watchApp(phone);
  app.run("S.weights['2030-01-01']=80;save()");
  app.run('A.reset()');
  await flush();
  assert.equal(erased, 0); // not before he says so
  app.run("rep.copy='saved'");
  await app.tap('repOk');
  assert.deepEqual([erased, app.json('S.weights')], [1, {}]);
  app.run("askReplace({next:seed(),why:'before import',title:'Import',msg:()=>'Done'});rep.copy='saved'");
  await app.tap('repOk');
  assert.equal(erased, 1);
});

test('Settings says how many of Apple’s scores are saved and how far ours is, and shares the file at a tap only', async () => {
  const phone = writePhone();let saved = { count: 0, days: 0, goal: 28, twoLowering: 0, compared: 0 }, shares = 0;
  phone.apple = () => saved;
  phone.shareApple = () => { shares++; };
  const app = await connected(phone);
  const open = async () => { await app.tap('tab', { t: 'settings' }); await app.tap('sp', { p: 'health' }); };
  await open();
  assert.match(app.screen(), /None saved yet\. On your watch, open Body/);
  assert.doesNotMatch(app.screen(), /data-a="shareApple"/);

  saved = { count: 12, days: 6, goal: 28, twoLowering: 2, compared: 10, off: 0.9, first: '2030-01-02', last: '2030-01-14' };
  app.run('window.fuelArrived&&window.fuelArrived()');
  assert.match(app.screen(), /12 scores saved<\/b>, from Jan 2 to Jan 14\. ATP is 0\.9 points from Apple’s on average, out of 10, over the 10 with a live ATP\./);
  assert.match(app.screen(), /Days with a score: <b>6 of 28<\/b>[\s\S]*two or more marks lowering: <b>2<\/b>/);
  saved = { count: 1, days: 28, goal: 28, twoLowering: 0, compared: 1, off: 1, first: '2030-01-02', last: '2030-01-02' };
  await open();
  assert.match(app.screen(), /1 score saved<\/b>, on Jan 2\. ATP is 1\.0 point from Apple’s on average, out of 10\./);
  assert.match(app.screen(), /Days with a score: <b>28, goal of 28 reached<\/b>/);
  saved = { count: 1, days: 1, goal: 28, twoLowering: 0, compared: 0, first: '2030-01-02', last: '2030-01-02' };
  await open();
  assert.match(app.screen(), /None has a live ATP to compare with yet\./);

  assert.equal(shares, 0);
  await app.tap('shareApple');
  assert.equal(shares, 1);
  assert.match(app.screen(), /data-a="shareApple" disabled/);
  app.context.window.fuelAppleShared('true');
  assert.doesNotMatch(app.screen(), /data-a="shareApple" disabled/);
  phone.shareApple = () => { throw new Error('the phone could not do appleShare'); };
  await app.tap('shareApple');
  assert.doesNotMatch(app.screen(), /data-a="shareApple" disabled/);
  phone.apple = () => { throw new Error('the phone could not do appleScores'); };
  await open();
  assert.match(app.screen(), /Your saved scores could not be read/);
});

test('Settings has the steps for the double tap, only on an iPhone that can do it', async () => {
  const phone = writePhone();
  phone.apple = () => ({ count: 0, days: 0, goal: 28, twoLowering: 0, compared: 0 });
  const app = await connected(phone);
  const open = async () => { await app.tap('tab', { t: 'settings' }); await app.tap('sp', { p: 'health' }); };
  await open();
  assert.doesNotMatch(app.screen(), /double tap/);
  app.context.window.fuelApp = { version: '1.0', build: '72', doubleTap: 'yes' };
  await open();
  assert.match(app.screen(), /href="shortcuts:\/\/create-shortcut"[\s\S]*Take Screenshot[\s\S]*Log Apple’s Readiness[\s\S]*Back Tap/);
  // The page does not fit on one screen.
  assert.match(app.screen(), /scroll down, keep a heading such as “Raising Your Score” in view, and double tap again/);
  // The watch's way stays.
  assert.match(app.screen(), /None saved yet\. On your watch, open Body/);
  // The name in the steps is the action's own.
  assert.match(readFileSync(new URL('../apple/Phone/LogReadiness.swift', import.meta.url), 'utf8'), /title: LocalizedStringResource = "Log Apple’s Readiness"/);
});

test('the gear counts what needs a look, and Settings lists it', async () => {
  const { app, k } = await openBody();
  app.run('S.meta.lastBackup=Date.now();S.targets.p=180;render()'); // his own targets: no line for starting numbers
  const y = app.run('addDays(today(),-1)');
  app.run(`S.log['${y}']={entries:[{id:'m',slot:'Lunch',name:'Test stew',g:300,kcal:640,p:50,c:40,f:12}]};render()`);
  // yesterday is open. A meal not eaten is not counted: it has its Add button on Foods
  assert.match(app.screen(), /aria-label="Settings, 1 thing to check"[\s\S]*class="badge" aria-hidden="true">1</);
  assert.doesNotMatch(words(app.screen()), /not logged|not marked complete/, 'Today has no line for it');
  await app.tap('tab', { t: 'settings' });
  const seen = words(app.screen());
  assert.match(seen, /Things to check [A-Z][a-z]{2} \d+ is not marked complete\. Open/);
  assert.equal(app.screen().match(/class="btn pri/g).length, 1);
  await app.tap('goDay', { k: y });
  assert.equal(app.run('ui.tab'), 'foods');
  assert.equal(app.run('ui.date'), y);
});

// A workout the watch wrote to Apple Health, and a backup made after its first set. All made up.
async function halfWayBackup(reached = true) {
  const phone = writePhone(), watch = phoneInbox(), storage = memoryStorage(), app = await connected(phone, storage, watch);
  storage.setItem('fuel.health.write', JSON.stringify({ from: '2030-01-01' }));
  await loadProgram(app, PROGRAM_A);
  const empty = app.run('madeBackup()');
  setClock(app, '2030-01-01T18:01:00');
  arrive(app, watch, setEntry('s1', '2030-01-01', '18:00'));
  const half = app.run('madeBackup()');
  setClock(app, '2030-01-01T18:31:00');
  const rest = [setEntry('s2', '2030-01-01', '18:20', { set: 1 }), entryOf('k1', '2030-01-01', '18:30', 'workout',
    { key: { block: 'made-up-a', cycle: 0, day: 0 }, start: tapTime('2030-01-01', '17:55'), end: tapTime('2030-01-01', '18:30'), health: true })];
  if (reached) arrive(app, watch, ...rest);
  const turns = async () => { for (let i = 0; i < 12; i++) await flush(); }; // the safety copy takes a few
  const restore = async file => { app.run(`openFile(${JSON.stringify(file)})`); await turns(); await app.tap('repOk'); await turns(); };
  const written = () => { app.run('writeHealth(true)'); return phone.writes.at(-1).records.filter(r => r.kind === 'workout'); };
  return { app, watch, rest, empty, half, restore, written };
}

test('a restore keeps the mark that Apple Health has a workout, so it is not written twice', async () => {
  const { app, half, restore, written } = await halfWayBackup();
  await restore(half);
  setClock(app, '2030-01-02T09:00:00');
  assert.deepEqual(written(), []);
});

test('the mark is kept through a first restore that lacks the workout', async () => {
  const { app, empty, half, restore, written } = await halfWayBackup();
  await restore(empty);
  await restore(half);
  setClock(app, '2030-01-02T09:00:00');
  assert.deepEqual(written(), []);
});

test('a workout whose finish first arrives after the restore is not written again once it is dropped', async () => {
  for (const when of ['before the tap', 'after the tap']) {
    const { app, watch, rest, half, restore, written } = await halfWayBackup(false);
    await restore(half);
    if (when === 'before the tap') arrive(app, watch, ...rest);
    app.run('dropWatch()');
    if (when === 'after the tap') arrive(app, watch, ...rest);
    assert.equal(block(app, 'made-up-a').sets.length, 1, 'only the set of the backup');
    setClock(app, '2030-01-02T09:00:00');
    assert.deepEqual(written(), [], when);
    await restore(half);
    assert.deepEqual(written(), [], when + ', and the backup restored once more');
  }
});

test('a restored workout that Apple Health does not have is still written', async () => {
  const { app, half, restore, written } = await halfWayBackup();
  const other = JSON.parse(half), b = other.training.blocks['made-up-a'], day = 864e5;
  b.sets.forEach(x => { x.at += day; x.date = '2030-01-02'; });
  b.times['0|0'].start += day; b.times['0|0'].end += day;
  setClock(app, '2030-01-03T09:00:00');
  await restore(JSON.stringify(other));
  assert.equal(written().length, 1);
});

// The safety copies, all made up.
const copies = db => [...db.dbs.get('fuel').get('snaps').values()];
const logOne = (app, id) => app.run(`day(today()).entries.push({id:'${id}',slot:'Lunch',foodId:'madeup1',name:'Test stew',g:1,kcal:100,p:0,c:0,f:0});save()`);
const holds = (db, id) => copies(db).filter(x => x.data.includes(`"id":"${id}"`)).map(x => x.k);

test('two imports, each with a first read of Apple Health after it, keep the copy of your own data', async () => {
  const phone = writePhone(), db = memoryDb(), app = openApp(memoryStorage(), db, undefined, undefined, phone);
  const other = openApp(); logOne(other, 'fromfile');
  const file = JSON.stringify(other.json('S'));
  const burn = [{ k: app.run('addDays(today(),-1)'), active: 600, resting: 1800 }];
  const read = async () => {
    app.run('A.healthRead()');
    app.context.window.fuelHealthRead(JSON.stringify({ ok: true, days: burn, workouts: [] }));
    await settle(); await settle();
  };
  app.run('(() => { let t = Date.now(); Date.now = () => t += 1000; })()'); // each copy has a time of its own
  logOne(app, 'mine');
  await app.run('snapshot()');
  for (let i = 0; i < 2; i++) {
    await pickFile(app, file); await settle();
    await app.tap('repOk'); await settle();
    await app.run('snapshot()'); // today's automatic copy now holds the file's data
    await read();
  }
  assert.deepEqual(['before import', 'before Apple Health'].map(w => copies(db).filter(x => x.why === w).length), [2, 2]);
  assert.equal(holds(db, 'mine').length, 1, 'the copy from before the first import');
  assert.ok((await snapKeys(app)).includes(holds(db, 'mine')[0]), 'and it is on the list');
});

test('the newest three safety copies and the newest three from before Apple Health stay', async () => {
  const db = memoryDb(), app = openApp(memoryStorage(), db);
  for (let t = 1; t <= 5; t++) for (const [k, why] of [['pre-' + t, 'before import'], ['pre-1' + t, 'before Apple Health']])
    await app.run(`snapPut(${JSON.stringify({ k, t, why, days: 0, data: '{}' })})`);
  await app.run('prune()');
  assert.deepEqual(copies(db).map(x => x.k).sort(), ['pre-13', 'pre-14', 'pre-15', 'pre-3', 'pre-4', 'pre-5']);
});

test('only the first snapshot of a day loads the copies, and each later one still holds the newest data', async () => {
  const db = memoryDb(), storage = memoryStorage(), app = await reopen(storage, db);
  for (let i = 1; i <= 8; i++) await putSnap(app, 'auto-2020-01-0' + i, i);
  await app.run(`snapPut({ k: 'pre-9', t: 9, why: 'before erase', days: 0, data: '{}' })`);
  logOne(app, 'one');
  db.loads = 0;
  await app.run('snapshot()');
  assert.ok(db.loads > 0);
  const key = 'auto-' + app.run('today()'), kept = [key, 'pre-9', ...[8, 7, 6, 5, 4, 3].map(i => 'auto-2020-01-0' + i)];
  assert.deepEqual((await snapKeys(app)).sort(), kept.sort(), 'the day’s first one makes room');

  db.loads = 0;
  for (const id of ['two', 'three']) { logOne(app, id); await app.run('snapshot()'); }
  assert.equal(db.loads, 0);
  assert.deepEqual(holds(db, 'three'), [key]);
  assert.ok(app.json('ui.snaps')[0].data.includes('"id":"three"'), 'the list has it too');
  assert.deepEqual(app.json('ui.snaps.map(x => x.k)').sort(), kept);
  assert.deepEqual(copies(db).map(x => x.k).sort(), kept, 'and none is lost');

  const again = await reopen(storage, db); // on the same day
  logOne(again, 'four');
  db.loads = 0;
  await again.run('snapshot()');
  assert.equal(db.loads, 0);
  assert.deepEqual(holds(db, 'four'), [key]);
  assert.deepEqual(copies(db).map(x => x.k).sort(), kept);
});

test('erase and restore say what happens in Apple Health, and keep their safety copy', async () => {
  const back = /Health’s own weight and burn(?: of the last (\d+) days)? come back while Health is connected\./, gone = /This also removes/;
  const open = {
    erase: app => app.run('A.reset()'),
    restore: app => app.run(`restoreSnap({ t: 0, data: JSON.stringify(seed()) })`),
    import: app => app.run(`openFile(JSON.stringify(seed()))`),
  };
  for (const [name, ask] of Object.entries(open)) {
    const phone = writePhone(), storage = memoryStorage(), db = memoryDb(), app = openApp(storage, db, undefined, undefined, phone);
    app.run(`S.health[addDays(today(),-90)]={active:600,resting:1800};S.healthRead={at:Date.now(),first:{week:[],kept:0}}`); // a long history
    logOne(app, 'mine');
    const sheet = async () => { ask(app); await settle(); const html = app.sheet(); await app.tap('close'); return html; };
    assert.doesNotMatch(await sheet(), /Apple Health|Health is connected/, name + ', not connected');

    storage.setItem('fuel.health', '1');
    const on = await sheet();
    assert.match(on, back, name);
    assert.match(on, name === 'erase' ? /This also removes the food, weights and workouts this iPhone wrote to Apple Health\./
      : /This also removes what this iPhone wrote to Apple Health, if it is not in this copy\./, name);

    storage.setItem('fuel.health.write', JSON.stringify({ from: app.run('today()'), off: true }));
    const off = await sheet();
    assert.match(off, back, name);
    assert.doesNotMatch(off, gone, name + ', with writing off nothing is removed there');
    storage.setItem('fuel.health.write', JSON.stringify({ from: app.run('today()') }));

    app.run('writeHealth(true)');
    assert.deepEqual(phone.writes.at(-1).records.map(r => r.id), ['mine']);
    ask(app); await settle();
    await app.tap('repOk'); await settle();
    app.run('writeHealth(true)');
    assert.deepEqual(phone.writes.at(-1).records, [], name + ' takes them out, as the line says');
    assert.equal(holds(db, 'mine').length, 1, name + ' keeps the safety copy');
    const days = on.match(back)[1];
    assert.equal(!!days, name === 'erase', name + ' names the days only when all is erased');
    if (!days) continue;
    app.run('askHealth()');
    assert.deepEqual(phone.asked, [app.run(`addDays(today(),-${days})`)], 'the next read goes back as far as the line says');
  }
  const web = openApp(); web.localStorage.setItem('fuel.health', '1'); // the website has no Apple Health
  web.run('A.reset()');
  assert.doesNotMatch(web.sheet(), /Health is connected/);
});

test('the targets past days had survive a backup, and a backup without them leaves none', async () => {
  const old = openApp();
  moveTo(old, '2030-03-04');
  eatDays(old, '2030-03-04', 2);
  moveTo(old, '2030-03-06');
  old.run('S.targets.kcal = 2100; save()');
  await backUp(old);
  const app = openApp();
  moveTo(app, '2030-03-06');
  await importFile(app, await old.shared.text());
  assert.deepEqual(app.json('S.targetHistory'), old.json('S.targetHistory'));
  assert.equal(app.run("targetsOn('2030-03-04').kcal"), 2600);

  for (const bad of ['{ "2030-03-04": { kcal: "2600", p: 1, c: 1, f: 1 } }', '{ soon: { kcal: 1, p: 1, c: 1, f: 1 } }', '{ "2030-03-04": { kcal: 1, p: 1, c: 1, f: 1, train: {} } }'])
    assert.equal(app.run(`readData(JSON.stringify({ ...S, targetHistory: ${bad} }))`), null, bad);

  // a backup from before targets were kept: its days go by the target of now, as they did
  const plain = old.json('S');
  delete plain.targetHistory;
  app.context.older = JSON.stringify(plain);
  assert.deepEqual(app.json('bringNext(readData(older), []).targetHistory'), {});
});

// ---------- at the goal weight ----------
// A made-up person who burns 2,700 kcal by the watch, on Lose or Bulk with a goal of 80 kg, at `kg` for the last week.
function atWeight(kg, goal = 'lose', setUp = '', weighed = [0, 2]) {
  const app = openApp();
  app.run(`for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};
    S.settings.unit='kg';S.targets.goal='${goal}';S.targets.goalKg=80;
    for(const i of ${JSON.stringify(weighed)})S.weights[addDays(today(),-i)]=${kg};
    ${setUp};save();render()`);
  return app;
}
const kcal = app => app.run('S.targets.kcal');
const note = app => (app.run('goalNotice()') ? words(app.run('goalNotice()')) : '');
const weigh = (app, kg) => app.run(`S.weights[today()]=${kg};S.weights[addDays(today(),-2)]=${kg};save();render()`);

test('a cut and a bulk hold at Maintain at the goal weight and past it, not near it', () => {
  for (const [goal, near, past, cut] of [['lose', 80.1, 78.5, 2200], ['bulk', 79.9, 81.5, 3200]]) {
    const before = atWeight(near, goal);
    assert.deepEqual([kcal(before), note(before), before.run('planGoal()')], [cut, '', goal], goal + ' near');
    for (const kg of [80, past]) {
      const app = atWeight(kg, goal);
      assert.deepEqual([kcal(app), app.run('S.targets.goal'), app.run('planGoal()')], [2700, goal, 'maintain'], goal + ' at ' + kg);
      assert.match(note(app), /^Your 7-day average reached your 80 kg goal on .* holds at Maintain until you choose\. Switch to Maintain Keep /);
      assert.equal(app.run('S.goalDays[today()]'), goal, 'the watch correction waits, as after a change of goal');
      assert.equal(app.run('makePack().targets.rest.kcal'), 2700, 'the watch is sent the same number');
      assert.equal(openApp(app.localStorage).run('S.targets.kcal'), 2700);
    }
  }
});

test('the goal weight is judged as the average is shown, and needs 2 weigh-ins in the last 7 days', () => {
  assert.equal(kcal(atWeight(80.04)), 2700, 'shown as 80.0');
  assert.equal(kcal(atWeight(79, 'lose', '', [8, 10])), 2200, 'nothing this week');
  assert.equal(kcal(atWeight(79, 'lose', '', [0, 9])), 2200, 'one this week');
  assert.equal(kcal(atWeight(79, 'lose', '', [6])), 2200, 'one old weigh-in alone');
  for (const goal of ['maintain', 'custom']) assert.equal(atWeight(79, goal).run('S.goalReached'), undefined, goal);
});

test('the goal weight is judged by the average up to the last weigh-in, as the Weight page shows it', () => {
  // weighed for 7 days, the last 3 days ago: up to today, only the newest 4 of them count
  const weighed = kgs => atWeight(0, 'lose', `S.weights={};${JSON.stringify(kgs)}.forEach((kg,i)=>S.weights[addDays(today(),i-9)]=kg)`, []);
  assert.equal(kcal(weighed([82, 82, 81, 80, 79, 79, 80])), 2200, 'shown as 80.4, though up to today it is 79.5');
  assert.equal(kcal(weighed([78, 78, 79, 80, 81, 81, 80])), 2700, 'shown as 79.6, though up to today it is 80.5');
});

test('a reached goal weight stays reached until the goal or the goal weight changes', async () => {
  const app = atWeight(79.5);
  weigh(app, 81);
  assert.equal(kcal(app), 2700, 'a swing back changes nothing');
  app.run("ui.tab='settings';ui.sp='targets';render()");
  assert.match(words(app.screen()), /When I reach it Ask me and hold at Maintain .*Reached on .*Your target holds at Maintain\./);

  app.run("S.goalReached.day='2030-01-05'");
  app.run("$('#gw').value='80'");
  await app.tap('saveGoalW');
  assert.equal(app.run('S.goalReached.day'), '2030-01-05', 'the same goal weight again is no change');
  app.run("$('#gw').value='78'");
  await app.tap('saveGoalW');
  assert.deepEqual([kcal(app), app.run('S.goalReached'), app.run('planGoal()')], [2200, undefined, 'lose']);

  const other = atWeight(79.5);
  weigh(other, 81);
  assert.equal(kcal(other), 2700);
  other.run("A.goal({g:'maintain'});A.goal({g:'lose'})");
  assert.equal(kcal(other), 2200, 'a new choice of goal starts again');
});

test('Keep losing goes on with the cut for this goal weight, and can be undone', async () => {
  const app = atWeight(79);
  await app.tap('goalKeep');
  assert.deepEqual([kcal(app), note(app), app.run('atGoal()'), app.run('S.targets.atGoal')], [2200, '', 'keep', undefined]);
  assert.deepEqual(app.json('S.goalDays'), {}, 'back on the same day is no change');
  await app.tap('undo');
  assert.equal(kcal(app), 2700);
  await app.tap('goalHold');
  assert.deepEqual([kcal(app), app.run('S.targets.goal'), app.run('S.goalReached.switched'), note(app)], [2700, 'maintain', true, '']);
});

test('Keep losing after a wrong weigh-in was corrected notes the real arrival later', async () => {
  for (const choice of ['ask', 'switch']) {
    const app = atWeight(80.5, 'lose', `S.targets.atGoal='${choice}'`);
    const typed = kg => app.run(`S.weights[today()]=${kg};save();render()`);
    typed(70.5); // meant 80.5
    typed(80.5);
    assert.equal(kcal(app), 2700, 'it stays reached until answered');
    await app.tap('goalKeep');
    assert.deepEqual([kcal(app), app.run('S.targets.goal'), app.run('S.goalReached'), note(app)], [2200, 'lose', undefined, ''], choice);
    weigh(app, 79.5);
    assert.equal(kcal(app), 2700, choice);
    assert.match(note(app), /reached your 80 kg goal/);
  }
});

test('Switch to Maintain changes the goal by itself, and Keep losing puts it back', async () => {
  const app = atWeight(79, 'lose', "S.targets.atGoal='switch'");
  assert.deepEqual([kcal(app), app.run('S.targets.goal'), app.run('S.goalDays[today()]')], [2700, 'maintain', 'lose']);
  assert.match(note(app), /Your goal is now Maintain\. OK Keep losing$/);
  await app.tap('goalKeep');
  weigh(app, 78);
  assert.deepEqual([kcal(app), app.run('S.targets.goal'), note(app)], [2200, 'lose', '']);
});

test('Keep going and tell me leaves the target and says so until OK', async () => {
  const app = atWeight(81, 'bulk', "S.targets.atGoal='keep'");
  assert.deepEqual([kcal(app), app.run('planGoal()')], [3200, 'bulk']);
  assert.match(note(app), /You are still gaining\. Switch to Maintain OK$/);
  await app.tap('goalSeen');
  assert.deepEqual([kcal(app), note(app), openApp(app.localStorage).run('goalNotice()')], [3200, '', '']);
});

test('the choice answers for a goal weight already reached, and training days move by the same amount', () => {
  const app = atWeight(81, 'lose', 'S.targets.trainOn=true;S.targets.trainKcal=2500');
  app.run('syncGoal()');
  const train = app.run('trainKcal()') - kcal(app);
  weigh(app, 79);
  assert.deepEqual([kcal(app), app.run('trainKcal()') - kcal(app)], [2700, train]);
  assert.equal(app.run('makePack().targets.train.kcal'), 2700 + train);
  const choose = value => app.fire('change', { dataset: { atgoal: '' }, value });
  choose('keep');
  assert.deepEqual([kcal(app), app.run('trainKcal()') - kcal(app)], [2200, train]);
  choose('ask');
  assert.deepEqual([kcal(app), app.run('planGoal()')], [2700, 'maintain']);
  choose('switch');
  assert.deepEqual([kcal(app), app.run('S.targets.goal')], [2700, 'maintain']);
});

test('an older backup keeps its numbers until the goal weight is reached', async () => {
  const old = atWeight(81);
  old.run('delete S.targets.atGoal;delete S.goalReached;save()');
  const app = openApp();
  await importFile(app, old.run('JSON.stringify(backupData())'));
  assert.deepEqual([kcal(app), app.run('atGoal()'), note(app)], [2200, 'ask', '']);
  weigh(app, 80);
  assert.equal(kcal(app), 2700);
});

test('a backup carries the reached goal weight and the choice, and a damaged one is refused', async () => {
  const old = atWeight(79, 'lose', "S.targets.atGoal='switch'");
  const text = old.run('JSON.stringify(backupData())');
  const app = openApp();
  await importFile(app, text);
  assert.deepEqual(app.json('S.goalReached'), old.json('S.goalReached'));
  assert.equal(app.run('S.targets.atGoal'), 'switch');
  // one from before has neither: the phone's choice stays, and nothing of its arrival is kept for the backup's goal
  const older = openApp().run('JSON.stringify(backupData())');
  app.context.older = older;
  assert.deepEqual(app.json('(n=>[n.targets.atGoal,n.goalReached??null])(bringNext(readData(older),[]))'), ['switch', null]);
  assert.match(app.run("targetChange({targets:{...S.targets,atGoal:'ask'}})"), /When I reach it: Switch to Maintain now, Ask me and hold at Maintain after\./);
  for (const bad of ["S.targets.atGoal='later'", "S.goalReached={from:'custom',kg:80,day:today()}", 'S.goalReached={}'])
    assert.equal(app.run(`(()=>{const j=JSON.parse(JSON.stringify(S));${bad.replaceAll('S.', 'j.')};return readData(JSON.stringify(j))})()`), null, bad);
});

test('the website says the goal weight is reached on Foods, on this week and on the weight page', () => {
  const app = openApp();
  setClock(app, '2030-02-11T12:00:00'); // a Monday: the day it is reached is the whole week so far
  app.run(`for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};S.settings.unit='kg';
    S.targets.goal='lose';S.targets.goalKg=80;S.weights[today()]=S.weights[addDays(today(),-2)]=79;ui.date=ui.now=today();save();render()`);
  const on = js => { app.run(js + ';render()'); return words(app.screen()); };
  assert.match(on("ui.tab='foods';ui.fv='today';ui.date=today()"), /reached your 80 kg goal/);
  assert.doesNotMatch(on('ui.date=addDays(today(),-1)'), /reached your 80 kg goal/);
  const week = on("ui.tab='progress';ui.pg='week';ui.week=monday(today())");
  assert.match(week, /reached your 80 kg goal/);
  assert.match(week, /Plan · Maintain/);
  assert.doesNotMatch(on('ui.week=addDays(ui.week,-7)'), /reached your 80 kg goal/);
  assert.match(on("ui.pg='weight'"), /Holding|Reached/);
  assert.match(app.run('weekText(monday(today()))'), /Goal: Maintain, holding at Maintain since Feb 11 .*\n(.*\n)*Goal weight: 80 kg, reached on /);
  assert.match(app.run("weekText('2030-02-04')"), /\nGoal: Lose · /, 'the week before keeps its own goal');
  assert.match(on("ui.tab='settings';ui.sp=null"), /Holding at Maintain · 2,700 kcal a day/);
});

test('the week the goal weight is reached goes by the goal most of its days had, and says when it began to hold', () => {
  const app = openApp();
  setClock(app, '2030-02-14T12:00:00'); // a Thursday: Monday to Wednesday were the cut
  app.run(`S.targets.goal='lose';S.targets.goalKg=80;S.weights[today()]=S.weights[addDays(today(),-2)]=79;save();render()`);
  assert.equal(app.run("weekStats('2030-02-11').goal"), 'lose');
  assert.match(app.run("weekText('2030-02-11')"), /\nGoal: Lose, holding at Maintain since Feb 14 · /);
  setClock(app, '2030-02-20T12:00:00');
  assert.equal(app.run("weekStats('2030-02-18').goal"), 'maintain');
});

test('a hold that begins after the arrival says the day it began, not the day the goal weight was reached', async () => {
  const choose = (app, value) => app.fire('change', { dataset: { atgoal: '' }, value });
  for (const way of ['Keep going and tell me', 'Keep losing on the notice']) {
    const app = openApp();
    setClock(app, '2030-02-01T12:00:00');
    app.run(`S.targets.goal='lose';S.targets.goalKg=80;S.targets.atGoal='${way === 'Keep going and tell me' ? 'keep' : 'ask'}';
      S.weights[today()]=S.weights[addDays(today(),-2)]=79;ui.date=ui.now=today();save();render()`);
    if (way === 'Keep losing on the notice') await app.tap('goalKeep');
    setClock(app, '2030-02-14T12:00:00');
    choose(app, 'ask');
    assert.match(app.run("weekText('2030-02-04')"), /\nGoal: Lose · /, way + ': nothing was held that week');
    assert.match(app.run("weekText('2030-02-11')"), /\nGoal: Lose, holding at Maintain since Feb 14 · /, way);
  }
});

test('a goal picked and reached on the same day holds from that day, not from an older change to Maintain', () => {
  const app = openApp();
  setClock(app, '2030-01-07T12:00:00');
  app.run("S.targets.goal='lose';setGoal('maintain');S.targets.goalKg=80;save()");
  setClock(app, '2030-02-14T12:00:00');
  app.run("S.weights[today()]=S.weights[addDays(today(),-2)]=79;setGoal('lose');save();render()");
  assert.match(app.run("weekText('2030-02-11')"), /holding at Maintain since Feb 14 · /);
  assert.doesNotMatch(app.run("weekText('2030-02-04')"), /holding at Maintain/);
});

// ---------- pace ----------
// atWeight makes a person who burns 2,700 kcal, at `kg` for the last week.
const paceScreen = app => words(app.run("ui.tab='settings';ui.sp='targets';render();document.querySelector('#app').innerHTML"));

test('Lose and Bulk suggest a pace and show its calories, and keep 500 kcal until it is saved', async () => {
  for (const [kg, goal, pct, use, target] of [
    [60, 'lose', 0.6, 400, 2300], [110, 'lose', 0.6, 730, 1970], [60, 'bulk', 0.25, 170, 2870], [110, 'bulk', 0.25, 300, 3000],
  ]) {
    const app = atWeight(kg, goal, 'S.targets.goalKg=0'), said = `${goal} at ${kg} kg`;
    assert.equal(kcal(app), goal === 'lose' ? 2200 : 3200, said);
    assert.match(paceScreen(app), new RegExp(`Now 500 kcal a day ${goal === 'lose' ? 'under' : 'over'} your daily burn.* Suggested: ${pct}%, or ${use} kcal a day\\.`), said);
    await app.tap('usePace');
    assert.deepEqual([kcal(app), app.run(`S.targets.${goal}Pct`), app.run('makePack().targets.rest.kcal')], [target, pct, target], said);
    assert.match(paceScreen(app), new RegExp(`${pct}% of ${kg} kg is ${use} kcal a day ${goal === 'lose' ? 'under' : 'over'} your daily burn\\. ${kg} kg is your 7-day average\\. .*Target = daily burn of 2,700 kcal [−+] ${use} kcal\\. It changes as your daily burn and weight change\\.`), said);
    assert.doesNotMatch(app.screen(), /data-a="usePace"/, said);
    assert.equal(openApp(app.localStorage).run('S.targets.kcal'), target, said);
  }
});

test('a typed pace is saved, undone and cleared, and a slip is not saved', async () => {
  const app = atWeight(90, 'lose', 'S.targets.goalKg=0;S.targets.trainOn=true;S.targets.trainKcal=2500;syncGoal()');
  const extra = () => app.run('trainKcal()') - kcal(app), before = extra();
  const type = async value => { paceScreen(app); app.run(`$('#pace').value='${value}'`); await app.tap('savePace'); };
  await type('0,8'); // a comma, as some keyboards give
  assert.deepEqual([kcal(app), app.run('S.targets.losePct'), extra()], [1910, 0.8, before], 'training days move by the same amount');
  await app.tap('undo');
  assert.deepEqual([kcal(app), app.run('S.targets.losePct')], [2200, undefined]);
  await type('0.8');
  for (const slip of ['fast', '0', '5', '-0.5']) {
    await type(slip);
    assert.equal(app.run('S.targets.losePct'), 0.8, slip);
  }
  await type('');
  assert.deepEqual([kcal(app), app.run('S.targets.losePct')], [2200, undefined]);
  // Lose and Bulk each keep their own, and Maintain and Custom have none
  await type('0.8');
  app.run("A.goal({g:'bulk'})");
  assert.deepEqual([kcal(app), app.run('S.targets.bulkPct')], [3200, undefined]);
  for (const goal of ['maintain', 'custom']) { app.run(`A.goal({g:'${goal}'})`); assert.doesNotMatch(paceScreen(app), /Pace, %/, goal); }
  app.run("A.goal({g:'lose'})");
  assert.equal(kcal(app), 1910);
});

test('the pace holds at the goal weight as 500 kcal did, near it and at it', () => {
  for (const [goal, near, at, set, moving] of [['lose', 80.5, 80, 'S.targets.losePct=0.6', 2170], ['bulk', 79.5, 80, 'S.targets.bulkPct=0.25', 2920]]) {
    assert.equal(kcal(atWeight(near, goal, set)), moving, goal + ' near');
    const app = atWeight(at, goal, set);
    assert.deepEqual([kcal(app), app.run('planGoal()'), app.run('goalInfo().plan')], [2700, 'maintain', 0], goal);
    assert.match(paceScreen(app), /Your target holds at Maintain, so the pace waits\./);
    assert.equal(app.run('S.targetHistory[today()].pct'), undefined);
    app.run('A.goalKeep()');
    assert.notEqual(kcal(app), 2700, goal + ' keeps going at the pace');
    assert.equal(app.run('S.targetHistory[today()].pct'), goal === 'lose' ? 0.6 : 0.25);
  }
});

test('with no weigh-in this week the pace goes by the last ones, and with none at all it is 500 kcal', () => {
  const app = atWeight(90, 'lose', 'S.targets.goalKg=0;S.targets.losePct=0.6', [20, 22]);
  assert.equal(kcal(app), 2110);
  assert.match(paceScreen(app), /0\.6% of 90 kg is 590 kcal a day under your daily burn\. 90 kg is from your last weigh-ins, up to /);
  const none = atWeight(90, 'lose', 'S.targets.goalKg=0;S.targets.losePct=0.6', []);
  assert.equal(kcal(none), 2200);
  assert.match(paceScreen(none), /Log a weight to use a pace\. Until then your target is 500 kcal under your daily burn\./);
});

test('the pace goes by the average on the Weight page, also days after the last weigh-in', () => {
  const app = openApp();
  setClock(app, '2030-01-10T12:00:00');
  app.run(`for(let i=1;i<=14;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};
    S.settings.unit='kg';S.targets.goal='lose';S.targets.losePct=1;
    [96,95,94,93,92,91,90].forEach((kg,i)=>S.weights[addDays('2030-01-04',i)]=kg);save();render()`);
  for (const [day, from] of [['10', 'your 7-day average'], ['12', 'your 7-day average'], ['16', 'from your last weigh-ins, up to Jan 10']]) {
    setClock(app, `2030-01-${day}T12:00:00`);
    app.run('syncGoal()');
    assert.equal(kcal(app), 1680, day); // 1% of 93 kg a week is 1,023 kcal a day under 2,700
    assert.ok(paceScreen(app).includes(`1% of 93 kg is 1,020 kcal a day under your daily burn. 93 kg is ${from}`), day);
  }
  assert.ok(Math.abs(app.run('weekStats(addDays(monday(today()),-7)).planKg') + 0.93) < 1e-9, 'a past week, by the weigh-ins up to its end');
  app.run('S.weights={[addDays(today(),1)]:90}'); // dated tomorrow, as after a flight
  assert.match(paceScreen(app), /90 kg is from your last weigh-ins, up to Jan 17\./);
});

test('an older backup keeps 500 kcal, a backup carries the pace, and a damaged one is refused', async () => {
  const old = atWeight(90, 'lose', 'S.targets.goalKg=0');
  const older = old.run('JSON.stringify(backupData())');
  assert.doesNotMatch(older, /Pct/);
  // brought onto a phone with a pace of its own: the backup's goal comes without one
  const app = atWeight(90, 'bulk', 'S.targets.goalKg=0;S.targets.bulkPct=0.25;S.targets.losePct=1');
  app.context.older = older;
  assert.match(app.run('targetChange(bringNext(readData(older),[]))'), /Lose pace: 1% of body weight a week now, 500 kcal a day after\./);
  await importFile(app, older);
  assert.deepEqual([kcal(app), app.run('S.targets.losePct'), app.run('S.targets.bulkPct')], [2200, undefined, undefined]);

  old.run('S.targets.losePct=0.6;save();render()');
  const fresh = openApp();
  await importFile(fresh, old.run('JSON.stringify(backupData())'));
  assert.deepEqual([fresh.run('S.targets.losePct'), kcal(fresh)], [0.6, kcal(old)]);
  assert.deepEqual(fresh.json('S.targetHistory'), old.json('S.targetHistory'));
  for (const bad of ["j.targets.losePct=5", "j.targets.bulkPct='0.25'", "j.targets.losePct=0", "j.targetHistory[today()].pct='1'"])
    assert.equal(fresh.run(`(()=>{const j=JSON.parse(JSON.stringify(S));${bad};return readData(JSON.stringify(j))})()`), null, bad);
});

// ---------- where training day food comes from ----------
// atWeight's person burns 2,700 kcal. Here a training day gets 300 kcal more than the goal's calories.
const WITH_TRAINING = 'S.targets.goalKg=0;S.targets.trainOn=true;S.targets.trainKcal=S.targets.kcal+300';
function trainingPerson(goal = 'lose', setUp = '') {
  const app = atWeight(90, goal, 'syncGoal()');
  app.run(`${WITH_TRAINING};${setUp};save();render()`);
  return app;
}
const targetsScreen = app => { app.run("ui.tab='settings';ui.sp='targets';render()"); return words(app.screen()); };
const type = (app, data, value) => { targetsScreen(app); app.fire('change', { dataset: data, value }); };
const choose = async (app, from) => { targetsScreen(app); await app.tap('trainFrom', { v: from }); };
const pack = app => app.json('[makePack().targets.rest.kcal,makePack().targets.train.kcal]');
const weekAverage = (app, days) => { const [rest, train] = pack(app); return Math.round((train * days + rest * (7 - days)) / 7); };
const planKg = app => Math.round(app.run('goalInfo().plan') * 7700); // kcal a day

test('with no choice made, training day food stays on top and the plan leaves it out, as in older data', () => {
  const app = trainingPerson();
  assert.deepEqual([...pack(app), planKg(app)], [2200, 2500, -500]);
  const shown = targetsScreen(app);
  assert.match(shown, /Extra food comes from Rest days On top Training day kcal/);
  assert.match(shown, /Choose where it comes from\. Until then it is on top, and your goal date leaves it out\./);
  assert.doesNotMatch(app.screen(), /data-a="trainFrom" data-v="\w+" class="on"/);
  assert.equal(app.run("'over' in S.targetHistory[today()]"), false);
});

test('rest days pay for training days, so the week averages the goal calories on every goal', async () => {
  for (const [goal, average] of [['lose', 2200], ['maintain', 2700], ['bulk', 3200], ['custom', 2600]]) {
    const app = trainingPerson(goal, goal === 'custom' ? 'S.targets.kcal=2600;S.targets.trainKcal=2900' : '');
    addProgramTo(app); // two days in a cycle of 8.5: two a week
    await choose(app, 'rest');
    assert.equal(app.run('S.targets.trainDays'), 2, goal);
    assert.deepEqual(pack(app), [average - 86, average + 214], goal);
    assert.equal(weekAverage(app, 2), average, goal);
    assert.equal(app.run('S.targets.kcal'), average, 'the Kcal field keeps the goal calories');
    assert.equal(app.run('targetsOn(today()).kcal'), average - 86, goal);
    assert.equal(app.run('goalInfo().plan===null?null:Math.round(goalInfo().plan*7700)'), { lose: -500, maintain: 0, bulk: 500, custom: null }[goal], goal);
    assert.match(targetsScreen(app), new RegExp(`Your target is ${(average - 86).toLocaleString('en-US')} kcal on rest days and ${(average + 214).toLocaleString('en-US')} on training days`), goal);
    assert.match(targetsScreen(app), /Calories and carbs here are your weekly averages\. .*Your current program has 2 training days a week\. /, goal);
    assert.deepEqual(pack(openApp(app.localStorage)), pack(app), goal);
  }
});

test('with no program the days are asked for, and nothing moves until they are typed', async () => {
  const app = trainingPerson();
  await choose(app, 'rest');
  assert.equal(app.run('S.targets.trainDays'), undefined);
  assert.deepEqual(pack(app), [2200, 2500]);
  assert.match(targetsScreen(app), /Enter your training days a week\. Until then rest days do not change\./);
  type(app, { train: 'days' }, '4');
  assert.deepEqual(pack(app), [2029, 2329]);
  assert.match(targetsScreen(app), /A training day gets 300 kcal more than a rest day\. .*Rest days get 2,029 kcal\. With 4 training days a week, your week averages 2,200 kcal\./);
  for (const slip of ['0', '7', 'often']) {
    type(app, { train: 'days' }, slip);
    assert.equal(app.run('S.targets.trainDays'), 4, slip);
  }
  type(app, { train: 'days' }, '');
  assert.deepEqual(pack(app), [2200, 2500]);
});

test('with rest days paying, the training day field is what a training day gets', async () => {
  const app = trainingPerson('lose', 'S.targets.trainDays=4');
  await choose(app, 'rest');
  type(app, { train: 'kcal' }, '2400');
  assert.deepEqual([...pack(app), weekAverage(app, 4)], [1933, 2400, 2200]);
  type(app, { train: 'c' }, '300');
  assert.equal(app.run('aimFor(true).c'), 300);
  assert.equal(weekAverage(app, 4), 2200);
  type(app, { train: 'kcal' }, '');
  assert.deepEqual(pack(app), [2200, 2200]);
  // so much on training days that the rest days would not be a meal is refused
  type(app, { train: 'kcal' }, '4000');
  assert.deepEqual(pack(app), [2200, 2200]);
  type(app, { train: 'kcal' }, '2500');
  app.run('S.targets.trainDays=6;S.targets.trainKcal=S.targets.kcal+2000;delete S.targets.trainFrom;save()');
  await choose(app, 'rest');
  assert.equal(app.run('S.targets.trainFrom'), undefined);
});

test('on top, the plan pace and the goal date count the extra food', async () => {
  const app = trainingPerson('lose', 'S.targets.goalKg=80;S.targets.trainDays=4');
  const before = app.run('goalInfo().planEta.days');
  await choose(app, 'top');
  assert.deepEqual(pack(app), [2200, 2500], 'the targets stay');
  assert.equal(planKg(app), -329);
  assert.equal(Math.round(app.run('weekStats(monday(today())).planKg') * 7700 / 7), -329);
  assert.ok(app.run('goalInfo().planEta.days') > before * 1.4, 'a later goal date');
  assert.match(targetsScreen(app), /With 4 training days a week, that is 171 kcal more a day on average\. Your plan is now 330 kcal a day under your daily burn\./);
  await app.tap('trainFrom', { v: 'rest' });
  assert.equal(planKg(app), -500);
  await app.tap('undo');
  assert.equal(app.run('S.targets.trainFrom'), 'top');
  type(app, { train: 'kcal' }, '3200');
  assert.match(targetsScreen(app), /That cancels your cut\./);
  assert.equal(app.run('goalInfo().planEta.away'), true);
});

test('a past week keeps what its plan counted on top, and a past day keeps its targets', async () => {
  const app = openApp();
  setClock(app, '2030-02-06T12:00:00');
  app.run(`for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};S.targets.goal='lose';S.targets.trainDays=4;save();render();
    S.targets.trainOn=true;S.targets.trainKcal=2500;S.targets.trainFrom='top';save();render()`);
  setClock(app, '2030-02-12T12:00:00');
  app.run("S.targets.trainFrom='rest';save();render()");
  assert.equal(Math.round(app.run("weekStats('2030-02-04').planKg") * 7700 / 7), -329);
  assert.equal(Math.round(app.run("weekStats('2030-02-11').planKg") * 7700 / 7), -500);
  assert.equal(app.run("targetsOn('2030-02-08').kcal"), 2200);
  assert.equal(app.run('targetsOn(today()).kcal'), 2029);
});

test('a typed Kcal keeps the training day gap, also back from Custom to a goal', () => {
  const app = trainingPerson();
  type(app, { set: 'targets.kcal' }, '2000');
  assert.deepEqual([app.run('S.targets.goal'), ...pack(app)], ['custom', 2000, 2300]);
  type(app, { set: 'targets.kcal' }, '1900');
  assert.deepEqual(pack(app), [1900, 2200]);
  app.run("A.goal({g:'lose'})");
  assert.deepEqual(pack(app), [2200, 2500]);
  app.run("A.goal({g:'custom'});A.goal({g:'bulk'})");
  assert.deepEqual(pack(app), [3200, 3500]);
  // one that was never typed stays the same as other days
  const none = atWeight(90, 'lose', 'S.targets.goalKg=0;S.targets.trainOn=true');
  type(none, { set: 'targets.kcal' }, '2000');
  assert.deepEqual([none.run('S.targets.trainKcal'), ...pack(none)], [undefined, 2000, 2000]);
});

test('with rest days paying, the pace and the hold at the goal weight move the weekly average', async () => {
  const app = trainingPerson('lose', 'S.targets.trainDays=4;S.targets.goalKg=80');
  await choose(app, 'rest');
  await app.tap('usePace');
  assert.deepEqual([app.run('S.targets.kcal'), ...pack(app)], [2110, 1939, 2239]);
  weigh(app, 80);
  assert.deepEqual([app.run('planGoal()'), app.run('S.targets.kcal'), ...pack(app)], ['maintain', 2700, 2529, 2829]);
});

test('an older backup keeps its own targets with no choice made, a newer one carries it, a damaged one is refused', async () => {
  const older = trainingPerson().run('JSON.stringify(backupData())');
  assert.doesNotMatch(older, /trainFrom|trainDays|"over"/);
  const app = trainingPerson('lose', 'S.targets.trainDays=4');
  await choose(app, 'rest');
  app.context.older = older;
  assert.match(app.run('targetChange(bringNext(readData(older),[]))'), /Extra food comes from: Rest days now, not chosen after\. Training days a week: 4 now, not set after\./);
  await importFile(app, older);
  assert.deepEqual([...pack(app), app.run('S.targets.trainFrom')], [2200, 2500, undefined]);

  const newer = trainingPerson('lose', 'S.targets.trainDays=4');
  await choose(newer, 'top');
  const fresh = openApp();
  await importFile(fresh, newer.run('JSON.stringify(backupData())'));
  assert.deepEqual(fresh.json('[S.targets.trainFrom,S.targets.trainDays]'), ['top', 4]);
  assert.deepEqual(fresh.json('S.targetHistory'), newer.json('S.targetHistory'));
  for (const bad of ["j.targets.trainFrom='both'", 'j.targets.trainDays=0', "j.targets.trainDays='4'", "j.targetHistory[today()].over='1'"])
    assert.equal(fresh.run(`(()=>{const j=JSON.parse(JSON.stringify(S));${bad};return readData(JSON.stringify(j))})()`), null, bad);
});

test('a Kcal that would leave rest days under 800 is refused, also one lowered while the switch was off', async () => {
  const app = trainingPerson('custom', 'S.targets.kcal=2200;S.targets.trainKcal=2500;S.targets.trainDays=4');
  await choose(app, 'rest');
  const before = pack(app);
  type(app, { set: 'targets.kcal' }, '900'); // rest days would get 729
  assert.deepEqual([app.run('S.targets.kcal'), ...pack(app)], [2200, ...before]);
  assert.match(text(app, '#toast'), /under 800 kcal\. Enter more calories/);
  type(app, { set: 'targets.kcal' }, '1000');
  assert.deepEqual(pack(app), [829, 1129]);

  await app.tap('trainOn');
  type(app, { set: 'targets.kcal' }, '900'); // with the switch off there are no rest days to leave too little
  await app.tap('trainOn');
  assert.deepEqual([app.run('S.targets.trainOn'), app.run('S.targets.trainFrom'), ...pack(app)], [true, undefined, 900, 1200]);
  assert.match(text(app, '#toast'), /no choice is set/);
  await app.tap('undo');
  assert.deepEqual([app.run('S.targets.trainOn'), app.run('S.targets.trainFrom')], [false, 'rest']);
});

test('7 saved days do not fit rest days: the program fills them in, or the field is left empty', async () => {
  for (const [program, days] of [[true, 2], [false, undefined]]) {
    const app = trainingPerson('lose', 'S.targets.trainDays=7;S.targets.trainDaysOwn=true');
    if (program) addProgramTo(app);
    await choose(app, 'top');
    assert.equal(app.run('S.targets.trainDays'), 7);
    await choose(app, 'rest');
    assert.equal(app.run('S.targets.trainDays'), days, program ? 'from the program' : 'empty');
    if (!program) assert.match(targetsScreen(app), /Enter your training days a week\./);
  }
});

test('a training day number too low to work out keeps the old one and says so', async () => {
  const app = trainingPerson('lose', 'S.targets.trainDays=6');
  await choose(app, 'rest');
  const before = pack(app);
  type(app, { train: 'kcal' }, '1800');
  assert.deepEqual(pack(app), before);
  assert.match(text(app, '#toast'), /Enter more calories\./);
});


// ---------- a stopped cut or bulk, and a new goal weight ----------
const newGoalWeight = async (app, kg) => { app.run("ui.tab='settings';ui.sp='targets';render()"); app.run(`$('#gw').value='${kg}'`); await app.tap('saveGoalW'); };
const goalState = app => [app.run('S.targets.goal'), app.run('planGoal()'), kcal(app), app.run('makePack().targets.rest.kcal')];

test('a new goal weight not reached yet starts a cut or bulk that stopped at the goal weight again', async () => {
  for (const [goal, at, next, cut] of [['lose', 79, 75, 2200], ['bulk', 81, 85, 3200]]) {
    for (const stop of ['by itself', 'from the notice', 'from the notice while it kept going']) {
      const app = atWeight(at, goal, { 'by itself': "S.targets.atGoal='switch'", 'from the notice': '', 'from the notice while it kept going': "S.targets.atGoal='keep'" }[stop]);
      if (stop !== 'by itself') await app.tap('goalHold');
      assert.deepEqual(goalState(app), ['maintain', 'maintain', 2700, 2700], `${goal}, ${stop}: stopped`);
      await newGoalWeight(app, next);
      assert.deepEqual(goalState(app), [goal, goal, cut, cut], `${goal}, ${stop}`);
      assert.deepEqual([app.run('S.goalReached'), note(app)], [undefined, ''], `${goal}, ${stop}`);
      assert.deepEqual(goalState(openApp(app.localStorage)), goalState(app));
      await app.tap('undo');
      assert.deepEqual(goalState(app), ['maintain', 'maintain', 2700, 2700], `${goal}, ${stop}: undone`);
    }
  }
});

test('a new goal weight already reached leaves Maintain, and a later one not reached starts the cut again', async () => {
  for (const [goal, at, reached, next, cut] of [['lose', 79, 79.5, 75, 2200], ['bulk', 81, 80.5, 85, 3200]]) {
    const app = atWeight(at, goal, "S.targets.atGoal='switch'");
    for (const kg of [reached, at]) { // past it, and just at it
      await newGoalWeight(app, kg);
      assert.deepEqual(goalState(app), ['maintain', 'maintain', 2700, 2700], `${goal} to ${kg}`);
      assert.equal(note(app), '');
    }
    await newGoalWeight(app, next);
    assert.deepEqual(goalState(app), [goal, goal, cut, cut], goal);
  }
  // weigh-ins too old to stop anything still say the goal weight is behind
  const old = atWeight(79, 'lose', "S.targets.atGoal='switch'");
  old.run("S.weights={};S.weights[addDays(today(),-20)]=79;save();render()");
  await newGoalWeight(old, 79.5);
  assert.equal(old.run('S.targets.goal'), 'maintain');
});

test('a stopped cut also starts again after the goal weight was cleared, or a backup restored', async () => {
  const app = atWeight(79, 'lose', "S.targets.atGoal='switch'");
  await newGoalWeight(app, '');
  assert.equal(app.run('S.targets.goal'), 'maintain');
  await newGoalWeight(app, 75);
  assert.deepEqual(goalState(app), ['lose', 'lose', 2200, 2200]);

  const fresh = openApp();
  await importFile(fresh, atWeight(79, 'lose', "S.targets.atGoal='switch'").run('JSON.stringify(backupData())'));
  await newGoalWeight(fresh, 75);
  assert.equal(fresh.run('S.targets.goal'), 'lose');
});

test('a goal picked by hand is not changed by a new goal weight', async () => {
  const app = atWeight(79, 'lose', "S.targets.atGoal='switch'");
  app.run("A.goal({g:'bulk'});A.goal({g:'maintain'})");
  await newGoalWeight(app, 75);
  assert.equal(app.run('S.targets.goal'), 'maintain');
  const never = atWeight(90, 'maintain');
  await newGoalWeight(never, 75);
  assert.equal(never.run('S.targets.goal'), 'maintain');
});

// ---------- training days follow the program ----------
const PROGRAM = JSON.parse(readFileSync(new URL('./browser/made-up-program.json', import.meta.url), 'utf8'));
// a made-up block with n training days, one cycle a week
function daysProgram(n, block = `made-up-${n}`) {
  const p = structuredClone(PROGRAM), day = p.plans.usual[0];
  delete p.volume;
  p.plans = { usual: Array.from({ length: n }, (_, i) => ({ ...day, name: `Day ${i + 1}` })) };
  p.cycles = [{ plan: 'usual' }, { plan: 'usual' }];
  return { ...p, block, name: `Made-up ${n} days` };
}
const load = (app, p) => app.run(`addProgram(readProgram(${JSON.stringify(JSON.stringify(p))}));render()`);
const use = async (app, block) => {
  app.run("ui.tab='settings';ui.sp='training';render()");
  await app.tap('useBlock', { id: block });
};
const days = app => app.run('S.targets.trainDays');
// the open app reaches the Monday after the day it shows. The made-up burn goes on, so the goal stays
const nextMonday = app => {
  setClock(app, `${app.run('addDays(monday(today()),7)')}T12:00:00`);
  app.run('for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};rollDay();render()');
};
// the first set of the week, ticked in the block in use: from then on the week keeps its number of training days
const firstSet = app => app.run(`{const id=S.training.current,b=S.training.blocks[id],v=trStart(b),q=trSlots(b,v.c,v.d)[0];
  b.sets.push({block:id,cycle:v.c,day:v.d,slot:q.s,set:0,exercise:q.id,name:q.ex.name,weight:20,reps:9,done:true,date:today(),at:Date.now()});save();render()}`);
// a person whose extra food comes from the rest days, on a block of n days
async function onBlock(n, from = 'rest') {
  const app = trainingPerson('lose');
  load(app, daysProgram(n));
  await choose(app, from);
  return app;
}

test('the training days follow the current program, so the week keeps its average', async () => {
  const app = await onBlock(5);
  assert.deepEqual([days(app), ...pack(app), weekAverage(app, 5)], [5, 1986, 2286, 2200]);
  load(app, daysProgram(3));
  assert.equal(days(app), 5, 'the block in use is not done yet');
  firstSet(app);
  await use(app, 'made-up-3');
  assert.deepEqual([days(app), ...pack(app)], [5, 1986, 2286], 'this week keeps its targets');
  assert.match(targetsScreen(app), /Your current program has 3 training days a week\. Your targets change to it on Monday, [A-Z][a-z]{2} \d+\./);
  nextMonday(app);
  assert.deepEqual([days(app), ...pack(app), weekAverage(app, 3)], [3, 2071, 2371, 2200]);
  assert.equal(app.run('targetsOn(today()).kcal'), 2071);
  const shown = targetsScreen(app);
  assert.match(shown, /Your current program has 3 training days a week\. .*With 3 training days a week, your week averages 2,200 kcal\./);
  assert.doesNotMatch(shown, /change to it on Monday/);
  assert.match(app.screen(), /id="tdn"[^>]*value="3"/);
  firstSet(app);
  load(app, daysProgram(4, 'made-up-3')); // the same block again, with a new program file
  assert.equal(days(app), 3);
  nextMonday(app);
  assert.deepEqual([days(app), weekAverage(app, 4)], [4, 2200]);
});

test('on top, the plan counts the days of the new program', async () => {
  const app = await onBlock(5, 'top');
  assert.equal(planKg(app), -286);
  load(app, daysProgram(3));
  firstSet(app);
  await use(app, 'made-up-3');
  assert.deepEqual([days(app), planKg(app)], [5, -286]);
  nextMonday(app);
  assert.deepEqual([days(app), planKg(app)], [3, -371]);
});

test('a typed number of training days stays, until the field is cleared', async () => {
  const app = await onBlock(5);
  type(app, { train: 'days' }, '4');
  load(app, daysProgram(3));
  await use(app, 'made-up-3');
  assert.deepEqual([days(app), weekAverage(app, 4)], [4, 2200]);
  assert.equal(openApp(app.localStorage).run('S.targets.trainDays'), 4);
  type(app, { train: 'days' }, '');
  assert.equal(days(app), 3);
  assert.equal(app.run("$('#tdn').value"), 3, 'the field shows it');
  assert.equal(app.run('S.targets.trainDaysOwn'), undefined);
  type(app, { train: 'days' }, '3'); // the program's own number: it goes on following
  await use(app, 'made-up-5');
  nextMonday(app);
  assert.equal(days(app), 5);
});

test('a number saved before it followed the program is put right when mTOR opens', async () => {
  const app = await onBlock(3);
  app.run("const j=JSON.parse(localStorage.getItem(LS));j.targets.trainDays=5;localStorage.setItem(LS,JSON.stringify(j))");
  const again = openApp(app.localStorage);
  assert.deepEqual([days(again), ...pack(again)], [3, 2071, 2371]);
  assert.equal(JSON.parse(again.localStorage.getItem('fuel.v1')).targets.trainDays, 3);
});

test('program days that do not fit leave the field empty, not on the old number', async () => {
  const app = await onBlock(3);
  load(app, daysProgram(7));
  await use(app, 'made-up-7'); // no rest day to take it from
  nextMonday(app);
  assert.deepEqual([days(app), ...pack(app)], [undefined, 2200, 2500]);
  assert.match(targetsScreen(app), /Your current program has 7 training days a week\. .*Enter your training days a week\./);
  firstSet(app);
  await use(app, 'made-up-3');
  assert.equal(days(app), undefined, 'not before Monday');
  nextMonday(app);
  assert.equal(days(app), 3);

  const low = trainingPerson('custom', 'S.targets.kcal=1500;S.targets.trainKcal=2500');
  load(low, daysProgram(3));
  await choose(low, 'rest');
  assert.equal(days(low), 3);
  load(low, daysProgram(6));
  await use(low, 'made-up-6'); // rest days would get under 800 kcal
  nextMonday(low);
  assert.deepEqual([days(low), ...pack(low)], [undefined, 1500, 2500]);
});

test('a backup carries a typed number of training days, and one without the mark follows its program', async () => {
  const typed = await onBlock(5);
  type(typed, { train: 'days' }, '4');
  const fresh = openApp();
  await importFile(fresh, typed.run('JSON.stringify(backupData())'));
  assert.deepEqual(fresh.json('[S.targets.trainDays,S.targets.trainDaysOwn]'), [4, true]);

  const plain = await onBlock(3);
  await importFile(typed, plain.run('JSON.stringify(backupData())'));
  assert.deepEqual(typed.json('[S.targets.trainDays,S.targets.trainDaysOwn??null]'), [3, null]);
  assert.equal(fresh.run("(()=>{const j=JSON.parse(JSON.stringify(S));j.targets.trainDaysOwn=1;return readData(JSON.stringify(j))})()"), null);
  assert.equal(fresh.run('targetChange({targets:{...S.targets,trainDaysOwn:false}})'), null, 'the mark alone is no change to warn of');
});

test('training calories typed into an empty days field stay the training day number once the days fill in', async () => {
  const app = trainingPerson('custom', 'S.targets.kcal=1500;S.targets.trainKcal=2500');
  load(app, daysProgram(3));
  await choose(app, 'rest');
  load(app, daysProgram(6));
  await use(app, 'made-up-6');
  nextMonday(app);
  assert.deepEqual([days(app), ...pack(app)], [undefined, 1500, 2500]);
  type(app, { train: 'kcal' }, '1900'); // with 6 days, the rest day would get under 800 kcal
  assert.deepEqual([days(app), ...pack(app)], [undefined, 1500, 2500]);
  assert.match(text(app, '#toast'), /under 800 kcal\. Enter fewer calories/);
  type(app, { train: 'kcal' }, '1600');
  assert.deepEqual([days(app), ...pack(app)], [6, 900, 1600]);
  assert.equal(app.run("$('#tdk').value"), 1600);
  assert.equal(app.run('targetsOn(today()).kcal'), 900);
  assert.equal(weekAverage(app, 6), 1500);
});

test('the check before old data is brought in names the training days that will be used', async () => {
  const app = await onBlock(5);
  const backup = change => {
    app.context.older = app.run(`(()=>{const j=JSON.parse(JSON.stringify(backupData()));j.targets.trainDays=3;${change};return JSON.stringify(j)})()`);
    return app.json('(n=>[n.targets.trainDays,targetChange(n)])(bringNext(readData(older),[]))');
  };
  assert.deepEqual(backup(''), [5, null], 'the days follow this phone’s program, so nothing changes');
  const [followed, warning] = backup('j.targets.kcal=2400;j.targets.trainKcal=2700');
  assert.equal(followed, 5);
  assert.match(warning, /Calories: /);
  assert.doesNotMatch(warning, /Training days a week/);
  const [own, ownWarning] = backup('j.targets.trainDaysOwn=true');
  assert.equal(own, 3);
  assert.match(ownWarning, /Training days a week: 5 now, 3 after\./);
});

// ---------- a new number of training days waits for Monday ----------
// a made-up block of one week for each number, with that many training days
function weeksProgram(counts, block = `made-up-${counts.join('-')}`) {
  const p = daysProgram(1, block), day = p.plans.usual[0];
  p.plans = Object.fromEntries(counts.map((n, i) => [`week${i}`, Array.from({ length: n }, (_, d) => ({ ...day, name: `Day ${d + 1}` }))]));
  p.cycles = counts.map((_, i) => ({ plan: `week${i}` }));
  return p;
}
// the open app on a day, at 6 PM unless said. The made-up burn goes on, so the goal stays at 2,200 kcal
function on(app, day, time = '18:00') {
  setClock(app, `${day}T${time}:00`);
  app.run('for(let i=1;i<=7;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};rollDay();render()');
}
// ticks every set of one day of a program, today
const trainDay = (app, block, c, d) => app.run(`{const b=S.training.blocks['${block}'];
  for(const q of trSlots(b,${c},${d}))for(let i=0;i<q.need;i++)b.sets.push({block:'${block}',cycle:${c},day:${d},slot:q.s,set:i,exercise:q.id,name:q.ex.name,weight:20,reps:9,done:true,date:today(),at:Date.now()});
  save();render()}`);
// a person on Monday, January 7, 2030, whose extra food comes from the rest days
async function onMonday(program) {
  const app = trainingPerson('lose');
  on(app, '2030-01-07');
  load(app, program);
  await choose(app, 'rest');
  return app;
}
// the calorie targets of this week, Monday to Sunday, on average
const weekAims = app => Math.round(app.run('mean([0,1,2,3,4,5,6].map(i=>targetsOn(addDays(monday(today()),i)).kcal))'));
// today's target where it is read: Foods, Day by day, the copied week summary and the watch's pack
function seen(app) {
  const aim = app.run('targetsOn(today()).kcal'), shownAs = aim.toLocaleString('en-US');
  app.run("ui.tab='foods';ui.fv='today';ui.date=today();ui.meal=null;render()");
  assert.ok(words(app.screen()).includes(shownAs), `Foods: ${shownAs}`);
  app.run("ui.tab='progress';ui.pg='week';ui.week=monday(today());render()");
  assert.ok(app.screen().includes(`of ${shownAs} kcal`), `Day by day: ${shownAs}`);
  const [, rest, train] = app.run('weekText(monday(today()))').match(/target ([\d,]+) kcal.*training days ([\d,]+) kcal/);
  assert.deepEqual([rest, train], pack(app).map(n => n.toLocaleString('en-US')), 'the summary and the watch agree');
  assert.ok([rest, train].includes(shownAs), `summary: ${shownAs}`);
  app.run('ui.pg=null');
  return aim;
}

test('finishing the week’s last workout keeps its targets, from 3 days to 2 and from 2 to 4', async () => {
  for (const [from, to, before, after] of [[3, 2, [2071, 2371], [2114, 2414]], [2, 4, [2114, 2414], [2029, 2329]]]) {
    const block = `made-up-${from}-${to}`, app = await onMonday(weeksProgram([from, to]));
    assert.deepEqual([days(app), ...pack(app)], [from, ...before]);
    const trained = ['2030-01-07', '2030-01-09', '2030-01-11'].slice(0, from);
    trained.forEach((day, d) => {
      on(app, day);
      trainDay(app, block, 0, d);
      assert.deepEqual([days(app), ...pack(app), seen(app)], [from, ...before, before[1]], day);
    });
    assert.equal(app.run(`trStart(S.training.blocks['${block}']).c`), 1, 'the next workout is in the next cycle');
    on(app, '2030-01-12');
    assert.deepEqual([days(app), ...pack(app), seen(app)], [from, ...before, before[0]], 'a rest day after the last one');
    assert.deepEqual([days(openApp(app.localStorage)), app.run('S.targets.trainPlan.days')], [from, from], 'saved');
    on(app, '2030-01-13');
    assert.equal(weekAims(app), 2200, `${from} to ${to}: the week averages the goal`);
    // Sunday to Monday with the app left open on Train, where nothing is drawn again
    app.run("ui.tab='train';render()");
    setClock(app, '2030-01-14T00:01:00');
    app.run('rollDay()');
    assert.deepEqual([days(app), ...pack(app)], [to, ...after], 'the new week');
    assert.equal(app.run("targetsOn('2030-01-11').kcal"), from === 3 ? before[1] : before[0], 'a day that is over keeps its target');
  }
});

test('a new block loaded in the middle of a week waits for Monday', async () => {
  const app = await onMonday(weeksProgram([3], 'made-up-old'));
  ['2030-01-07', '2030-01-08', '2030-01-09'].forEach((day, d) => { on(app, day); trainDay(app, 'made-up-old', 0, d); });
  on(app, '2030-01-10');
  load(app, weeksProgram([2], 'made-up-new'));
  assert.equal(app.run('S.training.current'), 'made-up-new');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [3, 2071, 2371, 2071]);
  assert.match(targetsScreen(app), /Your current program has 2 training days a week\. Your targets change to it on Monday, Jan 14\./);
  on(app, '2030-01-13');
  assert.equal(weekAims(app), 2200);
  on(app, '2030-01-14');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
});

test('a choice made by hand under Daily targets counts at once', async () => {
  const finished = async () => {
    const app = await onMonday(weeksProgram([3, 2]));
    ['2030-01-07', '2030-01-09', '2030-01-11'].forEach((day, d) => { on(app, day); trainDay(app, 'made-up-3-2', 0, d); });
    return app;
  };
  const typed = await finished();
  type(typed, { train: 'days' }, '4');
  assert.deepEqual([days(typed), ...pack(typed)], [4, 2029, 2329]);
  type(typed, { train: 'days' }, '2'); // the number of the program's next week
  assert.deepEqual([days(typed), ...pack(typed), typed.run('S.targets.trainDaysOwn')], [2, 2114, 2414, undefined]);
  type(typed, { train: 'days' }, '4');
  type(typed, { train: 'days' }, ''); // back to the program's
  assert.deepEqual([days(typed), ...pack(typed)], [2, 2114, 2414]);

  const moved = await finished(); // another choice does not bring next week's days along
  await choose(moved, 'top');
  assert.deepEqual([days(moved), ...pack(moved)], [3, 2200, 2500]);
  await choose(moved, 'rest');
  assert.deepEqual([days(moved), ...pack(moved)], [3, 2071, 2371]);
});

test('a week with no number kept yet goes by the cycle it began with', async () => {
  const app = await onMonday(weeksProgram([3, 2]));
  ['2030-01-07', '2030-01-09', '2030-01-11'].forEach((day, d) => { on(app, day); trainDay(app, 'made-up-3-2', 0, d); });
  app.run('S.targets.trainDays=2;delete S.targets.trainPlan;save()'); // as saved before the number was held
  assert.deepEqual([days(app), ...pack(app)], [3, 2071, 2371]);
  const bad = "(()=>{const j=JSON.parse(JSON.stringify(S));j.targets.trainPlan={week:'soon',days:3};return readData(JSON.stringify(j))})()";
  assert.equal(app.run(bad), null);
});

// ---------- a workout of the week before that is done with late ----------
// the person of onMonday, in the iPhone app, which takes the watch's entries
async function onWatchMonday(program) {
  const phone = phoneInbox(), app = watchApp(phone, (await onMonday(program)).localStorage);
  on(app, '2030-01-07');
  return { app, phone };
}
// what the watch sends for one day of a program: every set, then its Save
function watchDay(app, block, c, d, day, time = '18:00') {
  const sets = app.json(`trSlots(S.training.blocks['${block}'],${c},${d}).flatMap(q=>[...Array(q.need).keys()].map(set=>({slot:q.s,set,exercise:q.id})))`);
  const key = { block, cycle: c, day: d }, id = `w${day.replaceAll('-', '')}c${c}d${d}`;
  return [...sets.map((x, i) => setEntry(`${id}s${i}`, day, time, { ...key, ...x }, 20, 9)),
    entryOf(id, day, time, 'workout', { key, start: tapTime(day, time), end: tapTime(day, time) })];
}
// the first two of the three workouts of the week of January 7
const twoOfThree = (app, block) => ['2030-01-07', '2030-01-09'].forEach((day, d) => { on(app, day); trainDay(app, block, 0, d); });
const savedDays = app => JSON.parse(app.localStorage.getItem('fuel.v1')).targets.trainDays;

test('a Sunday watch workout that arrives on Monday puts the week’s training days right', async () => {
  const block = 'made-up-3-2-3', { app, phone } = await onWatchMonday(weeksProgram([3, 2, 3]));
  twoOfThree(app, block);
  on(app, '2030-01-14'); // mTOR was closed on Sunday: this draw is the first since the third workout
  assert.deepEqual([days(app), ...pack(app)], [3, 2071, 2371], 'before the workout is in');
  arrive(app, phone, ...watchDay(app, block, 0, 2, '2030-01-13'));
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
  assert.equal(phone.lastPack().targets.rest.kcal, 2114);
  assert.equal(savedDays(app), 2);

  // the lighter week's own workouts are done by Friday, and the week after has 3 days again: this week keeps 2
  on(app, '2030-01-15');
  trainDay(app, block, 1, 0);
  on(app, '2030-01-18');
  arrive(app, phone, ...watchDay(app, block, 1, 1, '2030-01-18'));
  assert.equal(app.run(`trStart(S.training.blocks['${block}']).c`), 2);
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2414]);
  on(app, '2030-01-20');
  assert.deepEqual([days(app), weekAims(app)], [2, 2200]);
  on(app, '2030-01-21');
  assert.equal(days(app), 3);
});

test('workouts of Sunday and of Monday that arrive together go by the week’s own cycle', async () => {
  const block = 'made-up-3-1-3', { app, phone } = await onWatchMonday(weeksProgram([3, 1, 3]));
  twoOfThree(app, block);
  on(app, '2030-01-14', '12:00');
  arrive(app, phone, ...watchDay(app, block, 0, 2, '2030-01-13'), ...watchDay(app, block, 1, 0, '2030-01-14', '07:00'));
  assert.deepEqual([days(app), ...pack(app), seen(app)], [1, 2157, 2457, 2457]);
});

test('skipping a workout left from last week puts the week’s training days right', async () => {
  const block = 'made-up-3-2', app = await onMonday(weeksProgram([3, 2]));
  twoOfThree(app, block);
  on(app, '2030-01-14');
  await onTrain(app);
  for (const s of app.json(`trSlots(S.training.blocks['${block}'],0,2).map(q=>String(q.s))`)) {
    assert.equal(days(app), 3, 'an exercise of last week’s workout is still to do');
    await onExercise(app, s, 'trSkip');
  }
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
});

test('a workout that runs past midnight on Sunday puts the week’s training days right', async () => {
  const block = 'made-up-3-2', app = await onMonday(weeksProgram([3, 2]));
  const tick = (from, to) => app.run(`{ui.tr={b:'${block}',c:0,d:2};
    const sets=trSlots(S.training.blocks['${block}'],0,2).flatMap(q=>[...Array(q.need).keys()].map(i=>[q.s,i]));
    for(const[s,i]of sets.slice(${from},${to}))trToggle(s,i);save();render()}`);
  twoOfThree(app, block);
  on(app, '2030-01-13', '23:50');
  tick(0, 1);
  on(app, '2030-01-14', '00:05');
  assert.equal(days(app), 3, 'the workout is not over');
  tick(1);
  assert.equal(app.run(`S.training.blocks['${block}'].sets.filter(x=>x.date>='2030-01-14').length`), 0, 'all of it is Sunday’s');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
});

test('the first set of the week takes its own cycle’s training days, past a workout missed last week', async () => {
  for (const [from, to, targets] of [[3, 2, [2114, 2414]], [2, 4, [2029, 2329]]]) {
    const block = `made-up-${from}-${to}`, { app, phone } = await onWatchMonday(weeksProgram([from, to]));
    ['2030-01-07', '2030-01-09'].slice(0, from - 1).forEach((day, d) => { on(app, day); trainDay(app, block, 0, d); });
    on(app, '2030-01-14');
    assert.equal(days(app), from, 'the missed workout is still up next');
    app.run(`{ui.tr={b:'${block}',c:1,d:0};trToggle(trSlots(S.training.blocks['${block}'],1,0)[0].s,0);save();render()}`);
    assert.deepEqual([days(app), ...pack(app), seen(app)], [to, ...targets, targets[1]], `${from} to ${to}`);
    app.run('sendPack()'); // what the 300 ms timer after the tick does
    assert.deepEqual([phone.lastPack().targets.rest.kcal, phone.lastPack().targets.train.kcal], targets, 'the watch has them');
    assert.ok(app.run('weekText(monday(today()))').includes(`of ${to} planned`), 'the summary counts the new week');
    assert.equal(savedDays(app), to);
  }
});

test('a block loaded on Monday before any workout sets the week’s training days at once', async () => {
  // the 3-day block ends on Friday. A 5-day one is loaded on Monday, and all its days are done that week
  const app = await onMonday(weeksProgram([3], 'made-up-old'));
  ['2030-01-07', '2030-01-09', '2030-01-11'].forEach((day, d) => { on(app, day); trainDay(app, 'made-up-old', 0, d); });
  on(app, '2030-01-14');
  assert.deepEqual([days(app), ...pack(app)], [3, 2071, 2371]);
  load(app, weeksProgram([5], 'made-up-new'));
  assert.equal(app.run('S.training.current'), 'made-up-new');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [5, 1986, 2286, 1986]);
  ['2030-01-14', '2030-01-15', '2030-01-16', '2030-01-17', '2030-01-18'].forEach((day, d) => {
    on(app, day);
    trainDay(app, 'made-up-new', 0, d);
    assert.deepEqual([days(app), ...pack(app), seen(app)], [5, 1986, 2286, 2286], day);
  });
  on(app, '2030-01-20');
  assert.equal(weekAims(app), 2200);
});

test('until a set of the week is ticked, a new program file or another block counts at once', async () => {
  const app = await onMonday(weeksProgram([3], 'made-up-old'));
  on(app, '2030-01-16'); // a Wednesday with nothing trained
  load(app, weeksProgram([2], 'made-up-old'));
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
  load(app, weeksProgram([4], 'made-up-new'));
  await use(app, 'made-up-new');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [4, 2029, 2329, 2029]);
  await use(app, 'made-up-old');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [2, 2114, 2414, 2114]);
});

test('a block or program file loaded after the first set of the week waits for the next Monday', async () => {
  for (const block of ['made-up-new', 'made-up-old']) { // a new block, and a new program file for the one in use
    const app = await onMonday(weeksProgram([3], 'made-up-old'));
    firstSet(app);
    load(app, weeksProgram([2, 2], block));
    if (block === 'made-up-new') await use(app, block);
    assert.equal(app.run('S.training.current'), block);
    assert.deepEqual([days(app), ...pack(app), seen(app)], [3, 2071, 2371, 2371], block);
    on(app, '2030-01-14');
    assert.deepEqual([days(app), ...pack(app)], [2, 2114, 2414], block);
  }
});

test('a switch of the current block counts at once before the first set of the week, and on Monday after it', async () => {
  const app = await onMonday(weeksProgram([3], 'made-up-three'));
  load(app, weeksProgram([5], 'made-up-five'));
  await use(app, 'made-up-five');
  await use(app, 'made-up-three');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [3, 2071, 2371, 2071]);
  await use(app, 'made-up-five'); // both blocks are loaded: only the current one changes
  assert.deepEqual([days(app), ...pack(app), seen(app)], [5, 1986, 2286, 1986]);
  firstSet(app);
  await use(app, 'made-up-three');
  assert.equal(app.run('S.training.current'), 'made-up-three');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [5, 1986, 2286, 2286]);
  on(app, '2030-01-14');
  assert.deepEqual([days(app), ...pack(app), seen(app)], [3, 2071, 2371, 2071]);
});

// ---------- program days that do not fit the food plan ----------
const leftOut = app => app.json("thingsToCheck().filter(t=>/program has/.test(t.text)).map(t=>[t.text,...t.btns.map(b=>b.join(' '))])");
const TOO_MANY = 'Your program has 7 training days a week, but your food plan takes at most 6. Set your training days.';

test('a 7-day program with no cycle length is named under Things to check until the number is set', async () => {
  const app = await onBlock(3);
  assert.deepEqual(leftOut(app), []);
  load(app, daysProgram(7));
  firstSet(app);
  await use(app, 'made-up-7');
  assert.deepEqual(leftOut(app), [], 'this week still has its number');
  nextMonday(app);
  assert.equal(days(app), undefined);
  assert.deepEqual(leftOut(app), [[TOO_MANY, 'Daily targets data-a="sp" data-p="targets"']]);
  assert.match(words(await settingsPage(app)), /Things to check Your program has 7 training days a week, but your food plan takes at most 6\. Set your training days\. Daily targets/);
  type(app, { train: 'days' }, '5');
  assert.deepEqual(leftOut(app), []);
  type(app, { train: 'days' }, '');
  assert.equal(leftOut(app).length, 1);
  await choose(app, 'top'); // 7 fit on top
  assert.deepEqual([days(app), leftOut(app)], [7, []]);
  await choose(app, 'rest');
  assert.equal(leftOut(app).length, 1);
  await app.tap('trainOn'); // switched off, the number counts for nothing
  assert.deepEqual(leftOut(app), []);
});

test('the line says why the days do not fit, and whose they are after a change mid-week', async () => {
  const app = trainingPerson('custom', 'S.targets.kcal=1500;S.targets.trainKcal=2500');
  load(app, daysProgram(3));
  await choose(app, 'rest');
  load(app, daysProgram(6));
  await use(app, 'made-up-6');
  nextMonday(app);
  assert.deepEqual([days(app), leftOut(app)[0][0]], [undefined, 'Your program has 6 training days a week, which would put rest days under 800 kcal. Set your training days.']);

  const changed = await onBlock(3);
  load(changed, daysProgram(7));
  await use(changed, 'made-up-7');
  nextMonday(changed);
  firstSet(changed);
  await use(changed, 'made-up-3');
  assert.deepEqual([days(changed), leftOut(changed)[0][0]], [undefined, TOO_MANY.replace('Your program', 'This week’s program')]);
});

test('a program loaded mid-week that will not fit is not promised for Monday', async () => {
  const many = await onBlock(3);
  load(many, daysProgram(7));
  firstSet(many);
  await use(many, 'made-up-7');
  assert.equal(days(many), 3, 'this week keeps its number');
  let shown = targetsScreen(many);
  assert.match(shown, /Your current program has 7 training days a week, but your food plan takes at most 6\. Set your training days\./);
  assert.doesNotMatch(shown, /on Monday/);

  const low = trainingPerson('custom', 'S.targets.kcal=1500;S.targets.trainKcal=2500');
  load(low, daysProgram(3));
  await choose(low, 'rest');
  load(low, daysProgram(6));
  firstSet(low);
  await use(low, 'made-up-6');
  assert.equal(days(low), 3);
  shown = targetsScreen(low);
  assert.match(shown, /Your current program has 6 training days a week, which would put rest days under 800 kcal\. Set your training days\./);
  assert.doesNotMatch(shown, /on Monday/);
  type(low, { train: 'days' }, '4'); // a number of one's own stays, so nothing more is asked
  assert.match(targetsScreen(low), /Your current program has 6 training days a week\. Training day kcal/);
});


// The morning note in the saved data and its backups (docs/design/dec29-sleep-causes, "What is stored"). Made-up notes:
// one answered in full, one with two questions left open, and one skipped
const NOTES = { '2030-01-13': { at: 1894600000000, rested: 4, drinks: false, ill: false }, '2030-01-14': { at: 1894690000000, drinks: true }, '2030-01-15': { at: 1894780000000 } };
const withNotes = (app, off) => app.run(`S.mornings = ${JSON.stringify(NOTES)}; ${off ? 'S.settings.morningNote = false; ' : ''}save()`);
const notes = app => app.json('[S.mornings, S.settings.morningNote]');

test('a new phone has no morning notes and the note on, and a note is saved with its open questions left out', async () => {
  const app = openApp();
  assert.deepEqual(notes(app), [{}, true]);
  withNotes(app, true);
  const stored = JSON.parse(app.localStorage.getItem('fuel.v1'));
  assert.deepEqual(stored.mornings, NOTES, 'no field for a question with no answer, and a skipped day is `at` alone');
  assert.equal(stored.settings.morningNote, false);
  const reopened = openApp(app.localStorage);
  assert.deepEqual(notes(reopened), [NOTES, false]);
  await logSomething(reopened); // the website never asks, and keeps the notes through its own saves
  assert.deepEqual(JSON.parse(reopened.localStorage.getItem('fuel.v1')).mornings, NOTES);
});

test('only false turns the morning note off', () => {
  const app = openApp();
  const on = v => app.run(`(()=>{${v === undefined ? 'delete S.settings.morningNote' : 'S.settings.morningNote=' + v};return morningNoteOn()})()`);
  assert.deepEqual([on(undefined), on(true), on(false)], [true, true, false]);
});

test('saved data from before the morning note opens as it was, and its first save changes no value', async () => {
  const old = openApp();
  await logSomething(old);
  old.run('S.weights[today()] = 80; delete S.mornings; delete S.settings.morningNote; save()');
  const text = old.localStorage.getItem('fuel.v1'), was = JSON.parse(text);
  assert.ok(!('mornings' in was) && !('morningNote' in was.settings));

  const app = openApp(old.localStorage);
  assert.equal(app.localStorage.getItem('fuel.v1'), text, 'opening saves nothing');
  assert.deepEqual([...notes(app), app.run('morningNoteOn()')], [{}, true, true], 'no notes, and the note is asked');
  app.run('save()');
  const { saves, ...now } = JSON.parse(app.localStorage.getItem('fuel.v1')), { saves: _, ...before } = was;
  assert.deepEqual(now, { ...before, mornings: {}, settings: { ...before.settings, morningNote: true } });
});

test('morning notes and a note turned off survive a backup and a restore, and the file is still version 2', async () => {
  const app = openApp();
  await logSomething(app);
  withNotes(app, true);
  await backUp(app);
  const text = await app.shared.text(), file = JSON.parse(text);
  assert.deepEqual([file.version, file.mornings, file.settings.morningNote], [2, NOTES, false]);

  const other = openApp();
  await importFile(other, text);
  assert.deepEqual(notes(openApp(other.localStorage)), [NOTES, false], 'a note turned off stays off');
});

test('a backup from before the morning note still imports, with no notes and the note on', async () => {
  const old = openApp();
  await logSomething(old);
  await backUp(old);
  const file = JSON.parse(await old.shared.text());
  delete file.mornings; delete file.settings.morningNote;

  const app = openApp();
  await logSomething(app);
  withNotes(app, true);
  await importFile(app, JSON.stringify(file));
  assert.match(text(app, '#toast'), /Backup restored/);
  assert.deepEqual(notes(app), [{}, true]);
  assert.equal(app.run('morningNoteOn()'), true);
  await app.tap('undo');
  assert.deepEqual(notes(app), [NOTES, false], 'Undo brings this phone’s notes back');
});

test('a backup with a damaged morning note is refused whole', async () => {
  const app = openApp();
  withNotes(app);
  const read = change => app.run(`(()=>{const j=backupData();${change};return readData(JSON.stringify(j))})()`);
  assert.deepEqual(app.json('readData(JSON.stringify(backupData())).mornings'), NOTES);
  for (const change of ["j.mornings['2030-01-14'].rested=null", "j.mornings['2030-01-14'].rested=0", "j.mornings['2030-01-14'].rested=6",
    "j.mornings['2030-01-14'].rested=2.5", "j.mornings['2030-01-14'].ill='no'", "j.mornings['2030-01-14'].drinks=1", "delete j.mornings['2030-01-15'].at",
    "j.mornings['2030-01-15']=true", "j.mornings.soon={at:1}", 'j.mornings=[]', "j.settings.morningNote='off'"])
    assert.equal(read(change), null, change);
});

test('a backup file whose notes do not read back as the phone’s is not made', async () => {
  const app = openApp();
  await logSomething(app);
  withNotes(app);
  assert.notEqual(app.run('madeBackup()'), null);
  app.run("S.mornings['2030-01-14'].rested = 9");
  assert.equal(app.run('madeBackup()'), null);
});

test('morning notes alone count as own data: erase takes them and turns the note on, and Undo brings both back', async () => {
  const app = openApp();
  withNotes(app, true);
  assert.equal(app.run('hasData()'), true, 'snapshots are taken');
  assert.equal(app.run('hasOwn()'), true, 'a replace takes a safety copy first');
  await eraseAll(app);
  await replace(app);
  assert.deepEqual(notes(app), [{}, true]);
  assert.deepEqual(JSON.parse(app.localStorage.getItem('fuel.v1')).mornings, {});
  await app.tap('undo');
  assert.deepEqual(notes(openApp(app.localStorage)), [NOTES, false]);
});

test('a snapshot holds the morning notes, and restoring it brings them back', async () => {
  const db = memoryDb(), app = openApp(memoryStorage(), db);
  withNotes(app, true);
  await app.run('snapshot()');
  const [snap] = await app.run('snapList()');
  assert.deepEqual(JSON.parse(snap.data).mornings, NOTES);

  app.run("S.mornings = {}; S.settings.morningNote = true; S.weights['2030-01-15'] = 80; save()");
  await app.run(`restoreSnap(${JSON.stringify(snap)})`);
  await settle();
  await app.tap('repOk');
  await settle();
  assert.deepEqual(notes(app), [NOTES, false]);
});

test('the daily copy in iCloud Drive carries the morning notes and the switch', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  withNotes(app, true);
  app.arrives({});
  const copy = JSON.parse(phone.sent[0].text);
  assert.deepEqual([copy.version, copy.mornings, copy.settings.morningNote], [2, NOTES, false]);
});

test('an mTOR backup brought in as old data leaves this phone’s morning notes and switch', () => {
  const app = openApp();
  withNotes(app, true);
  const part = app.json('foodOf(readData(JSON.stringify({...backupData(), mornings: {}, settings: {...backupData().settings, morningNote: true}})))');
  assert.ok(!('mornings' in part) && !('settings' in part));
});

/* ---------- after lifting in the backup (docs/training-data.md, "After lifting") ---------- */
const FELT = { '0|0': { effort: 7, effortAt: 1894702500000, caffeine: false, caffeineAt: 1894702500000 },
  '0|1': { effortAt: 1894802500000, caffeine: true, caffeineAt: 1894802600000, from: { caffeine: 'w1' } } }; // the effort of 0|1 was taken back
const TIMES = { '0|0': { start: 1894700000000, end: 1894702400000, offset: 540 } };
async function lifted() {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  app.run(`Object.assign(blocks()['made-up-a'],${JSON.stringify({ felt: FELT, times: TIMES })});save()`);
  return app;
}
const kept = app => app.json(`(b=>({felt:b.felt||null,times:b.times}))(blocks()['made-up-a'])`);

test('a backup carries the answers after lifting and the clock difference, and the file is still version 2', async () => {
  const app = await lifted();
  await backUp(app);
  const text = await app.shared.text(), file = JSON.parse(text);
  assert.equal(file.version, 2);

  const other = openApp();
  await importFile(other, text);
  assert.deepEqual(kept(openApp(other.localStorage)), { felt: FELT, times: TIMES });
});

test('a backup from before the answers still imports, and Undo brings this phone’s answers back', async () => {
  const old = await lifted();
  await backUp(old);
  const file = JSON.parse(await old.shared.text());
  delete file.training.blocks['made-up-a'].felt;
  delete file.training.blocks['made-up-a'].times['0|0'].offset;

  const app = await lifted();
  await importFile(app, JSON.stringify(file));
  assert.match(text(app, '#toast'), /Backup restored/);
  const { offset, ...times } = TIMES['0|0'];
  assert.deepEqual(kept(app), { felt: null, times: { '0|0': times } });
  await app.tap('undo');
  assert.deepEqual(kept(app), { felt: FELT, times: TIMES });
});

test('erase takes the answers after lifting, and Undo brings them back', async () => {
  const app = await lifted();
  await eraseAll(app);
  await replace(app);
  assert.equal(app.run('S.training'), undefined);
  await app.tap('undo');
  assert.deepEqual(kept(app), { felt: FELT, times: TIMES });
});

test('a backup with a damaged answer after lifting or clock difference is refused whole', async () => {
  const app = await lifted();
  const read = change => app.run(`(()=>{const j=backupData(),b=j.training.blocks['made-up-a'],x=b.felt['0|0'];${change};return readData(JSON.stringify(j))})()`);
  assert.notEqual(read(''), null);
  for (const change of ['x.effort=null', 'x.effort=0', 'x.effort=11', 'x.effort=6.5', "x.effort='7'", 'x.caffeine=null', 'x.caffeine=0', "x.caffeine='no'",
    "x.effortAt='now'", 'x.from={effort:1}', "b.felt['0|0']=7", 'b.felt={soon:{}}', 'b.felt=[1]', "b.times['0|0'].offset='-300'"])
    assert.equal(read(change), null, change);
});

// docs/three-cells.md, "The two choices": Settings offers Load's colour and the card, each by name, under an example
test('Settings has a row of named swatches for Load\'s colour and for the card, under the three cells on the chosen card', () => {
  const app = openApp(undefined, undefined, undefined, undefined, { body() {} });
  const section = () => { app.run("ui.tab='settings';ui.sp=null;render()"); return app.screen().match(/<div class="sec" id="colours">([\s\S]*?)<\/div>\s*<div class="sec">/)[1]; };
  const row = (html, name) => [...html.match(new RegExp(`role="group" aria-label="${name}">(.*?)</div>`))[1].matchAll(/data-k="(\w+)" data-v="(\w+)" aria-pressed="(true|false)" aria-label="([^"]+)" style="--sw:var\(--([\w-]+)\)"/g)].map(m => m.slice(1));
  let html = section();
  assert.deepEqual(row(html, 'Load color'), [['loadColour', 'jade', 'false', 'Jade', 'load-jade'], ['loadColour', 'spring', 'false', 'Spring green', 'load-spring-green'],
    ['loadColour', 'grape', 'true', 'Grape', 'load-grape'], ['loadColour', 'sunny', 'false', 'Sunny', 'load-sunny'], ['loadColour', 'turquoise', 'false', 'Turquoise', 'load-turquoise']]);
  assert.deepEqual(row(html, 'Card color'), [['cardColour', 'night', 'true', 'Night blue', 'card-night-blue'], ['cardColour', 'soft', 'false', 'Soft light', 'card-soft-light'],
    ['cardColour', 'sunshine', 'false', 'Sunshine', 'card-sunshine'], ['cardColour', 'violet', 'false', 'Violet', 'violet']]);
  assert.match(html, /<div class="cell pickshow" data-card="night" role="img" aria-label="Example of Today’s scores: Load in Grape on Night blue">/);
  assert.ok(html.indexOf('pickshow') < html.indexOf('Load color') && html.indexOf('Load color') < html.indexOf('Card color'), 'the example, then the two rows');
  assert.doesNotMatch(html, /Save/); // it applies at once
  // a tap: the example and the names follow, and Sleep and Tor keep their colours
  app.run("A.pickColour({k:'loadColour',v:'sunny'});A.pickColour({k:'cardColour',v:'violet'})");
  html = section();
  assert.deepEqual([row(html, 'Load color').filter(x => x[2] === 'true'), row(html, 'Card color').filter(x => x[2] === 'true')].flat().map(x => x[3]), ['Sunny', 'Violet']);
  assert.match(html, /data-card="violet" role="img" aria-label="Example of Today’s scores: Load in Sunny on Violet"/);
  assert.match(html, /<b>Sunny<\/b>[\s\S]*<b>Violet<\/b>/);
  for (const token of ['sleep-blue', 'lime', 'load-sunny']) assert.match(html, new RegExp(`fill:var\\(--${token}\\)`), token);
  assert.doesNotMatch(html, /fill:var\(--load-grape\)/);
  // the website has no Today, so it has nothing to colour
  const web = openApp();
  web.run("ui.tab='settings';ui.sp=null;render()");
  assert.doesNotMatch(web.screen(), /id="colours"/);
});

// The switch of the morning note (docs/design/dec29-sleep-causes, "A switch"): Settings, under "You", on at first.
test('Settings has the "Morning note" switch under "You", on at first; turned off, the scores show at once and nothing asks', async () => {
  const { app, k } = await openNote('08:00');
  assert.match(app.screen(), /id="mnote"/);
  await app.tap('tab', { t: 'settings' });
  const row = () => app.screen().match(/<button class="row switch" data-a="morningNote" role="switch" aria-checked="(true|false)">.*?<\/button>/)[0];
  assert.match(words(app.screen()), /You Daily targets .* Profile .* Morning note Asks how you woke up before your scores show\. /);
  assert.match(row(), /aria-checked="true"/);
  assert.ok(app.screen().indexOf('data-a="morningNote"') < app.screen().indexOf('Data in'), 'under "You"');
  await app.tap('morningNote');
  assert.match(row(), /aria-checked="false"/);
  assert.match(words(row()), /Morning note Off\. Your scores show as mTOR opens\./);
  assert.equal(JSON.parse(app.localStorage.getItem('fuel.v1')).settings.morningNote, false);
  await app.tap('home');
  assert.doesNotMatch(app.screen(), /id="mnote"/);
  assert.match(words(app.screen()), /Sleep .* ATP .* Health today, against usual .* Last 7 days/);
  assert.equal(app.json(`S.mornings['${k}'] || null`), null, 'turning it off answers nothing');
  // on again the same morning, it asks
  await app.tap('tab', { t: 'settings' });
  await app.tap('morningNote');
  assert.equal(JSON.parse(app.localStorage.getItem('fuel.v1')).settings.morningNote, true);
  await app.tap('home');
  assert.match(app.screen(), /id="mnote"/);
});

test('the website has no Today, so its Settings has no switch for the note', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'settings' });
  assert.match(words(app.screen()), /You Daily targets /);
  assert.doesNotMatch(app.screen(), /morningNote|Morning note/);
});

test('an iCloud problem is the notice on Backup, and Try again looks again and sends the copy again', async () => {
  const phone = cloudPhone(), app = openCloud(phone);
  await logSomething(app);
  app.arrives({ problem: 'unreachable' });
  const screen = await backupScreen(app);
  assert.match(screen, /<div id="backline"><div class="fail"><span class="ft" id="leadp">Not copied to iCloud Drive\. iCloud cannot be reached\.[^<]*<\/span><button class="btn sm" data-a="cloudAgain">Try again<\/button>/);
  const checks = phone.checks, sent = phone.sent.length;
  await app.tap('cloudAgain');
  assert.equal(phone.checks, checks + 1);
  assert.equal(phone.sent.length, sent + 1);
  assert.ok(app.screen().includes('<p class="wait" id="leadp">Checking iCloud Drive…</p>'));
  app.arrives({ day: app.run('today()'), uploaded: app.run('today()') });
  assert.match(app.run("$('#backline').innerHTML"), /^<p id="leadp">Newest copy in iCloud Drive: /);

  // turned off: it only looks. What is found then sends the copy
  app.arrives({ problem: 'off' });
  const before = phone.sent.length;
  await app.tap('cloudAgain');
  assert.equal(phone.sent.length, before);
  app.arrives({});
  assert.equal(phone.sent.length, before + 1);
});

/* ---------- the level of body age ---------- */
const LEVEL = { vo2max: 44.12, day: '2030-06-16', whoopAge: 36.4 }; // made up
const levelOf = app => app.json('S.settings.ageLevel ?? null');
const saved = app => ({ ...LEVEL, set: app.run('today()') }); // with the day he typed it
const withLevel = () => {
  const app = openApp();
  app.context.window.fuelBodyAgeLevel(JSON.stringify({ ok: true, level: { ...LEVEL, more: 'x' } }));
  return app;
};

test('the level of body age is saved when the app answers with one, and only then', () => {
  const app = withLevel();
  assert.deepEqual(levelOf(app), saved(app), 'with the fields mTOR knows');
  assert.deepEqual(levelOf(openApp(app.localStorage)), saved(app), 'and it is there after a reload');
  for (const bad of ['', 'x', '{"ok":false}', '{"ok":true,"why":"outOfRange"}', '{"ok":true,"level":{"vo2max":0,"day":"2030-06-16","whoopAge":30}}',
    '{"ok":true,"level":{"vo2max":40,"day":"June","whoopAge":30}}', '{"ok":true,"level":{"vo2max":40,"day":"2030-06-16"}}']) {
    app.context.window.fuelBodyAgeLevel(bad);
    assert.deepEqual(levelOf(app), saved(app), bad);
  }
});

test('a backup holds the level of body age, and one from before it leaves the phone’s in place', async () => {
  const old = withLevel();
  await backUp(old);
  const file = await old.shared.text();
  assert.deepEqual(JSON.parse(file).settings.ageLevel, saved(old));
  const fresh = openApp();
  await importFile(fresh, file);
  assert.deepEqual(levelOf(fresh), saved(old));

  const before = JSON.parse(file); delete before.settings.ageLevel;
  await importFile(fresh, JSON.stringify(before));
  assert.deepEqual(levelOf(fresh), saved(old), 'a backup without one');
  const other = JSON.parse(file); other.settings.ageLevel.vo2max = 41;
  await importFile(fresh, JSON.stringify(other));
  assert.equal(levelOf(fresh).vo2max, 41, 'a backup with its own');

  for (const bad of [5, null, { vo2max: '44', day: '2030-06-16', whoopAge: 36 }, { vo2max: 44 }]) {
    const damaged = JSON.parse(file); damaged.settings.ageLevel = bad;
    assert.equal(fresh.run(`readData(${JSON.stringify(JSON.stringify(damaged))})`), null, JSON.stringify(bad));
  }
});

test('erase takes the level of body age, and Undo brings it back', async () => {
  const app = withLevel();
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('reset');
  await flush();
  await replace(app);
  assert.equal(levelOf(app), null);
  await app.tap('undo');
  assert.deepEqual(levelOf(app), saved(app));
});

test('the watch is not sent the level of body age', () => {
  const app = withLevel();
  assert.doesNotMatch(app.run('JSON.stringify(makePack())'), /ageLevel|44\.12/);
});
