// A failed save and unreadable saved data must be impossible to miss. All data here is made up.
import { test, expect, setUpPhone, tab, entry, pasteLine, plus, openMeal } from './phone.mjs';

const NOT_SAVED = 'Not saved. Your last change is only on this screen.';
const UNREADABLE = 'Your saved data could not be read. It has been kept.';
const DAMAGED = '{"v":1,"foods":[{"name":"Made up';

const bar = page => page.locator('#bar');
const stored = (page, key) => page.evaluate(k => localStorage.getItem(k), key);

// Really fills the phone's storage, down to the last character.
const fillStorage = page => page.evaluate(() => {
  let n = 0;
  for (let size = 1 << 20; size >= 1; size >>= 1) {
    for (;;) {
      try { localStorage.setItem('filler' + n, 'x'.repeat(size)); n++; } catch (e) { break; }
    }
  }
});
const freeStorage = page => page.evaluate(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith('filler')) localStorage.removeItem(k);
});

test('with storage full, the bar shows and stays', async ({ context }) => {
  const page = await setUpPhone(context);
  await expect(bar(page)).toBeHidden();
  await fillStorage(page);
  await pasteLine(page);
  await expect(bar(page)).toContainText(NOT_SAVED);
  await expect(bar(page).getByRole('button', { name: 'Back up now' })).toBeInViewport();
  // The page moves down, so the bar does not cover the top of the screen.
  await page.evaluate(() => window.scrollTo(0, 0)); // the tap on Paste may have scrolled
  await expect.poll(() => page.evaluate(() =>
    document.querySelector('.top').getBoundingClientRect().top - document.querySelector('#bar').getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(0);

  for (const name of ['Foods', 'Progress', 'Settings', 'Train']) {
    await tab(page, name);
    await expect(bar(page)).toContainText(NOT_SAVED);
    await expect(bar(page)).toBeInViewport();
  }
  await page.waitForTimeout(10_000);
  await expect(bar(page)).toContainText(NOT_SAVED);

  // Above an open sheet too: its buttons can be tapped, and so can the sheet's own close button.
  await plus(page).click();
  await expect(page.locator('#sheet')).toBeVisible();
  await bar(page).getByRole('button', { name: 'Back up now' }).click();
  await expect.poll(() => page.evaluate(() => window.testShared?.name)).toBe('mtor-backup-2030-01-15.json');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.locator('#sheet')).toBeHidden();
  await expect(bar(page)).toContainText(NOT_SAVED);
});

test('Try again removes the bar once storage works, and the entry is kept', async ({ context }) => {
  const page = await setUpPhone(context);
  await fillStorage(page);
  await pasteLine(page);
  const retry = bar(page).getByRole('button', { name: 'Try again' });
  await retry.click();
  await expect(page.locator('#toast')).toContainText('Still not saved');
  await expect(bar(page)).toContainText(NOT_SAVED);

  await freeStorage(page);
  await retry.click();
  await expect(bar(page)).toBeHidden();
  await page.reload();
  await expect(entry(page)).toHaveCount(1);
  await expect(bar(page)).toBeHidden();
});

const snapshots = page => page.evaluate(() => snapList().then(all => all.map(x => x.k.split('-')[0]).sort()));

// A phone with one lunch and its snapshot, whose saved data is then damaged.
async function damagedPhone(context) {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await expect.poll(() => snapshots(page)).toEqual(['auto']);
  await page.evaluate(text => localStorage.setItem('fuel.v1', text), DAMAGED);
  await page.reload();
  return page;
}

async function openBackup(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
}

test('damaged saved data is kept unchanged, and a snapshot brings the log back', async ({ context }) => {
  const page = await damagedPhone(context);
  await expect(bar(page)).toContainText(UNREADABLE);
  expect(await stored(page, 'fuel.v1')).toBe(DAMAGED);
  expect(await stored(page, 'fuel.v1.unreadable')).toBe(DAMAGED);

  await bar(page).getByRole('button', { name: 'Restore a snapshot' }).click();
  await page.locator('#sheet button.row', { hasText: '1 day logged' }).first().click();
  await page.locator('#sheet').getByRole('button', { name: 'Replace my data' }).click();
  await expect(bar(page)).toBeHidden();
  await expect(entry(page)).toHaveCount(1);
  await page.reload();
  await expect(entry(page)).toHaveCount(1);
  await expect(bar(page)).toBeHidden();

  // The kept copy stays reachable after the bar is gone.
  await openBackup(page);
  await page.getByRole('button', { name: 'Save the unreadable file' }).click();
  await expect(page.locator('#toast')).toHaveText('File saved');
  expect(await page.evaluate(() => window.testShared)).toEqual({ name: 'mtor-unreadable-2030-01-15.txt', text: DAMAGED });
});

test('saving the unreadable file with nothing logged keeps offering the snapshot after a reload', async ({ context }) => {
  const page = await damagedPhone(context);
  await bar(page).getByRole('button', { name: 'Save the unreadable file' }).click();
  await expect(bar(page)).toBeHidden();
  const offer = page.getByText(/No data here yet\. A snapshot from .* exists\./);
  await expect(offer).toBeVisible();
  await page.reload();
  await expect(offer).toBeVisible();
  await pasteLine(page);
  const stillThere = page.getByText(/A snapshot from .* still exists\./);
  await expect(stillThere).toBeVisible();
  await expect(offer).toBeHidden();
  await page.reload();
  await expect(stillThere).toBeVisible();
  await page.getByRole('button', { name: 'Restore it' }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Replace my data' }).click();
  await expect(entry(page)).toHaveCount(1);
  await expect(stillThere).toBeHidden();
});

test('with no copy kept, a download replaces nothing until the file is confirmed', async ({ context }) => {
  // Storage refuses any copy of the damaged text, as when the text is too large.
  await context.addInitScript(text => {
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k.startsWith('fuel.v1.unreadable') && v === text) throw new Error('full');
      real.call(this, k, v);
    };
  }, DAMAGED);
  const page = await setUpPhone(context);
  await page.evaluate(text => localStorage.setItem('fuel.v1', text), DAMAGED);
  await page.reload();
  await page.evaluate(() => { window.File = function () { throw new Error('no file sharing'); }; });

  const download = page.waitForEvent('download');
  await bar(page).getByRole('button', { name: 'Save the unreadable file' }).click();
  expect((await download).suggestedFilename()).toBe('mtor-unreadable-2030-01-15.txt');
  await expect(bar(page)).toContainText('Do you have the file? mTOR could not keep a copy, so replacing the data cannot be undone.');
  expect(await stored(page, 'fuel.v1')).toBe(DAMAGED);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const yes = bar(page).getByRole('button', { name: 'Yes, replace the data' });
  expect((await yes.boundingBox()).height).toBeGreaterThanOrEqual(44);

  await yes.click();
  await expect(bar(page)).toBeHidden();
  expect(await stored(page, 'fuel.v1')).not.toBe(DAMAGED);
});

test('saving the unreadable file ends the notice and keeps the new data and the old snapshot', async ({ context }) => {
  const page = await damagedPhone(context);
  await pasteLine(page);
  await expect.poll(() => snapshots(page)).toEqual(['auto', 'new']);
  await bar(page).getByRole('button', { name: 'Save the unreadable file' }).click();
  await expect(bar(page)).toBeHidden();
  await page.reload();
  await expect(bar(page)).toBeHidden();
  await expect(entry(page)).toHaveCount(1);

  // Another change the same day does not replace the snapshot from before the damage.
  await pasteLine(page);
  await openMeal(page, 'Lunch');
  await expect(page.locator('#app .mealin button.row', { hasText: 'Test stew' })).toHaveCount(2);
  await expect.poll(() => page.evaluate(() => snapList().then(all => all.map(x => JSON.parse(x.data).log['2030-01-15'].entries.length).sort()))).toEqual([1, 2]); // the clock is fixed, so no order by time
  expect(await snapshots(page)).toEqual(['auto', 'new']);
});
