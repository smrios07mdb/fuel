// The page behind each health tile (docs/today-pages.md, build task 3) in WebKit, as the iPhone app runs it: every
// reading, every empty state, and the number and chip of the tile. All data here is made up.
import { test, expect, bodyPhone } from './phone.mjs';
import { bodyDay, bodyReading, byClock } from './made-up-body.mjs';

const TODAY = '2030-01-15';
// id of the tile: the page's name, its number with the unit, and the titles of its cards after the first one
const PAGES = {
  hrv: ['Heart rate variability', '62 ms', ['Inside your normal range.', 'Back above your usual after a low of 46 ms on Saturday.', 'Nothing to fix. A hard session fits today.']],
  resting: ['Resting heart rate', '51 bpm', ['Inside your normal range.', 'Back down to 51 bpm after a high of 57 on Saturday.', 'Nothing to fix.']],
  breathing: ['Breathing rate', '14.1 breaths a minute', ['Inside your normal range.', 'Level all week, between 14.0 and 14.4.', 'Nothing to do.']],
  onTime: ['Sleep on time', '78 %', ['Inside your normal range.', 'Furthest off on Friday, at 58%.', 'Be asleep by 10:50 PM tonight.']],
  steps: ['Steps', '8,420 steps so far', ['680 steps behind a usual day at 2:10 PM.', 'Under your usual on 3 of the last 6 days.', 'A short walk gets you back to a usual day.']],
  burn: ['Burn', '2,710 kcal so far', ['70 kcal ahead of a usual day at 2:10 PM.', 'Highest on Friday, at 3,050 kcal.', 'Nothing to do here.']],
  wrist: ['Wrist temperature', '34.6 °C', ['Close to your usual.', 'Level all week, between 34.4 and 34.7 °C.', 'Nothing to do.']],
  vo2max: ['VO2 max', '46.2 ml/kg/min', ['Your usual is 45.8.', 'Up 1.6 since August.', 'Nothing to do today.']],
  weight: ['Weight', '179.9 lb', ['Your usual is 180.8 lb.', 'Progress already draws your weight.', 'Nothing to do.']],
};
// what a card or a chart is not given when there is nothing to make it of
const NOTHING = { clock: undefined, week: undefined, month: undefined, half: undefined, low: undefined, high: undefined, full: undefined, rest: undefined, moving: undefined, last7: undefined, last30: undefined };

const title = page => page.getByRole('heading', { level: 1 });
const first = page => page.locator('.rnow');
const number = async locator => (await locator.locator('p b').first().textContent()).trim();
const chipOf = locator => locator.locator('.chip').evaluateAll(all => all.map(c => [c.className, c.textContent.trim(), c.querySelector('path')?.getAttribute('d') || '']));
const headings = page => page.locator('#app .bcard h2').allTextContents();
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// Words of a chart that run off it or lie on each other or on the dot. The dot of a whole day ends at midnight, so it
// is held inside the card, not the chart.
const clashes = chart => chart.locator('svg').evaluate(svg => {
  const inside = svg.getBoundingClientRect(), card = svg.closest('.card').getBoundingClientRect(), found = [];
  const boxes = [...svg.querySelectorAll('text, circle.dot')].map(el => [el.textContent || 'the dot', el.getBoundingClientRect()]);
  for (const [i, [name, a]] of boxes.entries()) {
    const frame = name === 'the dot' ? card : inside;
    if (a.left < frame.left - 1 || a.right > frame.right + 1 || a.top < frame.top - 1) found.push(`${name} runs off`);
    for (const [other, b] of boxes.slice(i + 1)) {
      if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) found.push(`${name} on ${other}`);
    }
  }
  return found;
});
const shot = (page, name) => page.screenshot({ path: test.info().outputPath(name + '.png'), fullPage: true });
// Text under 16 that is not a unit or a chip, and buttons under 44.
const small = page => page.evaluate(() => {
  const found = [], walk = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const el = node.parentElement;
    if (!node.textContent.trim() || el.closest('.u,.chip,.sr,.tip')) continue;
    const svg = el.closest('svg');
    const size = parseFloat(getComputedStyle(el).fontSize) * (svg ? svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : 1);
    if (size < 15.9) found.push(`${size.toFixed(1)} ${node.textContent.trim()}`);
  }
  for (const b of document.querySelectorAll('#app button')) {
    const r = b.getBoundingClientRect();
    if (r.width && Math.min(r.width, r.height) < 44) found.push(`button ${r.width}x${r.height} ${b.textContent.trim()}`);
  }
  return found;
});

async function openToday(context, day = bodyDay(TODAY)) {
  await context.addInitScript(rows => localStorage.setItem('fuel.body.rows', JSON.stringify(rows)), Object.keys(PAGES));
  const phone = await bodyPhone(context);
  await phone.page.evaluate(() => { S.weights[today()] = 81.6; S.weights[addDays(today(), -3)] = 82; render(); });
  await phone.answer(day);
  await phone.page.evaluate(() => document.fonts.ready);
  return phone;
}
// Taps a tile and answers its page, as the app would.
async function open(phone, id, day = bodyDay(TODAY), more) {
  await phone.page.locator(`.mc[data-id="${id}"]`).click();
  await expect.poll(() => phone.readings.at(-1)).toBe(`${id} ${day.k}`);
  await phone.answerReading(bodyReading(day.k, id, day, more));
}
const back = page => page.locator('#app .pagetop [data-back]').click();
const changed = (id, to, more) => bodyDay(TODAY, { ...more, numbers: bodyDay(TODAY).numbers.map(n => (n.id === id ? to(n) : n)) });
const noValue = (id, more) => changed(id, ({ usual }) => ({ id, ...(usual != null && { usual }) }), more);

for (const [id, [name, says, cards]] of Object.entries(PAGES)) {
  test(`the ${name} page: its tile's number and chip, and its cards`, async ({ context }) => {
    const phone = await openToday(context);
    const { page } = phone;
    const tile = page.locator(`.mc[data-id="${id}"]`);
    const [tileNumber, tileChip] = [await number(tile), await chipOf(tile)];
    expect(tileChip).toHaveLength(1);
    await open(phone, id);
    await expect(title(page)).toHaveText(name);
    expect(await page.locator('h1').count()).toBe(1);
    expect(await number(first(page))).toBe(tileNumber);
    expect(await chipOf(first(page))).toEqual(tileChip);
    await expect(first(page).locator('.pnum p')).toHaveText(says);
    expect(await headings(page)).toEqual(cards);
    await expect(page.locator('#app .btn.pri')).toHaveCount(0); // no lime button
    expect(await small(page)).toEqual([]);
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      expect(await sideways(page), `${width} wide`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await shot(page, id);
  });
}

test('Hours of sleep opens the Sleep page', async ({ context }) => {
  await context.addInitScript(() => localStorage.setItem('fuel.body.rows', '["asleep"]'));
  const phone = await bodyPhone(context);
  await phone.answer(bodyDay(TODAY));
  await phone.page.locator('.mc').click();
  await expect(title(phone.page)).toHaveText('Sleep');
  expect(phone.readings).toEqual([]);
});

test('a reading of a night: the range bar, the chart, and Month and 6 months with a finger on them', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await open(phone, 'hrv');
  await expect(page.locator('.rbar .mk')).toHaveCount(2);
  await expect(page.locator('.rchart circle.dot')).toHaveCount(7);
  await expect(page.locator('.rchart .band')).toHaveCSS('stroke', 'none');
  await expect(page.locator('.rchart text.v')).toHaveText(['58', '56', '50', '46', '55', '61', '62']);
  for (const [span, dots, name] of [['Month', 30, 'month'], ['6 months', 26, 'half']]) {
    await page.getByRole('button', { name: span, exact: true }).click();
    await expect(page.locator('.rchart circle.dot')).toHaveCount(dots);
    await expect(page.locator('.rchart text.v')).toHaveCount(2); // the lowest and the last
    expect(await small(page)).toEqual([]);
    const chart = page.locator('#readingchart svg');
    await chart.scrollIntoViewIfNeeded();
    const box = await chart.boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('#readingchart .tip')).toContainText(' ms');
    await shot(page, 'hrv-' + name);
  }
});

test('steps and burn are bars, with today so far dashed', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await open(phone, 'steps');
  await expect(page.locator('.rchart rect.bar')).toHaveCount(7);
  await expect(page.locator('.rchart rect.sofar')).toHaveCount(1);
  await expect(page.locator('.rchart text.v')).toHaveText(['11.6k', '12.3k', '11.8k', '6.2k', '7.9k', '10.4k', '8.4k']);
  await page.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(page.locator('.rchart rect.bar')).toHaveCount(30);
  await expect(page.locator('.rchart text.v')).toHaveText(['12.3k']); // the highest
});

test('steps and burn through the day: today against a usual day, by the clock', async ({ context }) => {
  const day = changed('burn', () => ({ id: 'burn', value: 1640, usual: 1570, diff: 70 }));
  const phone = await openToday(context, day);
  const { page } = phone;
  const chart = page.locator('.dchart'), note = page.locator('.bcard').nth(1).locator('.note');
  for (const [id, now, usual, range, said] of [
    ['steps', '8,420 now', 'usual day, 11,200', 'Half of your last 30 days ended between 9,300 and 12,600.', 'Steps are in none of the three scores.'],
    ['burn', '1,640 now', 'usual day, 2,640', 'Half of your last 30 days ended between 2,480 and 2,820.', 'Your kcal target on Foods uses its own, corrected figure'],
  ]) {
    await open(phone, id, day);
    await expect(chart.locator('polyline')).toHaveCount(2);
    await expect(chart.locator('.usual')).toHaveCount(1);
    await expect(chart.locator('circle.dot')).toHaveCount(1);
    await expect(chart.locator('text.b')).toHaveText(now);
    await expect(chart.locator('text.m')).toHaveText([usual, '6 AM', '12 PM', '6 PM', '12 AM']);
    // no sentence that the chart already says
    await expect(note).toHaveText(range);
    await expect(page.locator('#app')).toContainText(said);
    await expect(page.locator('#app')).not.toContainText('A usual full day');
    // only hourly totals are kept: no steps of one walk, and no kcal of a workout done in mTOR
    await expect(page.locator('#app')).not.toContainText(/walk in|Walk, |Strength|Push day/i);
    // every word stays inside the card, and no two sit on each other
    for (const width of [390, 360]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => render());
      expect(await clashes(chart), `${id} ${width} wide`).toEqual([]);
      expect(await sideways(page), `${id} ${width} wide`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await small(page)).toEqual([]);
    await back(page);
  }
});

test('a past day is drawn whole, with its number at midnight', async ({ context }) => {
  const day = bodyDay('2030-01-14', { numbers: bodyDay(TODAY).numbers.map(n => (n.id === 'steps' ? { id: 'steps', value: 10400, usual: 11200, diff: -800, tone: 'look' } : n)) });
  const phone = await openToday(context);
  const { page } = phone;
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect.poll(() => phone.asked.at(-1)).toBe(day.k);
  await phone.answer(day);
  const hours = [0, 0, 0, 0, 0, 0, 0, 400, 2600, 4300, 5200, 5900, 6800, 7400, 7900, 8500, 9000, 9500, 9900, 10100, 10300, 10400, 10400, 10400];
  const line = [...hours.map((value, h) => ({ at: h * 60, value })), { at: 1440, value: 10400 }];
  await open(phone, 'steps', day, { clock: { ...byClock('steps', day.numbers.find(n => n.id === 'steps'), 1440), line } });
  expect((await headings(page))[0]).toBe('The day ended 800 steps behind a usual one.');
  const chart = page.locator('.dchart');
  await expect(chart.locator('text.b')).toHaveText('10,400');
  const [dot, right] = await Promise.all([chart.locator('circle.dot').evaluate(c => +c.getAttribute('cx')), chart.locator('svg').evaluate(s => s.viewBox.baseVal.width)]);
  expect(dot).toBe(right);
  await expect(page.locator('.bcard').nth(1).locator('.note')).toHaveText('Half of the 30 days before ended between 9,300 and 12,600.');
  await expect(page.locator('#app')).toContainText('Steps are in none of the three scores.');
  expect(await clashes(chart)).toEqual([]);
  // the end of today's line is where the usual day's words are, so they are under the chart
  await expect(chart.locator('text.m', { hasText: 'usual day' })).toHaveCount(0);
  await expect(page.locator('.dchart + .legend')).toHaveText('usual day, 11,200');
  await shot(page, 'past-steps');
});

test('too few days: today’s line, no usual one, and how many days are in', async ({ context }) => {
  const day = bodyDay(TODAY, { numbers: bodyDay(TODAY).numbers.map(({ id, value }) => ({ id, value })) });
  const phone = await openToday(context, day);
  const { page } = phone;
  for (const [id, said] of [['steps', 'Steps are in none of the three scores.'], ['burn', 'Your kcal target on Foods uses its own']]) {
    await open(phone, id, day, { ...NOTHING, nights: 3, nightsNeeded: 7, clock: byClock(id, day.numbers.find(n => n.id === id)) });
    expect((await headings(page))[0]).toBe('Learning your usual. 3 of 7 earlier days are in.');
    await expect(page.locator('.dchart polyline')).toHaveCount(1);
    await expect(page.locator('.dchart .usual')).toHaveCount(0);
    await expect(page.locator('#app')).not.toContainText(/usual day/);
    await expect(page.locator('#app')).toContainText(said);
    if (id === 'steps') await shot(page, 'learning-steps');
    await back(page);
  }
});

test('before 7 AM the line starts at midnight', async ({ context }) => {
  const day = changed('steps', () => ({ id: 'steps', value: 90, usual: 120, diff: -30, tone: 'look' }));
  const phone = await openToday(context, day);
  await open(phone, 'steps', day, { clock: { upTo: 380, line: [0, 0, 0, 0, 0, 0, 20].map((value, h) => ({ at: h * 60, value })).concat({ at: 380, value: 90 }), usual: byClock('steps', day.numbers[3]).usual } });
  const chart = phone.page.locator('.dchart');
  await expect(chart.locator('text.m')).toHaveText(['usual day, 11,200', '12 AM', '6 AM', '12 PM', '6 PM', '12 AM']);
  expect((await headings(phone.page))[0]).toBe('30 steps behind a usual day at 6:20 AM.');
  expect(await clashes(chart)).toEqual([]);
});

test('a day with no night: two dashes, why, the usual and the days before, and what to do', async ({ context }) => {
  const day = noValue('hrv', { asleep: undefined, ready: undefined, band: undefined });
  const phone = await openToday(context, day);
  const { page } = phone;
  await expect(page.locator('.mc[data-id="hrv"] p b')).toHaveText('––');
  await open(phone, 'hrv', day);
  await expect(first(page)).toContainText('No heart rate variability last night.');
  await expect(first(page).locator('.chip')).toHaveCount(0);
  expect(await headings(page)).toEqual(['Your usual is 58 ms.', 'No reading today. The six days before are below.', 'Wear your watch tonight.']);
  await expect(page.locator('.rbar .mk')).toHaveCount(1); // the usual alone
  await expect(page.locator('.rchart circle.dot')).toHaveCount(6);
  await expect(page.locator('.rchart text', { hasText: '––' })).toHaveCount(1);
  expect(await small(page)).toEqual([]);
  await shot(page, 'empty-hrv');
});

for (const [id, words, title] of [['steps', 'No steps yet today.', 'A usual day has 9,100 steps by 2:10 PM.'], ['burn', 'No burn yet today.', 'A usual day has 2,640 kcal by 2:10 PM.']]) {
  test(`${id} with nothing yet today`, async ({ context }) => {
    const day = noValue(id);
    const phone = await openToday(context, day);
    await open(phone, id, day, { rest: undefined, moving: undefined });
    expect((await headings(phone.page))[0]).toBe(title);
    await expect(phone.page.locator('.dchart polyline')).toHaveCount(1); // the usual day alone
    await expect(first(phone.page)).toContainText(words);
    await expect(phone.page.locator('.rchart rect.bar')).toHaveCount(6);
    expect((await headings(phone.page)).at(-1)).toBe('Wear your watch through the day.');
    await shot(phone.page, 'empty-' + id);
  });
}

test('no weigh-in: log one from the page, and the page shows it', async ({ context }) => {
  const day = noValue('weight');
  const phone = await openToday(context, day);
  const { page } = phone;
  await page.evaluate(() => { delete S.weights[today()]; render(); });
  await open(phone, 'weight', day);
  await expect(first(page)).toContainText('No weigh-in today.');
  await shot(page, 'empty-weight');
  const asked = phone.asked.length;
  await page.getByRole('button', { name: 'Log weight' }).click();
  await page.locator('#wv').fill('179.4');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect.poll(() => phone.asked.length).toBeGreaterThan(asked); // Today's numbers are asked for again
  await phone.answer(bodyDay(TODAY));
  await expect(first(page).locator('.pnum p')).toHaveText('179.9 lb');
});

test('with too few nights, the second card says how many are in', async ({ context }) => {
  const day = bodyDay(TODAY, { numbers: bodyDay(TODAY).numbers.map(({ id, value }) => ({ id, value })) });
  const phone = await openToday(context, day);
  const { page } = phone;
  const marks = [null, null, null, null, 55, 61, 62].map((value, i) => ({ k: `2030-01-${String(9 + i).padStart(2, '0')}`, value }));
  await open(phone, 'hrv', day, { ...NOTHING, nights: 3, nightsNeeded: 7, week: { marks, title: 'Three nights so far.' }, month: { marks, title: '' }, half: { marks: [], title: '' } });
  await expect(first(page).locator('.chip')).toHaveText('No usual yet');
  expect(await headings(page)).toEqual(['Learning your usual. 3 of 7 earlier nights are in.', 'Three nights so far.']);
  await expect(page.locator('.seg, .rbar, .rchart .band')).toHaveCount(0);
  await expect(page.locator('.rchart circle.dot')).toHaveCount(3);
  await shot(page, 'learning');
});

test('with no reading on any day, the page is its first card', async ({ context }) => {
  const never = bodyDay(TODAY, { numbers: bodyDay(TODAY).numbers.map(({ id }) => ({ id })) });
  const phone = await openToday(context, never);
  const { page } = phone;
  await page.evaluate(() => { S.weights = {}; render(); });
  for (const [id, words] of [['wrist', 'Wear your watch to bed.'], ['vo2max', 'No VO2 max yet.'], ['weight', 'No weigh-in yet.'], ['steps', 'Wear your watch through the day.']]) {
    await open(phone, id, never, { ...NOTHING, count: undefined, before: undefined });
    await expect(first(page), id).toContainText(words);
    await expect(page.locator('#app .bcard'), id).toHaveCount(1);
    await shot(page, 'nothing-' + id);
    await back(page);
  }
});

test('the notice of a wrist temperature or breathing rate opens that page', async ({ context }) => {
  const day = bodyDay(TODAY, { warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: 1.4 }] });
  const phone = await openToday(context, day);
  const { page } = phone;
  for (const [id, name] of [['wrist', 'Wrist temperature'], ['breathing', 'Breathing rate']]) {
    await page.locator(`button.alert[data-id="${id}"]`).click();
    await expect.poll(() => phone.readings.at(-1)).toBe(`${id} ${TODAY}`);
    await phone.answerReading(bodyReading(TODAY, id, day));
    await expect(title(page)).toHaveText(name);
    await expect(page.locator('.rchart')).toBeVisible();
    await back(page);
  }
});

test('the rows of a page lead on, and back returns to the same place on it', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  const place = () => page.evaluate(() => Math.round(scrollY));
  for (const [id, row, to] of [['hrv', 'How ATP uses this reading', 'ATP'], ['onTime', 'Open Sleep', 'Sleep'], ['steps', 'Open Load', 'Load']]) {
    await page.locator(`.mc[data-id="${id}"]`).evaluate(el => el.scrollIntoView({ block: 'center' }));
    const onToday = await place();
    await open(phone, id);
    const link = page.getByRole('button', { name: row });
    await link.scrollIntoViewIfNeeded();
    const at = await place(), name = await title(page).textContent();
    await link.click();
    await expect(title(page)).toHaveText(to);
    expect(await place()).toBe(0);
    await page.getByRole('button', { name: `Back to ${name}` }).click();
    await expect(title(page)).toHaveText(name);
    expect(await place(), row).toBe(at);
    await back(page);
    await expect(page.locator('.cell')).toBeVisible();
    expect(await place(), row).toBe(onToday);
  }
  await open(phone, 'weight');
  await page.getByRole('button', { name: 'Weight chart' }).click();
  await expect(title(page)).toHaveText('Weight');
  await expect(page.locator('nav button[data-t="progress"]')).toHaveClass('on');
  await page.locator('nav button[data-t="today"]').click();
  await open(phone, 'burn');
  await page.getByRole('button', { name: 'Open Foods' }).click();
  await expect(page.locator('nav button[data-t="foods"]')).toHaveClass('on');
});
