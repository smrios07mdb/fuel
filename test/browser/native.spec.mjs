// The page as it runs inside the iPhone app. The real apple/Phone/bridge.js is loaded, and the test is the phone:
// it keeps the files and answers each call. apple/FuelCore tests the real files and the real inbox. All data here is made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, progressScreen, entry, fill, openMeal, pasteLine } from './phone.mjs';
import { tickSet } from './train-page.mjs';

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
// A key in `unreadable` is a file that is there but cannot be read, one in `undeletable` cannot be removed.
// inbox: the entries from the watch that wait. pack: the last one the page made for the watch.
// asked: the day each read of Apple Health starts at. written: each list the page asked to have written to Health.
const newPhone = files => ({ files: new Map(Object.entries(files || {})), unreadable: new Set(), undeletable: new Set(), failWrites: false, writes: 0, previous: null, screenOn: false, inbox: [], pack: null, asked: [], written: [], scoresAsked: 0 });

async function openApp(context, phone = newPhone(), options) { // options: as for setUpPhone
  context.on('dialog', dialog => {
    const { fuel, key, value, keepPrevious, on, ids, pack, since, write } = JSON.parse(dialog.message());
    if (fuel === 'health') { phone.asked.push(since); return dialog.accept('{"ok":true}'); }
    if (fuel === 'healthLast') return dialog.accept(JSON.stringify({ ok: true, ...(phone.last && { read: phone.last }) })).catch(() => {});
    if (fuel === 'appleScores') return dialog.accept(JSON.stringify({ ok: true, saved: phone.apple || { count: 0, days: 0, goal: 28, twoLowering: 0, compared: 0 } })).catch(() => {});
    if (fuel === 'appleShare') { phone.appleShares = (phone.appleShares || 0) + 1; return dialog.accept('{"ok":true}'); }
    if (fuel === 'scores') { phone.scoresAsked++; return dialog.accept(JSON.stringify({ ok: !phone.failScores })); }
    // Like the pack, a write follows a save by a moment.
    if (fuel === 'healthWrite') { phone.written.push(write); return dialog.accept('{"ok":true}').catch(() => {}); }
    if (fuel === 'awake') { phone.screenOn = on; return dialog.dismiss(); }
    // A test that closes its page can leave this call open too.
    if (fuel === 'waiting') return dialog.accept(JSON.stringify({ ok: true, entries: phone.inbox })).catch(() => {});
    if (fuel === 'added') { phone.inbox = phone.inbox.filter(text => !ids.includes(JSON.parse(text).id)); return dialog.accept('{"ok":true}'); }
    // The pack goes out a moment after a save, so a test can end with the call still open: the closed page is no error.
    if (fuel === 'erased') { phone.erased = (phone.erased || 0) + 1; return dialog.accept('{"ok":true}').catch(() => {}); }
    if (fuel === 'pack') { phone.pack = JSON.parse(pack); return dialog.accept('{"ok":true}').catch(() => {}); }
    if (fuel !== 'set' && phone.unreadable.has(key)) return dialog.accept('{"ok":false}');
    if (fuel === 'set') {
      phone.writes++;
      if (phone.failWrites) return dialog.accept('{"ok":false}');
      if (keepPrevious) phone.previous = phone.files.get(key);
      phone.files.set(key, value);
    }
    if (fuel === 'remove' && phone.undeletable.has(key)) return dialog.accept('{"ok":false}');
    if (fuel === 'remove') phone.files.delete(key);
    return dialog.accept(JSON.stringify({ ok: true, ...(fuel === 'get' && { value: phone.files.get(key) }) }));
  });
  await context.addInitScript({ path: BRIDGE });
  const page = await setUpPhone(context, options);
  // Most of these read the food log, which is on Foods: the app opens on Today. Data that did not open has no tabs.
  if (await page.locator('nav button[data-t="foods"]').isVisible()) await tab(page, 'Foods');
  return page;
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

test('data from a newer mTOR leaves the phone’s file and the previous one byte for byte', async ({ context, browser }) => {
  // indented, so that any rewrite would change the text
  const newer = JSON.stringify({ ...JSON.parse(SAVED), v: 2, addedLater: ['Made up é 💪'] }, null, 1);
  const phone = newPhone({ 'fuel.v1': newer });
  phone.previous = SAVED;
  const waiting = JSON.stringify({ format: 'fuel-entry', version: 1, id: 'n1', at: 1894708800000, day: '2030-01-15', kind: 'weight', kg: 80 });
  phone.inbox = [waiting];
  const untouched = async page => {
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('mTOR did not open');
    await expect(page.locator('#app')).toContainText('This data is from a newer mTOR. Update the app, then open it again.');
    await expect(page.locator('nav')).toBeHidden();
    await expect(page.locator('#app button')).toHaveCount(0);
    await expect(bar(page)).toBeHidden();
    expect(await page.evaluate(() => snapList().then(all => all.length))).toBe(0);
    expect(phone.writes).toBe(0);
    expect([...phone.files]).toEqual([['fuel.v1', newer]]);
    expect(phone.previous).toBe(SAVED);
    expect([phone.pack, phone.inbox]).toEqual([null, [waiting]]);
  };
  const page = await openApp(context, phone);
  await untouched(page);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

  // taps around: the title, the message, the hidden tabs, and what the app calls on its own
  await page.getByRole('heading', { level: 1 }).click();
  await page.locator('#app .fail').click();
  await page.evaluate(() => {
    document.querySelectorAll('nav button[data-t]').forEach(b => b.click());
    window.fuelArrived();
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
    A.reset(); // Erase all data
  });
  await expect(page.locator('#sheet')).toBeHidden();
  await page.waitForTimeout(2000); // past the delayed pack and snapshot
  await untouched(page);
  await page.close();

  const again = await browser.newContext();
  await untouched(await openApp(again, phone));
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
  await tickSet(page, 'Wobble press', 1);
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('mTOR did not open');
  await expect(page.locator('#app')).toContainText('Your saved data could not be opened. It is kept, and nothing was changed.');
  // Nothing to log into, so nothing typed can be lost.
  await expect(page.locator('nav')).toBeHidden();
  await expect(page.locator('#app button')).toHaveCount(1);
  await button(page.locator('#app'), 'Try again').click();
  await expect(page.locator('#toast')).toHaveText('Still could not be opened.');
  expect(phone.writes).toBe(0);

  // held back here, so that the button and not the page's own next try opens it
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: true }));
  phone.unreadable.clear();
  await button(page.locator('#app'), 'Try again').click();
  await expect(page.locator('nav')).toBeVisible();
  await page.evaluate(() => delete document.hidden);
  await tab(page, 'Foods');
  await expect(entry(page)).toHaveCount(1);
  await expect(bar(page)).toBeHidden();
  await pasteLine(page);
  expect(logged(phone.files.get('fuel.v1'))).toBe(2);
});

test('a data file that could not be read opens by itself once it can be, with nothing written over it', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED });
  phone.unreadable.add('fuel.v1');
  const page = await openApp(context, phone);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('mTOR did not open');
  await page.waitForTimeout(2500); // it has tried again meanwhile
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('mTOR did not open');
  expect([phone.writes, phone.pack, phone.written.length]).toEqual([0, null, 0]);
  phone.unreadable.clear(); // the phone was unlocked. No tap and no reload
  await expect(page.locator('nav')).toBeVisible();
  expect(phone.files.get('fuel.v1')).toBe(SAVED);
  await tab(page, 'Foods');
  await expect(entry(page)).toHaveCount(1);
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
  const erase = button(page.locator('#app'), 'Delete the unreadable data');
  await expect(erase).toBeVisible(); // not left at Tap again

  phone.unreadable.clear();
  phone.undeletable.add('fuel.v1.unreadable');
  await erase.click();
  await page.getByRole('button', { name: 'Tap again. This cannot be undone' }).click();
  await expect(erase).toBeVisible();
  expect(phone.files.get('fuel.v1.unreadable')).toBe(DAMAGED);
});

test('arming the delete again right after it failed still gets the label back', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED, 'fuel.v1.unreadable': DAMAGED });
  phone.undeletable.add('fuel.v1.unreadable');
  const page = await openApp(context, phone, { at: '2030-01-15T12:00:00' });
  await openBackup(page);
  const erase = button(page.locator('#app'), 'Delete the unreadable data');
  const again = button(page.locator('#app'), 'Tap again. This cannot be undone');
  await erase.click();
  await again.click();
  await expect(page.locator('#toast')).toHaveText('The unreadable data could not be deleted. Try again.');
  await erase.click(); // before the 3 seconds of the first tap are over
  await expect(again).toBeVisible();
  await page.clock.runFor(4000);
  await expect(erase).toBeVisible();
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
  await openMeal(page, 'Dinner');
  await expect(page.locator('#app .mealin button.row', { hasText: 'Test stew' })).toHaveCount(2);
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

// Apple Health. The clock stands at noon on 2030-01-15. The app answers a read later, as here. All numbers are made up.
const healthRead = (page, days = [], workouts = []) => page.evaluate(reply => window.fuelHealthRead(reply), JSON.stringify({ ok: true, days, workouts }));
const DAYS = [
  { k: '2030-01-14', active: 612, resting: 1890, watchHours: 14 },
  { k: '2030-01-15', kg: 81.6, at: new Date('2030-01-15T07:00:00').getTime(), fat: 18.2, lean: 66.4 },
];
const WORKOUTS = [{ day: '2030-01-14', name: 'Running', min: 32, kcal: 310 }];
const NO_HEALTH = 'No Health data found. Check Settings, Health, Data Access.';

async function openHealth(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Apple Health/ }).click();
}
// The floor every screen keeps: no sideways scroll, and buttons a finger can hit.
async function fits(page, name) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  for (const b of await page.locator('#app button.btn:visible').all())
    expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(44);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
}

test('Connect Apple Health brings weight and yesterday’s burn in without pasting', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  // An earlier weigh-in, so today's is missing. Until Apple Health is connected, connecting it is the thing to check.
  await page.evaluate(() => { S.weights['2030-01-13'] = 82; save(); render(); });
  await tab(page, 'Settings');
  await expect(page.locator('#app')).toContainText('Apple Health is not connected yet.');
  await expect(page.locator('#app')).not.toContainText('Paste from Health');
  await openHealth(page);
  const app = page.locator('#app');
  await expect(app).not.toContainText('Shortcut steps');
  await fits(page, 'health-connect');
  await button(app, 'Connect Apple Health').click();
  await expect.poll(() => phone.asked).toEqual(['2029-12-16']);
  await healthRead(page, DAYS, WORKOUTS);
  // The first read shows what it did to the last 7 days.
  await expect(sheet(page)).toContainText('Apple Health changed the burn from your watch on 1 of the last 7 days.');
  await expect(sheet(page).locator('tbody tr').last()).toHaveText('Jan 14—2,502');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (process.env.SHOTS) await page.screenshot({ path: process.env.SHOTS + '/health-first.png' });
  await button(sheet(page), 'Done').click();
  await expect(app).toContainText('Last read today at 12:00 PM. mTOR reads by itself every day.');
  await expect(button(app, 'Read Apple Health')).toBeVisible();
  await expect(app.locator('.btn.pri')).toHaveCount(0);
  await expect(button(app, 'Paste from Health')).toHaveCount(0);
  await app.getByText('Before and after the first read').click();
  await fits(page, 'health-read');

  await tab(page, 'Settings');
  await expect(page.locator('#app')).not.toContainText('Apple Health is not connected yet.');
  await expect(page.locator('#app')).not.toContainText('Missing from Health');
  await expect(page.locator('#app')).not.toContainText('Paste from Health');

  await progressScreen(page, 'food');
  const energy = page.locator('#energy');
  await expect(energy).toContainText('Their energy is already in the day’s burn. It is never added again.');
  await expect(energy.locator('.row')).toHaveText('RunJan 14 · 32 min310kcal');
  await expect(energy).toContainText('2,502 kcal · 1 day');
  await fits(page, 'progress-energy');

  // Back to the front: it reads again, from a week before the last read, and nothing moves.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect.poll(() => phone.asked).toEqual(['2029-12-16', '2030-01-08']);
  await healthRead(page, DAYS, WORKOUTS);
  await expect(energy.locator('.row')).toHaveCount(1);
  expect(Object.keys(JSON.parse(phone.files.get('fuel.v1')).health)).toEqual(['2030-01-14']);
});

test('Settings follows a first read of older days, and counts a read in the background', async ({ context }) => {
  const phone = newPhone();
  phone.last = { reached: '2028-03-01' };
  await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  const page = await openApp(context, phone);
  await openHealth(page);
  const line = page.locator('#leadp');
  await expect(line).toHaveText('mTOR is still reading older days, newest first. It has gone back to March 2028. It goes on by itself, and is quicker while mTOR is open.');
  await fits(page, 'health-older-days');
  // The app goes on, and says when it is at the end.
  phone.last = { reached: '2027-11-01' };
  await page.evaluate(() => healthTick());
  await expect(line).toContainText('It has gone back to November 2027.');
  phone.last = { at: new Date('2030-01-15T07:10:00').getTime() };
  await page.evaluate(() => healthTick());
  await expect(line).toHaveText('Last read today at 7:10 AM. mTOR reads by itself every day.');
  await fits(page, 'health-background');
});

test('Settings, Apple Health says how far ours is from Apple’s and shares the file only at a tap', async ({ context }) => {
  const phone = newPhone();
  phone.last = { at: new Date('2030-01-15T07:10:00').getTime() };
  await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
  const page = await openApp(context, phone);
  await openHealth(page);
  const apple = page.locator('#apple'), share = button(apple, 'Share scores and readings');
  await expect(apple).toContainText('None saved yet.');
  await expect(share).toHaveCount(0);
  await fits(page, 'apple-none');
  // One arrives from the watch while the page is open.
  phone.apple = { count: 12, days: 6, goal: 28, twoLowering: 2, compared: 10, off: 0.9, first: '2030-01-02', last: '2030-01-14' };
  await page.evaluate(() => window.fuelArrived());
  await expect(page.locator('#applesays')).toHaveText('12 scores saved, from Jan 2 to Jan 14. ATP is 0.9 points from Apple’s on average, out of 10, over the 10 with a live ATP.Days with a score: 6 of 28Scores with two or more marks lowering: 2');
  await fits(page, 'apple-scores');
  expect(phone.appleShares).toBeUndefined();
  await share.click();
  await expect.poll(() => phone.appleShares).toBe(1);
  await expect(button(apple, 'Making the file…')).toBeDisabled();
  await page.evaluate(() => window.fuelAppleShared('true'));
  await expect(share).toBeEnabled();
});

test('Settings, Apple Health has the steps for the double tap', async ({ context }) => {
  const phone = newPhone();
  await context.addInitScript(() => { localStorage.setItem('fuel.health', '1'); window.fuelApp = { version: '1.0', build: '72', doubleTap: 'yes' }; });
  const page = await openApp(context, phone);
  await openHealth(page);
  const steps = page.locator('#doubletap');
  await expect(steps.locator('ol')).toBeHidden();
  await steps.locator('summary').click();
  await expect(steps.locator('li')).toHaveCount(3);
  const start = steps.getByRole('link', { name: 'Start a new shortcut' });
  await expect(start).toHaveAttribute('href', 'shortcuts://create-shortcut');
  expect((await start.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await fits(page, 'apple-double-tap');
});

// 30 made-up days, newest first: a day with everything, one still learning, and one with no readings.
function madeScores() {
  const at = (k, time) => new Date(`${k}T${time}:00`).getTime();
  const days = Array.from({ length: 30 }, (_, i) => {
    const k = new Date(Date.UTC(2030, 0, 15 - i)).toISOString().slice(0, 10);
    return { k, sleep: 80, ready: 50, band: 'Ease off', loadFrom: 9, loadTo: 11.5, load: 8.6, asleep: 25200, needed: 27900, inBed: 28800, bed: at(k, '00:05'), wake: at(k, '08:05'), onTime: 75, hrv: 50, resting: 55, breathing: 14, wrist: 34.5, workouts: [] };
  });
  Object.assign(days[0], { sleep: 91, ready: 74, band: 'Go', load: 12.6, hrvReadings: 5, hrvByDay: 9, restingDaily: true, workouts: [{ name: 'Strength training', load: 11.2, sets: 18, effort: 7 }, { name: 'Walking', load: 1 }] });
  days[1] = { k: days[1].k, sleep: 62, learning: true, load: 0, hrvReadings: 2, hrvByDay: 0, workouts: [] };
  days[2] = { k: days[2].k, workouts: [] };
  return { ok: true, days, usual: { sleep: 80, ready: 60, load: 8.6, hrv: 50, resting: 55, breathing: 14, wrist: 34.5, asleep: 25200 } };
}
const sendScores = (page, reply) => page.evaluate(text => window.fuelScores(text), JSON.stringify(reply));

test('Settings, Apple Health shows 30 days of Sleep, Ready and Load with their readings', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  await openHealth(page);
  const app = page.locator('#app'), scores = page.locator('#scores');
  await expect(scores).toHaveCount(0);
  expect(phone.scoresAsked).toBe(0);
  await button(app, 'Connect Apple Health').click();
  await healthRead(page);
  await expect(scores).toContainText('Working out the scores');
  await page.evaluate(() => window.fuelScoresChanged());
  await expect.poll(() => phone.scoresAsked).toBe(1);

  await sendScores(page, { ok: true, days: [{ k: '2030-01-15', workouts: [] }], usual: {} });
  await expect(scores).toContainText('No sleep or heart readings yet.');
  await sendScores(page, { ok: false, days: [] });
  await button(scores, 'Try again').click();
  await expect.poll(() => phone.scoresAsked).toBe(2);
  // The app refuses the call itself: the button is back.
  phone.failScores = true;
  await page.evaluate(() => window.fuelScoresChanged());
  await expect(button(scores, 'Try again')).toBeVisible();
  phone.failScores = false;

  await sendScores(page, madeScores());
  const row = name => scores.locator('tr', { has: page.getByRole('rowheader', { name, exact: true }) });
  await expect(row('Usual').locator('td')).toHaveText(['80%', '60%', '8.6']);
  await expect(row('Today so far').locator('td')).toHaveText(['91%', '74%Go', '12.6']);
  await expect(row('Jan 14').locator('td')).toHaveText(['62%', 'Learning your usual', '0.0']);
  await expect(row('Jan 13').locator('td')).toHaveText(['—', '—', '—']);
  const more = scores.locator('tbody', { has: page.getByRole('rowheader', { name: 'Today so far' }) }).locator('.more p');
  await expect(more).toHaveText([
    'Asleep 7:00 of 7:45 needed · In bed 12:05 AM to 8:05 AM · On time 75%',
    'Heart rate variability 50 ms from 5 readings · 9 variability readings by day · Resting 55 bpm, Apple’s value for the day · Breathing 14.0 a minute · Wrist 34.5 °C',
    'Weights, Load 11.2, effort 7, 18 hard sets · Walk, Load 1.0',
  ]);
  await expect(scores).toContainText('Heart rate variability has too few readings: 2 · 0 variability readings by day');
  await expect(scores.getByRole('rowheader')).toHaveCount(11);
  await fits(page, 'health-scores');
  await button(scores, 'Show all 30 days').click();
  await expect(scores.getByRole('rowheader')).toHaveCount(31);
  await fits(page, 'health-scores-all');
  // They are for the screen only.
  expect(phone.files.get('fuel.v1')).not.toContain('Learning');
  expect(phone.files.get('fuel.v1')).not.toContain('"scores"');
});

test('with no Health data the app says where to look', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  await openHealth(page);
  await button(page.locator('#app'), 'Connect Apple Health').click();
  await healthRead(page);
  await expect(page.locator('#leadp')).toHaveText(NO_HEALTH);
  await expect(page.locator('#toast')).toHaveText(NO_HEALTH);
  await fits(page, 'health-none');
});

test('erasing all data also tells the app, through its bridge, to clear its ATP records', async ({ context }) => {
  const phone = newPhone({ 'fuel.v1': SAVED });
  const page = await openApp(context, phone);
  await openBackup(page);
  await button(page.locator('#app'), 'Erase all data').click();
  expect(phone.erased).toBeUndefined();
  await button(sheet(page), 'Erase all data').click();
  await expect(page.locator('#toast')).toContainText('All data erased');
  expect(phone.erased).toBe(1);
});

test('a long list of workouts shows 8 and then all', async ({ context }) => {
  const page = await openApp(context);
  await openHealth(page);
  await button(page.locator('#app'), 'Connect Apple Health').click();
  await healthRead(page, DAYS, Array.from({ length: 12 }, () => WORKOUTS[0]));
  await button(sheet(page), 'Done').click();
  await progressScreen(page, 'food');
  const rows = page.locator('#energy .row:not(.rm)');
  await expect(rows).toHaveCount(8);
  await button(page.locator('#energy'), 'Show all 12 workouts').click();
  await expect(rows).toHaveCount(12);
});

test('once connected, what is logged is named for Apple Health, with a switch and a line for a refused type', async ({ context }) => {
  const phone = newPhone();
  const page = await openApp(context, phone);
  await openHealth(page);
  const app = page.locator('#app');
  await button(app, 'Connect Apple Health').click();
  await healthRead(page);
  await expect.poll(() => phone.written.at(-1)).toEqual({ since: '2030-01-15', records: [] });
  const toggle = app.getByRole('switch', { name: 'Write to Apple Health' });
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  const writes = app.getByText('mTOR writes food, weights you type and workouts you finish here. It starts with Jan 15.');
  await expect(writes).toBeHidden();
  await app.getByText('What mTOR reads and writes', { exact: true }).click();
  await expect(writes).toBeVisible();

  await tab(page, 'Today');
  await page.evaluate(() => { commitLog(parseLog('lunch | Test stew | 300 | kcal=400 p=30 c=40 f=12', today())); save(); render(); });
  await expect.poll(() => phone.written.at(-1).records.map(r => [r.kind, r.name, r.kcal])).toEqual([['food', 'Test stew', 400]]);

  await openHealth(page);
  await page.evaluate(() => window.fuelHealthWritten(JSON.stringify({ ok: true, refused: ['Weight'] })));
  await expect(app).toContainText('mTOR cannot write Weight. Turn it on in Settings, Health, Data Access.');
  expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await fits(page, 'health-write');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(app).not.toContainText('mTOR cannot write');
  const sent = phone.written.length;
  await page.evaluate(() => { day(today()).entries.length = 0; save(); writeHealth(true); });
  expect(phone.written.length).toBe(sent);
});

test('Settings shows the version and build of the app', async ({ context }) => {
  // apple/Phone/PageView.swift gives the page these two.
  await context.addInitScript(() => { window.fuelApp = { version: '1.0', build: '71' }; });
  const page = await openApp(context);
  await tab(page, 'Settings');
  await expect(page.locator('#buildsec')).toContainText('Version 1.0');
  await expect(page.locator('#buildsec')).toContainText('Build 71');
  await expect(page.locator('#buildsec')).not.toContainText('Published');
  await expect(page.locator('#buildsec')).not.toContainText(/works until|Stops opening/); // a build from the Mac
});

test('Settings shows how long a TestFlight build works, and warns in its last 14 days', async ({ context }) => {
  await context.addInitScript(() => { window.fuelApp = { version: '1.0', build: '71', until: '2030-03-23', warnFrom: '2030-03-09' }; });
  const page = await openApp(context);
  const says = async day => {
    await page.clock.setFixedTime(new Date(`${day}T12:00:00`));
    await page.evaluate(() => render());
    return page.locator('#buildsec').innerText();
  };
  await tab(page, 'Settings');
  expect(await says('2030-03-08')).toContain('This build works until Mar 23');
  await expect(page.locator('#buildsec .chip')).toHaveCount(0);
  for (const day of ['2030-03-09', '2030-03-23']) {
    expect(await says(day)).toContain('Stops opening after Mar 23');
    await expect(page.locator('#buildsec .chip.sun')).toBeVisible();
  }
  await fits(page, 'build-ends');
});
