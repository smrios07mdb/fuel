// Today (docs/today-health.md) in WebKit, as it runs inside the iPhone app: the cell, My day, the readings and the
// count on the gear. The website has no Today. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, bodyPhone, tab, fill, takeErrors, GEAR } from './phone.mjs';
import { tickSet } from './train-page.mjs';
import { bodyDay, emptyDay, learningDay, liveNow } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const LIME = 'rgb(198, 244, 50)', VIOLET = 'rgb(91, 46, 255)';
// the scores card and its cells (docs/three-cells.md): a new install has Night blue and Load in Grape
const NIGHT = 'rgb(20, 27, 77)', LIGHT_LINE = 'rgb(241, 236, 255)', BLUE = 'rgb(143, 177, 255)', RED = 'rgb(255, 59, 82)';
// the pale halves of a medium Sleep and Tor, which share their colour with a good one
const BLUE_PALE = 'rgb(201, 217, 255)', LIME_PALE = 'rgb(236, 251, 185)';
const GRAPE = 'rgb(188, 92, 255)', GRAPE_PALE = 'rgb(232, 200, 255)', LILAC = 'rgb(181, 161, 255)', DIM = 'rgb(27, 22, 56)';
// the day of the approved pictures: a walk before breakfast, Load to aim for from 6 to 8
const morning = k => bodyDay(k, {
  load: 1.2, loadFrom: 6, loadTo: 8, tonight: { bed: 22 * 60 + 50, wake: 6 * 60 + 45, base: 455, fromLoad: 10 },
  workouts: [bodyDay(k).workouts[0]],
});
const after = k => ({ ...morning(k), load: 6.3 });

const title = page => page.getByRole('heading', { level: 1 });
// The line under the title between its arrows: where each part is, and the circle that is drawn in an arrow.
const dayRow = page => page.evaluate(() => {
  const box = el => el.getBoundingClientRect(), row = document.querySelector('#app .dayrow'), date = row.querySelector('p');
  const h1 = box(document.querySelector('#app h1')), gear = document.querySelector('#app .top .gear');
  const arrows = [...row.querySelectorAll('button')].map(b => {
    const r = box(b), c = getComputedStyle(b, '::before');
    return {
      name: b.getAttribute('aria-label'), tap: [r.width, r.height], circle: [parseFloat(c.width), parseFloat(c.height)],
      side: r.right <= box(date).left ? 'left' : r.left >= box(date).right ? 'right' : 'over',
      level: Math.abs((r.top + r.bottom) - (box(date).top + box(date).bottom)) < 2, below: r.top >= h1.bottom - 4,
    };
  });
  return { arrows, corner: gear ? [...gear.parentElement.querySelectorAll('button')].map(b => b === gear) : [], left: box(row.querySelector('button')).left + 4 - h1.left };
});
const cell = page => page.locator('.cell');
const message = page => cell(page).locator('.msg');
const myday = page => page.locator('#myday .row');
const tor = page => cell(page).locator('.tor.atp');
const CORAL = 'rgb(255, 107, 94)', SUN = 'rgb(255, 199, 54)', WHITE = 'rgb(255, 255, 255)', INK = 'rgb(20, 16, 43)';
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// the buttons on the screen that are filled lime, without the plus
const filled = page => page.locator('#app button').evaluateAll(all => all
  .filter(b => getComputedStyle(b).backgroundColor === 'rgb(198, 244, 50)').map(b => b.textContent.trim()));
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
const arrow = (name, side) => ({ name, side, tap: [44, 44], circle: [36, 36], level: true, below: true });

// The app on Today at 390 wide, with the made-up program and the day the phone answers with.
async function openToday(context, { day = morning, at, health } = {}) {
  const phone = await bodyPhone(context, { at, health });
  const { page } = phone;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(text => { addProgram(readProgram(text)); document.querySelector('#toast').classList.remove('on'); render(); }, PROGRAM);
  if (day) await phone.answer(day(TODAY));
  return phone;
}
// Every set of the program's first day, ticked today, and food with 40 g of protein still to eat.
const train = page => page.evaluate(k => {
  const b = S.training.blocks['made-up-a'];
  for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need; i++) b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: k });
  Object.assign(S.targets, { kcal: 2600, p: 160 });
  S.log[k] = { entries: [{ id: 'x', slot: 'Lunch', name: 'Test stew', g: 300, kcal: 2450, p: 120, c: 40, f: 12 }] };
  save();
  render();
}, TODAY);

test('the website has no Today: it opens on Foods, with the gear there', async ({ context }) => {
  const page = await setUpPhone(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await fill(page, TODAY);
  await expect(title(page)).toHaveText('Foods');
  await expect(page.locator('nav button[data-t="today"]')).toBeHidden();
  await expect(page.locator('nav').getByRole('button')).toHaveText(['Foods', '', 'Train', 'Progress']);
  await expect(page.getByRole('button', { name: GEAR })).toBeVisible();
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'website-foods');
});

test('while an update has the readings read again, one line stands over the last scores', async ({ context }) => {
  const { page, answer } = await openToday(context);
  const at = await page.evaluate(() => new Date(2030, 0, 15, 7, 10).getTime());
  await page.evaluate(at => { window.fuelHealth.last = () => ({ at, updating: true }); }, at);
  const line = page.locator('.tsay');
  await answer({ ...morning(TODAY), updating: true, at });
  await expect(line).toContainText('Updating your readings after the update. Keep mTOR open.');
  await expect(line).toContainText('These are your last scores, from today at 7:10 AM.');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'updating-today');
  // the line stands above the cell on a wide screen too, and neither covers the other
  for (const [width, height] of [[744, 1133], [1133, 744], [1280, 800], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    const [says, scores] = [await line.boundingBox(), await cell(page).boundingBox()];
    expect(says.y + says.height).toBeLessThanOrEqual(scores.y);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await shot(page, `updating-${width}`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await answer({ ...morning(TODAY), updating: true, at: at - 864e5, of: '2030-01-14', tonight: undefined });
  await expect(line).toContainText('from yesterday at 7:10 AM.');
  await expect(message(page)).toHaveCount(0);
  await shot(page, 'updating-day-before');
  await answer(morning(TODAY));
  await expect(line).toHaveCount(0);
});

test('in the morning the last scores stand with their day until the night is read, also after a reload', async ({ context }) => {
  const { page, answer } = await openToday(context, { day: null });
  const line = page.locator('.tsay'), at = await page.evaluate(() => new Date(2030, 0, 14, 22, 10).getTime());
  const waits = why => ({ ...morning('2030-01-14'), k: TODAY, of: '2030-01-14', updating: true, waits: why, at, tonight: undefined });
  for (const again of [false, true]) {
    if (again) { await page.reload(); takeErrors(); } // WebKit refuses the calls to the phone that a closing page makes
    await answer(waits('reading'));
    await expect(line).toContainText('Reading Apple Health…');
    await expect(line).toContainText('These are your last scores, from yesterday at 10:10 PM.');
    await expect(tor(page).locator('text').last()).not.toHaveText('--');
    await expect(page.locator('.hread .val b').first()).not.toHaveText('––');
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await shot(page, 'morning-reading' + (again ? '-again' : ''));
  }
  await answer(waits('failed'));
  await expect(line).toContainText('Apple Health could not be read. Try again.');
  expect((await line.getByRole('button', { name: 'Try again' }).boundingBox()).height).toBeGreaterThanOrEqual(44);
  for (const [width, height] of [[744, 1133], [1133, 744], [1280, 800], [2560, 1440], [390, 844]]) {
    await page.setViewportSize({ width, height });
    const [says, scores] = [await line.boundingBox(), await cell(page).boundingBox()];
    expect(says.y + says.height).toBeLessThanOrEqual(scores.y);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await shot(page, `morning-failed-${width}`);
  }
  await answer(morning(TODAY));
  await expect(line).toHaveCount(0);
});

test('in the morning the cell has the names, the drawings and the bars, and one button to start the workout', async ({ context }) => {
  const { page, asked } = await openToday(context);
  expect(asked).toEqual([TODAY]);
  await expect(title(page)).toHaveText('Today');
  await expect(page.locator('nav').getByRole('button')).toHaveText(['Today', 'Foods', '', 'Train', 'Progress']);
  await expect(cell(page)).toHaveCSS('background-color', NIGHT);
  await expect(cell(page)).toHaveCSS('color', WHITE);
  await expect(cell(page).locator('.ccol')).toHaveText([/^\s*Sleep\s*84\s*7:42 of 8:00$/, /^\s*ATP\s*72$/, /^\s*Load\s*1\.2\s*aim 6–8$/]);
  await expect(cell(page).getByRole('img')).toHaveCount(2); // Sleep and Load, by name: Tor sits in the button to ATP
  await expect(cell(page).getByRole('img', { name: '84', exact: true })).toBeVisible();
  await expect(cell(page).getByRole('img', { name: '1.2' })).toBeVisible();
  await expect(cell(page).locator('.msg, .csub')).toHaveCount(0); // no sentence about the day
  // each name stands over its drawing, and the bars under Sleep and Load are on one line
  for (const column of await cell(page).locator('.ccol').all()) {
    const [name, drawing] = [await column.locator('b').boundingBox(), await column.locator('.cdraw').boundingBox()];
    expect(name.y + name.height).toBeLessThanOrEqual(drawing.y);
  }
  const bars = await cell(page).locator('.dbar').evaluateAll(all => all.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.y), Math.round(r.width)]; }));
  expect(bars).toEqual([[bars[0][0], 92], [bars[0][0], 92]]);
  expect(await filled(page)).toEqual(['Start Kitchen day']);
  // Tor is the ATP score, 96 wide between the two circles, and no other Tor is on the screen
  await expect(tor(page)).toHaveAttribute('data-eyes', 'open');
  await expect(page.locator('.tor')).toHaveCount(1);
  expect((await tor(page).boundingBox()).width).toBeCloseTo(96, 0);
  // My day holds what happened: the button names the planned workout, and Sleep is on the card
  await expect(myday(page)).toHaveText([/Walk\s*7:30 to 8:05 AM\s*3\.4 Load/]);
  await expect(page.locator('#app')).not.toContainText(/kcal left|protein|Breakfast|Not done yet/);
  // six readings as rows of one card, each name with its unit under it, the numbers in one line down. Beside its drawing
  // the last name takes two lines, as in the picture Sergio picked from (docs/design/jan01-health-icons)
  const cells = page.locator('.hrows .hread');
  await expect(cells).toHaveCount(7); // and Body age, last
  await expect(cells.locator('.nm')).toHaveText(['Heart rate variabilityms', 'Resting heart ratebpm', 'Breathing ratea minute', 'Sleep on time%', 'Stepsso far', 'Burn from your watchkcal so\u00a0far', 'Body ageestimate, against real age']);
  const lines = await cells.locator('.nm').evaluateAll(all => all.map(name => {
    const range = document.createRange(); range.selectNodeContents(name.firstChild); return range.getClientRects().length;
  }));
  expect(lines).toEqual([1, 1, 1, 1, 1, 2, 1]);
  const ends = await cells.locator('.val').evaluateAll(all => all.map(v => Math.round(v.getBoundingClientRect().height)));
  expect(Math.max(...ends)).toBeLessThan(32);
  const arrows = await cells.locator('svg.chev').evaluateAll(all => all.map(a => Math.round(a.getBoundingClientRect().right)));
  expect(new Set(arrows).size).toBe(1);
  await expect(page.locator('.tcells h2')).toHaveText('Health today, against usual');
  await expect(cells.locator('.chip [aria-hidden="true"]:not(svg)')).toHaveText(['4', '1', 'Same', '3', '680', '70']);
  await expect(cells.locator('.chip .sr')).toHaveText(['4 above usual', '1 below usual', 'Same as usual', '3 below usual', '680 below usual', '70 above usual']); // VoiceOver
  const fills = await cells.locator('.chip').evaluateAll(all => all.map(c => getComputedStyle(c).backgroundColor));
  expect(fills).toEqual([LIME, LIME, 'rgb(255, 255, 255)', 'rgb(255, 199, 54)', 'rgb(255, 199, 54)', 'rgb(255, 255, 255)']);
  // each chip is one line, as in the picture
  for (const chip of await cells.locator('.chip').all()) expect((await chip.boundingBox()).height).toBeLessThan(30);
  await expect(page.locator('#app .row .nm').last()).toHaveText('Last 7 days');
  for (const b of await page.locator('#app button:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'morning');
});

test('Load has two ink lines a side and its aim on the bar in its colour, and neither without a range', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  const load = cell(page).locator('.ccol').nth(2);
  await expect(load.locator('.bit.load .aim')).toHaveCount(4);
  await expect(load.locator('.bit.load .aim').first()).toHaveCSS('fill', INK);
  // VoiceOver reads the words, and the screen has the short dash under a bar with the aim in Load's colour
  await expect(load.locator(':scope > span')).toHaveText('aim 6–8');
  await expect(load).toHaveAccessibleName('1.2, Load, aim 6 to 8. Open Load');
  await expect(load.locator('.goal')).toHaveCSS('background-color', GRAPE);
  // the bar has the card's light line, and on Night blue the card shows through it
  await expect(load.locator('.dbar')).toHaveCSS('border-top-color', LIGHT_LINE);
  await expect(load.locator('.dbar')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  // the bar runs from 0 to 21, and the mark is the Load so far
  const [track, goal, mark] = await Promise.all(['.dbar', '.goal', '.sofar'].map(part => load.locator(part).boundingBox()));
  const at = v => track.x + 2 + (track.width - 4) * v / 21;
  expect(goal.x).toBeCloseTo(at(6), 0);
  expect(goal.x + goal.width).toBeCloseTo(at(8), 0);
  expect(mark.x + mark.width / 2).toBeCloseTo(at(1.2), 0);
  await phone.answer({ ...morning(TODAY), loadFrom: undefined, loadTo: undefined });
  await expect(load.locator('.aim, .dbar')).toHaveCount(0);
  await expect(load).toHaveText(/Load\s*1\.2$/);
});

test('the ring round what the keyboard is on can be seen on the scores card: light on the dark cards, ink on the light ones', async ({ context }) => {
  const { page } = await openToday(context);
  // each thing in the card that takes focus, as a keyboard reaches it: Sleep, ATP, Load and the button
  const rings = () => cell(page).locator('button').evaluateAll(all => all.map(b => {
    b.focus({ focusVisible: true });
    const s = getComputedStyle(b);
    return b.matches(':focus-visible') && s.outlineStyle === 'solid' && s.outlineWidth === '2px' ? s.outlineColor : 'no ring';
  }));
  for (const [card, ring] of [['night', LIGHT_LINE], ['violet', LIGHT_LINE], ['soft', INK], ['sunshine', INK]]) {
    await page.evaluate(card => { S.settings.cardColour = card; render(); }, card);
    await expect(cell(page)).toHaveAttribute('data-card', card);
    expect(await rings(), card).toEqual(Array(4).fill(ring));
  }
  // outside the card the ring is the app's ink one
  const row = page.locator('.hrows .hread').first();
  expect(await row.evaluate(b => { b.focus({ focusVisible: true }); return getComputedStyle(b).outlineColor; })).toBe(INK);
});

test('the button names the workout and opens it on Train, and after one set it carries the sets done', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await cell(page).getByRole('button', { name: 'Start Kitchen day' }).click();
  await expect(title(page)).toHaveText('Kitchen day');
  await expect(page.locator('nav button[data-t="train"]')).toHaveClass('on');
  await tickSet(page, 'Wobble press', 1);
  await page.evaluate(() => document.querySelector('#toast').classList.remove('on'));
  await tab(page, 'Today');
  await expect(cell(page).getByRole('button', { name: 'Continue Kitchen day, 1 of 5 sets' })).toBeVisible();
  await expect(myday(page)).toHaveCount(1); // the walk
  // the watch's record of it shows, with its Load
  await phone.answer({ ...morning(TODAY), workouts: [...morning(TODAY).workouts, { name: 'Strength training', load: 2.1, sets: 1, fuel: true, start: new Date('2030-01-15T10:00:00').getTime(), end: new Date('2030-01-15T10:10:00').getTime() }] });
  await expect(myday(page).last()).toHaveText(/Kitchen day\s*1 set, 10 minutes\s*2\.1 Load/);
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 844 });
    const button = cell(page).locator('.btn');
    expect(await button.evaluate(b => b.scrollWidth <= b.clientWidth)).toBe(true);
    expect(await sideways(page)).toBeLessThanOrEqual(0);
    await shot(page, `continue-${width}`);
  }
});

test('after training the button opens Foods while food is short, and then there is none', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await train(page);
  await phone.answer({ ...after(TODAY), workouts: [...after(TODAY).workouts, { name: 'Strength training', load: 5.1, sets: 5, fuel: true, start: new Date('2030-01-15T10:00:00').getTime(), end: new Date('2030-01-15T11:10:00').getTime() }] });
  await expect(message(page)).toHaveCount(0);
  await expect(tor(page)).toHaveAttribute('data-eyes', 'happy'); // Load 6.3, aim 6 to 8
  await expect(tor(page).locator('.arms')).toHaveCount(1);
  await expect(myday(page).last()).toHaveText(/Kitchen day\s*5 sets, 70 minutes\s*5\.1 Load/);
  await expect(myday(page).last().locator('.bi')).toHaveCSS('background-color', 'rgb(181, 161, 255)'); // Tor lifting, on lilac
  await expect(myday(page).last().locator('.bi')).toHaveAttribute('data-workout', 'weights');
  expect(await filled(page)).toEqual(['Open Foods']);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'after-training');
  await cell(page).getByRole('button', { name: 'Open Foods' }).click();
  await expect(title(page)).toHaveText('Foods');
  // the day's food is done: only the drawings are left on the cell
  await page.evaluate(k => { S.log[k].complete = true; save(); }, TODAY);
  await tab(page, 'Today');
  await expect(cell(page).locator('.cright, .btn')).toHaveCount(0);
  expect(await filled(page)).toEqual([]);
  await shot(page, 'all-done');
  for (const [width, height] of [[744, 1133], [1133, 744]]) {
    await page.setViewportSize({ width, height });
    const [card, dials] = [await cell(page).boundingBox(), await cell(page).locator('.cdials').boundingBox()];
    expect(dials.x + dials.width / 2).toBeCloseTo(card.x + card.width / 2, 0); // in the middle, with nothing beside them
    await shot(page, `all-done-${width}`);
  }
});

test('on a day that says Rest the button is not lime', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await phone.answer({ ...morning(TODAY), ...DAYS.rest.day });
  await expect(cell(page).getByRole('button', { name: 'Start Kitchen day' })).toHaveCSS('background-color', WHITE);
  expect(await filled(page)).toEqual([]);
  await shot(page, 'rest-day-button');
});

test('with no readings yet, Today stays and says to wear the watch', async ({ context }) => {
  const { page } = await openToday(context, { day: emptyDay });
  await expect(title(page)).toHaveText('Today');
  // the app has saved nothing yet, so its first read is still to come
  await expect(message(page)).toHaveText('Still reading Apple Health.');
  await expect(cell(page).locator('.csub')).toHaveText('It is quicker while mTOR is open.');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'still-reading-today');
  await page.evaluate(() => { window.fuelHealth.last = () => ({ at: Date.now() }); render(); });
  await expect(message(page)).toHaveText('No readings yet.');
  await expect(cell(page).locator('.csub')).toHaveText('Wear your watch to bed and through the day.');
  await expect(cell(page).locator('.bit text')).toHaveText(['--', '--']);
  await expect(cell(page).locator('.aim, .spark, .drop, .arms')).toHaveCount(0); // no lines, and nothing a score would add
  for (const body of await cell(page).locator('.bit .lit, .tor.atp .blob').all()) await expect(body).toHaveCSS('fill', DIM); // the dim body on Night blue
  await expect(tor(page).locator('text').last()).toHaveText('--');
  // one line stands for the six rows, and there are none to edit
  await expect(page.locator('.tcells h2')).toHaveText('Health today');
  await expect(page.locator('.tcells .card')).toHaveText('No readings from Apple Health yet today.');
  await expect(page.locator('.hread')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
  expect(await filled(page)).toEqual(['Start Kitchen day']);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await expect(page.locator('#myday')).toHaveCount(0); // nothing has happened, and the button has the workout
  await shot(page, 'no-readings');
});

test('a day that could not be worked out has no health rows, and Last 7 days stays', async ({ context }) => {
  const { page, answer } = await openToday(context, { day: null });
  await answer({ ok: false, k: TODAY });
  await expect(page.locator('#app .fail')).toContainText('Today could not be worked out.');
  await expect(page.locator('.tcells, .hread')).toHaveCount(0);
  await expect(page.locator('#app .row .nm').last()).toHaveText('Last 7 days');
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'failed');
});

test('with no usual for any row, that is said once under the heading', async ({ context }) => {
  const { page } = await openToday(context, { day: learningDay });
  await expect(page.locator('.tcells h2')).toHaveText('Health today');
  await expect(page.locator('.tcells .hbare')).toHaveText('No usual yet.');
  await expect(page.locator('.hread')).toHaveCount(7); // and Body age
  await expect(page.locator('.hread .chip')).toHaveCount(0);
  // the line stands between the heading and the card, on neither
  const [head, line, card] = await Promise.all(['.hhead', '.hbare', '.hrows'].map(s => page.locator(s).boundingBox()));
  expect(line.y).toBeGreaterThan(head.y + head.height / 2);
  expect(card.y).toBeGreaterThanOrEqual(line.y + line.height);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'no-usual');
});

test('before Apple Health is connected, Today shows how to connect it', async ({ context }) => {
  const { page, asked } = await openToday(context, { health: false, day: null });
  await expect(title(page)).toHaveText('Today');
  await expect(message(page)).toHaveText('Connect Apple Health.');
  await expect(cell(page).locator('.csub')).toHaveText('Today reads your sleep and heart readings from it.');
  await expect(page.locator('.hread')).toHaveCount(0);
  await expect(page.locator('nav button[data-t="today"]')).toBeVisible();
  expect(await filled(page)).toEqual(['Connect Apple Health']);
  expect(asked).toEqual([]);
  await shot(page, 'not-connected');
  // the planned workout still opens from My day, the only way in
  await expect(myday(page)).toHaveText([/Kitchen day\s*Planned, 5 sets\s*Not done yet/]);
  await myday(page).last().click();
  await expect(title(page)).toHaveText('Kitchen day');
  await tab(page, 'Today');
  await page.getByRole('button', { name: 'Connect Apple Health' }).click();
  await expect(title(page)).toHaveText('Apple Health');
});

test('the gear carries the count of things to check, and Settings lists them', async ({ context }) => {
  const { page } = await openToday(context);
  await page.evaluate(k => {
    S.meta.lastBackup = null;
    S.log[addDays(k, -1)] = { entries: [{ id: 'y', slot: 'Lunch', name: 'Test stew', g: 300, kcal: 600, p: 30, c: 40, f: 12 }] };
    save();
    render();
  }, TODAY);
  const gear = page.getByRole('button', { name: GEAR });
  // the targets are still the starting numbers, yesterday is open and there is no backup
  await expect(gear.locator('.badge')).toHaveText('3');
  await expect(gear).toHaveAccessibleName('Settings, 3 things to check');
  await expect(gear.locator('.badge')).toHaveCSS('background-color', 'rgb(255, 199, 54)');
  await expect(page.locator('#app')).not.toContainText(/not logged|No backup/);
  await gear.click();
  await expect(page.locator('#app .alert .at')).toHaveText(['Starting numbers. Set your own.', 'Jan 14 is not marked complete.', 'No backup yet.']);
  await expect(page.locator('#app .btn.pri')).toHaveCount(1);
  await page.locator('#app .alert', { hasText: 'not marked complete' }).getByRole('button', { name: 'Open' }).click();
  await expect(title(page)).toHaveText('Foods');
  await expect(page.locator('#app .foodtop p')).toContainText('Mon, Jan 14');
});

// Every text of the cell is inside it and clear of the others, and there is a gap between Tor, arms and all, and the
// drawings of Sleep and Load. The gap is measured between points along the lines: the box of the tilted bean is wider
// than the bean is.
const uncut = page => cell(page).evaluate(el => {
  const card = el.getBoundingClientRect(), bad = [], box = n => n.getBoundingClientRect();
  const texts = [...el.querySelectorAll('.ccol b, .ccol span, .bit text, .msg, .csub, .btn, .tor text')];
  for (const t of texts) {
    const r = box(t);
    if (r.left < card.left + 2 || r.right > card.right - 2) bad.push(t.textContent + ' leaves the cell');
    if (t.matches('.ccol b, .ccol > span, .msg, .csub, .btn') && t.scrollWidth > t.clientWidth + 1) bad.push(t.textContent + ' is cut');
  }
  const lines = [...el.querySelectorAll('.ccol > span')].map(span => { const words = document.createRange(); words.selectNodeContents(span); return words.getBoundingClientRect(); });
  for (let i = 1; i < lines.length; i++) if (lines[i - 1].right > lines[i].left) bad.push('the second lines touch');
  // points along each shape, where they are on the screen, each with half the width of its line
  const points = shapes => shapes.flatMap(shape => {
    const to = shape.getScreenCTM(), length = shape.getTotalLength(), drawn = getComputedStyle(shape).stroke !== 'none';
    // Tor's line is 2 px at any size. Another is a width in the units of its drawing
    const half = !drawn ? 0 : shape.closest('.tor') ? 1 : parseFloat(getComputedStyle(shape).strokeWidth) * Math.hypot(to.a, to.b) / 2;
    return Array.from({ length: 160 }, (_, i) => ({ ...(p => ({ x: p.x, y: p.y }))(shape.getPointAtLength(length * i / 160).matrixTransform(to)), half }));
  });
  const tor = points([...el.querySelectorAll('.tor.atp > :is(path, circle)')].filter(p => getComputedStyle(p).stroke !== 'none'));
  const [sleep, load] = [...el.querySelectorAll('.bit')].map(svg =>
    points([...svg.querySelectorAll('path.edge, circle.edge, :scope > rect.aim, :scope > path, :scope > circle')]));
  for (const [name, other] of [['Sleep', sleep], ['Load', load]]) {
    let gap = Infinity; // one pair at a time: there are too many to hand Math.min at once
    for (const a of tor) for (const b of other) gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y) - a.half - b.half);
    if (gap < 2) bad.push(`Tor is ${gap.toFixed(1)} px from ${name}`);
  }
  return bad;
});
// the element that has Tor's colour: the lower half of a half full one, else his body
const torColour = page => tor(page).locator('.lit, .blob').first();
const DAYS = {
  go: { eyes: 'open', fill: LIME, says: '72', arms: 'go', day: {} },
  ease: { eyes: 'half', fill: LIME, half: true, says: '48', arms: 'ease', day: { ready: 48, band: 'Ease off', readyDiff: -15, loadFrom: 10.5, loadTo: 12.5 } },
  rest: { eyes: 'down', fill: RED, says: '30', arms: 'rest', day: { ready: 30, band: 'Rest', readyDiff: -33, loadFrom: 0, loadTo: 10.5 } },
  flexed: { eyes: 'happy', fill: LIME, says: '72', arms: 'go', day: { load: 12.6, loadFrom: 11.5, loadTo: 14.5 } },
  easeInside: { eyes: 'happy', fill: LIME, half: true, says: '48', arms: 'ease', day: { ready: 48, band: 'Ease off', load: 11.3, loadFrom: 10.5, loadTo: 12.5 } },
  hundred: { eyes: 'happy', fill: LIME, says: '100', arms: 'go', day: { ready: 100, load: 19.5, loadFrom: 17.5, loadTo: 21 } },
  none: { eyes: 'shut', fill: DIM, says: '--', dashed: true, day: { ready: undefined, band: undefined, readyDiff: undefined, trend: undefined, learning: true, nights: 3, nightsNeeded: 7 } },
};

test('Tor shows the ATP score in every state with the arms of his colour, on a narrow phone and on both iPad sizes', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  for (const [name, { eyes, fill, half, says, arms, dashed, day }] of Object.entries(DAYS)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await phone.answer({ ...morning(TODAY), ...day });
    await expect(tor(page), name).toHaveAttribute('data-eyes', eyes);
    // his colour: all of him, or on Ease off from the middle down, with the pale above
    await expect(torColour(page), name).toHaveCSS('fill', fill);
    await expect(tor(page).locator('.lit'), name).toHaveCount(half ? 1 : 0);
    if (half) await expect(tor(page).locator('g[clip-path] rect').first(), name).toHaveCSS('fill', LIME_PALE);
    await expect(tor(page).locator('.blob'), name).toHaveCSS('stroke', dashed ? 'rgb(140, 132, 184)' : LIGHT_LINE); // the card's line on Night blue
    await expect(tor(page).locator('.blob'), name).toHaveCSS('stroke-width', '2px');
    // his arms: all day, in the pose of his colour, with a fist in his colour. None with no score
    await expect(tor(page).locator('.arms'), name).toHaveCount(arms ? 1 : 0);
    if (arms) {
      await expect(tor(page), name).toHaveAttribute('data-arms', arms);
      await expect(tor(page).locator('.arms'), name).toHaveCSS('stroke', LIGHT_LINE);
      await expect(tor(page).locator('circle[r="4.2"]'), name).toHaveCount(2);
      await expect(tor(page).locator('circle[r="4.2"]').first(), name).toHaveCSS('fill', fill);
    }
    await expect(tor(page).locator('text').last(), name).toHaveText(says);
    await expect(cell(page).locator('.ccol').nth(1).locator('span'), name).toHaveCount(0); // no word: the colour and the eyes say it
    expect(await tor(page).locator('.blob[stroke-dasharray]').count(), name).toBe(dashed ? 1 : 0);
    await shot(page, 'tor-' + name);
    for (const [width, height] of [[320, 568], [360, 780], [375, 667], [390, 844], [430, 932], [744, 1133], [1133, 744]]) {
      await page.setViewportSize({ width, height });
      expect.soft(await uncut(page), `${name} at ${width}`).toEqual([]);
      expect(await sideways(page), `${name} at ${width}`).toBeLessThanOrEqual(0);
    }
  }
});

test('a past day has its own Tor, and it opens that day’s ATP', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await page.getByRole('button', { name: 'Previous day' }).click();
  await phone.answer({ ...morning('2030-01-14'), ...DAYS.rest.day, load: 4.2 });
  await expect(title(page)).toHaveText('Jan 14');
  await expect(tor(page)).toHaveAttribute('data-eyes', 'down');
  await expect(tor(page).locator('text').last()).toHaveText('30');
  await shot(page, 'tor-past');
  await cell(page).getByRole('button', { name: 'ATP 30 percent, Rest, heart rate variability level over 7 nights. Open ATP' }).click();
  await expect(page.locator('.readyhero .tor.atp text')).toHaveText('30');
});

test('the drawings and the rows fit a 375 wide phone', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await page.setViewportSize({ width: 375, height: 812 });
  const long = bodyDay(TODAY, { loadFrom: 11.5, loadTo: 14.5, load: 12.6 });
  await phone.answer(long);
  const dials = await cell(page).locator('.cdraw > svg').evaluateAll(all => all.map(d => { const r = d.getBoundingClientRect(); return [r.left, r.right]; }));
  expect(dials[0][1]).toBeLessThanOrEqual(dials[1][0] + 0.5);
  expect(dials[1][1]).toBeLessThanOrEqual(dials[2][0] + 0.5);
  const lines = await cell(page).locator('.ccol > span').evaluateAll(all => all.map(s => { const r = s.getBoundingClientRect(); return [r.left, r.right]; }));
  const box = await cell(page).boundingBox();
  // the aim words, the letters themselves: clear of the cell's edge and of the dotted line 8.5 px inside it
  const words = await cell(page).locator('.ccol > span').last().evaluate(el => {
    const range = document.createRange(); range.selectNodeContents(el.lastChild);
    const r = range.getBoundingClientRect(); return { right: r.right, lines: range.getClientRects().length };
  });
  expect(words.right).toBeLessThanOrEqual(box.x + box.width - 12);
  expect(words.lines).toBe(1);
  expect(lines[1][1]).toBeLessThanOrEqual(box.x + box.width - 4);
  expect(lines).toHaveLength(2);
  expect(lines[0][1]).toBeLessThanOrEqual(lines[1][0]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

// docs/three-cells.md, "Sleep" and "Load". The aim of the loads is 11.5 to 14.5.
const LOADS = [0, 4.2, 11.4, 12.6, 14.5, 15.4, 20.9, undefined];
const NARROW = [320, 568], IPADS = [[744, 1133], [1133, 744]];
const sized = async (page, [width, height]) => page.setViewportSize({ width, height });

test('the three drawings are 96 wide in a row 104 high, on one line', async ({ context }) => {
  const { page } = await openToday(context);
  const boxes = await cell(page).locator('.cdraw > svg').evaluateAll(all => all.map(x => x.getBoundingClientRect().toJSON()));
  expect(boxes.map(b => Math.round(b.width))).toEqual([96, 96, 96]);
  expect(new Set(boxes.map(b => Math.round(b.y + b.height / 2))).size).toBe(1);
  expect(await cell(page).locator('.cdraw').evaluateAll(all => all.map(x => x.getBoundingClientRect().height))).toEqual([104, 104, 104]);
});

test('Load shows every number, fills under its aim, is its colour inside and red only over it, and nothing is cut', async ({ context }) => {
  test.setTimeout(90_000);
  const phone = await openToday(context);
  const { page } = phone;
  const load = cell(page).locator('.bit.load'), body = load.locator('.lit');
  for (const v of LOADS) {
    for (const aim of [true, false]) {
      await sized(page, [390, 844]);
      await phone.answer({ ...morning(TODAY), load: v, ...(aim ? { loadFrom: 11.5, loadTo: 14.5 } : { loadFrom: undefined, loadTo: undefined }) });
      const at = `Load ${v}, ${aim ? 'aim' : 'no aim'}`, scored = v !== undefined, over = aim && v > 14.5, under = aim && v < 11.5;
      await expect(load.locator('text'), at).toHaveText(scored ? v.toFixed(1) : '--');
      await expect(load.locator('.aim'), at).toHaveCount(aim && scored ? 4 : 0);
      await expect(body, at).toHaveCSS('fill', !scored ? DIM : !aim ? LILAC : over ? RED : GRAPE);
      // under the aim the cell is pale, and has its colour from the foot up to the Load so far
      await expect(body, at).toHaveAttribute('y', under ? (54 - 19.4 * v / 11.5).toFixed(2) : '-10.00');
      await expect(load.locator('rect:not([class])'), at).toHaveCount(under || !scored ? 1 : 0);
      if (under) await expect(load.locator('rect:not([class])'), at).toHaveCSS('fill', GRAPE_PALE);
      // the barbell says it too: collars with no aim, a plate a side, and over the aim one more on a bar that bends, with a sweat drop
      await expect(load.locator('.plate'), at).toHaveCount(over ? 4 : 2);
      await expect(load.locator('.drop'), at).toHaveCount(over ? 1 : 0);
      await expect(load.locator('.edge'), at).toHaveCSS('stroke', scored ? LIGHT_LINE : 'rgb(140, 132, 184)');
      await shot(page, `load-${v ?? 'none'}${aim ? '' : '-no-aim'}`);
      await sized(page, NARROW);
      expect.soft(await uncut(page), `${at}, 320 wide`).toEqual([]);
      expect(await sideways(page), at).toBeLessThanOrEqual(0);
    }
  }
  for (const size of IPADS) {
    await sized(page, size);
    for (const v of [17.3, undefined]) {
      await phone.answer({ ...morning(TODAY), load: v, loadFrom: 11.5, loadTo: 14.5 });
      expect.soft(await uncut(page), `Load ${v} at ${size[0]}`).toEqual([]);
      await shot(page, `load-${v ?? 'none'}-${size[0]}`);
    }
  }
});

test('Sleep shows each score with no % sign, in the colour of its range with the bar under it, and the dim body with none', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  const sleep = cell(page).locator('.bit.sleep'), body = sleep.locator('rect.lit'), bar = cell(page).locator('.ccol').first().locator('.got');
  // good from 67, with two sparks from 75; medium from 34; bad under it
  for (const [score, colour, sparks] of [[100, BLUE, 2], [84, BLUE, 2], [75, BLUE, 2], [74, BLUE, 0], [67, BLUE, 0], [66, BLUE, 0], [48, BLUE, 0], [34, BLUE, 0], [33, RED, 0], [9, RED, 0], [undefined, DIM, 0]]) {
    await sized(page, [390, 844]);
    await phone.answer({ ...morning(TODAY), sleep: score });
    await expect(sleep.locator('text')).toHaveText(score === undefined ? '--' : String(score));
    await expect(body, `Sleep ${score}`).toHaveCSS('fill', colour);
    const half = score >= 34 && score < 67; // pale above, from 23 of the 56 down in blue
    await expect(body, `Sleep ${score}`).toHaveAttribute('y', half ? '23.00' : '-10.00');
    if (half) await expect(sleep.locator('g[clip-path] rect').first(), `Sleep ${score}`).toHaveCSS('fill', BLUE_PALE);
    await expect(sleep.locator('.spark'), `Sleep ${score}`).toHaveCount(sparks);
    await expect(sleep.locator('.cap > *'), `Sleep ${score}: the cap stays`).toHaveCount(3);
    await expect(bar, `Sleep ${score}: the bar`).toHaveCSS('background-color', score === undefined ? BLUE : colour);
    await shot(page, `sleep-${score ?? 'none'}`);
    for (const size of [NARROW, ...IPADS]) {
      await sized(page, size);
      expect.soft(await uncut(page), `Sleep ${score} at ${size[0]}`).toEqual([]);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    }
  }
});

test('the day arrows hold the date, 36 to look at and 44 to tap', async ({ context }) => {
  const { page, answer } = await openToday(context);
  // today: one arrow, before the date, lined up with the title. The gear alone is at the top right
  expect(await dayRow(page)).toEqual({ arrows: [arrow('Previous day', 'left')], corner: [true], left: 0 });
  await page.getByRole('button', { name: 'Previous day' }).click();
  await answer(bodyDay('2030-01-14'));
  expect(await dayRow(page)).toEqual({ arrows: [arrow('Previous day', 'left'), arrow('Next day', 'right')], corner: [true], left: 0 });
  await expect(page.locator('#app .dayrow p')).toHaveText('Yesterday');
  await shot(page, 'a-past-day');
  await tab(page, 'Foods');
  await page.getByRole('button', { name: 'Previous day' }).click();
  expect((await dayRow(page)).arrows).toEqual([arrow('Previous day', 'left'), arrow('Next day', 'right')]);
  expect(await sideways(page)).toBe(0);
});

// docs/today-health.md, "The live number on Today". The clock stands at noon.
const clock = (hour, minute) => new Date(2030, 0, 15, hour, minute).getTime();
const withLive = (live, more) => k => ({ ...morning(k), ...(live && { liveNow: live }), ...more });
const line = page => page.locator('.mornrow');
for (const [what, live, more, says, fill] of [
  ['just worked out', liveNow(TODAY, clock(11, 40)), {}, 'This morning 72', LIME],
  ['at another level than the morning', liveNow(TODAY, clock(11, 40), 39), {}, 'This morning 72, which sets the aim', LIME],
  ['old', liveNow(TODAY, clock(9, 40)), {}, 'From 9:40 AM. This morning 72', DIM],
  ['none yet today', null, { ready: 48, band: 'Ease off' }, null, LIME],
]) {
  test(`Today with a live number ${what} fits 390 and 320 wide`, async ({ context }) => {
    const { page } = await openToday(context, { day: withLive(live, more) });
    await expect(torColour(page)).toHaveCSS('fill', fill);
    await expect(line(page)).toHaveCount(says ? 1 : 0);
    if (says) await expect(line(page)).toHaveText(says);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await sideways(page), `${width} wide`).toBeLessThanOrEqual(0);
      if (says) {
        // inside the card, under the three cells, and readable
        const [card, words, cells] = [await cell(page).boundingBox(), await line(page).boundingBox(), await cell(page).locator('.ccol').first().boundingBox()];
        expect(words.x, `${width} wide`).toBeGreaterThanOrEqual(card.x + 8);
        expect(words.x + words.width).toBeLessThanOrEqual(card.x + card.width - 8);
        expect(words.y).toBeGreaterThanOrEqual(cells.y + cells.height);
        await expect(line(page)).toHaveCSS('font-size', '16px');
        await expect(line(page).locator('.mdot')).toHaveCSS('width', '10px');
      }
      await shot(page, `today-live-${what.replaceAll(' ', '-')}-${width}`);
    }
  });
}

// docs/three-cells.md: the live number changes Tor's shape, and nothing on the screen may move with it
test('nothing moves when the live number makes Tor half full or melts him, and his number stays inside him', async ({ context }) => {
  const { page, answer } = await openToday(context, { day: withLive(liveNow(TODAY, clock(11, 40), 90)) });
  await expect(line(page)).toHaveCount(1);
  const places = () => page.locator('#app .cell :is(.ccol, .cdraw, .mornrow)').evaluateAll(all => all.map(e => { const b = e.getBoundingClientRect(); return [Math.round(b.x), Math.round(b.y), Math.round(b.width)]; }));
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    let was;
    for (const shown of [100, 60, 30, 9, 0]) {
      await answer({ ...morning(TODAY), liveNow: liveNow(TODAY, clock(11, 40), shown) });
      await expect(tor(page).locator('text').last()).toHaveText(String(shown));
      const now = await places();
      if (was) expect(now.map(([x, y, w]) => [x, w, y]).slice(0, 6), `${shown} at ${width}`).toEqual(was.map(([x, y, w]) => [x, w, y]).slice(0, 6));
      was = now;
      // the corners of the number are inside his body
      const inside = await tor(page).evaluate(svg => {
        const n = svg.querySelector('text:last-of-type').getBBox(), body = svg.querySelector('.blob');
        return [n.x, n.x + n.width].every(x => [n.y + n.height * 0.25, n.y + n.height * 0.75].every(y => body.isPointInFill(new DOMPoint(x, y))));
      });
      expect(inside, `${shown} at ${width}`).toBe(true);
      await shot(page, `today-live-shape-${shown}-${width}`);
    }
  }
});

test('the dot beside This morning is half on a medium morning', async ({ context }) => {
  const ease = { ready: 48, band: 'Ease off' };
  const { page } = await openToday(context, { day: withLive(liveNow(TODAY, clock(11, 40), 90), ease) });
  await expect(line(page).locator('.mdot')).toHaveCSS('background-image', `linear-gradient(rgb(255, 255, 255) 50%, ${LIME} 50%)`);
  await expect(line(page)).toHaveText('This morning 48, which sets the aim');
});
