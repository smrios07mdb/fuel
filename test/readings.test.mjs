// Tests of page/readings.js: the pages opened from Today.
// Shared helpers are in helpers.mjs. Run: node --test test/readings.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bodyDay, bodyLoad, bodyMoved, bodyReading, bodySleep, bodyWorkout, emptyDay, lateMoved, nothingMoved, sleepDay, sleepMorning } from './browser/made-up-body.mjs';
import { read, openApp, setClock, pictureWords, bodyStorage, openBody, words, addProgramTo, firstDay, trainedOn, openNote } from './helpers.mjs';

// docs/today-pages.md, task 1: every card on Today opens a page, which so far holds its name and its number
const shellOf = app => words(app.screen());
const doors = app => [...app.screen().matchAll(/data-a="cardOpen" data-id="(\w+)"/g)].map(m => m[1]);

test('every card on Today opens a page with the day, its name and its number, and the way back', async () => {
  const { app, k } = await openBody();
  assert.deepEqual(doors(app), ['sleep', 'load', 'workout', 'workout', 'hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn']);
  const day = app.run(`niceDate('${k}')`);
  for (const [id, says] of [['sleep', 'Sleep 7:42 asleep.'], ['load', 'Load On aim Aim 11.5 to 14.5'], ['hrv', 'Heart rate variability 62 ms'],
    ['resting', 'Resting heart rate 51 bpm'], ['breathing', 'Breathing rate 14.1 breaths a minute'], ['onTime', 'Sleep on time 78 %'],
    ['steps', 'Steps 8,420 steps so far'], ['burn', 'Burn from your watch 2,710 kcal so far'], ['wrist', 'Wrist temperature 34.6 °C'], ['vo2max', 'VO2 max 46.2 ml/kg/min'],
    ['weight', 'Weight 179.9 lb']]) {
    await app.tap('cardOpen', { id });
    assert.ok(shellOf(app).startsWith(`${day} ${says}`), `${id}: ${shellOf(app)}`);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to Today"/);
    // the Load page has its number in the Load cell
    if (id === 'load') assert.match(app.screen(), /aria-label="Load 12\.6, aim 11\.5 to 14\.5"/);
    await app.tap('cardClose');
    assert.match(app.screen(), /class="cell"/);
  }
  const walk = app.screen().match(/data-id="workout" data-w="([^"]+)" data-name="Walk"/)[1];
  await app.tap('cardOpen', { id: 'workout', w: walk, name: 'Walk' });
  assert.equal(shellOf(app), `${day} Walk 3.4 Load 7:30 to 8:05 AM, 35 minutes Reading this workout…`);
  // the Today tab leaves the page too
  await app.tap('tab', { t: 'today' });
  assert.match(app.screen(), /class="cell"/);
});

test('a card with two dashes still opens, and before Apple Health is connected nothing does', async () => {
  // with readings, but none behind these rows. A day with no reading at all has no rows (test/today.test.mjs)
  const { app } = await openBody(k => ({ ...emptyDay(k), readings: true }));
  assert.deepEqual(doors(app), ['sleep', 'load', 'hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn']);
  await app.tap('cardOpen', { id: 'hrv' });
  assert.match(shellOf(app), /Heart rate variability –– No heart rate variability last night\./);
  app.run(`localStorage.removeItem(HEALTH_ON);render()`);
  assert.deepEqual(doors(app), []);
  assert.doesNotMatch(app.screen(), /class="go"|hrows/);
});

// docs/today-pages.md, task 3: a page for each health reading
// Opens a reading's page on the day shown, and answers it as the app would. `more` changes the answer.
const openReading = async (app, id, day, more) => {
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('cardOpen', { id });
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(day.k, id, day, more)));
  return words(app.screen());
};
const READINGS = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn', 'wrist', 'vo2max', 'weight'];
const chipOf = html => (html.match(/<span class="chip[^"]*">(?:<svg[\s\S]*?<\/svg>)?[^<]*<\/span>/) || [''])[0];
const withNumber = (k, id, number, more) => bodyDay(k, { ...more, numbers: bodyDay(k).numbers.map(n => n.id === id ? number(n) : n) });
const without = (k, id, more) => withNumber(k, id, ({ usual }) => ({ id, ...(usual != null && { usual }) }), more);
// what a chart or a card was never to be given
const NOTHING_IN_IT = { week: undefined, month: undefined, half: undefined, low: undefined, high: undefined, full: undefined, rest: undefined, moving: undefined, last7: undefined, last30: undefined };

test('a reading\'s page shows the number and the chip of its row on Today', async () => {
  const { app, k, phone } = await openBody();
  app.run('S.weights[today()]=81.6');
  const day = bodyDay(k);
  app.context.window.fuelBody(JSON.stringify(day));
  for (const id of READINGS) {
    const row = app.run(`healthRow(bodyDays['${k}'].numbers.find(n=>n.id==='${id}'),true)`);
    await openReading(app, id, day);
    const top = app.screen().split('class="card bcard rnow"')[1].split('<div class="card')[0];
    assert.equal(top.match(/<b>([^<]*)<\/b>/)[1], row.match(/<b>([^<]*)<\/b>/)[1], id);
    // the row shows the number alone, and gives VoiceOver the page's words
    assert.equal(chipOf(top), chipOf(row.replace(/<span aria-hidden="true">[^<]*<\/span><span class="sr">([^<]*)<\/span>/, '$1')), id);
    assert.ok(chipOf(top), id);
    assert.equal(phone.readings.at(-1), `${id} ${k}`);
    await app.tap('cardClose');
  }
});

test('a reading\'s page says what it is now, whether that is normal, how it moved and what to do', async () => {
  const { app, k } = await openBody();
  app.run('S.weights[today()]=81.6');
  const page = async id => { const said = await openReading(app, id, bodyDay(k)); await app.tap('cardClose'); return said; };
  assert.equal(await page('hrv'), app.run(`niceDate('${k}')`) + ' Heart rate variability 62 ms 4 above usual '
    + 'Against your usual Inside your normal range. last night your usual normal range 30 90 Usual 58 ms. Normal 53 to 64. '
    + 'How it has moved Back above your usual after a low of 46 ms on Saturday. Week Month 6 months normal range your usual Last 7 nights 55 ms, 3 below usual Last 30 nights 58 ms, 1 above the 30 before '
    + 'What you can do Nothing to fix. A hard session fits today. How ATP uses this reading '
    + 'What heart rate variability is The small changes in time between heartbeats, read while you sleep. Higher usually means your body has recovered. Your normal range is where half of your last 30 nights were.');
  const says = {
    resting: [/Lower usually means your body has recovered\./, /Usual 52 bpm\. Normal 50 to 54\./, /Last 7 nights 53 bpm, 1 above usual Last 30 nights 52 bpm, same as the 30 before What you can do Nothing to fix\. A resting heart rate 5 bpm or more above your usual is a sign to go easier that day\. How ATP/],
    breathing: [/14\.1 breaths a minute Same as usual/, /Inside your normal range\./, /What you can do Nothing to do\. More than 1 breath a minute above your usual can show as an illness starts\. Take that day easy\./],
    onTime: [/as the mean of your last 7 nights\./, /last 7 nights your usual/, /Usual 81%\. Normal 74 to 88\./, /half of your last 30 single nights were\.$/, /Each dot is one night\. Last night 78%, 3 below usual/, /Be asleep by 10:50 PM tonight\. That gets you the 7:55 you need\. The same bedtime every night raises this number most\. Open Sleep What sleep on time is /],
    steps: [/8,420 steps so far 680 below usual/, /Against your usual 680 steps behind a usual day at 2:10 PM\. Half of your last 30 days ended between 9,300 and 12,600\. How it has moved/, /usual day, 11,200 today so far Last 6 full days 10,000 a day, 1,200 below usual Last 30 days 11,200 a day, 400 above the 30 before/, /A short walk gets you back to a usual day\. Steps are in none of the three scores\. A brisk walk can add to Load through heart rate\. Open Load Where your steps come from Steps today/],
    burn: [/2,710 kcal so far 70 above usual/, /At rest 1,810 kcal Moving 900 kcal/, /Against your usual 70 kcal ahead of a usual day at 2:10 PM\. Half of your last 30 days ended between 2,480 and 2,820\. How it has moved/, /Nothing to do here\. Your kcal target on Foods uses your daily burn, so it can differ from this reading\. Open Foods What burn is /],
    wrist: [/Close to your usual\. last night your usual never a notice/, /A notice on Today needs two things: more than 0\.5 °C above your usual, and far more than your nights usually differ\. A night below your usual never shows one\./, /Nothing to do\. More than 0\.5 °C above your usual can show as an illness starts\. Take that day easy\. What wrist temperature is /],
    vo2max: [/Your usual is 45\.8\. The mean of the readings before this one\. It has no normal range\./, /Month 6 months your usual One mark a month, its mean\. It is not taken every day, so there is no week\. Readings in 6 months 14 Latest before this 45\.8 on/, /Nothing to do today\. Apple estimates it from an outdoor walk, run or hike with your watch\. What VO2 max is /],
    weight: [/179\.9 lb 0\.9 below usual Against your usual Your usual is 180\.8 lb\. The mean of your weigh-ins in the 30 days before\. Neither side is good or bad\. How it has moved Progress already draws your weight\. Weight chart What you can do Nothing to do\. Weigh at the same time each morning, so the days compare\.$/],
  };
  for (const [id, wanted] of Object.entries(says)) {
    const said = await page(id);
    for (const words of wanted) assert.match(said, words, id);
    assert.doesNotMatch(said, /What moved it|undefined|NaN|null/, id);
  }
  // VO2 max, weight and wrist temperature have no week and no ATP row, and hours of sleep has the Sleep page
  assert.doesNotMatch(await page('vo2max'), / Week /);
  assert.doesNotMatch(await page('wrist'), /uses this reading/);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.match(shellOf(app), / Sleep 7:42 asleep\. .*How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
});

test('what to do keeps to the day\'s ATP, and a past day is given no advice for today', async () => {
  const { app, k } = await openBody();
  const low = id => ({ hrv: 45, resting: 58, breathing: 15.2, wrist: 35.3 })[id];
  const off = (id, more) => withNumber(k, id, n => ({ ...n, value: low(id), diff: Math.round((low(id) - n.usual) * 10) / 10, tone: 'look' }), more);
  for (const [id, more, title] of [
    ['hrv', {}, 'A hard session still fits today.'], ['hrv', { band: 'Ease off' }, 'Go easier today.'], ['hrv', { band: 'Rest' }, 'Rest today.'],
    ['hrv', { band: undefined, ready: undefined }, 'Go easier today.'], ['resting', {}, 'Go easier today.'], ['breathing', {}, 'Take today easy.'], ['wrist', {}, 'Take today easy.'],
  ]) {
    assert.match(await openReading(app, id, off(id, more)), new RegExp(`What you can do ${title.replace('.', '\\.')}`), `${id} ${more.band}`);
    await app.tap('cardClose');
  }
  assert.match(await openReading(app, 'resting', bodyDay(k)), /last night your usual/);
  await app.tap('cardClose');
  // far below usual is said on the reading's own page, and is nothing to act on
  for (const [id, value, says] of [['wrist', 33.6, /0\.9 below usual .*More than 0\.5 °C below your usual\. .*Nothing to do\. More than 0\.5 °C above your usual can show as an illness starts\. Take that day easy\./],
    ['breathing', 12.4, /1\.6 below usual .*Nothing to do\. More than 1 breath a minute above your usual can show as an illness starts\. Take that day easy\./]]) {
    const below = await openReading(app, id, withNumber(k, id, n => ({ ...n, value, diff: Math.round((value - n.usual) * 10) / 10, tone: undefined })));
    assert.match(below, says, below);
    assert.doesNotMatch(below, /before you feel ill|Take today easy/);
    await app.tap('cardClose');
  }
  // each page acts from the warning's own limit: more than 1 breath a minute and more than 0.5 °C above usual
  const { breaths, wristDegrees } = scoreRules().warning;
  for (const [id, limit, at, over] of [['breathing', breaths, 1, 1.1], ['wrist', wristDegrees, 0.5, 0.6]]) {
    assert.equal(limit, at);
    const up = diff => openReading(app, id, withNumber(k, id, n => ({ ...n, value: Math.round((n.usual + diff) * 10) / 10, diff, tone: 'look' })));
    const just = await up(at);
    assert.match(just, /What you can do Nothing to do\. More than (1 breath a minute|0\.5 °C) above your usual can show as an illness starts\. Take that day easy\./, just);
    await app.tap('cardClose');
    const more = await up(over);
    assert.match(more, /What you can do Take today easy\. More than (1 breath a minute|0\.5 °C) above your usual can show as an illness starts\. (How|What) /, more);
    await app.tap('cardClose');
  }
  await app.tap('bodyStep', { n: -1 });
  const before = app.run('addDays(today(),-1)');
  const past = await openReading(app, 'hrv', bodyDay(before));
  assert.match(past, /that night your usual/);
  assert.match(past, /What you can do Nothing to fix\. How ATP uses this reading What heart/);
  await app.tap('cardClose');
  const steps = await openReading(app, 'steps', bodyDay(before));
  assert.match(steps, /8,420 steps 680 below usual .* Where your steps come from Steps that day, from your watch and iPhone\.$/);
  assert.match(steps, /Last 7 days|Last 6 full days/);
  assert.match(steps, /What you can do Nothing to do\./);
});

test('a reading\'s page with no number says why, and shows what there still is', async () => {
  const { app, k } = await openBody();
  const night = { asleep: undefined, ready: undefined };
  const hrv = await openReading(app, 'hrv', without(k, 'hrv', night));
  assert.match(hrv, /–– No heart rate variability last night\. No sleep was recorded, and this is read while you sleep\./);
  assert.match(hrv, /Your usual Your usual is 58 ms\. your usual normal range 30 90 Normal 53 to 64\./);
  assert.match(hrv, /No reading today\. The six days before are below\./);
  assert.match(hrv, /What you can do Wear your watch tonight\. Charge it before bed, so it lasts the night\. Today has no ATP either\. ATP needs this reading\. What heart rate variability is /);
  assert.doesNotMatch(hrv, /No usual yet|last night your usual/);
  await app.tap('cardClose');
  // a night with sleep and no reading is not blamed on the sleep
  assert.match(await openReading(app, 'resting', without(k, 'resting')), /No resting heart rate last night\. Apple Health has none for last night\./);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'onTime', without(k, 'onTime', night)), /No sleep times for last night\. No sleep was recorded, so there are no times to compare\./);
  await app.tap('cardClose');
  for (const [id, word, usually, used] of [
    ['steps', 'steps', '9,100 steps', 'Steps are in none of the three scores\\. A brisk walk can add to Load through heart rate\\. Open Load'],
    ['burn', 'burn', '2,640 kcal', 'Your kcal target on Foods uses your daily burn, so it can differ from this reading\\. Open Foods'],
  ]) {
    const said = await openReading(app, id, without(k, id), { rest: undefined, moving: undefined });
    assert.match(said, new RegExp(`No ${word} yet today\\. Apple Health has none from your watch or iPhone\\.`), id);
    assert.match(said, new RegExp(`Your usual A usual day has ${usually} by 2:10 PM\\.`), id);
    assert.match(said, new RegExp(`What you can do Wear your watch through the day\\. ${used} W`), id);
    assert.doesNotMatch(said, /today so far|At rest/, id);
    await app.tap('cardClose');
  }
  // no weigh-in this day: log one. With none ever, the page is its first card
  app.run("S.weights[addDays(today(),-3)]=81.6");
  const weight = await openReading(app, 'weight', without(k, 'weight'));
  assert.match(weight, /No weigh-in today\. .*What you can do Log your weight\. Weigh at the same time each morning, so the days compare\. Log weight$/);
  assert.match(app.screen(), new RegExp(`data-a="weigh" data-k="${k}"`));
  await app.tap('cardClose');
  app.run('S.weights={}');
  const never = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id }) => ({ id })) });
  assert.match(await openReading(app, 'weight', never), /Weight –– No weigh-in yet\. Log one to see it here\. Log weight$/);
  assert.equal((app.screen().match(/class="card (?!bcard openrow)/g) || []).length, 1);
  assert.match(app.screen(), new RegExp(`data-a="weigh" data-k="${k}"`));
  await app.tap('cardClose');
  // nothing on any day: the first card alone, with what to do
  const nothing = await openReading(app, 'wrist', never, NOTHING_IN_IT);
  assert.match(nothing, /No wrist temperature last night\. .* Wear your watch to bed\. What wrist temperature is The temperature of your wrist while you slept\. A change from your usual says more than the number\.$/);
  assert.equal((app.screen().match(/class="card (?!bcard openrow)/g) || []).length, 1);
  await app.tap('cardClose');
  const vo2 = await openReading(app, 'vo2max', never, { ...NOTHING_IN_IT, count: undefined, before: undefined });
  assert.match(vo2, /VO2 max –– No VO2 max yet\. Apple estimates it from an outdoor walk, run or hike with your watch\. What VO2 max is /);
});

test('a VO2 max page with none in the last 30 days does not say there is none yet', async () => {
  const { app, k } = await openBody();
  const empty = without(k, 'vo2max');
  empty.numbers = empty.numbers.map(n => n.id === 'vo2max' ? { id: n.id } : n);
  const marks = [45, 46, null].map(value => ({ k, value }));
  const said = await openReading(app, 'vo2max', empty, { ...NOTHING_IN_IT, nights: 0, nightsNeeded: 2, count: 2, before: { k, value: 46 },
    month: { marks: [{ k, value: null }], title: 'No reading in these 30 days.' }, half: { marks, title: 'Up 1 since August.' } });
  assert.match(said, /–– No VO2 max in the last 30 days\. /);
  assert.match(said, /Learning your usual\. 0 of 2 earlier readings from the last 30 days are in\./);
  assert.match(said, /Up 1 since August\. .*Readings in 6 months 2 Latest 46\.0 on/);
  assert.doesNotMatch(said, /No VO2 max yet|before this/);
});

test('a resting heart rate from Apple\'s value for the day is not called one from sleep', async () => {
  const { app, k } = await openBody();
  const said = await openReading(app, 'resting', withNumber(k, 'resting', n => ({ ...n, daily: true })));
  assert.match(said, /51 bpm 1 below usual Apple’s value for the day Against .* What resting heart rate is Apple’s value for the day, because your sleep gave no steady heart rate\. Lower usually means your body has recovered\./);
  assert.doesNotMatch(said, /while asleep/);
});

test('far behind on steps, a walk is not said to close the gap', async () => {
  const { app, k } = await openBody();
  const said = await openReading(app, 'steps', withNumber(k, 'steps', n => ({ ...n, value: n.usual - 6000, diff: -6000 })));
  assert.match(said, /What you can do A walk would add to your day\./);
  assert.doesNotMatch(said, /gets you back/);
});

test('with too few nights for a usual, the page says how many are in', async () => {
  const { app, k } = await openBody();
  const learning = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })) });
  const few = { ...NOTHING_IN_IT, nights: 3, nightsNeeded: 7, week: { marks: [55, 61, 62].map((value, i) => ({ k, value })), title: 'Three nights so far.' }, month: { marks: [], title: '' }, half: { marks: [], title: '' } };
  const said = await openReading(app, 'hrv', learning, few);
  assert.match(said, /62 ms No usual yet /);
  assert.match(said, /Learning your usual\. 3 of 7 earlier nights are in\. Once 7 are in, this page says whether a reading is normal for you\. How it has moved Three nights so far\. What heart rate variability is The small changes in time between heartbeats, read while you sleep\. Higher usually means your body has recovered\.$/);
  assert.doesNotMatch(app.screen(), /class="seg"|class="rbar"/);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'steps', learning, few), /Learning your usual\. 3 of 7 earlier days are in\./);
  await app.tap('cardClose');
  assert.match(await openReading(app, 'vo2max', learning, { ...few, nights: 1, nightsNeeded: 2 }), /Learning your usual\. 1 of 2 earlier readings from the last 30 days is in\. How it has moved/);
});

test('Week, Month and 6 months change the chart and its title', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  await app.tap('readingSpan', { s: 'month' });
  assert.match(words(app.screen()), /Level all month, inside your normal range\..*One mark a day\. Touch the chart for values\./);
  await app.tap('readingSpan', { s: 'half' });
  assert.match(words(app.screen()), /Level over 6 months\..*One mark for each 7 days, their mean\. Touch the chart for values\./);
  await app.tap('readingSpan', { s: 'nonsense' });
  assert.match(words(app.screen()), /Level over 6 months\./);
});

test('a page opened from a reading\'s page goes back to it, and a tap on the tab leaves them all', async () => {
  const { app, k } = await openBody();
  for (const [id, act, data, title] of [['onTime', 'cardLink', { id: 'sleep' }, 'Sleep'], ['steps', 'cardLink', { id: 'load' }, 'Load'], ['hrv', 'cardReady', {}, 'ATP']]) {
    await openReading(app, id, bodyDay(k));
    const name = app.screen().match(/<h1>([^<]*)<\/h1>/)[1];
    await app.tap(act, data);
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], title);
    assert.match(app.screen(), new RegExp(`aria-label="Back to ${name}"`), id);
    await app.tap(act === 'cardReady' ? 'readyClose' : 'cardClose');
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], name);
    await app.tap('cardClose');
    assert.match(app.screen(), /class="cell"/);
  }
  await openReading(app, 'onTime', bodyDay(k));
  await app.tap('cardLink', { id: 'sleep' });
  await app.tap('tab', { t: 'today' });
  assert.match(app.screen(), /class="cell"/);
});

test('while the answer is on its way, after a failure and during an update, the page says so and keeps the tile\'s number', async () => {
  const { app, k, phone } = await openBody();
  await app.tap('cardOpen', { id: 'hrv' });
  assert.match(words(app.screen()), /62 ms 4 above usual Working out these days… What heart rate variability is /);
  app.context.window.fuelBodyReading(JSON.stringify({ ok: false, id: 'hrv', k }));
  assert.match(words(app.screen()), /These days could not be worked out\. Unlock the phone, then tap Try again\. Try again What heart rate variability is /);
  phone.readings.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.readings, [`hrv ${k}`]);
  assert.match(words(app.screen()), /Working out these days… What heart rate variability is /);
  // new readings on the phone ask for the page again, as for Today
  phone.readings.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.readings, [`hrv ${k}`]);
  // an answer for another reading or another day changes nothing
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(k, 'resting')));
  app.context.window.fuelBodyReading('not an answer');
  assert.match(words(app.screen()), /Working out these days… What heart rate variability is /);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { updating: true, at: Date.now() })));
  app.context.window.fuelBodyReading(JSON.stringify({ ok: true, id: 'hrv', k, now: bodyDay(k).numbers[0], updating: true }));
  assert.match(words(app.screen()), /62 ms 4 above usual .*Updating your readings after the update\. Keep mTOR open\. These are your last scores, from today at [^.]+\. What heart rate variability is /);
});

// docs/today-pages.md, task 5: the Sleep page
// Opens the Sleep page on the day shown, and answers it as the app would. `more` changes the answer.
const openSleep = async (day = sleepDay, more) => {
  const { app, k, phone } = await openBody(day);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.equal(phone.sleeps.at(-1), k);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, day(k), more)));
  return { app, k, phone, said: words(app.screen()) };
};
// a closed row counts too, by the name on it and the heading behind it
const cards = app => [...app.screen().matchAll(/<(?:div|details) class="card bcard(?: openrow)?"[^>]*><(?:div class="micro"|summary)>([^<]*)<(?:\/div>|svg[^>]*>(?:(?!<\/summary>).)*<\/summary>)<h2>([^<]*)<\/h2>/g)].map(m => [m[1], m[2]]);

test('the Sleep page of a full night: what cost most, the parts that add up, the night, the need, the nights and the bedtime', async () => {
  const { app, said } = await openSleep();
  assert.match(said, / Sleep 6:48 asleep\. You needed 8:00\. 8 below your usual of 70\. What cost you most Too little sleep, then time awake\. /);
  assert.deepEqual(cards(app), [
    ['What cost you most', 'Too little sleep, then time awake.'], ['Last night', '11:20 PM to 7:09 AM, awake for 1:01 of it.'],
    ['Why you needed 8:00', 'Yesterday’s Load and the night before added 50 minutes.'],
    ['How it has moved', 'Under 7:10 asleep on 3 of the last 7 nights.'], ['What you can do', 'Be asleep by 10:45 PM tonight.'],
  ]);
  assert.match(said, /Short of what you needed By 1:12\. You slept short the night before, so you needed 8:00\. 23 points Awake in the night 1:01 awake after you fell asleep\. 9 points How 62 adds up Hours 73 of 100 points Bedtime Took 2 points Asleep at 11:20 PM\. Usual: 10:50 PM\. Time awake Took 9 points Awake for 1:01 after you fell asleep\./);
  assert.match(said, /Deep 1:02 h 13% usual 15% Core 3:50 h 49% usual 53% REM 1:56 h 25% usual 24% Awake 1:01 h 13% well above usual 8% Usual is your average over the 30 nights before\. Stages are not in the score\. Why you needed 8:00 /);
  assert.match(said, /Where it starts 7:10 Yesterday’s Load, 12\.8, over usual \+0:30 Too little sleep the night before \+0:20 Needed last night 8:00/);
  assert.match(said, /7:10, where your need starts Sleep, last 7 nights 69, 1 below usual Sleep, last 30 nights 70, 2 above the 30 before/);
  assert.match(said, /tonight\. The same bedtime every night costs no points\. How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\. Hours make the score: 100 for all the hours you needed/);
  assert.doesNotMatch(app.screen(), /btn pri/); // no lime button
});

test('the points of the Sleep page are the Sleep of Today, or they are not shown', async () => {
  const { app, k } = await openSleep();
  app.context.window.fuelBody(JSON.stringify(sleepDay(k, { sleep: 79 })));
  assert.match(words(app.screen()), /Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k, { sleep: 79 }), { parts: [{ id: 'hours', points: 83, of: 100 }, { id: 'late', points: -3, of: 0 }, { id: 'broken', points: -1, of: 0 }] })));
  assert.match(words(app.screen()), /How 79 adds up Hours 83 of 100 points Bedtime Took 3 points/);
});

test('each stage says its percent of the whole night, and the percents add up to 100', async () => {
  const rows = async stages => {
    const { app } = await openSleep(sleepDay, { stages, usualStages: undefined });
    return [...app.screen().matchAll(/<div class="rsum srow">(.*?)<\/div>/g)].map(m => words(m[1]).trim());
  };
  // two shares end in a half: the first of them takes the point that is left
  assert.deepEqual(await rows({ deep: 3600, core: 14400, rem: 7200, awake: 3600 }),
    ['Deep 1:00 h 13%', 'Core 4:00 h 50%', 'REM 2:00 h 25%', 'Awake 1:00 h 12%']);
  // under half a percent says so, takes no point that is left, and no time at all is 0%
  assert.deepEqual(await rows({ deep: 9960, core: 9960, rem: 9960, other: 120, awake: 0 }),
    ['Deep 2:46 h 34%', 'Core 2:46 h 33%', 'REM 2:46 h 33%', 'Asleep, no stage 0:02 h &lt;1%', 'Awake 0:00 h 0%']);
  const app = (await openSleep()).app;
  for (const night of [[1, 1, 1, 0, 0], [3600, 3600, 3600, 3600, 3600], [3720, 13800, 6960, 0, 3660], [110, 110, 110, 110, 29560]]) {
    const whole = app.run(`stagePercents(${JSON.stringify(night)})`);
    assert.equal(whole.reduce((a, n) => a + n), 100, String(night));
  }
});

test('each stage says its usual percent, and in words when the night was well away from it', async () => {
  const stages = { deep: 1800, core: 15000, rem: 6000, awake: 1200 };
  const night = async more => {
    const { app, said } = await openSleep(sleepDay, { stages, usualStages: undefined, ...more });
    return { said, rows: [...app.screen().matchAll(/<div class="rsum srow">(.*?)<\/div>/g)].map(m => words(m[1]).trim()), html: app.screen() };
  };
  const usualStages = { deep: 15, core: 54, rem: 24, awake: 5, other: 2, above: ['core'], below: ['deep'] };
  const far = await night({ usualStages });
  // the usual has time with no stage, so its row shows on a night that has none: the usual percents add up to 100
  assert.deepEqual(far.rows, ['Deep 0:30 h 8% well below usual 15%', 'Core 4:10 h 62% well above usual 54%', 'REM 1:40 h 25% usual 24%',
    'Asleep, no stage 0:00 h 0% usual 2%', 'Awake 0:20 h 5% usual 5%']);
  assert.match(far.said, /usual 5% Usual is your average over the 30 nights before\. Stages are not in the score\. Why you needed/);
  // the word is in the text, and the line is no picture: VoiceOver reads it
  assert.equal(far.html.match(/<small class="away">well (above|below) usual \d+%<\/small>/g).length, 2);
  assert.doesNotMatch(far.html.match(/<div class="rsum srow">.*?<\/div>/)[0], /aria-hidden/);
  const near = await night({ usualStages: { ...usualStages, other: 0, awake: 7, above: [], below: [] } });
  assert.deepEqual(near.rows, ['Deep 0:30 h 8% usual 15%', 'Core 4:10 h 62% usual 54%', 'REM 1:40 h 25% usual 24%', 'Awake 0:20 h 5% usual 7%']);
  // too few nights with stages: no usual, and one line with the nights left
  const few = await night({ stageNights: 4, stageNightsNeeded: 7 });
  assert.deepEqual(few.rows, ['Deep 0:30 h 8%', 'Core 4:10 h 62%', 'REM 1:40 h 25%', 'Awake 0:20 h 5%']);
  assert.match(few.said, /Awake 0:20 h 5% Your usual shows after 3 more nights with stages\. Stages are not in the score\. Why/);
  assert.match((await night({ stageNights: 6, stageNightsNeeded: 7 })).said, /5% Your usual shows after 1 more night with stages\. Stages are not/);
  // an app from before the usual says nothing of it
  const old = await night();
  assert.match(old.said, /Awake 0:20 h 5% Stages are not in the score\. Why/);
  assert.doesNotMatch(old.said, /usual \d+%|Your usual shows/);
});

test('a night without stages has no card for them, and before 3 nights Bedtime is not counted', async () => {
  const { app, said } = await openSleep(sleepDay, { stages: undefined });
  assert.doesNotMatch(said, /Stages|REM|Last night [0-9]/);
  assert.equal(cards(app)[1][0], 'Why you needed 8:00');
  const early = await openSleep(sleepDay, { parts: [{ id: 'hours', points: 75, of: 100 }, { id: 'broken', points: -2, of: 0 }], onTimeNeeded: 3, usualBed: undefined, usual: undefined, low: undefined, high: undefined, nights: 2, nightsNeeded: 7 });
  assert.match(early.said, /Learning your usual\. 2 of 7 earlier nights are in\./);
  assert.match(early.said, /Hours 75 of 100 points Bedtime Not counted yet It needs 3 nights before this one\. Until then it takes nothing\. Time awake Took 2 points/);
});

// docs/design/dec29-sleep-causes, section 1, pictures 01 and 02
// Opens the Sleep page of one of the drawn mornings. `more` changes the app's answer.
const openMorning = async (name, more, before = 0) => {
  const { app, k, phone } = await openBody(sleepDay);
  for (let i = 0; i < before; i++) await app.tap('bodyStep', { n: -1 });
  const day = app.run('bodyKey()');
  const m = sleepMorning(day, name, more);
  app.context.window.fuelBody(JSON.stringify(before ? { ...m.day, tonight: undefined } : m.day));
  await app.tap('cardOpen', { id: 'sleep' });
  app.context.window.fuelBodySleep(JSON.stringify(m.sleep));
  return { app, k: day, phone, said: words(app.screen()) };
};
// the card "What cost you most" in words, and the row that opens under it
const costSaid = said => said.match(/What cost you most (.*?) How \d+ adds up /)[1];

test('a bad night names the two things that cost most, the reason for the need and the heart, with the parts closed under it', async () => {
  const { app, said } = await openMorning('bad');
  assert.equal(costSaid(said), 'Too little sleep, then a late bedtime. Short of what you needed By 1:55. Yesterday was hard, so you needed 8:10. 34 points '
    + 'Late Asleep at 12:30 AM, 1:20 after your usual. 8 points Also last night, not in the score Your heart took long to settle 2:10 to reach its low. Your usual is 50 minutes.');
  // the three parts still add up, in a row that is closed until it is tapped
  assert.match(app.screen(), /<details class="card bcard openrow" data-fold="adds"><summary>How 45 adds up/);
  assert.match(said, /How 45 adds up Hours 57 of 100 points Bedtime Took 8 points Asleep at 12:30 AM\. Usual: 11:10 PM\. Time awake Took 4 points Awake for 40 minutes after you fell asleep\. Last night /);
  assert.doesNotMatch(said, /What made|cost the most/);
  // the heart line has no points and no chip
  assert.match(app.screen(), /Your usual is 50 minutes\.<\/small><\/div><\/div><\/div>/);
  assert.equal(app.screen().match(/class="val pt"/g).length, 2);
});

test('an ordinary night has one row and names no reason, and a good night has no row and one line', async () => {
  assert.equal(costSaid((await openMorning('ordinary')).said), 'Too little sleep. Short of what you needed By 45 minutes. You needed 7:35. 18 points');
  const good = await openMorning('good');
  assert.equal(costSaid(good.said), 'Nothing cost you much. 7:25 asleep of 7:35, on time, 12 minutes awake.');
  assert.doesNotMatch(good.app.screen(), /class="val pt"|Also last night/);
  // the heart line can show by itself
  assert.equal(costSaid((await openMorning('good', { also: [{ id: 'heart', minutes: 130, usual: 50 }] })).said),
    'Nothing cost you much. 7:25 asleep of 7:35, on time, 12 minutes awake. Also last night, not in the score Your heart took long to settle 2:10 to reach its low. Your usual is 50 minutes.');
  // a bedtime that took a point but has no row is not called on time, and a night with no minute awake says so
  const near = { parts: [{ id: 'hours', points: 96, of: 100 }, { id: 'late', points: -1, of: 0 }, { id: 'broken', points: 0, of: 0 }], bedOff: 25, awake: 0 };
  assert.equal(costSaid((await openMorning('good', near)).said), 'Nothing cost you much. 7:25 asleep of 7:35, asleep 25 minutes late, no time awake.');
});

test('time awake can come first, an early bedtime has its own words, and the other reason for the need is the night before', async () => {
  assert.equal(costSaid((await openMorning('awake')).said), 'Time awake, then a late bedtime. Awake in the night 1:05 awake after you fell asleep. 13 points '
    + 'Late Asleep at 12:05 AM, 55 minutes after your usual. 8 points');
  assert.equal(costSaid((await openMorning('early')).said), 'An early bedtime. Early Asleep at 8:00 PM, 3:10 before your usual. 5 points');
  const short = await openMorning('bad', { need: { total: 490, start: 430, load: 25, short: 35, naps: 0, yesterday: 11.6, usualLoad: 11.6, reason: 'short' } });
  assert.match(costSaid(short.said), /By 1:55\. You slept short the night before, so you needed 8:10\. 34 points/);
  // one point is a point
  assert.match(costSaid((await openMorning('early', { costs: [{ id: 'early', points: 1 }] })).said), /before your usual\. 1 point$/);
});

// docs/design/jan01-health-icons, build task 3: a bedtime row keeps the clock; the number "Sleep on time" has its own drawing
test('the late and early bedtime rows of "What cost you most" show the clock', async () => {
  for (const [night, name] of [['bad', 'Late'], ['early', 'Early']]) {
    const { app } = await openMorning(night);
    assert.ok(app.screen().includes(`<div class="brow mrow">${app.run('bicon("ontime")')}<div class="nm">${name}<small>`), name);
  }
});

test('a cost the page has no words for has no row, and a part not counted yet has a line', async () => {
  // a newer app names a cause this page does not know: the known one keeps its row and the title
  const mixed = await openMorning('bad', { costs: [{ id: 'wakeups', points: 40 }, { id: 'hours', points: 34 }] });
  assert.equal(costSaid(mixed.said).replace(/ Also last night.*/, ''), 'Too little sleep. Short of what you needed By 1:55. Yesterday was hard, so you needed 8:10. 34 points');
  // only unknown causes: no card, never "Nothing cost you much."
  const unknown = await openMorning('bad', { costs: [{ id: 'wakeups', points: 40 }], also: [{ id: 'drinks' }] });
  assert.doesNotMatch(unknown.said, /What cost you most|Nothing cost|Also last night|wakeups|undefined/);
  assert.match(unknown.said, /You needed 8:10\. 25 below your usual of 70\. How 45 adds up Hours 57 of 100 points/);
  // an unknown line under "not in the score" has no row and no heading
  assert.doesNotMatch((await openMorning('bad', { also: [{ id: 'drinks' }] })).said, /Also last night|undefined/);
  // an app from before the costs: the parts alone
  const old = await openMorning('bad', { costs: undefined, also: undefined });
  assert.doesNotMatch(old.said, /What cost you most|Nothing cost/);
  assert.match(old.said, /How 45 adds up Hours 57 of 100 points/);
  const parts = [{ id: 'hours', points: 82, of: 100 }, { id: 'broken', points: -1, of: 0 }];
  const early = await openMorning('ordinary', { parts, onTimeNeeded: 3, usualBed: undefined, bedOff: undefined });
  assert.equal(costSaid(early.said), 'Too little sleep. Bedtime is not counted yet. It needs 3 nights before this one. Short of what you needed By 45 minutes. You needed 7:35. 18 points');
  assert.match(early.said, /How 80 adds up Hours 82 of 100 points Bedtime Not counted yet It needs 3 nights before this one\. Until then it takes nothing\./);
  const none = await openMorning('good', { parts: [{ id: 'hours', points: 96, of: 100 }, { id: 'broken', points: 0, of: 0 }], onTimeNeeded: 1, usualBed: undefined, bedOff: undefined });
  assert.equal(costSaid(none.said), 'Nothing cost you much. 7:25 asleep of 7:35, 12 minutes awake. Bedtime is not counted yet. It needs 1 night before this one.');
});

test('an earlier night says "the day before" and "that night"', async () => {
  const { said } = await openMorning('bad', undefined, 1);
  assert.match(costSaid(said), /By 1:55\. The day before was hard, so you needed 8:10\. 34 points .* Also that night, not in the score Your heart took long/);
});

test('"What moved it" on Sleep has no bedtime row, and is left out when it has no row', async () => {
  const { app, k } = await openMorning('bad');
  assert.doesNotMatch(words(app.screen()), /What moved it/);
  app.context.window.fuelBodyMoved(JSON.stringify(bodyMoved(k, 'sleep')));
  const said = words(app.screen());
  assert.match(said, /What moved it An early last meal is the likely reason\. Last meal at 7:40 PM 6 A pattern from the 30 days before, not proof\. What you can do/);
  assert.doesNotMatch(said, /bedtime cost you points|part of the score/);
  // no row: no card, and never "Nothing stands out." under a card that names a late bedtime
  app.context.window.fuelBodyMoved(JSON.stringify(nothingMoved(k, 'sleep')));
  assert.doesNotMatch(words(app.screen()), /What moved it|Nothing stands out/);
  assert.match(words(app.screen()), /What cost you most Too little sleep, then a late bedtime\./);
  // a reading's page still says it
  app.context.window.fuelBodyMoved(JSON.stringify({ ok: false, id: 'sleep', k }));
  assert.match(words(app.screen()), /What moved it could not be worked out\. Unlock the phone, then tap Try again\./);
});

test('after midnight and before the night is in, the Sleep and reading pages do not say the watch was not worn', async () => {
  const soon = { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined, ready: undefined, band: undefined, why: 'nightAhead' };
  const { app, said } = await openSleep(k => sleepDay(k, soon));
  assert.match(said, /Sleep Your night’s sleep is not in yet\. How it has moved/);
  assert.match(said, /What you can do Be asleep by 10:45 PM tonight\. That gets you the 8:00 you need\./);
  assert.doesNotMatch(said, /Wear your watch|No sleep was recorded/);
  await app.tap('cardClose');
  const hrv = await openReading(app, 'hrv', without(app.run('today()'), 'hrv', soon));
  assert.match(hrv, /–– No heart rate variability yet\. Your night’s sleep is not in yet\./);
  assert.doesNotMatch(hrv, /Wear your watch|No sleep was recorded/);
});

test('after midnight and before the night is in, the Load page says the aim comes with the night', async () => {
  const ahead = { ready: undefined, band: undefined, loadFrom: undefined, loadTo: undefined, why: 'nightAhead' };
  for (const load of [0.4, undefined]) {
    const day = k => bodyDay(k, { ...ahead, load });
    const { app, k } = await openBody(day);
    await app.tap('cardOpen', { id: 'load' });
    app.context.window.fuelBodyLoad(JSON.stringify(bodyLoad(k, day(k))));
    const said = words(app.screen());
    assert.match(said, /No aim yet (No Load yet today\. )?The aim comes once your night’s sleep is in\./);
    assert.match(said, /What you can do Go by how you feel today\. This page has an aim once your night’s sleep is in\./);
    assert.doesNotMatch(said, /Wear your watch|today has none/);
  }
});

test('the Load page gives one number for tonight’s extra sleep, also while a usual Load is counted', async () => {
  const opened = async (load, fromLoad, usualLoad, sleepMinutes) => {
    const day = k => bodyDay(k, { load, tonight: { ...bodyDay(k).tonight, fromLoad, usualLoad } });
    const { app, k } = await openBody(day);
    await app.tap('cardOpen', { id: 'load' });
    app.context.window.fuelBodyLoad(JSON.stringify(bodyLoad(k, day(k), { sleepMinutes })));
    return words(app.screen());
  };
  // under the usual Load: this Load alone would add 6 minutes, and the bedtime counts 26
  const under = await opened(5, 26, true, 6);
  assert.match(under, /What you can do .*Tonight’s sleep need counts a usual Load: 26 minutes\./);
  assert.match(under, /How Load is worked out .*Until the day ends, tonight’s sleep need counts at least a usual Load: 26 minutes\./);
  assert.doesNotMatch(under, /\b6 minutes|adds \d+ minutes/);
  // over the usual Load, both count today's own
  const over = await opened(15.2, 45, undefined, 45);
  assert.match(over, /What you can do .*Today’s Load adds 45 minutes to tonight’s sleep need\./);
  assert.match(over, /How Load is worked out .*A Load of 15\.2 adds 45 minutes to the sleep you need that night\./);
});

test('no night: two dashes, why, the nights before and what to do', async () => {
  const none = k => sleepDay(k, { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined, ready: undefined, band: undefined });
  const { app, said } = await openSleep(none);
  assert.match(app.screen(), />--<\/text>/);
  assert.match(said, /Sleep No sleep was recorded last night\. How it has moved/);
  assert.deepEqual(cards(app), [['How it has moved', 'No night to add. The six nights before are below.'], ['What you can do', 'Wear your watch tonight.']]);
  assert.match(said, /Charge it before bed, so it lasts the night\. Today has no Sleep score and no ATP\. Both need the night\. Be asleep by 10:45 PM for the 8:00 you need\. How Sleep is worked out /);
  // with no night on any day the page is its first card
  const never = await openSleep(none, { week: undefined, month: undefined, half: undefined, last7: undefined, last30: undefined });
  assert.deepEqual(cards(never.app), []);
  assert.match(never.said, /No sleep was recorded last night\. Wear your watch to bed\. How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
});

test('a day that is over speaks of that night and gives no bedtime', async () => {
  const { app, k, phone } = await openBody(sleepDay);
  await app.tap('bodyStep', { n: -1 });
  const before = app.run('bodyKey()');
  app.context.window.fuelBody(JSON.stringify(sleepDay(before, { tonight: undefined })));
  await app.tap('cardOpen', { id: 'sleep' });
  assert.equal(phone.sleeps.at(-1), before);
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(before, sleepDay(before))));
  const said = words(app.screen());
  assert.match(said, /how well that night covered/);
  assert.deepEqual(cards(app).map(c => c[0]), ['What cost you most', 'That night', 'Why you needed 8:00', 'How it has moved', 'What you can do']);
  assert.match(said, /The Load the day before, 12\.8, over usual \+0:30 Too little sleep the night before \+0:20 Needed that night 8:00/);
  assert.match(said, /A steady bedtime costs no points\. How Sleep is worked out /);
  assert.doesNotMatch(said, /tonight/);
});

test('while the Sleep answer is on its way, after a failure and during an update, the page says so', async () => {
  const { app, k, phone } = await openBody(sleepDay);
  await app.tap('cardOpen', { id: 'sleep' });
  assert.match(words(app.screen()), /6:48 asleep\. Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBodySleep(JSON.stringify({ ok: false, k }));
  assert.match(words(app.screen()), /This night could not be worked out\. Unlock the phone, then tap Try again\. Try again How Sleep is worked out /);
  phone.sleeps.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.sleeps, [k]);
  // new readings on the phone ask for the page again, as for Today
  phone.sleeps.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.sleeps, [k]);
  app.context.window.fuelBodySleep('not an answer');
  assert.match(words(app.screen()), /Working out this night… How Sleep is worked out Sleep says how well last night covered what your body needed, 0 to 100\.$/);
  app.context.window.fuelBody(JSON.stringify(sleepDay(k, { updating: true, at: Date.now() })));
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k), { updating: true })));
  const said = words(app.screen());
  assert.match(said, /Updating your readings after the update\. Keep mTOR open\. These are your last scores, from today at/);
  assert.doesNotMatch(said, /What you can do/);
});

// docs/today-pages.md, task 9: what moved it
const MOVED = ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'];
const moved = (app, reply) => { app.context.window.fuelBodyMoved(JSON.stringify(reply)); return movedCard(app); };
// the card in words, or '' with none
const movedCard = app => words((app.screen().match(/<div class="card bcard"><div class="micro">What moved it<\/div>[\s\S]*?(?=<div class="card bcard">|$)/) || [''])[0]);

test('What moved it stands between how it moved and what to do, and is asked for only where there is one', async () => {
  const { app, k, phone } = await openBody();
  app.run('S.weights[today()]=81.6');
  for (const id of READINGS) {
    phone.moves.length = 0;
    await openReading(app, id, bodyDay(k));
    assert.deepEqual(phone.moves, MOVED.includes(id) ? [`${id} ${k}`] : [], id);
    assert.equal(movedCard(app), '', id); // nothing until the answer is in
    if (MOVED.includes(id)) {
      moved(app, bodyMoved(k, id));
      assert.deepEqual(cards(app).map(c => c[0]).slice(-3), ['How it has moved', 'What moved it', 'What you can do'], id);
      assert.ok((app.screen().match(/class="brow mrow"/g) || []).length <= 3, id);
    }
    await app.tap('cardClose');
  }
});

test('each row has what it was, what it usually does and how many days stand behind it', async () => {
  const { app, k } = await openBody();
  const page = async id => { await openReading(app, id, bodyDay(k)); const said = moved(app, bodyMoved(k, id)), html = app.screen(); await app.tap('cardClose'); return [said, html]; };
  const [hrv, html] = await page('hrv');
  assert.equal(hrv, 'What moved it An easy day yesterday is the likely reason. '
    + 'Easy day yesterday Load 6.8, usual 11.6. 9 ms '
    + 'A short night 6:48 asleep. 8 ms '
    + 'Last meal at 7:40 PM 7 ms A pattern from the 30 days before, not proof.');
  assert.match(html, /<span class="chip sun"><svg[^>]*><path d="M1 1l5 8 5-8z"\/><\/svg>8 ms/); // down, and not the good side
  assert.match((await page('resting'))[1], /<span class="chip lime"><svg[^>]*><path d="M1 1l5 8 5-8z"\/><\/svg>3 bpm/); // down is the good side
  assert.equal((await page('breathing'))[0], 'What moved it Hard days on Sunday and Monday are the likely reason. '
    + 'Hard days on Sunday and Monday Load 14.8 and 16.2. 0.4 A pattern from the 30 days before, not proof.');
  assert.match((await page('onTime'))[0], /Friday and Saturday pulled it down\. To Friday, Jan 11 Bed 11:48 PM, up 7:28 AM\. 58% .* Last night Bed 11:20 PM, up 7:09 AM\. 78% Each night/);
  assert.match((await page('steps'))[0], /9 AM to 12 PM 1,100 steps\. Your usual is 2,500\. 1,400 fewer 7 to 9 AM Your walk was in these hours\. Your usual is 3,900\. 4,950 steps Steps are kept/);
});

test('the ends of the On time bar stay percentages, while the Sleep bar it is set like has plain numbers', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'onTime', bodyDay(k));
  assert.match(app.screen(), /<div class="micro ends"><span>40%<\/span><span>100%<\/span><\/div>/);
  assert.equal(app.run('BARS.sleep.end(40)+" "+BARS.sleep.show(84)'), '40 84');
});

test('with nothing that stands out the card is one line, and with no title there is no card', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  assert.equal(moved(app, nothingMoved(k, 'hrv')), 'What moved it Nothing stands out.');
  assert.equal(moved(app, { ok: true, id: 'hrv', k, rows: [] }), '');
  assert.equal(moved(app, { ok: true, id: 'hrv', k, rows: [], updating: true }), '');
  // two rows that part the days the same way say so
  const twins = bodyMoved(k, 'hrv');
  twins.rows[1].sameAs = 'Easy day yesterday';
  assert.match(moved(app, twins), /6:48 asleep\. The same days as “Easy day yesterday”, so either could be the reason\. 8 ms/);
  // an answer for another page changes nothing, and neither does one that cannot be read
  moved(app, nothingMoved(k, 'hrv'));
  assert.equal(moved(app, bodyMoved(k, 'resting')), 'What moved it Nothing stands out.');
  app.context.window.fuelBodyMoved('not an answer');
  assert.equal(movedCard(app), 'What moved it Nothing stands out.');
});

// docs/design/dec29-sleep-causes, section 2
test('a late bedtime has its own row, and says when late and short nights were mostly the same ones', async () => {
  const { app, k } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  assert.equal(moved(app, lateMoved(k, 'hrv')), 'What moved it A late bedtime is the likely reason. '
    + 'Asleep at 12:30 AM 1:20 after your usual of 11:10 PM. 7 ms '
    + 'Hard day yesterday Load 14.5, usual 11.6. 5 ms '
    + 'Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.');
  // the clock of sleep on time, and down is not the good side
  const row = app.screen().match(/<div class="brow mrow">(?:(?!<div class="brow mrow">)[\s\S])*?Asleep at 12:30 AM[\s\S]*?<\/span><\/div>/)[0];
  assert.ok(row.startsWith('<div class="brow mrow">' + app.run('bicon("ontime")')));
  assert.match(row, /<span class="chip sun"><svg[^>]*><path d="M1 1l5 8 5-8z"\/><\/svg>7 ms/);
  await app.tap('cardClose');
  await openReading(app, 'resting', bodyDay(k));
  assert.equal(moved(app, lateMoved(k, 'resting')), 'What moved it A late bedtime or a short night is the likely reason. '
    + 'Asleep at 12:30 AM 1:20 after your usual of 11:10 PM. 4 bpm '
    + 'A short night 6:15 asleep. Mostly the same nights as “Asleep at 12:30 AM”, so either could be the reason. 3 bpm '
    + 'Patterns from your own nights, not proof. Bedtime is counted over 90 days, the others over 30.');
  // the very same days win over mostly the same nights: one sentence, never two
  const both = lateMoved(k, 'resting');
  both.rows[1].sameAs = 'Asleep at 12:30 AM';
  const said = moved(app, both);
  assert.match(said, /6:15 asleep\. The same days as “Asleep at 12:30 AM”, so either could be the reason\. 3 bpm/);
  assert.doesNotMatch(said, /Mostly the same nights/);
});

test('What moved it says when it could not be worked out, asks again, and stays away while there is no usual or no reading of today', async () => {
  const { app, k, phone } = await openBody();
  await openReading(app, 'hrv', bodyDay(k));
  app.context.window.fuelBodyMoved(JSON.stringify({ ok: false, id: 'hrv', k }));
  assert.match(words(app.screen()), /What moved it could not be worked out\. Unlock the phone, then tap Try again\. Try again What you can do/);
  phone.moves.length = 0;
  await app.tap('readingAsk');
  assert.deepEqual(phone.moves, [`hrv ${k}`]);
  assert.doesNotMatch(words(app.screen()), /could not be worked out/);
  // new readings on the phone ask again
  phone.moves.length = 0;
  app.context.window.fuelScoresChanged(true);
  assert.deepEqual(phone.moves, [`hrv ${k}`]);
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(k, 'hrv')));
  assert.notEqual(moved(app, bodyMoved(k, 'hrv')), '');
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { updating: true, at: Date.now() })));
  assert.equal(movedCard(app), '');
  await app.tap('cardClose');
  const learning = bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id, value }) => ({ id, value })) });
  await openReading(app, 'hrv', learning, { ...NOTHING_IN_IT, nights: 3, nightsNeeded: 7 });
  assert.equal(moved(app, nothingMoved(k, 'hrv', 'Too few days to compare yet.')), '');
});

test('burn names the program day and adds the kcal of another app\'s workout in those hours', async () => {
  const { app, k } = await openBody();
  const time = (h, m) => app.run(`parseD('${k}').setHours(${h},${m})`);
  const walk = { name: 'Walking', load: 3.4, start: time(7, 30), end: time(8, 5) };
  const lift = { name: 'Strength training', load: 9.8, sets: 18, fuel: true, start: time(12, 10), end: time(13, 10) };
  const day = bodyDay(k, { workouts: [walk, lift] });
  app.run(`S.workouts['${k}']=[{name:'Walking',min:35,kcal:160},{name:'Strength training',min:60,kcal:420}]`);
  await openReading(app, 'burn', day);
  let said = moved(app, bodyMoved(k, 'burn'));
  assert.match(said, /12 to 2 PM Your mTOR workout was in these hours\. Your usual is 390\. 570 kcal 7 to 9 AM Your walk was in these hours\. Your usual is 220\. 370 kcal/);
  assert.match(said, /Walk, 7:30 to 8:05 AM Its own kcal from moving, as Apple Health has it\. 160 kcal Totals are/);
  assert.doesNotMatch(said, /420/); // a workout done in mTOR has none of its own
  // a program day has its own name
  await addProgramTo(app);
  app.run(`{const b=S.training.blocks['made-up-a'],id=Object.keys(b.program.exercises)[0];b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:id,name:'x',weight:20,reps:9,done:true,date:'${k}',at:${lift.start + 6e4}});render()}`);
  assert.ok(movedCard(app).includes(`${firstDay(app)} was in these hours.`));
  // never a fourth row, none for a workout outside the hours named, and none when nothing stands out
  const rows = bodyMoved(k, 'burn').rows;
  assert.doesNotMatch(moved(app, bodyMoved(k, 'burn', { rows: [...rows, { ...rows[1], name: '9 to 11 AM', from: 9, to: 11 }] })), /Its own kcal/);
  assert.doesNotMatch(moved(app, bodyMoved(k, 'burn', { rows: [rows[0]] })), /Its own kcal/);
  assert.equal(moved(app, nothingMoved(k, 'burn')), 'What moved it Nothing stands out.');
});

test('burn names the program day for sets ticked in a workout another app recorded', async () => {
  const { app, k } = await openBody();
  const time = (h, m) => app.run(`parseD('${k}').setHours(${h},${m})`);
  const lift = { name: 'Strength training', load: 9.8, sets: 18, start: time(12, 10), end: time(13, 10) };
  await addProgramTo(app);
  app.run(`{const b=S.training.blocks['made-up-a'],id=Object.keys(b.program.exercises)[0];b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:id,name:'x',weight:20,reps:9,done:true,date:'${k}',at:${lift.start + 6e4}})}`);
  await openReading(app, 'burn', bodyDay(k, { workouts: [lift] }));
  moved(app, bodyMoved(k, 'burn'));
  assert.ok(movedCard(app).includes(`${firstDay(app)} was in these hours.`));
});

test('on Sleep the bedtime is in "What cost you most", and only the meal is a pattern', async () => {
  const { app, k, phone } = await openSleep();
  assert.equal(phone.moves.at(-1), `sleep ${k}`);
  assert.equal(moved(app, bodyMoved(k, 'sleep')), 'What moved it An early last meal is the likely reason. Last meal at 7:40 PM 6 A pattern from the 30 days before, not proof.');
  assert.deepEqual(cards(app).map(c => c[0]).slice(-3), ['How it has moved', 'What moved it', 'What you can do']);
  // with no pattern there is no card, whatever the bedtime cost
  moved(app, nothingMoved(k, 'sleep'));
  assert.equal(movedCard(app), '');
  const sleep = more => app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k), more)));
  sleep({ bedOff: -75 });
  assert.equal(movedCard(app), '');
  moved(app, bodyMoved(k, 'sleep'));
  sleep({ bedOff: undefined, usualBed: undefined, usual: undefined, nights: 2, nightsNeeded: 7 });
  assert.equal(movedCard(app), '');
});

test('Sleep opens from hours of sleep and from its bar on ATP, and goes back there', async () => {
  const storage = bodyStorage();
  storage.setItem('fuel.body.rows', '["asleep"]');
  const { app, k, phone } = await openBody(sleepDay, storage);
  await app.tap('cardOpen', { id: 'sleep' });
  await app.tap('cardClose');
  await app.tap('readyOpen');
  assert.match(app.screen(), /<button class="why" data-a="cardLink" data-id="sleep">[\s\S]*?Open Sleep</);
  phone.sleeps.length = 0;
  await app.tap('cardLink', { id: 'sleep' });
  assert.deepEqual(phone.sleeps, [k]);
  assert.match(app.screen(), /<h1>Sleep<\/h1>/);
  assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to ATP"/);
  await app.tap('cardClose');
  assert.match(app.screen(), /<h1>ATP<\/h1>/);
  assert.match(app.screen(), /data-a="readyClose" data-back aria-label="Back to Today"/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
});

// docs/today-pages: the design of the page behind each card on Today. The script that draws it holds made-up figures and
// words, and they have to follow the app's own rules.
const todayDoc = read('docs/today-pages.md');
const scoreRules = () => JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json'));
let todayBoards;
function drawTodayPages() {
  if (todayBoards) return todayBoards;
  const dir = mkdtempSync(join(tmpdir(), 'today-pages-'));
  try {
    const script = fileURLToPath(new URL('../docs/today-pages/source/gen.py', import.meta.url));
    const root = fileURLToPath(new URL('..', import.meta.url)), out = join(dir, 'out');
    // the drawings it reuses write pictures of their own into temporary folders, which go with this one
    execFileSync('python3', ['-I', '-B', script, root, out], { env: { ...process.env, TMPDIR: dir } });
    todayBoards = Object.fromEntries(readdirSync(out).map(f => [f.replace('.html', ''), readFileSync(join(out, f), 'utf8').split('<body>')[1]]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return todayBoards;
}
// one phone of a board, from its caption to the next, and its words
function todayDrawn(board, title) {
  const part = drawTodayPages()[board].split('<p class="cap"><b>').find(p => p.startsWith(`${title}</b>`));
  assert.ok(part, `${board} has a phone "${title}"`);
  return part;
}
const todayPhone = (board, title) => pictureWords(todayDrawn(board, title))
  .replaceAll('&rsquo;', '’').replaceAll('&deg;', '°').replaceAll('&ndash;', '–').replace(/\s+/g, ' ');

test('the Sleep on time page is drawn around the mean of 7 nights, as its tile is', () => {
  const nights = [...todayDrawn('04-six-readings', 'Sleep on time').matchAll(/class="b">(\d+)<\/text>/g)].map(m => +m[1]);
  assert.equal(nights.length, 7);
  const mean = Math.round(nights.reduce((a, b) => a + b) / 7), page = todayPhone('04-six-readings', 'Sleep on time');
  assert.match(page, new RegExp(`Sleep on time ${mean} % `));
  assert.match(todayPhone('01-what-you-can-tap', 'Today, with the arrows'), new RegExp(`Sleep on time ${mean} % `));
  assert.match(page, /as the mean of your last 7 nights\./);
  assert.match(page, /last 7 nights your usual/);
  assert.doesNotMatch(page, /last night your usual|Last 7 nights \d+%/);
  assert.match(page, /Last night Bed 11:20 PM, up 7:09 AM\. One of the seven\./);
  assert.match(todayDoc, /\*\*Sleep on time is a mean of 7 nights\*\*/);
});

test('the Wrist temperature page says a notice needs more than its 0.5 °C', () => {
  // the app also needs the night to be far outside how much the nights differ (BodyScores.swift, warnings)
  const { wristDegrees, spreads } = scoreRules().warning;
  const page = todayPhone('11-three-more', 'Wrist temperature');
  assert.ok(page.includes(`A notice on Today needs two things: more than ${wristDegrees} °C above it, and far more than your nights usually differ. A night below it never shows one.`), page);
  assert.doesNotMatch(page, /from it shows a notice|no notice/);
  assert.match(page, /never a notice/);
  assert.ok(todayDoc.includes(`within ${wristDegrees} °C of your usual, where Today never shows a notice.`));
  assert.ok(todayDoc.includes(`more than ${spreads} spreads above your usual`));
  assert.ok(todayDoc.includes('A night below your usual never shows a notice'));
});

test('the Steps and Burn pages use no figure the phone does not keep', () => {
  // steps and burn are kept by the hour, and a workout done in mTOR has no kcal
  const steps = todayPhone('04-six-readings', 'Steps'), burn = todayPhone('04-six-readings', 'Burn');
  assert.doesNotMatch(steps, /steps a minute|3,900 steps/);
  assert.match(steps, /7 to 9 AM .* 4,450 steps/);
  assert.doesNotMatch(burn, /380 kcal|12:00 to 1:10 PM/);
  assert.match(burn, /12 to 2 PM .* 570 kcal/);
  assert.match(burn, /A workout done in mTOR has no kcal of its own\./);
  assert.match(todayDoc, /\*\*Not kept:\*\* the steps of one walk, and the kcal of a workout done in mTOR\./);
});

// The drawings of the live card of Dec 26, 2026, which Tor with the live number replaced on Jan 1, 2027.
test('the drawn live ATP card says how late it can be, and the page now never calls an old number "Right now"', () => {
  assert.match(todayPhone('05-atp', 'ATP'), /Right now 50 .* an hour late, or later\./);
  const old = todayPhone('05-atp', 'When it is not fresh');
  assert.doesNotMatch(old, /Right now|watch face/);
  assert.match(old, /earlier today It was 60, Go, at 9:40 AM\./);
  assert.match(old, /Nothing from today yet\. The last one was 60, on Mon, Jan 14/);
  assert.match(old, /No live number yet\. It comes from your watch\. Open mTOR on the watch\./);
  assert.match(todayDoc, /"Earlier today", "It was 64 at 9:40 AM\." and "mTOR has no newer readings from Apple Health yet\."/);
  assert.doesNotMatch(todayDoc, /up to an hour old/);
});

test('the walk page says its easy minutes count nothing, and not that every minute was steady', () => {
  const walk = todayPhone('08-workout', 'A walk');
  assert.doesNotMatch(walk, /Every minute|Steady all the way/);
  assert.match(walk, /Mostly steady: .* Most minutes were steady\. .* the easy ones count nothing\./);
  assert.match(walk, /Easy, counts nothing 6 min/);
});

test('the Steps page does not say that steps add to Load', () => {
  const steps = todayPhone('04-six-readings', 'Steps');
  assert.doesNotMatch(steps, /They add to Load/);
  assert.match(steps, /Steps are in none of the three scores\. A brisk walk can add to Load through heart rate\./);
});

test('the Load page’s shares and walk estimate follow the rule in scores.json', () => {
  const { curveScale, curvePoints } = scoreRules().load;
  const points = load => (Math.exp(load / curveScale) - 1) * curvePoints;
  const load = p => Math.round(curveScale * Math.log(1 + p / curvePoints) * 10) / 10;
  const share = v => Math.round(points(v) / points(12.6) * 100), push = share(11.2), walk = share(3.4);
  const page = todayPhone('07-load', 'Load');
  assert.match(page, new RegExp(`Push day, 70 minutes ${push}% Walk, 35 minutes ${walk}% The rest of the day ${100 - push - walk}%`));
  assert.ok(push >= 65 && push < 90);
  assert.match(page, /Push day did most of the work\./);
  const adds = (load(points(12.6) + points(3.4) * 30 / 35) - 12.6).toFixed(1); // 30 more minutes of the 35 minute walk
  assert.ok(page.includes(`An easy 30 minute walk adds about ${adds} from here.`), adds);
});

test('the ATP page keeps the 7 night trend, today’s Load card and tonight’s bedtime, in the built order', () => {
  const page = todayPhone('05-atp', 'ATP');
  assert.match(page, /Heart rate variability over 7 nights: down\./);
  assert.match(page, /Today Aim for Load 11\.5 to 14\.5 0 12\.6 so far 21 Push day brought 11\.2\./);
  assert.match(page, /Tonight Asleep by 10:45 PM .* Today’s Load adds 6 minutes\./);
  const at = ['This morning', 'Right now', 'Last 7 days', 'What made', 'Today Aim', 'Tonight'].map(words => page.indexOf(words));
  assert.ok(at.every((place, i) => place > (at[i - 1] ?? -1)), String(at));
});

test('the ATP, Load and workout pages are drawn for a day without their number', () => {
  const atpPage = todayPhone('12-no-score', 'ATP, no score');
  assert.match(atpPage, /No ATP today: no sleep was recorded last night\. .* No live number today\./);
  assert.doesNotMatch(atpPage, /What made|Aim for Load/);
  const noAim = todayPhone('12-no-score', 'Load, no aim yet');
  assert.match(noAim, /No aim yet The aim starts after 7 days of Load\./);
  assert.doesNotMatch(noAim, /Aim 11\.5/);
  assert.match(todayPhone('12-no-score', 'Load, no Load'), /No Load yet today\./);
  assert.match(todayPhone('12-no-score', 'No heart rate'), /No heart rate for this walk\. .* Its effort score did\./);
  assert.match(todayPhone('12-no-score', 'No Load'), /That is not zero\./);
  assert.match(todayPhone('12-no-score', 'Not read yet'), /Done, 9 sets\. Not read yet\./);
  // the aim comes from ATP, so a day with none has no aim on Today either
  assert.doesNotMatch(todayPhone('09-no-reading', 'Today'), /aim/);
});

test('wrist temperature, VO2 max and weight have pages and words of their own', () => {
  for (const title of ['Wrist temperature', 'VO2 max', 'Weight']) {
    const page = todayPhone('11-three-more', title).split('Tue, Jan 15')[1]; // the screen, without its caption
    assert.match(page, /Against your usual .* How it has moved .* What you can do/, title);
    assert.doesNotMatch(page, /What moved it/, title);
    assert.match(todayDoc, new RegExp(`\n\\| ${title} \\|`), title);
  }
  assert.match(todayPhone('11-three-more', 'VO2 max'), /It has no normal range\./);
  assert.match(todayPhone('11-three-more', 'Weight'), /Weight chart On Progress/);
  assert.doesNotMatch(todayDoc, /not drawn|still to write/);
});

test('the Sleep page holds no bedtime pattern against Sleep, and keeps the cut-off for a pattern', () => {
  const why = todayPhone('06-sleep', 'Sleep').split('What moved it')[1].split('What you can do')[0];
  assert.doesNotMatch(why, /Asleep before/);
  assert.match(why, /It is part of the score, under On time\./);
  const gaps = [...why.matchAll(/Sleep (\d+) (?:higher|lower)/g)].map(m => +m[1]);
  assert.ok(gaps.length && gaps.every(gap => gap >= scoreRules().habits.leastGap), String(gaps));
});

// docs/today-pages.md, task 7: a page for each walk and workout in My day
const rowOf = (app, name) => app.screen().match(new RegExp(`data-id="workout" data-w="([^"]+)" data-name="${name}"`))?.[1];
const workoutBack = (app, reply) => app.context.window.fuelBodyWorkout(JSON.stringify(reply));
// Opens the page of the row `name`, and answers it as the app would when `health` is its name in Health.
async function openWorkout(app, day, name, health = name, more = {}) {
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('cardOpen', { id: 'workout', w: rowOf(app, name), name });
  if (health) workoutBack(app, bodyWorkout(day, health, more));
  return words(app.screen());
}
// The made-up walk and lifting of the pictures, with the lifting done as the program's first day.
async function twoWorkouts(more) {
  const { app, k, phone } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  const day = bodyDay(k, more);
  app.context.window.fuelBody(JSON.stringify(day));
  return { app, k, phone, day, lift: firstDay(app), date: app.run(`niceDate('${k}')`) };
}
const onlyWalk = (k, walk = {}) => ({ workouts: [{ ...bodyDay(k).workouts[0], ...walk }] });

test('a walk opens a page with its Load, its usual, its heart rate, what made it, the last three and what to do', async () => {
  const { app, k, phone } = await openBody(), date = app.run(`niceDate('${k}')`), day = bodyDay(k);
  const said = await openWorkout(app, day, 'Walk', 'Walking');
  assert.deepEqual(phone.workouts.at(-1), [k, day.workouts[0].start, 'Walking'], 'the app is asked by the name in Health');
  assert.ok(said.startsWith(`${date} Walk 3.4 Load 7:30 to 8:05 AM, 35 minutes 0.3 above your usual walk, 3.1. Heart rate Mostly Zone 3: mean 100 bpm, top 111.`), said);
  assert.match(said, /What made 3\.4 Zone 3 made most of it\. 1 2 3 Zone 1, under 84 bpm 6 min Zone 2, 84 to 102 bpm 8 min Zone 3, 103 to 128 bpm 21 min No minutes in Zones 4 and 5 Zone 1 counts nothing for Load\. The higher the zone, the more a minute counts: Zone 5 counts most\. The zones are mTOR’s own, because mTOR could not get five from Apple Health\. The last three /);
  assert.match(said, /The last three About the same each time\. \w{3}, \w{3} \d+ 3\.1 Load \w{3}, \w{3} \d+ 2\.9 Load \w{3}, \w{3} \d+ 3\.3 Load/);
  assert.match(said, /What you can do Nothing to change\. This one stayed under 129 bpm\. A walk like that fits every day, also on Rest\.$/);
  assert.match(app.screen(), /<svg role="img" aria-label="Heart rate from 7:30 to 8:05 AM\. Mean 100 bpm, top 111\. 6 minutes in Zone 1, 8 minutes in Zone 2, 21 minutes in Zone 3\."/);
  assert.match(app.screen(), /<rect class="z1"[\s\S]*<rect class="z5"[\s\S]*<polyline/);
  assert.doesNotMatch(said, /kcal|Train|undefined|NaN|null/);
});

test('a workout from another app shows its kcal, and one done in mTOR shows none and has a row to its sets', async () => {
  const run = { name: 'Running', load: 9.2, start: bodyDay('2026-01-15').workouts[0].start };
  const { app, k } = await openBody(), mine = bodyDay(k).workouts[0];
  app.run(`(S.workouts['${k}']=[{name:'Running',min:35,kcal:310}])`);
  const day = bodyDay(k, { workouts: [{ name: run.name, load: run.load, start: mine.start, end: mine.end }] });
  const said = await openWorkout(app, day, 'Run', 'Running');
  assert.match(said, /Run 9\.2 Load 7:30 to 8:05 AM, 35 minutes, 310 kcal/);
  assert.doesNotMatch(said, /Open the sets in Train/);

  const two = await twoWorkouts();
  two.app.run(`(S.workouts['${two.k}']=[{name:'Strength training',min:70,kcal:420}])`);
  two.app.run(`S.log['${two.k}']={entries:[]}`);
  const lifted = await openWorkout(two.app, two.day, two.lift, 'Strength training');
  assert.ok(lifted.startsWith(`${two.date} ${two.lift} 11.2 Load 5:10 to 6:20 PM, 18 sets, 70 minutes 0.3 above your usual ${two.lift}, 10.9.`), lifted);
  assert.match(lifted, /What made 11\.2 Heart rate gave 9\.6\. Lifting added the rest, because heart rate undercounts lifting\./);
  assert.doesNotMatch(lifted, /Load came from/, 'every minute has a heart rate');
  assert.match(lifted, /What you can do Food is what is left\. You have \d+ g of protein to go today\. Open the sets in Train/);
  assert.doesNotMatch(lifted, /kcal/);
  await two.app.tap('openWorkout', two.app.json(`(t=>({b:t.b,c:t.c,d:t.d}))(trainedDay('${two.k}',bodyDays['${two.k}'].workouts[1]))`));
  assert.equal(two.app.run('ui.tab'), 'train');
});

// The answer for minutes at these heart rates: [how many, bpm], and null for minutes with none.
const beatsOf = (...runs) => runs.flatMap(([n, bpm]) => Array(n).fill(bpm));

test('the words match the minutes', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const said = async (runs, more) => { const page = await openWorkout(app, day, 'Walk', 'Walking', { beats: beatsOf(...runs), ...more }); await app.tap('cardClose'); return page; };
  assert.match(await said([[30, 80], [5, 90]]), /Mostly Zone 1: mean.*What made 3\.4 Zone 2 made all of it\. 1 2 Zone 1, under 84 bpm 30 min Zone 2, 84 to 102 bpm 5 min No minutes in Zones 3, 4 and 5 /);
  assert.match(await said([[35, 160]]), /Mostly Zone 5: mean.*Zone 5 made all of it\./);
  assert.match(await said([[20, 90], [15, 160]]), /Mostly Zone 2.*Zone 5 made most of it, though it had fewer minutes\./);
  assert.match(await said([[10, 90], [25, 110]]), /Mostly Zone 3.*Zone 3 made most of it\. /);
  assert.match(await said([[13, 80], [12, 100], [10, 110]]), /Part Zone 1, part Zone 2: mean/);
  assert.match(await said([[60, 100], [25, 110], [9, 135]]), /made more of it than any other zone/);
  const easy = await said([[35, 80]]);
  assert.match(easy, /Mostly Zone 1.*Every minute was under 84 bpm, too easy to count\./);
  assert.match(await said([[5, 80], [25, 110], [5, 140]]), /What you can do Nothing to change\.$/, 'a walk with hard minutes');
});

test('minutes with no heart rate keep their own row, and the zones add up to the rest', async () => {
  const { app, k } = await openBody();
  const beats = beatsOf([4, 80], [11, null], [20, 110]);
  const said = await openWorkout(app, bodyDay(k), 'Walk', 'Walking', { beats });
  assert.match(said, /Zone 1, under 84 bpm 4 min Zone 3, 103 to 128 bpm 20 min No heart rate 11 min No minutes in Zones 2, 4 and 5 /);
  assert.match(said, /Load came from heart rate, which covered 24 of the 35 minutes\./);
  assert.doesNotMatch(said, /A walk like that/, 'not all of it was seen');
  assert.equal(app.screen().match(/<polyline/g).length, 2, 'the line has a gap');
  const widths = [...app.screen().match(/class="wbar"[\s\S]*?<\/div>/)[0].matchAll(/class="(\w+)" style="width:([\d.]+)%">(\d?)</g)];
  assert.deepEqual(widths.map(m => [m[1], m[3]]), [['z1', '1'], ['z3', '3'], ['gap', '']]);
  assert.ok(Math.abs(widths.reduce((sum, m) => sum + +m[2], 0) - 100) < .5);
});

test('with Apple’s zones the card says where inside a zone Load starts to count', async () => {
  const { app, k } = await openBody(), day = bodyDay(k), limits = [129, 142, 154, 167];
  const said = async (beats, more) => { const page = await openWorkout(app, day, 'Walk', 'Walking', { beats, limits, ...more }); await app.tap('cardClose'); return page; };
  const most = 'The higher the zone, the more a minute counts: Zone 5 counts most. The zones are yours from Apple Health.';
  const walk = await said(beatsOf([6, 80], [29, 100]));
  assert.ok(walk.includes('Zone 1 made all of it. 1 Zone 1, under 129 bpm 35 min No minutes in Zones 2, 3, 4 and 5'), walk);
  assert.ok(walk.includes(`Zone 1 counts only from 84 bpm, as 29 of its 35 minutes did. ${most}`), walk);
  assert.doesNotMatch(walk, /mTOR’s own/);
  assert.ok((await said(beatsOf([35, 100]))).includes('as all 35 of its minutes did.'));
  assert.ok((await said(beatsOf([35, 70]))).includes('Zone 1 counts only from 84 bpm, and none of its minutes got there.'));
  assert.ok((await said(beatsOf([35, 135]))).includes('Zone 1 counts only from 84 bpm. The higher'));
  // limits he set himself, low enough that counting starts in the third or in the last
  assert.ok((await said(beatsOf([35, 90]), { limits: [60, 80, 100, 120] })).includes('Zones 1 to 2 count nothing for Load. Zone 3 counts only from 84 bpm, as all 35 of its minutes did.'));
  const last = await said(beatsOf([35, 90]), { limits: [50, 60, 70, 71] });
  assert.ok(last.includes('Zone 5, 71 bpm and up 35 min No minutes in Zones 1, 2, 3 and 4') && !last.includes('The higher the zone'), last);
});

test('mTOR’s own zones never claim that Apple Health has none', async () => {
  // The app sends the same answer when Health has no zones, when its limits do not make five and when the read failed.
  const { app, k } = await openBody();
  const said = await openWorkout(app, bodyDay(k), 'Walk', 'Walking');
  assert.match(said, /The zones are mTOR’s own, because mTOR could not get five from Apple Health\./);
  assert.doesNotMatch(said, /gave none|has none|yours from Apple Health/);
});

test('a lift says its zones, and that the low one still has its lifting', async () => {
  const two = await twoWorkouts();
  const said = await openWorkout(two.app, two.day, two.lift, 'Strength training');
  assert.match(said, /Zone 1, under 84 bpm 14 min Zone 2, 84 to 102 bpm 21 min Zone 3, 103 to 128 bpm 28 min Zone 4, 129 to 153 bpm 7 min No minutes in Zone 5 Zone 1 adds no heart rate points\./);
  await two.app.tap('cardClose');
  const low = await openWorkout(two.app, two.day, two.lift, 'Strength training', { beats: beatsOf([70, 75]), heartLoad: 0 });
  assert.match(low, /Lifting made it\. Every minute of heart rate was under 84 bpm, too easy to count\./);
});

test('the key under the chart stays only when a band has no number', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const chart = async more => {
    await openWorkout(app, day, 'Walk', 'Walking', more);
    const numbers = [...app.screen().matchAll(/<text class="v"[^>]*>(\d)</g)].map(m => m[1]).join('');
    const key = app.screen().match(/<div class="legend zkey"[\s\S]*?<\/div>/)?.[0].replace(/<[^>]+>/g, '');
    await app.tap('cardClose');
    return [numbers, key];
  };
  assert.deepEqual(await chart(), ['12345', undefined]);
  // a zone 3 bpm wide under a top of 190: its band is too low for its number
  assert.deepEqual(await chart({ beats: beatsOf([34, 100], [1, 190]), limits: [129, 132, 154, 167] }), ['1345', 'Zone12345']);
});

test('with minutes in every zone there is a row for each and no line for the rest', async () => {
  const { app, k } = await openBody();
  const said = await openWorkout(app, bodyDay(k), 'Walk', 'Walking', { beats: beatsOf([7, 80], [7, 100], [7, 110], [7, 140], [7, 160]) });
  assert.match(said, /Zone 1, under 84 bpm 7 min .* Zone 5, 154 bpm and up 7 min Zone 1 counts nothing/);
  assert.doesNotMatch(said, /No minutes in/);
});

test('the zones take the chosen Load color', async () => {
  const { app, k } = await openBody();
  await openWorkout(app, bodyDay(k), 'Walk', 'Walking');
  for (const [pick, name] of [['grape', 'grape'], ['jade', 'jade'], ['spring', 'spring-green'], ['sunny', 'sunny'], ['turquoise', 'turquoise']]) {
    app.run(`(S.settings.loadColour='${pick}',render())`);
    assert.equal(app.screen().split(`<div class="zoned" style="--zone:var(--load-${name});--zone-pale:var(--load-${name}-pale)">`).length, 3, 'the chart and the card');
  }
});

test('the usual, the last three and the day\'s Load say what they can, and repeat nothing above them', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const said = async (more, d = day) => { const page = await openWorkout(app, d, 'Walk', 'Walking', more); await app.tap('cardClose'); return page; };
  assert.match(await said({ usual: 3.4 }), /The same as your usual walk, 3\.4\./);
  assert.match(await said({ usual: 4 }), /0\.6 under your usual walk, 4\.0\./);
  assert.match(await said({ usual: undefined, usualCount: 1 }), /A usual walk takes 3 earlier ones in 30 days\. 1 is in\./);
  assert.match(await said({ last: [] }), /Before this one No earlier walk with a Load in the last 90 days\./);
  const at = (...loads) => ({ last: loads.map((load, i) => ({ k: day.k, load })) });
  assert.match(await said(at(3)), /The one before Only one earlier walk in the last 90 days\./);
  assert.match(await said(at(6, 3)), /The last two The later one was higher\./);
  assert.match(await said(at(3, 6)), /The last two The later one was lower\./);
  assert.match(await said(at(6, 4, 2)), /Rising each time\./);
  assert.match(await said(at(2, 4, 6)), /Falling each time\./);
  assert.match(await said(at(3, 6, 2)), /They differ from time to time\./);
  const alone = bodyDay(k, { ...onlyWalk(k), load: 3.4 });
  assert.doesNotMatch(await said({}, alone), /Today’s Load is/, 'the day’s Load is the number at the top');
});

test('a workout with no heart rate takes its Load from the effort score and says so, with no line', async () => {
  const { app, k } = await openBody(), day = bodyDay(k, onlyWalk(k));
  const bare = { covered: 0, beats: undefined, mean: undefined, top: undefined, zones: undefined, hard: 0, heartLoad: undefined, effort: 4, estimated: false };
  const said = await openWorkout(app, day, 'Walk', 'Walking', bare);
  assert.match(said, /Heart rate No heart rate for this walk\. The watch may have been off\. What made 3\.4 Its effort score did\. 4 of 10, for all 35 minutes\./);
  assert.match(said, /Nothing to change\. Wear your watch on the walk, so heart rate can set its Load\./);
  assert.doesNotMatch(app.screen(), /hrchart|class="wbar"/);
  await app.tap('cardClose');
  assert.match(await openWorkout(app, day, 'Walk', 'Walking', { ...bare, estimated: true }), /Apple’s estimate, 4 of 10/);
  await app.tap('cardClose');
  const thin = await openWorkout(app, day, 'Walk', 'Walking', { effort: 4, covered: 9, beats: beatsOf([9, 90], [26, null]) });
  assert.match(thin, /Too little heart rate to draw\. It covers 9 of the 35 minutes\. The watch may have been off\./);
  assert.doesNotMatch(app.screen(), /hrchart/);
});

test('with no heart rate and no effort score there is no Load, which is not zero', async () => {
  const { app, k } = await openBody(), day = bodyDay(k, onlyWalk(k, { load: undefined }));
  const bare = { load: undefined, covered: 0, beats: undefined, mean: undefined, top: undefined, zones: undefined, hard: 0, heartLoad: undefined };
  const said = await openWorkout(app, day, 'Walk', 'Walking', bare);
  assert.match(said, /Walk –– Load 7:30 to 8:05 AM, 35 minutes No Load for this walk\. That is not zero\. Heart rate No heart rate and no effort score\. So there is nothing to work its Load out from\. What you can do Give it an effort score\. Set one in Apple’s Fitness app\. mTOR then gives the walk a Load\.$/);
  assert.doesNotMatch(said, /What made|The last|\b0 Load/);
});

test('a lift with no heart rate still has its lifting, and one with no length says why it has no Load', async () => {
  const two = await twoWorkouts();
  const bare = { covered: 0, beats: undefined, mean: undefined, top: undefined, zones: undefined, hard: 0, heartLoad: undefined };
  const said = await openWorkout(two.app, two.day, two.lift, 'Strength training', bare);
  assert.match(said, /Heart rate No heart rate for this workout\..*What made 11\.2 Lifting made it: there is no heart rate to add\. Load came from lifting time alone, 2\.4 points a minute\./);
  await two.app.tap('cardClose');
  const long = bodyDay(two.k, { workouts: bodyDay(two.k).workouts.map(({ load, ...w }) => w) });
  assert.match(await openWorkout(two.app, long, two.lift, 'Strength training', { ...bare, load: undefined }),
    /Its length cannot be trusted either, so there is nothing to work its Load out from\./);
});

test('a workout done in mTOR and not read yet shows its sets, "Not read yet" and the row to Train', async () => {
  const { app, k, phone } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  app.run(`{const b=S.training.blocks['made-up-a'];for(const q of b.sets)q.date='${k}'}`);
  const day = bodyDay(k, { ...onlyWalk(k), load: 3.4 });
  app.context.window.fuelBody(JSON.stringify(day));
  const lift = firstDay(app), asked = phone.workouts.length;
  await app.tap('cardOpen', { id: 'workout', w: 'done', name: lift });
  const sets = app.run(`todayWorkout('${k}').ticked`);
  assert.equal(words(app.screen()), `${app.run(`niceDate('${k}')`)} ${lift} –– Load Done, ${sets} sets. Not read yet. Its time and Load show once mTOR reads it from Apple Health. How it felt Not answered yet. Caffeine before Not answered Started Not known Add What you can do See what you lifted. Open the sets in Train`);
  assert.equal(phone.workouts.length, asked, 'there is nothing to ask of it');
  // it has come in since
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  assert.match(words(app.screen()), /11\.2 Load 5:10 to 6:20 PM.*Reading this workout…/);
  assert.deepEqual(phone.workouts.at(-1), [k, bodyDay(k).workouts[1].start, 'Strength training']);
  workoutBack(app, bodyWorkout(bodyDay(k), 'Strength training'));
  assert.match(words(app.screen()), /What made 11\.2/);
});

test('a workout known only from its ticks is not read yet until Apple Health is read after its end', async () => {
  const two = await twoWorkouts(), { app, k, lift, phone } = two;
  const walk = bodyDay(k).workouts[0], health = bodyDay(k).workouts[1];
  const ticked = { name: 'Sets in mTOR', start: health.start, end: health.end, load: 4.1, sets: 18, fuel: true };
  const day = bodyDay(k, { workouts: [walk, ticked] });
  const bare = { beats: undefined, covered: 0, zones: undefined, hard: 0, mean: undefined, top: undefined, heartLoad: undefined, lifting: 70 };
  let at = ticked.end - 6e5;
  phone.last = () => ({ at });
  app.run('S.healthRead=null');
  const notRead = `${two.date} ${lift} –– Load Done, 18 sets. Not read yet. Its time and Load show once mTOR reads it from Apple Health. How it felt Not answered yet. Caffeine before Not answered Started Not known Add What you can do See what you lifted. Open the sets in Train`;
  assert.equal(await openWorkout(app, day, lift, null), notRead);
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR', bare));
  assert.equal(words(app.screen()), notRead);
  // some heart rate is in: it shows as it is
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR'));
  assert.match(words(app.screen()), /4\.1 Load .*Heart rate/);
  // read after its end, and Health had none
  workoutBack(app, bodyWorkout(day, 'Sets in mTOR', bare));
  at = ticked.end + 6e4;
  app.run('render()');
  assert.match(words(app.screen()), /4\.1 Load .*No heart rate for this workout\. The watch may have been off\./);

  // Health's own replaces it while the page is open, also after an answer that failed
  app.context.window.fuelBody(JSON.stringify({ ok: false, k }));
  const real = { ...health, start: health.start - 3e5 };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [walk, real] })));
  assert.deepEqual(phone.workouts.at(-1), [k, real.start, 'Strength training']);
  assert.match(words(app.screen()), /11\.2 Load .*Reading this workout…/);
  workoutBack(app, bodyWorkout(bodyDay(k, { workouts: [walk, real] }), 'Strength training'));
  assert.match(words(app.screen()), /What made 11\.2/);
  // one with no shared minute is found by its program day; a walk that is gone moves nowhere
  const later = { ...health, start: health.end + 6e5, end: health.end + 42e5 };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [walk, later] })));
  assert.deepEqual(phone.workouts.at(-1), [k, later.start, 'Strength training']);
  await app.tap('cardClose');
  await openWorkout(app, bodyDay(k), 'Walk', 'Walking');
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [health] })));
  assert.match(words(app.screen()), /no longer in Apple Health/);
});

test('the page of a workout done in mTOR has how it felt under its Load, and a walk\'s does not', async () => {
  const two = await twoWorkouts(), { app, k, day, lift } = two;
  const page = await openWorkout(app, day, lift, 'Strength training');
  assert.match(page, /Load .*usual.*How it felt Not answered yet\. Caffeine before Not answered Started Not known Add Heart rate/);
  const at = app.screen().match(/data-a="feltOpen" data-b="([^"]+)" data-c="(\d+)" data-d="(\d+)"/);
  const ids = { b: at[1], c: at[2], d: at[3] };
  await app.tap('feltOpen', ids);
  await app.tap('feltPick', { ...ids, f: 'effort', v: '6' });
  assert.match(words(app.screen()), /How it felt Effort 6 of 10, moderate\. Caffeine before Not answered Started Not known Change/);
  await app.tap('feltPick', { ...ids, f: 'caffeine', v: '0' });
  assert.match(words(app.screen()), /Caffeine before No Started/);
  await app.tap('close');
  await app.tap('cardClose');
  assert.doesNotMatch(await openWorkout(app, day, 'Walk', 'Walking'), /How it felt|Caffeine/);
});

test('an easy walk with a gap says its minutes with a heart rate were easy', async () => {
  const { app, k } = await openBody();
  const said = await openWorkout(app, bodyDay(k), 'Walk', 'Walking', { beats: beatsOf([20, 80], [15, null]) });
  assert.match(said, /Every minute with a heart rate was under 84 bpm, too easy to count\./);
});

test('sets with no workout around them have no time and no Load', async () => {
  const two = await twoWorkouts();
  const day = bodyDay(two.k, { workouts: [{ name: 'Strength training', sets: 18, fuel: true }] });
  two.app.context.window.fuelBody(JSON.stringify(day));
  const asked = two.phone.workouts.length;
  await two.app.tap('cardOpen', { id: 'workout', w: '#0', name: two.lift });
  assert.equal(words(two.app.screen()), `${two.date} ${two.lift} –– Load 18 sets No workout was recorded around them, so there is no time and no Load. How it felt Not answered yet. Caffeine before Not answered Started Not known Add What you can do See what you lifted. Open the sets in Train`);
  assert.equal(two.phone.workouts.length, asked);
});

test('a workout\'s page says when it is still reading, updating or could not be worked out', async () => {
  const { app, k, phone } = await openBody(), day = bodyDay(k), start = day.workouts[0].start;
  assert.match(await openWorkout(app, day, 'Walk', null), /3\.4 Load 7:30 to 8:05 AM, 35 minutes Reading this workout…$/);
  workoutBack(app, { ok: true, k, start, name: 'Walking', updating: true });
  assert.match(words(app.screen()), /Updating your readings after the update\. Keep mTOR open\.$/);
  workoutBack(app, { ok: false, k, start, name: 'Walking' });
  assert.match(words(app.screen()), /This workout could not be worked out\. Unlock the phone, then tap Try again\./);
  const asked = phone.workouts.length;
  await app.tap('workoutAsk');
  assert.equal(phone.workouts.length, asked + 1);
  assert.match(words(app.screen()), /Reading this workout…/);
  // an answer for another workout draws nothing here
  workoutBack(app, bodyWorkout(day, 'Strength training'));
  assert.match(words(app.screen()), /Reading this workout…/);
  // nor one that is not an answer
  workoutBack(app, { ok: true, k: 'no day' });
  app.context.window.fuelBodyWorkout('{');
  assert.match(words(app.screen()), /Reading this workout…/);
  // the workout was deleted in Health
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [] })));
  assert.match(words(app.screen()), /Walk This workout is no longer in Apple Health\./);
});

// Moves the clock to the morning after day `k`, and opens the app again as the phone does.
function nextMorning(app, k) {
  setClock(app, app.run(`addDays('${k}',1)`) + 'T07:00:00');
  app.fire('visibilitychange');
  return app.run('today()');
}

test('a workout\'s page left open over midnight closes to Today when the day is over, and never says the workout is gone', async () => {
  for (const read of [true, false]) {
    const { app, k, day, lift } = await twoWorkouts(read ? undefined : onlyWalk('2030-01-01'));
    if (read) await openWorkout(app, day, 'Walk', 'Walking');
    else await app.tap('cardOpen', { id: 'workout', w: 'done', name: lift });
    const next = nextMorning(app, k), gone = /no longer in Apple Health|no ticked sets/;
    // with an ATP the day goes on past midnight, and its page stays
    assert.doesNotMatch(app.screen(), /<h1>Today<\/h1>/, `read ${read}`);
    assert.doesNotMatch(words(app.screen()), gone);
    app.context.window.fuelBody(JSON.stringify(emptyDay(next)));
    assert.match(app.screen(), /<h1>Today<\/h1>/, `read ${read}, the new day`);
    assert.doesNotMatch(words(app.screen()), gone);
  }
});

test('a workout\'s page of a day chosen by hand stays open over midnight', async () => {
  const { app, k } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()'), said = await openWorkout(app, bodyDay(before), 'Walk', 'Walking');
  nextMorning(app, k);
  assert.equal(words(app.screen()), said);
});

test('the back button of a workout\'s page returns to the row it was opened from', async () => {
  const two = await twoWorkouts(), { app, k, day } = two;
  app.run(`window.scrollY=640;window.scrollTo=(x,y)=>{window.went=y}`);
  for (const [name, health] of [['Walk', 'Walking'], [two.lift, 'Strength training']]) {
    const before = app.screen();
    app.run(`window.went=undefined`);
    await openWorkout(app, day, name, health);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to Today"/);
    await app.tap('cardClose');
    assert.equal(app.run('window.went'), 640, name);
    assert.equal(app.run('bodyKey()'), k);
    assert.equal(rowOf(app, name), before.match(new RegExp(`data-w="([^"]+)" data-name="${name}"`))[1]);
  }
});

test('a planned workout not done yet still opens Train', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, onlyWalk(k))));
  assert.match(app.screen(), new RegExp(`data-a="openWorkout"[^>]*>Start ${firstDay(app)}</button>`));
});

test('with too few heart rate variability readings, its page says how many there are and how many it takes', async () => {
  const { app, k } = await openBody();
  const few = { ready: undefined, band: undefined, why: 'fewHRV', hrvReadings: 12, hrvNeeded: 20 };
  const said = await openReading(app, 'hrv', without(k, 'hrv', few));
  assert.match(said, /–– Last night has 12 heart rate variability readings, and it takes 20\. Your usual/);
  assert.doesNotMatch(said, /Apple Health has none|No heart rate variability|Wear your watch/);
  await app.tap('cardClose');
  // the reason is about heart rate variability alone: another reading with no number says what it did
  assert.match(await openReading(app, 'resting', without(k, 'resting', few)), /No resting heart rate last night\. Apple Health has none for last night\..*What you can do Wear your watch tonight\./);
  await app.tap('cardClose');
  await app.tap('bodyStep', { n: -1 });
  const past = await openReading(app, 'hrv', without(app.run('addDays(today(),-1)'), 'hrv', few));
  assert.match(past, /–– That night has 12 heart rate variability readings, and it takes 20\./);
});

test('a past day\'s Sleep on time page calls its night that night', async () => {
  const { app } = await openBody();
  await app.tap('bodyStep', { n: -1 });
  const said = await openReading(app, 'onTime', bodyDay(app.run('addDays(today(),-1)')));
  assert.match(said, /Each dot is one night\. That night 78%, 3 below usual/);
  assert.doesNotMatch(said, /Last night/);
});

test('a month of readings more than 11 months old has the year on its last day only, with no tick under it', () => {
  const app = openApp();
  setClock(app, '2030-03-10T12:00:00');
  const ticks = last => {
    const chart = app.run(`chartW=260;readingChart('hrv',Array.from({length:30},(_,i)=>({k:addDays('${last}',i-29),value:60})),{label:''})`);
    return [...chart.matchAll(/<text [^>]*>((?:Jan|Feb)[^<]*)<\/text>/g)].map(m => m[1]);
  };
  assert.deepEqual(ticks('2030-02-28'), ['Jan 31', 'Feb 7', 'Feb 14', 'Feb 21', 'Feb 28']);
  assert.deepEqual(ticks('2029-02-28'), ['Jan 31', 'Feb 7', 'Feb 28, 2029']);
});

test('a past day keeps its times, its workout\'s name and its calories, wherever the phone is now', async () => {
  const was = process.env.TZ, zone = 'America/Bogota', time = (h, m) => Date.parse(`2026-05-05T${h}:${m}:00-05:00`);
  const looked = async (place, more = {}) => {
    process.env.TZ = place;
    const { app, k } = await openBody();
    const here = { zone, ...more };
    const walk = { name: 'Walking', load: 3.4, start: time('07', '30'), end: time('08', '05'), ...here };
    const lift = { name: 'Strength training', load: 9.8, sets: 18, fuel: true, start: time('12', '10'), end: time('13', '10'), ...here };
    const night = { bed: time('07', '09') - 28140000, wake: time('07', '09'), ...here };
    const day = bodyDay(k, { ...night, workouts: [walk, lift] });
    await addProgramTo(app);
    app.run(`S.workouts['${k}']=[{name:'Walking',min:35,kcal:160},{name:'Strength training',min:60,kcal:420}];
      {const b=S.training.blocks['made-up-a'],id=Object.keys(b.program.exercises)[0];b.sets.push({block:'made-up-a',cycle:0,day:0,slot:0,set:0,exercise:id,name:'x',weight:20,reps:9,done:true,date:'${k}',at:${lift.start + 6e4}})}`);
    app.context.window.fuelBody(JSON.stringify(day));
    const mine = words(app.screen().match(/id="myday">[\s\S]*?<\/div>/)[0]);
    await app.tap('cardOpen', { id: 'sleep' });
    app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k, { sleep: day.sleep }), { ...night, fell: night.bed })));
    const sleep = words(app.screen()).match(/Asleep at \d.*?\. Usual: .*?\./)[0];
    app.run('ui.card=null;render()');
    await openReading(app, 'burn', day);
    const [noon, morning] = bodyMoved(k, 'burn').rows;
    const burn = moved(app, bodyMoved(k, 'burn', { rows: [{ ...noon, begins: time('12', '00'), ends: time('14', '00') }, { ...morning, begins: time('07', '00'), ends: time('09', '00') }] }));
    return { mine, sleep, burn, name: firstDay(app) };
  };
  try {
    const home = await looked(zone);
    assert.match(home.mine, /7:30 to 8:05 AM/);
    assert.equal(home.sleep, 'Asleep at 11:20 PM. Usual: 10:50 PM.');
    assert.ok(home.burn.includes(`${home.name} was in these hours.`), home.burn);
    assert.match(home.burn, /Walk, 7:30 to 8:05 AM Its own kcal from moving, as Apple Health has it\. 160 kcal/);
    for (const place of ['Europe/Madrid', 'America/Los_Angeles']) assert.deepEqual(await looked(place), home, place);
    // with no zone, or one the browser does not know, the times are by the clock here, as before
    assert.deepEqual(await looked(zone, { zone: undefined }), home);
    assert.deepEqual(await looked(zone, { zone: 'GMT-0500' }), home);
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
});

// A workout's kind (`kindOf` in page/today.js) on the pages behind Today. Made up.
const jumpRope = k => ({ ...bodyDay(k).workouts[0], name: 'Workout', kind: 'Jump rope' });

test('a jump rope’s page says its kind, and calls the earlier ones only what they all are', async () => {
  const { app, k, phone } = await openBody(), day = bodyDay(k, { workouts: [jumpRope(k)] });
  const said = await openWorkout(app, day, 'Jump rope', 'Workout');
  assert.deepEqual(phone.workouts.at(-1), [k, day.workouts[0].start, 'Workout'], 'the app is asked by the name Load goes by');
  assert.match(said, /Jump rope 3\.4 Load 7:30 to 8:05 AM, 35 minutes 0\.3 above your usual jump rope session, 3\.1\./);
  await app.tap('cardClose');
  const mixed = await openWorkout(app, day, 'Jump rope', 'Workout', { mixed: true });
  assert.match(mixed, /Jump rope 3\.4 Load .*0\.3 above your usual workout, 3\.1\./);
});

test('the Load page and what moved it name a jump rope and a walk in the same words', async () => {
  const { app, k } = await openBody(), day = bodyDay(k, { workouts: [jumpRope(k)] });
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('cardOpen', { id: 'load' });
  const session = { name: 'Workout', kind: 'Jump rope', start: day.workouts[0].start, end: day.workouts[0].end, load: 3.4, minutes: 35, share: 53 };
  app.context.window.fuelBodyLoad(JSON.stringify(bodyLoad(k, day, { sessions: [session], rest: 47, reached: undefined })));
  const load = words(app.screen());
  assert.match(load, /Your jump rope session did just over half of the work\. Jump rope, 35 minutes 53%/);
  assert.match(load, /your jump rope session alone is 3\.4/);
  await app.tap('cardClose');
  await openReading(app, 'burn', day);
  const walk = { name: 'Walking', load: 1.2, start: day.workouts[0].start, end: day.workouts[0].end };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [walk, jumpRope(k)] })));
  app.context.window.fuelBodyMoved(JSON.stringify({ ok: true, id: 'burn', k, title: '7 to 9 AM put you ahead.', rows: [
    { id: 'hours', name: '7 to 9 AM', detail: 'Walking and Jump rope were in these hours. Your usual is 220.', value: 370, change: 150, tone: 'good', from: 7, to: 9 }] }));
  assert.match(movedCard(app), /Your walk and your jump rope session were in these hours\. Your usual is 220\./);
});

test('what moved it says a kind with a capital once for two of it, and takes nothing from another app’s copy', async () => {
  const { app, k } = await openBody(), day = bodyDay(k);
  const { start, end } = day.workouts[0], football = { name: 'Workout', kind: 'American football', load: 1.2, start, end };
  await openReading(app, 'burn', day);
  const copy = { name: 'Walking', load: 1.2, start, end, again: true };
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [copy, football, { ...football, start: start + 1 }] })));
  app.context.window.fuelBodyMoved(JSON.stringify({ ok: true, id: 'burn', k, title: '7 to 9 AM put you ahead.', rows: [
    { id: 'hours', name: '7 to 9 AM', detail: 'American football was in these hours. Your usual is 220.', value: 370, change: 150, tone: 'good', from: 7, to: 9 }] }));
  assert.match(movedCard(app), /AM Your American football session was in these hours\. Your usual is 220\./);
});

// The morning note on the Sleep page (docs/design/dec29-sleep-causes, "Fixing it later that day", picture 06).
// Opened at noon, over 4 hours after the made-up night, so Today shows its scores.
const noteCardOf = app => (words(app.screen()).match(/Your morning note (.*?) How Sleep is worked out/) || [])[1] || '';
const sheetPressed = app => [...app.sheet().matchAll(/data-q="(\w+)" data-v="(\d)" class="on" aria-pressed="true"/g)].map(m => m[1] + ' ' + m[2]);
async function sleepNote(note, more) {
  const { app, k, phone } = await openNote('12:00', sleepDay);
  if (note) app.run(`S.mornings['${k}'] = ${JSON.stringify(note)}; save()`);
  await app.tap('cardOpen', { id: 'sleep' });
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, sleepDay(k), more)));
  return { app, k, phone };
}

test('the Sleep page says what the note answered and what it left open, above "How Sleep is worked out"', async () => {
  const full = await sleepNote({ at: 1, rested: 4, drinks: false, ill: false });
  assert.equal(noteCardOf(full.app), 'Rested 4 of 5. No drinks last night. Not ill. Change it');
  assert.match(words(full.app.screen()), /The same bedtime every night costs no points\. Your morning note Rested 4 of 5\./);
  const part = await sleepNote({ at: 1, rested: 2, drinks: true });
  assert.equal(noteCardOf(part.app), 'Rested 2 of 5. Drinks last night. Not answered: ill. Change it');
  const one = await sleepNote({ at: 1, ill: true });
  assert.equal(noteCardOf(one.app), 'Ill. Not answered: how rested, drinks. Change it');
  for (const note of [{ at: 1 }, null]) { // skipped, and never asked
    const { app } = await sleepNote(note);
    assert.equal(noteCardOf(app), 'No note this morning. Add it');
  }
  assert.doesNotMatch(full.app.screen(), /btn pri/); // no lime button on the page
});

test('"Add it" opens the three questions with nothing chosen, and Save puts the answers on the page at once', async () => {
  const { app, k } = await sleepNote({ at: 1 });
  await app.tap('noteOpen');
  assert.match(words(app.sheet()), /Your morning note ✕ How rested do you feel\? 1 2 3 4 5 1 worn out 5 fully rested Drinks last night\? Yes No Ill today\? Yes No Save$/);
  assert.deepEqual(sheetPressed(app), []);
  await app.tap('noteSet', { q: 'rested', v: '2' });
  await app.tap('noteSet', { q: 'drinks', v: '1' });
  assert.deepEqual(sheetPressed(app), ['rested 2', 'drinks 1']);
  assert.deepEqual(app.json(`S.mornings['${k}']`), { at: 1 }, 'nothing is stored before Save');
  await app.tap('noteSave');
  assert.equal(app.sheet(), '');
  assert.deepEqual(JSON.parse(app.localStorage.getItem('fuel.v1')).mornings[k], { at: app.run('Date.now()'), rested: 2, drinks: true });
  assert.equal(noteCardOf(app), 'Rested 2 of 5. Drinks last night. Not answered: ill. Change it');
});

test('"Change it" starts from the answers given; a tap on a chosen one clears it, and a note with none left is a skipped one', async () => {
  const { app, k } = await sleepNote({ at: 1, rested: 4, drinks: false, ill: false });
  await app.tap('noteOpen');
  assert.deepEqual(sheetPressed(app), ['rested 4', 'drinks 0', 'ill 0']);
  await app.tap('noteSet', { q: 'ill', v: '1' });
  await app.tap('noteSet', { q: 'drinks', v: '0' });
  assert.deepEqual(sheetPressed(app), ['rested 4', 'ill 1']);
  // closed without Save, nothing changes
  await app.tap('close');
  assert.deepEqual(app.json(`S.mornings['${k}']`), { at: 1, rested: 4, drinks: false, ill: false });
  await app.tap('noteOpen');
  assert.deepEqual(sheetPressed(app), ['rested 4', 'drinks 0', 'ill 0']);
  await app.tap('noteSet', { q: 'ill', v: '1' });
  await app.tap('noteSave');
  assert.equal(noteCardOf(app), 'Rested 4 of 5. No drinks last night. Ill. Change it');
  await app.tap('noteOpen');
  for (const d of [{ q: 'rested', v: '4' }, { q: 'drinks', v: '0' }, { q: 'ill', v: '1' }]) await app.tap('noteSet', d);
  await app.tap('noteSave');
  assert.deepEqual(app.json(`S.mornings['${k}']`), { at: app.run('Date.now()') });
  assert.equal(noteCardOf(app), 'No note this morning. Add it');
});

test('an earlier day shows its note and cannot be changed; with no note, with the switch off or with no night there is no card to add one', async () => {
  const { app } = await openNote('12:00', sleepDay);
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('bodyKey()');
  app.run(`S.mornings['${y}'] = { at: 1, rested: 4, drinks: false }; save()`);
  app.context.window.fuelBody(JSON.stringify(sleepDay(y)));
  await app.tap('cardOpen', { id: 'sleep' });
  app.context.window.fuelBodySleep(JSON.stringify(bodySleep(y, sleepDay(y))));
  assert.equal(noteCardOf(app), 'Rested 4 of 5. No drinks last night.', 'no button, and no word on what was left open');
  assert.doesNotMatch(app.screen(), /noteOpen/);
  app.run(`S.mornings['${y}'] = { at: 1 }; render()`);
  assert.doesNotMatch(words(app.screen()), /morning note/);

  const off = await sleepNote(null);
  off.app.run('S.settings.morningNote = false; render()');
  assert.doesNotMatch(words(off.app.screen()), /morning note/, 'the switch is off: nothing offers a note');
  off.app.run(`S.mornings['${off.k}'] = { at: 1, rested: 3 }; render()`);
  assert.equal(noteCardOf(off.app), 'Rested 3 of 5. Not answered: drinks, ill. Change it', 'one given before stays, and can be changed');

  const none = await openNote('12:00', k => sleepDay(k, { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined }));
  await none.app.tap('cardOpen', { id: 'sleep' });
  assert.match(words(none.app.screen()), /No sleep was recorded last night\./);
  assert.doesNotMatch(words(none.app.screen()), /morning note/);
});

// docs/three-cells.md, "The pages behind the cells": the Sleep and Load pages start on the chosen card with the cell
// Today draws. What differs is the width of a line, since the cell is larger there.
const inked = (colour, shown) => `style="--load:var(--load-${colour});--load-pale:var(--load-${colour}-pale)${shown ? `;--shown:var(--${shown})` : ''}"`;
// docs/three-cells.md, "The charts of Sleep and Load"
test('the dot of the day’s chart has the colour of the Load cell, and the bars of the days have Load’s own', async () => {
  const { app, k } = await openBody();
  app.run("S.settings.loadColour='jade'");
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  await app.tap('cardOpen', { id: 'load' });
  // 12.6 inside an aim of 11.5 to 14.5, 9 under it, 15.2 over it, and a day with no aim
  for (const [more, shown] of [[{}, 'load-jade'], [{ load: 9 }, 'load-jade'], [{ load: 15.2 }, 'red'], [{ loadFrom: undefined, loadTo: undefined }, 'lilac']]) {
    const day = bodyDay(k, more);
    app.context.window.fuelBody(JSON.stringify(day));
    app.context.window.fuelBodyLoad(JSON.stringify(bodyLoad(k, day)));
    const page = app.screen();
    assert.ok(page.includes(`<div class="chart rchart daycurve" ${inked('jade', shown)}>`), `the day, ${JSON.stringify(more)}`);
    assert.ok(page.includes(`<div class="chart rchart ofload" ${inked('jade')}>`), `the days, ${JSON.stringify(more)}`);
    assert.match(page, new RegExp(`<div class="cell loadhero"[^>]*><svg class="bit load"[\\s\\S]*?<rect class="lit"[^>]*style="fill:var\\(--${shown}\\);stroke:none"`), 'as the cell');
  }
  await app.tap('readingSpan', { s: 'month' });
  assert.ok(app.screen().includes(`<div class="chart rchart ofload" id="readingchart" ${inked('jade')}>`), 'a month too');
});

test('Sleep’s charts are marked for its blue on a medium night too, and a health reading’s chart for neither score', async () => {
  const { app } = await openSleep(k => sleepDay(k, { sleep: 52 }));
  const page = app.screen();
  assert.match(page, /<svg class="bit sleep"[\s\S]*?<rect x="-10"[^>]*style="fill:var\(--sleep-blue-pale\);stroke:none"\/><rect class="lit" x="-10" y="23\.00"[^>]*style="fill:var\(--sleep-blue\);stroke:none"/);
  assert.match(page, /<div class="chart rchart ofsleep"><svg/);
  await app.tap('readingSpan', { s: 'month' });
  assert.match(app.screen(), /<div class="chart rchart ofsleep" id="readingchart"><svg/);
  await app.tap('cardClose');
  await openReading(app, 'hrv', bodyDay(app.run('today()')));
  assert.match(app.screen(), /<div class="chart rchart"><svg/);
});

test('the Sleep and Load pages start on the chosen card with Today’s cell, on every card, in every range and in each of Load’s colours', async () => {
  const { app, k } = await openBody();
  const drawing = kind => app.screen().match(new RegExp(`<svg class="bit ${kind}"[\\s\\S]*?</svg>`))[0]
    .replace(/ (role|aria-\w+)="[^"]*"/g, '').replace(/bit\d+/g, 'bit').replace(/stroke-width="(2|2\.5|4|4\.5)"/g, ''); // the line, and the light edge on Violet
  const days = [{}, { sleep: 70 }, { sleep: 52, load: 4.2 }, { sleep: 28, load: 17.3 }, { sleep: undefined, load: undefined }, { loadFrom: undefined, loadTo: undefined }, { load: 0, loadFrom: 0, loadTo: 5.5 }];
  for (const [card, colour] of [['night', 'grape'], ['soft', 'jade'], ['sunshine', 'sunny'], ['violet', 'grape'], ['violet', 'turquoise'], ['night', 'spring']]) for (const more of days) {
    const at = `${colour} on ${card}, ${JSON.stringify(more)}`, day = bodyDay(k, more);
    app.run(`S.settings.cardColour='${card}';S.settings.loadColour='${colour}'`);
    app.context.window.fuelBody(JSON.stringify(day));
    for (const [id, hero] of [['sleep', 'sleephero'], ['load', 'loadhero']]) {
      const today = drawing(id);
      await app.tap('cardOpen', { id });
      if (id === 'sleep') app.context.window.fuelBodySleep(JSON.stringify(bodySleep(k, day)));
      else app.context.window.fuelBodyLoad(JSON.stringify(bodyLoad(k, day)));
      assert.match(app.screen(), new RegExp(`<div class="cell ${hero}" data-card="${card}"><svg class="bit ${id}"`), at);
      assert.equal(drawing(id), today, `${id}: ${at}`);
      await app.tap('cardClose');
    }
  }
  // what the page says of the drawing did not change
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  await app.tap('cardOpen', { id: 'sleep' });
  assert.match(app.screen(), /<svg class="bit sleep" viewBox="0 0 56 56" role="img" aria-label="Sleep 84 of 100">/);
  await app.tap('cardClose');
  await app.tap('cardOpen', { id: 'load' });
  assert.match(app.screen(), /<svg class="bit load" viewBox="0 0 56 56" role="img" aria-label="Load 12\.6, aim 11\.5 to 14\.5">/);
});
