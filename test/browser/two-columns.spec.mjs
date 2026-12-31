// The pages opened from Today in two columns on an iPad (docs/today-pages.md, build task 10) in WebKit: every reading,
// Sleep, Load, a workout and ATP, at both iPad mini sizes and in the states with less to show. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, audit } from './phone.mjs';
import { atpDays, bodyDay, bodyLoad, bodyMoved, bodyReading, bodySleep, bodyWorkout, learningDay, liveRecord, loadDay, sleepDay } from './made-up-body.mjs';

const TODAY = '2030-01-15', NOW = TODAY + 'T14:10:00';
const PROGRAM = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
PROGRAM.plans.usual[0].name = 'Push day';
const IPAD = { upright: [744, 1133], sideways: [1133, 744] };
const READINGS = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'wrist', 'vo2max', 'weight'];
const CAUSED = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'];
const time = (h, m) => new Date(2030, 0, 15, h, m).getTime();
const atpDay = bodyDay(TODAY, { ...loadDay(TODAY), live: liveRecord(TODAY, time(14, 5)), week: atpDays(TODAY) });

// Every page: the day it opens from, what is tapped on Today, its answers, and the small words of the cards in each column.
// A page's first card has none.
const WHAT = { hrv: 'What heart rate variability is', resting: 'What resting heart rate is', breathing: 'What breathing rate is', onTime: 'What sleep on time is',
  steps: 'Where your steps come from', burn: 'What burn is', wrist: 'What wrist temperature is', vo2max: 'What VO2 max is' }; // the closed row at the foot
const reading = id => ({
  left: ['Against your usual', 'What you can do', ...(WHAT[id] ? [WHAT[id]] : [])], right: ['How it has moved', ...(CAUSED.includes(id) ? ['What moved it'] : [])],
  day: loadDay(TODAY), tap: `.hread[data-id="${id}"]`,
  answer: async p => {
    await p.answerReading(bodyReading(TODAY, id, loadDay(TODAY)));
    if (CAUSED.includes(id)) await p.answerMoved(bodyMoved(TODAY, id));
  },
});
const PAGES = {
  ...Object.fromEntries(READINGS.map(id => [id, reading(id)])),
  sleep: {
    left: ['What cost you most', 'How 62 adds up', 'Last night', 'What you can do', 'Your morning note', 'How Sleep is worked out'], right: ['Why you needed 8:00', 'How it has moved', 'What moved it'],
    day: sleepDay(TODAY), tap: '.cell .ccol >> nth=0',
    answer: async p => { await p.answerSleep(bodySleep(TODAY)); await p.answerMoved(bodyMoved(TODAY, 'sleep')); },
  },
  load: {
    left: ['Today so far', 'What made 12.6', 'What you can do', 'How Load is worked out'], right: ['Why the aim is 11.5 to 14.5', 'How it has moved'],
    day: loadDay(TODAY), tap: '.cell .ccol >> nth=2', answer: p => p.answerLoad(bodyLoad(TODAY)),
  },
  walk: {
    left: ['Heart rate', 'What you can do'], right: ['What made 3.4', 'The last three'],
    day: loadDay(TODAY), tap: '#myday .row:has-text("Walk")', answer: p => p.answerWorkout(bodyWorkout(loadDay(TODAY), 'Walking')),
  },
  lift: {
    left: ['How it felt', 'Heart rate', 'What you can do'], right: ['What made 9.8', 'The last three'],
    day: loadDay(TODAY), tap: '#myday .row:has-text("Push day")', answer: p => p.answerWorkout(bodyWorkout(loadDay(TODAY), 'Strength training')),
  },
  atp: {
    left: ['Right now', 'Today', 'Tonight', 'How ATP is worked out'], right: ['Last 7 days', 'What made this morning’s 72'],
    day: atpDay, tap: '.cell .ccol >> nth=1', answer: async () => {},
  },
};

async function openToday(context, day, [width, height]) {
  await context.addInitScript(rows => localStorage.setItem('fuel.body.rows', JSON.stringify(rows)), READINGS);
  const phone = await bodyPhone(context, { at: NOW });
  const { page } = phone;
  await page.setViewportSize({ width, height });
  await page.evaluate(text => {
    S.weights[today()] = 81.6;
    S.weights[addDays(today(), -3)] = 82;
    addProgram(readProgram(text));
    const b = S.training.blocks['made-up-a'];
    for (const q of trSlots(b, 0, 0)) for (let i = 0; i < q.need; i++)
      b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20, reps: 9, done: true, date: today() });
    document.querySelector('#toast').classList.remove('on');
    render();
  }, JSON.stringify(PROGRAM));
  await phone.answer(day);
  await page.evaluate(() => document.fonts.ready);
  return phone;
}
async function open(context, name, size, { day = PAGES[name].day, answer = PAGES[name].answer } = {}) {
  const phone = await openToday(context, day, size);
  await phone.page.locator(PAGES[name].tap).click();
  await expect(phone.page.locator('#app [data-back]')).toBeVisible();
  await answer(phone);
  return phone;
}

// The cards of the page: the small words of each, or '' for one with none, and where it stands.
const cards = page => page.locator('.pcols').evaluate(cols => [...cols.querySelectorAll('.bcard, .cell, .heroblock, .bodywarn')].map(el => {
  const word = el.querySelector(':scope > .micro:first-child, :scope > summary'), { x, y, width, bottom } = el.getBoundingClientRect();
  return { word: word ? word.textContent : '', x: Math.round(x), y, width, bottom };
}));
const words = list => list.map(c => c.word).filter(Boolean);
// Charts that are not drawn at their real width: their words would be smaller or larger than 16.
const scaled = page => page.locator('#app .chart svg').evaluateAll(all => all.map(svg => svg.getBoundingClientRect().width - svg.viewBox.baseVal.width).filter(d => Math.abs(d) > 1));
async function fits(page, name) {
  expect.soft(await audit(page, 'body', false), name).toEqual([]);
  expect.soft(await scaled(page), name + ': charts').toEqual([]);
}
// Two columns with the page's cards in each, side by side from the top, no wider than 1,040 and in the middle.
async function columns(page, { left, right }) {
  const list = await cards(page), screen = page.viewportSize().width, at = [...new Set(list.map(c => c.x))].sort((a, b) => a - b);
  expect(at).toHaveLength(2);
  const [one, two] = at.map(x => list.filter(c => c.x === x));
  expect(words(one)).toEqual(left);
  expect(words(two)).toEqual(right);
  expect(Math.abs(one[0].y - two[0].y)).toBeLessThanOrEqual(1);
  // the cards of a column follow each other, however tall the ones beside them are
  for (const column of [one, two]) column.slice(1).forEach((c, i) => expect(c.y - column[i].bottom).toBeLessThanOrEqual(17));
  const width = at[1] + two[0].width - at[0];
  expect(width).toBeLessThanOrEqual(1040);
  expect(Math.abs(at[0] - (screen - at[0] - width))).toBeLessThanOrEqual(1);
}

for (const [name, its] of Object.entries(PAGES)) {
  for (const [way, size] of Object.entries(IPAD)) {
    test(`${name} on an iPad ${way}: two columns, and nothing cut off`, async ({ context }) => {
      const { page } = await open(context, name, size);
      await expect(page.locator('.pright')).toBeVisible();
      await columns(page, its);
      await fits(page, name);
      // the same with every closed row open
      for (const row of await page.locator('.openrow summary').all()) await row.click();
      await fits(page, `${name}, opened`);
      await page.screenshot({ path: test.info().outputPath(`${name}-${way}.png`), fullPage: true });
      for (const span of ['Month', '6 months']) {
        const button = page.locator('.seg').getByRole('button', { name: span, exact: true });
        if (!await button.count()) continue;
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        await fits(page, `${name}, ${span}`);
      }
    });
  }
}

for (const name of ['hrv', 'sleep', 'load', 'lift', 'atp']) {
  test(`${name}: an iPad keeps the iPhone's reading order, and turning it draws the page anew`, async ({ context }) => {
    const { page } = await open(context, name, [390, 844]);
    const order = () => page.locator('#app').evaluate(app => [...app.querySelectorAll('h1, h2, .micro, button')].map(el => el.textContent.trim()));
    const phone = await order(), list = await cards(page);
    expect(new Set(list.map(c => c.x)).size).toBe(1);
    list.slice(1).forEach((c, i) => expect(c.y).toBeGreaterThan(list[i].y));
    for (const [width, height] of Object.values(IPAD)) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => scaled(page)).toEqual([]);
      expect(await order()).toEqual(phone);
      await columns(page, PAGES[name]);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await expect.poll(() => scaled(page)).toEqual([]);
    expect(new Set((await cards(page)).map(c => c.x)).size).toBe(1);
  });
}

// The states with less to show. The page's name stays where it is when the answer comes in.
const failed = { ok: false, k: TODAY };
const day = more => loadDay(TODAY, more);
const noScore = { ready: undefined, band: undefined, loadFrom: undefined, loadTo: undefined, readyUsual: undefined, readyDiff: undefined, trend: undefined };
const warned = { warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: 2.1 }] };
const none = async () => {};
const STATES = {
  'a reading not answered yet': ['hrv', { answer: none }],
  'a reading that failed': ['hrv', { answer: p => p.answerReading({ ...failed, id: 'hrv' }) }],
  'a reading with what moved it failed': ['steps', { answer: async p => { await p.answerReading(bodyReading(TODAY, 'steps', day())); await p.answerMoved({ ...failed, id: 'steps', rows: [] }); } }],
  'a reading with no usual': ['hrv', { day: learningDay(TODAY), answer: p => p.answerReading(bodyReading(TODAY, 'hrv', learningDay(TODAY))) }],
  'Sleep not answered yet': ['sleep', { answer: none }],
  'Sleep that failed': ['sleep', { answer: p => p.answerSleep(failed) }],
  'no night': ['sleep', { day: sleepDay(TODAY, { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined }), answer: p => p.answerSleep(bodySleep(TODAY, { sleep: undefined })) }],
  'Load not answered yet': ['load', { answer: none }],
  'Load with no aim': ['load', { day: day(noScore), answer: p => p.answerLoad(bodyLoad(TODAY, day(noScore))) }],
  'no Load': ['load', { day: day({ load: undefined, workouts: [] }), answer: p => p.answerLoad(bodyLoad(TODAY, day({ load: undefined, workouts: [] }))) }],
  'a workout not answered yet': ['walk', { answer: none }],
  'a workout with no heart rate': ['walk', { answer: p => p.answerWorkout(bodyWorkout(day(), 'Walking', { covered: 0, beats: undefined, mean: undefined, top: undefined, easy: 0, steady: 0, hard: 0, heartLoad: undefined, load: undefined })) }],
  'ATP still learning': ['atp', { day: learningDay(TODAY) }],
  'ATP with no score': ['atp', { day: day({ ...noScore, week: atpDays(TODAY, [58, 66, 44, 31, 64, 77, null]) }) }],
  'ATP with two warnings': ['atp', { day: { ...atpDay, ...warned } }],
};
for (const [state, [name, more]] of Object.entries(STATES)) {
  test(`on an iPad, ${state}`, async ({ context }) => {
    const phone = await open(context, name, IPAD.upright, more), { page } = phone;
    const head = page.locator('#app h1'), before = await head.boundingBox();
    for (const [way, [width, height]] of Object.entries(IPAD)) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => scaled(page)).toEqual([]);
      await fits(page, way);
      await expect(page.locator('#app')).not.toContainText(/NaN|undefined/);
      // what there is starts at the left, under the way back, and is one column wide. Read in one go: the page draws itself
      // anew for a new width
      const [left, back, widest] = await page.locator('#app').evaluate(app => {
        const list = [...app.querySelector('.pcols').querySelectorAll('.card, .cell, .heroblock')].map(el => el.getBoundingClientRect());
        return [Math.min(...list.map(r => r.x)), app.querySelector('[data-back]').getBoundingClientRect().x, Math.max(...list.map(r => r.width))];
      });
      expect(Math.abs(left - back)).toBeLessThanOrEqual(1);
      expect(widest).toBeLessThanOrEqual(510);
      await page.screenshot({ path: test.info().outputPath(`${way}.png`), fullPage: true });
    }
    if (more.answer !== none) return;
    await page.setViewportSize({ width: IPAD.upright[0], height: IPAD.upright[1] });
    await PAGES[name].answer(phone);
    await expect(page.locator('.pright')).toBeVisible();
    expect(await head.boundingBox()).toEqual(before);
  });
}
