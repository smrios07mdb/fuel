// Training on the Progress tab: is a lift going up, how long workouts took, and the sets done. All made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, tab } from './phone.mjs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const blockA = () => read('made-up-program.json');
// The second block gets the first one's press as well, in its second slot: the first block has it in the first.
function blockB() {
  const p = read('made-up-program-2.json');
  p.exercises['wobble-press'] = { name: 'Wobble press' };
  p.plans.only[0].slots.push({ exercise: 'wobble-press', sets: 2, reps: '8', rule: 'heavier', step: 2.5 });
  return p;
}
const EMPTY = 'Log a set to see your progress here.';
const LB = 0.45359237;

async function phone(context, programs = [blockA()]) {
  const page = await setUpPhone(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(list => {
    for (const p of list) addProgram(readProgram(JSON.stringify(p)));
    document.querySelector('#toast').classList.remove('on');
  }, programs);
  return page;
}
async function training(page) {
  await tab(page, 'Progress');
  await page.locator('.seg.views').getByRole('button', { name: 'Training' }).click();
}
// Sets as the app stores them, for workouts of earlier days: [cycle, day, slot, exercise, lb, reps, date, done]
const log = (page, block, sets, times = {}) => page.evaluate(({ block, sets, times, LB }) => {
  const b = S.training.blocks[block], n = {};
  for (const [cycle, day, slot, exercise, lb, reps, date, done = true] of sets) {
    const k = [cycle, day, slot].join('|'), set = n[k] = (n[k] ?? -1) + 1;
    b.sets.push({ block, cycle, day, slot, set, exercise, name: exercise, weight: lb === null ? null : lb * LB, reps, done, date });
  }
  Object.assign(b.times, times);
  save();
  render();
}, { block, sets, times, LB });
const minutes = (day, n) => { const start = new Date(day + 'T17:00:00').getTime(); return { start, end: start + n * 60000 }; };

const exercise = page => page.getByRole('combobox', { name: 'Exercise' });
const pick = (page, name) => exercise(page).selectOption({ label: name });
const section = (page, title) => page.locator('.sec', { has: page.getByRole('heading', { name: title, exact: true }) });
const rows = page => page.locator('.lifts .row');
const lead = page => page.locator('#leadp');
const chart = page => page.locator('#chart svg');
const setsDone = (page, block) => section(page, 'Sets done').locator('.done-of', { hasText: block }).locator('.kv .v');
async function typeSet(page, name, n, lb, count, tick = true) {
  if (lb !== null) await page.getByLabel(`Weight in lb, ${name} set ${n}`, { exact: true }).fill(String(lb));
  await page.getByLabel(`Reps, ${name} set ${n}`, { exact: true }).fill(String(count));
  if (tick) await page.getByRole('button', { name: `${name} set ${n} done`, exact: true }).click();
}

test('with no sets logged, the empty text shows and there is no error', async ({ context }) => {
  const page = await setUpPhone(context);
  await training(page); // no program at all
  await expect(lead(page)).toHaveText(EMPTY);
  await page.evaluate(p => addProgram(readProgram(p)), JSON.stringify(blockA()));
  await expect(lead(page)).toHaveText(EMPTY);
  await expect(exercise(page)).toHaveCount(0);
  await expect(chart(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Go to Train' }).click();
  await expect(page.locator('h1')).toHaveText('Kitchen day');
});

test('a best set of 100 lb for 6 reps shows an estimate of 120 lb', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Train');
  await typeSet(page, 'Wobble press', 1, 100, 6);
  await typeSet(page, 'Wobble press', 2, 90, 6); // lighter, so not the best set
  await training(page);
  await expect(exercise(page)).toHaveValue('wobble-press');
  await expect(lead(page)).toHaveText('One cycle of Wobble press so far. Estimated one-rep max: 120 lb on Jan 15.');
  await expect(section(page, 'Estimated one-rep max').locator('svg text.val')).toHaveText('120');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Cycle 1 · Jan 15');
  await expect(rows(page)).toContainText('Best set 100 lb × 6');
  await expect(rows(page)).toContainText('Total lifted 1,140 lb');
  await expect(rows(page).locator('.k')).toHaveText('120 lbestimate');
  await expect(page.locator('line.split')).toHaveCount(0); // one block, no line
});

test('an exercise in both blocks shows both, in different slots, with the line between them', async ({ context }) => {
  const page = await phone(context, [blockA(), blockB()]);
  await log(page, 'made-up-b', [[0, 0, 1, 'wobble-press', 110, 6, '2030-01-10']]);
  await log(page, 'made-up-a', [[0, 0, 0, 'wobble-press', 100, 6, '2029-11-02'], [1, 0, 0, 'wobble-press', 105, 6, '2029-11-12']]);
  await training(page);
  // by date, not by the order the blocks were loaded or the sets entered
  await expect(lead(page)).toHaveText('Wobble press is up 12 lb. Estimated one-rep max: 132 lb on Jan 10, 120 lb on Nov 2.');
  await expect(page.locator('.chartcard .ans')).toHaveText('Up 12 lb since Nov 2');
  await expect(chart(page).locator('circle.mark:not(#crossdot)')).toHaveCount(3);
  await expect(chart(page).locator('polyline.trend')).toHaveCount(2);
  const [first, second, third] = await chart(page).locator('circle.mark:not(#crossdot)').evaluateAll(c => c.map(x => +x.getAttribute('cx')));
  const split = +await chart(page).locator('line.split').getAttribute('x1');
  expect(second).toBeGreaterThan(first);
  expect(split).toBeGreaterThan(second);
  expect(split).toBeLessThan(third);
  await expect(page.locator('.chartcard .note')).toContainText('the blocks: Made-up block A, then Made-up block B.');
  await expect(page.locator('.lifts > *')).toHaveText([/Block.*Made-up block A/, /Cycle 1 · Nov 2/, /Cycle 2 · Nov 12/,
    /Block.*Made-up block B/, /Cycle 1 · Jan 10.*132 lb/]);
  // the line between the blocks in the list
  await expect(page.locator('.lifts .bhead').nth(1)).toHaveCSS('border-top-style', 'solid');

  // a touch on the chart reads the nearest cycle
  const box = await chart(page).boundingBox();
  await page.locator('#chart').dispatchEvent('pointerdown', { clientX: box.x + box.width - 2, clientY: box.y + 40 });
  await expect(page.locator('#tip')).toContainText('Cycle 1 · Jan 10: 110 lb × 6');
  await expect(page.locator('#tip')).toContainText('Estimate 132 lb');
});

test('a swapped set counts for the exercise done, not the one in the program', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Train');
  const press = page.locator('.ex', { has: page.getByRole('heading', { name: 'Wobble press' }) });
  await press.getByRole('button', { name: 'Swap exercise', exact: true }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Mop twirl' }).click();
  await typeSet(page, 'Mop twirl', 1, 50, 9);
  await training(page);
  await expect(exercise(page)).toHaveValue('alt:mop-twirl');
  await expect(rows(page)).toContainText('Best set 50 lb × 9');
  await expect(rows(page).locator('.k')).toContainText('65 lb');
  await pick(page, 'Wobble press'); // in the program's slot, but not done
  await expect(lead(page)).toHaveText('No ticked set of Wobble press with reps yet.');
  await expect(page.locator('.card.ahead')).toHaveText(EMPTY);
  await expect(rows(page)).toHaveCount(0);
  await expect(chart(page)).toHaveCount(0);
});

test('an unticked set is not counted in Sets done, nor anywhere else', async ({ context }) => {
  const page = await phone(context);
  await tab(page, 'Train');
  await typeSet(page, 'Wobble press', 1, 100, 6);
  await typeSet(page, 'Wobble press', 2, 200, 6, false); // typed, never ticked
  await training(page);
  // the program: two usual cycles of 3 + 2 + 2 sets, and an easy one of 1 + 1
  await expect(setsDone(page, 'Made-up block A')).toHaveText('1 of 16 sets');
  await expect(rows(page)).toContainText('Total lifted 600 lb');
  await expect(rows(page).locator('.k')).toContainText('120 lb');
});

test('workout lengths are listed against the time limit, and each block counts its own sets', async ({ context }) => {
  const page = await phone(context, [blockA(), blockB()]);
  await log(page, 'made-up-a', [[0, 0, 0, 'wobble-press', 100, 6, '2030-01-02'], [0, 1, 0, 'sofa-lift', 20, 9, '2030-01-04'],
    [1, 0, 0, 'wobble-press', 100, 7, '2030-01-08', false]], // nothing ticked in the third: it is not listed
  { '0|0': minutes('2030-01-02', 38), '0|1': minutes('2030-01-04', 45), '1|0': minutes('2030-01-08', 20) });
  await log(page, 'made-up-b', [[0, 1, 0, 'bucket-carry', 30, 21, '2030-01-12']], { '0|1': minutes('2030-01-12', 55) });
  await training(page);
  const lengths = section(page, 'Workout length').locator('.card');
  await expect(lengths.nth(0).locator('.bsum')).toHaveText('2 workouts, 42 minutes on average. 1 over the 40 minute limit.');
  await expect(lengths.nth(0).locator('.row')).toHaveText([/Cycle 1 · Kitchen dayJan 2\s*38min/, /Cycle 1 · Hallway dayJan 4\s*over limit\s*45min/]);
  // the second block's program has no limit
  await expect(lengths.nth(1).locator('.bsum')).toHaveText('1 workout, 55 minutes on average.');
  await expect(lengths.nth(1).locator('.chip')).toHaveCount(0);
  await expect(setsDone(page, 'Made-up block A')).toHaveText('2 of 16 sets');
  await expect(setsDone(page, 'Made-up block B')).toHaveText('1 of 18 sets');
});

test('an exercise without weights shows its best reps', async ({ context }) => {
  const page = await phone(context);
  await log(page, 'made-up-a', [[0, 0, 1, 'teapot-row', null, 12, '2030-01-02'], [1, 0, 1, 'teapot-row', null, 15, '2030-01-09'],
    [1, 0, 1, 'teapot-row', null, 14, '2030-01-09']]);
  await training(page);
  await expect(exercise(page)).toHaveValue('teapot-row');
  await expect(lead(page)).toHaveText('Teapot row is up 3 reps. Best set: 15 reps on Jan 9, 12 reps on Jan 2.');
  await expect(page.locator('.chartcard .note')).toContainText('Values in reps.');
  await expect(section(page, 'Best reps').locator('#chart')).toBeVisible();
  await expect(section(page, 'Best set').locator('.lifts')).toBeVisible();
  await expect(rows(page).locator('.k')).toHaveText(['12reps', '15reps']);
  await expect(page.locator('.lifts')).not.toContainText('Total lifted');
});

test('a long history shows its latest rows until asked for all, and fits the phone', async ({ context }) => {
  const long = blockA();
  long.cycles = Array.from({ length: 12 }, () => ({ plan: 'usual' }));
  const page = await phone(context, [long, blockB()]);
  const day = c => `2029-10-${String(c + 1).padStart(2, '0')}`;
  await log(page, 'made-up-a', Array.from({ length: 12 }, (_, c) => [c, 0, 0, 'wobble-press', 100 + c, 6, day(c)]),
    Object.fromEntries(Array.from({ length: 12 }, (_, c) => [`${c}|0`, minutes(day(c), 30)])));
  await log(page, 'made-up-b', [[0, 0, 1, 'wobble-press', 120, 6, '2030-01-10']]);
  await training(page);
  await expect(rows(page).filter({ hasText: /Cycle \d/ })).toHaveCount(8);
  await page.getByRole('button', { name: 'Show all 13 cycles' }).click();
  await expect(rows(page)).toHaveCount(13);
  const lengths = section(page, 'Workout length').locator('.card').first();
  await expect(lengths.locator('.row').filter({ hasText: /Cycle \d/ })).toHaveCount(8);
  await page.getByRole('button', { name: 'Show all 12 workouts' }).click();
  await expect(lengths.locator('.row')).toHaveCount(12);
  await page.getByText('How the numbers work').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const short = await page.locator('#app').locator('button, select, summary').evaluateAll(all =>
    all.filter(e => e.getBoundingClientRect().height < 43.5).map(e => e.textContent.trim()));
  expect(short).toEqual([]);
});
