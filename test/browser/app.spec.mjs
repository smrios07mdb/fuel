// Opens index.html in a real browser and uses it by tapping. All data here is made up.
// Run from this folder: npm ci && npx playwright install webkit && npm test
import { test, expect, setUpPhone, tab, entry, pasteLine } from './phone.mjs';

async function expectStew(page, { slot = 'Lunch', grams = 300, kcal = 400, p = 30, c = 40, f = 12 } = {}) {
  const row = page.locator('.slot', { has: page.locator('.sloth .nm', { hasText: slot }) }).locator('button.row', { hasText: 'Test stew' });
  await expect(row.locator('small.amt')).toHaveText('1 bowl');
  await expect(row).toContainText(`${grams} g · P ${p} g · C ${c} g · F ${f} g`);
  await expect(row.locator('.k')).toHaveText(new RegExp(`^${kcal}\\s*kcal$`));
  await expect(entry(page)).toHaveCount(1);
  await expect(page.locator('#sum')).toContainText(`${kcal} of 2,600`);
}

async function openBackup(page) {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
}

test('the page loads with no errors and every tab opens', async ({ context }) => {
  const page = await setUpPhone(context);
  await expect(page.locator('#sum')).toContainText('kcal left');
  for (const [name, heading] of [['Foods', 'Foods'], ['Train', 'Train'], ['Progress', 'Progress'], ['Settings', 'Settings']]) {
    await tab(page, name);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
  await tab(page, 'Today');
  await expect(page.locator('#sum')).toContainText('kcal left');
});

test('the app is called mTOR in the title, on the home screen and on Today', async ({ context }) => {
  const page = await setUpPhone(context);
  await expect(page).toHaveTitle('mTOR');
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'mTOR');
  expect(await page.evaluate(() => fetch('manifest.webmanifest').then(r => r.json()))).toMatchObject({ name: 'mTOR', short_name: 'mTOR' });
  await expect(page.locator('#app').getByText('mTOR', { exact: true })).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Fuel');
});

test('a pasted log line adds an entry with the right macros', async ({ context }) => {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await expectStew(page);
  await page.reload();
  await expectStew(page);
});

test('editing an entry keeps the amount', async ({ context }) => {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await entry(page).click();
  await expect(page.getByLabel('Amount eaten')).toHaveValue('1 bowl');
  await page.getByLabel('Grams').fill('150');
  await page.getByLabel('Meal').selectOption('Dinner');
  await page.getByRole('button', { name: 'Save' }).click();

  const edited = { slot: 'Dinner', grams: 150, kcal: 200, p: 15, c: 20, f: 6 };
  await expectStew(page, edited);
  await page.reload();
  await expectStew(page, edited);
});

test('a backup exports and restores on an empty phone', async ({ context, browser }) => {
  const old = await setUpPhone(context);
  await pasteLine(old);
  await openBackup(old);
  await old.getByRole('button', { name: 'Back up now' }).click();
  await expect(old.locator('#toast')).toHaveText('Backup saved');
  const file = await old.evaluate(() => window.testShared);
  expect(file.name).toBe('mtor-backup-2030-01-15.json');

  const otherPhone = await browser.newContext();
  const fresh = await setUpPhone(otherPhone);
  await expect(fresh.locator('#sum')).toContainText('0 of 2,600');
  await openBackup(fresh);
  const chooser = fresh.waitForEvent('filechooser');
  await fresh.getByRole('button', { name: 'Import backup' }).click();
  await (await chooser).setFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) });
  await fresh.locator('#sheet').getByRole('button', { name: 'Replace my data' }).click();
  await expect(fresh.locator('#toast')).toHaveText('Backup restored');

  await tab(fresh, 'Today');
  await expectStew(fresh);
  await fresh.reload();
  await expectStew(fresh);
  await otherPhone.close();
});
