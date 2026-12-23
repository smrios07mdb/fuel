// Today answers three things: what is left to eat, today's workout and the weight. All data here is made up.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, setUpPhone, tab, fill, pasteLine } from './phone.mjs';

const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const TUE = '2030-01-15', MON = '2030-01-14', SUN = '2030-01-13';

const hero = page => page.locator('.heroblock');
const workout = page => page.locator('.workout');
const weight = page => page.locator('.weight');
const dashes = page => workout(page).locator('.dashes i');
const lime = page => workout(page).locator('.dashes i.on');
const title = page => page.getByRole('heading', { level: 1 });
const hideToast = page => page.evaluate(() => document.querySelector('#toast').classList.remove('on'));
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('fuel.v1')));
const tick = (page, name, n) => page.getByRole('button', { name: `${name} set ${n} done`, exact: true }).click();

async function loadProgram(page) {
  await page.evaluate(text => addProgram(readProgram(text)), PROGRAM);
  await hideToast(page);
}
async function today(page) {
  await hideToast(page);
  await tab(page, 'Today');
}
// The buttons on the screen that are filled lime. A tick is lime to show its state, so it is not one.
const filled = page => page.locator('#app button:not(.tick)').evaluateAll(all => all
  .filter(b => getComputedStyle(b).backgroundColor === 'rgb(198, 244, 50)').map(b => b.textContent.trim()));

// Where the foot of each answer is, against the top of the tab bar's plus button, with nothing scrolled.
const belowTheFold = page => page.evaluate(() => {
  window.scrollTo(0, 0);
  const fold = document.querySelector('nav .fab').getBoundingClientRect().top;
  return ['.heroblock .herocols', '.workout', '.weight'].filter(sel => document.querySelector(sel).getBoundingClientRect().bottom > fold);
});

test('food, workout and weight show without scrolling on an iPhone 14', async ({ context }) => {
  const page = await setUpPhone(context);
  expect(page.viewportSize()).toEqual({ width: 390, height: 664 }); // Safari's visible part of an iPhone 14
  await fill(page, TUE);
  await loadProgram(page);
  await page.evaluate(() => { S.targets.trainOn = true; S.targets.trainKcal = 2900; save(); render(); });

  await expect(title(page)).toHaveText('Today');
  await expect(page.locator('.top .daykind').getByRole('button')).toHaveText(['Training day', 'Rest day']);
  await expect(hero(page).locator('.lu')).toHaveText(['kcal left', 'g protein left']);
  await expect(hero(page).locator('.left')).toHaveCount(2);
  for (const number of await hero(page).locator('.left').all()) await expect(number).toHaveCSS('font-size', '40px');
  await expect(hero(page).locator('.meter')).toHaveCount(2);
  await expect(workout(page)).toContainText('Today\'s workout');
  await expect(weight(page)).toContainText('Weight');
  expect(await belowTheFold(page)).toEqual([]);

  // the tallest it gets on an ordinary day: a finished workout, and no weigh-in yet
  await page.evaluate(day => { delete S.weights[day]; save(); render(); }, TUE);
  await expect(weight(page).getByRole('button', { name: 'Add weight' })).toBeVisible();
  expect(await belowTheFold(page)).toEqual([]);
  // nothing runs off the side, and the pill stays beside the title
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const [h1, pill] = await Promise.all([title(page).boundingBox(), page.locator('.daykind').boundingBox()]);
  expect(pill.x).toBeGreaterThan(h1.x + h1.width);
});

test('the violet block says what is left, what was eaten and the day’s target', async ({ context }) => {
  const page = await setUpPhone(context);
  await page.evaluate(() => {
    const food = { id: 'testfood', name: 'Test stew', kcal: 1240, p: 70, c: 78, f: 27, src: 'manual' };
    S.foods.push(food);
    day(today()).entries.push(mkEntry(food, 100, 'Lunch'));
    Object.assign(S.targets, { kcal: 2600, p: 190, c: 290, f: 75 });
    save();
    render();
  });
  await expect(hero(page).locator('.left')).toHaveText(['1,360', '120']);
  await expect(hero(page).locator('.of')).toHaveText('1,240 of 2,600 kcal eaten.'); // training days are not set apart
  await expect(hero(page).locator('.more > span')).toHaveText(['Carbs 212 g left', 'Fat 48 g left']);
  await expect(page.locator('.daykind')).toHaveCount(0);

  await page.evaluate(() => { S.targets.trainOn = true; S.targets.trainKcal = 2900; day(today()).train = true; save(); render(); });
  await expect(hero(page).locator('.of')).toHaveText('1,240 of 2,900 kcal eaten. Training day target.');
  await page.getByRole('button', { name: 'Rest day' }).click();
  await expect(hero(page).locator('.of')).toHaveText('1,240 of 2,600 kcal eaten. Rest day target.');

  await page.evaluate(() => { day(today()).entries.push(mkEntry(S.foods.at(-1), 200, 'Dinner')); save(); render(); });
  await expect(hero(page).locator('.lu')).toHaveText(['kcal over', 'g protein over']);
  await expect(hero(page).locator('.left')).toHaveText(['1,120', '20']);
  await expect(hero(page).locator('.chip.coral')).toHaveText(['over']); // beside the calories
  await expect(hero(page)).toHaveCSS('background-color', 'rgb(91, 46, 255)');
});

test('Start workout opens that day on Train, and after one set it reads Continue workout', async ({ context }) => {
  const page = await setUpPhone(context);
  await loadProgram(page);
  await page.evaluate(() => render());
  await expect(workout(page).locator('h2')).toHaveText('Kitchen day');
  await expect(workout(page).locator('p')).toHaveText('2 exercises. 0 of 5 sets done.');
  await expect(dashes(page)).toHaveCount(5);
  await expect(lime(page)).toHaveCount(0);
  await expect(dashes(page).first()).toHaveCSS('border-top-style', 'dashed');
  expect(await filled(page)).toEqual(['Start workout']);

  await tab(page, 'Train');
  await page.getByRole('button', { name: /Hallway day/ }).click(); // Train was left on another day
  await today(page);
  await workout(page).getByRole('button', { name: 'Start workout' }).click();
  await expect(title(page)).toHaveText('Kitchen day');
  await expect(page.locator('nav button[data-t="train"]')).toHaveClass('on');

  await tick(page, 'Wobble press', 1);
  await today(page);
  await expect(workout(page).locator('p')).toHaveText('2 exercises. 1 of 5 sets done.');
  await expect(dashes(page)).toHaveCount(5);
  await expect(lime(page)).toHaveCount(1);
  await expect(lime(page)).toHaveCSS('background-color', 'rgb(198, 244, 50)');
  expect(await filled(page)).toEqual(['Continue workout']);
  await workout(page).getByRole('button', { name: 'Continue workout' }).click();
  await expect(title(page)).toHaveText('Kitchen day');
});

test('a finished workout says so, leaves the food day open and hands the filled button on', async ({ context }) => {
  const page = await setUpPhone(context);
  await loadProgram(page);
  await tab(page, 'Train');
  for (const [name, n] of [['Wobble press', 1], ['Wobble press', 2], ['Wobble press', 3], ['Teapot row', 1], ['Teapot row', 2]]) await tick(page, name, n);
  await today(page);

  await expect(workout(page).locator('h2')).toHaveText('Kitchen day');
  await expect(workout(page).locator('.chip.lime')).toHaveText('Workout done');
  await expect(lime(page)).toHaveCount(5);
  await expect(workout(page).getByRole('button', { name: 'See workout' })).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect((await stored(page)).log[TUE]?.complete).toBeFalsy();
  await expect(page.getByRole('button', { name: 'Mark day complete' })).toHaveAttribute('aria-pressed', 'false');

  expect(await filled(page)).toEqual(['Add weight']); // no weigh-in yet, so that is next
  await weight(page).getByRole('button', { name: 'Add weight' }).click();
  await page.getByLabel('Weight (lb)').fill('180');
  await page.locator('#sheet').getByRole('button', { name: 'Save' }).click();
  await hideToast(page);
  await expect(weight(page).locator('.wval')).toHaveText('180 lb');
  expect(await filled(page)).toHaveLength(1); // then the first reminder
  await expect(page.locator('.status .alert').first().locator('.btn.pri')).toHaveCount(1);

  await workout(page).getByRole('button', { name: 'See workout' }).click();
  await expect(title(page)).toHaveText('Kitchen day');
});

test('the day-complete tick is dashed until the day is marked complete, then lime', async ({ context }) => {
  const page = await setUpPhone(context);
  await pasteLine(page);
  await hideToast(page);
  const complete = page.locator('.dayrow .tick');
  await expect(complete).toHaveCSS('border-top-style', 'dashed');
  await expect(complete).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await complete.click();
  await expect(complete).toHaveCSS('background-color', 'rgb(198, 244, 50)');
  await expect(complete).toHaveCSS('border-top-style', 'solid');
});

test('with every day of the program done earlier, Today says so, and the next one loaded takes over', async ({ context }) => {
  const page = await setUpPhone(context);
  await loadProgram(page);
  await page.evaluate(() => {
    const b = S.training.blocks['made-up-a'];
    for (const { c, d } of trDays(b)) trDay(b, c, d).slots.forEach(({ exercise, sets }, slot) => {
      for (let set = 0; set < sets; set++)
        b.sets.push({ block: 'made-up-a', cycle: c, day: d, slot, set, exercise, name: exercise, weight: 20, reps: 9, done: true, date: '2030-01-14' });
    });
    save();
    render();
  });
  await expect(workout(page)).toHaveCount(0);
  const row = page.locator('.noprog');
  await expect(row).toContainText('Training program finished.');
  expect(await filled(page)).toHaveLength(1);
  // the date it was done on still shows it
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(workout(page).locator('.chip.lime')).toHaveText('Workout done');
  await expect(row).toHaveCount(0);
  await page.getByRole('button', { name: 'Next day' }).click();

  const chooser = page.waitForEvent('filechooser');
  await row.getByRole('button', { name: 'Load program' }).click();
  await (await chooser).setFiles(fileURLToPath(new URL('made-up-program-2.json', import.meta.url)));
  await expect(workout(page).locator('h2')).toHaveText('Garden day');
  await expect(row).toHaveCount(0);
});

test('a past day shows the workout done on that date, and none if there was none', async ({ context }) => {
  const page = await setUpPhone(context);
  await loadProgram(page);
  await page.evaluate(({ sunday, monday }) => {
    const b = S.training.blocks['made-up-a'];
    const set = (day, slot, exercise, name, n, date) => ({ block: 'made-up-a', cycle: 0, day, slot, set: n, exercise, name, weight: 20, reps: 9, done: true, date });
    b.sets.push(set(0, 0, 'wobble-press', 'Wobble press', 0, sunday), set(0, 0, 'wobble-press', 'Wobble press', 1, sunday),
      set(1, 0, 'sofa-lift', 'Sofa lift', 0, monday), set(1, 0, 'sofa-lift', 'Sofa lift', 1, monday));
    save();
    render();
  }, { sunday: SUN, monday: MON });

  // today: nothing done yet, so the next unfinished day of the program
  await expect(workout(page)).toContainText('Today\'s workout');
  await expect(workout(page).locator('h2')).toHaveText('Kitchen day');

  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(title(page)).toHaveText('Jan 14');
  await expect(page.locator('.dayrow .micro')).toHaveText('Yesterday');
  await expect(workout(page).locator('h2')).toHaveText('Hallway day');
  await expect(workout(page)).not.toContainText('Today\'s workout');
  await expect(workout(page).locator('.chip.lime')).toHaveText('Workout done');
  await expect(lime(page)).toHaveCount(2);
  expect(await filled(page)).toHaveLength(1);

  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(workout(page).locator('h2')).toHaveText('Kitchen day');
  await expect(workout(page).locator('p')).toHaveText('2 exercises. 2 of 5 sets done.');
  expect(await filled(page)).toEqual(['Continue workout']);

  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(title(page)).toHaveText('Jan 12');
  await expect(hero(page)).toBeVisible();
  await expect(workout(page)).toHaveCount(0);
  expect(await filled(page)).toHaveLength(1);
});

test('with no program, one short row loads it', async ({ context }) => {
  const page = await setUpPhone(context);
  await expect(workout(page)).toHaveCount(0);
  const row = page.locator('.noprog');
  await expect(row).toContainText('No training program yet.');
  expect((await row.boundingBox()).height).toBeLessThanOrEqual(80);
  expect(await filled(page)).toHaveLength(1);
  const chooser = page.waitForEvent('filechooser');
  await row.getByRole('button', { name: 'Load program' }).click();
  await (await chooser).setFiles(fileURLToPath(new URL('made-up-program.json', import.meta.url)));
  await expect(workout(page).locator('h2')).toHaveText('Kitchen day');
  await expect(row).toHaveCount(0);

  // a day before the program was trained has neither
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(workout(page)).toHaveCount(0);
  await expect(row).toHaveCount(0);
});

test('the weight is set against the 7-day average', async ({ context }) => {
  const page = await setUpPhone(context);
  const weigh = (...lb) => page.evaluate(lb => {
    S.weights = Object.fromEntries(lb.map((v, i) => [addDays(today(), i - lb.length + 1), v * KG_PER_LB]));
    save();
    render();
  }, lb);

  await weigh(181, 180.8, 180); // the average is 180.6
  await expect(weight(page).locator('p')).toHaveText('0.6 lb under your 7-day average');
  await expect(weight(page).locator('.wval')).toHaveText('180 lb');
  await expect(weight(page).locator('.wval')).toHaveCSS('background-color', 'rgb(255, 228, 245)');
  await expect(weight(page).locator('.wval')).toHaveCSS('font-size', '20px');

  await weigh(180, 181);
  await expect(weight(page).locator('p')).toHaveText('0.5 lb over your 7-day average');
  await weigh(180, 180);
  await expect(weight(page).locator('p')).toHaveText('Same as your 7-day average');
  await weigh(180);
  await expect(weight(page).locator('p')).toHaveText('A 7-day average needs 2 weigh-ins.');
  await weigh();
  await expect(weight(page).locator('p')).toHaveText('No weigh-in today.');
  await expect(weight(page).getByRole('button', { name: 'Add weight' })).toBeVisible();
});

test('reminders sit under the weight, and the week, burn and net after the meals', async ({ context }) => {
  const page = await setUpPhone(context);
  await fill(page, TUE);
  await page.evaluate(day => { S.health[day] = { active: 700, resting: 1800 }; save(); render(); }, TUE);
  const order = await page.locator('#app > *').evaluateAll(all => all.map(e => e.className.split(' ').find(c =>
    ['top', 'dayrow', 'heroblock', 'workout', 'noprog', 'weight', 'status', 'sec', 'weekcard'].includes(c))).filter(Boolean));
  expect(order.slice(0, 7)).toEqual(['top', 'dayrow', 'heroblock', 'noprog', 'weight', 'status', 'sec']);
  expect(order[7]).toBe('weekcard');
  await expect(page.locator('.weekcard .note')).toHaveText(/^Burn [\d,]+ kcal · net −[\d,]+ kcal$/);
  await page.locator('.weekcard .wk').click();
  await expect(title(page)).toHaveText('Progress');
});
