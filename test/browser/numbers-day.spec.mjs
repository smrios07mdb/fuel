// Numbers typed with a comma, and an app left open past midnight. All data here is made up.
import { test, expect, setUpPhone, tab, openMeal, pasteLine, savedFoods } from './phone.mjs';

const TUE = '2030-01-15', WED = '2030-01-16', MON = '2030-01-14';
const LATE = { at: TUE + 'T23:57:00' };
const SAVED = 'Saved to Wed, Jan 16';

const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const logged = async (page, day) => ((await stored(page)).log[day]?.entries || []).length;
const heading = page => page.locator('#app h1');
const date = page => page.locator('#app .foodtop p'); // the date Foods is on
const sheet = page => page.locator('#sheet');
const toast = page => page.locator('#toast');

// A phone at 11:58 PM with its clock stopped, so only the test moves it.
async function atNight(context) {
  const page = await setUpPhone(context, LATE);
  await page.clock.pauseAt(new Date(TUE + 'T23:58:00'));
  return page;
}
const passMidnight = page => page.clock.runFor('04:00'); // 12:02 AM, with the app open throughout
async function comeBack(page) { // the phone slept: the time jumped and no timer ran
  await page.clock.setSystemTime(new Date(WED + 'T00:02:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}
async function chooseArugula(page, grams) {
  await page.getByRole('button', { name: 'Add to Lunch' }).click();
  await sheet(page).getByRole('button', { name: /^Arugula/ }).click();
  await page.getByLabel('Amount (g)').fill(grams);
}
async function openWeighSheet(page) {
  await tab(page, 'Progress');
  await page.getByRole('button', { name: 'Charts', exact: true }).click();
  await page.getByRole('button', { name: 'Log weight' }).first().click();
}

test('1,250 is read as 1250, typed as grams and pasted as kcal', async ({ context }) => {
  const page = await setUpPhone(context);
  await chooseArugula(page, '1,250');
  await expect(sheet(page)).toContainText('1250 g adds 313 kcal');
  await sheet(page).getByRole('button', { name: 'Add to Lunch' }).click();
  await openMeal(page, 'Lunch');
  await expect(page.locator('#app .mealin button.row', { hasText: 'Arugula' })).toContainText('1250 g');

  await page.evaluate(() => { window.testClipboard = 'Dinner | Test feast | 900 g | kcal=1,250 p=80,5 c=100 f=40 | 1 tray'; });
  await page.getByRole('button', { name: 'Paste a meal' }).click();
  await page.getByRole('button', { name: 'Add 1 item · 1,250 kcal' }).click();
  const [grams, feast] = (await stored(page)).log[TUE].entries;
  expect(grams.g).toBe(1250);
  expect(feast.kcal).toBe(1250);
  expect(feast.p).toBe(80.5);
});

test('80,5 is 80.5 and 0,125 is 0.125', async ({ context }) => {
  const page = await setUpPhone(context);
  await openWeighSheet(page);
  await page.getByLabel('Weight (lb)').fill('80,5');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  expect((await stored(page)).weights[TUE]).toBeCloseTo(80.5 * 0.45359237, 3);

  await savedFoods(page);
  await page.getByRole('button', { name: '+ Ingredient' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Test salt');
  await page.getByLabel('Name, e.g. egg').fill('pinch');
  await page.getByLabel('Grams each').fill('0,125');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  expect((await stored(page)).foods.find(f => f.name === 'Test salt').serving.g).toBe(0.125);
});

test('over midnight, an open Foods moves on and takes a new entry and weigh-in', async ({ context }) => {
  const page = await atNight(context);
  await expect(date(page)).toContainText('Tue, Jan 15');
  await passMidnight(page);
  await expect(date(page)).toContainText('Wed, Jan 16');
  await pasteLine(page);
  await page.clock.runFor('00:10'); // the message leaves the foot of the screen
  await openWeighSheet(page);
  await expect(page.getByLabel('Date')).toHaveValue(WED);
  await page.getByLabel('Weight (lb)').fill('180');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  expect(await logged(page, WED)).toBe(1);
  expect(await logged(page, TUE)).toBe(0);
  expect(Object.keys((await stored(page)).weights)).toEqual([WED]);
});

test('an app that comes back after midnight is on the new day', async ({ context }) => {
  const page = await atNight(context);
  await comeBack(page);
  await expect(date(page)).toContainText('Wed, Jan 16');
  await expect(heading(page)).toHaveText('Foods');
});

test('an amount sheet left open over midnight saves to the new day and says so', async ({ context }) => {
  const page = await atNight(context);
  await chooseArugula(page, '150');
  await expect(sheet(page)).toContainText('on Jan 15');
  await passMidnight(page);
  await expect(sheet(page)).toContainText('on Jan 16');
  await expect(page.getByLabel('Amount (g)')).toHaveValue('150');
  await sheet(page).getByRole('button', { name: 'Add to Lunch' }).click();
  await expect(toast(page)).toContainText(SAVED);
  expect(await logged(page, WED)).toBe(1);
  expect(await logged(page, TUE)).toBe(0);
});

test('a food list left open over midnight adds to the new day and says so', async ({ context }) => {
  const page = await atNight(context);
  await pasteLine(page); // gives the list a food with a last amount to add in one tap
  await openMeal(page, 'Lunch');
  await page.getByRole('button', { name: 'Add to Lunch' }).click();
  await expect(sheet(page).locator('.leftline')).toContainText('You have 2,200 kcal');
  await passMidnight(page);
  await expect(sheet(page)).toContainText('ADD TO TODAY');
  await expect(sheet(page).locator('.leftline')).toContainText('You have 2,600 kcal'); // the new day has nothing yet
  await sheet(page).getByRole('button', { name: 'Add 300 g of Test stew' }).click();
  await expect(toast(page)).toContainText(SAVED);
  expect(await logged(page, WED)).toBe(1);
  expect(await logged(page, TUE)).toBe(1);
});

test('a paste sheet left open over midnight saves to the new day and says so', async ({ context }) => {
  const page = await atNight(context);
  await page.getByRole('button', { name: 'Paste a meal' }).click(); // empty clipboard: the sheet opens
  await sheet(page).locator('#pl').fill('lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12');
  await passMidnight(page);
  await expect(sheet(page)).toContainText('Add to Wed, Jan 16');
  await sheet(page).getByRole('button', { name: 'Add 1 item · 400 kcal' }).click();
  await expect(toast(page)).toContainText(SAVED);
  expect(await logged(page, WED)).toBe(1);
});

const STEW = 'lunch | Test stew | 300 g | kcal=400 p=30 c=40 f=12';
async function openPasteSheet(page) { // empty clipboard: the sheet opens
  await page.getByRole('button', { name: 'Paste a meal' }).click();
}

test('yesterday and an undated Health line keep their day in a sheet left open over midnight', async ({ context }) => {
  const page = await atNight(context);
  await openPasteSheet(page);
  await sheet(page).locator('#pl').fill(`612 1890\nyesterday\n${STEW}`);
  await passMidnight(page);
  await expect(sheet(page).locator('#plout')).toContainText('Jan 14');
  await expect(sheet(page).locator('#plout')).not.toContainText('Jan 15');
  await sheet(page).getByRole('button', { name: 'Add 1 item · 400 kcal + Health' }).click();
  const { health } = await stored(page);
  expect(health).toEqual({ [MON]: { active: 612, resting: 1890 } });
  expect(await logged(page, MON)).toBe(1);
  expect(await logged(page, TUE)).toBe(0);
});

test('a today line in a sheet left open over midnight saves to the new day and says so', async ({ context }) => {
  const page = await atNight(context);
  await openPasteSheet(page);
  await sheet(page).locator('#pl').fill(`today\n${STEW}`);
  await passMidnight(page);
  await expect(sheet(page)).toContainText('Add to Wed, Jan 16');
  await expect(sheet(page).locator('#plout')).not.toContainText('Jan 15');
  await sheet(page).getByRole('button', { name: 'Add 1 item · 400 kcal' }).click();
  await expect(toast(page)).toContainText(SAVED);
  await expect(date(page)).toContainText('Wed, Jan 16');
  expect(await logged(page, WED)).toBe(1);
  expect(await logged(page, TUE)).toBe(0);
});

test('text put in the box after midnight counts yesterday from the new day', async ({ context }) => {
  const page = await atNight(context);
  await openPasteSheet(page);
  await passMidnight(page);
  await sheet(page).locator('#pl').fill(`612 1890\nyesterday\n${STEW}`);
  await sheet(page).getByRole('button', { name: 'Add 1 item · 400 kcal + Health' }).click();
  expect(Object.keys((await stored(page)).health)).toEqual([TUE]);
  expect(await logged(page, TUE)).toBe(1);
});

test('the Shortcut box on Energy burned keeps its day over midnight', async ({ context }) => {
  const page = await atNight(context);
  await openPasteSheet(page);
  await sheet(page).getByRole('button', { name: 'Enter burn' }).click();
  await page.getByLabel('Or paste Shortcut output').fill('612 1890');
  await passMidnight(page);
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  expect((await stored(page)).health).toEqual({ [MON]: { active: 612, resting: 1890 } });
});

test('a weigh-in sheet left open over midnight saves to the new day and says so', async ({ context }) => {
  const page = await atNight(context);
  await openWeighSheet(page);
  await page.getByLabel('Weight (lb)').fill('180');
  await passMidnight(page);
  await expect(page.getByLabel('Date')).toHaveValue(WED);
  await expect(page.getByLabel('Weight (lb)')).toHaveValue('180');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(toast(page)).toContainText(SAVED);
  expect(Object.keys((await stored(page)).weights)).toEqual([WED]);
});

test('a past day chosen by hand stays over midnight, open or coming back', async ({ context }) => {
  const page = await atNight(context);
  await page.getByRole('button', { name: 'Previous day' }).click();
  await chooseArugula(page, '150');
  await passMidnight(page);
  await expect(date(page)).toContainText('Mon, Jan 14');
  await sheet(page).getByRole('button', { name: 'Add to Lunch' }).click();
  await expect(toast(page)).toContainText('Added to Lunch');
  await expect(date(page)).toContainText('Mon, Jan 14');
  expect(await logged(page, MON)).toBe(1);
  expect(await logged(page, WED)).toBe(0);

  await page.clock.setSystemTime(new Date('2030-01-17T00:02:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(date(page)).toContainText('Mon, Jan 14');
});

test('an entry opened before midnight is still the one deleted after it', async ({ context }) => {
  const page = await atNight(context);
  await pasteLine(page);
  await openMeal(page, 'Lunch');
  await page.locator('#app .mealin button.row', { hasText: 'Test stew' }).click();
  await passMidnight(page);
  await sheet(page).getByRole('button', { name: 'Delete' }).click();
  expect(await logged(page, TUE)).toBe(0);
});
