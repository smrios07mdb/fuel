// Foods (docs/today-health.md): the switch, the day's figures and meals, and the plus sheet. All data here is made up.
import { test, expect, setUpPhone, tab, fill, plus } from './phone.mjs';

const DAY = '2030-01-15';
const sheet = page => page.locator('#sheet');
const meal = (page, name) => page.locator('#fmeals .meal', { has: page.locator('.nm', { hasText: name }) });
const half = (page, name) => page.locator('.seg.fview').getByRole('button', { name, exact: true });

// The phone of the approved picture's size: two weeks of made-up days, and breakfast and lunch eaten today.
async function onFoods(context) {
  const page = await setUpPhone(context, { viewport: { width: 390, height: 844 } });
  await fill(page, DAY);
  await tab(page, 'Foods');
  return page;
}

test('the switch goes between the day and the saved foods', async ({ context }) => {
  const page = await onFoods(context);
  await expect(half(page, 'Today')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#ffigs')).toContainText('kcal left');
  await expect(page.locator('#ffigs')).toContainText('g protein left');
  await expect(page.locator('#flist')).toHaveCount(0);

  await half(page, 'Saved foods').click();
  await expect(page.locator('#flist')).toBeVisible();
  await expect(page.locator('#ffigs')).toHaveCount(0);

  await tab(page, 'Progress');
  await tab(page, 'Foods');
  await expect(half(page, 'Today')).toHaveAttribute('aria-pressed', 'true');
});

test('Foods shows the figures, the meals, what fits, then paste and copy, in that order', async ({ context }) => {
  const page = await onFoods(context);
  const ys = [];
  for (const s of ['#ffigs', '#fmeals', '#fquick']) ys.push((await page.locator(s).boundingBox()).y);
  expect(ys).toEqual([...ys].sort((a, b) => a - b));
  await expect(page.locator('#fmeals .meal .nm')).toContainText(['Breakfast', 'Lunch', 'Snacks', 'Dinner']);
  await expect(meal(page, 'Dinner')).toContainText('Usually beef and pasta');
  await expect(page.locator('#app .btn.pri')).toHaveCount(1);
  await expect(meal(page, 'Snacks').locator('.btn')).toHaveClass(/pri/);
  await expect(page.locator('#fquick button .nm')).toHaveText([/^Fits what is left\d foods and meals$/, 'Usual days', 'Mark day complete']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('what the plus sheet finds is 16 px on light solid lines, and fits 375 and 390 wide', async ({ context }) => {
  const page = await onFoods(context);
  for (const width of [375, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await plus(page).click();
    await sheet(page).getByLabel('Search your foods').fill('o');
    const rows = page.locator('#plist .row');
    await expect(rows.nth(1)).toBeVisible();
    await expect(rows.nth(1)).toHaveCSS('border-top-style', 'solid');
    await expect(rows.nth(1)).toHaveCSS('border-top-color', 'rgb(228, 218, 255)');
    await expect(rows.first().locator('.nm small')).toHaveCSS('font-size', '16px');
    await expect(rows.first().locator('.k small')).toHaveCSS('font-family', /DM Sans/);
    await expect(rows.first().locator('.k small')).toHaveCSS('font-size', '14px');
    await expect(rows.first().locator('.btn')).toHaveCSS('font-size', '16px');
    for (const row of await rows.all()) {
      const [outer, add] = [await row.boundingBox(), await row.locator('.btn').boundingBox()];
      expect(add.x + add.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
    }
    expect(await sheet(page).locator('.shb').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    await page.evaluate(() => closeSheet());
  }
});

test('the protein gap warning is 16 px', async ({ context }) => {
  const page = await onFoods(context);
  await page.evaluate(() => { S.targets.p = 600; save(); render(); });
  await page.locator('#ffits').click();
  await expect(sheet(page).locator('.note')).toHaveCSS('font-size', '16px');
});

test('one tap on Add logs the usual, the message takes it back, and a tap on the row opens the picker', async ({ context }) => {
  const page = await onFoods(context);
  await expect(meal(page, 'Dinner')).toContainText(/Usually beef and pasta · [\d,]+\skcal/);
  await meal(page, 'Dinner').getByRole('button', { name: /^Add / }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(meal(page, 'Dinner')).toContainText('Beef and pasta');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(meal(page, 'Dinner')).toContainText('Usually beef and pasta');
  await meal(page, 'Dinner').locator('.main').click();
  await expect(sheet(page).locator('#shttl')).toHaveText('Log a meal');
});

test('a meal opens to its food, which can be edited, deleted and brought back', async ({ context }) => {
  const page = await onFoods(context);
  await meal(page, 'Breakfast').click();
  await page.locator('.mealin button.row.grp').click();
  await page.locator('.mealin button.row.sub', { hasText: 'Oats, rolled' }).click();
  await page.getByLabel('Grams').fill('80');
  await sheet(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.mealin')).toContainText('80 g');

  await page.locator('.mealin button.row.sub', { hasText: 'Oats, rolled' }).click();
  await sheet(page).getByRole('button', { name: 'Delete' }).click();
  await expect(page.locator('.mealin')).not.toContainText('Oats,');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('.mealin')).toContainText('80 g');
});

test('Carbs and fat opens in place', async ({ context }) => {
  const page = await onFoods(context);
  const row = page.getByRole('button', { name: 'Carbs and fat' });
  await expect(page.locator('.macro')).toHaveCount(0);
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.macro .two')).toContainText(['Carbs', 'Fat']);
});

test('the plus sheet is search, then food, paste, copy last day and weight', async ({ context }) => {
  const page = await onFoods(context);
  await plus(page).click();
  await expect(sheet(page).locator('#shttl')).toHaveText('Add');
  await expect(sheet(page).getByLabel('Search your foods')).toBeVisible();
  await expect(page.locator('#arows .nm')).toContainText(['Food for snacks', 'Paste a meal', 'Copy last day', 'Weight']);
  await expect(page.locator('#arows')).toContainText(/Last: [\d.]+ lb, today/);

  await sheet(page).getByLabel('Search your foods').fill('yogurt');
  await expect(page.locator('#arows')).toBeHidden();
  await expect(page.locator('#afound h2')).toHaveText('Add to Snacks');
  await expect(sheet(page).getByLabel('Search your foods')).toBeFocused();
  await page.locator('#plist').getByRole('button', { name: /^Add .*Yogurt/ }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(meal(page, 'Snacks')).toContainText('Yogurt');

  await plus(page).click();
  await page.locator('#arows').getByRole('button', { name: 'Weight' }).click();
  await expect(sheet(page).getByLabel(/^Weight \(/)).toBeVisible();
});
