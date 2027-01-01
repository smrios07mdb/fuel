// Ready opened and the week view, one tap from Today, in WebKit as they run inside the iPhone app. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone } from './phone.mjs';
import { bodyDay, bodyHalf, bodyMonth, bodyWeek, learningDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const app = page => page.locator('#app');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const circle = 'ATP 72 percent, Go, heart rate variability level over 7 nights. Open ATP';

// Today open on today's made-up day.
async function openBody(context, day = bodyDay) {
  const phone = await bodyPhone(context);
  const { page } = phone;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(program => { addProgram(readProgram(program)); render(); document.querySelector('#toast').classList.remove('on'); }, PROGRAM);
  await phone.answer(day(TODAY));
  return phone;
}

test('Tor opens what made ATP, today’s Load range and tonight’s bedtime', async ({ context }) => {
  const { page } = await openBody(context);
  await page.getByRole('button', { name: circle }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ATP');
  // Tor, 112 wide, on the chosen card as on Today: flexing on Go, with happy eyes since Load 12.6 is inside 11.5 to 14.5
  const hero = page.locator('.readyhero').getByRole('img', { name: 'ATP 72 percent' });
  await expect(hero).toHaveAttribute('data-eyes', 'happy');
  await expect(hero).toHaveAttribute('data-arms', 'go');
  await expect(page.locator('.readyhero')).toHaveAttribute('data-card', 'night');
  expect((await hero.boundingBox()).width).toBeCloseTo(112, 0);
  await expect(page.locator('.readyhero .chip')).toHaveCount(0); // Tor says the band
  await page.screenshot({ path: test.info().outputPath('atp-opened.png') });
  await expect(page.locator('.readyhero')).toContainText('9 above your usual of 63.');
  await expect(page.locator('.why .whyhead')).toHaveText([/Heart rate variability\s*62 ms\s*\+7/, /Resting heart rate\s*51 bpm\s*\+2/, /Sleep\s*84\s*\+1/, /Breathing rate\s*14\.1 a minute\s*0/]);
  await expect(app(page)).toContainText('Aim for Load 11.5 to 14.5');
  await expect(app(page)).toContainText('Asleep by 10:50 PM');
  await expect(app(page)).toContainText('For 7:55 of sleep.');
  // last night sits above its bar and usual below it, where the scale puts them
  const first = page.locator('.why').first();
  const bar = await first.locator('.rtrack').boundingBox();
  const place = async mark => { const b = await first.locator(mark).boundingBox(); return [(b.x + b.width / 2 - bar.x) / bar.width, b.y + b.height / 2 - bar.y]; };
  const [now, above] = await place('.mk:not(.below)'), [usual, below] = await place('.mk.below');
  expect(now).toBeCloseTo((62 - 30) / 60, 1);
  expect(usual).toBeCloseTo((58 - 30) / 60, 1);
  expect(above).toBeLessThan(0);
  expect(below).toBeGreaterThan(bar.height);
  await button(page, 'Back to Today').click();
  await expect(page.locator('.cell')).toBeVisible();
});

test('a resting heart rate that is Apple’s value for the day says so', async ({ context }) => {
  const daily = k => {
    const day = bodyDay(k), mark = list => list.map(x => (x.id === 'resting' ? { ...x, daily: true } : x));
    return { ...day, numbers: mark(day.numbers), parts: mark(day.parts) };
  };
  const { page } = await openBody(context, daily);
  const cell = page.locator('.hread').nth(1), said = cell.getByText('Apple’s value for the day');
  await expect(said).toHaveCSS('font-size', '16px'); // read, so the text size, not the unit's
  for (const width of [390, 375]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await cell.evaluate(c => [...c.querySelectorAll('*')].every(e => e.getBoundingClientRect().right <= c.getBoundingClientRect().right + 0.5)), `${width} wide`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} wide`).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: circle }).click();
  await expect(app(page)).toContainText('resting heart rate is Apple’s value for the day. It can still change today.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a warning fits under the cell, and the 7 night trend is on Ready opened', async ({ context }) => {
  const warned = k => bodyDay(k, { trend: 'down', warnings: [{ id: 'wrist', diff: 0.8 }, { id: 'breathing', diff: 1.4 }] });
  const { page } = await openBody(context, warned);
  await expect(page.locator('.bodywarn .alert .at')).toHaveText(['Last night your wrist temperature was 0.8 °C above your usual.', 'Last night your breathing rate was 1.4 a minute above your usual.']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('warning.png') });
  await page.getByRole('button', { name: /Open ATP$/ }).click();
  await expect(page.locator('.readyhero')).toContainText('Heart rate variability over 7 nights: down.');
  await page.screenshot({ path: test.info().outputPath('ready.png') });
});

test('under 7 nights ATP says it is learning your usual', async ({ context }) => {
  const { page } = await openBody(context, learningDay);
  await expect(page.locator('.ccol').nth(1)).toHaveText(/ATP\s*--$/);
  await expect(page.locator('.cell .msg')).toHaveText('Learning your usual.');
  await page.getByRole('button', { name: 'ATP, learning your usual. Open ATP' }).click();
  await expect(page.locator('.readyhero')).toContainText('ATP needs 7 nights. 4 are in.');
  await expect(page.locator('.readyhero')).toContainText('Learning your usual');
  await expect(page.locator('.readyhero .tor.atp .blob')).toHaveAttribute('stroke-dasharray', '4 4');
  // nothing of it is cut on a narrow phone or an iPad
  for (const [width, height] of [[320, 568], [744, 1133], [1133, 744]]) {
    await page.setViewportSize({ width, height });
    // asked again: ATP is drawn anew for the new width, and the card found first can be the old one
    await expect.poll(() => page.locator('.readyhero').evaluate(el => [...el.querySelectorAll('b, p, .tor')]
      .every(e => e.getBoundingClientRect().right <= el.getBoundingClientRect().right - 2)), `${width} wide`).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} wide`).toBe(true);
  }
});

// docs/three-cells.md, "The charts of Sleep and Load": no day is marked over its aim here
test('the week view’s Load bars and their key have Load’s colour, in a week and a month', async ({ context }) => {
  const phone = await openBody(context);
  const { page } = phone;
  await page.evaluate(() => { S.settings.loadColour = 'jade'; render(); });
  const jade = 'rgb(0, 184, 148)', bars = page.locator('.wkchart > svg > rect:not(.lifted)');
  const fills = () => bars.evaluateAll(all => all.map(b => getComputedStyle(b).fill));
  await app(page).getByRole('button', { name: /^Last 7 days/ }).click();
  await phone.answerWeek(bodyWeek(TODAY));
  await expect(bars).not.toHaveCount(0);
  expect(new Set(await fills())).toEqual(new Set([jade]));
  await expect(page.locator('.legend i.sq')).toHaveCSS('background-color', jade);
  await page.screenshot({ path: test.info().outputPath('week-load.png') });
  await button(page, 'Month').click();
  await phone.answerWeek(bodyMonth(TODAY));
  await expect(page.locator('.wkchart circle.dot')).not.toHaveCount(0);
  expect(new Set(await fills())).toEqual(new Set([jade]));
});

test('the week view fits the phone, and its marks keep apart', async ({ context }) => {
  const phone = await openBody(context);
  const { page } = phone;
  await app(page).getByRole('button', { name: /^Last 7 days/ }).click();
  await expect.poll(() => phone.spans).toEqual(['week']);
  await phone.answerWeek(bodyWeek(TODAY));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Last 7 days');
  const chart = page.locator('.wkchart');
  await expect(chart.getByText('Lift', { exact: true })).toHaveCount(4);
  // each day is a small Tor, 26 wide, with its number above it. A melted one (Rest) is drawn 108% as wide
  await expect(chart.locator('.tor.atp')).toHaveCount(7);
  await expect(chart.locator('.dot')).toHaveCount(0);
  // the box of a Tor's body is a little under 26, and its number is centred over it, also on a narrow phone
  const over = async width => {
    const marks = await chart.locator('.tor.atp .blob').evaluateAll(all => all.map(b => { const r = b.getBoundingClientRect(); return { w: r.width, top: r.top, x: r.x + r.width / 2, melted: !!b.closest('[data-band="rest"]') }; }));
    const numbers = await chart.locator('text.n').evaluateAll(all => all.map(t => { const r = t.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }));
    expect(numbers, `${width} wide`).toHaveLength(7);
    marks.forEach((m, i) => {
      expect(m.w, `${width} wide`).toBeGreaterThan(22);
      expect(m.w, `${width} wide`).toBeLessThanOrEqual(m.melted ? 26 * 1.08 : 26);
      expect(Math.abs(numbers[i].x - m.x), `${width} wide, day ${i + 1}`).toBeLessThan(1);
      expect(numbers[i].y, `${width} wide`).toBeLessThan(m.top);
    });
  };
  await over(390);
  await page.screenshot({ path: test.info().outputPath('week.png') });
  // no two labels of the chart touch, and none leaves its card
  const clear = () => chart.evaluate(el => {
    const card = el.closest('.card').getBoundingClientRect();
    const all = [...el.querySelectorAll('text')].map(t => ({ t: t.textContent, r: t.getBoundingClientRect() })), bad = [];
    all.forEach(({ t, r }, i) => {
      if (r.left < card.left || r.right > card.right) bad.push(t + ' leaves the card');
      // a line of text is taller than its letters, so 4 px of the boxes may cross
      for (const b of all.slice(i + 1)) if (r.left < b.r.right && b.r.left < r.right && r.top + 4 < b.r.bottom && b.r.top + 4 < r.bottom) bad.push(t + ' touches ' + b.t);
    });
    return bad;
  });
  expect(await clear()).toEqual([]);
  // the ends of both scales on the first days, right under ATP and LOAD
  const ends = (reply, marks) => {
    marks.forEach((m, i) => Object.assign(reply.marks[i], m));
    return reply;
  };
  for (const width of [390, 320, 744, 1133]) {
    await page.setViewportSize({ width, height: 844 });
    for (const ready of [95, 100, 0]) {
      await phone.answerWeek(ends(bodyWeek(TODAY), [{ ready, load: 21 }]));
      expect(await clear(), `${width} wide, a first day with ATP ${ready} and Load 21`).toEqual([]);
    }
    await over(width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} wide`).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [name, reply, marks] of [['Month', bodyMonth, 30], ['6 months', bodyHalf, 26]]) {
    await button(app(page), name).click();
    await phone.answerWeek(reply(TODAY));
    await expect(chart.locator('.dot')).toHaveCount(marks);
    expect(await clear(), name).toEqual([]);
    for (const marks of [[{ ready: 95, load: 21 }], [{ ready: 95 }, { ready: 0, load: 21 }]]) {
      await phone.answerWeek(ends(reply(TODAY), marks));
      expect(await clear(), `${name}, the ends of the scales first`).toEqual([]);
    }
    await phone.answerWeek(reply(TODAY));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // a finger on the last mark shows its value
    const box = await chart.locator('svg').boundingBox();
    await page.mouse.move(box.x + box.width - 4, box.y + 60);
    await expect(page.locator('.tip')).toContainText(/ATP \d+, .* · Load \d/);
  }
  await button(page, 'Back to Today').click();
  await expect(page.locator('.cell')).toBeVisible();
});
