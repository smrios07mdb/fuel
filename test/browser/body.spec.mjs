// The Body tab in WebKit, as it runs inside the iPhone app. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, setUpPhone, tab } from './phone.mjs';
import { bodyDay, bodyHalf, bodyMonth, bodyWeek, emptyDay, learningDay } from './made-up-body.mjs';

const TODAY = '2030-01-15';
const PROGRAM = readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8');
const nav = page => page.locator('nav');
const app = page => page.locator('#app');
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
// the tabs on screen, without the count Today can carry
const tabs = page => nav(page).locator('button[data-t]:visible').evaluateAll(all => all.map(b => b.dataset.t));

// Body open on today's made-up day, with three meals logged.
async function openBody(context, day = bodyDay) {
  const phone = await bodyPhone(context);
  const { page } = phone;
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(([program, k]) => {
    addProgram(readProgram(program));
    S.training.blocks['made-up-a'].sets = [{ block: 'made-up-a', cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press', name: 'Wobble press', weight: 20, reps: 9, done: true, date: k }];
    S.log[k] = { entries: ['Breakfast', 'Lunch', 'Dinner'].map(slot => ({ id: slot, slot, name: 'Test stew', g: 300, kcal: 646.67, p: 50, c: 40, f: 12 })) };
    save();
  }, [PROGRAM, TODAY]);
  await tab(page, 'Body');
  await phone.answer(day(TODAY));
  return phone;
}

test('the web page has no Body tab', async ({ context }) => {
  const page = await setUpPhone(context);
  await expect(button(nav(page), 'Body')).toBeHidden();
  expect(await tabs(page)).toEqual(['today', 'foods', 'train', 'progress']);
});

test('Show Body is off at first, and turning it on puts the tab between Train and Progress', async ({ context }) => {
  const { page, asked } = await bodyPhone(context, { on: false });
  await expect(button(nav(page), 'Body')).toBeHidden();
  await expect(button(nav(page), 'Settings')).toHaveCount(0);
  await tab(page, 'Settings');
  await page.getByRole('button', { name: /^Apple Health/ }).click();
  const show = page.getByRole('switch', { name: 'Show Body' });
  await expect(show).not.toBeChecked();
  await show.click();
  await expect(show).toBeChecked();
  expect(await tabs(page)).toEqual(['today', 'foods', 'train', 'body', 'progress']);
  expect(asked).toEqual([]);
  await button(nav(page), 'Body').click();
  await expect.poll(() => asked).toEqual([TODAY]);
});

test('the dials, My day and Numbers show the day the app worked out', async ({ context }) => {
  const { page } = await openBody(context);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Body');
  await expect(page.locator('.dialcol')).toHaveText([/84%\s*SLEEP\s*7:42 h/, /72%\s*READY\s*GO/, /12\.6\s*LOAD\s*of 21/]);
  await expect(page.locator('.bodyhero .say')).toHaveText('Ready is 9 above your usual. A hard session fits today: aim for Load 11.5 to 14.5.');
  const day = await page.evaluate(() => trDay(S.training.blocks['made-up-a'], 0, 0).name);
  const myDay = page.locator('.bcard', { hasText: 'MY DAY' }).locator('.nm');
  await expect(myDay).toHaveText([/^Sleep\s*11:05 PM to 6:47 AM$/, /^Walk\s*7:30 to 8:05 AM$/, new RegExp(`^${day}\\s*18 sets, 5:10 to 6:20 PM$`), /^Eaten\s*3 meals, 150 g protein$/]);
  const numbers = page.locator('.bcard', { hasText: 'NUMBERS' }).locator('.brow');
  await expect(numbers).toHaveCount(6);
  await expect(numbers.locator('.chip')).toHaveText(['4 above', '1 below', 'same', '680 below', '3 below', '70 above']);
  // lime for good, sun for worth a look, card colour when it means nothing
  const fill = chip => chip.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(await Promise.all([0, 3, 5].map(i => fill(numbers.locator('.chip').nth(i))))).toEqual(['rgb(198, 244, 50)', 'rgb(255, 199, 54)', 'rgb(255, 255, 255)']);
  // the icons are drawn at the sizes of the pictures
  expect((await page.locator('.bcard .bi').first().boundingBox()).width).toBe(44);
  expect((await numbers.locator('.bi').first().boundingBox()).width).toBe(40);
});

test('Edit chooses and orders the rows, and the choice stays', async ({ context }) => {
  const { page } = await openBody(context);
  await button(app(page), 'Edit').click();
  const sheet = page.locator('#sheet');
  await button(sheet, 'Show Steps').click();
  await button(sheet, 'Show VO2 max').click();
  await button(sheet, 'Move VO2 max up').click();
  await button(sheet, 'Done').click();
  const names = page.locator('.bcard', { hasText: 'NUMBERS' }).locator('.nm');
  const want = [/^Heart rate variability/, /^Resting heart rate/, /^Breathing rate/, /^Sleep on time/, /^VO2 max/, /^Burn/];
  await expect(names).toHaveText(want);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('fuel.body.rows')))).toEqual(['hrv', 'resting', 'breathing', 'onTime', 'vo2max', 'burn']);
});

test('the arrows move one day, and a day with no readings says so', async ({ context }) => {
  const phone = await openBody(context);
  const { page } = phone;
  await expect(button(page, 'Next day')).toBeDisabled();
  await button(page, 'Previous day').click();
  await expect.poll(() => phone.asked.at(-1)).toBe('2030-01-14');
  await phone.answer(emptyDay('2030-01-14'));
  await expect(app(page)).toContainText('No readings for this day.');
  await expect(page.locator('.dials')).toHaveCount(0);
  await button(page, 'Next day').click();
  await expect(page.locator('.dials')).toBeVisible();
});

test('the Ready dial opens what made it, today’s Load range and tonight’s bedtime', async ({ context }) => {
  const { page } = await openBody(context);
  await page.getByRole('button', { name: 'Ready 72 percent, Go, heart rate variability level over 7 nights. Open Ready' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ready');
  await expect(page.locator('.readyhero')).toContainText('9 above your usual of 63.');
  await expect(page.locator('.why .whyhead')).toHaveText([/Heart rate variability\s*62 ms\s*\+7/, /Resting heart rate\s*51 bpm\s*\+2/, /Sleep\s*84%\s*\+1/, /Breathing rate\s*14\.1 a minute\s*0/]);
  await expect(app(page)).toContainText('Aim for Load 11.5 to 14.5');
  await expect(app(page)).toContainText('Asleep by 10:50 PM');
  await expect(app(page)).toContainText('For 7:45 of sleep before your usual 6:45 AM. Today’s Load adds 10 minutes.');
  // last night sits above its bar and usual below it, where the scale puts them
  const first = page.locator('.why').first();
  const bar = await first.locator('.rtrack').boundingBox();
  const place = async mark => { const b = await first.locator(mark).boundingBox(); return [(b.x + b.width / 2 - bar.x) / bar.width, b.y + b.height / 2 - bar.y]; };
  const [now, above] = await place('.mk:not(.below)'), [usual, below] = await place('.mk.below');
  expect(now).toBeCloseTo((62 - 30) / 60, 1);
  expect(usual).toBeCloseTo((58 - 30) / 60, 1);
  expect(above).toBeLessThan(0);
  expect(below).toBeGreaterThan(bar.height);
  await button(page, 'Back to Body').click();
  await expect(page.locator('.dials')).toBeVisible();
});

test('a resting heart rate that is Apple’s value for the day says so', async ({ context }) => {
  const daily = k => {
    const day = bodyDay(k), mark = list => list.map(x => (x.id === 'resting' ? { ...x, daily: true } : x));
    return { ...day, numbers: mark(day.numbers), parts: mark(day.parts) };
  };
  const { page } = await openBody(context, daily);
  await expect(page.locator('.bcard', { hasText: 'NUMBERS' }).locator('.brow').nth(1)).toContainText('usual 52. Apple’s value for the day');
  await page.getByRole('button', { name: 'Ready 72 percent, Go, heart rate variability level over 7 nights. Open Ready' }).click();
  await expect(app(page)).toContainText('resting heart rate is Apple’s value for the day. It can still change today.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('a warning and the 7 night trend fit the phone beside Ready', async ({ context }) => {
  const warned = k => bodyDay(k, { trend: 'down', warnings: [{ id: 'wrist', diff: 0.8 }, { id: 'breathing', diff: 1.4 }] });
  const { page } = await openBody(context, warned);
  await expect(page.locator('.dialcol .trend')).toHaveText(/HRV down\s*7 nights/);
  await expect(page.locator('.bodywarn .alert')).toHaveText(['Last night your wrist temperature was 0.8 °C above your usual.', 'Last night your breathing rate was 1.4 a minute above your usual.']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: test.info().outputPath('body.png') });
  await page.getByRole('button', { name: /Open Ready$/ }).click();
  await expect(page.locator('.readyhero')).toContainText('Heart rate variability over 7 nights: down.');
  await page.screenshot({ path: test.info().outputPath('ready.png') });
});

test('under 7 nights Ready says it is learning your usual', async ({ context }) => {
  const { page } = await openBody(context, learningDay);
  await expect(page.locator('.dialcol').nth(1)).toHaveText(/Learning your usual\s*READY\s*4 of 7/);
  await page.getByRole('button', { name: 'Ready, learning your usual. Open Ready' }).click();
  await expect(page.locator('.readyhero')).toContainText('Ready needs 7 nights of readings. 4 are in.');
});

test('the week view fits the phone, and its marks keep apart', async ({ context }) => {
  const phone = await openBody(context);
  const { page } = phone;
  await button(app(page), 'See the week').click();
  await expect.poll(() => phone.spans).toEqual(['week']);
  await phone.answerWeek(bodyWeek(TODAY));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Body, by week');
  const chart = page.locator('.wkchart');
  await expect(chart.getByText('LIFT')).toHaveCount(4);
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
  // the ends of both scales on the first days, right under READY and LOAD
  const ends = (reply, marks) => {
    marks.forEach((m, i) => Object.assign(reply.marks[i], m));
    return reply;
  };
  for (const ready of [95, 100, 0]) {
    await phone.answerWeek(ends(bodyWeek(TODAY), [{ ready, load: 21 }]));
    expect(await clear(), `a first day with Ready ${ready} and Load 21`).toEqual([]);
  }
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
    await expect(page.locator('.tip')).toContainText(/Ready \d+, .* · Load \d/);
  }
  await button(page, 'Back to Body').click();
  await expect(page.locator('.dials')).toBeVisible();
});
