// The page as it runs inside the iPhone app. The real apple/Phone/bridge.js is loaded, and the test is the phone:
// it keeps the files and answers each call. apple/FuelCore tests the real files. All data here is made up.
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
const newPhone = files => ({ files: new Map(Object.entries(files || {})), failWrites: false, previous: null, screenOn: false });

async function openApp(context, phone = newPhone()) {
  context.on('dialog', dialog => {
    const { fuel, key, value, keepPrevious, on } = JSON.parse(dialog.message());
    if (fuel === 'awake') { phone.screenOn = on; return dialog.dismiss(); }
    if (fuel === 'set') {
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
