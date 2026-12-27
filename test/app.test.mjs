// Runs the real scripts of the page (index.html and page/) in Node, with a stand-in for the parts of the browser it touches.
// No dependencies. Run: node --test test/app.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { onePage, scriptsOf } from './one-page.mjs';
import * as atp from '../apple/why-atp.mjs';
import { atpDays, bodyDay, bodyHalf, bodyMonth, bodyMoved, bodyReading, bodySleep, bodyWeek, bodyWorkout, emptyDay, habits, learningDay, liveRecord, nothingMoved, sleepDay } from './browser/made-up-body.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = onePage(read('index.html'), read); // the page with its styles and scripts in it
const scripts = scriptsOf(read('index.html'), read).map(({ file, code }) => new vm.Script(code, { filename: file }));
const markup = html.replace(/<script>[\s\S]*?<\/script>/g, '');
const flush = () => new Promise(done => setImmediate(done));

function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}

// Enough of IndexedDB for the safety copy and the kept originals. Tests that leave it out run a phone without one.
function memoryDb() {
  const dbs = new Map();
  return {
    dbs,
    open(name) {
      const rq = {};
      queueMicrotask(() => {
        const fresh = !dbs.has(name), stores = dbs.get(name) || new Map();
        dbs.set(name, stores);
        rq.result = {
          createObjectStore: store => stores.set(store, new Map()),
          close() {},
          transaction(store) {
            const all = stores.get(store), tx = {};
            tx.objectStore = () => ({
              getAll: () => ({ result: [...all.values()] }),
              put: v => { all.set(v.k, v); },
              delete: k => { all.delete(k); },
            });
            setImmediate(() => tx.oncomplete());
            return tx;
          },
        };
        if (fresh) rq.onupgradeneeded();
        rq.onsuccess();
      });
      return rq;
    },
  };
}

// Opens the app. Passing the same storage again is a reload on the same phone. Give fuelFiles for the iPhone app,
// where the data is in files on the phone, fuelWatch, where the watch's entries wait, and fuelHealth, which reads Apple Health,
// and fuelCloud, which keeps the daily copy in iCloud Drive.
function openApp(localStorage = memoryStorage(), indexedDB = undefined, fuelFiles = undefined, fuelWatch = undefined, fuelHealth = undefined, fuelCloud = undefined) {
  const listeners = {}, elements = new Map(), app = { localStorage, clipboard: '', shared: null, reading: null };
  const element = () => {
    const classes = new Set();
    return {
      innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
      classList: {
        add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
      setAttribute() {}, addEventListener() {}, focus() {}, select() {}, click() {}, scrollIntoView() {},
      querySelector: () => element(), // a chart looks up its own drawing
      appendChild() {}, remove() {}, // a download adds its link to the page and takes it off again
    };
  };
  // An #id is found only if the page or something the app rendered declares it, as in a browser.
  const shows = text => [markup, ...[...elements.values()].map(e => e.innerHTML)].some(s => s.includes(text));
  const find = sel => {
    const id = sel.startsWith('#') && sel.slice(1);
    if (id && !shows(`id="${id}"`)) return null;
    if (!elements.has(sel)) elements.set(sel, element());
    return elements.get(sel);
  };
  const context = vm.createContext({
    localStorage, Blob, File, TextDecoder, URL: { createObjectURL: () => 'blob:made-up' },
    ...(indexedDB && { indexedDB, IDBKeyRange: { bound: () => null } }),
    document: {
      hidden: false, body: element(), querySelector: find, querySelectorAll: () => [], createElement: element,
      addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    },
    window: { scrollTo() {}, ...(fuelFiles && { fuelFiles }), ...(fuelWatch && { fuelWatch }), ...(fuelHealth && { fuelHealth }), ...(fuelCloud && { fuelCloud }) },
    location: { protocol: 'file:' },
    navigator: {
      clipboard: { readText: async () => app.clipboard },
      canShare: () => true,
      share: async ({ files }) => { app.shared = files[0]; },
    },
    FileReader: class {
      readAsText(file) { app.reading = file.text().then(text => { this.result = text; return this.onload(); }); }
    },
    setTimeout: () => 0, clearTimeout() {}, // toasts and delayed snapshots are not under test
    setInterval: () => 0, // the midnight check is tested in the browser
  });
  for (const script of scripts) script.runInContext(context); // one by one, as in a browser

  app.context = context;
  app.run = code => vm.runInContext(code, context);
  app.json = code => JSON.parse(app.run(`JSON.stringify(${code})`));
  app.screen = () => find('#app').innerHTML;
  app.sheet = () => find('#sheet').innerHTML;
  app.bar = () => find('#bar').innerHTML;
  app.fire = (type, target) => listeners[type].forEach(fn => fn({ target }));
  app.tap = async (action, data = {}) => {
    assert.ok(shows(`data-a="${action}"`), `no "${action}" button on screen`);
    const el = { dataset: { a: action, ...data } };
    app.fire('click', { closest: () => el });
    await flush();
  };
  return app;
}

// The plus sheet has Paste a meal and Copy last day. On a day before today they are on Foods.
async function fromPlus(app, action) {
  if (!app.screen().includes(`data-a="${action}"`)) await app.run('A.navAdd()');
  await app.tap(action);
}
async function logByPaste(app, lines) {
  app.clipboard = lines;
  await fromPlus(app, 'paste');
  await app.tap('plOk');
}

const text = (app, sel) => app.run(`document.querySelector('${sel}').innerHTML`);
const replaceOff = app => /data-a="repOk" disabled/.test(text(app, '#repfoot'));

// Taps the button that replaces the data. There is no IndexedDB here, so a phone with data of its own backs up first.
async function replace(app) {
  if (replaceOff(app)) await app.tap('export');
  await app.tap('repOk');
}
// Picks a file on Import. Nothing is replaced until the sheet's button is tapped.
async function pickFile(app, contents) {
  app.fire('change', { id: 'imp', files: [new File([contents], 'fuel-backup.json')], dataset: {} });
  await app.reading;
  await flush();
}
async function importFile(app, contents) {
  await pickFile(app, contents);
  await replace(app);
}

// Back up now, on Settings, Backup, and back to Foods.
async function backUp(app) {
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('export');
  app.run("ui.tab='foods';ui.sp=null;render()");
}
// An entry is on Foods, inside its meal.
const openMealOf = (app, id) => app.run(`ui.tab='foods';ui.fv='today';ui.meal=entries(ui.date).find(e=>e.id===${JSON.stringify(id)}).slot;render()`);
async function editEntry(app, id) {
  openMealOf(app, id);
  await app.tap('editEntry', { id });
}

const todayTotals = app => app.json('sum(entries(today()))');
const rounded = t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 10) / 10]));

const LINES = [
  'Breakfast | Egg, whole | 100 g | 2 eggs', // saved ingredient: macros come from the library
  'Dinner | Chicken rice bbq | 400 g | kcal=547 p=73 c=28 f=13.5', // new food with its own macros
].join('\n');
const LINES_TOTAL = { kcal: 690, p: 85.6, c: 28.7, f: 23 };

test('the app starts on an empty phone and every tab renders', async () => {
  const app = openApp();
  assert.match(app.screen(), /kcal left/);
  await app.tap('tab', { t: 'foods' });
  assert.match(app.screen(), /kcal left/, 'Foods opens on the day');
  await app.tap('foodsView', { v: 'saved' });
  assert.match(app.screen(), /Oats, rolled, dry/);
  for (const [tab, heading] of [['progress', /<h1>Progress<\/h1>/], ['settings', /<h1>Settings<\/h1>/], ['foods', /kcal left/]]) {
    await app.tap('tab', { t: tab });
    assert.match(app.screen(), heading, `${tab} tab`);
  }
  for (const [p, heading] of [['week', 'Day by day'], ['weight', 'Weight'], ['food', 'Food'], ['lift', 'Training']]) {
    await app.tap('tab', { t: 'progress' });
    await app.tap('pgOpen', { p });
    assert.match(app.screen(), new RegExp(`<h1>${heading}</h1>`), `progress ${p}`);
    await app.tap('pgBack');
    assert.match(app.screen(), /<h1>Progress<\/h1>/, `back from ${p}`);
  }
});

test('pasted food is logged with the right totals and is still there after a reload', async () => {
  const app = openApp();
  app.clipboard = LINES;
  await fromPlus(app, 'paste');
  assert.match(app.sheet(), /Add 2 items · 690 kcal/);
  await app.tap('plOk');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);

  const reloaded = openApp(app.localStorage);
  assert.deepEqual(rounded(todayTotals(reloaded)), LINES_TOTAL);
  assert.ok(reloaded.json('S.foods').some(f => f.name === 'Chicken rice bbq'), 'the new food joins the ingredients');
  assert.match(reloaded.screen(), /Chicken rice bbq/);
});

test('a comma before three digits separates thousands, any other is a decimal comma', () => {
  const app = openApp();
  for (const [typed, value] of [['1,250', 1250], ['1,250.5', 1250.5], ['12,500', 12500], ['1,250,000', 1250000], ['80,5', 80.5], ['0,125', 0.125],
    ['1,25', 1.25], ['1,2500', 1.25], ['0.5', 0.5], ['', 0]]) assert.equal(app.run(`num('${typed}')`), value, typed);

  const [line] = app.json(`parseLog('lunch | Vitamin 1,000 stew | 1,250 g | kcal=1,250 p=80,5 c=0,125 f=12 | 1,250 g bowl', today())`);
  assert.deepEqual([line.name, line.g, line.kcal, line.p, line.c, line.amt], ['Vitamin 1,000 stew', 1250, 1250, 80.5, 0.125, '1,250 g bowl']);

  const health = app.json(`readHealth('2020-01-02 active=1,250 resting=1,890.5 weight=80,5 kg\\n2020-01-03,612,1890\\n2020-01-04 1,250 1,890')`);
  assert.deepEqual(health.map(o => [o.k, o.active, o.resting, o.kg]),
    [['2020-01-02', 1250, 1891, 80.5], ['2020-01-03', 612, 1890, undefined], ['2020-01-04', 1250, 1890, undefined]]);

  // commas used both for thousands and between the two bare numbers: refused, never guessed
  for (const line of ['2020-01-02 1,250,1,890', '2020-01-02 612,1,890', '2020-01-02 1890,1,250']) assert.deepEqual(app.json(`readHealth('${line}')`), [], line);
  assert.deepEqual(app.json(`readHealth('2020-01-02 1,250,1890')`).map(o => [o.active, o.resting]), [[1250, 1890]]);
});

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

test('a delete happens at once and Undo brings it back, until a newer change', async () => {
  const app = openApp();
  const meals = () => app.json('S.meals.map(m => m.name)');
  const before = meals(), [first, second] = app.json('S.meals.map(m => m.id)');

  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  await app.tap('seg', { s: 'meals' });
  await app.tap('editMeal', { id: first });
  await app.tap('mealDel');
  assert.equal(meals().length, before.length - 1);
  await app.tap('undo');
  assert.deepEqual(meals(), before);
  assert.deepEqual(openApp(app.localStorage).json('S.meals.map(m => m.name)'), before, 'the undo is saved');

  await app.tap('editMeal', { id: second });
  await app.tap('mealDel');
  app.run('S.targets.p = 200; save()'); // any later change
  app.run('A.undo()');
  assert.equal(meals().length, before.length - 1, 'an old undo must not wipe the newer change');
  assert.equal(app.run('S.targets.p'), 200);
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

const fill = (app, values) => { for (const [sel, v] of Object.entries(values)) app.run(`document.querySelector('${sel}').value = ${JSON.stringify(v)}`); };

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

test('editing an ingredient for future entries only can be undone', async () => {
  const app = openApp();
  const egg = () => app.json(`S.foods.find(f => f.name === 'Egg, whole')`);
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  await app.tap('editFood', { id: egg().id });
  assert.match(app.sheet(), /Values below are per \(g\)/);
  fill(app, { '#fn': 'Egg, whole', '#fper': '100', '#fk': '150', '#fp': '12', '#fc': '1', '#ff': '10', '#fsl': '', '#fsg': '', '#fpast': '0' });
  await app.tap('foodOk');
  assert.equal(egg().kcal, 150);
  await app.tap('undo');
  assert.equal(egg().kcal, 143);
});

test('renaming a food keeps the logged calories and macros, and new numbers still follow Past logs', async () => {
  const app = openApp();
  await logByPaste(app, 'Lunch | Test bowl | 100 g | kcal=300 p=20 c=30 f=10');
  // a made-up stew of 165 kcal per 100 g, with more decimals than Save keeps, eaten twice as 600 and 900 kcal
  app.run(`S.foods.push({ id: 'stew', name: 'Test stew', kcal: 165, p: 10.25, c: 5, f: 2, src: 'manual' });
    day(today()).entries.push(...[[600, 'Lunch'], [900, 'Dinner']].map(([kcal, slot]) =>
      ({ id: 'e' + kcal, slot, foodId: 'stew', name: 'Test stew', g: 300, kcal, p: 30, c: 15, f: 6, from: 'w' + kcal })));
    S.foods.find(f => f.name === 'Test bowl').kcal = 165;`);
  const logged = () => app.json('entries(today())');
  const records = () => app.json('healthRecords(today()).filter(r => r.kind === "food")');
  const noName = list => list.map(({ name, ...rest }) => rest);
  const edit = async (from, to, past = '1') => {
    const f = app.json(`S.foods.find(f => f.name === ${JSON.stringify(from)})`);
    app.run("ui.tab='foods';ui.fv='saved';ui.meal=null;render()");
    await app.tap('editFood', { id: f.id });
    fill(app, { '#fn': to.name || from, '#fper': '100', '#fk': String(to.kcal ?? f.kcal), '#fp': String(to.p ?? f.p),
      '#fc': String(f.c), '#ff': String(f.f), '#fsl': '', '#fsg': '', '#fpast': past });
    await app.tap('foodOk');
  };
  const before = logged(), sent = records();

  await edit('Test bowl', { name: 'Test bowl, large' });
  await edit('Test stew', { name: 'Test goulash' });
  assert.deepEqual(logged().map(e => e.name), ['Test bowl, large', 'Test goulash', 'Test goulash']);
  assert.deepEqual(noName(logged()), noName(before), 'calories, macros, amounts and the watch link stay');
  assert.deepEqual(noName(records()), noName(sent), 'Apple Health gets the same numbers');
  assert.equal(app.json(`S.foods.find(f => f.id === 'stew').p`), 10.25);
  await app.tap('undo');
  assert.deepEqual(logged().map(e => e.name), ['Test bowl, large', 'Test stew', 'Test stew']);

  await edit('Test stew', { name: 'Test goulash' }, '0');
  assert.equal(logged()[1].name, 'Test stew', 'Future entries only leaves past entries alone');

  const renamed = logged();
  await edit('Test goulash', { kcal: 200 }, '0');
  assert.deepEqual(logged(), renamed);
  await edit('Test goulash', { p: 12 });
  assert.deepEqual(logged().slice(1).map(e => [e.name, e.kcal, e.p]), [['Test goulash', 600, 36], ['Test goulash', 600, 36]]);
  await app.tap('undo');
  assert.deepEqual(logged(), renamed);
});

test('undo closes a sheet that still holds the old data', async () => {
  const app = openApp();
  await logByPaste(app, LINES);
  const [first, second] = app.json('entries(today()).map(e => e.id)');
  await editEntry(app, first);
  fill(app, { '#eg': '150', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk');
  await editEntry(app, second);
  await app.tap('undo');
  assert.equal(app.sheet(), '', 'saving from that sheet would have been lost');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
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

const fillUp = storage => { // every write fails until the returned function is called
  const real = storage.setItem;
  storage.setItem = () => { throw new Error('full'); };
  return () => { storage.setItem = real; };
};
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

const DAMAGED = '{"v":1,"foods":[{"name":"Made up';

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

const settle = async () => { for (let i = 0; i < 8; i++) await flush(); };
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

const putSnap = (app, k, t, data = '{}') => app.run(`snapPut(${JSON.stringify({ k, t, why: '', days: 1, data })})`);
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

// A damaged phone that has a snapshot of one logged lunch from before the damage.
async function damagedWithSnapshot() {
  const db = memoryDb(), storage = memoryStorage(), before = openApp();
  await logByPaste(before, LINES);
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage, db);
  await putSnap(app, 'auto-2020-01-01', 1, JSON.stringify(before.json('S')));
  return { app, db, storage };
}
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

test('an empty past week leads to a day in that week, not to today', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  app.run('ui.week = addDays(monday(today()), -28); render()');
  assert.match(app.screen(), new RegExp(`data-a="goDay" data-k="${app.run('ui.week')}"`));
  assert.doesNotMatch(app.screen(), /data-a="logNow"/);
});

const BAD_FILE = /This file cannot be used\. Nothing was changed\./;
const ROWS = ['Food days', 'Food entries', 'Weigh-ins', 'Foods', 'Saved meals', 'Health days', 'Body days'];
// The two columns of counts on the open sheet, as { row: [on this phone, after] }.
const counts = app => Object.fromEntries([...app.sheet().matchAll(/<tr><th scope="row">(.*?)<\/th><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
  .map(([, row, now, after]) => [row, [+now, +after]]));
const BEFORE_AND_AFTER_ERASE = {
  'Food days': [1, 0], 'Food entries': [2, 0], 'Weigh-ins': [1, 0], Foods: [16, 15], 'Saved meals': [4, 4], 'Health days': [1, 0], 'Body days': [1, 0],
};
async function usedPhone() {
  const app = openApp();
  await logByPaste(app, LINES);
  app.clipboard = '2020-01-02 active=612 resting=1890 weight=180 lb fat=20';
  await fromPlus(app, 'paste');
  return app;
}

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

test('markup already in an id or the unit on this phone is written as text', async () => {
  const app = await usedPhone();
  const bad = '"><img src=x>';
  app.run(`entries(today())[0].id = ${JSON.stringify(bad)}; S.foods[0].id = ${JSON.stringify(bad)}; S.meals[0].id = ${JSON.stringify(bad)}; S.settings.unit = ${JSON.stringify(bad)}; save()`);
  for (const [tab, seg] of [['today'], ['foods', 'foods'], ['foods', 'meals'], ['progress'], ['settings']]) {
    await app.tap('tab', { t: tab });
    if (seg) { await app.tap('foodsView', { v: 'saved' }); await app.tap('seg', { s: seg }); }
    assert.doesNotMatch(app.screen(), /<img/, `${tab} ${seg || ''}`);
  }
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

test('nothing of the old look is left, and no font comes from another site', () => {
  for (const [file, text] of [['the page', html], ...['manifest.webmanifest', 'sw.js'].map(f => [f, read(f)])]) {
    assert.doesNotMatch(text, /D6F25F|0B0C0A|10120A|214,\s*242,\s*95|Instrument|JetBrains|googleapis|gstatic/i, file);
  }
});

test('the app carries the tokens in docs/look.md, and only they hold colours', () => {
  const tokens = text => Object.fromEntries([...text.matchAll(/(--[a-z-]+):([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
  const wanted = tokens(read('docs/look.md').split('```css')[1].split('```')[0].split('.btn')[0]);
  const root = html.match(/:root\{[\s\S]*?\n\}/)[0];
  const got = tokens(root);
  assert.ok(Object.keys(wanted).length > 20);
  for (const [name, value] of Object.entries(wanted)) assert.equal(got[name], value, name);
  const rest = html.replace(root, '').replace(/<meta name="theme-color"[^>]*>/, '');
  assert.deepEqual(rest.match(/#[0-9a-fA-F]{6}\b|rgba?\(/g), null);
});

test('every font the app uses is cached for offline use and has its licence', () => {
  const fonts = [...html.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map(m => m[1]);
  assert.equal(fonts.length, 4);
  const sw = read('sw.js');
  for (const f of fonts) assert.ok(sw.includes(`'${f}'`), `${f} is not in sw.js`);
  for (const family of ['bricolage-grotesque', 'dm-sans', 'dm-mono']) { // DM Mono: the watch app builds from fonts/
    assert.match(read(`fonts/LICENSE-${family}.txt`), /SIL Open Font License/i);
    assert.ok(sw.includes(`'fonts/LICENSE-${family}.txt'`));
  }
});

// The entry's row on Foods, with its meal opened.
const rowFor = (app, name) => {
  openMealOf(app, app.run(`entries(ui.date).find(e=>e.name===${JSON.stringify(name)}).id`));
  return app.screen().split('<button').find(b => b.includes('data-a="editEntry"') && b.includes(name));
};

test('a logged entry is marked generic or estimate only when its numbers come from that food', async () => {
  const app = openApp();
  await logByPaste(app, [
    'Breakfast | Egg, whole | 100 g', // the built-in food's own numbers
    'Lunch | Arugula | 100 g | kcal=80 p=9 c=4 f=3', // a built-in food, but the pasted numbers are kept
    'Dinner | Chicken rice bbq | 370 g | kcal=547 p=73 c=28 f=13.5', // a new estimate, rounded per 100 g
  ].join('\n'));
  assert.match(rowFor(app, 'Egg, whole'), />generic</);
  assert.doesNotMatch(rowFor(app, 'Arugula'), />generic</);
  assert.match(rowFor(app, 'Chicken rice bbq'), />estimate</);
});

test('Saved foods marks the generic ones only when some are not, and one Add opens the three ways to add', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'foods' });
  await app.tap('foodsView', { v: 'saved' });
  assert.match(app.screen(), /(\d+) of \1 ingredients use generic or estimated macros\./);
  assert.doesNotMatch(app.screen(), /class="chip sun"/);
  app.run("S.foods.push({...S.foods[0],id:'mine',name:'Made-up jam',src:'user'});render()");
  assert.match(app.screen(), /class="chip sun">generic</);
  for (const gen of [false, true]) {
    app.run(`ui.gen=${gen};render()`);
    assert.equal(app.screen().match(/data-a="addSaved">Add</g).length, 1);
    assert.doesNotMatch(app.screen(), /data-a="(newFood|newRecipe|usdaLib)"/);
  }
  await app.tap('addSaved');
  assert.deepEqual([...app.sheet().matchAll(/class="row" data-a="(\w+)"/g)].map(m => m[1]), ['newFood', 'newRecipe', 'usdaLib']);
});

test('a sheet ends with its full-width Save, below Delete and Paste from Health', async () => {
  const app = openApp();
  await logByPaste(app, 'Breakfast | Egg, whole | 100 g');
  app.run(`S.weights[today()]=80`);
  const sheets = {
    entryOk: 'openEntry(entries(today())[0].id)',
    foodOk: 'openFood(S.foods[0])',
    mealOk: 'openMeal(S.meals[0])',
    recipeOk: `openRecipe(null)`,
    saveW: 'openWeigh(today())',
  };
  for (const [save, open] of Object.entries(sheets)) {
    app.run(open);
    const buttons = app.sheet().match(/<button[^>]*>/g);
    assert.match(buttons.at(-1), new RegExp(`class="btn pri full" data-a="${save}"`), save);
    assert.doesNotMatch(app.sheet(), /class="btns"/, `${save}: no button shares a row`);
  }
});

test('the meters and the week bars turn coral from the first gram or kcal past the target', async () => {
  const app = openApp();
  app.run(`S.targets.kcal=1000; S.targets.p=100`);
  await logByPaste(app, 'Lunch | Test stew | 300 g | kcal=1030 p=103 c=1 f=1'); // 3% over
  assert.match(app.screen(), /class="over"/, 'protein meter');
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  assert.match(app.screen(), /class="past"/, 'week bar');
});

test('every file the service worker caches for offline use exists', () => {
  const sw = read('sw.js');
  new vm.Script(sw, { filename: 'sw.js' }); // syntax
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\]/);
  assert.ok(shell, 'sw.js should declare SHELL');
  const files = [...shell[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  assert.ok(files.includes('index.html'));
  for (const f of readdirSync(new URL('../page/', import.meta.url))) assert.ok(files.includes('page/' + f), `page/${f} is not in sw.js`);
  // one missing file makes the whole service worker install fail
  for (const f of files) assert.ok(existsSync(new URL('../' + f, import.meta.url)), `${f} is missing`);
  JSON.parse(read('manifest.webmanifest'));
});

test('a kept version is fetched whole and never renewed one file at a time', async () => {
  const on = {}, kept = [], sent = [], served = 'kept';
  const cache = { addAll: async list => { kept.push(...list); }, match: async req => (req.url.endsWith('/kept.js') ? served : undefined), put: async req => { kept.push(req); } };
  vm.runInNewContext(read('sw.js'), {
    self: { addEventListener: (type, fn) => { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [] }, URL, location: { origin: 'https://made-up.example.test' },
    Request: class { constructor(url, options) { Object.assign(this, { url, ...options }); } },
    fetch: async req => { sent.push(req.url); return { ok: true, clone() {} }; },
  });
  let done;
  on.install({ waitUntil: p => { done = p; } });
  await done;
  assert.ok(kept.length > 20 && kept.every(r => r.cache === 'reload'), 'the browser\u2019s own cache may hold a file of the version before');
  const ask = async name => { let answer; on.fetch({ request: { method: 'GET', url: 'https://made-up.example.test/page/' + name }, respondWith: p => { answer = p; } }); return answer; };
  assert.equal(await ask('kept.js'), served);
  assert.deepEqual(sent, []);
  await ask('new.js');
  assert.deepEqual(sent, ['https://made-up.example.test/page/new.js']);
});

test('index.html loads every file in page/ once, data.js first and app.js last, and none is very long', () => {
  const page = read('index.html');
  const loaded = [...page.matchAll(/(?:href|src)="page\/([\w-]+\.(?:css|js))"/g)].map(m => m[1]);
  assert.deepEqual([...loaded].sort(), readdirSync(new URL('../page/', import.meta.url)).sort());
  assert.deepEqual([loaded.find(f => f.endsWith('.js')), loaded.at(-1)], ['data.js', 'app.js']);
  for (const f of loaded) {
    assert.ok(read('page/' + f).split('\n').length <= 1500, `page/${f} is over 1,500 lines`);
    if (f.endsWith('.js')) assert.match(read('page/' + f), /^'use strict';\n/, `page/${f}`);
  }
  // Only the version is written in the page itself, where publishing fills it in.
  assert.deepEqual([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim().split(/\n+/)),
    [["'use strict';", "const BUILD={version:'',published:''};"]]);
});

test('no tap is defined in two files', () => {
  const names = scriptsOf(read('index.html'), read).flatMap(({ code }) => {
    const taps = code.split('\nObject.assign(A,{\n')[1];
    return taps ? [...taps.split('\n});')[0].matchAll(/^  (?:async )?(\w+)\(.*\{/gm)].map(m => m[1]) : [];
  });
  assert.equal(names.length, openApp().run('Object.keys(A).length'));
  assert.equal(new Set(names).size, names.length);
});

// Training: two made-up programs. Slot 1 of day 1 holds a different exercise in each.
const PROGRAM_A = read('test/browser/made-up-program.json'), PROGRAM_B = read('test/browser/made-up-program-2.json');
const BAD_PROGRAM = /This is not a training program file\. Nothing was changed\./;

async function loadProgram(app, contents) {
  app.fire('change', { id: 'progfile', files: [new File([contents], 'program.json')], dataset: {} });
  await app.reading;
  await flush();
}
const training = app => app.json('S.training || null');
const aSet = (block, exercise, name) => ({ block, cycle: 0, day: 0, slot: 0, set: 0, exercise, name, weight: 20, reps: 9, done: true, date: '2020-01-02', at: 1 });
const logSets = app => app.run(`S.training.blocks['made-up-a'].sets.push(${JSON.stringify(aSet('made-up-a', 'wobble-press', 'Wobble press'))});
  S.training.blocks['made-up-b'].sets.push(${JSON.stringify(aSet('made-up-b', 'stair-hop', 'Stair hop'))}); save()`);
const setNames = app => Object.values(training(app).blocks).map(b => b.sets.map(s => s.name));
async function withTwoBlocks() {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  await loadProgram(app, PROGRAM_B);
  logSets(app);
  return app;
}
async function eraseAll(app) {
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('reset');
  await flush();
}

test('the app ships with no training program', () => {
  const app = openApp();
  assert.equal(training(app), null);
});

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

// The clock of one opened app, set by the test. `at` is local time.
function setClock(app, at) {
  app.run(`(() => { const Real = globalThis.RealDate || (globalThis.RealDate = Date), now = new Real('${at}').getTime();
    globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }; })()`);
}
const onTrain = async app => { await app.tap('tab', { t: 'train' }); return app.screen(); };
// Train: the line under the day's name, and the set to do now in the open exercise.
const shown = html => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); // the words on screen
const under = screen => screen.match(/id="trsub">(.*?)<\/p>/)[1];
const upNext = screen => {
  const m = screen.match(/<h2>([^<]*)<\/h2><button class="btn round" data-a="trSheet"[\s\S]*?<b>Set (\d+), now<\/b>/);
  return m && `${m[1]}, set ${m[2]} of ${screen.match(/data-a="trTick"/g).length}`;
};
// Behind the three dots: of an exercise, and of the day.
async function onExercise(app, s, action, data = {}) {
  if (!app.screen().includes(`data-a="trSheet" data-s="${s}"`)) await app.tap('trOpenEx', { s });
  await app.tap('trSheet', { s });
  if (action === 'trMove') await app.tap('trPanel', { p: 'move' });
  await app.tap(action, { s, ...data });
}
async function focusOn(app) {
  await app.tap('trDaySheet');
  await app.tap('focusOn');
}
const loads = (app, block) => training(app).blocks[block].sets.map(x => [x.cycle, x.day, x.slot, x.set, x.done, x.date]);

test('sets ticked before and after midnight keep the day the workout began', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; S.training.blocks['made-up-b'].sets = []; save()`);
  setClock(app, '2030-01-15T23:58:00');
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  setClock(app, '2030-01-16T00:05:00');
  await app.tap('trTick', { s: '0', i: '1' });
  assert.deepEqual(loads(app, 'made-up-a'), [[0, 0, 0, 0, true, '2030-01-15'], [0, 0, 0, 1, true, '2030-01-15']]);
  const { sets, times } = training(app).blocks['made-up-a'];
  assert.deepEqual(times['0|0'], { start: sets[0].at, end: sets[1].at });
  assert.equal(sets[1].at - sets[0].at, 7 * 60 * 1000, 'each set keeps the moment it was ticked');

  // with every tick taken back, the next one starts the workout again
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '1' });
  assert.deepEqual(training(app).blocks['made-up-a'].times, {});
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(training(app).blocks['made-up-a'].sets[0].date, '2030-01-16');
});

test('Train opens on the next unfinished day, after the furthest one trained', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; save()`);
  const heading = async () => (await onTrain(app)).match(/<h1>(.*?)<\/h1>/)[1];
  assert.equal(await heading(), 'Kitchen day');
  app.run(`const b = S.training.blocks['made-up-a'];
    b.sets = [0, 1].map(i => ({ block: 'made-up-a', cycle: 0, day: 1, slot: 0, set: i, exercise: 'sofa-lift', name: 'Sofa lift', weight: null, reps: 9, done: true, date: '2030-01-15' }))`);
  const cycleShown = async () => { await onTrain(app); await app.tap('trDaySheet'); return app.sheet(); };
  assert.match(await cycleShown(), /Cycle 2 of 3/, 'the day before it was left out, and does not pull the screen back');
  assert.equal(await heading(), 'Kitchen day');
  app.run(`b.program.cycles.forEach((c, i) => b.program.plans[c.plan].forEach((d, j) => d.slots.forEach((x, s) => { b.skips[i + '|' + j + '|' + s] = true; })))`);
  assert.match(await cycleShown(), /Cycle 3 of 3/, 'with everything done or skipped, the last day shows');
});

const lead = screen => screen.match(/<p id="leadp">(.*?)<\/p>/)[1];
const freshBlockA = app => app.run(`S.training.blocks['made-up-a'].sets = []; S.training.blocks['made-up-b'].sets = []; save()`);

test('sets logged for an exercise the program no longer has in that slot stay under their own name', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  app.fire('input', { id: '', value: '95', dataset: { tw: 'weight', s: '0', i: '0' } });
  await app.tap('trTick', { s: '0', i: '0' });
  const before = training(app).blocks['made-up-a'].sets[0];

  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots.shift(); // the teapot row moves up into the wobble press's slot
  await loadProgram(app, JSON.stringify(changed));
  const screen = await onTrain(app);
  assert.deepEqual([upNext(screen), under(screen)], ['Teapot row, set 1 of 2', '0 of 2 sets done']);
  assert.doesNotMatch(screen, /aria-pressed="true" aria-label="Teapot row/);
  assert.match(shown(screen), /Logged before the plan changed .*These sets keep their old name\. Wobble press 95 lb/);

  await app.tap('trTick', { s: '0', i: '0' });
  const { sets } = training(app).blocks['made-up-a'];
  assert.deepEqual(sets[0], before, 'the older record is left as it was');
  assert.deepEqual([sets[1].exercise, sets[1].name, sets[1].done], ['teapot-row', 'Teapot row', true]);
});

test('a day resumed days later dates the new sets that day, and keeps the workout’s times', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  setClock(app, '2030-01-14T18:00:00');
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  const monday = block().times['0|0'];

  setClock(app, '2030-01-17T18:00:00');
  await app.tap('trTick', { s: '0', i: '1' });
  setClock(app, '2030-01-17T18:05:00');
  await app.tap('trTick', { s: '0', i: '2' });
  assert.deepEqual(block().sets.map(x => x.date), ['2030-01-14', '2030-01-17', '2030-01-17']);
  assert.deepEqual(block().times['0|0'], monday);

  setClock(app, '2030-01-30T09:00:00'); // a tick corrected long afterwards
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(block().sets[0].date, '2030-01-30');
  assert.deepEqual(block().times['0|0'], monday);
});

test('in a superset the next set is the partner’s, the one with fewer done', async () => {
  const paired = JSON.parse(PROGRAM_A);
  paired.plans.usual[0].slots[0].superset = 'pair'; // the teapot row already carries it
  const app = openApp();
  await loadProgram(app, JSON.stringify(paired));
  assert.equal(upNext(await onTrain(app)), 'Wobble press, set 1 of 3');
  for (const [s, i, next] of [['0', '0', 'Teapot row, set 1 of 2'], ['1', '0', 'Wobble press, set 2 of 3'],
    ['0', '1', 'Teapot row, set 2 of 2'], ['1', '1', 'Wobble press, set 3 of 3']]) {
    await app.tap('trTick', { s, i });
    assert.equal(upNext(app.screen()), next, `after slot ${s} set ${i}`);
  }
});

test('planned sets can be removed down to one, and the day is done against what remains', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '1' });
  await onExercise(app, '0', 'trRemove');
  await onExercise(app, '1', 'trSkip');
  assert.match(shown(app.screen()), /Kitchen day is done\. 2 sets logged/);
  await onExercise(app, '0', 'trRemove'); // a ticked planned set goes too, and Undo brings it back
  assert.deepEqual([block().cuts, block().sets.length], [{ '0|0|0': 2 }, 1]);
  await app.tap('undo');
  assert.deepEqual([block().cuts, block().sets.length], [{ '0|0|0': 1 }, 2]);
  await onExercise(app, '0', 'trAdd');
  assert.deepEqual(block().cuts, {});
  assert.equal(upNext(app.screen()), 'Wobble press, set 3 of 3');
});

test('a removed set stays with its exercise, so one that a changed program moves into the slot shows all its sets', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await onExercise(app, '0', 'trRemove');
  await onExercise(app, '0', 'trRemove'); // one of the wobble press's three planned sets is left

  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots.shift(); // the two-set teapot row moves up into its slot
  await loadProgram(app, JSON.stringify(changed));
  assert.equal(upNext(await onTrain(app)), 'Teapot row, set 1 of 2');
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(upNext(app.screen()), 'Teapot row, set 2 of 2');
  await onExercise(app, '0', 'trAdd'); // an added set is a third one, and the old cut is not spent on it
  assert.deepEqual([block().cuts, block().cutFor], [{ '0|0|0': 2 }, { '0|0|0': 'wobble-press' }]);

  await loadProgram(app, PROGRAM_A);
  assert.equal(upNext(await onTrain(app)), 'Wobble press, set 1 of 1', 'the cut is still the wobble press’s');
});

test('a set removed before cuts named their exercise is tied to the one in its slot when the app opens', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  app.run(`const b = S.training.blocks['made-up-a']; b.cuts = { '0|0|0': 2, '7|0|0': 1 }; delete b.cutFor; save()`);
  const again = openApp(app.localStorage);
  const b = training(again).blocks['made-up-a'];
  assert.deepEqual([b.cuts, b.cutFor], [{ '0|0|0': 2 }, { '0|0|0': 'wobble-press' }], 'a cut for no slot goes');
  assert.equal(upNext(await onTrain(again)), 'Wobble press, set 1 of 1');
});

test('a swap takes the slot’s sets with it, counts warm-ups as typed for the old exercise, and Undo returns all of it', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  app.run(`Object.assign(S.training.blocks['made-up-a'], { cuts: { '0|0|0': 1 }, cutFor: { '0|0|0': 'wobble-press' }, warmTicks: { '0|0|0': [true] }, warmCounts: { '0|0|0': 2 } }); save()`);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '1', i: '0' });
  const before = block();
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  const b = block();
  assert.deepEqual([b.swaps, b.cuts, b.cutFor, b.warmTicks, b.warmCounts], [{ '0|0|0': 'alt:mop-twirl' }, {}, {}, {}, {}]);
  assert.deepEqual(b.sets.map(x => x.name), ['Teapot row'], 'the other slot keeps its set');
  assert.deepEqual(b.times, before.times, 'a set is still ticked, so the workout keeps its times');
  await app.tap('undo');
  assert.deepEqual(block(), before);

  await app.tap('trTick', { s: '1', i: '0' }); // now the swapped slot holds the only tick
  const only = block();
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  assert.deepEqual(block().times, {}, 'no set is ticked, so the day has no workout time');
  await app.tap('undo');
  assert.deepEqual(block(), only);
});

test('a superset moves as one, even when its slots are apart in the program', async () => {
  const p = JSON.parse(PROGRAM_A);
  const [press, row] = p.plans.usual[0].slots;
  p.plans.usual[0].slots = [row, { ...press, superset: undefined }, { ...row, exercise: 'sofa-lift' }]; // row and sofa lift share "pair"
  const app = openApp();
  await loadProgram(app, JSON.stringify(p));
  const block = () => training(app).blocks['made-up-a'];
  const shown = () => app.json('trSlots(blocks()[ui.tr.b], ui.tr.c, ui.tr.d).map(q => q.s)');
  await onTrain(app);
  assert.deepEqual(shown(), [0, 2, 1]);
  await onExercise(app, '0', 'trMove', { n: '1' });
  assert.deepEqual([block().order, shown()], [{ '0|0': [1, 0, 2] }, [1, 0, 2]]);
  await onExercise(app, '2', 'trMove', { n: '-1' }); // either of the pair names it
  assert.deepEqual([block().order, shown()], [{}, [0, 2, 1]]);
  await app.tap('undo');
  assert.deepEqual(shown(), [1, 0, 2]);
});

test('a swapped-out exercise stays with its own slot, so no other slot can take it', async () => {
  const p = JSON.parse(PROGRAM_A);
  p.exercises['pan-flip'] = { name: 'Pan flip', muscles: ['Imaginary'] };
  p.exercises['shelf-reach'] = { name: 'Shelf reach', muscles: ['Imaginary'] };
  p.plans.usual[0].slots[1] = { exercise: 'pan-flip', sets: 2, reps: '13', rule: 'steady' };
  const app = openApp();
  await loadProgram(app, JSON.stringify(p));
  const offered = () => [...app.sheet().matchAll(/data-a="trSwapTo" data-id="([^"]+)"/g)].map(m => m[1]);
  await onTrain(app);
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  await onExercise(app, '1', 'trSwap');
  assert.deepEqual(offered(), ['shelf-reach'], 'not Wobble press, which Use original can bring back to slot 1');
  await onExercise(app, '0', 'trOriginal');
  assert.deepEqual(training(app).blocks['made-up-a'].swaps, {});
});

// Targets: which sets count as the last time, and what each rule asks for. Loads are in the program's unit.
async function withLogs(sets, { program = JSON.parse(PROGRAM_A), swaps = {} } = {}) {
  const app = openApp();
  delete program.history;
  program.cycles = [0, 1, 2].map(() => ({ plan: 'usual' }));
  await loadProgram(app, JSON.stringify(program));
  const records = sets.map(([cycle, day, slot, exercise, lb, reps, set = 0, done = true]) =>
    ({ block: 'made-up-a', cycle, day, slot, set, exercise, name: exercise, weight: Math.round(lb * 453.59237) / 1000, reps, done, date: null }));
  app.run(`Object.assign(S.training.blocks['made-up-a'], ${JSON.stringify({ sets: records, swaps })})`);
  return app;
}
const look = (app, c, d, s) => app.json(`(()=>{const b=S.training.blocks['made-up-a'];ui.tr={b:'made-up-a',c:${c},d:${d}};
  const{last,t}=trLook(b,trSlot(b,${c},${d},${s}));return{last:last&&last.sets.map(x=>[x.load,x.reps]),kind:t.kind,fill:t.fill}})()`);

test('the programmed exercise looks back to the same day, past a cycle without it', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 9], [1, 1, 0, 'wobble-press', 99, 9]]);
  assert.deepEqual(look(app, 2, 0, 0), { last: [[40, 9]], kind: 'more', fill: [40] });
});

test('a swapped exercise looks at other days too, this cycle first, and takes the lowest slot there', async () => {
  const swaps = { '2|0|1': 'sofa-lift' };
  const app = await withLogs([[1, 0, 1, 'sofa-lift', 10, 9], [2, 1, 0, 'sofa-lift', 20, 9]], { swaps });
  assert.deepEqual(look(app, 2, 0, 1).last, [[20, 9]]);
  const program = JSON.parse(PROGRAM_A);
  program.plans.usual[1].slots.push({ ...program.plans.usual[1].slots[0] });
  const two = await withLogs([[1, 1, 1, 'sofa-lift', 77, 9], [1, 1, 0, 'sofa-lift', 33, 9]], { program, swaps });
  assert.deepEqual(look(two, 2, 0, 1).last, [[33, 9]], 'not slot 1 just because the slot on screen is slot 1');
});

test('a set left blank between two logged ones keeps its place, and a target past the last set repeats it', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 50, 11, 2]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [null, null], [50, 11]], kind: 'up', fill: [45, 55, 55] });
  assert.equal(app.run("trFill({fill:[45,55]},4)"), 55);
});

test('a rule with no load step asks for reps, and at the top for something harder', async () => {
  const below = await withLogs([[0, 0, 1, 'teapot-row', 30, 9]]);
  assert.equal(look(below, 1, 0, 1).kind, 'reps');
  const program = JSON.parse(PROGRAM_A);
  Object.assign(program.plans.usual[0].slots[1], { repsLow: 10, repsHigh: 13 });
  const top = await withLogs([[0, 0, 1, 'teapot-row', 30, 13]], { program });
  assert.deepEqual(look(top, 1, 0, 1), { last: [[30, 13]], kind: 'harder' });
});

test('a ticked set with blank reps has not reached the top, so the weight stays', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 40, null, 1]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [40, null]], kind: 'more', fill: [40, 40] });
});

test('a set that was filled but never ticked is not part of the last time', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 65, null, 1, false], [0, 0, 0, 'wobble-press', 40, 11, 2]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [null, null], [40, 11]], kind: 'up', fill: [45, 45, 45] });
});

test('a tick takes the reps the target names, and last time’s only when it names none', async () => {
  const ticked = async (rule, sets, extra = {}) => {
    const program = JSON.parse(PROGRAM_A);
    program.rules.flat = { kind: 'fixed-reps', text: 'Add to the heaviest.' };
    Object.assign(program.plans.usual[0].slots[0], { rule }, extra);
    const app = await withLogs(sets, { program });
    app.run("ui.tr={b:'made-up-a',c:1,d:0};trFillSet(0,0)");
    return app.json("S.training.blocks['made-up-a'].sets.find(x=>x.cycle===1).reps");
  };
  const press = reps => [[0, 0, 0, 'wobble-press', 40, reps]];
  assert.equal(await ticked('climb', press(11)), 7, 'the low end of the range after a raise');
  assert.equal(await ticked('flat', press(6), { reps: '8' }), 8, 'the slot’s fixed reps');
  assert.equal(await ticked('steady', press(9)), 10, 'one more than the best set');
  assert.equal(await ticked('climb', press(9)), 9, 'more reps names no number, so last time’s');
});

test('with a log on another day only, the first-time text says it is this day that has none', async () => {
  const app = await withLogs([[0, 1, 0, 'wobble-press', 40, 9]]);
  app.run("delete S.training.blocks['made-up-a'].program.history");
  const text = (c, d) => app.run(`(()=>{const b=S.training.blocks['made-up-a'];ui.tr={b:'made-up-a',c:${c},d:${d}};const q=trSlot(b,${c},${d},0);return targetText(b,q,trLook(b,q).t)})()`);
  assert.equal(text(1, 0), 'No log for this day yet. Pick a weight you can lift for the lowest reps.');
  assert.equal(text(0, 0), 'No log for this day yet. Pick a weight you can lift for the lowest reps.', 'done on the other day this cycle');
  assert.equal(text(0, 1), 'No history yet. Pick a weight you can lift for the lowest reps.', 'an exercise with no log at all');
});

test('a rest time is his own, else the exercise’s, else the slot’s, else 90 seconds', async () => {
  const app = await withTwoBlocks();
  const of = (own, exercise, slot) => app.run(`restOf({ rest: ${JSON.stringify(own)} }, { id: 'x', ex: ${JSON.stringify({ rest: exercise })}, slot: ${JSON.stringify({ rest: slot })} })`);
  assert.equal(of({ x: 45 }, 105, 75), 45);
  assert.equal(of({ y: 45 }, 105, 75), 105);
  assert.equal(of({}, undefined, 75), 75);
  assert.equal(of({}, undefined, undefined), 90);
});

test('the running rest is not part of the data, and goes when its set is no longer there', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; save()`);
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  const running = () => JSON.parse(app.localStorage.getItem('fuel.v1.rest'));
  assert.equal(running().ex, 'wobble-press');
  assert.ok(Math.abs(running().end - Date.now() - 105000) < 5000);
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /"rang"/, 'a backup never carries a running timer');
  assert.equal(openApp(app.localStorage).run('rest.end'), running().end, 'still there after a reload');
  await eraseAll(app);
  await replace(app);
  assert.equal(running(), null);
});

const focused = app => app.screen().match(/<h1>(.*?)<\/h1>/)[1];

test('focus mode opens on the next unfinished exercise in the order set, and steps one at a time', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  await focusOn(app);
  assert.equal(focused(app), 'Wobble press');
  await app.tap('focusStep', { n: '1' });
  assert.equal(focused(app), 'Teapot row');
  await app.tap('focusStep', { n: '1' });
  assert.equal(focused(app), 'Teapot row', 'none past the last');
  await app.tap('focusStep', { n: '-1' });
  assert.equal(focused(app), 'Wobble press');
  await app.tap('focusOff');

  await onExercise(app, '1', 'trMove', { n: '-1' });
  await focusOn(app);
  assert.equal(focused(app), 'Teapot row');
});

test('the last set of the day shows Workout done with the sets and the minutes', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-15T12:00:00');
  await onTrain(app);
  await focusOn(app);
  for (const i of ['0', '1', '2']) await app.tap('trTick', { s: '0', i });
  assert.equal(focused(app), 'Teapot row', 'a finished exercise moves on by itself');
  await app.tap('trTick', { s: '1', i: '0' });
  assert.doesNotMatch(app.screen(), /Workout done/);
  setClock(app, '2030-01-15T12:42:00');
  await app.tap('trTick', { s: '1', i: '1' });
  assert.match(app.screen(), /Workout done<\/h2><p class="ans">5 sets · 42 minutes</);
});

test('the sets of an exercise skipped partway still count when the day is done', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  await focusOn(app);
  for (const i of ['0', '1']) await app.tap('trTick', { s: '0', i });
  await app.tap('trSkip', { s: '0' });
  assert.doesNotMatch(app.screen(), /Workout done/);
  await app.tap('focusStep', { n: '1' }); // the skipped card stays until Next
  for (const i of ['0', '1']) await app.tap('trTick', { s: '1', i });
  assert.match(app.screen(), /Workout done<\/h2><p class="ans">4 sets · /);
  await app.tap('focusOff');
  assert.match(shown(app.screen()), /Kitchen day is done\. 4 sets logged/);
});

test('the day done line’s Started date includes an exercise skipped partway', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-14T18:00:00');
  await onTrain(app);
  for (const i of ['0', '1']) await app.tap('trTick', { s: '0', i });
  await onExercise(app, '0', 'trSkip');
  setClock(app, '2030-01-17T18:00:00');
  for (const i of ['0', '1']) await app.tap('trTick', { s: '1', i });
  assert.match(shown(app.screen()), /4 sets logged\. Started Mon, Jan 14\./);
});

// Training on Progress. Loads are stored in kg; 100 lb is what the screen shows.
const onProgress = async app => { await app.tap('tab', { t: 'progress' }); await app.tap('pgOpen', { p: 'lift' }); return app.screen(); };
const lift = (block, over) => ({ ...aSet(block, 'wobble-press', 'Wobble press'), weight: 45.359, reps: 6, ...over });
const addSets = (app, block, sets) => app.run(`S.training.blocks['${block}'].sets.push(...${JSON.stringify(sets)}); save()`);
const nothingLogged = async () => { const app = await withTwoBlocks(); freshBlockA(app); return app; };

test('Progress, Training shows the empty text until a set is ticked', async () => {
  const bare = openApp();
  assert.match(await onProgress(bare), />Log a set to see your progress here\.</);
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { done: false, date: null })]);
  const screen = await onProgress(app);
  assert.match(screen, />Log a set to see your progress here\.</);
  assert.doesNotMatch(screen, /id="liftpick"|id="liftchart"/);
});

test('a best set of 100 lb for 6 reps is an estimated one-rep max of 120 lb, from ticked sets only', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a'), lift('made-up-a', { set: 1, weight: 90, done: false })]);
  const screen = await onProgress(app);
  assert.match(screen, /120 lb<small>estimate<\/small>/);
  assert.match(screen, /Best set 100 lb × 6<br>Total lifted 600 lb/);
  assert.match(screen, />1 of 16 sets</, 'the unticked set is not counted');
});

test('a lift is found by its id in every block and slot, oldest block first', async () => {
  const app = await nothingLogged();
  // the second block has it in another slot and, going by the dates, came first
  addSets(app, 'made-up-b', [lift('made-up-b', { slot: 1, date: '2029-11-02' })]);
  addSets(app, 'made-up-a', [lift('made-up-a', { reps: 9, date: '2030-01-10' })]);
  const found = app.json(`liftStats('wobble-press').blocks.map(x => [x.b.program.block, x.cycles.map(c => c.reps)])`);
  assert.deepEqual(found, [['made-up-b', [6]], ['made-up-a', [9]]]);
  const screen = await onProgress(app);
  assert.equal((screen.match(/class="split"/g) || []).length, 1, 'one line between the two blocks');
});

test('a best set is dated by the day it was lifted, not the first day of its cycle', async () => {
  const app = await nothingLogged();
  const hop = (day, date, weight) => ({ ...aSet('made-up-b', 'stair-hop', 'Stair hop'), day, date, weight, reps: 6 });
  // two days of one cycle, the later one heavier
  addSets(app, 'made-up-b', [hop(0, '2030-01-10', 45.359), hop(2, '2030-01-14', 49.895)]);
  const screen = await onProgress(app);
  assert.match(screen, /132 lb<small>estimate<\/small>/);
  assert.match(screen, /Cycle 1 · Jan 14</);
  assert.match(app.run('charts.liftchart[0].tip'), /^Cycle 1 · Jan 14: 110 lb × 6/);
});

test('sets added past the program total are counted apart', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', Array.from({ length: 18 }, (_, set) => lift('made-up-a', { set })));
  assert.match(await onProgress(app), />16 of 16 sets, 2 extra</);
});

test('a swapped set counts for the exercise done, not the one in the program', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { exercise: 'alt:mop-twirl', name: 'Mop twirl' })]); // in the press's slot
  assert.deepEqual(app.json(`liftStats('wobble-press').blocks`), []);
  assert.equal(app.json(`liftStats('alt:mop-twirl').blocks[0].cycles.length`), 1);
  assert.match(await onProgress(app), /value="alt:mop-twirl" selected/);
});

// The chart titles, the log sheet's Add rows and the Week or Charts choice. All made up.
const weighDays = (app, days, lbAt) => app.run(`S.weights = {}; for (let i = ${days - 1}; i >= 0; i--) S.weights[addDays(today(), -i)] = fromDisp((${lbAt})(${days - 1} - i)); save()`);
const weightTitle = app => app.run(`trendTitle('weight', weightSeries('weight'))`);

test('six weeks of weigh-ins title the weight chart down, up or level, and too few leave the plain name', () => {
  const app = openApp();
  assert.equal(weightTitle(app), 'Weight');
  weighDays(app, 42, 'n => 190 - n * 0.055');
  assert.equal(weightTitle(app), 'Weight is down 2.1 lb in 6 weeks');
  weighDays(app, 42, 'n => 180 + n * 0.055');
  assert.equal(weightTitle(app), 'Weight is up 2.1 lb in 6 weeks');
  weighDays(app, 42, '() => 180');
  assert.equal(weightTitle(app), 'Weight is level over 6 weeks');
  weighDays(app, 9, 'n => 190 - n'); // under 10 days
  assert.equal(weightTitle(app), 'Weight');
});

// eaten in kcal on each of the days before today, the nearest day last. A null day has nothing logged
const eat = (app, kcals) => app.run(`S.log = {}; S.targets.kcal = 2000; ${JSON.stringify(kcals)}.forEach((kcal, i, all) => {
  if (kcal !== null) S.log[addDays(today(), i - all.length)] = { entries: [mkEntry({ id: 't', name: 'Test stew', kcal, p: 1, c: 1, f: 1 }, 100, 'Lunch')], complete: true };
}); save()`);

test('the food chart counts the days within 10% of target, and says when not every day was logged', () => {
  const app = openApp();
  eat(app, [2000, 1800, 2200, 2201, 1799, 2000, 2050]);
  assert.equal(app.run('foodWeek().title'), 'Food was on target 5 of the last 7 days');
  eat(app, [2000, null, 2000, 3000, null, 2000, 2000]);
  assert.equal(app.run('foodWeek().title'), 'Food was on target 4 of 5 logged days');
  eat(app, [null, null, null, null, null, 2000, 2000]); // too little to say
  assert.equal(app.run('foodWeek().title'), 'Food');
});

test('a lift with two cycles titles its chart, and one cycle leaves the plain name', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { date: '2030-01-02' })]);
  assert.match(await onProgress(app), /<h3 class="ctitle">Wobble press<\/h3>/);
  addSets(app, 'made-up-a', [lift('made-up-a', { cycle: 1, weight: 49.895, date: '2030-01-09' })]);
  app.run('render()');
  assert.match(app.screen(), /<h3 class="ctitle">Wobble press is up 12 lb in 2 cycles<\/h3>/);
});

test('Add on a row of the log sheet logs what the row shows, closes the sheet, and Undo takes it back', async () => {
  const app = openApp();
  await logByPaste(app, 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12');
  await app.tap('navAdd');
  await app.tap('addFood');
  assert.match(app.sheet(), />Log a meal</);
  assert.match(app.sheet(), />You have 2,200 kcal and 160 g protein left today\.</);
  const id = app.json('S.foods').find(f => f.name === 'Test stew').id;
  await app.tap('quickFood', { id });
  assert.equal(Math.round(todayTotals(app).kcal), 800);
  assert.equal(app.sheet(), '');
  assert.match(text(app, '#toast'), /<span>Test stew added<\/span><button data-a="undo">Undo/);
  await app.tap('undo');
  assert.equal(Math.round(todayTotals(app).kcal), 400);
});

// Foods: the switch, the day's figures and meals, and the actions that moved there.
const onFoods = async app => { await app.tap('tab', { t: 'foods' }); return app.screen(); };
const mealRows = screen => [...screen.matchAll(/class="(?:row meal)"[\s\S]*?<span class="nm">(\w+)(?:<small>(.*?)<\/small>)?/g)].map(m => [m[1], m[2] || '']);
const filled = screen => screen.match(/class="btn pri[^"]*"[^>]*>/g) || [];
// A phone at noon with one saved meal eaten for breakfast, and a made-up beef bowl that is the usual dinner.
async function foodPhone() {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run(`ui.date = ui.now = today();
    S.foods.push({ id: 'stew', name: 'Test stew', kcal: 100, p: 10, c: 5, f: 2, src: 'manual' });
    S.meals.push({ id: 'beef', name: 'Made-up beef bowl', items: [{ foodId: 'stew', g: 200 }] });
    for (const n of [1, 2]) day(addDays(today(), -n)).entries.push(mkEntry(food('stew'), 300, 'Dinner', 'Made-up beef bowl'));
    day(today()).entries.push(mkEntry(food('stew'), 250, 'Breakfast'));
    Object.assign(S.targets, { kcal: 2600, p: 160, c: 300, f: 70 }); save(); render()`);
  return app;
}

test('Foods has a switch: Today, what is left and the meals, and Saved foods, the list', async () => {
  const app = await foodPhone();
  let screen = await onFoods(app);
  assert.match(screen, /<button data-a="foodsView" data-v="today" class="on" aria-pressed="true">Today</);
  assert.match(screen, /<b>2,350<\/b> kcal left[\s\S]*250 of 2,600 kcal eaten/);
  assert.match(screen, /<b>135<\/b> g protein left[\s\S]*25 of 160 g eaten<\/p>/);
  const beads = screen.split('class="beads"')[1].split('</div>')[0];
  assert.equal(beads.match(/<i/g).length, 16);
  assert.equal(beads.match(/class="no"/g).length, 14);
  const at = ['id="ffigs"', 'Today’s meals', 'Fits what is left', 'Usual days'].map(t => screen.indexOf(t));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? 0)), `in the picture's order: ${at}`);
  assert.doesNotMatch(screen, /data-a="(editFood|paste|copyPrev)"/, 'the plus sheet has Paste a meal and Copy last day');

  await app.tap('foodsView', { v: 'saved' });
  screen = app.screen();
  assert.match(screen, /data-v="saved" class="on"/);
  assert.match(screen, /data-a="seg"[\s\S]*id="flist"[\s\S]*Test stew/);
  assert.doesNotMatch(screen, /id="ffigs"|Fits what is left/);
  await app.tap('foodsView', { v: 'today' });
  assert.match(app.screen(), /id="ffigs"/);
});

test('each meal is one row, and only the next one to eat has the filled Add', async () => {
  const app = await foodPhone();
  let screen = await onFoods(app);
  assert.deepEqual(mealRows(screen), [['Breakfast', 'Test stew'], ['Lunch', ''], ['Snacks', ''], ['Dinner', 'Usually made-up beef bowl']]);
  assert.equal(filled(screen).length, 1);
  assert.match(filled(screen)[0], /data-slot="Lunch"/);

  await app.tap('addMeal', { slot: 'Lunch' });
  assert.match(app.sheet(), />Log a meal</);
  await app.tap('quickFood', { id: 'stew' });
  screen = app.screen();
  assert.match(filled(screen)[0], /data-slot="Snacks"/);
  await app.tap('undo');
  assert.match(filled(app.screen())[0], /data-slot="Lunch"/);

  app.run(`day(today()).skip = ['Lunch']; save(); render()`);
  assert.deepEqual(mealRows(app.screen())[1], ['Lunch', 'Skipped']);
  assert.match(filled(app.screen())[0], /data-slot="Snacks"/);
});

test('in the evening, Fits what is left and the plus add to that time’s meal, not to a missed breakfast', async () => {
  const app = await foodPhone();
  setClock(app, '2030-01-15T20:00:00');
  app.run(`const d = day(today()); d.entries = [mkEntry(food('stew'), 250, 'Lunch'), mkEntry(food('stew'), 300, 'Dinner')]; save(); render()`);
  let screen = await onFoods(app);
  assert.match(filled(screen)[0], /data-slot="Breakfast"/, 'the list still points at the missed meal');
  const slots = [...screen.split('id="ffits"')[1].split('id="fquick"')[0].matchAll(/data-a="fitAdd"[^>]*data-slot="(\w+)"/g)].map(m => m[1]);
  assert.ok(slots.length && slots.every(s => s === 'Dinner'), `Fits what is left adds to ${slots}`);

  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for dinner/);
  app.fire('input', { id: 'aq', dataset: {}, value: 'beef' });
  assert.match(text(app, '#afound'), /<h2>Add to Dinner<\/h2>/);
  await app.tap('quickMeal', { id: 'beef' });
  assert.deepEqual(app.json('entries(today()).map(e => e.slot)'), ['Lunch', 'Dinner', 'Dinner']);

  // after 22:00 it is Snacks, as on Today, also with dinner not logged
  setClock(app, '2030-01-15T23:00:00');
  app.run(`day(today()).entries = []; save()`);
  await app.tap('navAdd');
  assert.match(app.sheet(), /Food for snacks/);
});

test('Log food on Progress opens the log sheet for the meal of the hour', async () => {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run('ui.date = ui.now = today(); ui.week = monday(today())');
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  await app.tap('logNow');
  assert.match(app.sheet(), />Log a meal</);
  assert.equal(app.run('ctx.pick.slot'), 'Lunch');
  assert.equal(app.run('ui.date'), '2030-01-15');
});

test('an eaten meal opens on Foods: edit, delete with Undo, and add more', async () => {
  const app = await foodPhone();
  await onFoods(app);
  assert.doesNotMatch(app.screen(), /data-a="editEntry"/);
  await app.tap('mealOpen', { slot: 'Breakfast' });
  assert.match(app.screen(), /data-a="addMeal" data-slot="Breakfast">Add to Breakfast</);
  const id = app.run('entries(today())[0].id');
  await editEntry(app, id);
  fill(app, { '#eg': '300', '#es': 'Breakfast', '#ea': '' });
  await app.tap('entryOk');
  assert.equal(todayTotals(app).kcal, 300);
  await editEntry(app, id);
  await app.tap('entryDel');
  assert.equal(todayTotals(app).kcal, 0);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 300);
});

test('Carbs and fat opens to both, and the training day or rest day choice', async () => {
  const app = await foodPhone();
  app.run('S.targets.trainOn = true; save()');
  let screen = await onFoods(app);
  assert.match(screen, /data-a="carbsFat" aria-expanded="false"/);
  assert.doesNotMatch(screen, /class="macro"|data-a="dayKind"/);
  await app.tap('carbsFat');
  screen = app.screen();
  assert.match(screen, /<b>Carbs<\/b><span>287 g left</);
  assert.match(screen, /<b>Fat<\/b><span>65 g left</);
  await app.tap('dayKind', { v: 'train' });
  assert.equal(app.run('isTraining(today())'), true);
  assert.match(app.screen(), /kcal eaten\. Training day target/);
});

test('usual days and marking the day complete are on Foods, paste and copy last day behind the plus', async () => {
  const app = await foodPhone();
  await onFoods(app);
  app.clipboard = 'Lunch | Test stew | 100 g';
  await fromPlus(app, 'paste');
  await app.tap('plOk');
  assert.equal(todayTotals(app).kcal, 350);
  await fromPlus(app, 'copyPrev');
  assert.equal(todayTotals(app).kcal, 650);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 350);
  await app.tap('days');
  assert.match(app.sheet(), />Usual days</);
  await app.tap('close');
  await app.tap('complete');
  assert.equal(app.run('S.log[today()].complete'), true);
  assert.match(app.screen(), /Day is complete\. Tap to reopen/);
  assert.equal(filled(app.screen()).length, 0, 'a complete day asks for nothing');
});

test('an earlier day is reached from Foods, and the tab comes back to today', async () => {
  const app = await foodPhone();
  await onFoods(app);
  await app.tap('day', { n: '-1' });
  assert.match(app.screen(), /<h2>Meals<\/h2>/);
  // the plus adds to today, so what goes on this day is here
  assert.match(app.screen(), /data-a="paste"[\s\S]*data-a="copyPrev"[\s\S]*data-a="days"/);
  assert.match(app.screen(), /data-a="day" data-n="1"/);
  await onFoods(app);
  assert.match(app.screen(), /Today’s meals/);
});

test('the plus opens Add: search, then the next meal’s food, paste, copy last day and weight', async () => {
  const app = await foodPhone();
  app.run(`S.weights['2030-01-14'] = 82; save()`);
  await app.tap('tab', { t: 'train' });
  await app.tap('navAdd');
  assert.equal(app.run('ui.tab'), 'train', 'it adds over whatever screen is open');
  const sheet = app.sheet();
  assert.match(sheet, /id="shttl">Add</);
  assert.match(sheet, /placeholder="Search your foods"/);
  assert.deepEqual([...sheet.matchAll(/<span class="nm">([^<]+)/g)].map(m => m[1]), ['Food for lunch', 'Paste a meal', 'Copy last day', 'Weight']);
  assert.match(sheet, /2,350 kcal and 135 g protein left/);
  assert.match(sheet, /Last: 82 kg, yesterday|Last: 180\.8 lb, yesterday/);

  app.fire('input', { id: 'aq', dataset: {}, value: 'beef' });
  assert.match(text(app, '#afound'), /<h2>Add to Lunch<\/h2>[\s\S]*Made-up beef bowl/);
  await app.tap('quickMeal', { id: 'beef' });
  assert.equal(todayTotals(app).kcal, 450);

  await app.tap('navAdd');
  await fromPlus(app, 'copyPrev');
  assert.equal(app.sheet(), '', 'the sheet closes, so Undo is in reach');
  assert.equal(todayTotals(app).kcal, 750);
  await app.tap('undo');

  await app.tap('navAdd');
  await app.tap('weigh', { k: '2030-01-15' });
  assert.match(app.sheet(), />Log weight</);
});

test('an empty meal offers to repeat the last one, from Foods and from the plus', async () => {
  const app = await foodPhone();
  await onFoods(app);
  await app.tap('addMeal', { slot: 'Dinner' });
  assert.match(app.sheet(), /Repeat yesterday<small>Made-up beef bowl, 300 kcal</);
  await app.tap('copySlot', { slot: 'Dinner', k: '2030-01-14' });
  assert.equal(app.sheet(), '');
  assert.equal(todayTotals(app).kcal, 550);
  await app.tap('undo');
  assert.equal(todayTotals(app).kcal, 250);
});

test('Progress is one page, also after a full chart and a reload, and adds nothing to the saved log', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  assert.doesNotMatch(app.screen(), />Charts<|data-a="pv"/);
  const before = app.localStorage.getItem('fuel.v1');
  await app.tap('pgOpen', { p: 'weight' });
  await app.tap('tab', { t: 'progress' });
  assert.match(app.screen(), /<h2>This week<\/h2>/);
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  const reloaded = openApp(app.localStorage);
  await reloaded.tap('tab', { t: 'progress' });
  assert.match(reloaded.screen(), /<h2>Last 28 days<\/h2>/);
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
const block = (app, id) => app.json(`S.training.blocks['${id}']`);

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
  const brought = app.localStorage.getItem('fuel.v1'), inFiles = () => column(app, 0);
  assert.deepEqual(keptNames(db), ['made-up-1.json', 'made-up-2.json', 'made-up-3.json']);
  assert.equal(app.json('S.targets.kcal'), 2150);

  await chooseOld(app, [...files, ...files]);
  assert.deepEqual(column(app, 1), inFiles());
  assert.deepEqual(column(app, 2), inFiles());
  await bringInOld(app);
  assert.equal(app.localStorage.getItem('fuel.v1'), brought);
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

test('Today shows the workout ticked on that date, the later of two, and none on a past day without one', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-15T12:00:00');
  const shown = k => app.json(`(() => { const v = dayWorkout('${k}'); return v && [v.b, v.c, v.d]; })()`);
  assert.deepEqual(shown('2030-01-15'), ['made-up-a', 0, 0], 'today: the next unfinished day of the current block');
  assert.equal(shown('2030-01-14'), null);

  app.run(`const addSet = (day, exercise, done, at) => S.training.blocks['made-up-a'].sets.push(
    { block: 'made-up-a', cycle: 0, day, slot: 0, set: 0, exercise, name: exercise, weight: 20, reps: 9, done, date: '2030-01-14', at })`);
  app.run(`addSet(1, 'sofa-lift', false, 1)`);
  assert.equal(shown('2030-01-14'), null, 'a set that is not ticked starts nothing');
  app.run(`addSet(1, 'sofa-lift', true, 2); addSet(0, 'wobble-press', true, 3)`);
  assert.deepEqual(shown('2030-01-14'), ['made-up-a', 0, 0]);
});

test('with every day finished on an earlier date, Today shows no workout, and a program loaded then becomes current', async () => {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  setClock(app, '2030-01-15T12:00:00');
  app.run(`(() => { const b = S.training.blocks['made-up-a'];
    for (const { c, d } of trDays(b)) trDay(b, c, d).slots.forEach(({ exercise, sets }, slot) => {
      for (let set = 0; set < sets; set++)
        b.sets.push({ block: 'made-up-a', cycle: c, day: d, slot, set, exercise, name: exercise, weight: 20, reps: 9, done: true, date: '2030-01-10' });
    }); save(); })()`);
  assert.equal(app.run(`dayWorkout('2030-01-15')`), null);
  assert.equal(app.run('todayWorkout(today())'), null, 'a rest day on Today');

  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-b');
  assert.equal(app.json(`dayWorkout('2030-01-15')`).b, 'made-up-b');
});

// The week view. A workout is one day of the program, and its ticked sets count on the day it began.
const weekOf = (app, start) => app.json(`weekTraining('${start}')`);

test('the week counts ticked sets on the day each workout began, and a set without a date is in no week', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [
    // begun on a Sunday, one set more on the Monday: all three belong to the week before
    lift('made-up-a', { date: '2018-12-30' }), lift('made-up-a', { set: 1, date: '2018-12-30' }), lift('made-up-a', { set: 2, date: '2018-12-31' }),
    // begun on the Monday, finished two days later
    lift('made-up-a', { day: 1, date: '2019-01-02' }), lift('made-up-a', { day: 1, set: 1, date: '2018-12-31' }), lift('made-up-a', { day: 1, set: 2, date: '2018-12-31' }),
    lift('made-up-a', { cycle: 1, set: 0, done: false, date: '2019-01-01' }), // not ticked
    lift('made-up-a', { cycle: 1, set: 1, date: null }), // ticked, no date
  ]);
  // a ticked set the program has no place for was still lifted
  app.run(`S.training.blocks['made-up-a'].unfit = [{ cycle: 2, day: 0, slot: 9, set: 0, exercise: 'x', weight: 20, reps: 5, done: true, date: '2019-01-03' }]`);

  assert.deepEqual(weekOf(app, '2018-12-31'), { sets: { '2018-12-31': 3, '2019-01-03': 1 }, workouts: 2, total: 4, planned: 2 });
  assert.deepEqual(weekOf(app, '2018-12-24'), { sets: { '2018-12-30': 3 }, workouts: 1, total: 3, planned: 2 });
  assert.deepEqual(weekOf(app, '2019-01-07'), { sets: {}, workouts: 0, total: 0, planned: 2 });
  assert.equal(weekOf(app, '2018-12-17').planned, null, 'nothing was trained by then');

  const copied = app.run(`weekText('2018-12-31')`);
  assert.match(copied, /\nTraining: 2 workouts of 2 planned · 4 sets\n/);
  assert.match(copied, /\nMon, Dec 31: nothing logged · burn n\/a · 3 sets · empty\n/);
  assert.match(copied, /\nTue, Jan 1: nothing logged · burn n\/a · empty\n/);
});

test('with no training program the week has no workouts to count, and the summary leaves them out', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  assert.match(app.screen(), /Workouts<\/div><div class="fig">—<\/div><div class="under">no program yet</);
  assert.match(app.screen(), /Sets<\/div><div class="fig">—</);
  assert.doesNotMatch(app.run('weekText(ui.week)'), /Training:| sets?\b/);
});

test('the Pace card answers from the 28-day trend: within half a pound a week of plan is on pace', () => {
  const app = openApp();
  const says = (plan, trend, cur = true) => app.run(`paceSays(${plan === null ? null : `${plan}*KG_PER_LB`}, ${trend === null ? null : `${trend}*KG_PER_LB`}, ${cur})`);
  for (const [plan, trend, line] of [
    [-1, -1, 'You are on pace.'], [-1, -1.5, 'You are on pace.'], [-1, -0.5, 'You are on pace.'],
    [-1, -1.6, 'You are losing faster than planned.'], [-1, -0.4, 'You are losing slower than planned.'],
    [-1, 0, 'You are not losing.'], [-1, 0.8, 'You are not losing.'],
    [1, 2, 'You are gaining faster than planned.'], [1, 0.3, 'You are gaining slower than planned.'], [1, -0.2, 'You are not gaining.'],
    [0, 0.5, 'You are on pace.'], [0, 0.6, 'You are gaining weight.'], [0, -0.6, 'You are losing weight.'],
    [null, -1, 'A custom target has no planned pace.'], [-1, null, 'Too soon to judge your pace. It needs 5 weigh-ins over 10 days.'],
  ]) assert.equal(says(plan, trend), line, `plan ${plan}, trend ${trend}`);
  assert.equal(says(-1, -1, false), 'You were on pace.');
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

test('a sync address at any depth of a program, under any name, stays out of the backup, and every documented field goes in', async () => {
  const full = JSON.parse(PROGRAM_A), slot = Object.values(full.plans)[0][0].slots[0];
  // every documented field, so that leaving one out of the backup shows
  Object.assign(full, { minuteCap: 90, guide: 'Made-up guide.', volume: { cycleDays: 8.5, target: 12, low: 6, high: 16, muscles: ['Imaginary'] } });
  Object.assign(full.exercises['wobble-press'], { muscles: ['Imaginary'], equipment: 'Broom', rank: 2, rankNote: 'Shelf pick', standsFor: 'Sofa lift',
    inProgram: true, swap: false, rest: 100, volume: { Imaginary: 1 }, cue: 'Slowly.' });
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

// docs/look-culture: the page, and the script a building task copies shapes and words from.
const culturePage = read('docs/look-culture.md');
const cultureSection = title => culturePage.split('\n## ' + title)[1].split('\n## ')[0];
let cultureScreens;
function drawCulture() {
  if (cultureScreens) return cultureScreens;
  const dir = mkdtempSync(join(tmpdir(), 'look-culture-'));
  try {
    const script = fileURLToPath(new URL('../docs/look-culture/source/gen.py', import.meta.url));
    execFileSync('python3', ['-I', script], { cwd: dir });
    const names = ['Look', 'Main', 'Main-on', 'Meal', 'Workout', 'Progress'];
    cultureScreens = Object.fromEntries(names.map(n => [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return cultureScreens;
}
const lookColours = () => Object.fromEntries(
  [...read('docs/look.md').matchAll(/^\| ([a-z ]+) \| (#[0-9A-F]{6}) \|/gm)].map(m => [m[1], m[2]]));

test('the Riptide Culture look sheet names each colour by its hex in docs/look.md', () => {
  const colours = lookColours(), sheet = drawCulture().Look;
  const swatches = { Violet: 'violet', Lime: 'lime', Aqua: 'aqua', Pink: 'pink', Sun: 'sun', Coral: 'coral', Lilac: 'violet tint', Ink: 'ink' };
  for (const [label, name] of Object.entries(swatches)) {
    const hex = sheet.match(new RegExp(`>${label}</span><span[^>]*>([0-9A-F]{6})<`))[1];
    assert.equal('#' + hex, colours[name], label);
  }
});

test('the meal sheet says what Tor still needs up to the 85% line, as Today does', () => {
  const { Meal, Main } = drawCulture();
  const today = Main.match(/([\d,]+) kcal to go/)[1];
  assert.equal(Meal.match(/Tor still needs <b>([\d,]+) kcal</)[1], today);
  assert.ok(cultureSection('The idea').includes('up to the 85% line'));
});

test('meal molecules carry no letters, and the grams beside each one say which is which', () => {
  const screens = drawCulture();
  const molecules = page => page.match(/<svg[^>]*viewBox="0 0 46 46"[\s\S]*?<\/svg>/g) || [];
  for (const name of ['Look', 'Main', 'Main-on', 'Meal'])
    for (const svg of molecules(screens[name])) assert.ok(!svg.includes('<text'), name);
  for (const name of ['Main', 'Main-on', 'Meal']) {
    assert.ok(molecules(screens[name]).length > 0, name);
    assert.equal((screens[name].match(/P \d+, C \d+, F \d+/g) || []).length, molecules(screens[name]).length, name);
  }
  assert.ok(culturePage.includes('No letters inside'));
});

test('the Riptide Culture page lists where its pictures change docs/look.md', () => {
  const screens = drawCulture(), changes = cultureSection('What changes in docs/look.md');
  const allowed = new Set(Object.values(lookColours()));
  for (const name of ['Main', 'Main-on', 'Meal', 'Workout', 'Progress'])
    for (const hex of screens[name].match(/#[0-9A-F]{6}\b/g))
      if (!allowed.has(hex)) assert.ok(changes.includes(hex), `${hex} on ${name} is not listed`);
  for (const words of ['gridlines', '"FIG."', '"7 DISHES"', 'wordmark']) assert.ok(changes.includes(words), words);
  assert.ok(!culturePage.includes('four changes'));
  assert.ok(culturePage.includes('follow `docs/look.md`'));
  // The pieces the page asks for win over look.md, so the fallback cannot take them back out.
  assert.ok(culturePage.includes('the piece wins'));
  for (const words of ['dots on the cell edge', 'wordmark cell', 'growth curve', 'protein meter', 'petri dishes'])
    assert.ok(changes.includes(words), words);
  const flips = page => page.match(/background: (#[0-9A-F]{6});[^>]*>FLIPS THE SWITCH</)[1];
  assert.equal(flips(screens.Look), flips(screens.Meal));
});

test('the Riptide Culture watch part says how it stands to the approved watch look', () => {
  const watch = cultureSection('The watch');
  assert.ok(watch.includes('docs/watch-look.md'));
  // Sergio decided on Dec 23: the page says what he chose and points to the file that draws it.
  assert.match(watch, /the top of the Food screen/);
  assert.ok(watch.includes('docs/look-culture-screens.md'));
  assert.ok(read('docs/look-culture-screens.md').includes('the top of screen 1, Food'));
});

// docs/look-culture-screens.md: the rest of the screens, and the script that drew their pictures.
const screensPage = read('docs/look-culture-screens.md');
let restScreens;
function drawRest() {
  if (restScreens) return restScreens;
  const dir = mkdtempSync(join(tmpdir(), 'look-screens-'));
  try {
    // -B and TMPDIR: the script imports gen.py, and nothing it writes on the way may stay behind.
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/look-culture/screens/source/screens.py', import.meta.url))],
      { cwd: dir, env: { ...process.env, TMPDIR: dir } });
    const names = ['Over', 'WFood-black', 'WFood-light', 'WLogged-black', 'WLogged-light', 'WToday-black', 'WToday-light',
      'WRest-black', 'WRest-light', 'WDone-black', 'WDone-light', 'WFaceHRVWide'];
    restScreens = Object.fromEntries(names.map(n => [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return restScreens;
}
const pictureWords = page => page.replace(/<(style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('the new watch pictures keep the approved words of docs/watch-look.md', () => {
  const pages = drawRest(), look = read('docs/watch-look.md').split('\n## Words\n')[1].split('\n## ')[0];
  for (const [page, screen, approved] of [
    ['WFood', 'Food', ['KCAL LEFT', 'G PROTEIN LEFT', 'SAVED']],
    ['WLogged', 'Meal logged', ['kcal left today', 'Undo']],
    ['WDone', 'Finish workout', ['TIME', 'SETS', 'AVG BPM', 'KCAL BURNED', 'Saved to Apple Health', 'Close']],
  ]) {
    const row = look.split('\n').find(line => line.startsWith(`| ${screen} |`));
    for (const words of approved) {
      assert.ok(row.includes(words), `${words} is not approved for ${screen}`);
      for (const side of ['black', 'light']) assert.ok(pictureWords(pages[`${page}-${side}`]).includes(words), `${page}-${side}: ${words}`);
    }
  }
});

test('docs/look-culture-screens.md lists each line the watch pictures add', () => {
  const pages = drawRest(), watch = screensPage.split('\n## Watch\n')[1].split('\n## ')[0];
  assert.ok(!watch.includes('change shapes only'));
  assert.ok(watch.includes('replaces none'));
  for (const [screen, page] of [['Food', 'WFood'], ['Meal logged', 'WLogged'], ["Today's workout", 'WToday'],
    ['Rest timer', 'WRest'], ['Finish workout', 'WDone']]) {
    const added = watch.split('\n').find(line => line.startsWith(`| ${screen} | "`)).split('|')[2];
    for (const [, words] of added.matchAll(/"([^"]+)"/g))
      for (const side of ['black', 'light']) assert.ok(pictureWords(pages[`${page}-${side}`]).includes(words), `${page}-${side}: ${words}`);
  }
});

test('the Finish workout tiles are the drawn height, and win over the height in docs/watch-look.md', () => {
  const drawn = drawRest()['WDone-black'].match(/height: (\d+)px;[^>]*>(<span[^>]*>)38 min</)[1];
  const approved = read('docs/watch-look.md').match(/\| Done tiles \| (\d+) high/)[1];
  assert.notEqual(drawn, approved);
  const order = screensPage.split('\n').find(line => line.startsWith('2. Where the drawing'));
  assert.ok(order.includes(`Finish workout tiles: they are ${drawn} high, as drawn here, not ${approved}.`));
});

test('the pictured ideas the app does not have are each listed, to be built only when a task names it', () => {
  const ideas = screensPage.split('\n## New ideas, not in the app today\n')[1].split('\n## ')[0];
  for (const [idea, where] of [['FIG. 3', 'Progress, charts'], ['6 weeks and 6 months', 'Progress, charts'],
    ['Kcal burned', 'Workout done'], ['Saved to Apple Health', 'Workout done'], ['Over-target notice', 'Today, over target']])
    assert.ok(ideas.split('\n').some(line => line.startsWith(`| ${idea}`) && line.includes(`| ${where} |`)), idea);
});

test('the over target picture says what its energy bar shows: all of it is coral', () => {
  const { Over } = drawRest();
  assert.match(Over, /width: 100%; [^"]*repeating-linear-gradient\(115deg, #FF6B5E /);
  assert.match(pictureWords(Over), /The energy bar is coral while you are over\./);
  assert.doesNotMatch(pictureWords(Over), /coral end|part past your target/);
});

test('the HRV face parts have colours for a light face', () => {
  const rule = screensPage.split('\n## Watch face: the newest HRV reading\n')[1].split('\n').find(line => line.startsWith('1. '));
  assert.match(rule, /corner part has no ground\..*On a light face both are ink/);
  assert.match(screensPage, /corner part also still uses the dark face colours on a light face\. Changing that is its own task\./);
});

test('the HRV face parts compare with usual only for a reading taken asleep, and the picture shows one', () => {
  const part = screensPage.split('\n## Watch face: the newest HRV reading\n')[1];
  assert.match(part, /Compare with usual only when the newest reading was taken asleep/);
  assert.match(part, /no "usual" text, no dashed usual line, no arc marker/);
  assert.match(part, /same for the round, corner and wide parts/);
  const picture = pictureWords(drawRest().WFaceHRVWide);
  assert.match(picture, /above usual .*READ 5:40 AM/);
});

test('docs/ARCHITECTURE.md names every stored key that a fresh install does not start with', () => {
  const fresh = openApp().run('Object.keys(seed())');
  const later = new Set([...html.matchAll(/\bS\.([a-zA-Z]\w*)/g)].map(m => m[1]).filter(k => !fresh.includes(k)));
  assert.ok(later.has('training'));
  const said = read('docs/ARCHITECTURE.md').split('## Food data, as stored')[1].split('\n## ')[0];
  for (const key of later) assert.ok(said.includes('`' + key + '`'), key);
  assert.ok(!read('CLAUDE.md').includes("the data's shape"));
});

test('both notes name the rules the watch applies itself', () => {
  for (const path of ['docs/ARCHITECTURE.md', 'CLAUDE.md']) {
    const line = read(path).split('\n').find(l => l.includes('which daily target applies')) || '';
    for (const words of ['which daily target applies', 'the order of sets in a superset', 'when a rest starts', 'in the page and in FuelCore'])
      assert.ok(line.includes(words), `${path}: ${words}`);
  }
});

test('a pull request that edits only a file under docs that a test reads still runs the tests', () => {
  const workflow = read('.github/workflows/test.yml');
  const used = [...(read('test/app.test.mjs') + read('test/site.test.mjs'))
    .matchAll(/(?:read\('|new URL\('\.\.\/)(docs\/[^'$]+)'/g)].map(m => m[1]);
  assert.ok(used.includes('docs/look-culture-screens.md'));
  for (const path of [...used, 'CLAUDE.md']) assert.ok(workflow.includes(`\n      - ${path}\n`), path);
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
    /guard let linked = WatchPage\(link: url\) else \{ return \}\s*\(page, logged, asking\) = \(linked, nil, false\)/);
  const parts = read('apple/Widget/FuelWidget.swift') + read('apple/Widget/BodyWidgets.swift');
  assert.deepEqual(Object.fromEntries([...parts.matchAll(/struct (\w+): Widget \{[\s\S]*?\.widgetURL\(([\w.]+)\)/g)]
    .map(m => [m[1], m[2]])), {
    FuelFaceWidget: 'FaceNumbers.foodLink', ReadyWidget: 'BodyFace.link', LoadWidget: 'BodyFace.link', HRVWidget: 'BodyFace.link',
  });
});

// The screen for Apple's score, on the one watch size there is (docs/watch-look.md). No test here can run Swift, so
// these read its sizes.
const appleScreen = read('apple/Watch/Body/AppleScreen.swift');

test('on the watch the Sleep row sits whole above the fade at the foot of the list', () => {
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
  for (const foot of [black, light]) {
    const list = screen - Number(foot) - save - (back - over);
    assert.ok(box + 3 * (gap + row) <= list - fade, `foot ${foot}: the Sleep row ends above the fade`);
  }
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

// docs/body.md: the Body design, and the script that drew its pictures.
const bodyPage = read('docs/body.md');
const bodySection = title => bodyPage.split('\n## ' + title + '\n')[1].split('\n## ')[0];
let bodyScreens;
function drawBody() {
  if (bodyScreens) return bodyScreens;
  const dir = mkdtempSync(join(tmpdir(), 'body-'));
  try {
    execFileSync('python3', ['-I', fileURLToPath(new URL('../docs/body/source/gen.py', import.meta.url))], { cwd: dir });
    const names = ['Main', 'Ready', 'Week', 'Age', 'Face'];
    bodyScreens = Object.fromEntries(names.map(n =>
      [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return bodyScreens;
}

test('the Ready picture has no wrist temperature in the number, as docs/body.md says', () => {
  assert.match(bodyPage, /## The three scores[\s\S]*?No number without enough heart rate variability readings/);
  assert.match(bodyPage, /\*\*Beside ATP, and not in it\*\*[\s\S]*?wrist temperature or breathing rate/);
  const ready = drawBody().Ready;
  assert.doesNotMatch(ready, /Wrist temperature/);
  for (const bar of ['Heart rate variability', 'Resting heart rate', 'Sleep', 'Breathing rate']) assert.match(ready, new RegExp(`>${bar}</div>`));
});

test('the watch face word in docs/body.md takes the Ready band colour, readable as text', () => {
  const bands = [...bodyPage.matchAll(/^\| [^|]+ \| (lime|sun|coral) \| ([^|]+?) \|/gm)].map(m => [m[1], m[2]]);
  assert.equal(bands.length, 3);
  const watch = bodySection('Watch').split('\n');
  const screen = watch.find(l => l.startsWith('- The Body screen')), face = watch.find(l => l.startsWith('- Face parts'));
  for (const [colour, word] of bands) assert.ok(face.includes(`${colour} for ${word}`), `${colour} for ${word}`);
  // The Body screen has no block for a band: Tor alone says it.
  assert.match(screen, /No band has a block/);
  assert.match(face, /On a light face it is ink/);
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const colours = lookColours();
  for (const [colour] of bands)
    for (const text of ['ink', 'ink on colour'])
      assert.ok((light(colours[colour]) + 0.05) / (light(colours[text]) + 0.05) >= 4.5, `${text} on ${colour}`);
});

test('the one line face part is plain text wherever docs/body.md and its picture show it', () => {
  const face = bodySection('Watch').split('\n').find(l => l.startsWith('- Face parts'));
  assert.match(face, /The one line is plain text in every band, white on a dark face and ink on a light face/);
  const lines = [...drawBody().Face.matchAll(/<div class="wm" style="([^"]*)">READY \d+ &middot; LOAD/g)];
  assert.equal(lines.length, 2);
  for (const [, style] of lines) assert.doesNotMatch(style, /color/);
});

test('the face part tracks are drawn in the colours docs/body.md names for them', () => {
  const intro = bodyPage.split('\n## ')[0];
  const body = intro.match(/ATP and Load dial tracks in the face parts are (#[0-9A-F]{6})/)[1];
  const kcal = intro.match(/kcal left gauge keeps (#[0-9A-F]{6}) from `docs\/watch-look\.md`/)[1];
  assert.ok(read('docs/watch-look.md').includes(`${kcal} on a dark face`));
  // A dial is its edge, its track, then its fill: the track is the middle circle.
  const dials = [...drawBody().Face.matchAll(/<svg[^>]*rotate\(-90deg\)[\s\S]*?<\/svg>\s*<div[^>]*>([\d.]+)/g)]
    .map(([svg, value]) => [value, [...svg.matchAll(/stroke="(#[0-9A-F]{6})"/g)][1][1]]);
  assert.deepEqual([...new Set(dials.map(d => d[0]))].sort(), ['6.3', '72', '960']);
  for (const [value, track] of dials) assert.equal(track, value === '960' ? kcal : body, value);
});

// The round ATP face part as Tor: docs/body/ready-face/source/gen.py drew its pictures.
let torDrawn;
function drawTor() {
  if (torDrawn) return torDrawn;
  const dir = mkdtempSync(join(tmpdir(), 'ready-face-'));
  try {
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/body/ready-face/source/gen.py', import.meta.url)), '/fonts', dir]);
    const pages = ['1-on-your-face', '2-every-state', '3-one-colour']
      .map(n => readFileSync(join(dir, n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/, ''));
    // A row per state: its name, its caption, then a cell per version. B. Tor is the third.
    const rows = [...pages[1].matchAll(/<tr><td class="n">([^<]+)<small>([^<]+)<\/small><\/td>([\s\S]*?)<\/tr>/g)]
      .map(([, name, caption, cells]) => ({ name, caption, tor: cells.split('<td class="c">')[3] }));
    torDrawn = { pages, rows };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return torDrawn;
}

test('the ATP as Tor script has no f-string that Python before 3.12 cannot read', () => {
  // From 3.12 a quote may repeat inside an f-string, so compiling there proves nothing: look at the tokens instead.
  execFileSync('python3', ['-I', '-c', `
import sys, tokenize
if sys.version_info < (3, 12):
    compile(open(sys.argv[1]).read(), sys.argv[1], 'exec')
    sys.exit()
quotes = []
with tokenize.open(sys.argv[1]) as f:
    for t in tokenize.generate_tokens(f.readline):
        if t.type in (tokenize.STRING, tokenize.FSTRING_START):
            assert t.string.lstrip('rRbBfF')[0] not in quotes, f'line {t.start[0]} repeats the quote of its f-string'
        if t.type == tokenize.FSTRING_START: quotes.append(t.string[-1])
        if t.type == tokenize.FSTRING_END: quotes.pop()
`, fileURLToPath(new URL('../docs/body/ready-face/source/gen.py', import.meta.url))]);
});

test('the ATP as Tor picture names the band edges of scores.json', () => {
  const [go, ease] = JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json')).ready.bands;
  const captions = Object.fromEntries(drawTor().rows.map(r => [r.name, r.caption]));
  assert.equal(captions['Go'], `${go.from} and up`);
  assert.equal(captions['Ease off'], `${ease.from} to ${go.from - 1}`);
  assert.equal(captions['Rest'], `under ${ease.from}`);
});

test('Tor carries no word, in docs/body.md, its drawing and the watch widget', () => {
  const watch = bodySection('Watch');
  assert.match(watch, /There is no word on Tor/);
  assert.match(watch, /the eyes and number are white/);
  assert.doesNotMatch(watch, /word READY is/);
  const { rows } = drawTor(), widget = read('apple/Widget/TorPart.swift');
  assert.equal(rows.length, 7);
  for (const { name, tor } of rows) assert.doesNotMatch(tor, />(READY|ATP)</, name);
  assert.doesNotMatch(widget, /Text\("(READY|ATP)"\)/);
  // The number sits at the same height in the drawing and on the watch.
  const [, y] = widget.match(/Text\(tor\.number\).*y: ([\d.]+)\)/);
  assert.match(rows[0].tor, new RegExp(`<text x="28" y="${y}"[^>]*>72</text>`));
});

test('the Tor design and its pictures call the score ATP', () => {
  const tor = bodySection('Watch').split('\n- The round ATP part is Tor')[1].split('\n- ')[0];
  assert.doesNotMatch(tor, /READY|round Ready/);
  for (const page of drawTor().pages) assert.doesNotMatch(page, />[^<]*\b(Ready|READY)\b/);
  for (const text of [bodyPage, read('apple/FuelCore/Sources/FuelCore/Face/Tor.swift')]) assert.doesNotMatch(text, /round Ready/);
});

test('VoiceOver reads the Tor part in the same words as the other sizes of its widget', () => {
  // Two names for one score on the watch would leave the part, which shows no word, with a name seen nowhere else.
  assert.match(read('apple/Widget/BodyWidgets.swift'), /TorPart\(tor[\s\S]{0,200}accessibilityLabel\(face\.readyWords\)/);
  assert.match(bodySection('Watch'), /VoiceOver says "ATP, 72 of 100, Go" here/);
});

// The second score is shown as "ATP" (CLAUDE.md). The code and the data keep `ready`, in lower case or inside a longer
// name, so a "Ready" or "READY" of its own in a string is one Sergio would read or hear.
test('no text shown to the user names the score "Ready"', () => {
  const bare = /\b(Ready|READY)\b/;
  const files = ['Phone', 'PhoneWidget', 'Watch', 'Widget', 'Config', 'FuelCore/Sources'].flatMap(dir =>
    readdirSync(new URL(`../apple/${dir}`, import.meta.url), { recursive: true }).map(file => `apple/${dir}/${file}`));
  // In Swift only the strings are shown. A comment is passed over whole, so a quote in one starts no string.
  const strings = path => [...read(path).matchAll(/\/\/.*|\/\*[\s\S]*?\*\/|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*")/g)]
    .flatMap(m => (m[1] ? [m[1]] : []));
  const shown = [
    ...files.filter(f => f.endsWith('.swift')).flatMap(f => strings(f).map(text => [f, text])),
    ...[...files.filter(f => /\.(plist|strings|xcstrings)$/.test(f)), 'apple/project.yml'].map(f => [f, read(f)]),
    ['the page', html.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|[\s;{}),])\/\/.*$/gm, '')],
  ];
  assert.ok(shown.some(([file, text]) => file.endsWith('BodyScores.swift') && text === '"ATP"'), 'the strings are read');
  assert.deepEqual(shown.filter(([, text]) => bare.test(text))
    .map(([file, text]) => `${file}: ${text.split('\n').find(line => bare.test(line)).trim()}`), []);
});

test('docs/body.md judges a day that is still counting against the usual by the same time of day', () => {
  assert.match(drawBody().Main, />SO FAR</);
  const usual = bodySection('Colours and chips').split('\n').find(l => l.startsWith('- "Usual"'));
  assert.match(usual, /Steps and burn/);
  assert.match(usual, /Until the day is over, .* by the same time of day/);
});

test('docs/body.md lists where the design leaves the phone and watch looks, and wins there', () => {
  const intro = bodyPage.split('\n## ')[0];
  assert.doesNotMatch(intro, /Nothing here changes/);
  for (const words of ['docs/look.md', 'docs/watch-look.md', 'this file wins', 'coral also means Rest',
    'sun does not only mean not synced', 'protein, carbs and fat apart by colour', 'three numbers'])
    assert.ok(intro.includes(words), words);
  // Any type size on a phone screen that is not one of the six in docs/look.md has to be named.
  const six = read('docs/look.md').match(/Six sizes, in px: ([\d, ]+)\./)[1].split(', ').map(Number);
  const { Main, Ready, Week, Age } = drawBody();
  const drawn = [Main, Ready, Week, Age].join('').matchAll(/font-size(?::|=")(\d+)/g);
  for (const size of new Set([...drawn].map(m => Number(m[1]))))
    if (!six.includes(size)) assert.ok(intro.includes(`${size} px`), `${size} px is not listed`);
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

// apple/Phone/PageView.swift calls it with the last part of the address a widget opens.
test('a tap on an iPhone widget opens Today or Foods, and leaves an open sheet alone', async () => {
  const links = read('apple/FuelCore/Sources/FuelCore/Face/WidgetFace.swift').match(/case (today, foods)\n/)[1].split(', ');
  const { app } = made();
  await app.tap('tab', { t: 'train' });
  for (const link of links) {
    app.context.window.fuelOpen(link);
    assert.equal(app.run('ui.tab'), link);
  }
  // On an earlier day it comes back to today, as a tap on the tab does.
  app.run('ui.date=addDays(today(),-3)');
  app.context.window.fuelOpen('today');
  assert.equal(app.run('ui.date===today()'), true);

  await app.tap('navAdd');
  app.context.window.fuelOpen('foods');
  assert.equal(app.run('ui.tab'), 'today');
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

/* ---------- the watch (docs/watch-sync.md) ---------- */
// The iPhone app gives the page window.fuelWatch: the inbox of entries from the watch, and where the pack goes.
// This stand-in keeps an entry until the page says its id is in. All entries here are made up.
function phoneInbox() {
  const phone = {
    inbox: [], packs: [], told: [], stopped: false,
    deliver(...entries) { this.inbox.push(...entries.map(e => typeof e === 'string' ? e : JSON.stringify(e))); },
    waiting() { return [...this.inbox]; },
    added(ids) {
      if (this.stopped) return; // the app was stopped before it could drop them or tell the watch
      this.told.push(...ids);
      this.inbox = this.inbox.filter(text => !ids.includes(JSON.parse(text).id));
    },
    pack(text) { if (!this.stopped) this.packs.push(JSON.parse(text)); },
    lastPack() { return this.packs.at(-1); },
  };
  return phone;
}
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
const watchApp = (phone, storage = memoryStorage()) => openApp(storage, undefined, undefined, phone);
const arrive = (app, phone, ...entries) => { phone.deliver(...entries); app.run('window.fuelArrived()'); };
const ENTRIES = JSON.parse(read('apple/FuelCore/Tests/FuelCoreTests/Fixtures/entries.json'));
const tapTime = (day, time) => new Date(day + 'T' + time).getTime();
const entryOf = (id, day, time, kind, rest) => ({ format: 'fuel-entry', version: 1, id, at: tapTime(day, time), day, kind, ...rest });
const meal = (id, day, time = '12:00', kcal = 400) => entryOf(id, day, time, 'meal',
  { slot: 'Lunch', items: [{ foodId: 'madeup1', name: 'Test stew', g: 300, kcal, p: 30, c: 40, f: 12 }] });
const KEY = { block: 'made-up-a', cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press' };
const setEntry = (id, day, time, key = {}, weight = 11.34, reps = 9) =>
  entryOf(id, day, time, 'set', { key: { ...KEY, ...key }, name: 'Wobble press', weight, reps });
const skipEntry = (id, time, key = {}) =>
  entryOf(id, '2030-01-01', time, 'skip', { key: { block: 'made-up-a', cycle: 0, day: 0, slot: 0, ...key } });
const sets = app => app.json("S.training.blocks['made-up-a'].sets");
const mealsOn = (app, day) => app.json(`entries('${day}')`);
async function watchWithProgram(phone = phoneInbox(), storage = memoryStorage()) {
  const app = watchApp(phone, storage);
  await loadProgram(app, PROGRAM_A);
  return app;
}
// what every kind of entry leaves behind, without the random ids
const synced = app => app.json(`{log:S.log['2030-01-01'].entries.map(e=>[e.name,e.kcal,e.group,e.from]),weights:S.weights,
  sets:S.training.blocks['made-up-a'].sets.map(x=>[x.set,x.done,x.weight,x.reps,x.date]).sort((a,z)=>a[0]-z[0]),
  skips:S.training.blocks['made-up-a'].skips,times:S.training.blocks['made-up-a'].times,warm:S.training.blocks['made-up-a'].warmSets.map(x=>[x.set,x.done,x.weight,x.reps]).sort((a,z)=>a[0]-z[0]),ids:Object.keys(S.synced).sort()}`);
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
    { start: tapTime('2020-03-02', '23:50'), end: tapTime('2020-03-03', '00:10') });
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
  assert.deepEqual(sets(app), [mine], 'the older watch set changes nothing');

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
  assert.deepEqual(sets(app), mine);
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

const slotHolds = app => app.run("exIn(blocks()['made-up-a'],'0|0|0',slotAt(blocks()['made-up-a'].program,'0|0|0'))");
const swapped = (id, set = 0, time = '18:00') => setEntry(id, '2020-03-02', time, { exercise: 'alt:mop-twirl', set });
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
  assert.deepEqual(times(), { start: mine, end: mine });
  // within 4 hours before the phone's tick: one workout, which starts earlier and ends where it did
  arrive(app, phone, { ...setEntry('t2', '2020-03-03', '10:00', { set: 2 }), at: mine - 3600000 });
  assert.deepEqual(times(), { start: mine - 3600000, end: mine });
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
const healthApp = (phone, storage = memoryStorage(), db = memoryDb(), watch = undefined) => openApp(storage, db, undefined, watch, phone);
async function answer(app, days = [], workouts = [], ok = true) {
  const done = app.context.window.fuelHealthRead(JSON.stringify({ ok, days, workouts }));
  for (let i = 0; i < 8; i++) await flush(); // the safety copy before a first read takes a few turns
  await done;
}
async function readHealthNow(app, days, workouts) {
  app.run('A.healthRead()');
  await answer(app, days, workouts);
}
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
  assert.match(app.screen(), /<button class="btn" data-a="healthRead">Read now</, 'a spare button, not the filled one');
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

test('once connected, the notice for a missing weight puts Enter by hand first and Read now second', async () => {
  const app = healthApp(healthPhone()), { y } = madeHealth(app);
  app.run(`S.weights['${y}']=80;save()`);
  const things = () => app.json('thingsToCheck()');
  const health = () => things().find(t => t.text.startsWith('Missing from Health'));
  // until it is connected, connecting is the thing to do
  assert.ok(things().some(t => t.text === 'Apple Health is not connected yet.'));
  assert.equal(health(), undefined);
  app.run("localStorage.setItem(HEALTH_ON,'1')");
  assert.deepEqual(health().btns.map(b => b[0]), ['Enter', 'Read now']);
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
  assert.match(app.sheet(), /Apple Health changed the burn of 1 of the last 7 days\./);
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
  assert.match(text(app, '#toast'), /No safety copy could be made, so nothing was changed\./);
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

// The daily burn (tdee). 28 made-up days: food marked complete, a steady weight and, on the days `watch` names, a burn of
// 3,000 kcal. 2,700 eaten at a steady weight makes the correction 0.9. `hours` stores the hours the watch was worn.
function burnApp({ watch, ate = 2700, eaten = 28, weigh = true, hours }) {
  const app = openApp(memoryStorage(), memoryDb());
  app.run(`for(let n=0;n<28;n++){const k=addDays(today(),-n);
    if(n<${eaten})S.log[k]={complete:true,entries:[{id:'e'+n,slot:'Lunch',name:'Test stew',g:300,kcal:${ate},p:100,c:200,f:80}]};
    if(${weigh})S.weights[k]=80;
    if(${JSON.stringify(watch)}.includes(n))S.health[k]={active:1000,resting:2000${hours ? `,watchHours:${hours}` : ''}};}
    save()`);
  app.short = (n, h, kcal = 700) => app.run(`S.health[addDays(today(),-${n})]={active:${kcal},resting:0,watchHours:${h}}`);
  app.burn = () => Math.round(app.run('tdee().best'));
  app.energy = () => app.run('pEnergy()');
  return app;
}
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

test('with 7 full days the daily burn is the 7-day average times the correction, as before', () => {
  for (const hours of [undefined, 14, 10]) {
    const app = burnApp({ watch: range(0, 27), hours });
    app.run("for(let n=0;n<7;n++)S.health[addDays(today(),-n)].active=1500");
    // 28 days average 3,125 kcal, and the last 7 are 3,500
    assert.equal(app.burn(), Math.round(3500 * 2700 / 3125));
    assert.match(app.energy(), /From your watch, 7 days, corrected\./);
    assert.match(app.energy(), /Health burn, 7-day average/);
    assert.doesNotMatch(app.energy(), /not counted/);
  }
});

test('a day with the watch on for 3 hours changes neither the average nor the correction', () => {
  const app = burnApp({ watch: range(1, 27), hours: 14 }), get = () => app.json('[tdee().health,tdee().factor,tdee().best]');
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
  assert.match(app.energy(), /Health burn, 14-day average/);
});

test('one or two weeks without the watch keep the target within 100 kcal', () => {
  const target = app => { app.run("S.targets.goal='lose';S.targets.mode='g';syncGoal()"); return app.run('S.targets.kcal'); };
  const full = target(burnApp({ watch: range(1, 27), hours: 14 }));
  assert.equal(full, 2200);
  for (const from of [8, 12, 15, 28]) {
    const off = burnApp({ watch: range(from, 27), hours: 14 });
    assert.ok(Math.abs(target(off) - full) <= 100, `the last watch day ${from} days ago`);
    if (from >= 12) {
      assert.match(off.energy(), /From your food and weight, 28 days\. The watch has too few days\./);
      assert.match(off.run('targetNote()'), /Estimated burn is 2,700 kcal a day, from your food and weight\./);
    }
  }
});

test('food and weight need 10 complete days and a weight trend. Then come the few watch days, then the formula', () => {
  const nine = burnApp({ watch: [1, 2], eaten: 9 });
  assert.equal(nine.burn(), 3000);
  assert.match(nine.energy(), /From your watch, only 2 days, not corrected\./);
  assert.match(burnApp({ watch: [1, 2], eaten: 10 }).energy(), /From your food and weight, 10 days\./);
  assert.match(burnApp({ watch: [1], weigh: false }).energy(), /From your watch, only 1 day, not corrected\./);
  const none = burnApp({ watch: [], eaten: 9 });
  none.short(1, 4);
  assert.equal(none.run('tdee().best===formulaTdee()&&tdee().best>0'), true);
  assert.match(none.energy(), /From your height, age and weight\. No watch days count yet\./);
  assert.match(burnApp({ watch: range(1, 6), eaten: 9 }).energy(), /From your watch, 6 days, not corrected yet\./);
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
  assert.doesNotMatch(app.screen(), /Connect Apple Health|Read now/);
});

// Writing to Apple Health. The phone notes what the page says Health should hold. apple/FuelCore compares that with
// what it wrote, so each record is written once: its tests run a list this page makes, the last test here. Made up.
const writePhone = () => {
  const phone = { asked: [], writes: [], read: since => phone.asked.push(since), write: what => phone.writes.push(JSON.parse(JSON.stringify(what))) };
  return phone;
};
async function connected(phone = writePhone(), storage = memoryStorage(), watch = undefined) {
  const app = healthApp(phone, storage, memoryDb(), watch);
  await readHealthNow(app, [], []);
  return app;
}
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
  const records = held(app, phone);
  // the meal and the weigh-in have no time of their own, so theirs is named for the phone's time zone
  for (const r of records) if (r.kind !== 'workout') r.at += Date.parse(r.day + 'T00:00Z') - tapTime(r.day, '00:00');
  const request = { since: '2020-01-01', records };
  if (process.env.UPDATE_FIXTURES) writeFileSync(WRITE_FIXTURE, JSON.stringify(request, null, 1) + '\n');
  assert.deepEqual(request, JSON.parse(readFileSync(WRITE_FIXTURE, 'utf8')), 'run with UPDATE_FIXTURES=1 if the list changed on purpose');
});

// Today in the iPhone app. The app works the day out and the page draws it; the test is the app. Made up.
const bodyPhone = () => {
  const phone = { asked: [], spans: [], readings: [], moves: [], loads: [], workouts: [], sleeps: [], read() {}, write() {}, scores() {}, body: k => phone.asked.push(k), bodyWeek: s => phone.spans.push(s),
    bodyReading: (id, k) => phone.readings.push(id + ' ' + k), bodyMoved: (id, k) => phone.moves.push(id + ' ' + k), bodyLoad: k => phone.loads.push(k), bodyWorkout: (k, start, name) => phone.workouts.push([k, start, name]),
    bodySleep: k => phone.sleeps.push(k) };
  return phone;
};
const bodyStorage = () => {
  const storage = memoryStorage();
  storage.setItem('fuel.health', '1');
  return storage;
};
// The app's clock at `hour`, so that the evening does not depend on when the test runs.
const atHour = (app, hour) => { app.run(`Date.prototype.getHours=function(){return ${hour}}`); return app; };
const made = (storage = bodyStorage(), phone = bodyPhone(), watch = undefined) => ({ phone, app: openApp(storage, undefined, undefined, watch, phone) });
async function openBody(day = bodyDay, storage = bodyStorage(), hour = 12) {
  const { app, phone } = made(storage);
  atHour(app, hour);
  phone.asked.length = 0; // the ask made as the app opened
  await app.tap('tab', { t: 'today' });
  const k = app.run('today()');
  app.context.window.fuelBody(JSON.stringify(day(k)));
  return { app, phone, k };
}
const words = html => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const PROGRAM = read('test/browser/made-up-program.json');
const addProgramTo = app => app.run(`addProgram(readProgram(${JSON.stringify(PROGRAM)}));render()`);
const firstDay = app => app.run("trDay(S.training.blocks['made-up-a'],0,0).name");
// Ticks every set of the program's first day on day k.
const trainedOn = (app, k) => app.run(`{const b=S.training.blocks['made-up-a'];
  for(const q of trSlots(b,0,0))for(let i=0;i<q.need;i++)b.sets.push({block:'made-up-a',cycle:0,day:0,slot:q.s,set:i,exercise:q.id,name:q.ex.name,weight:20,reps:9,done:true,date:'${k}'});render()}`);
const day = more => ({ ready: 72, band: 'Go', readyDiff: 9, load: 6.3, loadFrom: 6, loadTo: 8, tonight: { bed: 22 * 60 + 50, base: 455, fromLoad: 10 }, ...more });
const message = (app, more) => app.json(`todayMessage(${JSON.stringify({ d: day(), past: false, workout: null, short: { protein: 0, kcal: 0 }, ...more })})`);
const planned = { name: 'Push day', done: false, started: false }, done = { name: 'Push day', done: true, started: true };

test('with a score the card says nothing about the day, and has at most one button', () => {
  const app = openApp(), says = (button, more) => assert.deepEqual(message(app, more), { line: '', sub: '', button });
  for (const band of ['Go', 'Ease off', 'Rest']) {
    says('workout', { workout: planned, d: day({ band }) });
    says(null, { d: day({ band }) }); // a rest day
  }
  says('foods', { workout: done, short: { protein: 40, kcal: 900 } });
  says('foods', { workout: done, short: { protein: 0, kcal: 1300 } });
  says(null, { workout: done });
  says(null, { short: { protein: 40, kcal: 0 } });
  says(null, { past: true, workout: done, short: { protein: 40, kcal: 0 } });
  says(null, { past: true, workout: planned });
});

test('with no score the card says what is missing and why, whatever the workout', () => {
  const app = openApp(), none = day({ ready: undefined, band: undefined, readyDiff: undefined, why: 'noSleep' });
  const noSleep = { line: 'No ATP today.', sub: 'No sleep was recorded last night. Wear your watch to bed.' };
  assert.deepEqual(message(app, { d: none, workout: planned }), { ...noSleep, button: 'workout' });
  assert.deepEqual(message(app, { d: none }), { ...noSleep, button: null });
  assert.deepEqual(message(app, { d: none, workout: done, short: { protein: 40, kcal: 0 } }), { ...noSleep, button: 'foods' });
  const learning = day({ ready: undefined, band: undefined, learning: true, nights: 4, nightsNeeded: 7 });
  assert.deepEqual(message(app, { d: learning }), { line: 'Learning your usual.', sub: 'ATP needs 7 nights. 4 are in.', button: null });
  assert.deepEqual(message(app, { d: { readings: false }, workout: planned }),
    { line: 'No readings yet.', sub: 'Wear your watch to bed and through the day.', button: 'workout' });
  assert.deepEqual(message(app, { d: { state: 'unlinked' }, workout: planned }),
    { line: 'Connect Apple Health.', sub: 'Today reads your sleep and heart readings from it.', button: 'health' });
  assert.deepEqual(message(app, { d: { state: 'failed' }, workout: planned }),
    { line: 'Today could not be worked out.', sub: 'Unlock the phone, then try again.', button: 'retry' });
  assert.deepEqual(message(app, { past: true, d: none, workout: done }), { line: 'No ATP that day.', sub: 'No sleep was recorded that night.', button: null });
});

test('the score’s name is the one in FuelCore', () => {
  const app = openApp();
  assert.match(read('apple/FuelCore/Sources/FuelCore/BodyScores.swift'), new RegExp(`public static let name = "${app.run('SCORE')}"`));
});

test('the website has no Today: it opens on Foods, with the gear there', async () => {
  const app = openApp(bodyStorage());
  assert.equal(app.run('ui.tab'), 'foods');
  app.run("ui.tab='today';render()");
  assert.equal(app.run('ui.tab'), 'foods');
  assert.equal(app.run("document.body.classList.contains('web')"), true);
  assert.match(app.screen(), /<h1>Foods<\/h1>[\s\S]*aria-label="Settings[^"]*"/);
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /‹ Foods</);
  await app.tap('home');
  assert.equal(app.run('ui.tab'), 'foods');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.doesNotMatch(app.screen(), /Show Body/);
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

test('Today shows the three drawings with their names, one button, My day and six readings, and no food', async () => {
  const { app, phone, k } = await openBody();
  assert.deepEqual(phone.asked, [k]);
  addProgramTo(app);
  app.run(`S.log['${k}']={entries:[{id:'m',slot:'Lunch',name:'Test stew',g:300,kcal:640,p:50,c:40,f:12}]};render()`);
  const name = firstDay(app), seen = words(app.screen());
  assert.match(seen, /^Today [A-Z][a-z]{2}, [A-Z][a-z]{2} \d+/);
  assert.deepEqual(drawings(app), [['84%', '84'], ['12.6', '12.6']], 'what VoiceOver says, and what is drawn');
  // a button is read as one, and the check that opens the iPhone app looks for each score at its start
  assert.deepEqual([...app.screen().matchAll(/data-id="(?:sleep|load)" aria-label="([^"]+)"/g)].map(m => m[1]),
    ['84%, Sleep, 7:42 h of the 8:00 h needed. Open Sleep', '12.6, Load, aim 11.5 to 14.5. Open Load']);
  const steps = read('test/apple/Phone/OpenPhone.swift');
  assert.ok(steps.includes('sleep + "%, Sleep"') && steps.includes('load + ", Load"'));
  assert.match(seen, /\d Sleep 7:42 of 8:00 ATP Load aim 11\.5–14\.5 Start workout My day/);
  assert.match(seen, new RegExp(`My day Sleep 11:05 PM to 6:47 AM \\. Open Sleep Walk 7:30 to 8:05 AM 3\\.4 Load \\. Open Walk Strength training 18 sets, 70 minutes 11\\.2 Load \\. Open Strength training ${name} Planned, \\d+ sets Not done yet Health today, against usual Edit`));
  assert.match(seen, /This week$/);
  assert.doesNotMatch(seen, /kcal left|protein left|Test stew|Breakfast|Lunch/);
  assert.equal(app.screen().match(/class="btn pri/g).length, 1);
  assert.equal(app.screen().match(/class="tor\b/g).length, 1);
  assert.match(app.screen(), /class="tor atp" data-eyes="happy"/);
});

test('My day shows a finished workout on lime, and the card opens Foods while food is short', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  const name = firstDay(app), seen = words(app.screen());
  assert.match(seen, /aim 11\.5–14\.5 Open Foods My day/);
  assert.match(seen.split('My day')[1], new RegExp(name));
  assert.match(app.screen(), /class="bi limeg sm"|class="bi limeg"/, 'a workout done in mTOR is on lime');
  assert.doesNotMatch(seen, /Not done yet/);
  await app.tap('tab', { t: 'foods' });
  assert.equal(app.run('ui.tab'), 'foods');
});

test('a day marked Rest day on Foods has no planned workout', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  app.run(`(S.log['${k}']||={entries:[]}).train=false;render()`);
  const seen = words(app.screen());
  assert.match(seen, /aim 11\.5–14\.5 My day/, 'nothing under the drawings');
  assert.doesNotMatch(seen, /Not done yet|Start workout/);
});

test('on a day that says Rest, Start workout is not lime', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  const button = band => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, { band }))); return app.screen().match(/<button class="(btn[^"]*)"[^>]*>Start workout/)[1]; };
  assert.equal(button('Go'), 'btn pri full');
  assert.equal(button('Ease off'), 'btn pri full');
  assert.equal(button('Rest'), 'btn full');
});

// docs/today-health.md, "Tor is the ATP score".
const torOn = app => {
  const svg = app.screen().match(/<svg class="tor atp"[\s\S]*?<\/svg>/)[0];
  return { eyes: svg.match(/data-eyes="(\w+)"/)[1], fill: svg.match(/class="blob"[^>]*?style="fill:var\(--(\w+)\)/)[1],
    says: svg.match(/>([\d-]+)<\/text><\/svg>/)[1], flexed: svg.includes('class="arms"'), dashed: svg.includes('stroke-dasharray'), svg };
};
const torDay = async () => {
  const { app, k } = await openBody();
  const show = more => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, more))); const { svg, ...tor } = torOn(app); return tor; };
  return { app, k, show };
};

test('Tor has the ATP word’s colour and eyes, the number inside, and no % sign', async () => {
  const { app, show } = await torDay(), off = { flexed: false, dashed: false };
  assert.deepEqual(show({ load: 4.2 }), { eyes: 'open', fill: 'lime', says: '72', ...off });
  assert.deepEqual(show({ load: 4.2, ready: 48, band: 'Ease off' }), { eyes: 'half', fill: 'sun', says: '48', ...off });
  assert.deepEqual(show({ load: 4.2, ready: 30, band: 'Rest' }), { eyes: 'shut', fill: 'coral', says: '30', ...off });
  assert.doesNotMatch(torOn(app).svg, /%/);
  // three figures are written smaller, to stay inside
  show({ ready: 100 });
  assert.match(torOn(app).svg, /font-size="17\.6"[^>]*>100</);
  // no score: white, a dashed line, shut eyes with a z and two dashes
  assert.deepEqual(show({ ready: undefined, band: undefined, why: 'noSleep' }), { eyes: 'shut', fill: 'white', says: '--', flexed: false, dashed: true });
  assert.match(torOn(app).svg, /M40\.500 8\.500h3\.500l-3\.500 4h3\.500/, 'the sleeping z');
});

test('Tor flexes once that day’s Load is inside its aim, never on Rest', async () => {
  const { show } = await torDay(), flexed = (load, more) => show({ load, loadFrom: 11.5, loadTo: 14.5, ...more }).flexed;
  assert.equal(flexed(11.4), false);
  assert.equal(flexed(11.5), true, 'the start of the aim is inside it');
  assert.equal(flexed(14.5), true, 'the end of the aim is inside it');
  assert.equal(flexed(14.54), true, 'it shows as 14.5, the end of the aim');
  assert.equal(flexed(14.6), false);
  assert.equal(flexed(undefined), false);
  assert.equal(flexed(12.6, { loadFrom: undefined, loadTo: undefined }), false, 'no aim');
  assert.equal(flexed(12.6, { ready: undefined, band: undefined }), false, 'no score');
  assert.equal(show({ load: 5, loadFrom: 0, loadTo: 7, ready: 30, band: 'Rest' }).flexed, false, 'never on Rest');
  assert.deepEqual(show({ load: 12.6, ready: 48, band: 'Ease off' }), { eyes: 'happy', fill: 'sun', says: '48', flexed: true, dashed: false });
});

test('a past day has its own Tor', async () => {
  const { app, k } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()');
  assert.notEqual(before, k);
  app.context.window.fuelBody(JSON.stringify(bodyDay(before, { ready: 30, band: 'Rest', load: 4.2 })));
  const { eyes, fill, says } = torOn(app);
  assert.deepEqual({ eyes, fill, says }, { eyes: 'shut', fill: 'coral', says: '30' });
});

test('ATP opened shows Tor in place of the circle, and keeps the learning and no-score words', async () => {
  const { app, k } = await openBody();
  await app.tap('readyOpen');
  assert.equal(torOn(app).flexed, true);
  assert.match(torOn(app).svg, /role="img" aria-label="ATP 72 percent"/);
  assert.doesNotMatch(app.screen(), /class="dial(?! cdial)/);
  app.context.window.fuelBody(JSON.stringify(learningDay(k)));
  assert.equal(torOn(app).dashed, true);
  assert.match(words(app.screen()), /Learning your usual ATP needs 7 nights\. 4 are in\./);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { ready: undefined, band: undefined, why: 'noSleep' })));
  assert.equal(torOn(app).dashed, true);
  assert.match(words(app.screen()), /No ATP today: no sleep was recorded last night\./);
});

// docs/today-pages.md, task 1: every card on Today opens a page, which so far holds its name and its number
const shellOf = app => words(app.screen());
const doors = app => [...app.screen().matchAll(/data-a="cardOpen" data-id="(\w+)"/g)].map(m => m[1]);

test('every card on Today opens a page with the day, its name and its number, and the way back', async () => {
  const { app, k } = await openBody();
  assert.deepEqual(doors(app), ['sleep', 'load', 'sleep', 'workout', 'workout', 'hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn']);
  const day = app.run(`niceDate('${k}')`);
  for (const [id, says] of [['sleep', 'Sleep 7:42 asleep.'], ['load', 'Load On aim Aim 11.5 to 14.5'], ['hrv', 'Heart rate variability 62 ms'],
    ['resting', 'Resting heart rate 51 bpm'], ['breathing', 'Breathing rate 14.1 breaths a minute'], ['onTime', 'Sleep on time 78 %'],
    ['steps', 'Steps 8,420 steps so far'], ['burn', 'Burn 2,710 kcal so far'], ['wrist', 'Wrist temperature 34.6 °C'], ['vo2max', 'VO2 max 46.2 ml/kg/min'],
    ['weight', 'Weight 179.9 lb']]) {
    await app.tap('cardOpen', { id });
    assert.ok(shellOf(app).startsWith(`${day} ${says}`), `${id}: ${shellOf(app)}`);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to Today"/);
    // the Load page has its number in the heart
    if (id === 'load') assert.match(app.screen(), /aria-label="Load 12\.6, aim 11\.5 to 14\.5"/);
    await app.tap('cardClose');
    assert.match(app.screen(), /class="cell"/);
  }
  const walk = app.screen().match(/data-id="workout" data-w="([^"]+)" data-name="Walk"/)[1];
  await app.tap('cardOpen', { id: 'workout', w: walk, name: 'Walk' });
  assert.equal(shellOf(app), `${day} Walk 3.4 Load 7:30 to 8:05 AM, 35 minutes Reading this workout…`);
  // the Today tab leaves the page too
  await app.tap('tab', { t: 'today' });
  assert.match(app.screen(), /class="cell"/);
});

test('a card with two dashes still opens, and before Apple Health is connected nothing does', async () => {
  const { app } = await openBody(emptyDay);
  assert.deepEqual(doors(app), ['sleep', 'load', 'hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn']);
  await app.tap('cardOpen', { id: 'hrv' });
  assert.match(shellOf(app), /Heart rate variability –– No heart rate variability last night\./);
  app.run(`localStorage.removeItem(HEALTH_ON);render()`);
  assert.deepEqual(doors(app), []);
  assert.doesNotMatch(app.screen(), /class="go"|class="mc"/);
});

// docs/today-pages.md, task 3: a page for each health reading
// Opens a reading's page on the day shown, and answers it as the app would. `more` changes the answer.
const openReading = async (app, id, day, more) => {
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('cardOpen', { id });
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(day.k, id, day, more)));
  return words(app.screen());
};
const READINGS = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'wrist', 'vo2max', 'weight'];
const chipOf = html => (html.match(/<span class="chip[^"]*">(?:<svg[\s\S]*?<\/svg>)?[^<]*<\/span>/) || [''])[0];
const withNumber = (k, id, number, more) => bodyDay(k, { ...more, numbers: bodyDay(k).numbers.map(n => n.id === id ? number(n) : n) });
const without = (k, id, more) => withNumber(k, id, ({ usual }) => ({ id, ...(usual != null && { usual }) }), more);
// what a chart or a card was never to be given
const NOTHING_IN_IT = { week: undefined, month: undefined, half: undefined, low: undefined, high: undefined, full: undefined, rest: undefined, moving: undefined, last7: undefined, last30: undefined };

test('a reading\'s page shows the number and the chip of its tile', async () => {
  const { app, k, phone } = await openBody();
  app.run('S.weights[today()]=81.6');
  const day = bodyDay(k);
  app.context.window.fuelBody(JSON.stringify(day));
  for (const id of READINGS) {
    const tile = app.run(`healthCell(bodyDays['${k}'].numbers.find(n=>n.id==='${id}'),true)`);
    await openReading(app, id, day);
    const top = app.screen().split('class="card bcard rnow"')[1].split('<div class="card')[0];
    assert.equal(top.match(/<b>([^<]*)<\/b>/)[1], tile.match(/<p><b>([^<]*)<\/b>/)[1], id);
    // the tile shows the number alone, and gives VoiceOver the page's words
    assert.equal(chipOf(top), chipOf(tile.replace(/<span aria-hidden="true">[^<]*<\/span><span class="sr">([^<]*)<\/span>/, '$1')), id);
    assert.ok(chipOf(top), id);
    assert.equal(phone.readings.at(-1), `${id} ${k}`);
    await app.tap('cardClose');
  }
});

test('a reading\'s page says what it is now, whether that is normal, how it moved and what to do', async () => {
  const { app, k } = await openBody();
  app.run('S.weights[today()]=81.6');
  const page = async id => { const said = await openReading(app, id, bodyDay(k)); await app.tap('cardClose'); return said; };
  assert.equal(await page('hrv'), app.run(`niceDate('${k}')`) + ' Heart rate variability 62 ms 4 above usual '
    + 'Against your usual Inside your normal range. last night your usual normal range 30 90 Usual 58 ms. Normal 53 to 64. '
    + 'How it has moved Back above your usual after a low of 46 ms on Saturday. Week Month 6 months normal range your usual Last 7 nights 55 ms, 3 below usual Last 30 nights 58 ms, 1 above the 30 before '
    + 'What you can do Nothing to fix. A hard session fits today. How ATP uses this reading '
    + 'What heart rate variability is The small changes in time between heartbeats, read while you sleep. Higher usually means your body has recovered. Your normal range is where half of your last 30 nights were.');
  const says = {
    resting: [/Lower usually means your body has recovered\./, /Usual 52 bpm\. Normal 50 to 54\./, /Last 7 nights 53 bpm, 1 above usual Last 30 nights 52 bpm, same as the 30 before What you can do Nothing to fix\. A resting heart rate 5 bpm or more above your usual is a sign to go easier that day\. How ATP/],
    breathing: [/14\.1 breaths a minute Same as usual/, /Inside your normal range\./, /What you can do Nothing to do\. A jump of 1 breath a minute or more can come before you feel ill\. Take that day easy\./],
    onTime: [/as the mean of your last 7 nights\./, /last 7 nights your usual/, /Usual 81%\. Normal 74 to 88\./, /half of your last 30 single nights were\.$/, /Each dot is one night\. Last night 78%, 3 below usual/, /Be asleep by 10:50 PM tonight\. That gets you the 7:55 you need\. The same bedtime every night raises this number most\. Open Sleep What sleep on time is /],
    steps: [/8,420 steps so far 680 below usual/, /Against your usual 680 steps behind a usual day at 2:10 PM\. Half of your last 30 days ended between 9,300 and 12,600\. How it has moved/, /usual day, 11,200 today so far Last 6 full days 10,000 a day, 1,200 below usual Last 30 days 11,200 a day, 400 above the 30 before/, /A short walk gets you back to a usual day\. Steps are in none of the three scores\. A brisk walk can add to Load through heart rate\. Open Load Where your steps come from Steps today/],
    burn: [/2,710 kcal so far 70 above usual/, /At rest 1,810 kcal Moving 900 kcal/, /Against your usual 70 kcal ahead of a usual day at 2:10 PM\. Half of your last 30 days ended between 2,480 and 2,820\. How it has moved/, /Nothing to do here\. Your kcal target on Foods uses its own, corrected figure, so it can differ from this one\. Open Foods What burn is /],
    wrist: [/Close to your usual\. last night your usual never a notice/, /A notice on Today needs two things: more than 0\.5 °C from your usual, and far more than your nights usually differ\./, /Nothing to do\. More than 0\.5 °C above your usual can come before you feel ill\. Take that day easy\. What wrist temperature is /],
    vo2max: [/Your usual is 45\.8\. The mean of the readings before this one\. It has no normal range\./, /Month 6 months your usual One mark a month, its mean\. It is not taken every day, so there is no week\. Readings in 6 months 14 Latest before this 45\.8 on/, /Nothing to do today\. Apple estimates it from an outdoor walk, run or hike with your watch\. What VO2 max is /],
    weight: [/179\.9 lb 0\.9 below usual Against your usual Your usual is 180\.8 lb\. The mean of your weigh-ins in the 30 days before\. Neither side is good or bad\. How it has moved Progress already draws your weight\. Weight chart What you can do Nothing to do\. Weigh at the same time each morning, so the days compare\.$/],
  };
  for (const [id, wanted] of Object.entries(says)) {
    const said = await page(id);
    for (const words of wanted) assert.match(said, words, id);
    assert.doesNotMatch(said, /What moved it|undefined|NaN|null/, id);
  }
  // VO2 max, weight and wrist temperature have no week and no ATP row, and hours of sleep has the Sleep page
  assert.doesNotMatch(await page('vo2max'), / Week /);
  assert.doesNotMatch(await page('wrist'), /uses this reading/);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.match(shellOf(app), / Sleep 7:42 asleep\. .*How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
});

test('what to do keeps to the day\'s ATP, and a past day is given no advice for today', async () => {
  const { app, k } = await openBody();
  const low = id => ({ hrv: 45, resting: 58, breathing: 15.2, wrist: 35.3 })[id];
  const off = (id, more) => withNumber(k, id, n => ({ ...n, value: low(id), diff: Math.round((low(id) - n.usual) * 10) / 10, tone: 'look' }), more);
  for (const [id, more, title] of [
    ['hrv', {}, 'A hard session still fits today.'], ['hrv', { band: 'Ease off' }, 'Go easier today.'], ['hrv', { band: 'Rest' }, 'Rest today.'],
    ['hrv', { band: undefined, ready: undefined }, 'Go easier today.'], ['resting', {}, 'Go easier today.'], ['breathing', {}, 'Take today easy.'], ['wrist', {}, 'Take today easy.'],
  ]) {
    assert.match(await openReading(app, id, off(id, more)), new RegExp(`What you can do ${title.replace('.', '\\.')}`), `${id} ${more.band}`);
    await app.tap('cardClose');
  }
  assert.match(await openReading(app, 'resting', bodyDay(k)), /last night your usual/);
  await app.tap('cardClose');
  await app.tap('bodyStep', { n: -1 });
  const before = app.run('addDays(today(),-1)');
  const past = await openReading(app, 'hrv', bodyDay(before));
  assert.match(past, /that night your usual/);
  assert.match(past, /What you can do Nothing to fix\. How ATP uses this reading What heart/);
  await app.tap('cardClose');
  const steps = await openReading(app, 'steps', bodyDay(before));
  assert.match(steps, /8,420 steps 680 below usual .* Where your steps come from Steps that day, from your watch and iPhone\.$/);
  assert.match(steps, /Last 7 days|Last 6 full days/);
  assert.match(steps, /What you can do Nothing to do\./);
});

test('a reading\'s page with no number says why, and shows what there still is', async () => {
  const { app, k } = await openBody();
  const night = { asleep: undefined, ready: undefined };
  const hrv = await openReading(app, 'hrv', without(k, 'hrv', night));
  assert.match(hrv, /–– No heart rate variability last night\. No sleep was recorded, and this is read while you sleep\./);
  assert.match(hrv, /Your usual Your usual is 58 ms\. your usual normal range 30 90 Normal 53 to 64\./);
  assert.match(hrv, /No reading today\. The six days before are below\./);
  assert.match(hrv, /What you can do Wear your watch tonight\. Charge it before bed, so it lasts the night\. Today has no ATP either\. ATP needs this reading\. What heart rate variability is /);
  assert.doesNotMatch(hrv, /No usual yet|last night your usual/);
  await app.tap('cardClose');
  // a night with sleep and no reading is not blamed on the sleep
  assert.match(await openReading(app, 'resting', without(k, 'resting')), /No resting heart rate last night\. Apple Health has none for last night\./);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'onTime', without(k, 'onTime', night)), /No sleep times for last night\. No sleep was recorded, so there are no times to compare\./);
  await app.tap('cardClose');
  for (const [id, word, usually, used] of [
    ['steps', 'steps', '9,100 steps', 'Steps are in none of the three scores\\. A brisk walk can add to Load through heart rate\\. Open Load'],
    ['burn', 'burn', '2,640 kcal', 'Your kcal target on Foods uses its own, corrected figure, so it can differ from this one\\. Open Foods'],
  ]) {
    const said = await openReading(app, id, without(k, id), { rest: undefined, moving: undefined });
    assert.match(said, new RegExp(`No ${word} yet today\\. Apple Health has none from your watch or iPhone\\.`), id);
    assert.match(said, new RegExp(`Your usual A usual day has ${usually} by 2:10 PM\\.`), id);
    assert.match(said, new RegExp(`What you can do Wear your watch through the day\\. ${used} W`), id);
    assert.doesNotMatch(said, /today so far|At rest/, id);
    await app.tap('cardClose');
  }
  // no weigh-in this day: log one. With none ever, the page is its first card
  app.run("S.weights[addDays(today(),-3)]=81.6");
  const weight = await openReading(app, 'weight', without(k, 'weight'));
  assert.match(weight, /No weigh-in today\. .*What you can do Log your weight\. Weigh at the same time each morning, so the days compare\. Log weight$/);
  assert.match(app.screen(), new RegExp(`data-a="weigh" data-k="${k}"`));
  await app.tap('cardClose');
  app.run('S.weights={}');
  const never = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id }) => ({ id })) });
  assert.match(await openReading(app, 'weight', never), /Weight –– No weigh-in yet\. Log one to see it here\. Log weight$/);
  assert.equal((app.screen().match(/class="card (?!bcard openrow)/g) || []).length, 1);
  assert.match(app.screen(), new RegExp(`data-a="weigh" data-k="${k}"`));
  await app.tap('cardClose');
  // nothing on any day: the first card alone, with what to do
  const nothing = await openReading(app, 'wrist', never, NOTHING_IN_IT);
  assert.match(nothing, /No wrist temperature last night\. .* Wear your watch to bed\. What wrist temperature is The temperature of your wrist while you slept\. A change from your usual says more than the number\.$/);
  assert.equal((app.screen().match(/class="card (?!bcard openrow)/g) || []).length, 1);
  await app.tap('cardClose');
  const vo2 = await openReading(app, 'vo2max', never, { ...NOTHING_IN_IT, count: undefined, before: undefined });
  assert.match(vo2, /VO2 max –– No VO2 max yet\. Apple estimates it from an outdoor walk, run or hike with your watch\. What VO2 max is /);
});

test('a VO2 max page with none in the last 30 days does not say there is none yet', async () => {
  const { app, k } = await openBody();
  const empty = without(k, 'vo2max');
  empty.numbers = empty.numbers.map(n => n.id === 'vo2max' ? { id: n.id } : n);
  const marks = [45, 46, null].map(value => ({ k, value }));
  const said = await openReading(app, 'vo2max', empty, { ...NOTHING_IN_IT, nights: 0, nightsNeeded: 2, count: 2, before: { k, value: 46 },
    month: { marks: [{ k, value: null }], title: 'No reading in these 30 days.' }, half: { marks, title: 'Up 1 since August.' } });
  assert.match(said, /–– No VO2 max in the last 30 days\. /);
  assert.match(said, /Learning your usual\. 0 of 2 earlier readings from the last 30 days are in\./);
  assert.match(said, /Up 1 since August\. .*Readings in 6 months 2 Latest 46\.0 on/);
  assert.doesNotMatch(said, /No VO2 max yet|before this/);
});

test('a resting heart rate from Apple\'s value for the day is not called one from sleep', async () => {
  const { app, k } = await openBody();
  const said = await openReading(app, 'resting', withNumber(k, 'resting', n => ({ ...n, daily: true })));
  assert.match(said, /51 bpm 1 below usual Apple’s value for the day Against .* What resting heart rate is Apple’s value for the day, because your sleep gave no steady heart rate\. Lower usually means your body has recovered\./);
  assert.doesNotMatch(said, /while asleep/);
});

test('far behind on steps, a walk is not said to close the gap', async () => {
  const { app, k } = await openBody();
  const said = await openReading(app, 'steps', withNumber(k, 'steps', n => ({ ...n, value: n.usual - 6000, diff: -6000 })));
  assert.match(said, /What you can do A walk would add to your day\./);
  assert.doesNotMatch(said, /gets you back/);
});

test('with too few nights for a usual, the page says how many are in', async () => {
  const { app, k } = await openBody();
  const learning = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })) });
  const few = { ...NOTHING_IN_IT, nights: 3, nightsNeeded: 7, week: { marks: [55, 61, 62].map((value, i) => ({ k, value })), title: 'Three nights so far.' }, month: { marks: [], title: '' }, half: { marks: [], title: '' } };
  const said = await openReading(app, 'hrv', learning, few);
  assert.match(said, /62 ms No usual yet /);
  assert.match(said, /Learning your usual\. 3 of 7 earlier nights are in\. Once 7 are in, this page says whether a reading is normal for you\. How it has moved Three nights so far\. What heart rate variability is The small changes in time between heartbeats, read while you sleep\. Higher usually means your body has recovered\.$/);
  assert.doesNotMatch(app.screen(), /class="seg"|class="rbar"/);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'steps', learning, few), /Learning your usual\. 3 of 7 earlier days are in\./);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'vo2max', learning, { ...few, nights: 1, nightsNeeded: 2 }), /Learning your usual\. 1 of 2 earlier readings from the last 30 days is in\. How it has moved/);
});

test('Week, Month and 6 months change the chart and its title', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  await app.tap('readingSpan', { s: 'month' });
  assert.match(words(app.screen()), /Level all month, inside your normal range\..*One mark a day\. Touch the chart for values\./);
  await app.tap('readingSpan', { s: 'half' });
  assert.match(words(app.screen()), /Level over 6 months\..*One mark for each 7 days, their mean\. Touch the chart for values\./);
  await app.tap('readingSpan', { s: 'nonsense' });
  assert.match(words(app.screen()), /Level over 6 months\./);
});

test('a page opened from a reading\'s page goes back to it, and a tap on the tab leaves them all', async () => {
  const { app, k } = await openBody();
  for (const [id, act, data, title] of [['onTime', 'cardLink', { id: 'sleep' }, 'Sleep'], ['steps', 'cardLink', { id: 'load' }, 'Load'], ['hrv', 'cardReady', {}, 'ATP']]) {
    await openReading(app, id, bodyDay(k));
    const name = app.screen().match(/<h1>([^<]*)<\/h1>/)[1];
    await app.tap(act, data);
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], title);
    assert.match(app.screen(), new RegExp(`aria-label="Back to ${name}"`), id);
    await app.tap(act === 'cardReady' ? 'readyClose' : 'cardClose');
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], name);
    await app.tap('cardClose');
    assert.match(app.screen(), /class="cell"/);
  }
  await openReading(app, 'onTime', bodyDay(k));
  await app.tap('cardLink', { id: 'sleep' });
  await app.tap('tab', { t: 'today' });
  assert.match(app.screen(), /class="cell"/);
});

test('while the answer is on its way, after a failure and during an update, the page says so and keeps the tile\'s number', async () => {
  const { app, k, phone } = await openBody();
  await app.tap('cardOpen', { id: 'hrv' });
  assert.match(words(app.screen()), /62 ms 4 above usual Working out these days… What heart rate variability is /);
  app.context.window.fuelBodyReading(JSON.stringify({ ok: false, id: 'hrv', k }));
  assert.match(words(app.screen()), /These days could not be worked out\. Unlock the phone, then tap Try again\. Try again What heart rate variability is /);
  phone.readings.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.readings, [`hrv ${k}`]);
  assert.match(words(app.screen()), /Working out these days… What heart rate variability is /);
  // new readings on the phone ask for the page again, as for Today
  phone.readings.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.readings, [`hrv ${k}`]);
  // an answer for another reading or another day changes nothing
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(k, 'resting')));
  app.context.window.fuelBodyReading('not an answer');
  assert.match(words(app.screen()), /Working out these days… What heart rate variability is /);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { updating: true, at: Date.now() })));
  app.context.window.fuelBodyReading(JSON.stringify({ ok: true, id: 'hrv', k, now: bodyDay(k).numbers[0], updating: true }));
  assert.match(words(app.screen()), /62 ms 4 above usual .*Updating your readings after the update\. Keep mTOR open\. These are your last scores, from today at [^.]+\. What heart rate variability is /);
});

// docs/today-pages.md, task 5: the Sleep page
// Opens the Sleep page on the day shown, and answers it as the app would. `more` changes the answer.
const openSleep = async (day = sleepDay, more) => {
  const { app, k, phone } = await openBody(day);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.equal(phone.sleeps.at(-1), k);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, day(k), more)));
  return { app, k, phone, said: words(app.screen()) };
};
// a closed row counts too, by the name on it and the heading behind it
const cards = app => [...app.screen().matchAll(/<(?:div|details) class="card bcard(?: openrow)?"[^>]*><(?:div class="micro"|summary)>([^<]*)<(?:\/div>|svg[^>]*>(?:(?!<\/summary>).)*<\/summary>)<h2>([^<]*)<\/h2>/g)].map(m => [m[1], m[2]]);

test('the Sleep page of a full night: the parts that add up, the night, the need, the nights and the bedtime', async () => {
  const { app, said } = await openSleep();
  assert.match(said, / Sleep 6:48 asleep\. You needed 8:00\. 3 above your usual of 81\. What made 84 /);
  assert.deepEqual(cards(app), [
    ['What made 84', 'Hours cost the most: 1:12 short.'], ['Last night', '11:20 PM to 7:09 AM, awake for 1:01 of it.'],
    ['Why you needed 8:00', '3 short nights added 15 minutes.'.replace('3', 'Three')],
    ['How it has moved', 'Under 7:45 asleep on each of the last 7 nights.'], ['What you can do', 'Be asleep by 10:45 PM tonight.'],
  ]);
  assert.match(said, /Hours 51 of 60 points On time 16 of 20 points Bed 11:20 PM and up 7:09 AM\. Usual: 10:50 PM and 6:45 AM\. Asleep in bed 17 of 20 points In bed for 7:49\./);
  assert.match(said, /Deep 1:02 h Core 3:50 h REM 1:56 h Awake 1:01 h Stages are not in the score\. Why you needed 8:00 /);
  assert.match(said, /Where it starts 7:45 Short nights, the last three \+0:15 Yesterday’s Load, 6\.8, under usual \+0:00 Needed last night 8:00/);
  assert.match(said, /7:45, where your need starts Sleep, last 7 nights 80, 1 below usual Sleep, last 30 nights 81, 2 above the 30 before/);
  assert.match(said, /tonight\. The same bedtime every night also lifts On time\. How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\. Hours counts the hours asleep/);
  assert.doesNotMatch(app.screen(), /btn pri/); // no lime button
});

test('the points of the Sleep page are the Sleep of Today, or they are not shown', async () => {
  const { app, k } = await openSleep();
  app.context.window.fuelBody(JSON.stringify(sleepDay(k, { sleep: 79 })));
  assert.match(words(app.screen()), /Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k, { sleep: 79 }), { parts: [{ id: 'hours', points: 47, of: 60 }, { id: 'onTime', points: 15, of: 20 }, { id: 'inBed', points: 17, of: 20 }] })));
  assert.deepEqual(cards(app)[0], ['What made 79', 'Hours cost the most: 1:12 short.']);
});

test('a night without stages has no card for them, and before 3 nights On time is not counted', async () => {
  const { app, said } = await openSleep(sleepDay, { stages: undefined });
  assert.doesNotMatch(said, /Stages|REM|Last night [0-9]/);
  assert.equal(cards(app)[1][0], 'Why you needed 8:00');
  const early = await openSleep(sleepDay, { parts: [{ id: 'hours', points: 63, of: 75 }, { id: 'inBed', points: 21, of: 25 }], onTimeNeeded: 3, usualBed: undefined, usual: undefined, low: undefined, high: undefined, nights: 2, nightsNeeded: 7 });
  assert.match(early.said, /Learning your usual\. 2 of 7 earlier nights are in\./);
  assert.match(early.said, /Hours 63 of 75 points On time Not counted yet It needs 3 nights before this one\. The other two parts carry its points\. Asleep in bed 21 of 25 points/);
});

test('the title of the points names the part that cost the most', async () => {
  const title = async parts => cards((await openSleep(sleepDay, { parts })).app)[0][1];
  const points = (hours, onTime, inBed) => [{ id: 'hours', points: hours, of: 60 }, { id: 'onTime', points: onTime, of: 20 }, { id: 'inBed', points: inBed, of: 20 }];
  assert.equal(await title(points(58, 14, 12)), 'Time awake in bed cost the most: 1:01.');
  assert.equal(await title(points(58, 8, 18)), 'On time cost the most: bed 30 minutes late.');
  assert.equal(await title(points(58, 18, 18)), 'All three cost the same: 2 points each.');
  assert.equal(await title(points(60, 20, 20)), 'Full points in all three.');
});

test('two parts that cost the same say so in one sentence', async () => {
  const parts = [{ id: 'hours', points: 74, of: 75 }, { id: 'inBed', points: 24, of: 25 }];
  assert.equal(cards((await openSleep(sleepDay, { parts })).app)[0][1], 'Both cost the same: 1 point each.');
});

test('no night: two dashes, why, the nights before and what to do', async () => {
  const none = k => sleepDay(k, { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined, ready: undefined, band: undefined });
  const { app, said } = await openSleep(none);
  assert.match(app.screen(), />--<\/text>/);
  assert.match(said, /Sleep No sleep was recorded last night\. How it has moved/);
  assert.deepEqual(cards(app), [['How it has moved', 'No night to add. The six nights before are below.'], ['What you can do', 'Wear your watch tonight.']]);
  assert.match(said, /Charge it before bed, so it lasts the night\. Today has no Sleep score and no ATP\. Both need the night\. Be asleep by 10:45 PM for the 8:00 you need\. How Sleep is worked out /);
  // with no night on any day the page is its first card
  const never = await openSleep(none, { week: undefined, month: undefined, half: undefined, last7: undefined, last30: undefined });
  assert.deepEqual(cards(never.app), []);
  assert.match(never.said, /No sleep was recorded last night\. Wear your watch to bed\. How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
});

test('a day that is over speaks of that night and gives no bedtime', async () => {
  const { app, k, phone } = await openBody(sleepDay);
  await app.tap('bodyStep', { n: -1 });
  const before = app.run('bodyKey()');
  app.context.window.fuelBody(JSON.stringify(sleepDay(before, { tonight: undefined })));
  await app.tap('cardOpen', { id: 'sleep' });
  assert.equal(phone.sleeps.at(-1), before);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(before, sleepDay(before))));
  const said = words(app.screen());
  assert.match(said, /how well that night covered/);
  assert.deepEqual(cards(app).map(c => c[0]), ['What made 84', 'That night', 'Why you needed 8:00', 'How it has moved', 'What you can do']);
  assert.match(said, /The Load the day before, 6\.8, under usual \+0:00 Needed that night 8:00/);
  assert.match(said, /A steady bedtime lifts On time\. How Sleep is worked out /);
  assert.doesNotMatch(said, /tonight/);
});

test('while the Sleep answer is on its way, after a failure and during an update, the page says so', async () => {
  const { app, k, phone } = await openBody(sleepDay);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.match(words(app.screen()), /6:48 asleep\. Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBodySleep(JSON.stringify({ ok: false, k }));
  assert.match(words(app.screen()), /This night could not be worked out\. Unlock the phone, then tap Try again\. Try again How Sleep is worked out /);
  phone.sleeps.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.sleeps, [k]);
  // new readings on the phone ask for the page again, as for Today
  phone.sleeps.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.sleeps, [k]);
  app.context.window.fuelBodySleep('not an answer');
  assert.match(words(app.screen()), /Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBody(JSON.stringify(sleepDay(k, { updating: true, at: Date.now() })));
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k), { updating: true })));
  const said = words(app.screen());
  assert.match(said, /Updating your readings after the update\. Keep mTOR open\. These are your last scores, from today at/);
  assert.doesNotMatch(said, /What you can do/);
});

// docs/today-pages.md, task 9: what moved it
const MOVED = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'];
const moved = (app, reply) => { app.context.window.fuelBodyMoved(JSON.stringify(reply)); return movedCard(app); };
// the card in words, or '' with none
const movedCard = app => words((app.screen().match(/<div class="card bcard"><div class="micro">What moved it<\/div>[\s\S]*?(?=<div class="card bcard">|$)/) || [''])[0]);

test('What moved it stands between how it moved and what to do, and is asked for only where there is one', async () => {
  const { app, k, phone } = await openBody();
  app.run('S.weights[today()]=81.6');
  for (const id of READINGS) {
    phone.moves.length = 0;
    await openReading(app, id, bodyDay(k));
    assert.deepEqual(phone.moves, MOVED.includes(id) ? [`${id} ${k}`] : [], id);
    assert.equal(movedCard(app), '', id); // nothing until the answer is in
    if (MOVED.includes(id)) {
      moved(app, bodyMoved(k, id));
      assert.deepEqual(cards(app).map(c => c[0]).slice(-3), ['How it has moved', 'What moved it', 'What you can do'], id);
      assert.ok((app.screen().match(/class="brow mrow"/g) || []).length <= 3, id);
    }
    await app.tap('cardClose');
  }
});

test('each row has what it was, what it usually does and how many days stand behind it', async () => {
  const { app, k } = await openBody();
  const page = async id => { await openReading(app, id, bodyDay(k)); const said = moved(app, bodyMoved(k, id)), html = app.screen(); await app.tap('cardClose'); return [said, html]; };
  const [hrv, html] = await page('hrv');
  assert.equal(hrv, 'What moved it An easy day yesterday is the likely reason. '
    + 'Easy day yesterday Load 6.8, usual 11.6. 9 ms '
    + 'A short night 6:48 asleep. 8 ms '
    + 'Last meal at 7:40 PM 7 ms A pattern from the 30 days before, not proof.');
  assert.match(html, /<span class="chip sun"><svg[^>]*><path d="M1 1l5 8 5-8z"\/><\/svg>8 ms/); // down, and not the good side
  assert.match((await page('resting'))[1], /<span class="chip lime"><svg[^>]*><path d="M1 1l5 8 5-8z"\/><\/svg>3 bpm/); // down is the good side
  assert.match((await page('breathing'))[0], /9 days against 17\. 0\.4 A pattern/);
  assert.match((await page('onTime'))[0], /Friday and Saturday pulled it down\. To Friday, Jan 11 Bed 11:48 PM, up 7:28 AM\. 58% .* Last night Bed 11:20 PM, up 7:09 AM\. 78% Each night/);
  assert.match((await page('steps'))[0], /9 AM to 12 PM 1,100 steps\. Your usual is 2,500\. 1,400 fewer 7 to 9 AM Your walk was in these hours\. Your usual is 3,900\. 4,950 steps Steps are kept/);
});

test('with nothing that stands out the card is one line, and with no title there is no card', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  assert.equal(moved(app, nothingMoved(k, 'hrv')), 'What moved it Nothing stands out.');
  assert.equal(moved(app, { ok: true, id: 'hrv', k, rows: [] }), '');
  assert.equal(moved(app, { ok: true, id: 'hrv', k, rows: [], updating: true }), '');
  // two rows that part the days the same way say so
  const twins = bodyMoved(k, 'hrv');
  twins.rows[1].sameAs = 'Easy day yesterday';
  assert.match(moved(app, twins), /6:48 asleep\. The same days as “Easy day yesterday”, so either could be the reason\. 8 ms/);
  // an answer for another page changes nothing, and neither does one that cannot be read
  moved(app, nothingMoved(k, 'hrv'));
  assert.equal(moved(app, bodyMoved(k, 'resting')), 'What moved it Nothing stands out.');
  app.context.window.fuelBodyMoved('not an answer');
  assert.equal(movedCard(app), 'What moved it Nothing stands out.');
});

test('What moved it says when it could not be worked out, asks again, and stays away while there is no usual or no reading of today', async () => {
  const { app, k, phone } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  app.context.window.fuelBodyMoved(JSON.stringify({ ok: false, id: 'hrv', k }));
  assert.match(words(app.screen()), /What moved it could not be worked out\. Unlock the phone, then tap Try again\. Try again What you can do/);
  phone.moves.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.moves, [`hrv ${k}`]);
  assert.doesNotMatch(words(app.screen()), /could not be worked out/);
  // new readings on the phone ask again
  phone.moves.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.moves, [`hrv ${k}`]);
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(k, 'hrv')));
  assert.notEqual(moved(app, bodyMoved(k, 'hrv')), '');
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { updating: true, at: Date.now() })));
  assert.equal(movedCard(app), '');
  await app.tap('cardClose');
  const learning = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })) });
  await openReading(app, 'hrv', learning, { ...NOTHING_IN_IT, nights: 3, nightsNeeded: 7 });
  assert.equal(moved(app, nothingMoved(k, 'hrv', 'Too few days to compare yet.')), '');
});

test('burn names the program day and adds the kcal of another app\'s workout in those hours', async () => {
  const { app, k } = await openBody();
  const time = (h, m) => app.run(`parseD('${k}').setHours(${h},${m})`);
  const walk = { name: 'Walking', load: 3.4, start: time(7, 30), end: time(8, 5) };
  const lift = { name: 'Strength training', load: 9.8, sets: 18, fuel: true, start: time(12, 10), end: time(13, 10) };
  const day = bodyDay(k, { workouts: [walk, lift] });
  app.run(`S.workouts['${k}']=[{name:'Walking',min:35,kcal:160},{name:'Strength training',min:60,kcal:420}]`);
  await openReading(app, 'burn', day);
  let said = moved(app, bodyMoved(k, 'burn'));
  assert.match(said, /12 to 2 PM Your mTOR workout was in these hours\. Your usual is 390\. 570 kcal 7 to 9 AM Your walk was in these hours\. Your usual is 220\. 370 kcal/);
  assert.match(said, /Walk, 7:30 to 8:05 AM Its own kcal from moving, as Apple Health has it\. 160 kcal Totals are/);
  assert.doesNotMatch(said, /420/); // a workout done in mTOR has none of its own
  // a program day has its own name
  await addProgramTo(app);
  app.run(`{const b=S.training.blocks['made-up-a'],id=Object.keys(b.program.exercises)[0];b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:id,name:'x',weight:20,reps:9,done:true,date:'${k}',at:${lift.start + 6e4}});render()}`);
  assert.ok(movedCard(app).includes(`${firstDay(app)} was in these hours.`));
  // never a fourth row, none for a workout outside the hours named, and none when nothing stands out
  const rows = bodyMoved(k, 'burn').rows;
  assert.doesNotMatch(moved(app, bodyMoved(k, 'burn', { rows: [...rows, { ...rows[1], name: '9 to 11 AM', from: 9, to: 11 }] })), /Its own kcal/);
  assert.doesNotMatch(moved(app, bodyMoved(k, 'burn', { rows: [rows[0]] })), /Its own kcal/);
  assert.equal(moved(app, nothingMoved(k, 'burn')), 'What moved it Nothing stands out.');
});

test('on Sleep the bedtime is a fact about the score, and only the meal is a pattern', async () => {
  const { app, k, phone } = await openSleep();
  assert.equal(phone.moves.at(-1), `sleep ${k}`);
  assert.equal(moved(app, bodyMoved(k, 'sleep')), 'What moved it A late bedtime cost you points. '
    + 'Bedtime 11:20 PM 30 minutes after your usual. It is part of the score, under On time. 30 min late '
    + 'Last meal at 7:40 PM 6 '
    + 'The bedtime is part of the score. The last meal is a pattern from the 30 days before, not proof.');
  assert.deepEqual(cards(app).map(c => c[0]).slice(-3), ['How it has moved', 'What moved it', 'What you can do']);
  // with no pattern the bedtime still shows, and claims to be none
  assert.match(moved(app, nothingMoved(k, 'sleep')), /A late bedtime cost you points\. Bedtime 11:20 PM .* 30 min late$/);
  const sleep = more => app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k), more)));
  sleep({ bedOff: -75 });
  assert.match(movedCard(app), /An early bedtime cost you points\. Bedtime 11:20 PM 1:15 before your usual\. .* 1:15 h early$/);
  // near the usual, or full points: the app's own words
  sleep({ bedOff: 14 });
  assert.equal(movedCard(app), 'What moved it Nothing stands out.');
  sleep({ parts: [{ id: 'hours', points: 44, of: 60 }, { id: 'onTime', points: 20, of: 20 }, { id: 'inBed', points: 20, of: 20 }] });
  assert.equal(movedCard(app), 'What moved it Nothing stands out.');
  sleep({ bedOff: undefined, usualBed: undefined, usual: undefined, nights: 2, nightsNeeded: 7 });
  assert.equal(movedCard(app), '');
});

test('Sleep opens from hours of sleep and from its bar on ATP, and goes back there', async () => {
  const storage = bodyStorage();
  storage.setItem('fuel.body.rows', '["asleep"]');
  const { app, k, phone } = await openBody(sleepDay, storage);
  await app.tap('cardOpen', { id: 'sleep' });
  await app.tap('cardClose');
  await app.tap('readyOpen');
  assert.match(app.screen(), /<button class="why" data-a="cardLink" data-id="sleep">[\s\S]*?Open Sleep</);
  phone.sleeps.length = 0;
  await app.tap('cardLink', { id: 'sleep' });
  assert.deepEqual(phone.sleeps, [k]);
  assert.match(app.screen(), /<h1>Sleep<\/h1>/);
  assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to ATP"/);
  await app.tap('cardClose');
  assert.match(app.screen(), /<h1>ATP<\/h1>/);
  assert.match(app.screen(), /data-a="readyClose" data-back aria-label="Back to Today"/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
});

test('the notice of a reading far from usual opens that reading, and only on Today', async () => {
  const far = k => bodyDay(k, { warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: -1.4 }] });
  const { app } = await openBody(far);
  const notices = [...app.screen().matchAll(/<button class="alert" data-a="cardOpen" data-id="(\w+)">([\s\S]*?)<\/button>/g)];
  assert.deepEqual(notices.map(m => m[1]), ['wrist', 'breathing']);
  assert.match(words(notices[0][2]), /wrist temperature was 0\.9 °C above your usual\. Open Wrist temperature$/);
  await app.tap('readyOpen');
  assert.match(app.screen(), /class="status bodywarn"><div class="alert">/);
});

test('each reading is a cell with its unit and a chip that says how far it is from the usual', async () => {
  const { app } = await openBody();
  const cells = app.screen().split('class="cells"')[1].split('This week')[0].split(/<button class="mc"[^>]*>/).slice(1);
  assert.deepEqual(cells.map(c => words(c.replace(/<div class="card">[\s\S]*/, ''))), [
    'Heart rate variability 62 ms 4 4 above usual . Open Heart rate variability',
    'Resting heart rate 51 bpm 1 1 below usual . Open Resting heart rate',
    'Breathing rate 14.1 a minute Same Same as usual . Open Breathing rate',
    'Sleep on time 78 % 3 3 below usual . Open Sleep on time',
    'Steps 8,420 so far 680 680 below usual . Open Steps',
    'Burn 2,710 kcal 70 70 above usual . Open Burn',
  ]);
  assert.deepEqual(cells.map(c => c.match(/<span class="chip ?(\w*)">/)[1]), ['lime', 'lime', '', 'sun', 'sun', '']);
  // an arrow says which way, except when it is the same
  assert.deepEqual(cells.map(c => /viewBox="0 0 12 10"/.test(c)), [true, true, false, true, true, true]);
});

test('Edit chooses the readings on Today and their order, and they stay over a reload', async () => {
  const storage = bodyStorage(), { app } = await openBody(bodyDay, storage);
  await app.tap('bodyEdit');
  assert.match(app.sheet(), /aria-label="Show Wrist temperature"/);
  for (const id of ['hrv', 'resting', 'breathing', 'steps']) await app.tap('bodyRow', { id });
  for (const id of ['wrist', 'weight', 'asleep', 'vo2max']) await app.tap('bodyRow', { id });
  await app.tap('bodyMove', { id: 'weight', n: '-1' });
  const names = a => [...a.screen().matchAll(/<div class="t">[\s\S]*?<\/svg><\/span><span>([^<]+)/g)].map(m => m[1]);
  assert.deepEqual(names(app), ['Sleep on time', 'Burn', 'Weight', 'Wrist temperature', 'Hours of sleep', 'VO2 max']);
  const seen = words(app.screen());
  // Weight is shown in the unit of the profile, with its difference worked out in that unit.
  assert.match(seen, /Weight 179\.9 lb 0\.9 0\.9 below usual/);
  assert.match(seen, /Wrist temperature 34\.6 °C 0\.1 0\.1 above usual/);
  assert.match(seen, /Hours of sleep 7:42 h 12 min 12 min above usual/);
  assert.match(seen, /VO2 max 46\.2 ml\/kg\/min 0\.4 0\.4 above usual/);
  const again = await openBody(bodyDay, storage);
  assert.deepEqual(names(again.app), names(app));
});

test('the day arrows move one day at a time, and a day with no readings says so', async () => {
  const { app, phone, k } = await openBody();
  assert.doesNotMatch(app.screen(), /aria-label="Next day"/);
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('addDays(today(),-1)');
  assert.deepEqual(phone.asked, [k, y]);
  assert.match(app.screen(), /Reading this day/);
  app.context.window.fuelBody(JSON.stringify(emptyDay(y)));
  assert.match(app.screen(), /No readings for this day\. Apple Health has nothing from the watch for it\./);
  assert.doesNotMatch(app.screen(), /class="cell"|class="cells"/);
  // An answer for another day does not take the screen over.
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  assert.match(app.screen(), /No readings for this day/);
  await app.tap('bodyStep', { n: '1' });
  assert.match(app.screen(), /class="cell"/);
  assert.equal(app.run('ui.bodyDay'), null);
});

test('while an update has the readings read again, Today says so over the last scores and their time', async () => {
  const { app, phone, k } = await openBody();
  const at = new Date(); at.setHours(7, 10, 0, 0);
  const says = 'Updating your readings after the update. Keep mTOR open.', send = b => app.context.window.fuelBody(JSON.stringify(b));
  phone.last = () => ({ at: +at, updating: true });

  // before the app has answered, and on an earlier day too
  app.run('bodyDays={};render()');
  assert.ok(words(app.screen()).includes(says));
  assert.doesNotMatch(app.screen(), /Reading this day/);

  send(bodyDay(k, { updating: true, at: +at }));
  let seen = words(app.screen());
  assert.ok(seen.includes(says + ' These are your last scores, from today at 7:10 AM. Sleep'), seen);
  assert.deepEqual(drawings(app)[0], ['84%', '84']);
  assert.equal(torOn(app).says, '72');
  assert.match(seen, /Health today, against usual Edit/);

  // those of the day before speak of that day, and give no advice for this one
  const y = app.run('addDays(today(),-1)');
  send(bodyDay(k, { updating: true, at: +at, of: y, tonight: undefined }));
  seen = words(app.screen());
  assert.match(seen, /Health that day, against usual Edit/);
  assert.doesNotMatch(seen, /Start workout/);

  // with no scores to show there is the line, and no word of a night without the watch
  send(emptyDay(k));
  assert.match(app.screen(), /No readings yet\./);
  send({ ...emptyDay(k), updating: true });
  seen = words(app.screen());
  assert.ok(seen.includes(says));
  assert.doesNotMatch(seen, /No readings|Wear your watch|last scores/);

  // with only a Load it is drawn, and the missing ATP is not put down to a night without the watch
  const bare = { ready: undefined, band: undefined, sleep: undefined, why: 'noSleep', updating: true, at: +at };
  send(bodyDay(k, bare));
  seen = words(app.screen());
  assert.match(seen, /last scores, from today at 7:10 AM\. .*Load .*No ATP yet\./);
  assert.deepEqual(drawings(app)[1], ['12.6', '12.6']);
  assert.doesNotMatch(seen, /Wear your watch|No sleep was recorded/);
  send(bodyDay(k, { ...bare, load: undefined }));
  assert.doesNotMatch(app.screen(), /last scores|class="cell"/);

  // Health gave nothing: no read is under way, and the line says where to look
  const none = 'No Health data found. Check Settings, Health, Data Access.';
  phone.last = () => ({ at: +at, updating: true, nothing: true });
  send(bodyDay(k, { updating: true, nothing: true, at: +at }));
  seen = words(app.screen());
  assert.ok(seen.includes(none + ' These are your last scores, from today at 7:10 AM. Sleep'), seen);
  assert.deepEqual(drawings(app)[0], ['84%', '84']);
  assert.doesNotMatch(seen, /Keep mTOR open/);
  assert.equal(app.run('healthLine()'), none);
  phone.last = () => ({ at: +at, updating: true });

  // the other screens with scores, when none can be worked out meanwhile
  await app.tap('bodyWeekOpen');
  app.context.window.fuelBodyWeek(JSON.stringify({ ok: false, span: app.run('ui.span') }));
  assert.ok(words(app.screen()).includes(says));
  assert.doesNotMatch(app.screen(), /Unlock the phone/);
  assert.equal(app.run('healthLine()'), says);
});

test('with no readings yet, Today stays and says to wear the watch', async () => {
  const { app } = await openBody(emptyDay);
  addProgramTo(app);
  const seen = words(app.screen());
  assert.match(seen, /^Today .*No readings yet\. Wear your watch to bed and through the day\./);
  assert.deepEqual(drawings(app), [['––', '--'], ['––', '--']]);
  assert.match(seen, /Sleep ATP Load No readings yet\..* Start workout My day .* Planned, \d+ sets Not done yet Health today, against usual Edit Heart rate variability –– \. Open Heart rate variability/);
  assert.doesNotMatch(app.screen().split('class="cells"')[1].split('This week')[0], /class="chip/);
  assert.doesNotMatch(app.screen(), /ATP is worked out|data-a="readyOpen"/);
  assert.equal(app.run('ui.tab'), 'today');
});

test('after Try again opens the data, Today asks for the day', async () => {
  const kept = new Map(), phone = bodyPhone();
  let locked = true;
  const files = {
    getItem: k => { if (locked && k === 'fuel.v1') throw new Error('locked'); return kept.get(k) ?? null; },
    setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k),
  };
  const app = openApp(bodyStorage(), undefined, files, undefined, phone);
  assert.match(app.screen(), /mTOR did not open/);
  assert.deepEqual(phone.asked, []);
  locked = false;
  await app.tap('reopen');
  assert.deepEqual(phone.asked, [app.run('today()')]);
});

test('without Apple Health, Today asks to connect it', async () => {
  const { app, phone } = made(memoryStorage());
  atHour(app, 9); // before breakfast is due
  await app.tap('tab', { t: 'today' });
  assert.deepEqual(drawings(app), [['––', '--'], ['––', '--']]);
  assert.match(words(app.screen()), /^Today .*Sleep ATP Load Connect Apple Health\. Today reads your sleep and heart readings from it\. Connect Apple Health$/);
  assert.match(app.screen(), /aria-label="Settings, 1 thing to check"/);
  assert.deepEqual(phone.asked, []);
  await app.tap('bodyHealth');
  assert.match(app.screen(), /<h1>Apple Health<\/h1>/);
});

test('a past day speaks of that day, and a day that could not be worked out can be tried again', async () => {
  const { app, phone } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('addDays(today(),-1)');
  app.context.window.fuelBody(JSON.stringify(bodyDay(y, { tonight: undefined })));
  assert.match(words(app.screen()), /aim 11\.5–14\.5 My day .* Health that day, against usual Edit .* Steps 8,420 steps 680 680 below usual/);
  app.context.window.fuelBody(JSON.stringify({ ok: false, k: y }));
  assert.match(words(app.screen()), /This day could not be worked out\. Unlock the phone, then try again\. Try again/);
  await app.tap('bodyAsk');
  assert.equal(phone.asked.filter(d => d === y).length, 2);
});

test('the gear counts what needs a look, and Settings lists it', async () => {
  const { app, k } = await openBody();
  app.run('S.meta.lastBackup=Date.now();render()');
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

test('a tap on the ATP circle or its row opens what made it, today’s Load range and tonight’s bedtime', async () => {
  const { app } = await openBody();
  await app.tap('readyOpen');
  const seen = words(app.screen());
  assert.match(seen, /ATP This morning Go 9 above your usual of 63\./);
  assert.match(seen, /last night your usual normal range/);
  assert.match(seen, /What made this morning’s 72 last night/);
  assert.match(seen, /Heart rate variability 62 ms \+7 30 90 \. Open Heart rate variability Resting heart rate 51 bpm \+2 70 40 \. Open Resting heart rate Sleep 84% \+1 40% 100% \. Open Sleep Breathing rate 14\.1 a minute 0 11 17 \. Open Breathing rate/);
  assert.match(seen, /How ATP is worked out ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on\. The chips beside each reading are points against a usual night, which scores 68\. ATP’s usual leans to recent nights, so it can differ from the usual on Today\./);
  assert.doesNotMatch(seen, /Apple’s value for the day/);
  assert.match(seen, /Today Aim for Load 11\.5 to 14\.5 0 12\.6 so far 21 You are inside the range\. Tonight /);
  assert.doesNotMatch(app.screen(), /class="chip lime">Go/, 'Tor says the band, and no sticker does');
  assert.match(seen, /Tonight Asleep by 10:50 PM For 7:55 of sleep\. How ATP/);
  assert.match(app.screen(), /aria-label="62 ms last night, usual 58 ms, normal range 51 ms to 66 ms"/);
  // Resting heart rate runs from 70 to 40, so lower is further right: 51 sits at 19 of the 30 steps.
  assert.match(app.screen(), /left:calc\(63\.3% - 6px\)/);

  const k = app.run('today()');
  const load = more => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, more))); return words(app.screen()); };
  const daily = list => list.map(x => (x.id === 'resting' ? { ...x, daily: true } : x));
  assert.match(load({ parts: daily(bodyDay(k).parts) }), /resting heart rate is Apple’s value for the day\. It can still change today\./);
  assert.match(load({ load: 2 }), /You are under the range so far\./);
  assert.match(load({ load: 15 }), /You are over the range, so take the rest of the day easy\./);
  assert.match(load({ load: 9.1, band: 'Rest', loadFrom: 0, loadTo: 9 }), /Aim for Load under 9 .* You are over the range/);
  // 12.6 of 21 is 60%, and the aim runs from 11.5 to 14.5.
  load({});
  assert.match(app.screen(), /class="sofar" style="width:60%"><\/i><i class="aim" style="left:54\.8%;width:14\.2%"/);
  // Sets with no time around them have no Load of their own.
  const untimed = load({ workouts: [{ name: 'Sets in mTOR', sets: 10, fuel: true }] });
  assert.doesNotMatch(untimed, /NaN/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
  assert.match(words(app.screen()), /Sets in mTOR 10 sets – Load/);
});

test('the page draws Load on the scale the app works it out on', () => {
  const { top } = JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json')).load;
  assert.equal(openApp().run('LOAD_TOP'), top);
});

test('a bar on ATP never starts below zero', async () => {
  const { app, k } = await openBody();
  const day = bodyDay(k);
  Object.assign(day.parts[0], { value: 22, usual: 20, low: 16, high: 24 });
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('readyOpen');
  const seen = words(app.screen());
  assert.match(seen, /Heart rate variability 22 ms \+7 0 50 \. Open Heart rate variability Resting/);
  // the usual sits where 20 is on a scale from 0 to 50
  assert.match(app.screen(), /class="mk below" style="left:calc\(40% - 6px\)"/);
});

test('under 7 nights ATP says it is learning your usual', async () => {
  const { app } = await openBody(learningDay);
  const seen = words(app.screen());
  assert.match(seen, /Learning your usual\. ATP needs 7 nights. 4 are in\./);
  assert.match(seen, /Heart rate variability 62 ms No usual yet/);
  await app.tap('readyOpen');
  const open = words(app.screen());
  assert.match(open, /Learning your usual ATP needs 7 nights\. 4 are in\./);
  assert.match(open, /No Load yet|Load 12\.6/);
  assert.doesNotMatch(open, /normal range|points against|Aim for/);
});

// docs/today-pages.md, "ATP: this morning and right now": the watch's live number, the last 7 days and the arrows.
// The made-up day is Tuesday, Jan 15, 2030, at 2:10 PM.
const local = (day, hour, minute) => new Date(2030, 0, day, hour, minute).getTime();
const TUE = '2030-01-15';
// Today, opened at `clock`, with the app's answer for it, and ATP opened from it.
const atpPage = async (more = {}, { clock = TUE + 'T14:10:00', day = bodyDay, open = true } = {}) => {
  const { app, phone } = made();
  setClock(app, clock);
  await app.tap('tab', { t: 'today' });
  const k = app.run('today()');
  const answer = extra => app.context.window.fuelBody(JSON.stringify(day(k, { week: atpDays(k), ...more, ...extra })));
  answer();
  if (open) await app.tap('readyOpen');
  return { app, phone, k, answer };
};
const liveCardOf = app => { const found = app.screen().match(/<div class="card bcard livecard">[\s\S]*?(?=<div class="card bcard weekcard">)/); return found ? words(found[0]) : null; };
const madeAt = (hour, minute, more) => ({ live: liveRecord(TUE, local(15, hour, minute), more) });

test('a record under an hour old is "Right now", with its time, its three parts, why it differs and that it can be late', async () => {
  const { app } = await atpPage(madeAt(14, 0));
  assert.equal(liveCardOf(app), 'Right now 50 Ease off Your watch had this at 2:00 PM. mTOR’s own estimate.'
    + ' Activity. Today’s Load Lowering Vitals. Readings by night and day Neutral Sleep. Last night and the week Raising'
    + ' It is below this morning’s 72, and Activity is lowering it. The morning number sets today’s aim and does not move.'
    + ' A change on your watch can show here an hour late, or later.');
  const card = app.screen().match(/<div class="card bcard livecard">[\s\S]*?(?=<div class="card bcard weekcard">)/)[0];
  assert.deepEqual([...card.matchAll(/<span class="chip ?(\w*)">(?:<svg[\s\S]*?d="M1 (\d)[\s\S]*?<\/svg>)?(\w+)/g)].map(m => [m[3], m[1], m[2]]),
    [['Lowering', 'sun', '1'], ['Neutral', '', undefined], ['Raising', 'lime', '9']], 'the arrows point the way of the mark');
  assert.match(liveCardOf((await atpPage(madeAt(13, 11))).app), /^Right now 50 /, '59 minutes old is under an hour');
});

test('an older record of today says when it was, and to open mTOR on the watch', async () => {
  const { app } = await atpPage(madeAt(9, 40, { value: 60, band: 'Go' }));
  assert.equal(liveCardOf(app), 'From your watch, earlier today It was 60, Go, at 9:40 AM. Your watch may show another number by now. Open mTOR on the watch to see it.');
  assert.doesNotMatch(liveCardOf((await atpPage(madeAt(13, 10))).app), /Right now/, 'an hour old is not under an hour');
  assert.match(liveCardOf((await atpPage(madeAt(9, 40, { value: 60, band: undefined }))).app), /It was 60, at 9:40 AM\./);
});

// Task 12: the watch also says when it last found the number unchanged.
test('a number the watch checked under an hour ago is "Right now", with the time of the check', async () => {
  const checked = (hour, minute, more) => madeAt(9, 40, { checked: local(15, hour, minute), ...more });
  assert.match(liveCardOf((await atpPage(checked(14, 5))).app), /^Right now 50 Ease off Your watch had this at 2:05 PM\. mTOR/);
  assert.match(liveCardOf((await atpPage(checked(13, 11))).app), /^Right now 50 /, '59 minutes ago is under an hour');
  assert.match(liveCardOf((await atpPage(madeAt(14, 0, { checked: local(15, 13, 0) }))).app), /had this at 2:00 PM\./, 'a check from before the change adds nothing');
});

test('an old check, or none, gives the time the number changed', async () => {
  const old = /^From your watch, earlier today It was 50, Ease off, at 9:40 AM\./;
  assert.match(liveCardOf((await atpPage(madeAt(9, 40, { checked: local(15, 13, 10) }))).app), old, 'an hour ago is not under an hour');
  for (const checked of [undefined, null, 'soon']) assert.match(liveCardOf((await atpPage(madeAt(9, 40, { checked }))).app), old);
  // also one of yesterday's numbers, checked just before midnight
  const night = await atpPage({ live: liveRecord('2030-01-14', local(14, 21, 20), { checked: local(14, 23, 55) }) }, { clock: TUE + 'T00:20:00' });
  assert.match(liveCardOf(night.app), /Nothing from today yet\. The last one was 50, on Mon, Jan 14 at 9:20 PM\./);
});

test('a check that arrives while ATP is open makes the card current, and it ages from there', async () => {
  const { app, answer } = await atpPage(madeAt(9, 40));
  assert.match(liveCardOf(app), /^From your watch, earlier today/);
  answer(madeAt(9, 40, { checked: local(15, 14, 9) }));
  assert.match(liveCardOf(app), /^Right now 50 Ease off Your watch had this at 2:09 PM\./);
  answer(madeAt(9, 40, { checked: local(15, 14, 10) }));
  assert.match(liveCardOf(app), /Your watch had this at 2:10 PM\./);
  setClock(app, TUE + 'T15:10:00');
  app.run('liveTick()');
  assert.match(liveCardOf(app), /^From your watch, earlier today It was 50, Ease off, at 9:40 AM\./);
});

test('a record from an earlier day says there is nothing from today yet, and gives the last one with its day', async () => {
  const yesterday = { live: liveRecord('2030-01-14', local(14, 21, 20), { value: 60 }) };
  const { app } = await atpPage(yesterday);
  assert.equal(liveCardOf(app), 'From your watch Nothing from today yet. The last one was 60, on Mon, Jan 14 at 9:20 PM. Open mTOR on the watch for today’s.');
  // also one under an hour old, from before midnight
  const night = await atpPage({ live: liveRecord('2030-01-14', local(14, 23, 50)) }, { clock: TUE + 'T00:20:00' });
  assert.match(liveCardOf(night.app), /Nothing from today yet\. The last one was 50, on Mon, Jan 14 at 11:50 PM\./);
});

test('with no record there is no live number yet', async () => {
  for (const live of [undefined, { at: local(15, 14, 0), value: 50 }]) { // none, and one that lacks its day
    const { app } = await atpPage({ live });
    assert.equal(liveCardOf(app), 'From your watch No live number yet. Open mTOR on the watch.');
  }
});

test('a day with no morning ATP has no live number and no bars, and keeps the days before, Load and bedtime', async () => {
  const none = k => ({ ready: undefined, band: undefined, why: 'noSleep', week: atpDays(k, [58, 66, 44, 31, 64, 77, null], 'No ATP today. The six days before are below.') });
  const { app } = await atpPage({}, { day: (k, more) => bodyDay(k, { ...more, ...none(k), ...madeAt(14, 0) }) });
  assert.equal(liveCardOf(app), 'From your watch No live number today. The watch starts from this morning’s ATP, and today has none.');
  const page = words(app.screen());
  assert.match(page, /No ATP today: no sleep was recorded last night\./);
  assert.match(page, /Last 7 days No ATP today\. The six days before are below\./);
  assert.match(page, /Today Aim for Load|Today Load 12\.6/);
  assert.match(page, /Tonight Asleep by 10:50 PM/);
  assert.doesNotMatch(page, /What made|This morning|Open Heart rate variability/);
});

test('under 7 nights ATP opened is learning your usual, keeps its bars and has no live number', async () => {
  const { app } = await atpPage(madeAt(14, 0), { day: (k, more) => learningDay(k) && { ...learningDay(k), ...more } });
  const page = words(app.screen());
  assert.match(page, /Learning your usual ATP needs 7 nights\. 4 are in\./);
  assert.match(liveCardOf(app), /No live number today\./);
  assert.match(page, /What made it .* Open Heart rate variability/);
});

test('a day before today has no live card, and its 7 days end on it', async () => {
  const { app, k } = await atpPage(madeAt(14, 0), { open: false });
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()');
  app.context.window.fuelBody(JSON.stringify(bodyDay(before, { week: atpDays(before), live: liveRecord(k, local(15, 14, 0)) })));
  await app.tap('readyOpen');
  assert.equal(liveCardOf(app), null);
  const page = words(app.screen());
  assert.match(page, /That morning Go .* 7 days to Mon, Jan 14 /);
  assert.match(page, /What made that morning’s 72/);
  assert.doesNotMatch(page, /Right now|From your watch|Last 7 days|Tonight/);
});

test('one sentence says why the live number is not the morning one, naming the parts that push its way', async () => {
  const why = async (ready, record, more = {}) => {
    const { app } = await atpPage({ ready, ...more, ...madeAt(14, 0, record) });
    return liveCardOf(app).match(/Sleep\. Last night and the week (?:Raising|Lowering|Neutral|Not known) (.*) A change on/)[1];
  };
  assert.equal(await why(40, { value: 70, activity: 'Neutral', sleep: 'Raising' }),
    'It is above this morning’s 40, and Sleep is raising it. The morning number sets today’s aim and does not move.');
  assert.match(await why(90, { value: 30, activity: 'Lowering', vitals: 'Lowering', sleep: 'Lowering' }), /^It is below this morning’s 90, and Activity, Vitals and Sleep are lowering it\./);
  assert.match(await why(90, { value: 70, activity: 'Neutral', vitals: 'Neutral', sleep: 'Neutral' }), /^It is worked out by itself from these three parts, not from this morning’s 90\./);
  assert.match(await why(72, { value: 70 }), /^To the nearest ten it is the same as this morning’s 72\./);
  assert.match(await why(40, { value: 30, activity: 'Raising', vitals: undefined, sleep: 'Neutral' }), /^It is worked out by itself/, 'a part that pushes the other way is not named');
  assert.match(await why(72, {}, { loadTo: undefined, loadFrom: undefined }), /The morning number does not move\.$/);
  const { app } = await atpPage(madeAt(14, 0, { vitals: undefined }));
  assert.match(liveCardOf(app), /Vitals\. Readings by night and day Not known/);
});

test('ATP opened keeps what it had, in order, with the live card and the last 7 days under Tor', async () => {
  const { app } = await atpPage(madeAt(14, 0));
  const page = words(app.screen());
  const places = ['This morning', 'Heart rate variability over 7 nights', 'Right now', 'Last 7 days', 'What made this morning’s 72',
    'Today Aim for Load', 'Tonight Asleep by', 'How ATP is worked out'].map(text => page.indexOf(text));
  assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), String(places));
  assert.equal(app.screen().match(/class="tor atp"[^>]*viewBox/g).length, 1, 'the big Tor is on the screen once');
});

test('the last 7 days have a Tor a day in its band, two dashes for a day with none, and the title of the app', async () => {
  const { app, k } = await atpPage({}, { day: (k, more) => bodyDay(k, { ...more, week: atpDays(k, [58, 66, 44, 31, null, 77, 72]) }) });
  const card = app.screen().match(/<div class="card bcard weekcard">[\s\S]*?(?=<div class="card bcard whycard">)/)[0];
  assert.deepEqual([...card.matchAll(/<g class="tor atp" data-band="(\w*)"/g)].map(m => m[1]), ['lime', 'lime', 'sun', 'coral', 'lime', 'lime']);
  assert.match(words(card), /Last 7 days ATP dipped after two hard days and was back by Tuesday\./);
  assert.match(card, />––<\/text><text[^>]*>S 13</);
  assert.equal(card.match(/<polyline/g).length, 2, 'the day with none breaks the line');
  assert.match(card, /aria-label="Wed, Jan 9: ATP 58, go\.[^"]*Sun, Jan 13: no ATP\./);
  assert.match(card, /<button class="row" data-a="bodyWeekOpen"><span class="nm">Week, month and 6 months<\/span><svg class="chev"/);
});

test('the row under the last 7 days opens the week view, which goes back to ATP and then to Today', async () => {
  const { app, phone, k } = await atpPage();
  await app.tap('bodyWeekOpen');
  assert.equal(phone.spans.at(-1), 'week');
  app.context.window.fuelBodyWeek(JSON.stringify(bodyWeek(k)));
  assert.match(app.screen(), /data-a="bodyWeekClose" data-back aria-label="Back to ATP"/);
  await app.tap('bodyWeekClose');
  assert.match(app.screen(), /data-a="readyClose" data-back aria-label="Back to Today"/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
  await app.tap('bodyWeekOpen');
  assert.match(app.screen(), /data-a="bodyWeekClose" data-back aria-label="Back to Today"/, 'from Today it goes back to Today');
});

test('each of the four bars opens its reading’s page, Sleep opens Sleep, and back comes to ATP', async () => {
  const { app, phone } = await atpPage(madeAt(14, 0));
  assert.deepEqual([...app.screen().matchAll(/<button class="why" data-a="cardLink" data-id="(\w+)"/g)].map(m => m[1]), ['hrv', 'resting', 'sleep', 'breathing']);
  for (const [id, title] of [['hrv', 'Heart rate variability'], ['resting', 'Resting heart rate'], ['sleep', 'Sleep'], ['breathing', 'Breathing rate']]) {
    phone.readings.length = 0;
    await app.tap('cardLink', { id });
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], title);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to ATP"/);
    assert.deepEqual(phone.readings, id === 'sleep' ? [] : [`${id} ${app.run('today()')}`], 'a reading’s page asks for its days');
    await app.tap('cardClose');
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], 'ATP');
  }
  // from a reading's page to ATP, on to a bar, and back through each to Today
  await app.tap('readyClose');
  await app.tap('cardOpen', { id: 'hrv' });
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(app.run('today()'), 'hrv', bodyDay(app.run('today()')))));
  await app.tap('cardReady');
  await app.tap('cardLink', { id: 'sleep' });
  await app.tap('cardClose');
  assert.match(app.screen(), /aria-label="Back to Heart rate variability"/);
  await app.tap('readyClose');
  await app.tap('cardClose');
  assert.match(app.screen(), /class="cell"/);
});

test('a card that ages on an open page is drawn again, and coming back to mTOR asks the app again', async () => {
  const { app, phone, k } = await atpPage(madeAt(14, 0));
  app.run('liveTick()');
  assert.match(liveCardOf(app), /^Right now/);
  setClock(app, TUE + 'T15:05:00');
  app.run('liveTick()');
  assert.match(liveCardOf(app), /^From your watch, earlier today It was 50, Ease off, at 2:00 PM\./);
  phone.asked.length = 0;
  app.context.document.hidden = false;
  app.fire('visibilitychange');
  assert.ok(phone.asked.includes(k), 'the newest record may have come in meanwhile');
});

test('new readings on the phone bring Today up to date, and nothing of it is saved in the data', async () => {
  const { app, phone, k } = await openBody();
  app.context.window.fuelScoresChanged();
  assert.deepEqual(phone.asked, [k, k]);
  app.run('save()');
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /"sleep"|"ready"|bodyDays/);
});

test('a workout from the watch brings new scores to the open screen, once it is saved', async () => {
  const watch = phoneInbox(), health = bodyPhone(), storage = bodyStorage();
  // what each ask found saved: the app works Load out from the file, not from the page
  const saved = [], lifted = () => JSON.parse(storage.getItem('fuel.v1')).training?.blocks['made-up-a'].times['0|0'] ? 'with the workout' : 'without it';
  health.body = k => { health.asked.push(k); saved.push(lifted()); };
  health.bodyWeek = s => { health.spans.push(s); saved.push(lifted()); };
  const app = openApp(storage, undefined, undefined, watch, health);
  await loadProgram(app, PROGRAM_A);
  const workout = (id, day) => entryOf(id, '2030-01-01', '12:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day },
    start: tapTime('2030-01-01', '11:00'), end: tapTime('2030-01-01', '12:00') });
  const after = entry => {
    health.asked.length = health.spans.length = saved.length = 0;
    arrive(app, watch, entry);
    return [health.asked.length, [...health.spans], [...saved]];
  };

  await app.tap('tab', { t: 'today' });
  assert.deepEqual(after(workout('w1', 0)), [1, [], ['with the workout']]);
  assert.deepEqual(after(workout('w1', 0)), [0, [], []], 'the same entry again changes nothing');
  await app.tap('bodyWeekOpen');
  assert.deepEqual(after(workout('w2', 1)), [0, ['week'], ['with the workout']]);
  await app.tap('tab', { t: 'progress' });
  assert.deepEqual(after(workout('w3', 2)), [0, ['half'], ['with the workout']]);
  await app.tap('pgOpen', { p: 'score' });
  assert.deepEqual(after(workout('w4', 3)), [0, ['month'], ['with the workout']]);
  await app.tap('tab', { t: 'foods' });
  assert.deepEqual(after(meal('m1', '2030-01-01')), [0, [], []], 'no score is on Foods');
});

test('a watch workout saved only by Try again brings new scores then', async () => {
  const watch = phoneInbox(), health = bodyPhone(), storage = bodyStorage();
  const saved = [], lifted = () => JSON.parse(storage.getItem('fuel.v1')).training?.blocks['made-up-a'].times['0|0'] ? 'with the workout' : 'without it';
  health.body = k => { health.asked.push(k); saved.push(lifted()); };
  const app = openApp(storage, undefined, undefined, watch, health);
  await loadProgram(app, PROGRAM_A);
  await app.tap('tab', { t: 'today' });
  health.asked.length = saved.length = 0;

  const free = fillUp(storage);
  arrive(app, watch, entryOf('w1', '2030-01-01', '12:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 },
    start: tapTime('2030-01-01', '11:00'), end: tapTime('2030-01-01', '12:00') }));
  assert.match(app.bar(), /Not saved/);
  await app.tap('retry');
  assert.deepEqual(saved, [], 'no save has worked, so there is nothing new to read');
  free();
  await app.tap('retry');
  assert.deepEqual(saved, ['with the workout']);
});

// BodyReads.swift needs HealthKit and UIKit, so no test here can run it. This reads what it does with a wake for new
// steps or sleep. ReadTurnsTests.swift runs what happens to a read already under way.
test('the iPhone app reads new steps and sleep also while it is in front', () => {
  const woken = read('apple/Phone/Health/BodyReads.swift').match(/private func woken\([\s\S]*?\n    \}\n/)[0];
  assert.doesNotMatch(woken, /applicationState/, 'in front or behind, it reads');
  assert.match(woken, /guard UIApplication\.shared\.isProtectedDataAvailable else \{[^}]*owed = true/, 'a locked phone owes the read');
  assert.match(woken, /update\(newReadings: true, done: done\)/);
});

async function openWeek(week = bodyWeek) {
  const opened = await openBody();
  await opened.app.tap('bodyWeekOpen');
  opened.answer = reply => { opened.app.context.window.fuelBodyWeek(JSON.stringify(reply)); return words(opened.app.screen()); };
  opened.seen = opened.answer(week(opened.k));
  return opened;
}

test('the week view opens from Today with its title, each value, Lift and today in bold', async () => {
  const { app, phone, k, seen } = await openWeek();
  assert.deepEqual(phone.spans, ['week']);
  assert.match(seen, /This week Week Month 6 months Fig\. 4 Load and ATP ATP dipped after two hard days and was back by Tuesday\. /);
  const chart = app.screen().split('wkchart')[1].split('</svg>')[0];
  assert.match(words(chart.slice(chart.indexOf('>') + 1)), /8\.6 14\.8 16\.2 4\.6 6\.8 11\.1 12\.6 58 66 44 31 64 77 72/);
  assert.deepEqual([...chart.matchAll(/class="tor atp" data-band="(\w+)"/g)].map(m => m[1]), ['lime', 'lime', 'sun', 'coral', 'lime', 'lime', 'lime']);
  assert.doesNotMatch(chart, /class="dot/);
  assert.equal(chart.match(/>Lift</g).length, 4);
  assert.equal(chart.match(/<polyline/g).length, 1);
  assert.match(chart, new RegExp(`class="b">[A-Z] ${+k.slice(8)}<`), 'today is bold');
  assert.match(seen, /Load go ease off rest/);
  await app.tap('bodyWeekClose');
  assert.match(app.screen(), /class="cell"/);
});

test('a day with no ATP breaks the line, and one with no Load has no bar', async () => {
  const { app, k, answer } = await openWeek();
  const week = bodyWeek(k);
  delete week.marks[3].ready; delete week.marks[3].band; delete week.marks[5].load;
  answer(week);
  const chart = app.screen().split('wkchart')[1].split('</svg>')[0];
  assert.equal(chart.match(/<polyline/g).length, 2);
  assert.equal(chart.match(/class="tor atp"/g).length, 6);
  assert.equal(chart.match(/<rect/g).length, 6);
  assert.doesNotMatch(chart, /NaN|undefined|null/);
  assert.match(chart, /no ATP · Load 4\.6/);
});

test('Month has a mark a day and 6 months a mark a week, and a late answer does not take the screen over', async () => {
  const { app, phone, k, answer } = await openWeek();
  await app.tap('bodySpan', { s: 'month' });
  assert.match(app.screen(), /Working out these days/);
  answer(bodyWeek(k));
  assert.match(app.screen(), /Working out these days/);
  assert.match(answer(bodyMonth(k)), /One mark a day\. Touch the chart for values\./);
  assert.equal(app.screen().match(/class="dot/g).length, 30);
  assert.equal(app.screen().match(/class="lifted" x/g).length, 10);
  await app.tap('bodySpan', { s: 'half' });
  assert.match(answer(bodyHalf(k)), /One mark for each 7 days, their mean\./);
  assert.equal(app.screen().match(/class="dot/g).length, 26);
  assert.deepEqual(phone.spans, ['week', 'month', 'half']);
  assert.match(answer({ ok: false, span: 'half' }), /These days could not be worked out\. Unlock the phone/);
  await app.tap('bodyWeekAsk');
  assert.equal(phone.spans.length, 4);
});

test('what helps and what hurts show the points on a chip and both day counts in words', async () => {
  const { app, k, seen, answer } = await openWeek();
  assert.match(seen, /What helps Protein target hit ATP next morning, 22 days against 8 \+9 Asleep before 11 PM ATP next morning, 19 days against 11 \+7 8,000 steps or more Sleep that night, 17 days against 13 \+4 What hurts 20 or more sets for legs ATP next morning, 6 days against 24 -11/);
  assert.match(seen, /From your last 30 days of meals, workouts, steps and nights in mTOR and Apple Health\. A line shows only with 5 days or more on each side and a gap of 4 points or more\./);
  assert.match(app.screen(), /chip lime">\+9</);
  assert.match(app.screen(), /chip sun">-11</);
  const same = structuredClone(habits);
  same.helps[2].sameAs = 'Protein target hit';
  assert.match(answer(bodyWeek(k, { habits: same })), /17 days against 13\. The same days as “Protein target hit”, so either could be the reason/);
  // The protein target was hit on 22 days, and the 8 days without it are the ones under the kcal line.
  const other = structuredClone(habits);
  Object.assign(other.hurts[2], { with: 8, without: 22, sameAs: 'Protein target hit', opposite: true });
  const opposite = answer(bodyWeek(k, { habits: other }));
  assert.match(opposite, /Under 2,200 kcal ATP next morning, 8 days against 22\. Exactly the days without “Protein target hit”, so either could be the reason/);
  assert.doesNotMatch(opposite, /The same days as/);
  assert.match(answer(bodyWeek(k, { habits: { ...habits, hurts: [] } })), /What hurts Nothing stands out yet\. From your last/);
});

test('with nothing to show it says how many more days are needed', async () => {
  const { k, answer } = await openWeek();
  const none = more => answer(bodyWeek(k, { habits: { ...habits, helps: [], hurts: [], compared: 0, ...more } }));
  const next = { id: 'steps', name: '8,000 steps or more', with: 3, without: 1 };
  assert.match(none({ next }), /Too few days to compare yet The closest is “8,000 steps or more”\. It needs at least 4 more days: 3 with it and 1 without it\. From your last/);
  assert.match(none({ next: { ...next, with: 1, without: 0 } }), /at least 1 more day: 1 with it\./);
  assert.match(none({ compared: 2, next }), /No habit moved ATP or Sleep by 4 points The next habit to compare is/);
  assert.match(none({ compared: 6 }), /No habit moved ATP or Sleep by 4 points From your last/);
});

test('new readings on the phone bring the open week view up to date', async () => {
  const { app, phone, k } = await openWeek();
  app.context.window.fuelScoresChanged();
  assert.deepEqual(phone.spans, ['week', 'week']);
  assert.deepEqual(phone.asked, [k]);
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

test('every Body icon is the drawing in docs/body/source/gen.py', () => {
  const gen = read('docs/body/source/gen.py');
  const icons = html.match(/const BODY_ICONS=\{[\s\S]*?\n\};/)[0];
  const paths = [...icons.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  assert.equal(icons.match(/^ \w+:/gm).length, 15);
  assert.ok(paths.length >= 20);
  const heart = gen.match(/^HEART='([^']+)'/m)[1];
  for (const d of paths) assert.ok(gen.includes(d) || d === heart, d);
  for (const [, shape] of icons.matchAll(/<(?:circle|ellipse|rect) ([^>]*?)(?: style| class)/g)) assert.ok(gen.includes(shape.replace(/ fill="none"$/, '')), shape);
});

// docs/today-health.md: the health-first design that building tasks copy.
const todayPage = read('docs/today-health.md');
const todaySection = title => todayPage.split('\n## ' + title + '\n')[1].split('\n## ')[0];

test('docs/today-health.md gives completing a day and Usual days a place on Foods, and says skipping a meal goes', () => {
  const foods = todaySection('Foods'), built = html.match(/function foodDay\(k\)\{[\s\S]*?\n\}/)[0];
  for (const row of ['Usual days', 'Mark day complete', 'Day is complete. Tap to reopen']) {
    assert.ok(built.includes(row), row);
    assert.ok(foods.includes(row), row);
  }
  assert.match(foods, /Skipping a meal is removed/);
});

test('docs/today-health.md says where the top of the muscle aim comes from', () => {
  assert.match(todaySection('Progress'), /\*\*The top of the aim\*\* is `volume\.high`/);
  assert.doesNotMatch(todayPage, /already accepts/);
});

test('docs/today-health.md keeps food eaten off Today, but for the button to Foods', () => {
  const line = todaySection('Today').split('\n').find(l => l.startsWith('No food eaten is on Today'));
  for (const words of [/no kcal eaten, no protein meters and no meal rows/, /opens Foods while protein or kcal are short/])
    assert.match(line, words);
});

test('docs/today-health.md drops each signal line of the older watch screens, and keeps the crossed-eyes Tor', () => {
  const older = screensPage.split('\n## Watch\n')[1].split('\n## ')[0];
  const signals = [...older.matchAll(/^\| [^|]+ \| ("[^|]+) \|/gm)]
    .flatMap(m => [...m[1].matchAll(/"([^"]+)"/g)].map(q => q[1])).filter(words => /signal|Switch/.test(words));
  assert.equal(signals.length, 5);
  const changes = todaySection('What this changes in the other design files');
  for (const words of signals) assert.ok(changes.includes(`"${words}"`), words);
  assert.match(changes, /crossed eyes and a plaster stays on "mTOR did not open"/);
});

test('docs/today-health.md says what Today shows with no score, and that the Show Body switch goes', () => {
  const states = todaySection('Today').split('\n### When a score is missing\n')[1].split('\n### ')[0];
  for (const state of ['Apple Health is not connected', 'The day could not be worked out', 'No readings yet today',
    'Fewer than 7 nights of readings', 'Last night is missing']) {
    const row = states.split('\n').find(l => l.startsWith('| ' + state));
    assert.equal(row?.split('|').length, 7, `${state}: message, line, button, circles and cells`);
  }
  assert.match(states, /The Show Body switch goes away/);
});

let todayPictures;
function drawTodayHealth() {
  if (todayPictures) return todayPictures;
  const dir = mkdtempSync(join(tmpdir(), 'today-health-'));
  try {
    execFileSync('python3', ['-B', fileURLToPath(new URL('../docs/today-health/source/gen.py', import.meta.url))], { cwd: dir });
    todayPictures = Object.fromEntries(['today', 'train'].map(n => [n, readFileSync(join(dir, n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return todayPictures;
}

test('the set checks in the Train picture are 44 points, the least for a thing to tap', () => {
  const { train } = drawTodayHealth();
  const checks = [...train.matchAll(/<span class="rb(?: lime)?" style="([^"]*)"/g)].map(m => m[1]);
  assert.equal(checks.length, 2);
  for (const style of checks) assert.doesNotMatch(style, /width|height/);
  assert.match(train, /\.rb\{[^}]*width:44px;height:44px/);
});

test('the Today picture’s heading keeps only food eaten off Today, as docs/today-health.md does', () => {
  const { today } = drawTodayHealth();
  assert.doesNotMatch(today, /No kcal, protein or meals/);
  assert.match(today, /No food eaten is here any more/);
});

test('docs/today-health.md says what the watch shows before Apple Health is connected, now that Show Body goes', () => {
  const watch = todaySection('Watch');
  for (const words of ['`off` mark now means just that: Apple Health is not connected', '"No scores yet"',
    '"Connect Apple Health on your iPhone."', '`BodyFace.swift`']) assert.ok(watch.includes(words), words);
  assert.match(watch, /`docs\/watch-sync\.md` must .*`off` its new meaning/);
});

// Train: the exercise that is open, and the names in the "Next" list.
const openCard = screen => screen.match(/<h2>([^<]*)<\/h2><button class="btn round" data-a="trSheet"/)[1];
const nextRows = screen => [...(screen.match(/>Next<\/h2>([\s\S]*?)<\/div>/)?.[1] || '').matchAll(/<b>([^<]*)<\/b>/g)].map(m => m[1]);
const typeNote = async (app, s, exercise, value) => {
  await onTrain(app);
  await app.tap('trSheet', { s });
  app.fire('input', { id: 'mynote', value, dataset: { note: exercise } });
};
const freshTrain = async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  return app;
};

test('one exercise is open on Train, and a tap on a line opens another one without logging anything', async () => {
  const app = await freshTrain();
  const first = await onTrain(app);
  assert.deepEqual([openCard(first), nextRows(first)], ['Wobble press', ['Teapot row']]);
  assert.equal(first.match(/data-a="trSheet"/g).length, 1, 'one exercise has its three dots and its sets');
  const before = training(app);

  await app.tap('trOpenEx', { s: '1' });
  const then = app.screen();
  assert.deepEqual([openCard(then), nextRows(then)], ['Teapot row', ['Wobble press']]);
  assert.equal(upNext(then), 'Teapot row, set 1 of 2');
  assert.deepEqual(training(app), before);

  await app.tap('trTick', { s: '1', i: '0' });
  assert.deepEqual(training(app).blocks['made-up-a'].sets.map(x => [x.exercise, x.set, x.done]), [['teapot-row', 0, true]]);
});

test('a note typed for an exercise is saved, shows under its name and survives a reload', async () => {
  const app = await freshTrain();
  assert.doesNotMatch(await onTrain(app), /Your note/);
  await typeNote(app, '0', 'wobble-press', 'Elbows in. <Seat> at 4.');
  assert.deepEqual(training(app).notes, { 'wobble-press': 'Elbows in. <Seat> at 4.' });
  assert.match(app.screen(), /<b>Your note\.<\/b> Elbows in\. &lt;Seat&gt; at 4\./);

  const reloaded = openApp(app.localStorage);
  assert.match(await onTrain(reloaded), /<b>Your note\.<\/b> Elbows in\./);

  await typeNote(reloaded, '0', 'wobble-press', '   ');
  assert.deepEqual(training(reloaded).notes || {}, {}, 'an emptied note is not kept');
  assert.doesNotMatch(reloaded.screen(), /Your note\./);
});

test('a note stays with its exercise from workout to workout, and through the same program loaded again', async () => {
  const app = await freshTrain();
  await typeNote(app, '0', 'wobble-press', 'Seat at 4.');
  app.run('closeSheet()');
  await app.tap('trDaySheet');
  await app.tap('trCycle', { n: '1' });
  app.run('closeSheet()');
  assert.match(app.screen(), /<b>Your note\.<\/b> Seat at 4\./, 'the next cycle’s workout has it');
  await loadProgram(app, PROGRAM_A);
  assert.match(await onTrain(app), /<b>Your note\.<\/b> Seat at 4\./);
});

test('a note is in the backup and comes back from it on another phone', async () => {
  const app = await freshTrain();
  await typeNote(app, '0', 'wobble-press', 'Seat at 4.');
  const backup = app.json('backupData()');
  assert.deepEqual(backup.notes || backup.training.notes, { 'wobble-press': 'Seat at 4.' });

  const other = openApp();
  await importFile(other, JSON.stringify(backup));
  assert.deepEqual(training(other).notes, { 'wobble-press': 'Seat at 4.' });
  assert.match(await onTrain(other), /<b>Your note\.<\/b> Seat at 4\./);

  const bad = JSON.parse(JSON.stringify(backup));
  bad.training.notes = { 'wobble-press': 4 };
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(bad))})`), null);
});

test('data and backups saved before there were notes still load', async () => {
  const app = await freshTrain();
  const old = app.json('backupData()');
  assert.equal(old.training.notes, undefined);
  const other = openApp();
  await importFile(other, JSON.stringify(old));
  const screen = await onTrain(other);
  assert.equal(openCard(screen), 'Wobble press');
  assert.doesNotMatch(screen, /Your note\./);
  assert.doesNotMatch(await onTrain(openApp(app.localStorage)), /Your note\./);
});

/* ---------- Progress: this week, sets per muscle and the last 28 days (docs/today-health.md). All made up ---------- */
// The made-up program on Wednesday, Jan 16, 2030. `change` edits the program before it is loaded.
function progressPhone(change = () => {}, app = openApp()) {
  const program = JSON.parse(read('test/browser/made-up-program.json'));
  change(program);
  setClock(app, '2030-01-16T12:00:00');
  app.run(`ui.date=ui.now=today();ui.week=monday(today());addProgram(readProgram(${JSON.stringify(JSON.stringify(program))}));render()`);
  return app;
}
// n ticked sets of an exercise on one date. Each call is its own workout unless `workout` names the same one.
const did = (app, n, date, { exercise = 'wobble-press', slot = 0, workout = date, weight = 20, done = true } = {}) =>
  app.run(`for(let i=0;i<${n};i++)S.training.blocks['made-up-a'].sets.push({block:'made-up-a',cycle:0,day:'${workout}',slot:${slot},
    set:i,exercise:'${exercise}',name:'${exercise}',weight:${weight},reps:9,done:${done},date:'${date}'})`);
const onProgressPage = async app => { await app.tap('tab', { t: 'progress' }); return app.screen(); };
const muscles = app => app.json('muscleSets()');
const chips = app => Object.fromEntries(muscles(app).rows.map(m => [m.name, [m.n, m.state]]));
// A set in the program's own first slot, on a day the block really has: cycle 0, day 0.
const tickedOn = (app, n, date, more = {}) => did(app, n, date, { workout: 0, ...more });

test('a muscle counts this week’s ticked sets by the exercise’s shares, else 1 for each of its muscles', () => {
  const app = progressPhone(p => {
    p.exercises['sofa-lift'].muscles = ['Pretend', 'Sofa'];
    p.volume.muscles = ['Imaginary', 'Pretend', 'Sofa'];
  });
  did(app, 4, '2030-01-14', { workout: 0 });                                   // Monday: 4 and 2
  did(app, 3, '2030-01-15', { workout: 1, exercise: 'sofa-lift', slot: 9 });    // Tuesday: muscles only, 1 each
  did(app, 5, '2030-01-15', { workout: 1, done: false });                       // not ticked
  did(app, 7, '2030-01-11', { workout: 2 });                                    // last week
  assert.deepEqual(chips(app), { Imaginary: [4, 'Short'], Pretend: [5, 'Short'], Sofa: [3, 'Short'] });
});

test('a swapped exercise with no shares of its own counts as the programmed one', () => {
  const app = progressPhone();
  did(app, 2, '2030-01-14', { workout: 0, exercise: 'alt:mop-twirl' }); // in the wobble press’s slot
  assert.deepEqual(chips(app), { Imaginary: [2, 'Short'], Pretend: [1, 'Short'] });
});

test('a workout’s sets count on the day it began, so one begun on Sunday is last week’s', () => {
  const app = progressPhone();
  did(app, 3, '2030-01-13', { workout: 0 });
  did(app, 3, '2030-01-14', { workout: 0 });
  assert.deepEqual(chips(app), { Imaginary: [0, 'Short'], Pretend: [0, 'Short'] });
  assert.equal(muscles(app).rows[0].when, 'Last trained Jan 13.');
});

test('the three states: Short under volume.low, High over volume.high, On target from one to the other', () => {
  const at = n => {
    const app = progressPhone(p => { p.volume.low = 6; p.volume.high = 10; p.volume.muscles = ['Imaginary']; });
    did(app, n, '2030-01-14', { workout: 0 });
    const m = muscles(app).rows[0];
    return [m.state, m.off.trim()];
  };
  assert.deepEqual(at(4), ['Short', 'Short by 2.']);
  assert.deepEqual(at(6), ['On target', '']);
  assert.deepEqual(at(10), ['On target', '']); // under the file’s target of 12 and still not High: the top is high
  assert.deepEqual(at(13), ['High', '3 over.']);
});

test('without volume.high the aim is “or more” and no muscle is High, and one below low is left out', async () => {
  for (const high of [undefined, 2]) {
    const app = progressPhone(p => { p.volume.high = high; });
    did(app, 30, '2030-01-14', { workout: 0 });
    const screen = await onProgressPage(app);
    assert.match(shown(screen), /Imaginary &ensp;30 sets, aim 6 or more On target/);
    assert.doesNotMatch(screen, />High</);
  }
});

test('the card says how many muscles are short, shows three, and a row opens all of them', async () => {
  const app = progressPhone(p => { p.volume.high = 10; p.volume.muscles = ['Imaginary', 'Pretend', 'Attic', 'Cellar']; });
  did(app, 12, '2030-01-14', { workout: 0 });
  const screen = await onProgressPage(app);
  const card = shown(screen.match(/id="muscles">([\s\S]*?)id="trends"/)[1]);
  assert.match(card, /2 muscles are short Sets this week\. Imaginary/);
  assert.match(card, /Imaginary &ensp;12 sets, aim 6 to 10 High Pretend &ensp;6 sets, aim 6 to 10 On target Attic &ensp;0 sets, aim 6 to 10 Short All 4 muscles/);
  assert.doesNotMatch(card, /Cellar|Last trained/);
  await app.tap('pgOpen', { p: 'muscles' });
  const all = shown(app.screen());
  assert.match(all, /Sets per muscle This week, Mon to Sun/);
  assert.match(all, /High 2 over\. Last trained Mon\./);
  assert.match(all, /Cellar &ensp;0 sets, aim 6 to 10 Short by 6\. Not trained yet\./);
  assert.match(all, /Aims come from your program\. A set counts once it is ticked\./);
});

test('a program without the fields shows no card', async () => {
  const bare = {
    'no volume': p => { delete p.volume; },
    'no low': p => { delete p.volume.low; },
    'no muscles on any exercise': p => { for (const e of Object.values(p.exercises)) { delete e.muscles; delete e.volume; } },
  };
  for (const [name, change] of Object.entries(bare)) {
    const screen = await onProgressPage(progressPhone(change));
    assert.doesNotMatch(screen, /Sets per muscle/, name);
    assert.match(screen, /Last 28 days/, name);
  }
  assert.doesNotMatch(await onProgressPage(openApp()), /Sets per muscle/, 'no program');
});

test('with no list of muscles in the file, every muscle the exercises count for is listed', () => {
  const app = progressPhone(p => { delete p.volume.muscles; });
  assert.deepEqual(muscles(app).rows.map(m => m.name), ['Imaginary', 'Pretend']);
});

test('a day is full from 90% of its target, and today counts once it is full', async () => {
  const app = openApp();
  setClock(app, '2030-01-16T12:00:00');
  app.run(`ui.date=ui.now=today();S.targets.kcal=1000;S.targets.trainOn=false`);
  const ate = (k, kcal) => app.run(`S.log['${k}']={entries:[{id:'e${k}',slot:'Lunch',name:'Stew',g:100,kcal:${kcal},p:1,c:1,f:1}]}`);
  ate('2030-01-14', 900);
  ate('2030-01-15', 890);
  ate('2030-01-16', 500);
  let screen = await onProgressPage(app);
  assert.match(screen, />1 full day out of 2</);
  assert.equal(screen.match(/class="dish no"/g).length, 4, 'the days to come are dashed');
  assert.match(screen, /height:100%[\s\S]*height:89%[\s\S]*height:50%/);
  ate('2030-01-16', 950);
  assert.match(await onProgressPage(app), />2 full days out of 3</);
  setClock(app, '2030-01-21T12:00:00');
  assert.match(await onProgressPage(app), />No full day yet</);
});

test('the last 28 days give weight, food and a lift a line each, with what changed', async () => {
  const app = progressPhone();
  assert.match(shown(await onProgressPage(app)), /Weight No weigh-ins yet Food No complete days in 28 days Lifts No sets yet/);
  app.run(`S.targets.kcal=2000;S.targets.trainOn=false;
    S.weights['2029-12-01']=90;S.weights['2030-01-01']=83;S.weights['2030-01-16']=82;
    for(const[k,kcal]of[['2030-01-08',1900],['2030-01-15',2100],['2030-01-16',5000]])S.log[k]={complete:k!=='2030-01-16',entries:[{id:'e'+k,slot:'Lunch',name:'Stew',g:1,kcal,p:1,c:1,f:1}]}`);
  tickedOn(app, 1, '2030-01-07', { weight: 35 / 2.20462262 });
  did(app, 1, '2030-01-14', { workout: 1, weight: 45 / 2.20462262 });
  const screen = shown(await onProgressPage(app));
  assert.match(screen, /Weight 180\.8 lb Down 2\.2 lb/);
  assert.match(screen, /Food 2,000 kcal A day, on target/);
  assert.match(screen, /Wobble press 45 lb Up 10 lb/);
  assert.doesNotMatch(screen, /ATP/, 'the website has no readings');
  await app.tap('pgOpen', { p: 'lift', id: 'wobble-press' });
  assert.match(app.screen(), /<h1>Training<\/h1>[\s\S]*id="liftpick"/);
});

test('the ATP line is the last four weeks of the 6-month view against the four before, and opens its chart', async () => {
  const { app, phone } = made();
  const k = app.run('today()');
  phone.spans.length = 0;
  await app.tap('tab', { t: 'progress' });
  assert.deepEqual(phone.spans, ['half']);
  assert.match(shown(app.screen()), /ATP Reading…/);
  const reply = bodyHalf(k);
  reply.marks.forEach((m, i) => { m.ready = i < 22 ? 60 : 68; });
  app.context.window.fuelBodyWeek(JSON.stringify(reply));
  assert.match(shown(app.screen()), /ATP 68% 8 above last month/);
  await app.tap('pgOpen', { p: 'score' });
  assert.deepEqual(phone.spans, ['half', 'month']);
  app.context.window.fuelBodyWeek(JSON.stringify(bodyMonth(k)));
  assert.match(app.screen(), /aria-label="Back to Progress"[\s\S]*<h1>Last 30 days<\/h1>/);
  await app.tap('pgBack');
  assert.match(app.screen(), /<h1>Progress<\/h1>/);
  assert.equal(app.run('ui.span'), null);
});

// docs/body.md, "Watch": the three looks of the round Load part, drawn by the script a building task copies.
let loadFace;
function drawLoadFace() {
  if (loadFace) return loadFace;
  const dir = mkdtempSync(join(tmpdir(), 'load-face-'));
  const run = `
import json, runpy, sys
script, out = sys.argv[1], sys.argv[2]
sys.argv = [script, 'no-fonts', out]
g = runpy.run_path(script)
aims = [(0, 3), (4, 6), (9, 11.5), (11.5, 14.5), (16, 18)]
drawn = [{'look': look, 'load': i / 10, 'lo': lo, 'hi': hi, 'svg': g[look](i / 10, lo, hi, False, None)}
         for look in ('pulse', 'bundle') for lo, hi in aims for i in range(211)]
states = {'under': (9.8, 11.5, 14.5, False), 'over': (17.3, 11.5, 14.5, False), 'old': (9.2, None, None, True),
          'none': (None, None, None, False)}
light = [{'look': look, 'state': name, 'svg': g[look](*state, None, True)}
         for look in ('stack', 'pulse', 'bundle') for name, state in states.items()]
print(json.dumps({'drawn': drawn, 'light': light, 'page': open(out + '/2-every-state.html').read()}))`;
  try {
    const script = fileURLToPath(new URL('../docs/body/load-face/source/gen.py', import.meta.url));
    loadFace = JSON.parse(execFileSync('python3', ['-I', '-B', '-c', run, script, dir], { maxBuffer: 1 << 26 }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return loadFace;
}
const tags = (svg, name) => [...svg.matchAll(new RegExp(`<${name} [^>]*>`, 'g'))].map(m => m[0]);
const attr = (tag, name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

test('the pulse Load look shows under and over the aim, even within the same whole beat', () => {
  for (const { load, lo, hi, svg } of drawLoadFace().drawn.filter(d => d.look === 'pulse')) {
    const paths = tags(svg, 'path'), at = `Load ${load}, aim ${lo} to ${hi}`;
    const lime = paths.filter(p => attr(p, 'stroke') === '#C6F432' && attr(p, 'stroke-dasharray'));
    const sun = paths.filter(p => attr(p, 'stroke') === '#FFC736');
    assert.equal(lime.length > 0, load < lo, `${at}: dashed lime`);
    assert.equal(sun.length > 0, load > hi, `${at}: sun`);
  }
});

test('the bundle Load look keeps what is left of the aim clear of the number', () => {
  for (const { load, lo, hi, svg } of drawLoadFace().drawn.filter(d => d.look === 'bundle')) {
    const fibres = tags(svg, 'circle'), at = `Load ${load}, aim ${lo} to ${hi}`;
    const baseline = Number(attr(tags(svg, 'text')[0], 'y'));
    assert.equal(fibres.length, 19);
    for (const f of fibres) assert.ok(attr(f, 'cy') - attr(f, 'r') > baseline, `${at}: a fibre is behind the number`);
    assert.equal(fibres.some(f => attr(f, 'stroke') === '#C6F432'), load < lo, `${at}: lime ring`);
  }
});

test('the three Load looks have their own colours on a light watch face', () => {
  const { light, page } = drawLoadFace();
  assert.ok(page.includes('Light face'), 'no light face row in the picture');
  for (const { look, state, svg } of light) {
    const at = `${look}, ${state}`, number = tags(svg, 'text')[0];
    assert.equal(attr(number, 'fill'), state === 'old' || state === 'none' ? '#4A4563' : '#14102B', `${at}: number`);
    assert.ok(!svg.includes('#C6F432'), `${at}: lime cannot be seen on a light face`);
    assert.ok(!svg.includes('#3B3170') && !svg.includes('#2C2553'), `${at}: a dark face's unlit colour`);
  }
});

// docs/today-health.md, "Sleep is a mitochondrion" and "Load is a heart": the page's shapes are the ones of the scripts
// that drew the approved pictures, `bean` in docs/cell-looks/source/gen.py and `heart` in heart.py beside it.
const CELL_LOADS = [0, 2.4, 4.2, 9.8, 11.5, 12.6, 14.5, 14.6, 15.4, 17.3, 20.9, 21, null], CELL_SLEEPS = [48, 84, 100, null];
const CELL_AIMS = [[11.5, 14.5], [0, 10.5], null];
function drawCells() {
  const dir = mkdtempSync(join(tmpdir(), 'cell-looks-'));
  const run = `
import json, runpy, sys
script, repo, out = sys.argv[1], sys.argv[2], sys.argv[3]
sys.argv = [script, repo, out]
g = runpy.run_path(script)
loads, sleeps, aims = json.loads(${JSON.stringify(JSON.stringify([CELL_LOADS, CELL_SLEEPS, CELL_AIMS]))})
print(json.dumps({'sleep': [g['sleep'](v, 96) for v in sleeps],
    'load': [g['heart'](v, 'violet', aim=aim and tuple(aim)) for v in loads for aim in aims]}))`;
  try {
    const script = fileURLToPath(new URL('../docs/cell-looks/source/heart.py', import.meta.url));
    // -B and TMPDIR: it imports other drawing scripts, and nothing it writes on the way may stay behind.
    return JSON.parse(execFileSync('python3', ['-I', '-B', '-c', run, script, fileURLToPath(new URL('..', import.meta.url)), dir],
      { env: { ...process.env, TMPDIR: dir }, maxBuffer: 1 << 26 }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
// Each shape of a drawing with its place, size and paint. The page paints with the look's colours by name, in a style,
// and the script by their hex: both come out as the hex.
function shapes(svg) {
  const colours = lookColours();
  return [...svg.matchAll(/<(rect|circle|path|text) ([^>]*?)\/?>([^<]*)/g)].map(([, tag, attrs, text]) => {
    const own = Object.fromEntries([...attrs.matchAll(/(?<![\w-])([a-z-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const style = Object.fromEntries((own.style || '').split(';').filter(Boolean).map(x => x.split(':')));
    const paint = which => {
      let hex = style[which] ?? own[which], opacity = +(own[which + '-opacity'] ?? 1);
      const name = hex?.match(/^var\(--([a-z-]+)\)$/);
      if (name) hex = colours[name[1].replaceAll('-', ' ')];
      const rgba = hex?.match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/);
      if (rgba) [hex, opacity] = ['#' + rgba.slice(1, 4).map(n => (+n).toString(16).padStart(2, '0')).join(''), +rgba[4]];
      if (hex === '#fff') hex = '#FFFFFF';
      return hex === undefined || hex === 'none' ? '' : hex.toUpperCase() + (opacity < 1 ? ' ' + opacity : '');
    };
    const number = n => +Number(n).toFixed(1);
    return {
      tag, text: tag === 'text' ? text : '',
      at: ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'font-size'].map(n => (n in own ? number(own[n]) : null)),
      d: (own.d || '').replace(/-?\d*\.?\d+/g, n => ' ' + number(n)).replace(/\s+/g, ' '),
      fill: paint('fill'), stroke: paint('stroke'), width: paint('stroke') ? +(own['stroke-width'] ?? 1) : 0,
      dash: (own['stroke-dasharray'] || '').split(' ').filter(Boolean).map(Number).join(' '),
    };
  });
}

test('the Sleep and Load drawings have the shapes and colours of the approved pictures, in every state', () => {
  const app = openApp(), python = drawCells();
  // the script writes the number's size in its style
  const sized = svg => svg.replace(/(<text [^>]*?)style="[^"]*font-size:([\d.]+)px[^"]*"/, '$1font-size="$2"');
  CELL_SLEEPS.forEach((v, i) => {
    assert.deepEqual(shapes(app.run(`beanShapes(${v})`)), shapes(sized(python.sleep[i])), `Sleep ${v}`);
  });
  let i = 0;
  for (const load of CELL_LOADS) for (const aim of CELL_AIMS) {
    const page = app.run(`heartShapes(${load},${JSON.stringify(aim)})`), drawn = python.load[i++];
    assert.deepEqual(shapes(page), shapes(sized(drawn)), `Load ${load}, aim ${aim}`);
    // the tilt, which the shapes above leave out: of the walls, never of the pink, the red or the stretch of the marks
    const tilts = svg => tags(svg, '(?:path|rect)').map(t => attr(t, 'transform') || '');
    assert.deepEqual(tilts(page), tilts(drawn), `Load ${load}, aim ${aim}: the tilt`);
  }
});

// The heart on Today, as the page draws it for what the phone answers with.
const heartOn = app => app.screen().match(/<svg class="bit heart"[\s\S]*?<\/svg>/)[0];
// Where the pink, the red and the lime marks run, each as [top, foot] in the box of 56, or null when not drawn.
function heartParts(app) {
  const svg = heartOn(app), span = tag => tag && [+attr(tag, 'y'), +(+attr(tag, 'y') + +attr(tag, 'height')).toFixed(2)];
  const body = tags(svg, 'rect').filter(t => /class="(lit|over)"/.test(t)), last = name => span(body.filter(t => attr(t, 'class') === name).at(-1));
  const clip = svg.match(/<clipPath id="bit\d+-aim"><rect [^>]*>/);
  return { lit: last('lit')?.[0] ?? null, over: last('over') ?? null, marks: clip ? span(clip[0].match(/<rect [^>]*>/)[0]) : null };
}
const heartAt = v => +(53 - 2 * v).toFixed(2); // the foot is 0 and the top of the body, 42 higher, is 21
async function heartDay() {
  const { app, k } = await openBody();
  const show = more => app.context.window.fuelBody(JSON.stringify(bodyDay(k, { loadFrom: 11.5, loadTo: 14.5, ...more })));
  return { app, k, show };
}

test('the heart fills to the Load, marks the aim in lime and turns red over it, and only over it', async () => {
  const { app, show } = await heartDay(), marks = [heartAt(14.5), heartAt(11.5)];
  const red = load => [heartAt(load), heartAt(14.5)];
  for (const [load, over] of [[0, null], [4.2, null], [12.6, null], [14.5, null], [14.54, null], [14.6, red(14.6)], [15.4, red(15.4)], [20.9, red(20.9)]]) {
    show({ load });
    assert.deepEqual(heartParts(app), { lit: load ? heartAt(+load.toFixed(1)) : null, over, marks }, `Load ${load}`);
  }
  // an aim from nothing is one mark round the foot, and its top is where the red starts
  for (const [load, over] of [[2.4, null], [10.5, null], [12.2, [heartAt(12.2), heartAt(10.5)]]]) {
    show({ load, loadFrom: 0, loadTo: 10.5 });
    assert.deepEqual(heartParts(app), { lit: heartAt(load), over, marks: [heartAt(10.5), 53] }, `Rest day, Load ${load}`);
  }
  // no score, or too few days for an aim
  show({ load: undefined });
  assert.deepEqual(heartParts(app), { lit: null, over: null, marks: null });
  assert.doesNotMatch(heartOn(app), /var\(--(pink|coral|lime)\)/);
  show({ load: 20.9, loadFrom: undefined, loadTo: undefined });
  assert.deepEqual(heartParts(app), { lit: heartAt(20.9), over: null, marks: null });
  assert.doesNotMatch(heartOn(app), /var\(--(coral|lime)\)/);
});

test('a Load at the top of an aim from nothing is inside it, in the heart and on ATP opened', async () => {
  const { app, show } = await heartDay(), aim = { band: 'Rest', loadFrom: 0, loadTo: 10.5 };
  for (const [load, opened, red] of [
    [10.5, /You are inside the range/, false],
    [10.6, /You are over the range/, true],
  ]) {
    show({ ...aim, load });
    assert.equal(heartParts(app).over !== null, red, `heart, Load ${load}`);
    await app.tap('readyOpen');
    assert.match(words(app.screen()), opened, `ATP opened, Load ${load}`);
    await app.tap('readyClose');
  }
});

// What stands under a drawing: each part of its bar with where it starts and how wide it is, and the words. VoiceOver
// has them from the button.
const underDrawing = (app, id) => {
  const col = app.screen().match(new RegExp(`data-id="${id}" aria-label="([^"]+)">[\\s\\S]*?</button>`));
  return { said: col[1], bar: [...col[0].matchAll(/<i class="(\w+)" style="([^"]+)"/g)].map(m => m[1] + ' ' + m[2]), text: words(col[0].split('</svg></div>')[1]) };
};

test('under Load is a bar from 0 to 21 with the aim and the Load so far, and nothing without an aim', async () => {
  const { app, show } = await heartDay();
  show({ load: 10.5 });
  assert.deepEqual(underDrawing(app, 'load'), { said: '10.5, Load, aim 11.5 to 14.5. Open Load', bar: ['goal left:54.8%;width:14.3%', 'sofar left:50.0%'], text: 'aim 11.5–14.5' });
  show({ load: 2.1, loadFrom: 0, loadTo: 10.5 });
  assert.deepEqual(underDrawing(app, 'load'), { said: '2.1, Load, aim under 10.5. Open Load', bar: ['goal left:0.0%;width:50.0%', 'sofar left:10.0%'], text: 'aim 0–10.5' });
  show({ load: undefined });
  assert.deepEqual(underDrawing(app, 'load').bar, ['goal left:54.8%;width:14.3%'], 'no Load, no mark');
  show({ loadFrom: undefined, loadTo: undefined });
  assert.deepEqual(underDrawing(app, 'load'), { said: '12.6, Load. Open Load', bar: [], text: '' }, 'none under 7 days of Load');
});

test('under Sleep is a bar of the hours needed, full once they are reached', async () => {
  const { app, show } = await heartDay(), hours = 3600;
  show({ asleep: 6 * hours, needed: 8 * hours });
  assert.deepEqual(underDrawing(app, 'sleep'), { said: '84%, Sleep, 6:00 h of the 8:00 h needed. Open Sleep', bar: ['got width:75.0%'], text: '6:00 of 8:00' });
  show({ asleep: 9 * hours, needed: 8 * hours });
  assert.deepEqual(underDrawing(app, 'sleep').bar, ['got width:100.0%']);
  // the app has not said how much was needed: the hours, and no bar to fill
  show({ asleep: 6 * hours, needed: undefined });
  assert.deepEqual(underDrawing(app, 'sleep'), { said: '84%, Sleep, 6:00 h. Open Sleep', bar: [], text: '6:00 h' });
  show({ asleep: undefined });
  assert.deepEqual(underDrawing(app, 'sleep').text, '');
});

test('the names stand over the drawings', async () => {
  const { app } = await heartDay();
  const names = () => [...app.screen().matchAll(/<b>(\w+)<svg class="go"[\s\S]*?<\/b><div class="cdraw">/g)].map(m => m[1]);
  assert.deepEqual(names(), ['Sleep', 'ATP', 'Load']);
});

// The number in Sleep's drawing and in Load's, with what VoiceOver says for each.
const drawings = app => [...app.screen().matchAll(/<svg class="bit \w+"[^>]*aria-label="([^"]*)">[\s\S]*?>([^<]*)<\/text>/g)]
  .map(m => [m[1], m[2]]);

test('each number shows on Today, and Sleep with no % sign', async () => {
  const { app, show } = await heartDay();
  for (const load of [0, 2.4, 4.2, 9.8, 12.6, 17.3, 20.9, undefined]) {
    show({ load });
    assert.deepEqual(drawings(app)[1], load === undefined ? ['––', '--'] : [load.toFixed(1), load.toFixed(1)], `${load}`);
  }
  for (const sleep of [48, 84, 100, undefined]) {
    show({ sleep });
    assert.deepEqual(drawings(app)[0], sleep === undefined ? ['––', '--'] : [sleep + '%', String(sleep)]);
    assert.doesNotMatch(app.screen().match(/<svg class="bit sleep"[\s\S]*?<\/svg>/)[0], /%<\/text>/);
  }
});

test('the heart is the one drawing for Load on every day, and Settings has no row for a look', async () => {
  const { app } = await heartDay();
  for (const day of ['2026-01-01', '2026-01-02', '2026-01-03']) {
    setClock(app, day + 'T12:00:00');
    app.run('rollDay()');
    app.context.window.fuelBody(JSON.stringify(bodyDay(app.run('bodyKey()'))));
    assert.deepEqual([...app.screen().matchAll(/<svg class="bit (\w+)"/g)].map(m => m[1]), ['sleep', 'heart'], day);
  }
  await app.tap('tab', { t: 'settings' });
  assert.doesNotMatch(app.screen(), /Load look|data-p="look"/);
  // a screen that was on the old page opens Settings
  app.run("ui.sp='look';render()");
  assert.match(app.screen(), /<h1>Settings<\/h1>/);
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

// docs/widgets.md with Tor: docs/tor-everywhere/source/gen.py drew its pictures.
let torWidgetsDrawn;
function drawTorWidgets() {
  if (torWidgetsDrawn) return torWidgetsDrawn;
  const dir = mkdtempSync(join(tmpdir(), 'tor-widgets-'));
  try {
    // -B and TMPDIR: the script imports other drawing scripts, and nothing it writes on the way may stay behind.
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/tor-everywhere/source/gen.py', import.meta.url)),
      fileURLToPath(new URL('..', import.meta.url)), dir], { env: { ...process.env, TMPDIR: dir } });
    const page = n => readFileSync(join(dir, n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/, '');
    // A piece for each widget on the page of the smallest iPhone, with its Tor.
    const widgets = page('9-widgets-smallest').split(/(?=<div class="(?:lw|wg S c|wg M c)")/).slice(1).map(html => ({
      size: { lw: 'lock', 'wg S c': 'small', 'wg M c': 'medium' }[html.match(/^<div class="([^"]+)"/)[1]],
      html, tor: html.match(/<svg[^>]*viewBox="0 0 56 56"[\s\S]*?<\/svg>/)[0],
    }));
    torWidgetsDrawn = { widgets, states: page('3-iphone-states') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return torWidgetsDrawn;
}

test('Tor at the widths in docs/widgets.md fits the widgets of the smallest iPhone', () => {
  const doc = read('docs/widgets.md');
  const said = start => Number(doc.split('\n').find(l => l.startsWith(start)).match(/(\d+) (?:wide )?\((\d+) on the smallest iPhone\)/)[2]);
  const width = { medium: said('| A. Body |'), small: said('| ATP |'), lock: said('| Lock screen |') };
  const { widgets } = drawTorWidgets();
  assert.deepEqual([...new Set(widgets.map(w => w.size))], ['lock', 'small', 'medium']);
  const px = (html, re) => Number(html.match(re)[1]);
  for (const { size, html, tor } of widgets) {
    assert.equal(px(tor, /width="(\d+)"/), width[size], `${size}: the drawn Tor`);
    // The lowest point of Tor's body, as a part of its box of 56.
    const low = Math.max(...[...tor.match(/<path d="(M[\d. L]+Z)"/)[1].matchAll(/[\d.]+ ([\d.]+)/g)].map(m => Number(m[1]))) / 56;
    if (size === 'lock') {
      assert.match(html, /width:153px;height:68px/);
      // 87 is the widest of its lines, "aim 10.5–12.5", in 14 px DM Sans as a browser measures it.
      assert.ok(2 * px(html, /padding:0 (\d+)px/) + width.lock + px(html, /gap:(\d+)px/) + 87 <= 153, 'lock box: too wide');
      assert.ok(width.lock <= 68, 'lock box: too high');
    } else if (size === 'small') {
      // 148 high, less the edge of 2 twice, the space under the words, and their lines of 23, 16 and 16.
      const words = 148 - 4 - px(html, /bottom:(\d+)px;line-height:16px/) - 23 - 16 - 16;
      assert.ok(px(html, /left:12px;top:(\d+)px/) + low * width.small <= words, 'small: Tor runs into the words');
    } else {
      const column = px(html, /minmax\(0,1fr\) (\d+)px minmax/), gap = px(html, /gap:(\d+)px;align-items/);
      assert.ok(width.medium <= column, 'medium: Tor is wider than the middle column');
      // Flexing, the arms reach from -6.7 to 62.7 in the box of 56. They may use the space beside the column.
      assert.ok(width.medium * 69.4 / 56 <= column + 2 * gap, 'medium: the arms reach the readings');
    }
  }
});

test('docs/widgets.md keeps the number of an old score in a solid line, and dashes only no score', () => {
  const rule = read('docs/widgets.md').split('\n').find(l => l.startsWith('- No score yet'));
  assert.match(rule, /An old score keeps its number in a dim Tor with a solid line and shut eyes/);
  assert.match(rule, /Only no score is dashed/);
  const { widgets, states } = drawTorWidgets();
  const old = widgets.filter(w => w.html.includes('Open mTOR'));
  assert.deepEqual(old.map(w => w.size), ['lock', 'small', 'medium']);
  for (const { size, html, tor } of old) {
    assert.ok(tor.includes('>72</text>'), `${size}: the old number`);
    assert.ok(!tor.includes('stroke-dasharray'), `${size}: a dashed line`);
    assert.equal(tor.split('q2.600 2.800').length, 3, `${size}: two shut eyes`);
    assert.ok(!html.includes('class="stk'), `${size}: a sticker`);
    if (size === 'lock') assert.ok(tor.includes('opacity="0.22"'), 'lock: the body at 22%');
    else assert.ok(tor.includes('fill="#1B1638" stroke="#8C84B8"'), `${size}: the dim colours`);
  }
  // No score yet, as the same script draws it on Today.
  const none = states.match(/<svg[^>]*viewBox="0 0 56 56"(?:(?!<\/svg>)[\s\S])*>--<\/text><\/svg>/)[0];
  assert.ok(none.includes('stroke-dasharray'), 'no score: dashed');
});

/* ---------- why ATP is what it is, read on the Mac (apple/why-atp.mjs) ---------- */
// Every number is made up, and no device is touched: a stand-in for xcrun answers.
const ATP_NOW = new Date(2030, 0, 15, 14, 20).getTime();
const atpRecord = (minutes, more) => ({ at: ATP_NOW - minutes * 60000, day: '2030-01-15', value: 40, morning: 72, band: 'Ease off',
  activity: { number: -0.36, mark: 'Lowering', readings: { today: -0.36 } },
  vitals: { number: -0.6, mark: 'Lowering', readings: { breathing: -0.6, hrv: 0.25, madeUpLater: 0.1 } },
  sleep: { number: 0, readings: {} }, watch: '1.0 (71)', phone: '1.0 (72)', ...more });
const atpFile = (...records) => ({ format: 'mtor-atp', version: 1, off: false, records });

test('the ATP script says in plain words which part leads, what each reading gave and how old it is', () => {
  const said = atp.words(atpFile(atpRecord(200, { value: 70 }), atpRecord(12)), ATP_NOW);
  assert.match(said, /^ATP 40, Ease off\. Worked out 12 minutes ago, Tue, Jan 15/);
  for (const line of ['The morning ATP that day was 72.', 'Vitals is the lowest part, and the lowest part leads.',
    'Activity -0.36, lowering', "  -0.36  Today's effort and active calories", '  Not known: The last 7 days of effort',
    'Vitals -0.60, lowering', '  -0.60  Breathing rate asleep', '  +0.25  Heart rate variability last night', '  +0.10  madeUpLater',
    'Sleep: nothing known, so it changed nothing.', 'Changes, newest first (2 of 2):', 'mTOR 1.0 (71) on the watch, 1.0 (72) on the iPhone.']) {
    assert.ok(said.split('\n').includes(line), `${line}\n---\n${said}`);
  }
  const many = atpFile(...Array.from({ length: 14 }, (_, i) => atpRecord(i * 30)));
  assert.match(atp.words(many, ATP_NOW), /\(10 of 14\):[\s\S]*Add --all for the rest\./);
  assert.match(atp.words(many, ATP_NOW, true), /\(14 of 14\):/);
  assert.match(atp.words({ ...atpFile(), off: true }, ATP_NOW), /not connected to Apple Health/);
  assert.match(atp.words(atpFile(), ATP_NOW), /no ATP record from the last 7 days/);
  assert.deepEqual([0, 1, 59, 60, 47 * 60, 48 * 60].map(m => atp.ago(ATP_NOW - m * 60000, ATP_NOW)),
    ['just now', '1 minute ago', '59 minutes ago', '1 hour ago', '47 hours ago', '2 days ago']);
});

test('the ATP script names every reading that the watch sends', () => {
  const live = read('apple/FuelCore/Sources/FuelCore/LiveReady.swift'), script = read('apple/why-atp.mjs');
  const names = [...live.matchAll(/^ {16}"(\w+)": /gm)].map(m => m[1]);
  assert.equal(names.length, 12);
  for (const name of names) assert.match(script, new RegExp(`[{ ]${name}: ['"]`), name);
});

test('the ATP script copies one file, deletes its copy and says why when it cannot read', () => {
  const root = mkdtempSync(join(tmpdir(), 'atp-test-')), bin = join(root, 'bin'), temp = join(root, 'tmp'), calls = join(root, 'calls');
  try {
    mkdirSync(bin);
    mkdirSync(temp);
    const phone = udid => ({ properties: { hardware: { deviceType: 'iPhone', reality: 'physical', udid }, connection: { pairingState: 'paired' }, state: { name: 'Made up' } } });
    const older = { hardwareProperties: { deviceType: 'iPhone', udid: 'OLD' }, connectionProperties: { pairingState: 'paired' }, deviceProperties: { name: 'Made up' } };
    const run = ({ devices = [phone('ONE')], file = atpFile(atpRecord(5)), fails = '', env = {} } = {}) => {
      writeFileSync(join(root, 'devices.json'), JSON.stringify({ result: { devices } }));
      writeFileSync(join(root, 'file.json'), JSON.stringify(file));
      writeFileSync(join(root, 'fails'), fails);
      writeFileSync(calls, '');
      writeFileSync(join(bin, 'xcrun'), `#!/bin/bash
echo "$*" >>'${calls}'
kind=$2
while [[ $# -gt 0 ]]; do
  [[ $1 == --json-output ]] && json=$2
  [[ $1 == --destination ]] && to=$2
  shift
done
if [[ $kind == list ]]; then cp '${root}/devices.json' "$json"; exit; fi
cp '${root}/file.json' "$to"
if [[ -s '${root}/fails' ]]; then cat '${root}/fails' >&2; exit 1; fi
`);
      chmodSync(join(bin, 'xcrun'), 0o755);
      const { CI, GITHUB_ACTIONS, FUEL_IPHONE, ...clean } = process.env;
      const done = spawnSync(process.execPath, [fileURLToPath(new URL('../apple/why-atp.mjs', import.meta.url))],
        { encoding: 'utf8', env: { ...clean, PATH: `${bin}:/usr/bin:/bin`, TMPDIR: temp, ...env } });
      assert.deepEqual(readdirSync(temp), [], 'the copy is deleted');
      return { ...done, calls: readFileSync(calls, 'utf8') };
    };
    const good = run();
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /^ATP 40, Ease off/);
    // It lists, it copies from the phone, and it asks for nothing else.
    const asked = good.calls.trim().split('\n');
    assert.equal(asked.length, 2);
    assert.match(asked[0], /^devicectl list devices /);
    assert.match(asked[1], /^devicectl device copy from --device ONE .*--source Library\/Application Support\/Fuel\/ATP\/live\.json /);

    assert.match(run({ devices: [older] }).calls, /--device OLD /);
    assert.match(run({ devices: [], env: { FUEL_IPHONE: 'MINE' } }).calls, /^devicectl device copy from --device MINE /);
    const refused = (how, why) => {
      const { status, stdout, stderr } = run(how);
      assert.deepEqual([status, stdout], [1, '']);
      assert.match(stderr, why);
    };
    refused({ devices: [] }, /No paired iPhone found/);
    refused({ devices: [phone('ONE'), phone('TWO')] }, /More than one iPhone[\s\S]*ONE[\s\S]*TWO/);
    refused({ fails: 'ERROR: made up, new' }, /could not be copied[\s\S]*ERROR: made up, new/);
    refused({ file: { ...atpFile(), version: 2 } }, /from a newer mTOR/);
    refused({ file: { format: 'other' } }, /not an ATP file/);
    refused({ env: { CI: 'true' } }, /does not run in CI/);
  } finally { rmSync(root, { recursive: true, force: true }); }
  assert.match(atp.reason('The specified device was not found.'), /cannot be reached/);
  assert.match(atp.reason('The operation timed out.'), /cannot be reached/);
  assert.match(atp.reason('No such file or directory'), /no ATP file yet/);
  assert.match(atp.reason('Operation not permitted'), /Unlock it once after a restart/);
});

// docs/today-pages: the design of the page behind each card on Today. The script that draws it holds made-up figures and
// words, and they have to follow the app's own rules.
const todayDoc = read('docs/today-pages.md');
const scoreRules = () => JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json'));
let todayBoards;
function drawTodayPages() {
  if (todayBoards) return todayBoards;
  const dir = mkdtempSync(join(tmpdir(), 'today-pages-'));
  try {
    const script = fileURLToPath(new URL('../docs/today-pages/source/gen.py', import.meta.url));
    const root = fileURLToPath(new URL('..', import.meta.url)), out = join(dir, 'out');
    // the drawings it reuses write pictures of their own into temporary folders, which go with this one
    execFileSync('python3', ['-I', '-B', script, root, out], { env: { ...process.env, TMPDIR: dir } });
    todayBoards = Object.fromEntries(readdirSync(out).map(f => [f.replace('.html', ''), readFileSync(join(out, f), 'utf8').split('<body>')[1]]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return todayBoards;
}
// one phone of a board, from its caption to the next, and its words
function todayDrawn(board, title) {
  const part = drawTodayPages()[board].split('<p class="cap"><b>').find(p => p.startsWith(`${title}</b>`));
  assert.ok(part, `${board} has a phone "${title}"`);
  return part;
}
const todayPhone = (board, title) => pictureWords(todayDrawn(board, title))
  .replaceAll('&rsquo;', '’').replaceAll('&deg;', '°').replaceAll('&ndash;', '–').replace(/\s+/g, ' ');

test('the Sleep on time page is drawn around the mean of 7 nights, as its tile is', () => {
  const nights = [...todayDrawn('04-six-readings', 'Sleep on time').matchAll(/class="b">(\d+)<\/text>/g)].map(m => +m[1]);
  assert.equal(nights.length, 7);
  const mean = Math.round(nights.reduce((a, b) => a + b) / 7), page = todayPhone('04-six-readings', 'Sleep on time');
  assert.match(page, new RegExp(`Sleep on time ${mean} % `));
  assert.match(todayPhone('01-what-you-can-tap', 'Today, with the arrows'), new RegExp(`Sleep on time ${mean} % `));
  assert.match(page, /as the mean of your last 7 nights\./);
  assert.match(page, /last 7 nights your usual/);
  assert.doesNotMatch(page, /last night your usual|Last 7 nights \d+%/);
  assert.match(page, /Last night Bed 11:20 PM, up 7:09 AM\. One of the seven\./);
  assert.match(todayDoc, /\*\*Sleep on time is a mean of 7 nights\*\*/);
});

test('the Wrist temperature page says a notice needs more than its 0.5 °C', () => {
  // the app also needs the night to be far outside how much the nights differ (BodyScores.swift, warnings)
  const { wristDegrees, spreads } = scoreRules().warning;
  const page = todayPhone('11-three-more', 'Wrist temperature');
  assert.ok(page.includes(`A notice on Today needs two things: more than ${wristDegrees} °C from it, and far more than your nights usually differ.`), page);
  assert.doesNotMatch(page, /from it shows a notice|no notice/);
  assert.match(page, /never a notice/);
  assert.ok(todayDoc.includes(`within ${wristDegrees} °C of your usual, where Today never shows a notice.`));
  assert.ok(todayDoc.includes(`more than ${spreads} spreads from your usual`));
});

test('the Steps and Burn pages use no figure the phone does not keep', () => {
  // steps and burn are kept by the hour, and a workout done in mTOR has no kcal
  const steps = todayPhone('04-six-readings', 'Steps'), burn = todayPhone('04-six-readings', 'Burn');
  assert.doesNotMatch(steps, /steps a minute|3,900 steps/);
  assert.match(steps, /7 to 9 AM .* 4,450 steps/);
  assert.doesNotMatch(burn, /380 kcal|12:00 to 1:10 PM/);
  assert.match(burn, /12 to 2 PM .* 570 kcal/);
  assert.match(burn, /A workout done in mTOR has no kcal of its own\./);
  assert.match(todayDoc, /\*\*Not kept:\*\* the steps of one walk, and the kcal of a workout done in mTOR\./);
});

test('the live ATP card says how late it can be, and does not call an old number "Right now"', () => {
  assert.match(todayPhone('05-atp', 'ATP'), /Right now 50 .* an hour late, or later\./);
  const old = todayPhone('05-atp', 'When it is not fresh');
  assert.doesNotMatch(old, /Right now|watch face/);
  assert.match(old, /earlier today It was 60, Go, at 9:40 AM\./);
  assert.match(old, /Nothing from today yet\. The last one was 60, on Mon, Jan 14/);
  assert.match(old, /No live number yet\. It comes from your watch\. Open mTOR on the watch\./);
  assert.match(todayDoc, /up to an hour late, or later/);
  assert.doesNotMatch(todayDoc, /up to an hour old/);
});

test('the walk page says its easy minutes count nothing, and not that every minute was steady', () => {
  const walk = todayPhone('08-workout', 'A walk');
  assert.doesNotMatch(walk, /Every minute|Steady all the way/);
  assert.match(walk, /Mostly steady: .* Most minutes were steady\. .* the easy ones count nothing\./);
  assert.match(walk, /Easy, counts nothing 6 min/);
});

test('the Steps page does not say that steps add to Load', () => {
  const steps = todayPhone('04-six-readings', 'Steps');
  assert.doesNotMatch(steps, /They add to Load/);
  assert.match(steps, /Steps are in none of the three scores\. A brisk walk can add to Load through heart rate\./);
});

test('the Load page’s shares and walk estimate follow the rule in scores.json', () => {
  const { curveScale, curvePoints } = scoreRules().load;
  const points = load => (Math.exp(load / curveScale) - 1) * curvePoints;
  const load = p => Math.round(curveScale * Math.log(1 + p / curvePoints) * 10) / 10;
  const share = v => Math.round(points(v) / points(12.6) * 100), push = share(9.8), walk = share(3.4);
  const page = todayPhone('07-load', 'Load');
  assert.match(page, new RegExp(`Push day, 70 minutes ${push}% Walk, 35 minutes ${walk}% The rest of the day ${100 - push - walk}%`));
  assert.ok(push > 50 && push < 60);
  assert.match(page, /Push day did just over half of the work\./);
  const adds = (load(points(12.6) + points(3.4) * 30 / 35) - 12.6).toFixed(1); // 30 more minutes of the 35 minute walk
  assert.ok(page.includes(`An easy 30 minute walk adds about ${adds} from here.`), adds);
});

test('the ATP page keeps the 7 night trend, today’s Load card and tonight’s bedtime, in the built order', () => {
  const page = todayPhone('05-atp', 'ATP');
  assert.match(page, /Heart rate variability over 7 nights: down\./);
  assert.match(page, /Today Aim for Load 11\.5 to 14\.5 0 12\.6 so far 21 Push day brought 9\.8\./);
  assert.match(page, /Tonight Asleep by 10:45 PM .* Today’s Load adds 6 minutes\./);
  const at = ['This morning', 'Right now', 'Last 7 days', 'What made', 'Today Aim', 'Tonight'].map(words => page.indexOf(words));
  assert.ok(at.every((place, i) => place > (at[i - 1] ?? -1)), String(at));
});

test('the ATP, Load and workout pages are drawn for a day without their number', () => {
  const atpPage = todayPhone('12-no-score', 'ATP, no score');
  assert.match(atpPage, /No ATP today: no sleep was recorded last night\. .* No live number today\./);
  assert.doesNotMatch(atpPage, /What made|Aim for Load/);
  const noAim = todayPhone('12-no-score', 'Load, no aim yet');
  assert.match(noAim, /No aim yet The aim starts after 7 days of Load\./);
  assert.doesNotMatch(noAim, /Aim 11\.5/);
  assert.match(todayPhone('12-no-score', 'Load, no Load'), /No Load yet today\./);
  assert.match(todayPhone('12-no-score', 'No heart rate'), /No heart rate for this walk\. .* Its effort score did\./);
  assert.match(todayPhone('12-no-score', 'No Load'), /That is not zero\./);
  assert.match(todayPhone('12-no-score', 'Not read yet'), /Done, 9 sets\. Not read yet\./);
  // the aim comes from ATP, so a day with none has no aim on Today either
  assert.doesNotMatch(todayPhone('09-no-reading', 'Today'), /aim/);
});

test('wrist temperature, VO2 max and weight have pages and words of their own', () => {
  for (const title of ['Wrist temperature', 'VO2 max', 'Weight']) {
    const page = todayPhone('11-three-more', title).split('Tue, Jan 15')[1]; // the screen, without its caption
    assert.match(page, /Against your usual .* How it has moved .* What you can do/, title);
    assert.doesNotMatch(page, /What moved it/, title);
    assert.match(todayDoc, new RegExp(`\n\\| ${title} \\|`), title);
  }
  assert.match(todayPhone('11-three-more', 'VO2 max'), /It has no normal range\./);
  assert.match(todayPhone('11-three-more', 'Weight'), /Weight chart On Progress/);
  assert.doesNotMatch(todayDoc, /not drawn|still to write/);
});

test('the Sleep page holds no bedtime pattern against Sleep, and keeps the cut-off for a pattern', () => {
  const why = todayPhone('06-sleep', 'Sleep').split('What moved it')[1].split('What you can do')[0];
  assert.doesNotMatch(why, /Asleep before/);
  assert.match(why, /It is part of the score, under On time\./);
  const gaps = [...why.matchAll(/Sleep (\d+) (?:higher|lower)/g)].map(m => +m[1]);
  assert.ok(gaps.length && gaps.every(gap => gap >= scoreRules().habits.leastGap), String(gaps));
});

// ---------- warm-up sets with their own weight and reps ----------
const warmEntry = (id, day, time, rest = {}, warmup = 0, exercise = 'wobble-press') => ({ ...entryOf(id, day, time, 'warmup',
  { key: { block: 'made-up-a', cycle: 0, day: 0, slot: 0, exercise, warmup }, done: true, ...rest }), version: 2 });
const typeWarm = (app, i, field, value) => app.fire('input', { id: '', value, dataset: { ww: field, s: '0', i: String(i) } });
const typeSet = (app, i, field, value) => app.fire('input', { id: '', value, dataset: { tw: field, s: '0', i: String(i) } });
const LB = n => Math.round(n * 0.45359237 * 1000) / 1000;
// the warm-ups of the first exercise as the watch gets them, in lb
const warmPack = (app, day = 0) => app.json(`makePack().program.days[${day}].exercises[0].warmups.map(w=>[w.weight==null?null:r2(w.weight/KG_PER_LB),w.reps,w.done])`);

test('a changed warm-up survives a restart, a backup and an import, and one left alone follows the working weight', async () => {
  const app = await watchWithProgram();
  await onTrain(app);
  typeSet(app, 0, 'weight', '100');
  assert.deepEqual(warmPack(app), [[35, '9', false], [65, '3', false]]);
  typeWarm(app, 0, 'weight', '42,5');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  typeSet(app, 0, 'weight', '120');
  const kept = [[42.5, '9', true], [80, '3', false]]; // 65% of 120, to the nearest 5
  assert.deepEqual(warmPack(app), kept);

  const again = watchApp(phoneInbox(), app.localStorage);
  assert.deepEqual(warmPack(again), kept);
  assert.match(await onTrain(again), /data-ww="weight"[^>]*Wobble press warm-up set 1" placeholder="40" value="42.5"/);

  const other = watchApp(phoneInbox());
  await importFile(other, app.run('madeBackup()'));
  assert.deepEqual(warmPack(other), kept);

  await again.tap('trWarmPlan', { s: '0', i: '0' });
  assert.deepEqual(warmPack(again), [[40, '9', true], [80, '3', false]], 'back to the suggestion, and still ticked');
  await again.tap('undo');
  assert.deepEqual(warmPack(again), kept);
  typeWarm(again, 0, 'weight', ''); // an emptied box does the same
  assert.deepEqual(warmPack(again)[0], [40, '9', true]);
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

test('warm-ups change no count, target, last time, date or later workout', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  const count = () => app.json(`(b=>({sets:b.sets,times:b.times,start:trStart(b),done:trTicked(trSlots(b,0,0)),trained:tickedOn(today()),
    days:makePack().program.days.map(d=>d.exercises.map(x=>[x.target,x.last,x.lastSets,x.rows]))}))(blocks()['made-up-a'])`);
  const before = count(), later = warmPack(app, 2);
  for (const i of [0, 1]) { typeWarm(app, i, 'weight', '300'); typeWarm(app, i, 'reps', '30'); await app.tap('trWarmTick', { s: '0', i: String(i) }); }
  arrive(app, phone, warmEntry('p1', app.run('today()'), '12:00', { weight: LB(310) }));
  assert.deepEqual(count(), before);
  assert.deepEqual(warmPack(app, 2), later, 'the same exercise in the next cycle starts from the program');
});

test('a warm-up belongs to its exercise: a swap on the watch shows its own, and one on the phone drops the old', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  typeWarm(app, 0, 'weight', '45');
  arrive(app, phone, warmEntry('q1', '2020-03-02', '18:00', { weight: LB(20) }, 0, 'alt:mop-twirl'));
  assert.equal(slotHolds(app), 'wobble-press', 'a warm-up swaps nothing');
  assert.equal(warmPack(app)[0][0], 45);
  const offered = app.json('makePack().program.days[0].exercises[0].swaps').find(x => x.exercise === 'alt:mop-twirl');
  assert.deepEqual([offered.warmups[0].weight, offered.warmups[0].done], [LB(20), true], 'the watch, which swapped, still shows its tick');
  arrive(app, phone, swapped('q2'));
  assert.equal(slotHolds(app), 'alt:mop-twirl');
  assert.deepEqual(warmPack(app)[0].filter((_, i) => i !== 1), [20, true]);
  await onTrain(app);
  await app.tap('trOriginal', { s: '0' });
  assert.equal(warmPack(app)[0][0], 45);
  assert.deepEqual(app.json("S.training.blocks['made-up-a'].warmSets").map(x => x.exercise), ['wobble-press']);
});

test('data and backups from before warm-ups could be changed keep their ticks, and a damaged record is refused', async () => {
  const app = await watchWithProgram();
  app.run("blocks()['made-up-a'].warmTicks['0|0|0']=[true];save()");
  const old = JSON.parse(app.run('madeBackup()'));
  delete old.training.blocks['made-up-a'].warmSets;
  const other = watchApp(phoneInbox());
  await importFile(other, JSON.stringify(old));
  assert.deepEqual(warmPack(other).map(w => w[2]), [true, false]);
  await onTrain(other);
  await other.tap('trWarmTick', { s: '0', i: '0' });
  typeWarm(other, 1, 'reps', '4');
  assert.deepEqual(warmPack(other).map(w => w.slice(1)), [['9', false], ['4', false]]);

  old.training.blocks['made-up-a'].warmSets = [{ cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press', weight: 'heavy', reps: null, done: true }];
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(old))})`), null);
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

  const { app: unticked } = await older(set);
  unticked.run('trToggle(0,0);save()');
  assert.deepEqual([doneSets(unticked), from(unticked)], [[], undefined]);
  assert.deepEqual(nextDay(unticked), [0, 1], 'every set unticked');

  const { app: ticked } = await older();
  ticked.run('trToggle(0,0);save()');
  assert.deepEqual([doneSets(ticked), from(ticked)], [['0.0'], undefined]);
  assert.deepEqual(nextDay(ticked), [0, 1], 'a first set ticked');

  const { app: swapped } = await older(set);
  swapped.run(`trReplace(0,'alt:mop-twirl')`);
  assert.deepEqual([doneSets(swapped), from(swapped)], [[], undefined]);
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

// docs/today-pages.md, task 7: a page for each walk and workout in My day
const rowOf = (app, name) => app.screen().match(new RegExp(`data-id="workout" data-w="([^"]+)" data-name="${name}"`))?.[1];
const workoutBack = (app, reply) => app.context.window.fuelBodyWorkout(JSON.stringify(reply));
// Opens the page of the row `name`, and answers it as the app would when `health` is its name in Health.
async function openWorkout(app, day, name, health = name, more = {}) {
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('cardOpen', { id: 'workout', w: rowOf(app, name), name });
  if (health) workoutBack(app, bodyWorkout(day, health, more));
  return words(app.screen());
}
// The made-up walk and lifting of the pictures, with the lifting done as the program's first day.
async function twoWorkouts(more) {
  const { app, k, phone } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  const day = bodyDay(k, more);
  app.context.window.fuelBody(JSON.stringify(day));
  return { app, k, phone, day, lift: firstDay(app), date: app.run(`niceDate('${k}')`) };
}
const onlyWalk = (k, walk = {}) => ({ workouts: [{ ...bodyDay(k).workouts[0], ...walk }] });

test('a walk opens a page with its Load, its usual, its heart rate, what made it, the last three and what to do', async () => {
  const { app, k, phone } = await openBody(), date = app.run(`niceDate('${k}')`), day = bodyDay(k);
  const said = await openWorkout(app, day, 'Walk', 'Walking');
  assert.deepEqual(phone.workouts.at(-1), [k, day.workouts[0].start, 'Walking'], 'the app is asked by the name in Health');
  assert.ok(said.startsWith(`${date} Walk 3.4 Load 7:30 to 8:05 AM, 35 minutes 0.3 above your usual walk, 3.1. Heart rate Mostly steady: mean 100 bpm, top 111.`), said);
  assert.match(said, /What made 3\.4 Steady minutes made all of it\. Easy ones count nothing\. Easy, counts nothing 6 min Steady, all of the Load 29 min Hard 0 min The last three /);
  assert.match(said, /The last three About the same each time\. \w{3}, \w{3} \d+ 3\.1 Load \w{3}, \w{3} \d+ 2\.9 Load \w{3}, \w{3} \d+ 3\.3 Load/);
  assert.match(said, /What you can do Nothing to change\. A walk with no hard minutes fits every day, also on Rest\.$/);
  assert.match(app.screen(), /<svg role="img" aria-label="Heart rate from 7:30 to 8:05 AM\. Mean 100 bpm, top 111\. 6 minutes easy, 29 steady, 0 hard\."/);
  assert.match(app.screen(), /<rect class="steady"[\s\S]*<rect class="hard"[\s\S]*<polyline/);
  assert.doesNotMatch(said, /kcal|Train|undefined|NaN|null/);
});

test('a workout from another app shows its kcal, and one done in mTOR shows none and has a row to its sets', async () => {
  const run = { name: 'Running', load: 9.2, start: bodyDay('2026-01-15').workouts[0].start };
  const { app, k } = await openBody(), mine = bodyDay(k).workouts[0];
  app.run(`(S.workouts['${k}']=[{name:'Running',min:35,kcal:310}])`);
  const day = bodyDay(k, { workouts: [{ name: run.name, load: run.load, start: mine.start, end: mine.end }] });
  const said = await openWorkout(app, day, 'Running');
  assert.match(said, /Running 9\.2 Load 7:30 to 8:05 AM, 35 minutes, 310 kcal/);
  assert.doesNotMatch(said, /Open the sets in Train/);

  const two = await twoWorkouts();
  two.app.run(`(S.workouts['${two.k}']=[{name:'Strength training',min:70,kcal:420}])`);
  two.app.run(`S.log['${two.k}']={entries:[]}`);
  const lifted = await openWorkout(two.app, two.day, two.lift, 'Strength training');
  assert.ok(lifted.startsWith(`${two.date} ${two.lift} 11.2 Load 5:10 to 6:20 PM, 18 sets, 70 minutes 0.3 above your usual ${two.lift}, 10.9.`), lifted);
  assert.match(lifted, /What made 11\.2 Heart rate gave 9\.6\. Lifting added the rest, because heart rate undercounts lifting\./);
  assert.doesNotMatch(lifted, /Load came from/, 'every minute has a heart rate');
  assert.match(lifted, /What you can do Food is what is left\. You have \d+ g of protein to go today\. Open the sets in Train/);
  assert.doesNotMatch(lifted, /kcal/);
  await two.app.tap('openWorkout', two.app.json(`(t=>({b:t.b,c:t.c,d:t.d}))(trainedDay('${two.k}',bodyDays['${two.k}'].workouts[1]))`));
  assert.equal(two.app.run('ui.tab'), 'train');
});

test('the words match the minutes', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const said = async more => { const page = await openWorkout(app, day, 'Walk', 'Walking', more); await app.tap('cardClose'); return page; };
  const minutes = (easy, steady, hard, more) => ({ easy, steady, hard, minutes: easy + steady + hard, covered: easy + steady + hard, ...more });
  assert.match(await said(minutes(30, 5, 0)), /Mostly easy: mean.*Steady minutes made all of it\. Easy ones count nothing\./);
  assert.match(await said(minutes(0, 35, 0)), /Mostly steady: mean.*Steady minutes made all of it\. Easy, counts nothing 0 min/);
  assert.match(await said(minutes(0, 0, 35, { steadyPoints: 0, hardPoints: 60 })), /Mostly hard: mean.*Hard minutes made all of it\./);
  assert.match(await said(minutes(0, 20, 15, { steadyPoints: 9, hardPoints: 25 })), /Mostly steady.*Hard minutes made most of it, though there were fewer of them\./);
  assert.match(await said(minutes(13, 12, 10, { steadyPoints: 20, hardPoints: 14 })), /Part easy, part steady: mean.*Steady minutes made most of it\./);
  const easy = await said(minutes(35, 0, 0));
  assert.match(easy, /Mostly easy.*Every minute was easy, and easy minutes count nothing\./);
  assert.doesNotMatch(easy, /all of the Load|fits every day.*hard minutes made/);
  const hard = await said(minutes(5, 25, 5, { steadyPoints: 12, hardPoints: 8 }));
  assert.doesNotMatch(hard, /A walk with no hard minutes/);
  const part = await said({ ...minutes(4, 20, 0), minutes: 35, covered: 24 });
  assert.match(part, /Easy, counts nothing 4 min Steady, all of the Load 20 min Hard 0 min No heart rate 11 min Load came from heart rate, which covered 24 of the 35 minutes\./);
  assert.doesNotMatch(part, /A walk with no hard minutes/, 'not all of it was seen');
});

test('the usual, the last three and the day\'s Load say what they can, and repeat nothing above them', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const said = async (more, d = day) => { const page = await openWorkout(app, d, 'Walk', 'Walking', more); await app.tap('cardClose'); return page; };
  assert.match(await said({ usual: 3.4 }), /The same as your usual walk, 3\.4\./);
  assert.match(await said({ usual: 4 }), /0\.6 under your usual walk, 4\.0\./);
  assert.match(await said({ usual: undefined, usualCount: 1 }), /A usual walk takes 3 earlier ones in 30 days\. 1 is in\./);
  assert.match(await said({ last: [] }), /Before this one No earlier walk with a Load in the last 90 days\./);
  const at = (...loads) => ({ last: loads.map((load, i) => ({ k: day.k, load })) });
  assert.match(await said(at(3)), /The one before Only one earlier walk in the last 90 days\./);
  assert.match(await said(at(6, 3)), /The last two The later one was higher\./);
  assert.match(await said(at(3, 6)), /The last two The later one was lower\./);
  assert.match(await said(at(6, 4, 2)), /Rising each time\./);
  assert.match(await said(at(2, 4, 6)), /Falling each time\./);
  assert.match(await said(at(3, 6, 2)), /They differ from time to time\./);
  const alone = bodyDay(k, { ...onlyWalk(k), load: 3.4 });
  assert.doesNotMatch(await said({}, alone), /Today’s Load is/, 'the day’s Load is the number at the top');
});

test('a workout with no heart rate takes its Load from the effort score and says so, with no line', async () => {
  const { app, k } = await openBody(), day = bodyDay(k, onlyWalk(k));
  const bare = { covered: 0, beats: undefined, mean: undefined, top: undefined, easy: 0, steady: 0, hard: 0, heartLoad: undefined, effort: 4, estimated: false };
  const said = await openWorkout(app, day, 'Walk', 'Walking', bare);
  assert.match(said, /Heart rate No heart rate for this walk\. The watch may have been off\. What made 3\.4 Its effort score did\. 4 of 10, for all 35 minutes\./);
  assert.match(said, /Nothing to change\. Wear your watch on the walk, so heart rate can set its Load\./);
  assert.doesNotMatch(app.screen(), /hrchart|class="wbar"/);
  await app.tap('cardClose');
  assert.match(await openWorkout(app, day, 'Walk', 'Walking', { ...bare, estimated: true }), /Apple’s estimate, 4 of 10/);
  await app.tap('cardClose');
  const thin = await openWorkout(app, day, 'Walk', 'Walking', { effort: 4, covered: 9, beats: [90], easy: 0, steady: 9, hard: 0 });
  assert.match(thin, /Too little heart rate to draw\. It covers 9 of the 35 minutes\. The watch may have been off\./);
  assert.doesNotMatch(app.screen(), /hrchart/);
});

test('with no heart rate and no effort score there is no Load, which is not zero', async () => {
  const { app, k } = await openBody(), day = bodyDay(k, onlyWalk(k, { load: undefined }));
  const bare = { load: undefined, covered: 0, beats: undefined, mean: undefined, top: undefined, easy: 0, steady: 0, hard: 0, heartLoad: undefined };
  const said = await openWorkout(app, day, 'Walk', 'Walking', bare);
  assert.match(said, /Walk –– Load 7:30 to 8:05 AM, 35 minutes No Load for this walk\. That is not zero\. Heart rate No heart rate and no effort score\. So there is nothing to work its Load out from\. What you can do Give it an effort score\. Set one in Apple’s Fitness app\. mTOR then gives the walk a Load\.$/);
  assert.doesNotMatch(said, /What made|The last|\b0 Load/);
});

test('a lift with no heart rate still has its lifting, and one with no length says why it has no Load', async () => {
  const two = await twoWorkouts();
  const bare = { covered: 0, beats: undefined, mean: undefined, top: undefined, easy: 0, steady: 0, hard: 0, heartLoad: undefined };
  const said = await openWorkout(two.app, two.day, two.lift, 'Strength training', bare);
  assert.match(said, /Heart rate No heart rate for this workout\..*What made 11\.2 Lifting made it: there is no heart rate to add\. Load came from lifting time alone, 1\.5 points a minute\./);
  await two.app.tap('cardClose');
  const long = bodyDay(two.k, { workouts: bodyDay(two.k).workouts.map(({ load, ...w }) => w) });
  assert.match(await openWorkout(two.app, long, two.lift, 'Strength training', { ...bare, load: undefined }),
    /Its length cannot be trusted either, so there is nothing to work its Load out from\./);
});

test('a workout done in mTOR and not read yet shows its sets, "Not read yet" and the row to Train', async () => {
  const { app, k, phone } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  app.run(`{const b=S.training.blocks['made-up-a'];for(const q of b.sets)q.date='${k}'}`);
  const day = bodyDay(k, { ...onlyWalk(k), load: 3.4 });
  app.context.window.fuelBody(JSON.stringify(day));
  const lift = firstDay(app), asked = phone.workouts.length;
  await app.tap('cardOpen', { id: 'workout', w: 'done', name: lift });
  const sets = app.run(`todayWorkout('${k}').ticked`);
  assert.equal(words(app.screen()), `${app.run(`niceDate('${k}')`)} ${lift} –– Load Done, ${sets} sets. Not read yet. Its time and Load show once mTOR reads it from Apple Health. What you can do See what you lifted. Open the sets in Train`);
  assert.equal(phone.workouts.length, asked, 'there is nothing to ask of it');
  // it has come in since
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  assert.match(words(app.screen()), /11\.2 Load 5:10 to 6:20 PM.*Reading this workout…/);
  assert.deepEqual(phone.workouts.at(-1), [k, bodyDay(k).workouts[1].start, 'Strength training']);
  workoutBack(app, bodyWorkout(bodyDay(k), 'Strength training'));
  assert.match(words(app.screen()), /What made 11\.2/);
});

test('a workout known only from its ticks is not read yet until Apple Health is read after its end', async () => {
  const two = await twoWorkouts(), { app, k, lift, phone } = two;
  const walk = bodyDay(k).workouts[0], health = bodyDay(k).workouts[1];
  const ticked = { name: 'Sets in mTOR', start: health.start, end: health.end, load: 4.1, sets: 18, fuel: true };
  const day = bodyDay(k, { workouts: [walk, ticked] });
  const bare = { beats: undefined, covered: 0, easy: 0, steady: 0, hard: 0, mean: undefined, top: undefined, heartLoad: undefined, lifting: 70 };
  let at = ticked.end - 6e5;
  phone.last = () => ({ at });
  app.run('S.healthRead=null');
  const notRead = `${two.date} ${lift} –– Load Done, 18 sets. Not read yet. Its time and Load show once mTOR reads it from Apple Health. What you can do See what you lifted. Open the sets in Train`;
  assert.equal(await openWorkout(app, day, lift, null), notRead);
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR', bare));
  assert.equal(words(app.screen()), notRead);
  // some heart rate is in: it shows as it is
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR'));
  assert.match(words(app.screen()), /4\.1 Load .*Heart rate/);
  // read after its end, and Health had none
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR', bare));
  at = ticked.end + 6e4;
  app.run('render()');
  assert.match(words(app.screen()), /4\.1 Load .*No heart rate for this workout\. The watch may have been off\./);

  // Health's own replaces it while the page is open, also after an answer that failed
  app.context.window.fuelBody(JSON.stringify({ ok: false, k }));
  const real = { ...health, start: health.start - 3e5 };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [walk, real] })));
  assert.deepEqual(phone.workouts.at(-1), [k, real.start, 'Strength training']);
  assert.match(words(app.screen()), /11\.2 Load .*Reading this workout…/);
  workoutBack(app, bodyWorkout(bodyDay(k, { workouts: [walk, real] }), 'Strength training'));
  assert.match(words(app.screen()), /What made 11\.2/);
  // one with no shared minute is found by its program day; a walk that is gone moves nowhere
  const later = { ...health, start: health.end + 6e5, end: health.end + 42e5 };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [walk, later] })));
  assert.deepEqual(phone.workouts.at(-1), [k, later.start, 'Strength training']);
  await app.tap('cardClose');
  await openWorkout(app, bodyDay(k), 'Walk', 'Walking');
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [health] })));
  assert.match(words(app.screen()), /no longer in Apple Health/);
});

test('an easy walk with a gap says its minutes with a heart rate were easy', async () => {
  const { app, k } = await openBody();
  const said = await openWorkout(app, bodyDay(k), 'Walk', 'Walking', { minutes: 35, covered: 20, easy: 20, steady: 0, hard: 0 });
  assert.match(said, /Every minute with a heart rate was easy, and easy minutes count nothing\./);
});

test('sets with no workout around them have no time and no Load', async () => {
  const two = await twoWorkouts();
  const day = bodyDay(two.k, { workouts: [{ name: 'Strength training', sets: 18, fuel: true }] });
  two.app.context.window.fuelBody(JSON.stringify(day));
  const asked = two.phone.workouts.length;
  await two.app.tap('cardOpen', { id: 'workout', w: '#0', name: two.lift });
  assert.equal(words(two.app.screen()), `${two.date} ${two.lift} –– Load 18 sets No workout was recorded around them, so there is no time and no Load. What you can do See what you lifted. Open the sets in Train`);
  assert.equal(two.phone.workouts.length, asked);
});

test('a workout\'s page says when it is still reading, updating or could not be worked out', async () => {
  const { app, k, phone } = await openBody(), day = bodyDay(k), start = day.workouts[0].start;
  assert.match(await openWorkout(app, day, 'Walk', null), /3\.4 Load 7:30 to 8:05 AM, 35 minutes Reading this workout…$/);
  workoutBack(app, { ok: true, k, start, name: 'Walking', updating: true });
  assert.match(words(app.screen()), /Updating your readings after the update\. Keep mTOR open\.$/);
  workoutBack(app, { ok: false, k, start, name: 'Walking' });
  assert.match(words(app.screen()), /This workout could not be worked out\. Unlock the phone, then tap Try again\./);
  const asked = phone.workouts.length;
  await app.tap('workoutAsk');
  assert.equal(phone.workouts.length, asked + 1);
  assert.match(words(app.screen()), /Reading this workout…/);
  // an answer for another workout draws nothing here
  workoutBack(app, bodyWorkout(day, 'Strength training'));
  assert.match(words(app.screen()), /Reading this workout…/);
  // nor one that is not an answer
  workoutBack(app, { ok: true, k: 'no day' });
  app.context.window.fuelBodyWorkout('{');
  assert.match(words(app.screen()), /Reading this workout…/);
  // the workout was deleted in Health
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [] })));
  assert.match(words(app.screen()), /Walk This workout is no longer in Apple Health\./);
});

// Moves the clock to the morning after day `k`, and opens the app again as the phone does.
function nextMorning(app, k) {
  setClock(app, app.run(`addDays('${k}',1)`) + 'T07:00:00');
  app.fire('visibilitychange');
  return app.run('today()');
}

test('a workout\'s page left open over midnight closes to Today, and never says the workout is gone', async () => {
  for (const read of [true, false]) {
    const { app, k, day, lift } = await twoWorkouts(read ? undefined : onlyWalk('2030-01-01'));
    if (read) await openWorkout(app, day, 'Walk', 'Walking');
    else await app.tap('cardOpen', { id: 'workout', w: 'done', name: lift });
    const next = nextMorning(app, k);
    for (const answered of [false, true]) {
      if (answered) app.context.window.fuelBody(JSON.stringify(emptyDay(next)));
      assert.match(app.screen(), /<h1>Today<\/h1>/, `read ${read}, answered ${answered}`);
      assert.doesNotMatch(words(app.screen()), /no longer in Apple Health|no ticked sets/);
    }
  }
});

test('a workout\'s page of a day chosen by hand stays open over midnight', async () => {
  const { app, k } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()'), said = await openWorkout(app, bodyDay(before), 'Walk', 'Walking');
  nextMorning(app, k);
  assert.equal(words(app.screen()), said);
});

test('the back button of a workout\'s page returns to the row it was opened from', async () => {
  const two = await twoWorkouts(), { app, k, day } = two;
  app.run(`window.scrollY=640;window.scrollTo=(x,y)=>{window.went=y}`);
  for (const [name, health] of [['Walk', 'Walking'], [two.lift, 'Strength training']]) {
    const before = app.screen();
    app.run(`window.went=undefined`);
    await openWorkout(app, day, name, health);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to Today"/);
    await app.tap('cardClose');
    assert.equal(app.run('window.went'), 640, name);
    assert.equal(app.run('bodyKey()'), k);
    assert.equal(rowOf(app, name), before.match(new RegExp(`data-w="([^"]+)" data-name="${name}"`))[1]);
  }
});

test('a planned workout not done yet still opens Train', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, onlyWalk(k))));
  assert.match(app.screen(), /data-a="openWorkout"[^>]*>[\s\S]*?Not done yet/);
});
