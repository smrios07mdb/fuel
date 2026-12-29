// Training days with their own calories and carbs. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, progressScreen, fill, pasteLine } from './phone.mjs';
import { tickSet } from './train-page.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const TUE = '2030-01-15', MON = '2030-01-14';

const left = page => page.locator('#ffigs .fig b').first(); // kcal
const of = page => page.locator('#ffigs p', { hasText: 'kcal eaten' });
const macro = (page, name) => page.locator('#ffigs .macro', { hasText: name }).locator('.two span');
const carbs = page => macro(page, 'Carbs');
const kind = (page, name) => page.locator('#ffigs .seg').getByRole('button', { name });
// The day on Foods, with Carbs and fat open: the choice of the day's kind sits there.
async function foods(page) {
  await tab(page, 'Foods');
  await page.getByRole('button', { name: 'Carbs and fat' }).click();
}
const toggle = page => page.getByRole('switch', { name: 'Different targets on training days' });
const kcalField = page => page.getByLabel('Training day kcal');
const carbsField = page => page.getByLabel('Training day carbs g');
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const number = async locator => Number((await locator.textContent()).replace(/,/g, ''));
const hideToast = page => page.evaluate(() => document.querySelector('#toast').classList.remove('on'));

async function settings(page) {
  await tab(page, 'Settings');
  await page.locator('button.row', { hasText: 'Targets' }).click();
}
// Switch on, 2,900 kcal on training days beside the 2,600 the app starts with, and back to Foods.
async function withTraining(page, kcal = '2900') {
  await settings(page);
  await toggle(page).click();
  await kcalField(page).fill(kcal);
  await kcalField(page).blur();
  await foods(page);
}
async function loadProgram(page) {
  await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  await hideToast(page);
}
async function tickASet(page) {
  await tab(page, 'Train');
  await tickSet(page, 'Wobble press', 1);
  await hideToast(page);
  await foods(page);
}
// Every number that comes from the daily target, as the screens and the copied summary show it.
async function everyNumber(page) {
  await foods(page);
  const out = { foods: await page.locator('#ffigs').innerHTML() };
  await page.locator('#ffits').click();
  out.fits = await page.locator('#sheet .card').innerHTML();
  await page.locator('#sheet').getByRole('button', { name: 'Close' }).click();
  await progressScreen(page, 'week');
  out.week = await page.locator('#app').innerHTML();
  out.copied = await page.evaluate(() => weekText(ui.week));
  await tab(page, 'Settings');
  out.settings = await page.locator('#app').innerHTML();
  await foods(page);
  return out;
}

test('on a Custom goal, the note under Goal points up to the kcal field', async ({ context }) => {
  const page = await setUpPhone(context);
  await settings(page);
  const note = page.getByText('Your target is the kcal you type above.');
  await expect(note).toBeVisible();
  const field = await page.getByLabel('Kcal', { exact: true }).boundingBox();
  expect(field.y).toBeLessThan((await note.boundingBox()).y);
});

test('off at first, and then no number changes, whatever is marked or ticked', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, TUE);
  await loadProgram(page);
  const before = await everyNumber(page);
  await expect(page.locator('#ffigs .seg')).toHaveCount(0);

  await tickASet(page);
  await page.evaluate(day => { S.log[day].train = true; S.targets.trainKcal = 2900; save(); render(); }, TUE);
  await expect(page.locator('#ffigs .seg')).toHaveCount(0);
  // the week view and its summary count the ticked set, so those two are held to their numbers from here on
  const after = await everyNumber(page);
  expect({ ...after, week: before.week, copied: before.copied }).toEqual(before);
  expect(after.copied).toBe(before.copied.replace('0 workouts of 2 planned · 0 sets', '1 workout of 2 planned · 1 set')
    .replace(/^(Tue, Jan 15: .*?) · (open|complete|empty)$/m, '$1 · 1 set · $2'));

  await settings(page);
  await expect(toggle(page)).toHaveAttribute('aria-checked', 'false');
  await expect(kcalField(page)).toHaveCount(0);
  await expect(carbsField(page)).toHaveCount(0);
  await toggle(page).click(); // on and off again
  await expect(kcalField(page)).toBeVisible();
  await toggle(page).click();
  expect(await everyNumber(page)).toEqual(after);
});

test('the two fields are one number: changing one updates the other', async ({ context }) => {
  const page = await setUpPhone(context);
  await settings(page);
  await toggle(page).click();
  await expect(kcalField(page)).toHaveValue('2600'); // the same as other days until typed
  await expect(carbsField(page)).toHaveValue('290');

  await kcalField(page).fill('2,900');
  await kcalField(page).blur();
  await expect(carbsField(page)).toHaveValue('366'); // what 190 g protein and 75 g fat leave of 2,900
  await expect(page.locator('#tdnote')).toContainText('300 kcal more');
  await expect(page.locator('#leadp')).toContainText('2,600 kcal a day and 2,900 on training days');

  await carbsField(page).fill('390');
  await carbsField(page).blur();
  await expect(kcalField(page)).toHaveValue('2995');

  await page.getByLabel('Kcal', { exact: true }).fill('2400'); // carbs fill the rest, and the training day keeps its gap
  await page.getByLabel('Kcal', { exact: true }).blur();
  await expect(page.getByLabel('Carbs g', { exact: true })).toHaveValue('241');
  await expect(kcalField(page)).toHaveValue('2795');
  await expect(carbsField(page)).toHaveValue('340');

  await page.getByLabel('Protein g', { exact: true }).fill('210'); // 80 kcal more protein leaves 20 g less carbs
  await page.getByLabel('Protein g', { exact: true }).blur();
  await expect(kcalField(page)).toHaveValue('2795');
  await expect(carbsField(page)).toHaveValue('320');

  await kcalField(page).fill('');
  await kcalField(page).blur();
  await expect(kcalField(page)).toHaveValue('2400');
  await expect(carbsField(page)).toHaveValue('241');
  const { targets } = await stored(page);
  expect([targets.kcal, targets.p, targets.c, targets.f]).toEqual([2400, 210, 241, 75]);
});

test('marking Training day changes calories left by 300, and carbs, not protein or fat', async ({ context }) => {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await hideToast(page);
  await withTraining(page);

  await expect(kind(page, 'Rest day')).toHaveAttribute('aria-pressed', 'true');
  await expect(left(page)).toHaveText('2,200');
  await expect(carbs(page)).toHaveText('250 g left');

  await kind(page, 'Training day').click();
  await expect(kind(page, 'Training day')).toHaveAttribute('aria-pressed', 'true');
  await expect(left(page)).toHaveText('2,500');
  await expect(of(page)).toContainText('of 2,900 kcal');
  await expect(carbs(page)).toHaveText('326 g left');
  await expect(page.locator('#ffigs .fig b').nth(1)).toHaveText('160'); // protein
  await expect(macro(page, 'Fat')).toHaveText('63 g left');
  expect((await stored(page)).log[TUE].train).toBe(true); // saved with the day

  await page.reload();
  await foods(page);
  await expect(left(page)).toHaveText('2,500');
  await kind(page, 'Rest day').click();
  await expect(left(page)).toHaveText('2,200');
});

test('each day of the week is set against its own target, on Progress and in the copied summary', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, TUE);
  await page.evaluate(day => { S.log[day].complete = true; save(); render(); }, MON);
  await withTraining(page);
  await kind(page, 'Training day').click(); // today
  await page.getByRole('button', { name: 'Previous day' }).click();
  await kind(page, 'Training day').click(); // Monday, a past day
  await expect(of(page)).toContainText('of 2,900 kcal');
  await page.getByRole('button', { name: 'Next day' }).click();

  // Monday and Tuesday are training days, the other five are not
  expect(await page.evaluate(day => weekStats(monday(day)).all.map(k => targetsOn(k).kcal), TUE)).toEqual([2900, 2900, 2600, 2600, 2600, 2600, 2600]);

  await progressScreen(page, 'week');
  const eaten = await page.evaluate(day => dayKcal(day), MON);
  await expect(page.locator(`.dayline[data-k="${MON}"] .of`)).toContainText('of 2,900');
  await expect(page.locator('#leadp')).toContainText(`${Math.abs(Math.round(eaten - 2900)).toLocaleString('en-US')} kcal`);
  await expect(page.locator(`.dayline[data-k="${MON}"] .wd small`)).toHaveText('Training');
  const copied = await page.evaluate(() => weekText(ui.week));
  expect(copied).toContain('target 2,600 kcal');
  expect(copied).toContain('training days 2,900 kcal, C 366 g');
  expect(copied.split('\n').filter(l => l.includes('target 2,900 kcal, training day'))).toHaveLength(2);
});

test('a ticked set makes a training day, and marking Rest day brings back the normal target', async ({ context }) => {
  const page = await setUpPhone(context);
  await withTraining(page);
  const normal = await number(left(page));

  await loadProgram(page);
  await tickASet(page);
  await expect(kind(page, 'Training day')).toHaveAttribute('aria-pressed', 'true');
  expect(await number(left(page))).toBe(normal + 300);

  await kind(page, 'Rest day').click();
  await expect(kind(page, 'Rest day')).toHaveAttribute('aria-pressed', 'true');
  expect(await number(left(page))).toBe(normal);
  await expect(of(page)).toContainText('of 2,600 kcal');
  expect((await stored(page)).log[TUE].train).toBe(false);

  await page.locator('#toast').getByRole('button', { name: 'Undo' }).click();
  expect(await number(left(page))).toBe(normal + 300);
});

test('a goal that moves the daily target moves the training day target by the same amount', async ({ context }) => {
  const page = await setUpPhone(context);
  await page.evaluate(day => { S.weights[day] = 80; save(); render(); }, TUE); // enough for a burn estimate
  await settings(page);
  await toggle(page).click();
  await kcalField(page).fill('2900');
  await kcalField(page).blur();
  const gap = async () => { const { targets: t } = await stored(page); return [t.kcal, t.trainKcal - t.kcal]; };
  await page.getByRole('button', { name: 'Lose', exact: true }).click();
  const [lose, loseGap] = await gap();
  await page.getByRole('button', { name: 'Bulk', exact: true }).click();
  const [bulk, bulkGap] = await gap();
  expect(bulk - lose).toBe(1000);
  expect([loseGap, bulkGap]).toEqual([2900 - 2600, 2900 - 2600]);
  await expect(kcalField(page)).toHaveValue(String(bulk + 300));
});

test('rest days can pay for training days, filled in from the program', async ({ context }) => {
  const page = await setUpPhone(context);
  await loadProgram(page);
  await settings(page);
  await toggle(page).click();
  await kcalField(page).fill('2900');
  await kcalField(page).blur();
  const rest = page.getByRole('button', { name: 'Rest days', exact: true });
  await expect(rest).toHaveAttribute('aria-pressed', 'false');
  await rest.click();
  await hideToast(page);
  await expect(rest).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByLabel('Training days a week')).toHaveValue('2'); // two days in a cycle of 8.5
  await expect(page.locator('#leadp')).toContainText('2,514 kcal on rest days and 2,814 on training days');
  await page.getByLabel('Training days a week').fill('4');
  await page.getByLabel('Training days a week').blur();
  await expect(kcalField(page)).toHaveValue('2729');
  await expect(page.locator('#tdnote')).toContainText('Rest days get 2,429 kcal');
  await expect(page.locator('#leadp')).toContainText('2,429 kcal on rest days and 2,729 on training days');
  for (const name of ['Rest days', 'On top']) expect((await page.getByRole('button', { name, exact: true }).boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
  await foods(page);
  await expect(of(page)).toContainText('of 2,429 kcal eaten. Rest day target');
});
