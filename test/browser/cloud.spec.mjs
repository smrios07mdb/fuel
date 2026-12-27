// The daily copy in iCloud Drive, in the page as it runs inside the iPhone app. The real apple/Phone/bridge.js is
// loaded, and the test is the phone. apple/FuelCore tests the folder and the files. All data here is made up.
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, pasteLine } from './phone.mjs';

const BRIDGE = fileURLToPath(new URL('../../apple/Phone/bridge.js', import.meta.url));
const TODAY = '2030-01-15';

// sent: each copy the page asked for. last: the uploaded day the app remembers.
async function openApp(context, last = null) {
  const phone = { files: new Map(), sent: [] };
  context.on('dialog', dialog => {
    const { fuel, key, value, day, text } = JSON.parse(dialog.message());
    if (fuel === 'set') phone.files.set(key, value);
    if (fuel === 'cloudCopy') phone.sent.push({ day, text });
    const more = fuel === 'get' ? { value: phone.files.get(key) } : fuel === 'cloudLast' ? { uploaded: last }
      : fuel === 'waiting' ? { entries: [] } : {};
    return dialog.accept(JSON.stringify({ ok: true, ...more })).catch(() => {});
  });
  await context.addInitScript({ path: BRIDGE });
  const page = await setUpPhone(context);
  const arrives = status => page.evaluate(text => window.fuelCloudStatus(text),
    JSON.stringify({ waiting: false, fewer: false, ...status }));
  return { page, phone, arrives };
}
const openBackup = async page => {
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Backup/ }).click();
};

test('the first save of the day sends the backup, and it opens with Import backup', async ({ context, browser }) => {
  const { page, phone, arrives } = await openApp(context);
  // a brand-new phone saves as it opens. The app writes no copy of a backup with nothing logged
  await arrives({});
  await expect.poll(() => phone.sent.length).toBe(1);
  await arrives({});
  await pasteLine(page);
  await expect.poll(() => phone.sent.length).toBe(2);
  const copy = phone.sent[1];
  expect(copy.day).toBe(TODAY);
  await arrives({ day: TODAY, waiting: true });
  await pasteLine(page);
  await page.waitForTimeout(1500); // longer than the app waits after a save
  expect(phone.sent).toHaveLength(2);
  // leaving the app sends the day's copy again, with what was logged since
  await page.evaluate(() => window.fuelClosing());
  expect(phone.sent).toHaveLength(3);
  expect(JSON.parse(phone.sent[2].text).log[TODAY].entries).toHaveLength(2);
  // the reminder stays until the upload is done
  await tab(page, 'Settings');
  await expect(page.locator('#app').getByText('No backup yet.')).toBeVisible();
  await openBackup(page);
  await expect(page.locator('#leadp')).toHaveText('Waiting to upload to iCloud Drive.');
  await arrives({ day: TODAY, uploaded: TODAY });
  await expect(page.locator('#leadp')).toHaveText('Newest copy in iCloud Drive: Jan 15, today.');
  await tab(page, 'Settings');
  await expect(page.locator('#app').getByText('No backup yet.')).toBeHidden();

  // another phone, with nothing on it, takes the copy in
  const other = await browser.newContext();
  const fresh = await setUpPhone(other);
  await openBackup(fresh);
  await fresh.locator('#imp').setInputFiles(
    { name: `fuel-backup-${TODAY}.json`, mimeType: 'application/json', buffer: Buffer.from(copy.text) });
  const rows = fresh.locator('#sheet');
  await expect(rows).toContainText('Food entries');
  await rows.locator('[data-a="repOk"]').click();
  expect(await fresh.evaluate(() => entries(today()).length)).toBe(1); // the copy is of the first save
  await other.close();
});

test('with iCloud off the app saves, and Backup says why nothing was copied', async ({ context }) => {
  const { page, phone, arrives } = await openApp(context);
  await arrives({ problem: 'off' });
  await pasteLine(page);
  await openBackup(page);
  await expect(page.locator('#leadp')).toHaveText(
    'Not copied to iCloud Drive. iCloud Drive is off for mTOR. Turn it on in Settings, under your name, then iCloud.');
  await page.waitForTimeout(1500);
  expect(phone.sent).toHaveLength(0);
  expect(Object.keys(JSON.parse(phone.files.get('fuel.v1')).log)).toEqual([TODAY]);
});

test('the uploaded copy the app remembers keeps the reminder off from the start', async ({ context }) => {
  const { page } = await openApp(context, '2030-01-14');
  await pasteLine(page);
  await tab(page, 'Settings');
  await expect(page.locator('#app').getByText('No backup yet.')).toBeHidden();
});
