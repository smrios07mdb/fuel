// Data written by the page that is on the phone now must open in this one with every entry in it. The older pages
// are the real ones, from this repository's history, and write made-up data.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { onePage, onePageAt } from '../one-page.mjs';
import { test, expect, setUpPhone, tab, savedFoods } from './phone.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const APP = 'http://localhost/';
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
// What comes from origin is read signed in: GitHub's test machine keeps no login of its own.
const origin = (...args) => execFileSync('bash', ['.github/workflows/git-login.sh', ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const has = commit => { try { git('cat-file', '-e', `${commit}:index.html`); return true; } catch { return false; } };
function pageAt(commit) { // GitHub's test machine starts with the newest commit alone, so an older one is fetched
  if (!has(commit)) origin('fetch', '--quiet', '--no-tags', ...(git('rev-parse', '--is-shallow-repository') === 'true' ? ['--depth=1'] : []), 'origin', commit);
  return onePage(git('show', `${commit}:index.html`) + '\n', file => git('show', `${commit}:${file}`) + '\n');
}
const OLD = {
  'the site of Oct 29, 2026': () => pageAt('f593d5e1295930e6c9dac69d380f72f185097dde'),
  'the site of Dec 22, 2026': () => pageAt('daf199c1b02dca6eb17e5a7cda44637989fd7720'),
  'the site as it is now': () => pageAt(origin('ls-remote', 'origin', 'refs/heads/gh-pages').split('\t')[0]),
};
const THIS = onePageAt(ROOT + 'index.html');
const stamped = version => execFileSync('bash', ['.github/workflows/site.sh', 'stamp', version, '2030-01-15T15:12:00Z'], { cwd: ROOT, input: THIS, encoding: 'utf8' });
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');

const storage = page => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map(k => [k, localStorage.getItem(k)])));
const data = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const snaps = page => page.evaluate(() => snapList());
const seen = page => page.evaluate(() => localStorage.getItem('fuel.opened'));

// Opens an older page at the app's own address, on the same storage.
async function openOld(context, html) {
  await context.unrouteAll();
  await context.route('**/*', route => route.request().url() === APP
    ? route.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }) : route.abort()); // October's page asks Google for its fonts
  const page = await context.newPage(), broken = [];
  page.on('pageerror', e => broken.push(e.message));
  await page.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await page.goto(APP);
  expect(broken).toEqual([]);
  return page;
}
async function openThis(context, version) {
  await context.unrouteAll();
  const page = await setUpPhone(context, { html: stamped(version) });
  await expect.poll(() => seen(page)).toBe(version); // the safety copy is done
  return page;
}

// Every part is as it was. This version may only add: a field it fills in for older data, and for a planned set that
// was removed, the exercise it was removed from. And to `saves`, the count of this window's saves next to the older ones.
function expectKept(now, was) {
  for (const part of Object.keys(was)) {
    const want = structuredClone(was[part]);
    if (part === 'training') for (const b of Object.values(want.blocks)) b.cutFor = { '0|0|0': 'wobble-press', '1|0|1': 'sofa-lift', ...b.cutFor };
    // The warm-ups changed by hand: none yet in data from before they could be.
    if (part === 'training') for (const b of Object.values(want.blocks)) b.warmSets ??= [];
    if (part === 'saves') expect(Object.keys(now[part]), part).toHaveLength(Object.keys(want).length + 1);
    if (['targets', 'profile', 'settings', 'meta', 'saves'].includes(part)) expect(now[part], part).toMatchObject(want);
    else expect(now[part], part).toEqual(want);
  }
}

// One of everything the older page can hold, through its own functions.
const fillOld = (page, program) => page.evaluate(async program => {
  const food = name => S.foods.find(f => f.name.startsWith(name));
  S.foods.push({ id: 'madeupstew', name: 'Test stew "à la" <b>', kcal: 133, p: 10, c: 13.3, f: 4, serving: { label: 'bowl', g: 300 }, src: 'est' });
  S.foods.push({ id: 'madeupchili', name: 'Test chili', kcal: 120, p: 9, c: 8, f: 5, serving: null, src: 'recipe',
    recipe: { items: [{ foodId: food('Ground beef').id, g: 400 }, { foodId: food('Brown rice').id, g: 200 }], yield: 900, portions: 4 } });
  S.meals.push({ id: 'madeupmeal', name: 'Test supper', items: [{ foodId: 'madeupstew', g: 300 }, { foodId: food('Arugula').id, g: 40 }] });
  for (let i = 0; i < 20; i++) {
    const k = addDays(today(), -i);
    S.log[k] = { complete: i > 0, entries: [mkEntry(food('Oats'), 50 + i, 'Breakfast', 'Oats bowl'), { ...mkEntry(food('Test stew'), 300, 'Lunch'), amt: '1 bowl' }, mkEntry(food('Test chili'), 225.5, 'Dinner')] };
    S.weights[k] = 82.345 + i / 10;
    S.health[k] = { active: 600 + i, resting: 1850 };
    S.body[k] = i % 2 ? { fat: 18.2 } : { fat: 18.4, lean: 66.1 };
  }
  S.log[today()].skip = ['Snacks'];
  S.days.push({ id: 'madeupday', name: 'Test usual day', entries: S.log[today()].entries.map(({ id, ...e }) => e) });
  Object.assign(S.targets, { kcal: 2222, p: 177, c: 211, f: 74, goalKg: 79.5 });
  Object.assign(S.profile, { sex: 'f', age: 44, heightCm: 171, activity: 1.725 });
  Object.assign(S.settings, { unit: 'kg', usdaKey: 'made-up-key', branded: true });
  S.meta.lastBackup = Date.now() - 864e5;
  if (typeof addProgram === 'function') { // October's page had no training yet
    addProgram(readProgram(program));
    const block = S.training.blocks['made-up-a'];
    for (const [set, reps] of [9, 8].entries()) block.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: 0, set, exercise: 'wobble-press', name: 'Wobble press', weight: 20.5, reps, done: true, date: today(), at: Date.now() });
    Object.assign(block, { cycle: 1, times: { '0|0': { start: Date.now() - 36e5, end: Date.now() } }, cuts: { '0|0|0': 1, '1|0|1': 1 },
      skips: { '1|1|0': true }, swaps: { '1|0|1': 'sofa-lift' }, order: { '1|0': [1, 0] }, rest: { 'teapot-row': 135 }, steps: { 'wobble-press': 2.5 },
      warmTicks: { '0|0|0': [true, false] }, generalTicks: { '0|0': [true] }, warmCounts: { '0|0|0': 1 } });
  }
  localStorage.setItem('fuel.pv', 'charts');
  save();
  await snapshot();
}, program);

for (const [name, old] of Object.entries(OLD)) {
  test(`data from ${name} opens with nothing lost, and the safety copy brings it back`, async ({ context }) => {
    const before = await openOld(context, old());
    await fillOld(before, PROGRAM);
    const wasStored = await storage(before), was = await data(before), wasSnaps = await snaps(before);
    expect(Object.keys(was.log)).toHaveLength(20);
    expect(wasSnaps.length).toBeGreaterThan(0);
    await before.close();

    const page = await openThis(context, '900001');
    // Opening writes nothing over what was there: the one new thing is the note of the version.
    expect(await storage(page)).toEqual({ ...wasStored, 'fuel.opened': '900001' });
    expect((await snaps(page)).filter(x => !x.k.startsWith('update-') || x.why !== 'before the update to version 900001')).toEqual(wasSnaps);

    // It is on the screens, not only in storage.
    await expect(page.locator('#app')).toContainText('Test stew "à la" <b>');
    await expect(page.locator('#app')).toContainText('Test chili');
    await savedFoods(page);
    await page.getByRole('button', { name: /^Meals ·|^Ingredients ·/ }).first().click();
    await expect(page.locator('#app')).toContainText('Test chili');
    await tab(page, 'Progress');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Progress');

    // And the first save keeps every part as it was, next to what this version adds.
    await page.evaluate(() => { S.weights[addDays(today(), -30)] = 90; save(); });
    const now = await data(page);
    expect(now.weights['2029-12-16']).toBe(90);
    delete now.weights['2029-12-16'];
    expectKept(now, was);

    // The way back for the data, by hand from Settings. Damage it first.
    await page.evaluate(() => { S.log = {}; S.foods.pop(); save(); });
    await tab(page, 'Settings');
    await page.getByRole('button', { name: /^Data from before this update/ }).click();
    const sheet = page.locator('#sheet');
    await sheet.locator('.row', { hasText: 'before the update to version 900001' }).click();
    await sheet.locator('#repfoot .btn.pri').click();
    await expect(page.locator('#toast')).toContainText('Restored');
    expectKept(await data(page), was);
  });
}

test('after a way back, the Dec 22 page still opens what this one saved', async ({ context }) => {
  const html = OLD['the site of Dec 22, 2026']();
  const first = await openOld(context, html);
  await fillOld(first, PROGRAM);
  await first.close();
  const page = await openThis(context, '900001');
  await page.evaluate(() => { S.weights[today()] = 77.7; save(); });
  const saved = await storage(page);
  await page.close();
  const again = await openOld(context, html);
  expect(await storage(again)).toEqual(saved);
  await expect(again.locator('#app')).toContainText('Test chili');
  await again.evaluate(() => save());
  expect(await data(again)).toEqual(JSON.parse(saved['fuel.v1']));
});

test('each update keeps its own copy, five at most, and the same version again keeps none', async ({ context }) => {
  let page = await openThis(context, '1');
  const copies = async () => (await snaps(page)).filter(x => x.k.startsWith('update-'));
  expect(await copies()).toEqual([]); // a new phone has nothing to copy
  await page.evaluate(() => { S.weights[today()] = 80; save(); });
  await page.reload();
  await expect(page.locator('#app')).toContainText('Lunch');
  expect(await copies()).toEqual([]);
  for (let v = 2; v <= 8; v++) {
    const text = await page.evaluate(() => localStorage.getItem('fuel.v1'));
    await page.close();
    await context.unrouteAll();
    page = await setUpPhone(context, { at: `2030-01-15T12:0${v}:00`, html: stamped(String(v)) });
    await expect.poll(() => seen(page)).toBe(String(v));
    const [newest] = await copies();
    expect([newest.why, newest.data]).toEqual([`before the update to version ${v}`, text]);
    if (v < 8) await page.evaluate(v => { S.weights[today()] = 80 + v; save(); }, v);
  }
  await expect.poll(async () => (await copies()).length).toBe(5);
  await page.close();
  await context.unrouteAll();
  page = await setUpPhone(context, { at: '2030-01-15T12:20:00', html: stamped('9') }); // nothing changed since version 8 opened
  await expect.poll(() => seen(page)).toBe('9');
  const last = await copies();
  expect(last.map(x => x.why.split(' ').pop())).toEqual(['9', '7', '6', '5', '4']);
});

// A roll back puts an older page on a phone whose data a newer one saved.
test('a newer mTOR’s data is left alone, with no copy of it and no note of the version', async ({ context }) => {
  const before = await openThis(context, '1');
  await before.evaluate(() => { S.weights[today()] = 80; save(); });
  await before.evaluate(() => snapshot());
  await before.evaluate(() => localStorage.setItem('fuel.v1', JSON.stringify({ ...S, v: 2 })));
  const stored = await storage(before), kept = await snaps(before);
  await before.close();
  await context.unrouteAll();
  const page = await setUpPhone(context, { html: stamped('2') });
  await expect(page.locator('#app')).toContainText('This data is from a newer mTOR. Update the app, then open it again.');
  await page.waitForTimeout(2000); // past the delayed snapshot
  expect(await storage(page)).toEqual(stored);
  expect(await snaps(page)).toEqual(kept);
});

test('a copy that cannot be made is said in Settings and tried again on the next open', async ({ context }) => {
  const before = await openThis(context, '1');
  await before.evaluate(() => { S.weights[today()] = 80; save(); });
  await before.close();
  await context.unrouteAll();
  const page = await setUpPhone(context, { html: stamped('2').replace('<script>', '<script>IDBObjectStore.prototype.put=()=>{throw new Error("full")};') });
  await tab(page, 'Settings');
  await expect(page.getByRole('button', { name: /^No safety copy could be made/ })).toBeVisible();
  expect(await seen(page)).toBe('1');
  await page.close();
  const next = await openThis(context, '2');
  expect((await snaps(next)).filter(x => x.k.startsWith('update-'))).toHaveLength(1);
});

test('Settings shows the version and when it was published, at a size to read and tap', async ({ context }) => {
  const before = await openThis(context, '70');
  await before.evaluate(() => { S.weights[today()] = 80; save(); });
  await before.close();
  const page = await openThis(context, '71');
  await tab(page, 'Settings');
  const card = page.locator('.sec', { hasText: 'This app' });
  await expect(card).toContainText('Version 71');
  await expect(card).toContainText(/Published Jan 15, 2030/);
  const restore = card.getByRole('button', { name: /^Data from before this update/ });
  expect((await restore.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  if (process.env.SHOT) { await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: process.env.SHOT }); }
});

test('Settings opened before the safety copy is done gets its row as soon as it is', async ({ context }) => {
  const before = await openThis(context, '1');
  await before.evaluate(() => { S.weights[today()] = 80; save(); });
  await before.close();
  await context.unrouteAll();
  // the list of copies is read only after the phone has answered about storage, which waits here
  const page = await setUpPhone(context, { html: stamped('2').replace('<script>', '<script>navigator.storage.persist=()=>new Promise(done=>{window.answerStorage=done});') });
  await tab(page, 'Settings');
  await expect(page.locator('#buildsec')).toContainText('Version 2');
  const row = page.getByRole('button', { name: /^Data from before this update/ });
  await expect(row).toHaveCount(0);
  await page.evaluate(() => window.answerStorage(true));
  await expect(row).toBeVisible();
});

test('a page that was never published shows no version', async ({ context }) => {
  const page = await setUpPhone(context);
  await tab(page, 'Settings');
  await expect(page.locator('#app')).not.toContainText('This app');
  expect(await seen(page)).toBe(null);
});
