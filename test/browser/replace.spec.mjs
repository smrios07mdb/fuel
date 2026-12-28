// Import, restore and erase: check, show what changes, take a safety copy, then ask. All data here is made up.
import { test, expect, setUpPhone, tab, entry, pasteLine } from './phone.mjs';

const BAD_FILE = 'This file cannot be used. Nothing was changed.';
const SAVED = 'Safety copy saved.';
const NO_COPY = 'No safety copy could be made. Back up first.';

const sheet = page => page.locator('#sheet');
const button = (page, name) => sheet(page).getByRole('button', { name, exact: true });
const stored = page => page.evaluate(() => localStorage.getItem('fuel.v1'));
const snapshots = page => page.evaluate(() => snapList().then(all => all.map(x => x.k).sort()));
// Everything in the snapshot store, including a safety copy that is not listed yet.
const inStore = page => page.evaluate(() => idb('readonly', st => st.getAllKeys()).then(ks => ks.sort()));

async function openBackup(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
}

// A phone with one lunch, its automatic snapshot and three older safety copies (the most that are kept).
async function usedPhone(context) {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await expect.poll(() => snapshots(page)).toEqual(['auto-2030-01-15']);
  await page.evaluate(async () => {
    for (const t of [1, 2, 3]) await snapPut({ k: 'pre-' + t, t, why: 'before import', days: 0, data: JSON.stringify(seed()) });
  });
  await openBackup(page);
  return page;
}
const KEPT = ['auto-2030-01-15', 'pre-1', 'pre-2', 'pre-3'];

async function pickFile(page, text) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import backup' }).click();
  await (await chooser).setFiles({ name: 'fuel-backup.json', mimeType: 'application/json', buffer: Buffer.from(text) });
}
const emptyBackup = page => page.evaluate(() => JSON.stringify(seed()));

const WAYS = {
  import: { replace: 'Replace my data', done: 'Backup restored', open: async page => pickFile(page, await emptyBackup(page)) },
  restore: {
    replace: 'Replace my data', done: 'Restored snapshot from', open: async page => {
      await page.getByRole('button', { name: 'Restore a snapshot' }).click();
      await sheet(page).locator('button.row[data-k="pre-3"]').click();
    },
  },
  erase: { replace: 'Erase all data', done: 'All data erased', open: page => page.getByRole('button', { name: 'Erase all data' }).click() },
};

async function expectCounts(page, erase) { // after an erase, what is left is named as the starter items
  await expect(sheet(page).locator('thead th')).toHaveText(['On this phone', 'After']);
  await expect(sheet(page).locator('tbody tr')).toHaveText([
    /^Food days\s*1\s*0$/, /^Food entries\s*1\s*0$/, /^Weigh-ins\s*0\s*0$/, erase ? /^Foods\s*16\s*15 starter foods$/ : /^Foods\s*16\s*15$/,
    erase ? /^Saved meals\s*4\s*4 starter meals$/ : /^Saved meals\s*4\s*4$/, /^Health days\s*0\s*0$/, /^Body days\s*0\s*0$/,
  ]);
}

for (const [name, way] of Object.entries(WAYS)) {
  test(`${name}: Cancel leaves the data and the snapshots as they were`, async ({ context }) => {
    const page = await usedPhone(context);
    const before = await stored(page);
    for (const leave of [() => button(page, 'Cancel').click(), () => button(page, 'Close').click(), () => page.mouse.click(10, 10)]) {
      await way.open(page);
      await expectCounts(page, name === 'erase');
      await expect(sheet(page)).toContainText(SAVED);
      expect(await stored(page), 'nothing changes while the sheet is open').toBe(before);
      expect(await snapshots(page), 'the safety copy pushes nothing out').toEqual(KEPT);
      expect(await inStore(page)).toHaveLength(KEPT.length + 1);
      await leave();
      await expect(sheet(page)).toBeHidden();
      await expect.poll(() => inStore(page)).toEqual(KEPT);
      expect(await stored(page)).toBe(before);
    }
  });

  test(`${name}: replaces on the tap, keeps the safety copy and can be undone`, async ({ context }) => {
    const page = await usedPhone(context);
    const newCopy = 'pre-' + await page.evaluate(() => Date.now()); // the clock is fixed, in the machine's time zone
    await way.open(page);
    await expect(sheet(page)).toContainText(SAVED);
    await button(page, way.replace).click();
    await expect(sheet(page)).toBeHidden();
    await expect(page.locator('#toast')).toContainText(way.done);
    // The newest three safety copies stay: the oldest one makes room only now.
    await expect.poll(async () => (await inStore(page)).filter(k => k.startsWith('pre-') || k.startsWith('try-')))
      .toEqual([newCopy, 'pre-2', 'pre-3'].sort());
    const copy = await page.evaluate(k => snapList().then(all => all.find(x => x.k === k)), newCopy);
    expect(Object.values(JSON.parse(copy.data).log)[0].entries).toHaveLength(1);
    await tab(page, 'Foods');
    await expect(entry(page)).toHaveCount(0);

    await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
    await expect(entry(page)).toHaveCount(1);
    await page.reload();
    await expect(entry(page)).toHaveCount(1);
  });
}

test('cancel while the safety copy is being kept pushes no older copy out', async ({ context }) => {
  const page = await usedPhone(context);
  const before = await stored(page);
  // Slow storage: the copy is written, but the app has not heard back yet.
  await page.evaluate(() => {
    const real = keepCopy;
    window.keepCopy = async rec => { await real(rec); await new Promise(go => { window.finishCopy = go; }); };
  });
  for (const leave of [() => button(page, 'Cancel').click(), () => button(page, 'Close').click(), () => page.mouse.click(10, 10)]) {
    await page.evaluate(() => { window.finishCopy = null; });
    await WAYS.erase.open(page);
    await expect(sheet(page)).toContainText(SAVED);
    await button(page, 'Erase all data').click();
    await expect.poll(() => page.evaluate(() => !!window.finishCopy)).toBe(true);
    await page.evaluate(async () => { await snapshot(); await prune(); }); // the daily snapshot may run meanwhile, and a day's first one cleans up too
    await leave();
    await page.evaluate(() => window.finishCopy());
    await expect.poll(() => inStore(page)).toEqual(KEPT);
    expect(await stored(page)).toBe(before);
  }
});

test('a damaged file shows the bad file message and the log stays the same', async ({ context }) => {
  const page = await usedPhone(context);
  const before = await stored(page);
  const damaged = JSON.parse(before);
  damaged.log['2030-01-15'].entries[0].kcal = 'lots';
  for (const text of [JSON.stringify(damaged), before.slice(0, 200), '{"foods":[],"log":null}']) {
    await pickFile(page, text);
    await expect(page.locator('#toast')).toHaveText(BAD_FILE);
    await expect(sheet(page)).toBeHidden();
    expect(await stored(page)).toBe(before);
    expect(await inStore(page)).toEqual(KEPT);
  }
});

test('with no safety copy, the replace button is off until Back up now has worked', async ({ context }) => {
  const page = await usedPhone(context);
  // On the prototype: WebKit on Linux can drop a property set on indexedDB itself.
  await page.evaluate(() => { IDBFactory.prototype.open = () => { throw new Error('blocked'); }; });
  const before = await stored(page);

  for (const [name, way] of Object.entries(WAYS)) {
    if (name === 'restore') continue; // with no snapshot store there is nothing to restore
    await way.open(page);
    await expect(sheet(page)).toContainText(NO_COPY);
    await expect(button(page, way.replace)).toBeDisabled();
    expect(await stored(page)).toBe(before);
    await button(page, 'Cancel').click();
  }

  await WAYS.erase.open(page);
  await button(page, 'Back up now').click();
  await expect(page.locator('#toast')).toHaveText('Backup saved');
  expect((await page.evaluate(() => window.testShared)).name).toBe('mtor-backup-2030-01-15.json');
  await button(page, 'Erase all data').click();
  await expect(sheet(page)).toBeHidden();
  await tab(page, 'Foods');
  await expect(entry(page)).toHaveCount(0);
});
