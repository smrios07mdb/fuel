// Opens index.html in a real browser and uses it by tapping. All data here is made up.
// Run from this folder: npm ci && npx playwright install webkit && npm test
import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const APP = 'http://localhost/';
const LINE = 'Lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12 | 1 bowl';

let errors;
test.beforeEach(() => { errors = []; });
test.afterEach(() => { expect(errors, 'errors in the page').toEqual([]); });

// Sets up a browser context as a phone: the app is served from the repo, and nothing leaves the machine.
async function setUpPhone(context) {
  await context.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.hostname.startsWith('fonts.')) return route.fulfill({ contentType: 'text/css', body: '' });
    if (url.origin + '/' !== APP) {
      errors.push('unexpected request: ' + url.href);
      return route.abort();
    }
    const file = fileURLToPath(new URL('.' + (url.pathname === '/' ? '/index.html' : url.pathname), ROOT));
    return existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
  });
  // The phone's clipboard and share sheet cannot be driven from a test, so stand in for them.
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { readText: async () => window.testClipboard || '', writeText: async () => {} },
    });
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async ({ files }) => { window.testShared = { name: files[0].name, text: await files[0].text() }; },
    });
  });

  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  await page.clock.setFixedTime(new Date('2030-01-15T12:00:00'));
  await page.goto(APP);
  return page;
}

const tab = (page, name) => page.locator('nav').getByRole('button', { name }).click();
const entry = page => page.locator('button.row', { hasText: 'Test stew' });

async function pasteLine(page) {
  await page.evaluate(line => { window.testClipboard = line; }, LINE);
  await page.getByRole('button', { name: 'Paste', exact: true }).first().click();
  await page.getByRole('button', { name: 'Add 1 item · 400 kcal' }).click();
}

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
  for (const [name, heading] of [['Foods', 'Foods'], ['Progress', 'Progress'], ['Settings', 'Settings']]) {
    await tab(page, name);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
  }
  await tab(page, 'Today');
  await expect(page.locator('#sum')).toContainText('kcal left');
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
  expect(file.name).toBe('fuel-backup-2030-01-15.json');

  const otherPhone = await browser.newContext();
  const fresh = await setUpPhone(otherPhone);
  await expect(fresh.locator('#sum')).toContainText('0 of 2,600');
  await openBackup(fresh);
  const chooser = fresh.waitForEvent('filechooser');
  await fresh.getByRole('button', { name: 'Import backup' }).click();
  await (await chooser).setFiles({ name: file.name, mimeType: 'application/json', buffer: Buffer.from(file.text) });
  await expect(fresh.locator('#toast')).toHaveText('Backup restored');

  await tab(fresh, 'Today');
  await expectStew(fresh);
  await fresh.reload();
  await expectStew(fresh);
  await otherPhone.close();
});
