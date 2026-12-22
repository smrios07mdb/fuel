// Runs the real script from index.html in Node, with a stand-in for the parts of the browser it touches.
// No dependencies. Run: node --test test/app.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('index.html');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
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

// Opens the app. Passing the same storage again is a reload on the same phone.
function openApp(localStorage = memoryStorage()) {
  const listeners = {}, elements = new Map(), app = { localStorage, clipboard: '', shared: null, reading: null };
  const element = () => {
    const classes = new Set();
    return {
      innerHTML: '', textContent: '', value: '', style: {}, dataset: {},
      classList: {
        add: c => classes.add(c), remove: c => classes.delete(c), contains: c => classes.has(c),
        toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
      },
      setAttribute() {}, addEventListener() {}, focus() {}, select() {}, click() {},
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
    localStorage, Blob, File,
    document: {
      hidden: false, body: element(), querySelector: find, querySelectorAll: () => [],
      addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    },
    window: { scrollTo() {} },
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
  });
  vm.runInContext(scripts[0][1], context, { filename: 'index.html <script>' });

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

async function logByPaste(app, lines) {
  app.clipboard = lines;
  await app.tap('paste');
  await app.tap('plOk');
}

const todayTotals = app => app.json('sum(entries(today()))');
const rounded = t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 10) / 10]));

const LINES = [
  'Breakfast | Egg, whole | 100 g | 2 eggs', // saved ingredient: macros come from the library
  'Dinner | Chicken rice bbq | 400 g | kcal=547 p=73 c=28 f=13.5', // new food with its own macros
].join('\n');
const LINES_TOTAL = { kcal: 690, p: 85.6, c: 28.7, f: 23 };

test('the app starts on an empty phone and every tab renders', async () => {
  assert.equal(scripts.length, 1, 'index.html should have one inline <script>');
  const app = openApp();
  assert.match(app.screen(), /kcal left/);
  for (const [tab, heading] of [['foods', /Oats, rolled, dry|Chicken and rice/], ['progress', /<h1>Progress<\/h1>/], ['settings', /<h1>Settings<\/h1>/], ['today', /kcal left/]]) {
    await app.tap('tab', { t: tab });
    assert.match(app.screen(), heading, `${tab} tab`);
  }
  for (const view of ['week', 'body', 'energy', 'trend']) {
    await app.tap('tab', { t: 'progress' });
    await app.tap('pv', { v: view });
    assert.match(app.screen(), /<h1>Progress<\/h1>/, `progress ${view}`);
  }
});

test('pasted food is logged with the right totals and is still there after a reload', async () => {
  const app = openApp();
  app.clipboard = LINES;
  await app.tap('paste');
  assert.match(app.sheet(), /Add 2 items · 690 kcal/);
  await app.tap('plOk');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);

  const reloaded = openApp(app.localStorage);
  assert.deepEqual(rounded(todayTotals(reloaded)), LINES_TOTAL);
  assert.ok(reloaded.json('S.foods').some(f => f.name === 'Chicken rice bbq'), 'the new food joins the ingredients');
  assert.match(reloaded.screen(), /Chicken rice bbq/);
});

test('a backup file restores the log on a phone with no data', async () => {
  const old = openApp();
  await logByPaste(old, LINES);
  old.clipboard = '2020-01-02 active=612 resting=1890 weight=180 lb'; // Health lines import on the first tap
  await old.tap('paste');
  await old.tap('export');
  assert.ok(old.shared, 'export hands a file to the share sheet');

  const fresh = openApp();
  assert.deepEqual(todayTotals(fresh), { kcal: 0, p: 0, c: 0, f: 0 });
  fresh.fire('change', { id: 'imp', files: [old.shared], dataset: {} });
  await fresh.reading;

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

test('erase asks first when no snapshot can be saved, and can be undone', async () => {
  const app = openApp(); // no IndexedDB here, so there is no snapshot to fall back on
  await logByPaste(app, LINES);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('reset');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL, 'the first tap only asks');
  await app.tap('reset');
  assert.deepEqual(todayTotals(app), { kcal: 0, p: 0, c: 0, f: 0 });
  await app.tap('undo');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
});

const text = (app, sel) => app.run(`document.querySelector('${sel}').innerHTML`);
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
  await app.tap('editFood', { id: egg().id });
  assert.match(app.sheet(), /Values below are per \(g\)/);
  fill(app, { '#fn': 'Egg, whole', '#fper': '100', '#fk': '150', '#fp': '12', '#fc': '1', '#ff': '10', '#fsl': '', '#fsg': '', '#fpast': '0' });
  await app.tap('foodOk');
  assert.equal(egg().kcal, 150);
  await app.tap('undo');
  assert.equal(egg().kcal, 143);
});

test('undo closes a sheet that still holds the old data', async () => {
  const app = openApp();
  await logByPaste(app, LINES);
  const [first, second] = app.json('entries(today()).map(e => e.id)');
  await app.tap('editEntry', { id: first });
  fill(app, { '#eg': '150', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk');
  await app.tap('editEntry', { id: second });
  await app.tap('undo');
  assert.equal(app.sheet(), '', 'saving from that sheet would have been lost');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
});

test('a backup imported over saved meals and targets can be undone', async () => {
  const app = openApp();
  app.run(`S.meals.push({ id: 'm1', name: 'Test bowl', items: [{ foodId: S.foods[0].id, g: 50 }] }); S.targets.kcal = 2000; save()`);
  const fresh = JSON.stringify(openApp().json('S'));
  app.fire('change', { id: 'imp', files: [new File([fresh], 'fuel-backup.json')], dataset: {} });
  await app.reading;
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
  app.fire('change', { id: 'imp', files: [new File([backup], 'fuel-backup.json')], dataset: {} });
  await app.reading;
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
  second.fire('change', { id: 'imp', files: [new File([JSON.stringify(openApp().json('S'))], 'fuel-backup.json')], dataset: {} });
  await second.reading;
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
  app.fire('change', { id: 'imp', files: [new File([backup], 'fuel-backup.json')], dataset: {} });
  await app.reading;
  await app.tap('retry');
  assert.equal(storage.getItem('fuel.v1'), DAMAGED, 'no copy, so not written over');
  assert.match(text(app, '#toast'), /Save the unreadable file first/);

  await app.tap('saveBad');
  assert.equal(await app.shared.text(), DAMAGED);
  assert.equal(app.bar(), '');
  assert.equal(openApp(storage).run('S.targets.kcal'), 2000);
  assert.equal(openApp(storage).bar(), '');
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
  await app.tap('reset');
  assert.match(text(app, '#toast'), /Unreadable data is still on Backup/);
  assert.equal(storage.getItem('fuel.v1.unreadable.1'), '[1]');

  await app.tap('delBad');
  assert.equal(storage.getItem('fuel.v1.unreadable'), DAMAGED, 'the first tap only asks');
  await app.tap('delBad');
  assert.equal(storage.getItem('fuel.v1.unreadable'), null);
  assert.equal(storage.getItem('fuel.v1.unreadable.1'), null);
  assert.doesNotMatch(app.screen(), /unreadable/);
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
  app.run('ui.week = addDays(monday(today()), -28)');
  await app.tap('pv', { v: 'week' });
  assert.match(app.screen(), new RegExp(`data-a="goDay" data-k="${app.run('ui.week')}"`));
  assert.doesNotMatch(app.screen(), /data-a="navAdd"/);
});

test('every file the service worker caches for offline use exists', () => {
  const sw = read('sw.js');
  new vm.Script(sw, { filename: 'sw.js' }); // syntax
  const shell = sw.match(/const SHELL = \[(.*?)\]/);
  assert.ok(shell, 'sw.js should declare SHELL');
  const files = [...shell[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  assert.ok(files.includes('index.html'));
  // one missing file makes the whole service worker install fail
  for (const f of files) assert.ok(existsSync(new URL('../' + f, import.meta.url)), `${f} is missing`);
  JSON.parse(read('manifest.webmanifest'));
});
