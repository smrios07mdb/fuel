// The page as it runs inside the iPhone app. The real apple/Phone/bridge.js is loaded, and the test is the phone:
// it keeps the files and answers each call. apple/FuelCore tests the real files and the real inbox. All data here is made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, entry, fill, pasteLine } from './phone.mjs';

const BRIDGE = fileURLToPath(new URL('../../apple/Phone/bridge.js', import.meta.url));
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const NOT_SAVED = 'Not saved. Your last change is only on this screen.';
const UNREADABLE = 'Your saved data could not be read. It has been kept.';
const DAMAGED = '{"v":1,"foods":[{"name":"Made up';

const bar = page => page.locator('#bar');
const sheet = page => page.locator('#sheet');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const browserStored = page => page.evaluate(() => localStorage.getItem('fuel.v1'));
const logged = text => Object.values(JSON.parse(text).log).flatMap(d => d.entries).length;

// The files on a made-up phone. Opening another app on the same ones is closing and opening it again.
// A key in `unreadable` is a file that is there but cannot be read.
// inbox: the entries from the watch that wait. pack: the last one the page made for the watch.
const newPhone = files => ({ files: new Map(Object.entries(files || {})), unreadable: new Set(), failWrites: false, writes: 0, previous: null, screenOn: false, inbox: [], pack: null });

async function openApp(context, phone = newPhone()) {
  context.on('dialog', dialog => {
    const { fuel, key, value, keepPrevious, on, ids, pack } = JSON.parse(dialog.message());
    if (fuel === 'awake') { phone.screenOn = on; return dialog.dismiss(); }
    if (fuel === 'waiting') return dialog.accept(JSON.stringify({ ok: true, entries: phone.inbox }));
    if (fuel === 'added') { phone.inbox = phone.inbox.filter(text => !ids.includes(JSON.parse(text).id)); return dialog.accept('{"ok":true}'); }
    // The pack goes out a moment after a save, so a test can end with the call still open: the closed page is no error.
    if (fuel === 'pack') { phone.pack = JSON.parse(pack); return dialog.accept('{"ok":true}').catch(() => {}); }
    if (fuel !== 'set' && phone.unreadable.has(key)) return dialog.accept('{"ok":false}');
    if (fuel === 'set') {
      phone.writes++;
      if (phone.failWrites) return dialog.accept('{"ok":false}');
      if (keepPrevious) phone.previous = phone.files.get(key);
      phone.files.set(key, value);
    }
    if (fuel === 'remove') phone.files.delete(key);
    return dialog.accept(JSON.stringify({ ok: true, ...(fuel === 'get' && { value: phone.files.get(key) }) }));
  });
  await context.addInitScript({ path: BRIDGE });
  return setUpPhone(context);
}

async function openBackup(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
}

test('the data is in the phone’s file, and is there after closing and reopening', async ({ context, browser }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  await pasteLine(page);
  expect(logged(phone.files.get('fuel.v1'))).toBe(1);
  expect(await browserStored(page)).toBeNull();
  await page.close();

  const again = await browser.newContext();
  const reopened = await openApp(again, phone);
  await expect(entry(reopened)).toHaveCount(1);
  await expect(bar(reopened)).toBeHidden();
  await again.close();
});

test('a write that fails shows the Not saved bar, the file stays, and Try again saves', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  const before = phone.files.get('fuel.v1');
  phone.failWrites = true;
  await pasteLine(page);
  await expect(bar(page)).toContainText(NOT_SAVED);
  expect(phone.files.get('fuel.v1')).toBe(before);
  await bar(page).getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('#toast')).toHaveText('Still not saved. Free up storage, then try again.');

  phone.failWrites = false;
  await bar(page).getByRole('button', { name: 'Try again' }).click();
  await expect(bar(page)).toBeHidden();
  expect(logged(phone.files.get('fuel.v1'))).toBe(1);
});

test('the file before a save is kept as the previous one', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  const first = phone.files.get('fuel.v1');
  await pasteLine(page);
  expect(phone.previous).toBe(first);
});

test('a damaged file is kept and never written over', async ({ context, browser }) => {
  const phone = newPhone({ 'fuel.v1': DAMAGED });
  const page = await openApp(context, phone);
  await expect(bar(page)).toContainText(UNREADABLE);
  expect(phone.files.get('fuel.v1')).toBe(DAMAGED);
  expect(phone.files.get('fuel.v1.unreadable')).toBe(DAMAGED);

  // A change is saved beside the kept copy, and the damaged file does not become the previous good one.
  await pasteLine(page);
  expect(logged(phone.files.get('fuel.v1'))).toBe(1);
  expect(phone.previous).toBeNull();
  expect(phone.files.get('fuel.v1.unreadable')).toBe(DAMAGED);
  await page.close();

  const again = await browser.newContext();
  const reopened = await openApp(again, phone);
  await expect(bar(reopened)).toContainText(UNREADABLE);
  await bar(reopened).getByRole('button', { name: 'Save the unreadable file' }).click();
  await expect(bar(reopened)).toBeHidden();
  expect((await reopened.evaluate(() => window.testShared)).text).toBe(DAMAGED);
  expect(phone.files.get('fuel.v1.unreadable')).toBe(DAMAGED);
  await again.close();
});

test('Import backup shows Food days, Weigh-ins and Training sets before and after', async ({ context, browser }) => {
  // The backup comes from the web app on another phone: two made-up weeks and two sets.
  const web = await browser.newContext();
  const old = await setUpPhone(web);
  await fill(old, '2030-01-15');
  const backup = await old.evaluate(program => {
    addProgram(readProgram(program));
    const set = n => ({ block: 'made-up-a', cycle: 0, day: 0, slot: 0, set: n, exercise: 'wobble-press', name: 'Wobble press', weight: 20, reps: 9, done: true, date: '2030-01-10', at: 1894300000000 });
    S.training.blocks['made-up-a'].sets = [set(0), set(1)];
    return madeBackup();
  }, PROGRAM);
  await web.close();

  const phone = newPhone();
  const page = await openApp(context, phone);
  await openBackup(page);
  const chooser = page.waitForEvent('filechooser');
  await button(page.locator('#app'), 'Import backup').click();
  await (await chooser).setFiles({ name: 'fuel-backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });

  const row = name => sheet(page).locator('tbody tr', { has: page.getByRole('rowheader', { name, exact: true }) }).locator('td');
  await expect(row('Food days')).toHaveText(['0', '15']);
  await expect(row('Weigh-ins')).toHaveText(['0', '28']);
  await expect(row('Training sets')).toHaveText(['0', '2']);
  await button(sheet(page), 'Replace my data').click();
  await expect(page.locator('#toast')).toContainText('Backup restored');
  expect(Object.keys(JSON.parse(phone.files.get('fuel.v1')).log)).toHaveLength(15);
});

test('a share sheet that does not open is not counted as a backup', async ({ context }) => {
  const page = await openApp(context);
  await openBackup(page);
  await expect(page.locator('#app')).toContainText('Deleting the app removes them.');
  await expect(page.locator('#app')).not.toContainText('Safari');
  await expect(page.locator('#snapinfo')).not.toContainText('Safe from iOS clean-up');
  await page.evaluate(() => { window.File = function () { throw new Error('no file sharing'); }; });
  await button(page.locator('#app'), 'Back up now').click();
  await expect(page.locator('#toast')).toHaveText('The share sheet did not open. Try again.');
  expect(await page.evaluate(() => S.meta.lastBackup)).toBe(0);
});

test('a running rest asks the app to keep the screen on, and lets go when it is skipped', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  await page.evaluate(program => addProgram(readProgram(program)), PROGRAM);
  await tab(page, 'Train');
  await page.getByRole('button', { name: 'Wobble press set 1 done', exact: true }).click();
  await expect.poll(() => phone.screenOn).toBe(true);
  await button(page.getByRole('region', { name: 'Rest timer' }), 'Skip rest').click();
  await expect.poll(() => phone.screenOn).toBe(false);
});

const LUNCH = { id: 'e1', slot: 'Lunch', foodId: 'madeup1', name: 'Test stew', g: 300, kcal: 400, p: 30, c: 40, f: 12 };
const SAVED = JSON.stringify({ v: 1, foods: [{ id: 'madeup1', name: 'Test stew', kcal: 133, p: 10, c: 13, f: 4 }], log: { '2030-01-15': { entries: [LUNCH] } } });

test('a data file that cannot be read is not shown as an empty log, and Try again reads it again', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED });
  phone.unreadable.add('fuel.v1');
  const page = await openApp(context, phone);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fuel did not open');
  await expect(page.locator('#app')).toContainText('Your saved data could not be opened. It is kept, and nothing was changed.');
  // Nothing to log into, so nothing typed can be lost.
  await expect(page.locator('nav')).toBeHidden();
  await expect(page.locator('#app button')).toHaveCount(1);
  await button(page.locator('#app'), 'Try again').click();
  await expect(page.locator('#toast')).toHaveText('Still could not be opened.');
  expect(phone.writes).toBe(0);

  phone.unreadable.clear();
  await button(page.locator('#app'), 'Try again').click();
  await expect(entry(page)).toHaveCount(1);
  await expect(page.locator('nav')).toBeVisible();
  await expect(bar(page)).toBeHidden();
  await pasteLine(page);
  expect(logged(phone.files.get('fuel.v1'))).toBe(2);
});

test('a kept copy that cannot be read does not stop the app from opening', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED, 'fuel.v1.unreadable': DAMAGED, 'fuel.v1.unreadable.open': 'fuel.v1.unreadable' });
  phone.unreadable.add('fuel.v1.unreadable');
  const page = await openApp(context, phone);
  await expect(entry(page)).toHaveCount(1);
  await expect(bar(page)).toBeHidden();
});

test('a kept copy that cannot be saved or deleted says so', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED, 'fuel.v1.unreadable': DAMAGED });
  const page = await openApp(context, phone);
  await openBackup(page);
  const save = button(page.locator('#app'), 'Save the unreadable file');
  await expect(save).toBeVisible();
  phone.unreadable.add('fuel.v1.unreadable');
  await save.click();
  await expect(page.locator('#toast')).toHaveText('That file could not be opened. Try again.');
  expect(await page.evaluate(() => window.testShared)).toBeUndefined();

  await button(page.locator('#app'), 'Delete the unreadable data').click();
  await page.getByRole('button', { name: 'Tap again. This cannot be undone' }).click();
  await expect(page.locator('#toast')).toHaveText('The unreadable data could not be deleted. Try again.');
  expect(phone.files.get('fuel.v1.unreadable')).toBe(DAMAGED);
});

// Entries from the watch (docs/watch-sync.md). The clock here stands at noon on 2030-01-15. All are made up.
const watchEntry = (id, kind, more) => JSON.stringify({ format: 'fuel-entry', version: 1, id, at: new Date('2030-01-14T19:00:00').getTime(), day: '2030-01-14', kind, ...more });
const watchMeal = id => watchEntry(id, 'meal', { slot: 'Dinner', items: [{ foodId: 'madeup1', name: 'Test stew', g: 300, kcal: 400, p: 30, c: 40, f: 12 }] });

test('entries that waited are added on open with their own day, and the pack says they are in', async ({ context }) => {
  const phone = newPhone();
  phone.inbox = [watchMeal('w1')];
  const page = await openApp(context, phone);
  await expect.poll(() => phone.inbox.length).toBe(0);
  expect(Object.keys(JSON.parse(phone.files.get('fuel.v1')).log)).toEqual(['2030-01-14']);
  await expect.poll(() => phone.pack?.added).toEqual(['w1']);
  expect(phone.pack.day).toBe('2030-01-15');
  expect(phone.pack.eaten.kcal).toBe(0);

  // One that arrives while the page is open is added at once, and every save is followed by a pack.
  await button(page.locator('#app'), 'Previous day').click();
  await expect(entry(page)).toHaveCount(1);
  phone.inbox = [watchMeal('w2')];
  await page.evaluate(() => window.fuelArrived());
  await expect(entry(page)).toHaveCount(2);
  await expect.poll(() => phone.pack.added).toEqual(['w1', 'w2']);
  await button(page.locator('#app'), 'Next day').click();
  await pasteLine(page);
  await expect.poll(() => phone.pack.eaten.kcal).toBe(400);
});

test('Backup lists what the watch sent that cannot be added yet, and fits the screen', async ({ context }) => {
  const phone = newPhone();
  phone.inbox = [watchEntry('w3', 'set', { key: { block: 'made-up-a', cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press' }, name: 'Wobble press', weight: 20, reps: 9 })];
  const page = await openApp(context, phone);
  await openBackup(page);
  const app = page.locator('#app');
  await expect(app).toContainText('From your watch');
  await expect(app).toContainText('1 entry not added. For a training program this phone does not have.');
  await expect(app).toContainText('Jan 14 · Wobble press · 44.09 lb · 9 reps');
  const load = button(app, 'Load program file');
  await load.scrollIntoViewIfNeeded();
  expect((await load.boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/backup-watch.png' });

  const chooser = page.waitForEvent('filechooser');
  await load.click();
  await (await chooser).setFiles({ name: 'program.json', mimeType: 'application/json', buffer: Buffer.from(PROGRAM) });
  await expect.poll(() => phone.inbox.length).toBe(0);
  await expect(app).not.toContainText('From your watch');
  await expect.poll(() => phone.pack.program?.days.length).toBeGreaterThan(0);
});
