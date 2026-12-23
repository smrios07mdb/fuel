// Training days with their own calories and carbs. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, fill, pasteLine } from './phone.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const TUE = '2030-01-15', MON = '2030-01-14';

const left = page => page.locator('.heroblock .left').first(); // kcal
const of = page => page.locator('.heroblock .of').first();
const carbs = page => page.locator('.heroblock .more > span', { hasText: 'Carbs' });
const kind = (page, name) => page.locator('.daykind').getByRole('button', { name });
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
// Switch on, 2,900 kcal on training days beside the 2,600 the app starts with, and back to Today.
async function withTraining(page, kcal = '2900') {
  await settings(page);
  await toggle(page).click();
  await kcalField(page).fill(kcal);
  await kcalField(page).blur();
  await tab(page, 'Today');
}
async function loadProgram(page) {
  await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  await hideToast(page);
}
async function tickASet(page) {
  await tab(page, 'Train');
  await page.getByRole('button', { name: 'Wobble press set 1 done', exact: true }).click();
  await hideToast(page);
  await tab(page, 'Today');
}
// Every number that comes from the daily target, as the screens and the copied summary show it.
async function everyNumber(page) {
  const out = { today: await page.locator('#sum').innerHTML(), pin: await page.evaluate(() => pinHtml) };
  out.fits = await page.locator('.sec', { hasText: 'What fits' }).innerHTML();
  await tab(page, 'Progress');
  await page.locator('.seg.views').getByRole('button', { name: 'Week' }).click();
  out.week = await page.locator('#app').innerHTML();
  out.copied = await page.evaluate(() => weekText(ui.week));
  await tab(page, 'Settings');
  out.settings = await page.locator('#app').innerHTML();
  await tab(page, 'Today');
  return out;
}

test('off at first, and then no number changes, whatever is marked or ticked', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, TUE);
  await loadProgram(page);
  const before = await everyNumber(page);
  await expect(page.locator('.daykind')).toHaveCount(0);

  await tickASet(page);
  await page.evaluate(day => { S.log[day].train = true; S.targets.trainKcal = 2900; save(); render(); }, TUE);
  await expect(page.locator('.daykind')).toHaveCount(0);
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
  await tab(page, 'Today');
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

  await page.getByLabel('Kcal', { exact: true }).fill('2400'); // only the daily kcal: the training day keeps its carbs
  await page.getByLabel('Kcal', { exact: true }).blur();
  await expect(kcalField(page)).toHaveValue('2995');
  await expect(carbsField(page)).toHaveValue('390');

  await page.getByLabel('Protein g', { exact: true }).fill('210'); // 80 kcal more protein leaves 20 g less carbs
  await page.getByLabel('Protein g', { exact: true }).blur();
  await expect(kcalField(page)).toHaveValue('2995');
  await expect(carbsField(page)).toHaveValue('370');

  await kcalField(page).fill('');
  await kcalField(page).blur();
  await expect(kcalField(page)).toHaveValue('2400');
  await expect(carbsField(page)).toHaveValue('290');
  const { targets } = await stored(page);
  expect([targets.kcal, targets.p, targets.c, targets.f]).toEqual([2400, 210, 290, 75]);
});

test('marking Training day changes calories left by 300, and carbs, not protein or fat', async ({ context }) => {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await hideToast(page);
  await withTraining(page);

  await expect(kind(page, 'Rest day')).toHaveAttribute('aria-pressed', 'true');
  await expect(left(page)).toHaveText('2,200');
  await expect(carbs(page)).toHaveText('Carbs 250 g left');

  await kind(page, 'Training day').click();
  await expect(kind(page, 'Training day')).toHaveAttribute('aria-pressed', 'true');
  await expect(left(page)).toHaveText('2,500');
  await expect(of(page)).toContainText('of 2,900 kcal');
  await expect(carbs(page)).toHaveText('Carbs 326 g left');
  await expect(page.locator('.heroblock .left').nth(1)).toHaveText('160'); // protein
  await expect(page.locator('.heroblock .more > span', { hasText: 'Fat' })).toHaveText('Fat 63 g left');
  await expect(page.locator('#pin')).toContainText('2,500 kcal');
  await expect(page.locator('#pin')).toContainText('C 40/366 g');
  await expect(page.locator('.sec', { hasText: 'What fits' }).locator('.sech .r')).toHaveText('2,500 kcal · 160 g protein left');
  expect((await stored(page)).log[TUE].train).toBe(true); // saved with the day

  await page.reload();
  await expect(left(page)).toHaveText('2,500');
  await kind(page, 'Rest day').click();
  await expect(left(page)).toHaveText('2,200');
});

test('the week total is the sum of the seven daily targets, in Today, Progress and the copied summary', async ({ context }) => {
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
  const sum = 2 * 2900 + 5 * 2600;
  const week = await page.evaluate(day => weekSoFar(day), TUE);
  expect(week.ds.map(d => d.target)).toEqual([2900, 2900, 2600, 2600, 2600, 2600, 2600]);
  expect(week.B).toBe(sum);
  await expect(page.locator('.wk')).toContainText('of 18,800 kcal');
  await expect(page.locator('#pin')).toContainText(`week ${Math.round(sum - week.total).toLocaleString('en-US')} kcal left`);
  // the two training days are wider on the bar than the others
  const widths = await page.locator('.wkd span').evaluateAll(els => els.map(e => e.getBoundingClientRect().width));
  expect(widths[0] / widths[2]).toBeCloseTo(2900 / 2600, 1);

  await tab(page, 'Progress');
  await page.locator('.seg.views').getByRole('button', { name: 'Week' }).click();
  const eaten = await page.evaluate(day => dayKcal(day), MON);
  await expect(page.locator(`.dayline[data-k="${MON}"] .of`)).toContainText('of 2,900');
  await expect(page.locator('#leadp')).toContainText(`${Math.abs(Math.round(eaten - 2900)).toLocaleString('en-US')} kcal`);
  await expect(page.locator(`.dayline[data-k="${MON}"] .wd small`)).toHaveText('TRAINING');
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
