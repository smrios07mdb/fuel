// Body age: its row on Today and its page (page/age.js, docs/body.md "Body age"). Every number is made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fillUp, flush, importFile, memoryStorage, openApp, words } from './helpers.mjs';
import { bodyAgeReply, bodyDay, fewDays, noAge } from './browser/made-up-body.mjs';

const WEEK = '2030-01-13', LEVEL = { vo2max: 44, day: WEEK, whoopAge: 37.4, read: 37.1 };
// The iPhone app with Apple Health connected. It notes what the page asks for body age.
function phone(storage = memoryStorage()) {
  const asked = [];
  if (!storage.getItem('fuel.health')) storage.setItem('fuel.health', '1');
  const health = {
    read() {}, kinds() {}, write() {}, last: () => null, scores() {}, body() {}, bodyWeek() {}, bodyReading() {},
    bodyMoved() {}, bodyLoad() {}, bodyWorkout() {}, bodySleep() {}, apple: () => null, shareApple() {},
    bodyAge: () => asked.push('age'),
    bodyAgeLevel: (age, day) => asked.push(['level', age, day]),
    bodyBirth: () => asked.push('birth'),
  };
  const app = openApp(storage, undefined, undefined, undefined, health);
  app.asked = asked;
  app.today = app.run('today()');
  app.context.window.fuelBody(JSON.stringify(bodyDay(app.today)));
  app.answer = reply => app.context.window.fuelBodyAge(JSON.stringify(reply));
  app.level = (level = LEVEL) => app.context.window.fuelBodyAgeLevel(JSON.stringify({ ok: true, level }));
  app.run('render();askBody()');
  return app;
}
const row = app => (app.screen().match(/<button class="row hread agerow"[\s\S]*?<\/button>/) || [''])[0];
const open = async (reply, storage) => {
  const app = phone(storage);
  app.level();
  app.answer(reply ?? bodyAgeReply(WEEK));
  await app.tap('cardOpen', { id: 'age' });
  return app;
};
// what VoiceOver reads of each row of the list, and the chip drawn on it
const lines = app => [...app.screen().matchAll(/<(button|div) class="row arow"[\s\S]*?<\/\1>/g)].map(([html]) => ({
  said: words(html.match(/<span class="sr">([\s\S]*?)<\/span>/)[1]),
  chip: words(html.match(/<span class="agechip"[^>]*>([\s\S]*?)<\/span><span class="agego"/)[1]),
}));

test('Body age stands last on Today, marked an estimate, with how far it is from his real age', () => {
  const app = phone();
  assert.ok(app.asked.includes('age'), 'Today asks for it');
  assert.match(words(row(app)), /Body age estimate, against real age ––/);
  app.answer(bodyAgeReply(WEEK));
  assert.match(words(row(app)), /Body age estimate, against real age 37\.1 years 2\.9 2\.9 years younger than your real age/);
  assert.ok(app.screen().lastIndexOf('hread') < app.screen().indexOf('agerow') + 20, 'last of the rows');
  assert.match(row(app), /class="chip lime"/);
  app.answer(bodyAgeReply(WEEK, { age: 44.3, diff: 4.3 }));
  assert.match(row(app), /class="chip pink"/);
  app.answer(bodyAgeReply(WEEK, { age: 40.2, diff: 0.2 }));
  assert.match(row(app), /class="chip"/, 'within half a year it says neither');
});

test('with no age the row says why', () => {
  const app = phone();
  for (const [reply, why] of [[fewDays(WEEK, '2030-01-27'), '9 of the 15 days it needs'], [noAge(WEEK, ['noLevel']), 'needs your band’s age'],
    [noAge(WEEK, ['noBirthDate', 'noLevel']), 'needs your birth date'], [noAge(WEEK, ['birthDateNotRead']), 'needs your birth date'],
    [noAge(WEEK, ['reading', 'missingInputs']), 'reading Apple Health'], [{ ok: false }, 'not worked out']]) {
    app.answer(reply);
    assert.ok(words(row(app)).includes(`Body age ${why} ––`), why);
    assert.doesNotMatch(row(app), /class="chip/);
  }
});

test('with no readings at all the row stands under that line only once it has an age', () => {
  const app = phone();
  app.context.window.fuelBody(JSON.stringify(bodyDay(app.today, { readings: false, numbers: [{ id: 'hrv' }] })));
  app.run('render()');
  assert.match(words(app.screen()), /No readings from Apple Health yet today\./);
  assert.equal(row(app), '');
  app.answer(bodyAgeReply(WEEK));
  assert.match(words(row(app)), /37\.1 years/);
});

test('the row can be hidden in Edit, stays hidden, and never goes to the watch', async () => {
  const storage = memoryStorage();
  storage.setItem('fuel.body.rows', '["steps","hrv"]'); // saved before there was a Body age
  const app = phone(storage);
  assert.deepEqual(app.json('bodyRows()'), ['steps', 'hrv', 'age']);
  assert.deepEqual(app.json('makePack().chosen'), ['steps', 'hrv']);
  await app.tap('bodyEdit');
  assert.match(app.sheet(), /data-id="age" aria-label="Body age, 3 of 3 on Today"/);
  await app.tap('bodyRow', { id: 'age' });
  assert.equal(row(app), '');
  assert.deepEqual(phone(storage).json('bodyRows()'), ['steps', 'hrv'], 'still hidden after a restart');
  await app.tap('bodyRow', { id: 'age' });
  assert.notEqual(row(app), '');
});

test('the page has the age as an estimate, the pace, and a row for each input that adds up to it', async () => {
  const app = await open();
  const text = words(app.screen());
  assert.match(text, /Worked out on Sunday, Jan 13 Body age/);
  assert.match(text, /Body age 37\.1 years, an estimate\. 2\.9 years younger than your real age, 40\.0/);
  assert.match(text, /Give or take 2 years, so watch the trend more than the number\. Not a medical test\./);
  assert.match(text, /0\.5x\. Your last 30 days were better than your 6 months\./);
  assert.match(text, /Last 6 months 37\.1 years Last 30 days alone 36\.7 years/);
  assert.match(text, /It is not proven: it is fitted to one band’s numbers\./);
  const rows = lines(app);
  assert.deepEqual(rows.map(r => r.said.split(/[.,]/)[0]), ['Lifting', 'Resting heart rate', 'Hours asleep', 'Easy cardio',
    'VO2 max', 'Sleep on time', 'Steps', 'Hard cardio', 'Lean mass', 'Level from your band', 'Heart rate variability']);
  const years = rows.map(r => r.chip).filter(c => /^(takes|adds)/.test(c)).map(c => (c.startsWith('takes') ? -1 : 1) * Number(c.split(' ')[1]));
  assert.equal(Math.round(years.reduce((a, b) => a + b, 0) * 10) / 10, -2.9, 'the rows add up');
  assert.equal(rows.at(-1).chip, 'not counted');
  assert.equal(rows[2].said, 'Hours asleep, a night. 6 months: 6:30 h. 30 days: 6:40 h. Adds 0.6 years. Open Sleep.');
  assert.match(text, /takes 4\.0 years adds 1\.1/);
  // five of the six rungs are lime: the share of the years that is taken
  assert.equal((app.screen().match(/class="rung lime"/g) || []).length, 5);
  assert.equal((app.screen().match(/class="rung pink"/g) || []).length, 1);
});

test('the pace is the number the app gives, with no factor of its own in the page', async () => {
  const app = await open(bodyAgeReply(WEEK, { pace: 2.4, monthAge: 37.2 }));
  assert.match(words(app.screen()), /2\.4x\. Your last 30 days were worse than your 6 months\./);
  // the words are from the two ages: a month like the 6 months is matched, whatever pace that is
  app.answer(bodyAgeReply(WEEK, { pace: .5, monthAge: 37.1 }));
  assert.match(words(app.screen()), /0\.5x\. Your last 30 days matched your 6 months\./);
  app.answer(bodyAgeReply(WEEK, { pace: 1, monthAge: 38.5 }));
  assert.match(words(app.screen()), /1\.0x\. Your last 30 days were worse than your 6 months\./);
  app.answer(bodyAgeReply(WEEK, { pace: undefined, monthAge: undefined, monthMissing: ['steps'] }));
  assert.match(words(app.screen()), /No pace yet\./);
});

test('what would help most is the habit that adds the most years, never VO2 max', async () => {
  const app = await open();
  assert.match(words(app.screen()), /Sleep 30 minutes longer a night\. Your 6 months: 6:30 h\. At 7:00 h it adds nothing\. That is 0\.6 years less\. Open Sleep/);
  const with_ = (id, more) => bodyAgeReply(WEEK, { inputs: bodyAgeReply(WEEK).inputs.map(n => (n.id === id ? { ...n, ...more } : n)) });
  app.answer(with_('vo2max', { half: 30, years: 3 }));
  assert.match(words(app.screen()), /Sleep 30 minutes longer/);
  app.answer(with_('steps', { half: 5000, years: 1.2 }));
  assert.match(words(app.screen()), /Take 3,000 more steps a day\./);
  app.answer(bodyAgeReply(WEEK, { inputs: bodyAgeReply(WEEK).inputs.map(n => ({ ...n, years: -0.1 })) }));
  assert.match(words(app.screen()), /No habit adds years now\./);
});

test('an input with no reading says so and adds nothing', async () => {
  const inputs = bodyAgeReply(WEEK).inputs.map(n => (['lean', 'vo2max'].includes(n.id) ? { id: n.id, target: n.target, days: 0 } : n));
  const app = await open(bodyAgeReply(WEEK, { inputs, levelYears: -1.3, hrv: {} }));
  const rows = lines(app), said = name => rows.find(r => r.said.startsWith(name));
  assert.equal(said('Lean mass').said, 'Lean mass, of your weight. 6 months: no reading. 30 days: no reading. No reading, so it adds nothing.');
  assert.equal(said('Lean mass').chip, 'no reading');
  assert.match(said('VO2 max').said, /Your watch has none\. The level from your band counts for it\./);
  assert.match(words(app.screen()), /Your watch has no VO2 max, so the level stands in for it\./);
});

test('a row opens its number’s page, and the way back leads to Body age', async () => {
  const app = await open();
  await app.tap('cardLink', { id: 'resting' });
  assert.match(app.screen(), /aria-label="Back to Body age"/);
  await app.tap('cardClose');
  assert.match(words(app.screen()), /Pace of ageing/);
  await app.tap('cardClose');
  assert.notEqual(row(app), '');
});

test('with too little data the page says what it needs, how far it is and when the first age comes', async () => {
  const app = await open(fewDays(WEEK, '2030-01-27'));
  const text = words(app.screen());
  assert.match(text, /Not worked out yet Body age No body age yet\./);
  assert.match(text, /It needs 15 days each of your sleep, steps and resting heart rate\. You have 9\. The first age can come on Sunday, Jan 27, if you keep wearing your watch\./);
  assert.match(text, /9 of the 15 days it needs\./);
  assert.match(text, /Hours asleep 12 of 15 days Sleep on time 9 of 15 days Steps 12 of 15 days Workouts 12 of 15 days Resting heart rate 12 of 15 days/);
  assert.match(app.screen(), /stroke-dasharray="6 6"/, 'the twist is dashed');
});

test('with no birth date one button asks Apple Health, and Settings takes a typed one', async () => {
  const app = await open(noAge(WEEK, ['noBirthDate']));
  assert.match(words(app.screen()), /Body age needs your birth date\./);
  assert.match(app.screen(), /class="btn pri full" data-a="ageBirth"/);
  await app.tap('ageBirth');
  assert.equal(app.asked.at(-1), 'birth');
  app.answer(noAge(WEEK, ['noBirthDate']));
  assert.match(words(app.screen()), /Apple Health still gave none\./);
  await app.tap('ageType');
  assert.match(app.screen(), /<input type="date" data-set="profile\.birth"/);
  app.fire('change', { id: '', dataset: { set: 'profile.birth', str: '1' }, value: '1990-06-16' });
  assert.equal(app.run('S.profile.birth'), '1990-06-16');
  // a backup holds it, and one from before it leaves the phone’s
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'backup' });
  await app.tap('export');
  const file = JSON.parse(await app.shared.text());
  assert.equal(file.profile.birth, '1990-06-16');
  delete file.profile.birth;
  await importFile(app, JSON.stringify(file));
  assert.equal(app.run('S.profile.birth'), '1990-06-16');
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify({ ...file, profile: { ...file.profile, birth: 'June' } }))})`), null);
});

test('with no level yet the page asks for the band’s age with its one filled button', async () => {
  const app = phone();
  app.answer(noAge(WEEK, ['noLevel'], { real: 40 }));
  await app.tap('cardOpen', { id: 'age' });
  assert.match(words(app.screen()), /One step left\./);
  assert.match(app.screen(), /class="btn full pri" data-a="ageSet"/);
});

test('a number that cannot be an age says the fix, and a good one goes to the app', async () => {
  const app = await open();
  const type = value => app.run(`$('#bandage').value=${JSON.stringify(value)}`);
  for (const bad of ['374', '12', '', 'about 37']) {
    type(bad);
    await app.tap('ageSet');
    assert.match(words(app.screen()), /Type an age between 18 and 100, such as 37\.4\./, bad);
  }
  assert.ok(!app.asked.some(Array.isArray));
  type('37,4');
  await app.tap('ageSet');
  assert.deepEqual(app.asked.at(-1), ['level', 37.4, app.today]);
  for (const [why, said] of [['outOfRange', 'That age does not fit your readings'], ['reading', 'still reading Apple Health']]) {
    app.context.window.fuelBodyAgeLevel(JSON.stringify({ ok: true, why }));
    assert.match(words(app.screen()), new RegExp(said));
    type('37.4');
    await app.tap('ageSet');
  }
});

test('the fold says what the level did, and Undo takes the newest one away', async () => {
  const app = await open();
  assert.match(words(app.screen()), /Level set to 37\.4 on [A-Z][a-z]{2} \d+\. mTOR read 37\.1 that week from your watch alone\. Your level now makes the age 0\.7 years younger than your watch’s VO2 max would\./);
  app.level({ vo2max: 41, day: WEEK, whoopAge: 38.2 });
  assert.equal(app.run('S.settings.ageLevel.whoopAge'), 38.2);
  await app.tap('ageUndo');
  assert.equal(app.run('S.settings.ageLevel.whoopAge'), 37.4);
  await app.tap('ageUndo');
  assert.equal(app.run('S.settings.ageLevel ?? null'), null, 'with none before, there is no level again');
  await flush();
  assert.equal(app.asked.at(-1), 'age', 'and the app is asked again');
});

const levels = asked => asked.filter(Array.isArray);

test('a second tap while the app works sends nothing, and the button says it is working', async () => {
  const app = await open();
  app.run("$('#bandage').value='38.2'");
  await app.tap('ageSet');
  assert.match(app.screen(), /data-a="ageSet" disabled>Working it out…</);
  await app.tap('ageSet');
  app.fire('input', { id: 'bandage', value: '38.4', dataset: {} }); // typing on does not open the button again
  await app.tap('ageSet');
  assert.equal(levels(app.asked).length, 1);
  app.level({ vo2max: 41, day: WEEK, whoopAge: 38.2 });
  assert.match(app.screen(), /data-a="ageSet">Set the level</);
});

test('the same answer twice adds no step, and Undo walks back through three levels', async () => {
  const app = await open();
  const set = () => app.run('S.settings.ageLevel?.whoopAge ?? null');
  app.level({ vo2max: 41, day: WEEK, whoopAge: 38.2 });
  app.level({ vo2max: 40, day: WEEK, whoopAge: 39 });
  app.level({ vo2max: 40, day: WEEK, whoopAge: 39 });
  assert.equal(set(), 39);
  for (const before of [38.2, 37.4, null]) {
    await app.tap('ageUndo');
    assert.equal(set(), before);
  }
  assert.doesNotMatch(app.screen(), /data-a="ageUndo"/);
});

test('the headline speaks of habits and readings when the level is larger than each of them', async () => {
  const app = await open(bodyAgeReply(WEEK, { levelYears: -1.3 }));
  assert.match(words(app.screen()), /Of your habits and readings, lifting takes off the most: 1\.2 years\./);
  app.answer(bodyAgeReply(WEEK, { levelYears: 1.2 }));
  assert.match(words(app.screen()), /[a-z.] Lifting takes off the most: 1\.2 years\./);
});

test('a headline with two names speaks of habits and readings when the level takes more than the second', async () => {
  const inputs = bodyAgeReply(WEEK).inputs.map(n => (n.id === 'resting' ? { ...n, years: -1 } : n));
  const app = await open(bodyAgeReply(WEEK, { inputs, levelYears: -1.1 }));
  assert.match(words(app.screen()), /Of your habits and readings, lifting and resting heart rate take off the most\./);
  for (const levelYears of [-1, -0.9, 1.1]) {
    app.answer(bodyAgeReply(WEEK, { inputs, levelYears }));
    assert.match(words(app.screen()), /[a-z.] Lifting and resting heart rate take off the most\./);
  }
});

test('“Level set” is said only when the level was saved', () => {
  const storage = memoryStorage(), app = phone(storage), said = () => words(app.run("$('#toast').innerHTML"));
  const restore = fillUp(storage);
  app.level();
  assert.doesNotMatch(said(), /Level set/);
  restore();
  app.level({ vo2max: 41, day: WEEK, whoopAge: 38.2 });
  assert.match(said(), /Level set/);
});

test('one change on the open page asks the app for body age once', async () => {
  const app = await open();
  const ages = async act => { app.asked.length = 0; await act(); return app.asked.filter(a => a === 'age').length; };
  assert.equal(await ages(() => app.run('askBody()')), 1, 'a refresh');
  assert.equal(await ages(() => app.level({ vo2max: 41, day: WEEK, whoopAge: 38.2 })), 1, 'a new level');
  assert.equal(await ages(() => app.tap('ageUndo')), 1, 'Undo');
  await app.tap('cardClose');
  assert.equal(await ages(() => app.run('askBody()')), 1, 'Today, for the row');
});

