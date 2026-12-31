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

// The row of a lunch of many separate foods names each of them, so it grows taller and never wider.
test('a long lunch of separate foods is named whole on its row, also on a narrow phone with the largest text', async ({ context }) => {
  const page = await onFoods(context);
  const names = ['chicken breast, cooked', 'brown rice, cooked', 'black beans, drained', 'avocado, raw', 'cheddar cheese, shredded', 'tomato salsa', 'sour cream'];
  await page.evaluate(names => {
    const foods = names.map((name, i) => ({ id: 'long' + i, name: 'Made-up ' + name, kcal: 100 + 20 * i, p: 5, c: 10, f: 3, src: 'manual' }));
    S.foods.push(...foods);
    for (const [k, d] of Object.entries(S.log)) d.entries = d.entries.filter(e => e.slot !== 'Lunch')
      .concat(k < today() ? foods.map(f => mkEntry(f, 100, 'Lunch')) : []);
    save(); render();
  }, names);
  const row = meal(page, 'Lunch'), add = row.getByRole('button', { name: /^Add / });
  const fits = async () => {
    for (const name of names) await expect(row.locator('small')).toContainText('made-up ' + name);
    await expect(row.locator('small')).toContainText(/Last time: .*, 700\sg · 1,120\skcal/);
    const [outer, button] = [await row.boundingBox(), await add.boundingBox()];
    expect(button.x + button.width).toBeLessThanOrEqual(outer.x + outer.width + 0.5);
    expect(button.width).toBeGreaterThanOrEqual(44);
    expect(button.height).toBeGreaterThanOrEqual(44);
    expect(await row.locator('small').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  };
  for (const px of [17, 53]) { // the phone's usual text size and its largest
    await page.evaluate(px => { document.querySelector('#textsize').style.fontSize = px + 'px'; }, px);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--grow').trim())).toBe(px > 17 ? '1.2' : '1');
    for (const width of [320, 430]) {
      await page.setViewportSize({ width, height: 844 });
      await fits();
    }
  }
  await add.click();
  await expect(page.locator('#toast')).toContainText('7 foods added to Lunch');
  await expect(meal(page, 'Lunch')).toContainText('1,120 kcal');
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  await fits();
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

// Two taps on one spot, as fast as a double tap. The mouse's own clicks: a button's click() would wait for the cover to go.
async function doubleTap(page, button) {
  await button.scrollIntoViewIfNeeded();
  const b = await button.boundingBox(), at = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.click(...at);
  await page.mouse.click(...at);
  return at;
}
const eaten = page => page.evaluate(() => entries(today()).map(e => e.slot + ': ' + e.name));

test('a double tap on Add in the meal picker logs one food, and a tap after the pause works', async ({ context }) => {
  const page = await onFoods(context);
  await page.setViewportSize({ width: 430, height: 932 });
  await page.evaluate(() => { delete S.log[today()]; save(); render(); }); // nothing eaten yet
  await meal(page, 'Lunch').locator('.main').click();
  const at = await doubleTap(page, page.locator('#plist').getByRole('button', { name: /^Add .*Chicken breast/ }));
  await expect(sheet(page)).toBeHidden();
  expect(await eaten(page)).toEqual([expect.stringMatching(/^Lunch: Chicken breast/)]);

  await page.waitForTimeout(500);
  // the same spot, now a tap on what is there: the Add of a usual food, brought under it
  await page.locator('#app [data-a="addUsual"]').last().evaluate((b, y) => { const r = b.getBoundingClientRect(); scrollBy(0, r.top + r.height / 2 - y); }, at[1]);
  await page.mouse.click(...at);
  expect((await eaten(page)).length).toBeGreaterThan(1);
});

test('a double tap on Add in Fits what is left logs one food and leaves it there', async ({ context }) => {
  const page = await onFoods(context);
  await page.setViewportSize({ width: 430, height: 932 });
  const before = (await eaten(page)).length;
  await page.locator('#ffits').click();
  await doubleTap(page, sheet(page).locator('[data-a="fitAdd"]').first());
  await expect(sheet(page)).toBeHidden();
  const after = await eaten(page);
  expect(after.length).toBeGreaterThan(before);
  await page.waitForTimeout(500);
  expect(await eaten(page)).toEqual(after);
  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  expect((await eaten(page)).length).toBe(before);
});
