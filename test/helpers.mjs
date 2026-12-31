// What the page's tests share (test/*.test.mjs). It runs the real scripts of the page (index.html and page/) in Node, with a
// stand-in for the parts of the browser it touches. No dependencies. Run all the tests: node --test test/*.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { onePage, scriptsOf } from './one-page.mjs';
import { bodyDay } from './browser/made-up-body.mjs';

export const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
export const html = onePage(read('index.html'), read); // the page with its styles and scripts in it
const scripts = scriptsOf(read('index.html'), read).map(({ file, code }) => new vm.Script(code, { filename: file }));
const markup = html.replace(/<script>[\s\S]*?<\/script>/g, '');
export const flush = () => new Promise(done => setImmediate(done));

export function memoryStorage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
  };
}

// Enough of IndexedDB for the safety copy and the kept originals. Tests that leave it out run a phone without one.
export function memoryDb() {
  const dbs = new Map();
  const db = {
    dbs, loads: 0, // loads: how often every copy was read in full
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
              getAll: () => { db.loads++; return { result: [...all.values()] }; },
              getKey: k => ({ result: all.has(k) ? k : undefined }),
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
  return db;
}

// Opens the app. Passing the same storage again is a reload on the same phone. Give fuelFiles for the iPhone app,
// where the data is in files on the phone, fuelWatch, where the watch's entries wait, and fuelHealth, which reads Apple Health,
// and fuelCloud, which keeps the daily copy in iCloud Drive.
export function openApp(localStorage = memoryStorage(), indexedDB = undefined, fuelFiles = undefined, fuelWatch = undefined, fuelHealth = undefined, fuelCloud = undefined) {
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
    localStorage, Blob, File, TextDecoder, AbortController, URL: { createObjectURL: () => 'blob:made-up' },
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
  app.sheet = () => find('#shin').innerHTML; // what sheet() draws. The sheet's own status is beside it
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
export async function fromPlus(app, action) {
  if (!app.screen().includes(`data-a="${action}"`)) await app.run('A.navAdd()');
  await app.tap(action);
}
export async function logByPaste(app, lines) {
  app.clipboard = lines;
  await fromPlus(app, 'paste');
  await app.tap('plOk');
}

export const text = (app, sel) => app.run(`document.querySelector('${sel}').innerHTML`);
export const replaceOff = app => /data-a="repOk" disabled/.test(text(app, '#repfoot'));

// Taps the button that replaces the data. There is no IndexedDB here, so a phone with data of its own backs up first.
export async function replace(app) {
  if (replaceOff(app)) await app.tap('export');
  await app.tap('repOk');
}
// Picks a file on Import. Nothing is replaced until the sheet's button is tapped.
export async function pickFile(app, contents) {
  app.fire('change', { id: 'imp', files: [new File([contents], 'fuel-backup.json')], dataset: {} });
  await app.reading;
  await flush();
}
export async function importFile(app, contents) {
  await pickFile(app, contents);
  await replace(app);
}

// An entry is on Foods, inside its meal.
export const openMealOf = (app, id) => app.run(`ui.tab='foods';ui.fv='today';ui.meal=entries(ui.date).find(e=>e.id===${JSON.stringify(id)}).slot;render()`);
export async function editEntry(app, id) {
  openMealOf(app, id);
  await app.tap('editEntry', { id });
}

export const todayTotals = app => app.json('sum(entries(today()))');
export const rounded = t => Object.fromEntries(Object.entries(t).map(([k, v]) => [k, Math.round(v * 10) / 10]));

export const LINES = [
  'Breakfast | Egg, whole | 100 g | 2 eggs', // saved ingredient: macros come from the library
  'Dinner | Chicken rice bbq | 400 g | kcal=547 p=73 c=28 f=13.5', // new food with its own macros
].join('\n');
export const LINES_TOTAL = { kcal: 690, p: 85.6, c: 28.7, f: 23 };

export const fill = (app, values) => { for (const [sel, v] of Object.entries(values)) app.run(`document.querySelector('${sel}').value = ${JSON.stringify(v)}`); };

export const fillUp = storage => { // every write fails until the returned function is called
  const real = storage.setItem;
  storage.setItem = () => { throw new Error('full'); };
  return () => { storage.setItem = real; };
};

export const DAMAGED = '{"v":1,"foods":[{"name":"Made up';

export const settle = async () => { for (let i = 0; i < 8; i++) await flush(); };

export const putSnap = (app, k, t, data = '{}') => app.run(`snapPut(${JSON.stringify({ k, t, why: '', days: 1, data })})`);

// A damaged phone that has a snapshot of one logged lunch from before the damage.
export async function damagedWithSnapshot() {
  const db = memoryDb(), storage = memoryStorage(), before = openApp();
  await logByPaste(before, LINES);
  storage.setItem('fuel.v1', DAMAGED);
  const app = openApp(storage, db);
  await putSnap(app, 'auto-2020-01-01', 1, JSON.stringify(before.json('S')));
  return { app, db, storage };
}

export async function usedPhone() {
  const app = openApp();
  await logByPaste(app, LINES);
  app.clipboard = '2020-01-02 active=612 resting=1890 weight=180 lb fat=20';
  await fromPlus(app, 'paste');
  return app;
}

// Training: two made-up programs. Slot 1 of day 1 holds a different exercise in each.
export const PROGRAM_A = read('test/browser/made-up-program.json'), PROGRAM_B = read('test/browser/made-up-program-2.json');

export async function loadProgram(app, contents) {
  app.fire('change', { id: 'progfile', files: [new File([contents], 'program.json')], dataset: {} });
  await app.reading;
  await flush();
}
export const training = app => app.json('S.training || null');
export const aSet = (block, exercise, name) => ({ block, cycle: 0, day: 0, slot: 0, set: 0, exercise, name, weight: 20, reps: 9, done: true, date: '2020-01-02', at: 1 });
export const logSets = app => app.run(`S.training.blocks['made-up-a'].sets.push(${JSON.stringify(aSet('made-up-a', 'wobble-press', 'Wobble press'))});
  S.training.blocks['made-up-b'].sets.push(${JSON.stringify(aSet('made-up-b', 'stair-hop', 'Stair hop'))}); save()`);

export async function withTwoBlocks() {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  await loadProgram(app, PROGRAM_B);
  logSets(app);
  return app;
}
export async function eraseAll(app) {
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('reset');
  await flush();
}

// The clock of one opened app, set by the test. `at` is local time.
export function setClock(app, at) {
  app.run(`(() => { const Real = globalThis.RealDate || (globalThis.RealDate = Date), now = new Real('${at}').getTime();
    globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now); } static now() { return now; } }; })()`);
}
export const onTrain = async app => { await app.tap('tab', { t: 'train' }); return app.screen(); };
// Train: the line under the day's name, and the set to do now in the open exercise.
export const shown = html => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); // the words on screen
export const under = screen => screen.match(/id="trsub">(.*?)<\/p>/)[1];

// Behind the three dots: of an exercise, and of the day.
export async function onExercise(app, s, action, data = {}) {
  if (!app.screen().includes(`data-a="trSheet" data-s="${s}"`)) await app.tap('trOpenEx', { s });
  await app.tap('trSheet', { s });
  if (action === 'trMove') await app.tap('trPanel', { p: 'move' });
  await app.tap(action, { s, ...data });
}

export const freshBlockA = app => app.run(`S.training.blocks['made-up-a'].sets = []; S.training.blocks['made-up-b'].sets = []; save()`);
export const block = (app, id) => app.json(`S.training.blocks['${id}']`);

export const lookColours = () => Object.fromEntries(
  [...read('docs/look.md').matchAll(/^\| ([a-z ]+) \| (#[0-9A-F]{6}) \|/gm)].map(m => [m[1], m[2]]));

// docs/look-culture-screens.md: the rest of the screens, and the script that drew their pictures.
export const screensPage = read('docs/look-culture-screens.md');
export const pictureWords = page => page.replace(/<(style|svg)[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

/* ---------- the watch (docs/watch-sync.md) ---------- */
// The iPhone app gives the page window.fuelWatch: the inbox of entries from the watch, and where the pack goes.
// This stand-in keeps an entry until the page says its id is in. All entries here are made up.
export function phoneInbox() {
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

export const watchApp = (phone, storage = memoryStorage()) => openApp(storage, undefined, undefined, phone);
export const arrive = (app, phone, ...entries) => { phone.deliver(...entries); app.run('window.fuelArrived()'); };
export const tapTime = (day, time) => new Date(day + 'T' + time).getTime();
// what a workout started on this phone keeps of its clock (times.offset): minutes ahead of UTC then
export const zoneAt = at => 0 - new Date(at).getTimezoneOffset();
export const entryOf = (id, day, time, kind, rest) => ({ format: 'fuel-entry', version: 1, id, at: tapTime(day, time), day, kind, ...rest });
export const meal = (id, day, time = '12:00', kcal = 400) => entryOf(id, day, time, 'meal',
  { slot: 'Lunch', items: [{ foodId: 'madeup1', name: 'Test stew', g: 300, kcal, p: 30, c: 40, f: 12 }] });
export const KEY = { block: 'made-up-a', cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press' };
export const setEntry = (id, day, time, key = {}, weight = 11.34, reps = 9) =>
  entryOf(id, day, time, 'set', { key: { ...KEY, ...key }, name: 'Wobble press', weight, reps });

export async function watchWithProgram(phone = phoneInbox(), storage = memoryStorage()) {
  const app = watchApp(phone, storage);
  await loadProgram(app, PROGRAM_A);
  return app;
}

export const slotHolds = app => app.run("exIn(blocks()['made-up-a'],'0|0|0',slotAt(blocks()['made-up-a'].program,'0|0|0'))");
export const swapped = (id, set = 0, time = '18:00') => setEntry(id, '2020-03-02', time, { exercise: 'alt:mop-twirl', set });
export const healthApp = (phone, storage = memoryStorage(), db = memoryDb(), watch = undefined) => openApp(storage, db, undefined, watch, phone);
export async function answer(app, days = [], workouts = [], ok = true) {
  const done = app.context.window.fuelHealthRead(JSON.stringify({ ok, days, workouts }));
  for (let i = 0; i < 8; i++) await flush(); // the safety copy before a first read takes a few turns
  await done;
}
export async function readHealthNow(app, days, workouts) {
  app.run('A.healthRead()');
  await answer(app, days, workouts);
}

// Writing to Apple Health. The phone notes what the page says Health should hold. apple/FuelCore compares that with
// what it wrote, so each record is written once: its tests run a list this page makes, the last test here. Made up.
export const writePhone = () => {
  const phone = { asked: [], writes: [], read: since => phone.asked.push(since), write: what => phone.writes.push(JSON.parse(JSON.stringify(what))) };
  return phone;
};
export async function connected(phone = writePhone(), storage = memoryStorage(), watch = undefined) {
  const app = healthApp(phone, storage, memoryDb(), watch);
  await readHealthNow(app, [], []);
  return app;
}

// Today in the iPhone app. The app works the day out and the page draws it; the test is the app. Made up.
export const bodyPhone = () => {
  const phone = { asked: [], spans: [], readings: [], moves: [], loads: [], workouts: [], sleeps: [], read() {}, write() {}, scores() {}, body: k => phone.asked.push(k), bodyWeek: s => phone.spans.push(s),
    bodyReading: (id, k) => phone.readings.push(id + ' ' + k), bodyMoved: (id, k) => phone.moves.push(id + ' ' + k), bodyLoad: k => phone.loads.push(k), bodyWorkout: (k, start, name) => phone.workouts.push([k, start, name]),
    bodySleep: k => phone.sleeps.push(k) };
  return phone;
};
export const bodyStorage = () => {
  const storage = memoryStorage();
  storage.setItem('fuel.health', '1');
  return storage;
};
// The app's clock at `hour`, so that the evening does not depend on when the test runs.
export const atHour = (app, hour) => { app.run(`Date.prototype.getHours=function(){return ${hour}}`); return app; };
// The morning note is off on this phone, as after its switch in Settings: it is asked for 4 hours after the made-up night,
// so a test would else depend on the hour it runs at. The tests of the note turn it on (`noteAt` in today.test.mjs).
export const made = (storage = bodyStorage(), phone = bodyPhone(), watch = undefined) => {
  const app = openApp(storage, undefined, undefined, watch, phone);
  app.run('S.settings.morningNote = false');
  return { phone, app };
};
export async function openBody(day = bodyDay, storage = bodyStorage(), hour = 12) {
  const { app, phone } = made(storage);
  atHour(app, hour);
  phone.asked.length = 0; // the ask made as the app opened
  await app.tap('tab', { t: 'today' });
  const k = app.run('today()');
  app.context.window.fuelBody(JSON.stringify(day(k)));
  return { app, phone, k };
}
// Today with the morning note's switch on, at `time` by the clock on the day itself. The made-up night of bodyDay ends
// at 6:47 AM and that of sleepDay at 7:09 AM. `set`: what the day's answer is changed by.
export async function openNote(time = '08:00', day = bodyDay, storage = bodyStorage(), set = {}) {
  const { app, phone } = made(storage);
  const k = app.run('today()');
  setClock(app, `${k}T${time}:00`);
  app.run('S.settings.morningNote = true');
  await app.tap('tab', { t: 'today' });
  app.context.window.fuelBody(JSON.stringify({ ...day(k), ...set }));
  return { app, phone, k };
}
export const words = html => html.replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const PROGRAM = read('test/browser/made-up-program.json');
export const addProgramTo = app => app.run(`addProgram(readProgram(${JSON.stringify(PROGRAM)}));render()`);
export const firstDay = app => app.run("trDay(S.training.blocks['made-up-a'],0,0).name");
// Ticks every set of the program's first day on day k.
export const trainedOn = (app, k) => app.run(`{const b=S.training.blocks['made-up-a'];
  for(const q of trSlots(b,0,0))for(let i=0;i<q.need;i++)b.sets.push({block:'made-up-a',cycle:0,day:0,slot:q.s,set:i,exercise:q.id,name:q.ex.name,weight:20,reps:9,done:true,date:'${k}'});render()}`);

// ---------- warm-up sets with their own weight and reps ----------
export const warmEntry = (id, day, time, rest = {}, warmup = 0, exercise = 'wobble-press') => ({ ...entryOf(id, day, time, 'warmup',
  { key: { block: 'made-up-a', cycle: 0, day: 0, slot: 0, exercise, warmup }, done: true, ...rest }), version: 2 });
export const typeWarm = (app, i, field, value) => app.fire('input', { id: '', value, dataset: { ww: field, s: '0', i: String(i) } });
export const LB = n => Math.round(n * 0.45359237 * 1000) / 1000;
// the warm-ups of the first exercise as the watch gets them, in lb
export const warmPack = (app, day = 0) => app.json(`makePack().program.days[${day}].exercises[0].warmups.map(w=>[w.weight==null?null:r2(w.weight/KG_PER_LB),w.reps,w.done])`);

// The daily burn (tdee). 28 made-up days: food marked complete, a steady weight and, on the days `watch` names, a burn of
// 3,000 kcal. 2,700 eaten at a steady weight makes the correction 0.9. `hours` stores the hours the watch was worn.
// `before` adds that many earlier days, all logged well at the same numbers, so the correction is learned before the 28.
// `on` sets the clock before the days are made, for a test that depends on which of them fall in a week.
export function burnApp({ watch, ate = 2700, eaten = 28, weigh = true, hours, before = 0, on }) {
  const app = openApp(memoryStorage(), memoryDb());
  if (on) setClock(app, on);
  app.run(`for(let n=0;n<28;n++){const k=addDays(today(),-n);
    if(n<${eaten})S.log[k]={complete:true,entries:[{id:'e'+n,slot:'Lunch',name:'Test stew',g:300,kcal:${ate},p:100,c:200,f:80}]};
    if(${weigh})S.weights[k]=80;
    if(${JSON.stringify(watch)}.includes(n))S.health[k]={active:1000,resting:2000${hours ? `,watchHours:${hours}` : ''}};}
    for(let n=28;n<28+${before};n++){const k=addDays(today(),-n);S.weights[k]=80;S.health[k]={active:1000,resting:2000};
      S.log[k]={complete:true,entries:[{id:'e'+n,slot:'Lunch',name:'Test stew',g:300,kcal:2700,p:100,c:200,f:80}]};}
    save()`);
  app.short = (n, h, kcal = 700) => app.run(`S.health[addDays(today(),-${n})]={active:${kcal},resting:0,watchHours:${h}}`);
  app.burn = () => Math.round(app.run('tdee().best'));
  app.energy = () => app.run('pEnergy()');
  return app;
}
export const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// The service worker of the web version on a made-up server, for the tests of an update.
// `server.files` maps a path on the site to its contents, a path it lacks answers 404, and `server.offline` cuts the
// network. `stores` is what the browser keeps: every version on the same phone shares it.
const SITE = 'https://made-up.example.test/app/';
export function serviceWorker(source, server, stores = new Map()) {
  const on = {}, asked = [];
  const fetched = async req => {
    asked.push(req);
    if (server.offline) throw new TypeError('no network');
    const body = server.files[req.url.slice(SITE.length).split('?')[0] || 'index.html'];
    return new Response(body ?? 'not found', { status: body === undefined ? 404 : 200 });
  };
  const open = async name => {
    const kept = stores.get(name) || stores.set(name, new Map()).get(name);
    const put = async (req, res) => { kept.set(req.url, await res.arrayBuffer()); };
    return {
      put,
      match: async req => { const hit = kept.get(req.url.split('?')[0]); return hit && new Response(hit); },
      addAll: async list => { // all of them or none, as a browser does it
        const all = await Promise.all(list.map(async req => [req, await fetched(req)]));
        if (!all.every(([, res]) => res.ok)) throw new TypeError('a request failed');
        await Promise.all(all.map(([req, res]) => put(req, res)));
      },
    };
  };
  vm.runInNewContext(source, {
    self: { addEventListener: (type, fn) => { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open, keys: async () => [...stores.keys()], delete: async name => stores.delete(name) },
    Request: class { constructor(url, options) { Object.assign(this, { method: 'GET', ...options, url: new URL(url, SITE).href }); } },
    fetch: fetched, crypto, URL, location: { origin: new URL(SITE).origin },
  });
  const run = (type, event = {}) => { let done; on[type]({ ...event, waitUntil: p => { done = p; }, respondWith: p => { done = p; } }); return done; };
  return {
    stores, asked,
    // What the browser does with a new sw.js: install it and, only when that worked, let it take over.
    update: async () => { await run('install'); await run('activate'); },
    get: async path => (await run('fetch', { request: { method: 'GET', url: SITE + path } })).text(),
  };
}

// Days eaten one by one, each with the clock on it: `n` complete days from `first`, at `kcal` and `p` grams of protein.
export function eatDays(app, first, n, kcal = 2600, p = 190) {
  for (let i = 0; i < n; i++) {
    setClock(app, `${app.run(`addDays('${first}', ${i})`)}T12:00:00`);
    app.run(`ui.now = ui.date = today(); S.log[today()] = { complete: true, entries: [{ id: 'd' + today().replaceAll('-', ''), slot: 'Lunch', foodId: 'x', name: 'Test stew', g: 300, kcal: ${kcal}, p: ${p}, c: 200, f: 80 }] }; save()`);
  }
}
// The clock moves to `day` with the app open, and nothing is tapped.
export const moveTo = (app, day) => { setClock(app, `${day}T12:00:00`); app.run('ui.now = ui.date = today()'); };

/* ---------- what the watch can read ---------- */
// The fields of the pack as the watch app declares them, read from Pack.swift itself: {struct: {field: type}}. A field
// added there is checked with nothing to change here.
export function packTypes() {
  const types = {};
  for (const file of ['Pack.swift', 'Entry.swift']) {
    const open = [];
    for (const line of read(`apple/FuelCore/Sources/FuelCore/${file}`).split('\n').map(l => l.replace(/\/\/.*/, ''))) {
      const struct = line.match(/^\s*(?:public )?struct (\w+)/), field = line.match(/^\s*public var ([\w, ]+): ([\w.[\]?]+)\s*$/);
      if (field && open.at(-1)) for (const name of field[1].split(', ')) (types[open.at(-1)] ||= {})[name] = field[2];
      for (const brace of line.match(/[{}]/g) || []) brace === '{' ? open.push(struct ? struct[1] : null) : open.pop();
    }
  }
  return types;
}

// What the watch could not read in a pack: ['program.days[0].exercises[1].rest: null, not Double'], empty when it reads all.
// `seen` collects the fields that held a value.
export function packFaults(pack, types = packTypes(), seen = new Set()) {
  const faults = [];
  const look = (value, type, at) => {
    const fault = () => faults.push(`${at}: ${JSON.stringify(value)}, not ${type}`), name = type.split('.').pop();
    if (type.endsWith('?')) return value == null ? undefined : look(value, type.slice(0, -1), at);
    if (type.startsWith('[')) return Array.isArray(value) ? value.forEach((x, i) => look(x, type.slice(1, -1), `${at}[${i}]`)) : fault();
    if (name === 'String') return typeof value === 'string' && value.isWellFormed() ? undefined : fault();
    if (name === 'Bool') return typeof value === 'boolean' ? undefined : fault();
    if (name === 'Double') return typeof value === 'number' ? undefined : fault();
    if (name === 'Int') return Number.isInteger(value) && Math.abs(value) < 2 ** 31 ? undefined : fault(); // 32 bits on many watches
    if (name === 'Int64') return Number.isSafeInteger(value) ? undefined : fault();
    if (name === 'PackBody') return; // the app writes it, not the page
    assert.ok(types[name], `${at} is a ${type}, which is not in Pack.swift or Entry.swift`);
    if (value === null || typeof value !== 'object') return fault();
    for (const [field, of] of Object.entries(types[name])) {
      if (value[field] != null) seen.add(`${name}.${field}`);
      look(value[field], of, at ? `${at}.${field}` : field);
    }
  };
  look(pack, 'Pack', '');
  return faults;
}
