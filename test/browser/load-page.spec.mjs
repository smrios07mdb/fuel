// The page behind the Load cell (docs/today-pages.md, build task 6) in WebKit, as the iPhone app runs it: what made
// the day's Load, why the aim is what it is, and every state with no aim or no Load. All data here is made up.
import { readFileSync } from 'node:fs';
import { test, expect, bodyPhone, small } from './phone.mjs';
import { loadDay, bodyLoad, bodyReading } from './made-up-body.mjs';

const TODAY = '2030-01-15', NOW = TODAY + 'T14:10:00', YESTERDAY = '2030-01-14';
const PROGRAM = JSON.parse(readFileSync(new URL('made-up-program.json', import.meta.url), 'utf8'));
PROGRAM.plans.usual[0].name = 'Push day';

const title = page => page.getByRole('heading', { level: 1 });
const hero = page => page.locator('.loadhero');
const heart = page => hero(page).locator('svg');
const headings = page => page.locator('#app .bcard h2').allTextContents();
const kickers = page => page.locator('#app .bcard .micro:first-child, #app .openrow:has(h2) summary').allTextContents();
const card = (page, kicker) => page.locator('#app .bcard', { has: page.locator(`.micro:text-is("${kicker}"), summary:text-is("${kicker}")`) });
const sideways = page => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
// The whole page on a screen as tall as it, so that the tab bar is at its foot.
async function shot(page, name) {
  await page.setViewportSize({ width: 390, height: await page.evaluate(() => document.documentElement.scrollHeight) });
  await page.screenshot({ path: test.info().outputPath(name + '.png') });
}

// Today at 2:10 PM with a made-up program whose Push day is ticked, so that the mTOR workout carries its name.
async function openToday(context, day = loadDay(TODAY)) {
  const phone = await bodyPhone(context, { at: NOW });
  const { page } = phone;
  await page.evaluate(text => {
    addProgram(readProgram(text));
    const block = Object.values(blocks())[0];
    block.sets.push({ cycle: 0, day: 0, slot: 0, set: 0, done: true, exercise: block.program.plans.usual[0].slots[0].exercise,
      date: today(), at: new Date(today() + 'T12:00:00').getTime() });
    document.querySelector('#toast').classList.remove('on');
    render();
  }, JSON.stringify(PROGRAM));
  await phone.answer(day);
  await page.evaluate(() => document.fonts.ready);
  return phone;
}
// Taps the Load cell and answers its page, as the app would.
async function open(context, { day = loadDay(TODAY), reply = bodyLoad(TODAY, day) } = {}) {
  const phone = await openToday(context, day);
  await phone.page.locator('.cell .ccol').nth(2).click();
  await expect.poll(() => phone.loads.at(-1)).toBe(day.k);
  if (reply) await phone.answerLoad(reply);
  return phone;
}
async function fits(page) {
  expect(await small(page)).toEqual([]);
  // the iPhone, a narrow one, and the iPad mini upright and sideways
  for (const [width, height] of [[390, 844], [360, 740], [744, 1133], [1133, 744]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => sideways(page)).toBeLessThanOrEqual(0);
  }
}

test('the Load page: the Load cell and the aim, the day, what made it, why the aim, how it moved and what to do', async ({ context }) => {
  const phone = await open(context);
  const { page } = phone;
  await expect(title(page)).toHaveText('Load');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(heart(page)).toHaveAccessibleName('Load 12.6, aim 11.5 to 14.5');
  await expect(hero(page).locator('.chip')).toHaveText('On aim');
  await expect(hero(page)).toContainText('Aim 11.5 to 14.5');
  await expect(hero(page)).toContainText('Your usual full day is 11.6.');
  expect(await headings(page)).toEqual(['You reached your aim at 12:58 PM, during Push day.', 'Push day did just over half of the work.',
    'ATP said Go this morning.', 'Over your aim on 2 of the last 7 days.', 'You are inside the aim. Anything more is a choice.']);
  expect(await kickers(page)).toEqual(['Today so far', 'What made 12.6', 'Why the aim is 11.5 to 14.5', 'How it has moved', 'What you can do']);

  // the day's chart: the aim as a band, a usual day as a line, and the line's end at the Load
  const day = card(page, 'Today so far');
  await expect(day.locator('rect.aim')).toHaveCount(1);
  await expect(day.locator('polyline.usual')).toHaveCount(1);
  await expect(day.locator('svg')).toContainText('12.6 now');
  await expect(day.locator('svg')).toContainText('usual day 11.6');
  await expect(day.locator('.legend')).toHaveText('today’s aima usual day');

  // the shares add up to the whole
  const made = card(page, 'What made 12.6');
  await expect(made.locator('.rsum span')).toHaveText(['Push day, 70 minutes', 'Walk, 35 minutes', 'The rest of the day']);
  const shares = (await made.locator('.rsum b').allTextContents()).map(t => parseInt(t, 10));
  expect(shares.reduce((a, b) => a + b, 0)).toBe(100);
  await expect(made.locator('.stage i')).toHaveCount(2);
  // what explains is closed to a row at the foot
  const how = card(page, 'How Load is worked out');
  await expect(how).toHaveJSProperty('open', false);
  await how.locator('summary').click();
  await expect(how.locator('p').first()).toBeVisible();
  await expect(how).toContainText('how hard your heart worked today, 0 to 21');
  await expect(how).toContainText('A Load of 12.6 adds 29 minutes to the sleep you need that night.');
  await expect(how).toContainText('Loads do not add up: Push day alone is 9.8 and your walk alone is 3.4');

  const why = card(page, 'Why the aim is 11.5 to 14.5');
  await expect(why.locator('h2')).toBeHidden();
  await why.locator('summary').click();
  await expect(why.locator('h2')).toBeVisible();
  // new readings draw the page again, and an open row stays open. The next visit starts closed
  await phone.answerLoad(bodyLoad(TODAY));
  await expect(why.locator('h2')).toBeVisible();
  await expect(why.locator('.rsum')).toHaveText(['Your usual, last 30 days11.6', 'One spread: how much your days differ2.9',
    'Go aims from your usual to one spread above11.5 to 14.5']);
  await expect(why).toContainText('Ease off would aim under your usual. Rest keeps Load low.');

  const moved = card(page, 'How it has moved');
  await expect(moved.locator('rect.bar')).toHaveCount(7);
  await expect(moved.locator('rect.bar.over')).toHaveCount(2);
  await expect(moved.locator('rect.bar.sofar')).toHaveCount(1);
  await expect(moved.locator('.rsum')).toHaveText(['Last 6 full days10.2 a day, 1.4 below usual', 'Last 30 days11.6 a day, 0.6 above the 30 before']);
  await expect(moved.locator('.legend')).toHaveText('over that day’s aimyour usual, 11.6');

  const todo = card(page, 'What you can do');
  await expect(todo).toContainText('Up to 1.9 more still fits. An easy 30 minute walk adds about 0.3 from here.');
  await expect(todo).not.toContainText('Each point above');
  await expect(page.locator('#app .btn.pri')).toHaveCount(0); // no lime button
  await shot(page, 'load');
  await fits(page);
  await page.locator('#app [data-back]').click();
  await page.locator('.cell .ccol').nth(2).click();
  await expect(why.locator('h2')).toBeHidden();
});

test('a month and 6 months, and a finger on the chart', async ({ context }) => {
  const { page } = await open(context);
  const moved = card(page, 'How it has moved');
  await moved.getByRole('button', { name: 'Month', exact: true }).click();
  await expect(moved.locator('h2')).toHaveText('Over your aim on 5 of the last 30 days.');
  await expect(moved).toContainText('One mark a day. Touch the chart for values.');
  await expect(moved.locator('rect.bar')).toHaveCount(30);
  const box = await moved.locator('svg').boundingBox();
  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
  await expect(moved.locator('.tip')).toContainText('Load 12.6 so far');
  await moved.getByRole('button', { name: '6 months' }).click();
  await expect(moved.locator('h2')).toHaveText('Up from about 9.6 to about 13.2 since Jul 17.');
  await expect(moved.locator('rect.bar')).toHaveCount(26);
  expect(await small(page)).toEqual([]);
});

// The made-up page of a phone that has 3 days of Load: no aim, no usual and nothing before the week.
const threeDays = day => {
  const marks = (count, values) => Array.from({ length: count }, (_, i) => ({ k: TODAY, value: values[i - count + values.length] ?? null }));
  const reply = bodyLoad(day.k, day, {
    usual: undefined, usualLine: undefined, spread: undefined, plain: undefined, reached: undefined, days: 3, last7: undefined, last30: undefined,
  });
  const week = day.load == null ? [6.8, 11.1, 9.4, null] : [6.8, 11.1, day.load];
  reply.week = { marks: reply.week.marks.map((m, i) => ({ k: m.k, value: week[i - 7 + week.length] ?? null, ...(i === 6 && { soFar: true }) })), title: 'Three days so far.' };
  reply.month = { marks: marks(30, week), title: 'Three days so far.' };
  reply.half = { marks: marks(26, [null]), title: 'Too few days for a weekly mean yet.' };
  return reply;
};
const noAim = { loadFrom: undefined, loadTo: undefined };

test('no aim yet, under 7 days of Load: how many days are in, no band and no why', async ({ context }) => {
  const day = loadDay(TODAY, noAim);
  const { page } = await open(context, { day, reply: threeDays(day) });
  await expect(hero(page).locator('.chip')).toHaveText('No aim yet');
  await expect(hero(page)).toContainText('The aim starts after 7 full days of Load.');
  await expect(hero(page)).toContainText('3 are in.');
  await expect(hero(page)).not.toContainText('usual');
  await expect(heart(page)).toHaveAccessibleName('Load 12.6');
  await expect(heart(page).locator('.aim')).toHaveCount(0);
  await expect(page.locator('rect.aim, .legend .aimkey')).toHaveCount(0);
  expect(await headings(page)).toEqual(['The biggest rise was 12 to 1 PM.', 'Push day did just over half of the work.',
    'Three days so far.', 'Go by how you feel today.']);
  await expect(card(page, 'How it has moved').locator('.seg')).toHaveCount(0);
  await expect(card(page, 'What you can do')).toContainText('Once 7 full days are in, this page has an aim and your usual.');
  await shot(page, 'no-aim');
  await fits(page);
});

test('no aim without this morning’s ATP: it says why, with no band and no why', async ({ context }) => {
  const day = loadDay(TODAY, { ...noAim, ready: undefined, band: undefined });
  const { page } = await open(context, { day, reply: bodyLoad(TODAY, day, { reached: undefined, spread: undefined, plain: undefined }) });
  await expect(hero(page).locator('.chip')).toHaveText('No aim yet');
  await expect(hero(page)).toContainText('The aim comes from this morning’s ATP, and today has none.');
  await expect(hero(page)).toContainText('Your usual full day is 11.6.');
  await expect(page.locator('rect.aim, .legend .aimkey')).toHaveCount(0);
  await expect(page.locator('polyline.usual')).toHaveCount(1);
  expect(await kickers(page)).toEqual(['Today so far', 'What made 12.6', 'How it has moved', 'What you can do']);
  await expect(card(page, 'Today so far').locator('h2')).toHaveText('Ahead of a usual day by this time.');
  await expect(card(page, 'What you can do')).toContainText('Wear your watch to bed, so ATP can set an aim.');
  await shot(page, 'no-atp');
});

test('no Load: two dashes, what Load needs and the days before, with no day line and no shares', async ({ context }) => {
  const day = loadDay(TODAY, { load: undefined, workouts: [] });
  const reply = bodyLoad(TODAY, day, { week: undefined });
  reply.week = { marks: bodyLoad(TODAY).week.marks.map((m, i) => (i === 6 ? { k: m.k, soFar: true } : m)), title: 'No Load today. The six days before are below.' };
  const { page } = await open(context, { day, reply });
  await expect(heart(page)).toHaveAccessibleName('No Load');
  await expect(heart(page)).toContainText('--');
  await expect(hero(page)).toContainText('No Load yet today.');
  await expect(hero(page)).toContainText('Aim 11.5 to 14.5.');
  await expect(hero(page).locator('.chip')).toHaveCount(0);
  await expect(page.locator('.daycurve, .shares, .stage')).toHaveCount(0);
  expect(await kickers(page)).toEqual(['How it has moved', 'What you can do']);
  expect(await headings(page)).toEqual(['No Load today. The six days before are below.', 'Wear your watch.']);
  await expect(card(page, 'How it has moved').locator('svg')).toContainText('––');
  await expect(card(page, 'What you can do')).toContainText('Load needs heart rate, a workout’s effort score or lifting time.');
  await shot(page, 'no-load');
  await fits(page);
});

test('no Load and no aim yet say both', async ({ context }) => {
  const day = loadDay(TODAY, { ...noAim, load: undefined, workouts: [] });
  const { page } = await open(context, { day, reply: threeDays(day) });
  await expect(hero(page).locator('.chip')).toHaveText('No aim yet');
  await expect(hero(page)).toContainText('No Load yet today.');
  await expect(hero(page)).toContainText('3 are in.');
  expect(await headings(page)).toEqual(['Three days so far.', 'Wear your watch.']);
});

test('a day with only easy minutes has no shares to draw', async ({ context }) => {
  const day = loadDay(TODAY, { load: 0, workouts: [] });
  const { page } = await open(context, { day, reply: bodyLoad(TODAY, day, { sessions: undefined, rest: undefined, reached: undefined }) });
  await expect(card(page, 'What made 0.0').locator('h2')).toHaveText('Nothing was hard enough to count yet.');
  await expect(page.locator('.shares, .stage')).toHaveCount(0);
  await expect(hero(page).locator('.chip')).toHaveText('Under aim');
});

test('nothing is 0%, a trace is under 1%, and a lift with no length says so', async ({ context }) => {
  const day = loadDay(TODAY);
  const base = bodyLoad(TODAY, day), [push, walk] = base.sessions;
  const phone = await open(context, { day, reply: { ...base, sessions: [{ ...push, share: 100 }, { ...walk, share: 0, trace: true }], rest: 0 } });
  const { page } = phone, made = card(page, 'What made 12.6');
  await expect(made.locator('.rsum b')).toHaveText(['100%', 'under 1%', '0%']);
  await phone.answerLoad({ ...base, sessions: [{ ...walk, share: 20 }, { ...push, share: 0, minutes: undefined }], rest: 80 });
  await expect(made.locator('h2')).toHaveText('Push day has no clear length, so its work is in the rest of the day.');
  await expect(made.locator('.rsum b')).toHaveText(['20%', '––', '80%']);
  await expect(made).not.toContainText('undefined');
});

test('under, over and on a day to rest', async ({ context }) => {
  const day = loadDay(TODAY, { load: 9 });
  const phone = await open(context, { day, reply: bodyLoad(TODAY, day, { reached: undefined }) });
  const { page } = phone;
  await expect(hero(page).locator('.chip')).toHaveText('Under aim');
  await expect(card(page, 'What you can do').locator('h2')).toHaveText('A hard session still fits today.');
  await expect(card(page, 'What you can do')).toContainText('2.5 more reaches the aim, and up to 5.5 fits.');

  const over = loadDay(TODAY, { load: 15.2, tonight: { ...day.tonight, fromLoad: 22 } });
  await phone.answer(over);
  await phone.answerLoad(bodyLoad(TODAY, over, { passed: { at: new Date(TODAY + 'T13:40:00').getTime() } }));
  await expect(hero(page).locator('.chip')).toHaveText('Over aim');
  // over the aim the cell is red, with one more plate a side on a bent bar, and a sweat drop
  await expect(heart(page).locator('.lit')).toHaveCSS('fill', 'rgb(255, 59, 82)');
  await expect(heart(page).locator('.plate')).toHaveCount(4);
  await expect(heart(page).locator('.drop')).toHaveCount(1);
  await expect(card(page, 'Today so far').locator('h2')).toHaveText('You passed your aim at 1:40 PM.');
  await expect(card(page, 'What you can do').locator('h2')).toHaveText('You are over the aim. Take the rest of the day easy.');
  await expect(card(page, 'What you can do')).toContainText('Today’s Load adds 22 minutes to tonight’s sleep need.');
  await expect(card(page, 'What you can do')).not.toContainText('walk');

  const rest = loadDay(TODAY, { load: 4, band: 'Rest', loadFrom: 0, loadTo: 8.5 });
  await phone.answer(rest);
  await phone.answerLoad(bodyLoad(TODAY, rest, { reached: undefined, plain: true }));
  await expect(hero(page)).toContainText('Aim under 8.5');
  await expect(card(page, 'Today so far').locator('h2')).toHaveText('You are still inside your aim.');
  await expect(card(page, 'Why the aim is under 8.5')).toContainText('Rest aims under your usual less one spread');
  await expect(card(page, 'What you can do').locator('h2')).toHaveText('You are inside the aim. Keep the rest of the day easy.');
});

// docs/three-cells.md, "The charts of Sleep and Load". Jade, so that a chart that keeps the first colour is caught
const JADE = 'rgb(0, 184, 148)', PALE = 'rgb(168, 231, 219)', RED = 'rgb(255, 59, 82)', LILAC = 'rgb(181, 161, 255)';
const fills = of => of.evaluateAll(all => all.map(x => getComputedStyle(x).fill));
const done = page => page.locator('.loadbar .sofar');

test('the charts take Load’s colour, with red over the aim and lilac with no aim', async ({ context }) => {
  const phone = await open(context);
  const { page } = phone;
  await page.evaluate(() => { S.settings.loadColour = 'jade'; render(); });
  const dot = card(page, 'Today so far').locator('circle.dot'), area = card(page, 'Today so far').locator('path.area');
  const moved = card(page, 'How it has moved');

  // inside the aim
  await expect(dot).toHaveCSS('fill', JADE);
  await expect(area).toHaveCSS('fill', PALE);
  const week = bodyLoad(TODAY).week.marks.map(m => m.over ? RED : JADE);
  expect(await fills(moved.locator('rect.bar'))).toEqual(week);
  await expect(moved.locator('.legend i.over')).toHaveCSS('background-color', RED);
  await shot(page, 'charts-inside');
  await moved.getByRole('button', { name: 'Month', exact: true }).click();
  expect(await fills(moved.locator('rect.bar'))).toEqual(bodyLoad(TODAY).month.marks.map(m => m.over ? RED : JADE));

  // under it, over it and with no aim: the dot is the cell's colour, and the area stays pale
  for (const [more, colour] of [[{ load: 9 }, JADE], [{ load: 15.2 }, RED], [{ loadFrom: undefined, loadTo: undefined }, LILAC]]) {
    const day = loadDay(TODAY, more);
    await phone.answer(day);
    await phone.answerLoad(bodyLoad(TODAY, day));
    await expect(heart(page).locator('.lit')).toHaveCSS('fill', colour);
    await expect(dot).toHaveCSS('fill', colour);
    await expect(area).toHaveCSS('fill', PALE);
  }
  await shot(page, 'charts-no-aim');

  // ATP opened: the part of "Aim for Load" done so far
  await page.locator('#app [data-back]').click();
  await page.evaluate(() => A.readyOpen());
  await expect(done(page)).toHaveCSS('background-color', LILAC);
  await expect(page.locator('.loadbar .aim')).toHaveCount(0);
  for (const [more, colour] of [[{}, JADE], [{ load: 9 }, JADE], [{ load: 15.2 }, RED]]) {
    await phone.answer(loadDay(TODAY, more));
    await expect(done(page)).toHaveCSS('background-color', colour);
    await expect(page.locator('.loadbar .aim')).toHaveCount(1);
  }
  await shot(page, 'charts-atp-over');
});

test('where a floor holds the aim, the card does not claim the plain rule', async ({ context }) => {
  const day = loadDay(TODAY, { load: 3, band: 'Rest', loadFrom: 0, loadTo: 5 });
  const { page } = await open(context, { day, reply: bodyLoad(TODAY, day, { usual: 4, spread: 2, floored: true, plain: false, reached: undefined }) });
  const why = card(page, 'Why the aim is under 5');
  await expect(why.locator('.rsum').last()).toHaveText('Rest aims atunder 5');
  await expect(why).toContainText('A spread counts as at least 2.');
  await expect(why).toContainText('Rest still leaves room up to 5');
});

test('a day before today: what it was, and nothing to do', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await page.getByRole('button', { name: 'Previous day' }).click();
  const day = loadDay(YESTERDAY);
  await phone.answer(day);
  await page.locator('.cell .ccol').nth(2).click();
  await expect.poll(() => phone.loads.at(-1)).toBe(YESTERDAY);
  await phone.answerLoad(bodyLoad(YESTERDAY, day));
  await expect(page.locator('.pagetop .micro')).toHaveText('Mon, Jan 14');
  await expect(hero(page)).toContainText('Your usual full day was 11.6.');
  await expect(card(page, 'How Load is worked out')).toContainText('worked that day');
  expect(await kickers(page)).toEqual(['That day', 'What made 12.6', 'Why the aim was 11.5 to 14.5', 'How it has moved']);
  await expect(card(page, 'That day').locator('svg')).not.toContainText('now');
  await expect(card(page, 'Why the aim was 11.5 to 14.5').locator('h2')).toHaveText('ATP said Go that morning.');

  // short of the aim, and then a day with too few days of Load before it
  const short = loadDay(YESTERDAY, { load: 9 });
  await phone.answer(short);
  await phone.answerLoad(bodyLoad(YESTERDAY, short, { reached: undefined }));
  await expect(card(page, 'That day').locator('h2')).toHaveText('You ended short of the aim.');
  const early = loadDay(YESTERDAY, noAim);
  await phone.answer(early);
  await phone.answerLoad(threeDays(early));
  await expect(hero(page)).toContainText('The aim needs 7 full days of Load before it.');
  await expect(hero(page)).toContainText('That day had 3.');

  // a day that is over with nothing in it never says yet
  const nothing = loadDay(YESTERDAY, { ...noAim, load: 0, workouts: [] });
  await phone.answer(nothing);
  await phone.answerLoad(bodyLoad(YESTERDAY, nothing, { usual: undefined, usualLine: undefined, reached: undefined, sessions: undefined, rest: undefined, line: [{ at: 0, load: 0 }, { at: 1440, load: 0 }] }));
  await expect(card(page, 'That day').locator('h2')).toHaveText('Nothing moved it.');
  await expect(card(page, 'What made 0.0').locator('h2')).toHaveText('Nothing was hard enough to count.');
});

test('while it is worked out, when it cannot be, and after an update', async ({ context }) => {
  const phone = await open(context, { reply: null });
  const { page } = phone;
  await expect(heart(page)).toHaveAccessibleName('Load 12.6, aim 11.5 to 14.5'); // Today's own numbers show at once
  await expect(page.locator('#app .wait')).toHaveText('Working out these days…');
  await phone.answerLoad({ ok: false, k: TODAY });
  await expect(page.locator('#app .fail')).toContainText('These days could not be worked out.');
  const asked = phone.loads.length;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect.poll(() => phone.loads.length).toBe(asked + 1);
  await phone.answerLoad(bodyLoad(TODAY));
  await expect(card(page, 'Today so far')).toBeVisible();

  await phone.answer(loadDay(TODAY, { updating: true, at: new Date(TODAY + 'T09:00:00').getTime() }));
  expect(await kickers(page)).toEqual(['How it has moved']);
  await expect(page.locator('#app')).toContainText('These are your last scores');
});

test('Open Load on the Steps page asks for the page too, and the way back returns there', async ({ context }) => {
  const phone = await openToday(context);
  const { page } = phone;
  await page.locator('.hread[data-id="steps"]').click();
  await phone.answerReading(bodyReading(TODAY, 'steps', loadDay(TODAY)));
  await page.getByRole('button', { name: 'Open Load' }).click();
  await expect.poll(() => phone.loads.at(-1)).toBe(TODAY);
  await phone.answerLoad(bodyLoad(TODAY));
  await expect(title(page)).toHaveText('Load');
  await expect(card(page, 'Today so far')).toBeVisible();
  await page.getByRole('button', { name: 'Back to Steps' }).click();
  await expect(title(page)).toHaveText('Steps');
});
