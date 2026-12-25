// Today (docs/today-health.md) in WebKit, as it runs inside the iPhone app: the cell, My day, the readings and the
// count on the gear. The website has no Today. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, setUpPhone, bodyPhone, tab, fill, takeErrors, GEAR } from './phone.mjs';
import { tickSet } from './train-page.mjs';
import { bodyDay, emptyDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const LIME = 'rgb(198, 244, 50)', VIOLET = 'rgb(91, 46, 255)';
// the day of the approved pictures: a walk before breakfast, Load to aim for from 6 to 8
const morning = k => bodyDay(k, {
  load: 1.2, loadFrom: 6, loadTo: 8, tonight: { bed: 22 * 60 + 50, wake: 6 * 60 + 45, base: 455, fromLoad: 10 },
  workouts: [bodyDay(k).workouts[0]],
});
const after = k => ({ ...morning(k), load: 6.3 });

const title = page => page.getByRole('heading', { level: 1 });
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
  await expect(message(page)).toContainText('ATP is 72.');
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
  await expect(message(page)).toHaveText('ATP was 72.');
  await shot(page, 'updating-day-before');
  await answer(morning(TODAY));
  await expect(line).toHaveCount(0);
});

test('in the morning the cell says what fits, with one button to start it', async ({ context }) => {
  const { page, asked } = await openToday(context);
  expect(asked).toEqual([TODAY]);
  await expect(title(page)).toHaveText('Today');
  await expect(page.locator('nav').getByRole('button')).toHaveText(['Today', 'Foods', '', 'Train', 'Progress']);
  await expect(cell(page)).toHaveCSS('background-color', VIOLET);
  await expect(cell(page).locator('.ccol')).toHaveText([/84\s*Sleep\s*7:42 h/, /72\s*ATP\s*Go/, /1\.2\s*Load\s*aim 6 to 8/]);
  await expect(cell(page).getByRole('img')).toHaveCount(2); // Sleep and Load, by name: Tor sits in the button to ATP
  await expect(cell(page).getByRole('img', { name: '84%' })).toBeVisible();
  await expect(cell(page).getByRole('img', { name: '1.2' })).toBeVisible();
  await expect(message(page)).toHaveText('ATP is 72. Kitchen day fits.');
  await expect(cell(page).locator('.csub')).toHaveText('That is 9 above your usual.');
  expect(await filled(page)).toEqual(['Start workout']);
  // Tor is the ATP score, 96 wide between the two circles, and no other Tor is on the screen
  await expect(tor(page)).toHaveAttribute('data-eyes', 'open');
  await expect(page.locator('.tor')).toHaveCount(1);
  expect((await tor(page).boundingBox()).width).toBeCloseTo(96, 0);
  await expect(myday(page)).toHaveText([/Sleep\s*11:05 PM to 6:47 AM\s*7:42 h/, /Walk\s*7:30 to 8:05 AM\s*3\.4 Load/, /Kitchen day\s*Planned, 5 sets\s*Not done yet/]);
  await expect(myday(page).last()).toHaveCSS('border-top-style', 'dashed');
  await expect(myday(page).nth(1)).toHaveCSS('border-top-style', 'solid');
  await expect(page.locator('#app')).not.toContainText(/kcal left|protein|Breakfast/);
  // six readings, two across, then the two rows
  const cells = page.locator('.mc');
  await expect(cells).toHaveCount(6);
  const boxes = await cells.evaluateAll(all => all.map(c => { const r = c.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y)]; }));
  expect(new Set(boxes.map(b => b[0])).size).toBe(2);
  expect(boxes[0][1]).toBe(boxes[1][1]);
  await expect(cells.locator('.chip')).toHaveText(['4 above usual', '1 below usual', 'Same as usual', '3 below usual', '680 below usual', '70 above usual']);
  const fills = await cells.locator('.chip').evaluateAll(all => all.map(c => getComputedStyle(c).backgroundColor));
  expect(fills).toEqual([LIME, LIME, 'rgb(255, 255, 255)', 'rgb(255, 199, 54)', 'rgb(255, 199, 54)', 'rgb(255, 255, 255)']);
  // each chip is one line, as in the picture
  for (const chip of await cells.locator('.chip').all()) expect((await chip.boundingBox()).height).toBeLessThan(30);
  await expect(page.locator('#app .row .nm').last()).toHaveText('How ATP is worked out');
  for (const b of await page.locator('#app button:visible').all()) expect((await b.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'morning');
});

test('today’s aim is lime on the Load drawing, in each look, and there is none without a range', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  const load = cell(page).locator('.ccol').nth(2);
  for (const [look, paint] of [['muscle', 'fill'], ['pulse', 'stroke'], ['bundle', 'stroke']]) {
    await pick(page, look);
    await phone.answer(morning(TODAY));
    await expect(load.locator(`.bit.${look} .aim`).first(), look).toHaveCSS(paint, LIME);
    await phone.answer({ ...morning(TODAY), loadFrom: undefined, loadTo: undefined });
    await expect(load.locator('.aim'), look).toHaveCount(0);
    await expect(load).toHaveText(/1\.2\s*Load$/);
  }
});

test('Start workout opens that day on Train, and after one set it reads Continue workout', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await cell(page).getByRole('button', { name: 'Start workout' }).click();
  await expect(title(page)).toHaveText('Kitchen day');
  await expect(page.locator('nav button[data-t="train"]')).toHaveClass('on');
  await tickSet(page, 'Wobble press', 1);
  await page.evaluate(() => document.querySelector('#toast').classList.remove('on'));
  await tab(page, 'Today');
  await expect(cell(page).getByRole('button', { name: 'Continue workout' })).toBeVisible();
  await expect(myday(page).last()).toHaveText(/Kitchen day\s*1 of 5 sets done\s*Not done yet/);
});

test('after training the cell says where Load is, and its button opens Foods', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await train(page);
  await phone.answer({ ...after(TODAY), workouts: [...after(TODAY).workouts, { name: 'Strength training', load: 5.1, sets: 5, fuel: true, start: new Date('2030-01-15T10:00:00').getTime(), end: new Date('2030-01-15T11:10:00').getTime() }] });
  await expect(message(page)).toHaveText('Kitchen day is done. Load is on aim.');
  await expect(cell(page).locator('.csub')).toHaveText('You have 40 g of protein to go.');
  await expect(tor(page)).toHaveAttribute('data-eyes', 'happy'); // Load 6.3, aim 6 to 8
  await expect(tor(page).locator('.arms')).toHaveCount(1);
  await expect(myday(page).last()).toHaveText(/Kitchen day\s*5 sets, 70 minutes\s*5\.1 Load/);
  await expect(myday(page).last().locator('.bi')).toHaveCSS('background-color', LIME);
  expect(await filled(page)).toEqual(['Open Foods']);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await shot(page, 'after-training');
  await cell(page).getByRole('button', { name: 'Open Foods' }).click();
  await expect(title(page)).toHaveText('Foods');
});

test('from 7 PM, with training and food done, the cell says when to be asleep and has nothing to press', async ({ context }) => {
  const phone = await openToday(context, { at: TODAY + 'T18:59:00', day: null });
  const { page } = phone;
  await train(page);
  await page.evaluate(k => { S.log[k].complete = true; save(); render(); }, TODAY);
  await phone.answer({ ...after(TODAY), load: 6.6 });
  await expect(message(page)).toHaveText('Kitchen day is done. Load is on aim.');
  await page.clock.runFor('02:00'); // the hour passes with the app open
  await expect(message(page)).toHaveText('Asleep by 10:50 gets you 7:45.');
  await expect(cell(page).locator('.csub')).toHaveText('Training and food are done for today.');
  await expect(tor(page)).toHaveAttribute('data-eyes', 'happy'); // the eyes follow the score all day
  await expect(cell(page).getByRole('button', { name: /workout|Foods/ })).toHaveCount(0);
  expect(await filled(page)).toEqual([]);
  await shot(page, 'evening');
});

test('with no readings yet, Today stays and says to wear the watch', async ({ context }) => {
  const { page } = await openToday(context, { day: emptyDay });
  await expect(title(page)).toHaveText('Today');
  await expect(message(page)).toHaveText('No readings yet today.');
  await expect(cell(page).locator('.csub')).toHaveText('Wear your watch to bed and through the day.');
  await expect(cell(page).locator('.bit text')).toHaveText(['--', '--']);
  await expect(cell(page).locator('.aim, .bit:not(.sleep) .lit')).toHaveCount(0); // no lime, and nothing lit
  await expect(cell(page).locator('.bit.sleep .lit')).toHaveAttribute('width', '0.00');
  await expect(tor(page).locator('text').last()).toHaveText('--');
  await expect(page.locator('.mc p b')).toHaveText(Array(6).fill('––'));
  await expect(page.locator('.mc .chip')).toHaveCount(0);
  expect(await filled(page)).toEqual(['Start workout']);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
  await expect(myday(page)).toHaveText([/Kitchen day\s*Planned, 5 sets\s*Not done yet/]);
  await shot(page, 'no-readings');
});

test('before Apple Health is connected, Today shows how to connect it', async ({ context }) => {
  const { page, asked } = await openToday(context, { health: false, day: null });
  await expect(title(page)).toHaveText('Today');
  await expect(message(page)).toHaveText('Connect Apple Health.');
  await expect(cell(page).locator('.csub')).toHaveText('Today reads your sleep and heart readings from it.');
  await expect(page.locator('.mc')).toHaveCount(0);
  await expect(page.locator('nav button[data-t="today"]')).toBeVisible();
  expect(await filled(page)).toEqual(['Connect Apple Health']);
  expect(asked).toEqual([]);
  await shot(page, 'not-connected');
  // the planned workout still opens from My day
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
  // yesterday is open and there is no backup
  await expect(gear.locator('.badge')).toHaveText('2');
  await expect(gear).toHaveAccessibleName('Settings, 2 things to check');
  await expect(gear.locator('.badge')).toHaveCSS('background-color', 'rgb(255, 199, 54)');
  await expect(page.locator('#app')).not.toContainText(/not logged|No backup/);
  await gear.click();
  await expect(page.locator('#app .alert .at')).toHaveText(['Jan 14 is not marked complete.', 'No backup yet.']);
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
  const texts = [...el.querySelectorAll('.ccol b, .ccol span, .bit text, .msg span, .csub, .btn, .tor text')];
  for (const t of texts) {
    const r = box(t);
    if (r.left < card.left + 2 || r.right > card.right - 2) bad.push(t.textContent + ' leaves the cell');
    if (t.matches('.ccol b, .ccol span, .msg span, .csub, .btn') && t.scrollWidth > t.clientWidth + 1) bad.push(t.textContent + ' is cut');
  }
  const lines = [...el.querySelectorAll('.ccol > span')].map(box);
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
// The Load look, as a pick in Settings leaves it.
const pick = (page, choice) => page.evaluate(choice => { S.settings.loadLook = { choice, at: 1 }; save(); render(); }, choice);
const DAYS = {
  go: { eyes: 'open', fill: LIME, says: '72', word: 'Go', day: {} },
  ease: { eyes: 'half', fill: SUN, says: '48', word: 'Ease off', day: { ready: 48, band: 'Ease off', readyDiff: -15, loadFrom: 10.5, loadTo: 12.5 } },
  rest: { eyes: 'shut', fill: CORAL, says: '30', word: 'Rest', day: { ready: 30, band: 'Rest', readyDiff: -33, loadFrom: 0, loadTo: 10.5 } },
  flexed: { eyes: 'happy', fill: LIME, says: '72', word: 'Go', arms: 1, day: { load: 12.6, loadFrom: 11.5, loadTo: 14.5 } },
  hundred: { eyes: 'happy', fill: LIME, says: '100', word: 'Go', arms: 1, day: { ready: 100, load: 19.5, loadFrom: 17.5, loadTo: 21 } },
  none: { eyes: 'shut', fill: WHITE, says: '--', word: 'Learning', dashed: true, day: { ready: undefined, band: undefined, readyDiff: undefined, trend: undefined, learning: true, nights: 3, nightsNeeded: 7 } },
};

test('Tor shows the ATP score in every state, on a narrow phone and on both iPad sizes', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  for (const [name, { eyes, fill, says, word, arms = 0, dashed, day }] of Object.entries(DAYS)) {
    await page.setViewportSize({ width: 390, height: 844 });
    await phone.answer({ ...morning(TODAY), ...day });
    await expect(tor(page), name).toHaveAttribute('data-eyes', eyes);
    await expect(tor(page).locator('.blob'), name).toHaveCSS('fill', fill);
    await expect(tor(page).locator('.blob'), name).toHaveCSS('stroke', INK);
    await expect(tor(page).locator('.blob'), name).toHaveCSS('stroke-width', '2px');
    await expect(tor(page).locator('.arms'), name).toHaveCount(arms);
    await expect(tor(page).locator('text').last(), name).toHaveText(says);
    await expect(cell(page).locator('.ccol').nth(1).locator('span').last(), name).toHaveText(word);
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
  await expect(tor(page)).toHaveAttribute('data-eyes', 'shut');
  await expect(tor(page).locator('text').last()).toHaveText('30');
  await shot(page, 'tor-past');
  await cell(page).getByRole('button', { name: 'ATP 30 percent, Rest, heart rate variability level over 7 nights. Open ATP' }).click();
  await expect(page.locator('.readyhero .tor.atp text')).toHaveText('30');
});

test('the drawings and the cells fit a 375 wide phone', async ({ context }) => {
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
  expect(lines[2][1]).toBeLessThanOrEqual(box.x + box.width - 4);
  expect(lines[1][1]).toBeLessThanOrEqual(lines[2][0]);
  expect(await sideways(page)).toBeLessThanOrEqual(0);
});

// docs/today-health.md, "Sleep is a mitochondrion" and "Load has three looks". The aim of the loads is 11.5 to 14.5.
const LOADS = [0, 2.4, 4.2, 9.8, 12.6, 17.3, undefined];
const NARROW = [320, 568], IPADS = [[744, 1133], [1133, 744]];
const sized = async (page, [width, height]) => page.setViewportSize({ width, height });

test('the three drawings are 96 wide in a row 104 high, on one line', async ({ context }) => {
  const { page } = await openToday(context);
  const boxes = await cell(page).locator('.cdraw > svg').evaluateAll(all => all.map(x => x.getBoundingClientRect().toJSON()));
  expect(boxes.map(b => Math.round(b.width))).toEqual([96, 96, 96]);
  expect(new Set(boxes.map(b => Math.round(b.y + b.height / 2))).size).toBe(1);
  expect(await cell(page).locator('.cdraw').evaluateAll(all => all.map(x => x.getBoundingClientRect().height))).toEqual([104, 104, 104]);
});

for (const look of ['muscle', 'pulse', 'bundle']) {
  test(`the ${look} look shows every Load, with and without an aim, and nothing is cut`, async ({ context }) => {
    test.setTimeout(90_000);
    const phone = await openToday(context);
    const { page } = phone;
    await pick(page, look);
    const drawing = cell(page).locator(`.bit.${look}`);
    for (const load of LOADS) {
      for (const aim of [true, false]) {
        await sized(page, [390, 844]);
        await phone.answer({ ...morning(TODAY), load, ...(aim ? { loadFrom: 11.5, loadTo: 14.5 } : { loadFrom: undefined, loadTo: undefined }) });
        const at = `Load ${load}, ${aim ? 'aim' : 'no aim'}`;
        await expect(drawing.locator('text'), at).toHaveText(load === undefined ? '--' : load.toFixed(1));
        if (!aim || load === undefined) await expect(drawing.locator('.aim'), at).toHaveCount(0);
        if (load === undefined || load === 0) await expect(drawing.locator('.lit'), at).toHaveCount(0);
        await shot(page, `${look}-${load ?? 'none'}${aim ? '' : '-no-aim'}`);
        await sized(page, NARROW);
        expect.soft(await uncut(page), `${at}, 320 wide`).toEqual([]);
        expect(await sideways(page), at).toBeLessThanOrEqual(0);
      }
    }
    for (const size of IPADS) {
      await sized(page, size);
      for (const load of [17.3, undefined]) {
        await phone.answer({ ...morning(TODAY), load, loadFrom: 11.5, loadTo: 14.5 });
        expect.soft(await uncut(page), `Load ${load} at ${size[0]}`).toEqual([]);
        await shot(page, `${look}-${load ?? 'none'}-${size[0]}`);
      }
    }
  });
}

test('Sleep shows each score with no % sign, lit from the left to that part, and nothing with none', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  const sleep = cell(page).locator('.bit.sleep'), lit = sleep.locator('rect.lit');
  for (const score of [48, 84, 100, undefined]) {
    await sized(page, [390, 844]);
    await phone.answer({ ...morning(TODAY), sleep: score });
    await expect(sleep.locator('text')).toHaveText(score === undefined ? '--' : String(score));
    await expect(lit).toHaveAttribute('width', (53 * (score ?? 0) / 100).toFixed(2));
    await expect(lit).toHaveCSS('fill', 'rgb(255, 155, 221)');
    await shot(page, `sleep-${score ?? 'none'}`);
    for (const size of [NARROW, ...IPADS]) {
      await sized(page, size);
      expect.soft(await uncut(page), `Sleep ${score} at ${size[0]}`).toEqual([]);
      expect(await sideways(page)).toBeLessThanOrEqual(0);
    }
  }
});

test('Load look is picked in Settings, stays after a reload, and counts on Today', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await tab(page, 'Settings');
  const row = page.locator('#app button.row', { hasText: 'Load look' });
  await expect(row).toHaveText(/Load look\s*Change every day/);
  await shot(page, 'settings');
  await row.click();
  await expect(title(page)).toHaveText('Load look');
  const choices = page.getByRole('radiogroup', { name: 'Load look' }).getByRole('radio');
  await expect(choices).toHaveText([/Change every day\s*Muscle, pulse, bundle, in turn/, /The muscle\s*A striped fibre that fills up/,
    /The pulse\s*A beat for about 5 points/, /The bundle\s*19 fibres that light up/].map(x => new RegExp(x.source)));
  await expect(choices.nth(0)).toHaveAttribute('aria-checked', 'true');
  await shot(page, 'load-look');
  for (const size of [NARROW, ...IPADS, [390, 844]]) {
    await sized(page, size);
    expect(await sideways(page), `the page at ${size[0]}`).toBeLessThanOrEqual(0);
    for (const choice of await choices.all()) {
      const [b, name] = [await choice.boundingBox(), await choice.locator('.nm').boundingBox()];
      expect(b.height).toBeGreaterThanOrEqual(44);
      expect(name.x + name.width).toBeLessThanOrEqual(b.x + b.width);
    }
    await shot(page, `load-look-${size[0]}`);
  }

  await choices.filter({ hasText: 'The bundle' }).click();
  await expect(choices.nth(3)).toHaveAttribute('aria-checked', 'true');
  await expect(choices.nth(3).locator('.lpick')).toHaveCSS('background-color', LIME);
  await shot(page, 'load-look-bundle');
  await page.reload();
  // the made-up iPhone cannot be asked anything while a page goes away. The app never reloads its page
  expect(takeErrors().filter(e => !e.includes('not allowed while unloading'))).toEqual([]);
  await phone.answer(morning(TODAY));
  await expect(cell(page).locator('.bit.bundle')).toBeVisible();
  await tab(page, 'Settings');
  await expect(row).toHaveText(/Load look\s*The bundle/);
  await page.getByRole('button', { name: /^‹ Today/ }).click();
  await expect(title(page)).toHaveText('Today');
});

test('at midnight the look of the day changes, and an earlier day shows today’s', async ({ context }) => {
  const phone = await openToday(context, { at: TODAY + 'T23:59:00' });
  const { page } = phone;
  await expect(cell(page).locator('.bit.bundle')).toBeVisible(); // Jan 15, 2030
  await page.clock.runFor('02:00');
  await phone.answer(morning('2030-01-16'));
  await expect(cell(page).locator('.bit.muscle')).toBeVisible();
  await page.getByRole('button', { name: 'Previous day' }).click();
  await phone.answer(morning(TODAY));
  await expect(title(page)).toHaveText('Jan 15');
  await expect(cell(page).locator('.bit.muscle')).toBeVisible();
});
