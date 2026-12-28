// The week view shows food, sets and weight together. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab, progressScreen } from './phone.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const MON = '2030-01-14', TUE = '2030-01-15', WED = '2030-01-16', THU = '2030-01-17', FRI = '2030-01-18', SAT = '2030-01-19', SUN = '2030-01-20';
const WEEK = [MON, TUE, WED, THU, FRI, SAT, SUN];

const line = (page, k) => page.locator(`button.dayline[data-k="${k}"]`);
const cells = (page, sel) => page.locator('button.dayline ' + sel);
const totals = page => page.locator('.totals');

async function showWeek(page) {
  await progressScreen(page, 'week');
}

// A Friday at noon, on a phone 375 wide. Food Monday to Friday, 7 sets on Monday and 5 on Wednesday, weigh-ins on
// Monday, Wednesday and Thursday, and one the week before. Wednesday was never marked complete
async function week(context, { width = 375 } = {}) {
  const page = await setUpPhone(context, { at: FRI + 'T12:00:00' });
  await page.setViewportSize({ width, height: 812 });
  await page.evaluate(({ program, days: [MON, TUE, WED, THU, FRI] }) => {
    addProgram(readProgram(program));
    const food = { id: 'testfood', name: 'Test stew', kcal: 100, p: 5, c: 10, f: 4, src: 'manual' };
    S.foods.push(food);
    for (const [k, grams, complete] of [[MON, 2400, true], [TUE, 2800, true], [WED, 2000, false], [THU, 2500, true], [FRI, 1200, false]]) {
      S.log[k] = { entries: [mkEntry(food, grams, 'Lunch')], complete };
    }
    const set = (day, n, date) => Array.from({ length: n }, (_, i) => ({ block: 'made-up-a', cycle: 0, day, slot: 0, set: i,
      exercise: day ? 'sofa-lift' : 'wobble-press', name: 'Made-up', weight: 20, reps: 9, done: true, date }));
    S.training.blocks['made-up-a'].sets.push(...set(0, 7, MON), ...set(1, 5, WED));
    S.settings.unit = 'lb';
    for (const [k, lb] of [['2030-01-09', 183.2], [MON, 182], [WED, 183], [THU, 182.5]]) S.weights[k] = fromDisp(lb);
    S.targets.kcal = 2600;
    save();
    render();
    document.querySelector('#toast').classList.remove('on');
  }, { program: PROGRAM, days: WEEK });
  await showWeek(page);
  return page;
}

test('food, sets and weigh-ins show on their own days, and a day without one shows a dash', async ({ context }) => {
  const page = await week(context);
  await expect(page.locator('.dayhead span')).toHaveText(['Day', 'Food', 'Sets', 'Weight']);
  await expect(page.locator('button.dayline')).toHaveCount(7);
  await expect(cells(page, '.of')).toHaveText(['2,400 of 2,600', '2,800 of 2,600, over', '2,000 of 2,600', '2,500 of 2,600',
    '1,200 of 2,600 so far']); // a day to come has its empty bar alone
  await expect(cells(page, '.meter.ahead')).toHaveCount(2);
  await expect(cells(page, '.n:nth-child(3)')).toHaveText(['7', '—', '5', '—', '—', '—', '—']);
  await expect(cells(page, '.n:nth-child(4)')).toHaveText(['182', '—', '183', '182.5', '—', '—', '—']);
  await expect(line(page, TUE)).toHaveAccessibleName('Tue, Jan 15, rest day, food 2,800 of 2,600 kcal, over, complete, no sets, no weigh-in');
});

test('training days read Training under the weekday, other days Rest, and today Today', async ({ context }) => {
  const page = await week(context);
  await expect(cells(page, '.wd small')).toHaveText(['Training', 'Rest', 'Training', 'Rest', 'Today']); // a day to come says nothing
  // a mark made by hand wins over the sets, and the day's own target follows it
  await page.evaluate(([mon, tue]) => {
    Object.assign(S.targets, { trainOn: true, trainKcal: 2900 });
    S.log[mon].train = false;
    S.log[tue].train = true;
    save();
    render();
  }, [MON, TUE]);
  await expect(cells(page, '.wd small')).toHaveText(['Rest', 'Training', 'Training', 'Rest', 'Today']);
  await expect(line(page, TUE).locator('.of')).toHaveText('2,800 of 2,900');
  // a day to come says so only once it was marked
  await expect(line(page, SAT)).toHaveAccessibleName('Sat, Jan 19, food none of 2,600 kcal, no sets, no weigh-in');
  await page.evaluate(sat => { S.log[sat] = { entries: [], complete: false, train: true }; save(); render(); }, SAT);
  await expect(line(page, SAT).locator('.wd small')).toHaveText('Training');
  await expect(line(page, SUN).locator('.wd small')).toHaveCount(0);
});

test('each meter is filled in the colour of its day, and a day ahead is empty and dashed', async ({ context }) => {
  const page = await week(context);
  const lime = 'rgb(198, 244, 50)', sun = 'rgb(255, 199, 54)', aqua = 'rgb(61, 219, 203)', coral = 'rgb(255, 107, 94)';
  const fills = await page.locator('button.dayline .meter').evaluateAll(all => all.map(m => [...m.children].map(i => getComputedStyle(i).backgroundColor)));
  expect(fills).toEqual([[lime], [lime, coral], [sun], [lime], [aqua], [], []]);
  await expect(line(page, MON).locator('.meter')).toHaveCSS('height', '12px');
  await expect(line(page, MON).locator('.meter')).toHaveCSS('border-top-style', 'solid');
  for (const k of [SAT, SUN]) {
    await expect(line(page, k).locator('.meter')).toHaveCSS('border-top-style', 'dashed');
    await expect(line(page, k)).toBeDisabled();
  }
});

test('the totals card gives average food and weight, the workouts and the sets', async ({ context }) => {
  const page = await week(context);
  await expect(totals(page).locator('.subtop .micro')).toHaveText('This week');
  await expect(totals(page).locator('.subtop .big')).toHaveText('Jan 14 – 20');
  await expect(totals(page).locator('.pair .micro')).toHaveText(['Average food', 'Average weight', 'Workouts', 'Sets']);
  await expect(totals(page).locator('.fig')).toHaveText(['2,567 kcal', '182.5 lb', '2', '12']);
  await expect(totals(page).locator('.under')).toHaveText(['3 complete days', '0.7 lb under last week', 'of 2 planned']);
  await expect(totals(page).locator('.fig').first()).toHaveCSS('font-size', '20px');

  // the week before: one weigh-in, nothing to compare it with, and nothing trained yet
  await totals(page).getByRole('button', { name: 'Previous week' }).click();
  await expect(totals(page).locator('.subtop .micro')).toHaveText('Past week');
  await expect(totals(page).locator('.fig')).toHaveText(['—', '183.2 lb', '—', '—']);
  await expect(totals(page).locator('.under')).toHaveText(['no weigh-ins the week before', 'plan unknown']);
});

test('the copied week summary includes the number of workouts and sets', async ({ context }) => {
  const page = await week(context);
  const copied = await page.evaluate(() => weekText(ui.week));
  expect(copied).toContain('\nTraining: 2 workouts of 2 planned · 12 sets\n');
  const days = copied.split('\nDays:\n')[1].split('\n');
  expect(days[0]).toContain(' · 7 sets · complete');
  expect(days[1]).not.toContain('sets');
  expect(days[2]).toContain(' · 5 sets · open');
});

test('tapping a day still opens that day', async ({ context }) => {
  const page = await week(context);
  await line(page, TUE).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Foods');
  await expect(page.locator('#app .foodtop p')).toContainText('Tue, Jan');
});

// What sticks out: the page sideways, a cell past its own width, or a row past the card.
const spills = page => page.evaluate(() => {
  const out = [], doc = document.documentElement;
  if (doc.scrollWidth > doc.clientWidth) out.push(`the page is ${doc.scrollWidth} wide`);
  for (const card of document.querySelectorAll('.totals, .card.list')) {
    const edge = card.getBoundingClientRect().right;
    for (const el of card.querySelectorAll('span, .fig, .under, button')) {
      if (el.matches('.meter')) continue;
      if (el.getBoundingClientRect().right > edge + 0.5 || el.scrollWidth > el.clientWidth && el.clientWidth) out.push(el.textContent.trim());
    }
  }
  return out;
});

test('the table fits a phone 375 wide without scrolling sideways, rows at least 56 high', async ({ context }) => {
  const page = await week(context);
  expect(await spills(page)).toEqual([]);
  // the longest it gets: five figures, today over and so far, two digits of sets, and a weight in the hundreds
  await page.evaluate(([mon, fri]) => {
    S.log[fri].entries = [mkEntry(S.foods.at(-1), 12800, 'Lunch')];
    S.targets.kcal = 10600;
    S.training.blocks['made-up-a'].sets.push(...Array.from({ length: 40 }, (_, i) => ({ ...S.training.blocks['made-up-a'].sets[0], set: 20 + i, date: mon })));
    S.weights[fri] = fromDisp(288.8);
    save();
    render();
  }, [MON, FRI]);
  await expect(line(page, FRI).locator('.of')).toHaveText('12,800 of 10,600 so far, over');
  await expect(line(page, MON).locator('.n').first()).toHaveText('47');
  expect(await spills(page)).toEqual([]);
  for (const row of await page.locator('button.dayline').all()) expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(56);
  // the headings sit over their columns
  const lefts = sel => page.locator(sel).evaluate(el => [...el.children].map(c => Math.round(c.getBoundingClientRect().right)));
  const [head, row] = await Promise.all([lefts('.dayhead'), lefts(`button.dayline[data-k="${MON}"]`)]);
  expect(head.slice(2)).toEqual(row.slice(2));
});

test('the Pace card opens in bold with the answer, from the 28 days to the end of the week', async ({ context }) => {
  const page = await week(context);
  const card = page.locator('.pacecard');
  await page.evaluate(() => { S.targets.goal = 'lose'; save(); render(); });
  await expect(card.locator('.ans b')).toHaveText('Too soon to judge your pace. It needs 5 weigh-ins over 10 days.');
  // a pound a week down for four weeks, as planned
  await page.evaluate(([fri]) => {
    S.weights = {};
    for (let i = 0; i < 28; i++) S.weights[addDays(fri, -i)] = fromDisp(182 + i / 7);
    save();
    render();
  }, [FRI]);
  await expect(card.locator('.ans b')).toHaveText('You are on pace.');
  await expect(card.locator('.ans b')).toHaveCSS('font-weight', '700');
  await expect(card.locator('.kv', { hasText: 'Scale, 28-day trend' }).locator('.v')).toHaveText('−1.0 lb/wk');
  await expect(card.locator('p, .kv').first()).toHaveText('You are on pace.');
  await totals(page).getByRole('button', { name: 'Previous week' }).click();
  await expect(card.locator('.ans b')).toHaveText('You were on pace.');
});
