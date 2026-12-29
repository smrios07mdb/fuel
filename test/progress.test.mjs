// Tests of page/progress.js: Progress.
// Shared helpers are in helpers.mjs. Run: node --test test/progress.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bodyHalf, bodyMonth } from './browser/made-up-body.mjs';
import { read, openApp, aSet, withTwoBlocks, setClock, shown, freshBlockA, made, burnApp, range, eatDays, moveTo, words } from './helpers.mjs';

test('an empty past week leads to a day in that week, not to today', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  app.run('ui.week = addDays(monday(today()), -28); render()');
  assert.match(app.screen(), new RegExp(`data-a="goDay" data-k="${app.run('ui.week')}"`));
  assert.doesNotMatch(app.screen(), /data-a="logNow"/);
});

test('Progress left open over Sunday night moves to the new week, and a past week chosen by hand stays', async () => {
  const app = openApp();
  setClock(app, '2030-01-20T23:59:00'); // a Sunday
  app.run("ui.now=ui.date=today();ui.week=monday(today())");
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  assert.match(app.screen(), /This week<\/div><div class="big">Jan 14 – 20</);
  setClock(app, '2030-01-21T00:01:00');
  app.run('rollDay()');
  assert.match(app.screen(), /This week<\/div><div class="big">Jan 21 – 27</);

  await app.tap('week', { n: '-1' });
  setClock(app, '2030-01-28T00:01:00');
  app.run('rollDay()');
  assert.match(app.screen(), /Past week<\/div><div class="big">Jan 14 – 20</);
});

test('Progress itself is drawn again when the day changes, but not while its exercise list is in use', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  app.run("draws=0;{const real=vProgress;vProgress=()=>{draws++;return real()}}");
  const pass = day => { setClock(app, day + 'T00:01:00'); app.run('rollDay()'); return app.run('draws'); };
  assert.equal(pass('2031-01-15'), 1);
  app.context.document.activeElement = { tagName: 'SELECT' };
  assert.equal(pass('2031-01-16'), 1);
});

// Training on Progress. Loads are stored in kg; 100 lb is what the screen shows.
const onProgress = async app => { await app.tap('tab', { t: 'progress' }); await app.tap('pgOpen', { p: 'lift' }); return app.screen(); };
const lift = (block, over) => ({ ...aSet(block, 'wobble-press', 'Wobble press'), weight: 45.359, reps: 6, ...over });
const addSets = (app, block, sets) => app.run(`S.training.blocks['${block}'].sets.push(...${JSON.stringify(sets)}); save()`);
// One ticked set of the wobble press in a given cycle and day of a block, so a lift done on two program days can be told apart.
const liftedOn = (app, date, lb, { block = 'made-up-a', cycle = 0, day = 0 } = {}) =>
  addSets(app, block, [lift(block, { cycle, day, date, weight: lb / 2.20462262 })]);
const nothingLogged = async () => { const app = await withTwoBlocks(); freshBlockA(app); return app; };

// VoiceOver reads a chart's label and nothing else of it, so the label carries the numbers a finger would read.
const chartLabel = (app, id) => app.screen().match(new RegExp(`id="${id}"><svg [^>]*aria-label="([^"]*)"`))[1];

test('the weight chart says its first, last, lowest and highest day, and which range is picked', async () => {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run(`S.weights={};[[10,181],[8,183],[5,178],[1,180]].forEach(([ago,lb])=>S.weights[addDays(today(),-ago)]=fromDisp(lb));save()`);
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'weight' });
  assert.match(chartLabel(app, 'chart'), /^Weight\. By day\. First 181 lb on Jan 5, last 180 lb on Jan 14, lowest 178 lb on Jan 10, highest 183 lb on Jan 7\. Latest 7-day average [\d.]+ lb\.$/);
  const ranges = () => [...app.screen().matchAll(/data-a="range"[^>]*aria-pressed="(true|false)"/g)].map(m => m[1]);
  assert.deepEqual(ranges(), ['false', 'true', 'false'], '90 days to start with');
  await app.tap('range', { n: '0' });
  assert.deepEqual(ranges(), ['false', 'false', 'true']);
});

test('the food chart says its first, last, lowest and highest logged day against the target', async () => {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run(`[[6,1800,true],[4,2900,true],[2,1500,false],[1,2000,true]].forEach(([ago,kcal,complete])=>{
    S.log[addDays(today(),-ago)]={entries:[{id:'e'+ago,slot:'Lunch',name:'Made-up stew',g:300,kcal,p:30,c:40,f:12}],complete}});save()`);
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'food' });
  assert.match(chartLabel(app, 'foodchart'), /\. By logged day\. First 1,800 of [\d,]+ kcal on Wed, Jan 9, last 2,000 of [\d,]+ kcal on Mon, Jan 14, lowest 1,500 of [\d,]+ kcal on Sun, Jan 13, not complete, highest 2,900 of [\d,]+ kcal on Fri, Jan 11\.$/);
});

test('the lift chart says its first, last, lowest and highest cycle', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { date: '2030-01-10' })]);
  await onProgress(app);
  assert.match(chartLabel(app, 'liftchart'), /Estimated one-rep max by cycle\. Only 120 lb in cycle 1, Jan 10\.$/);
  addSets(app, 'made-up-b', [lift('made-up-b', { slot: 1, date: '2029-11-02', reps: 3 })]);
  app.run('render()');
  assert.match(chartLabel(app, 'liftchart'), /First 110 lb in cycle 1, Nov 2, last 120 lb in cycle 1, Jan 10, lowest 110 lb in cycle 1, Nov 2, highest 120 lb in cycle 1, Jan 10\.$/);
});

test('Progress, Training shows the empty text until a set is ticked', async () => {
  const bare = openApp();
  assert.match(await onProgress(bare), />Log a set to see your progress here\.</);
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { done: false, date: null })]);
  const screen = await onProgress(app);
  assert.match(screen, />Log a set to see your progress here\.</);
  assert.doesNotMatch(screen, /id="liftpick"|id="liftchart"/);
});

test('a best set of 100 lb for 6 reps is an estimated one-rep max of 120 lb, from ticked sets only', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a'), lift('made-up-a', { set: 1, weight: 90, done: false })]);
  const screen = await onProgress(app);
  assert.match(screen, /120 lb<small>estimate<\/small>/);
  assert.match(screen, /Best set 100 lb × 6<br>Total lifted 600 lb/);
  assert.match(screen, />1 of 16 sets</, 'the unticked set is not counted');
});

test('a lift is found by its id in every block and slot, oldest block first', async () => {
  const app = await nothingLogged();
  // the second block has it in another slot and, going by the dates, came first
  addSets(app, 'made-up-b', [lift('made-up-b', { slot: 1, date: '2029-11-02' })]);
  addSets(app, 'made-up-a', [lift('made-up-a', { reps: 9, date: '2030-01-10' })]);
  const found = app.json(`liftStats('wobble-press').blocks.map(x => [x.b.program.block, x.cycles.map(c => c.reps)])`);
  assert.deepEqual(found, [['made-up-b', [6]], ['made-up-a', [9]]]);
  const screen = await onProgress(app);
  assert.equal((screen.match(/class="split"/g) || []).length, 1, 'one line between the two blocks');
});

test('a best set is dated by the day it was lifted, not the first day of its cycle', async () => {
  const app = await nothingLogged();
  const hop = (day, date, weight) => ({ ...aSet('made-up-b', 'stair-hop', 'Stair hop'), day, date, weight, reps: 6 });
  // two days of one cycle, the later one heavier
  addSets(app, 'made-up-b', [hop(0, '2030-01-10', 45.359), hop(2, '2030-01-14', 49.895)]);
  const screen = await onProgress(app);
  assert.match(screen, /132 lb<small>estimate<\/small>/);
  assert.match(screen, /Cycle 1 · Jan 14</);
  assert.match(app.run('charts.liftchart[0].tip'), /^Cycle 1 · Jan 14: 110 lb × 6/);
});

test('sets added past the program total are counted apart', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', Array.from({ length: 18 }, (_, set) => lift('made-up-a', { set })));
  assert.match(await onProgress(app), />16 of 16 sets, 2 extra</);
});

test('a swapped set counts for the exercise done, not the one in the program', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { exercise: 'alt:mop-twirl', name: 'Mop twirl' })]); // in the press's slot
  assert.deepEqual(app.json(`liftStats('wobble-press').blocks`), []);
  assert.equal(app.json(`liftStats('alt:mop-twirl').blocks[0].cycles.length`), 1);
  assert.match(await onProgress(app), /value="alt:mop-twirl" selected/);
});

// The chart titles, the log sheet's Add rows and the Week or Charts choice. All made up.
const weighDays = (app, days, lbAt) => app.run(`S.weights = {}; for (let i = ${days - 1}; i >= 0; i--) S.weights[addDays(today(), -i)] = fromDisp((${lbAt})(${days - 1} - i)); save()`);
const weightTitle = app => app.run(`trendTitle('weight', weightSeries('weight'))`);

test('six weeks of weigh-ins title the weight chart down, up or level, and too few leave the plain name', () => {
  const app = openApp();
  assert.equal(weightTitle(app), 'Weight');
  weighDays(app, 42, 'n => 190 - n * 0.055');
  assert.equal(weightTitle(app), 'Weight is down 2.1 lb in 6 weeks');
  weighDays(app, 42, 'n => 180 + n * 0.055');
  assert.equal(weightTitle(app), 'Weight is up 2.1 lb in 6 weeks');
  weighDays(app, 42, '() => 180');
  assert.equal(weightTitle(app), 'Weight is level over 6 weeks');
  weighDays(app, 9, 'n => 190 - n'); // under 10 days
  assert.equal(weightTitle(app), 'Weight');
});

// The 7-day average as it was before one window moved along the days: each reading searched all of them. The reference.
const bySearching = `m => {
  m = m || 'weight';
  const M = METRICS[m], ks = [...new Set(Object.keys(S.weights).concat(Object.keys(S.body)))].sort(), from = ui.range ? addDays(today(), -ui.range + 1) : '0';
  const all = ks.map(k => ({ k, v: M[1](k) })).filter(p => p.v != null);
  for (const p of all) { const w = all.filter(o => o.k <= p.k && o.k > addDays(p.k, -7)); p.avg = mean(w.map(o => o.v)); }
  return all.filter(p => p.k >= from);
}`;
// every reading, its 7-day average and the chart drawn from them, for each choice the page has, equal to the last digit
const sameAsSearching = app => {
  for (const unit of ['lb', 'kg']) for (const range of [30, 90, 0]) for (const m of ['weight', 'fat', 'lean', 'fatkg']) {
    app.run(`S.settings.unit = '${unit}'; ui.range = ${range}; ui.metric = '${m}'; chartW = 330`);
    const at = `${m}, ${range || 'all'} days, ${unit}`;
    assert.deepEqual(app.json(`weightSeries('${m}')`), app.json(`(${bySearching})('${m}')`), at);
    const chart = app.run('chart()');
    app.run(`globalThis.moving = weightSeries; weightSeries = ${bySearching}`);
    assert.equal(chart, app.run('chart()'), at);
    app.run('weightSeries = moving');
  }
};

test('the 7-day average and its chart are unchanged over weigh-ins with gaps', () => {
  const app = openApp();
  // made up: single days and runs of days missing, a hole of over three weeks, two readings exactly 7 days apart,
  // and body fat or lean mass on some days, one of them with no weigh-in
  app.run(`S.weights = {}; S.body = {}; for (let i = 200; i >= 0; i--) {
    if (i % 11 === 3 || i % 5 === 4 || (i > 60 && i < 85) || (i > 120 && i < 127)) continue;
    const k = addDays(today(), -i); S.weights[k] = 80 + ((i * 37) % 29) / 10;
    if (i % 3 === 0) S.body[k] = { fat: 18 + ((i * 13) % 17) / 10 };
    if (i % 9 === 0) S.body[k] = { lean: 60 + (i % 7) / 3 };
  }
  S.body[addDays(today(), -62)] = { fat: 20 }`);
  assert.ok(app.run(`S.weights[addDays(today(), -127)] > 0 && S.weights[addDays(today(), -120)] > 0 && S.weights[addDays(today(), -123)] === undefined`));
  sameAsSearching(app);
});

test('a second weigh-in on a day replaces the first in the 7-day average', async () => {
  const app = openApp();
  const weighIn = async lb => {
    await app.run('A.weigh({})');
    app.run(`document.querySelector('#wd').value = today(); document.querySelector('#wv').value = '${lb}'; document.querySelector('#wf').value = ''`);
    await app.tap('saveW', { src: 'wv', date: 'wd', fat: 'wf' });
  };
  app.run(`S.weights[addDays(today(), -1)] = fromDisp(180)`);
  await weighIn(190);
  await weighIn(182);
  const pts = app.json(`weightSeries('weight')`);
  assert.deepEqual(pts.map(p => [Math.round(p.v * 10) / 10, Math.round(p.avg * 10) / 10]), [[180, 180], [182, 181]]);
  sameAsSearching(app);
});

test('the 7-day average of one weigh-in is that weigh-in, and of none is an empty list', () => {
  const app = openApp();
  assert.deepEqual(app.json(`weightSeries('weight')`), []);
  sameAsSearching(app);
  app.run(`S.weights[addDays(today(), -3)] = 80`);
  const [only, ...rest] = app.json(`weightSeries('weight')`);
  assert.equal(only.avg, only.v);
  assert.deepEqual(rest, []);
  sameAsSearching(app);
});

test('"To go" and the goal date use the average shown, also days after the last weigh-in', async () => {
  const app = openApp();
  setClock(app, '2030-01-10T12:00:00');
  app.run(`S.settings.unit='lb'; S.targets.goal='lose'; S.targets.goalKg=fromDisp(172);
    [183, 182.5, 182, 181, 180.5, 179.5, 177.8].forEach((lb, i) => S.weights[addDays('2030-01-04', i)] = fromDisp(lb))`);
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'weight' });
  for (const day of ['10', '12', '16']) { // the day of the last weigh-in, then 2 and 6 days without one
    setClock(app, `2030-01-${day}T12:00:00`);
    app.run('render()');
    const screen = shown(app.screen());
    assert.match(screen, /7-day average · last Jan 10 180\.9 lb/, day);
    assert.match(screen, /To go −8\.9 lb/, day);
    assert.equal(app.run('goalInfo().planEta.days'), Math.ceil(app.run('(S.targets.goalKg - lastAvg()) / goalInfo().plan')), day);
    const week = app.run('weekText(monday(today()))');
    assert.match(week, /Weight: 7-day avg 180\.9 lb/, day);
    assert.match(week, /Goal weight: 172 lb, −8\.9 lb to go /, day);
  }
  // a past week keeps the average at its own end
  assert.match(app.run('weekText(addDays(monday(today()), -7))'), /Weight: 7-day avg 179\.7 lb/);
});

// A stored date is only checked for its shape, so one no calendar has can be there. 7 days before it rolls past it.
const november = Array.from({ length: 30 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
const weighedOn = keys => {
  const app = openApp();
  setClock(app, '2026-12-20T12:00:00');
  app.run(`S.weights = {}; ${JSON.stringify(keys)}.forEach((k, i) => { S.weights[k] = 80 + i / 10; })`);
  return app;
};
const drawsWithARowFor = async (app, k) => {
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'weight' });
  assert.ok(app.screen().includes(`data-a="weigh" data-k="${k}"`), `no row to correct ${k}`);
};

test('an impossible date as the last weigh-in still draws the Weight page, with its row to correct it', async () => {
  for (const keys of [[...november, '2026-11-40'], ['0026-12-01']]) {
    const app = weighedOn(keys), bad = keys.at(-1);
    await drawsWithARowFor(app, bad);
    sameAsSearching(app);
    assert.equal(app.run('goalInfo().cur'), app.run(`S.weights['${bad}']`), 'to go is from that weigh-in');
  }
});

test('an impossible date in the middle leaves the averages of the days after it unchanged', async () => {
  const december = Array.from({ length: 10 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
  const app = weighedOn([...november, '2026-11-35', '2026-11-40', ...december]);
  sameAsSearching(app);
  await drawsWithARowFor(app, '2026-12-10');
});

test('the Weight page works the average out once per draw, and afresh on the next one', async () => {
  const app = openApp();
  weighDays(app, 20, 'n => 190 - n * 0.1');
  app.run(`globalThis.reads = 0; const read = METRICS.weight[1]; METRICS.weight[1] = k => (reads++, read(k))`);
  await app.tap('tab', { t: 'progress' });
  app.run('reads = 0');
  await app.tap('pgOpen', { p: 'weight' });
  assert.match(app.screen(), /id="chart"/);
  assert.equal(app.run('reads'), 20); // the card and the chart, from one pass
  app.run(`reads = 0; S.weights[today()] = fromDisp(150); render()`);
  assert.equal(app.run('reads'), 20);
  assert.match(shown(app.screen()), /7-day average · last \w+ \d+ 183 lb/); // six days near 188 and today's 150
});

// eaten in kcal on each of the days before today, the nearest day last. A null day has nothing logged
const eat = (app, kcals) => app.run(`S.log = {}; S.targets.kcal = 2000; ${JSON.stringify(kcals)}.forEach((kcal, i, all) => {
  if (kcal !== null) S.log[addDays(today(), i - all.length)] = { entries: [mkEntry({ id: 't', name: 'Test stew', kcal, p: 1, c: 1, f: 1 }, 100, 'Lunch')], complete: true };
}); save()`);

test('the food chart counts the days within 10% of target, and says when not every day was logged', () => {
  const app = openApp();
  eat(app, [2000, 1800, 2200, 2201, 1799, 2000, 2050]);
  assert.equal(app.run('foodWeek().title'), 'Food was on target 5 of the last 7 days');
  eat(app, [2000, null, 2000, 3000, null, 2000, 2000]);
  assert.equal(app.run('foodWeek().title'), 'Food was on target 4 of 5 logged days');
  eat(app, [null, null, null, null, null, 2000, 2000]); // too little to say
  assert.equal(app.run('foodWeek().title'), 'Food');
});

test('a lift with two cycles titles its chart, and one cycle leaves the plain name', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [lift('made-up-a', { date: '2030-01-02' })]);
  assert.match(await onProgress(app), /<h3 class="ctitle">Wobble press<\/h3>/);
  addSets(app, 'made-up-a', [lift('made-up-a', { cycle: 1, weight: 49.895, date: '2030-01-09' })]);
  app.run('render()');
  assert.match(app.screen(), /<h3 class="ctitle">Wobble press is up 12 lb in 2 cycles<\/h3>/);
});

test('Log food on Progress opens the log sheet for the meal of the hour', async () => {
  const app = openApp();
  setClock(app, '2030-01-15T12:00:00');
  app.run('ui.date = ui.now = today(); ui.week = monday(today())');
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  await app.tap('logNow');
  assert.match(app.sheet(), />Log a meal</);
  assert.equal(app.run('ctx.pick.slot'), 'Lunch');
  assert.equal(app.run('ui.date'), '2030-01-15');
});

test('Progress is one page, also after a full chart and a reload, and adds nothing to the saved log', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  assert.doesNotMatch(app.screen(), />Charts<|data-a="pv"/);
  const before = app.localStorage.getItem('fuel.v1');
  await app.tap('pgOpen', { p: 'weight' });
  await app.tap('tab', { t: 'progress' });
  assert.match(app.screen(), /<h2>This week<\/h2>/);
  assert.equal(app.localStorage.getItem('fuel.v1'), before);
  const reloaded = openApp(app.localStorage);
  await reloaded.tap('tab', { t: 'progress' });
  assert.match(reloaded.screen(), /<h2>Last 28 days<\/h2>/);
});

// The week view. A workout is one day of the program, and its ticked sets count on the day it began.
const weekOf = (app, start) => app.json(`weekTraining('${start}')`);

test('the week counts ticked sets on the day each workout began, and a set without a date is in no week', async () => {
  const app = await nothingLogged();
  addSets(app, 'made-up-a', [
    // begun on a Sunday, one set more on the Monday: all three belong to the week before
    lift('made-up-a', { date: '2018-12-30' }), lift('made-up-a', { set: 1, date: '2018-12-30' }), lift('made-up-a', { set: 2, date: '2018-12-31' }),
    // begun on the Monday, finished two days later
    lift('made-up-a', { day: 1, date: '2019-01-02' }), lift('made-up-a', { day: 1, set: 1, date: '2018-12-31' }), lift('made-up-a', { day: 1, set: 2, date: '2018-12-31' }),
    lift('made-up-a', { cycle: 1, set: 0, done: false, date: '2019-01-01' }), // not ticked
    lift('made-up-a', { cycle: 1, set: 1, date: null }), // ticked, no date
  ]);
  // a ticked set the program has no place for was still lifted
  app.run(`S.training.blocks['made-up-a'].unfit = [{ cycle: 2, day: 0, slot: 9, set: 0, exercise: 'x', weight: 20, reps: 5, done: true, date: '2019-01-03' }]`);

  assert.deepEqual(weekOf(app, '2018-12-31'), { sets: { '2018-12-31': 3, '2019-01-03': 1 }, workouts: 2, total: 4, planned: 2 });
  assert.deepEqual(weekOf(app, '2018-12-24'), { sets: { '2018-12-30': 3 }, workouts: 1, total: 3, planned: 2 });
  assert.deepEqual(weekOf(app, '2019-01-07'), { sets: {}, workouts: 0, total: 0, planned: 2 });
  assert.equal(weekOf(app, '2018-12-17').planned, null, 'nothing was trained by then');

  const copied = app.run(`weekText('2018-12-31')`);
  assert.match(copied, /\nTraining: 2 workouts of 2 planned · 4 sets\n/);
  assert.match(copied, /\nMon, Dec 31: nothing logged · daily burn n\/a · 3 sets · empty\n/);
  assert.match(copied, /\nTue, Jan 1: nothing logged · daily burn n\/a · empty\n/);
});

test('a block changed in the middle of a week leaves that week planned by its first workout, as the food is', async () => {
  const app = await nothingLogged();
  // the block loaded in the week has three days, the one before it two
  app.run(`const p=S.training.blocks['made-up-b'].program;p.plans[p.cycles[0].plan]=[0,1,2].map(()=>p.plans[p.cycles[0].plan][0])`);
  addSets(app, 'made-up-a', [lift('made-up-a', { date: '2018-12-31' })]);
  addSets(app, 'made-up-b', [lift('made-up-b', { date: '2019-01-02' })]);

  assert.equal(weekOf(app, '2018-12-31').planned, 2);
  assert.match(app.run(`weekText('2018-12-31')`), /\nTraining: 2 workouts of 2 planned /);
  assert.equal(weekOf(app, '2019-01-07').planned, 3, 'a week with none goes by the last workout before it');
});

test('with no training program the week has no workouts to count, and the summary leaves them out', async () => {
  const app = openApp();
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'week' });
  assert.match(app.screen(), /Workouts<\/div><div class="fig">—<\/div><div class="under">no program yet</);
  assert.match(app.screen(), /Sets<\/div><div class="fig">—</);
  assert.doesNotMatch(app.run('weekText(ui.week)'), /Training:| sets?\b/);
});

test('the Pace card answers from the 28-day trend: within 0.2 lb a week of plan is on pace', () => {
  const app = openApp();
  const says = (plan, trend, cur = true) => app.run(`paceSays(${plan === null ? null : `${plan}*KG_PER_LB`}, ${trend === null ? null : `${trend}*KG_PER_LB`}, ${cur})`);
  for (const [plan, trend, line] of [
    [-1, -1, 'You are on pace.'], [-1, -1.2, 'You are on pace.'], [-1, -0.8, 'You are on pace.'],
    [-1, -1.3, 'You are losing faster than planned.'], [-1, -0.7, 'You are losing slower than planned.'],
    [-1, 0, 'You are not losing.'], [-1, 0.8, 'You are not losing.'],
    [1, 2, 'You are gaining faster than planned.'], [1, 0.3, 'You are gaining slower than planned.'], [1, -0.2, 'You are not gaining.'],
    // a bulk at 0.25% of body weight a week is about 0.45 lb: no gain at all is never on pace, nor under a smaller plan
    [0.45, 0, 'You are not gaining.'], [0.45, 0.3, 'You are on pace.'], [0.45, 0.8, 'You are gaining faster than planned.'],
    [0.15, 0, 'You are not gaining.'], [-0.15, 0, 'You are not losing.'],
    [0, 0.2, 'You are on pace.'], [0, 0.3, 'You are gaining weight.'], [0, -0.3, 'You are losing weight.'],
    [null, -1, 'A custom target has no planned pace.'], [-1, null, 'Too soon to judge your pace. It needs 5 weigh-ins over 10 days.'],
  ]) assert.equal(says(plan, trend), line, `plan ${plan}, trend ${trend}`);
  assert.equal(says(-1, -1, false), 'You were on pace.');
});

// A made-up person of `lb` pounds who burns 2,700 kcal by the watch, gaining `perWk` lb a week over the last 28 days.
function weighing(lb, perWk, goal, setUp = '') {
  const app = openApp();
  setClock(app, '2030-02-15T12:00:00'); // a Friday
  app.run(`for(let i=0;i<28;i++)S.weights[addDays(today(),-i)]=(${lb}-${perWk}*i/7)*KG_PER_LB;
    for(let i=1;i<=14;i++)S.health[addDays(today(),-i)]={active:700,resting:2000};
    S.targets.goal='${goal}';ui.date=ui.now=today();ui.week=monday(today());${setUp};save();render()`);
  return app;
}
const weekPage = app => words(app.run("ui.tab='progress';ui.pg='week';render();document.querySelector('#app').innerHTML"));

test('with no day marked complete, Day by day says so for that week', () => {
  const app = openApp();
  setClock(app, '2030-01-16T12:00:00'); // a Wednesday
  app.run("ui.date=ui.now=today();ui.week=monday(today())");
  app.run("S.log['2030-01-14']={entries:[{id:'e',slot:'Lunch',name:'Stew',g:100,kcal:2600,p:1,c:1,f:1}]}");
  assert.match(weekPage(app), /No day marked complete from Jan 14 to Jan 20\./);
});

test('a day to come is called Training or Rest only once it was marked, on screen and for VoiceOver', () => {
  const app = openApp();
  setClock(app, '2030-01-16T12:00:00'); // a Wednesday
  app.run("ui.date=ui.now=today();ui.week=monday(today())");
  app.run("day('2030-01-18').train=true;day('2030-01-19').train=false");
  weekPage(app);
  const rows = [...app.screen().matchAll(/<button class="row dayline"[^>]*aria-label="([^"]+)"[^>]*><span class="wd">([^<]*)(?:<small>([^<]*)<\/small>)?<\/span>/g)];
  assert.deepEqual(rows.map(r => r[3] ?? ''), ['Rest', 'Rest', 'Today', '', 'Training', 'Rest', '']);
  const said = rows.map(r => r[1].split(', ').slice(2, 3)[0]);
  assert.match(said[0], /^rest day$/); // a past day keeps it
  assert.deepEqual(said.slice(2, 6), ['today', 'food none of 2,600 kcal', 'training day', 'rest day']);
  assert.match(said[6], /^food none of/);
});

test('the goal date, the Pace card and the copied week summary plan by the same pace', () => {
  for (const [lb, goal, pct, plan, goalLb] of [[130, 'lose', 0.6, '−0.8', 120], [240, 'lose', 0.6, '−1.4', 220],
    [130, 'bulk', 0.25, '+0.3', 140], [240, 'bulk', 0.25, '+0.6', 250]]) {
    const app = weighing(lb, 0, goal, `S.targets.${goal}Pct=${pct};S.targets.goalKg=${goalLb}*KG_PER_LB`);
    const said = `${goal} at ${lb}`, avg = app.run('lastAvg()');
    assert.ok(Math.abs(avg / 0.45359237 - lb) < 0.01, said);
    const want = (goal === 'lose' ? -1 : 1) * pct / 100 * avg; // kg a week
    assert.ok(Math.abs(app.run('weekStats(ui.week).planKg') - want) < 1e-9, said);
    assert.ok(Math.abs(app.run('goalInfo().plan') * 7 - want) < 1e-9, said);
    assert.equal(app.run('goalInfo().planEta.days'), Math.ceil((goalLb * 0.45359237 - avg) / (want / 7)), said);
    assert.equal(app.run('S.targets.kcal'), Math.round((2700 + want * 1100) / 10) * 10, said);
    assert.equal(app.run('makePack().targets.rest.kcal'), app.run('S.targets.kcal'), 'the watch is sent the same number');
    assert.match(app.run('weekText(ui.week)'), new RegExp(`\nPace: plan ${plan.replace('+', '\\+')} lb/wk `), said);
    assert.match(weekPage(app), new RegExp(`Plan · ${goal === 'lose' ? 'Lose' : 'Bulk'} ${plan.replace('+', '\\+')} lb/wk`), said);
  }
});

test('a bulk that gains nothing is not on pace, and one that gains too fast says so', () => {
  const flat = weighing(160, 0, 'bulk', 'S.targets.bulkPct=0.25');
  assert.match(weekPage(flat), /You are not gaining\..*within 0\.2 lb a week of plan\./);
  assert.doesNotMatch(weekPage(flat), /guideline/);

  const fast = weighing(150, 1.2, 'bulk', 'S.targets.bulkPct=0.25');
  const warned = /Trend is \+0\.8% of body weight a week, above the 0\.5% guideline for a bulk/;
  assert.match(weekPage(fast), warned);
  assert.match(words(fast.run('goalSec()')), warned);
  fast.run('ui.week=addDays(ui.week,-7)');
  assert.doesNotMatch(weekPage(fast), /guideline/, 'a past week gives no advice for now');
  // 0.4% is inside the guideline, and on a cut or Maintain a gain is not a fast bulk
  assert.doesNotMatch(words(weighing(160, 0.64, 'bulk').run('goalSec()')), /guideline/);
  for (const goal of ['maintain', 'lose']) assert.doesNotMatch(words(weighing(150, 1.2, goal).run('goalSec()')), /for a bulk/, goal);
});

test('a past week keeps the pace it had, and one from before a pace was set had 500 kcal', () => {
  const app = weighing(180, 0, 'lose');
  app.run('S.targetHistory={}'); // the clock goes back to before the weigh-ins end: nothing is kept yet
  // the week of Feb 4 was at 500 kcal, the week of Feb 11 starts at 1% and today is at 0.6%
  setClock(app, '2030-02-05T12:00:00');
  app.run('save();render()');
  setClock(app, '2030-02-11T12:00:00');
  app.run('S.targets.losePct=1;save();render()');
  setClock(app, '2030-02-18T12:00:00');
  app.run('S.targets.losePct=0.6;for(let i=0;i<4;i++)S.weights[addDays(today(),-i)]=180*KG_PER_LB;save();render()');
  const plan = week => app.run(`weekStats('${week}').planKg`) / 0.45359237;
  assert.ok(Math.abs(plan('2030-02-04') + 500 * 7 / 7700 / 0.45359237) < 1e-9, `${plan('2030-02-04')}`);
  assert.ok(Math.abs(plan('2030-02-11') + 1.8) < 0.01, `${plan('2030-02-11')}`);
  assert.ok(Math.abs(plan('2030-02-18') + 1.08) < 0.01, `${plan('2030-02-18')}`);
  assert.match(app.run("weekText('2030-02-11')"), /\nPace: plan −1\.8 lb\/wk /);
});

/* ---------- Progress: this week, sets per muscle and the last 28 days (docs/today-health.md). All made up ---------- */
// The made-up program on Wednesday, Jan 16, 2030. `change` edits the program before it is loaded.
function progressPhone(change = () => {}, app = openApp()) {
  const program = JSON.parse(read('test/browser/made-up-program.json'));
  change(program);
  setClock(app, '2030-01-16T12:00:00');
  app.run(`ui.date=ui.now=today();ui.week=monday(today());addProgram(readProgram(${JSON.stringify(JSON.stringify(program))}));render()`);
  return app;
}
// n ticked sets of an exercise on one date. Each call is its own workout unless `workout` names the same one.
const did = (app, n, date, { exercise = 'wobble-press', slot = 0, workout = date, weight = 20, done = true } = {}) =>
  app.run(`for(let i=0;i<${n};i++)S.training.blocks['made-up-a'].sets.push({block:'made-up-a',cycle:0,day:'${workout}',slot:${slot},
    set:i,exercise:'${exercise}',name:'${exercise}',weight:${weight},reps:9,done:${done},date:'${date}'})`);
const onProgressPage = async app => { await app.tap('tab', { t: 'progress' }); return app.screen(); };
const muscles = app => app.json('muscleSets()');
const chips = app => Object.fromEntries(muscles(app).rows.map(m => [m.name, [m.n, m.state]]));
// A set in the program's own first slot, on a day the block really has: cycle 0, day 0.
const tickedOn = (app, n, date, more = {}) => did(app, n, date, { workout: 0, ...more });

test('a muscle counts this week’s ticked sets by the exercise’s shares, else 1 for each of its muscles', () => {
  const app = progressPhone(p => {
    p.exercises['sofa-lift'].muscles = ['Pretend', 'Sofa'];
    p.volume.muscles = ['Imaginary', 'Pretend', 'Sofa'];
  });
  did(app, 4, '2030-01-14', { workout: 0 });                                   // Monday: 4 and 2
  did(app, 3, '2030-01-15', { workout: 1, exercise: 'sofa-lift', slot: 9 });    // Tuesday: muscles only, 1 each
  did(app, 5, '2030-01-15', { workout: 1, done: false });                       // not ticked
  did(app, 7, '2030-01-11', { workout: 2 });                                    // last week
  assert.deepEqual(chips(app), { Imaginary: [4, 'Short'], Pretend: [5, 'Short'], Sofa: [3, 'Short'] });
});

test('a swapped exercise with no shares of its own counts as the programmed one', () => {
  const app = progressPhone();
  did(app, 2, '2030-01-14', { workout: 0, exercise: 'alt:mop-twirl' }); // in the wobble press’s slot
  assert.deepEqual(chips(app), { Imaginary: [2, 'Short'], Pretend: [1, 'Short'] });
});

test('a workout’s sets count on the day it began, so one begun on Sunday is last week’s', () => {
  const app = progressPhone();
  did(app, 3, '2030-01-13', { workout: 0 });
  did(app, 3, '2030-01-14', { workout: 0 });
  assert.deepEqual(chips(app), { Imaginary: [0, 'Short'], Pretend: [0, 'Short'] });
  assert.equal(muscles(app).rows[0].when, 'Last trained Jan 13.');
});

test('the three states: Short under volume.low, High over volume.high, On target from one to the other', () => {
  const at = n => {
    const app = progressPhone(p => { p.volume.low = 6; p.volume.high = 10; p.volume.muscles = ['Imaginary']; });
    did(app, n, '2030-01-14', { workout: 0 });
    const m = muscles(app).rows[0];
    return [m.state, m.off.trim()];
  };
  assert.deepEqual(at(4), ['Short', 'Short by 2.']);
  assert.deepEqual(at(6), ['On target', '']);
  assert.deepEqual(at(10), ['On target', '']); // under the file’s target of 12 and still not High: the top is high
  assert.deepEqual(at(13), ['High', '3 over.']);
});

test('without volume.high the aim is “or more” and no muscle is High, and one below low is left out', async () => {
  for (const high of [undefined, 2]) {
    const app = progressPhone(p => { p.volume.high = high; });
    did(app, 30, '2030-01-14', { workout: 0 });
    const screen = await onProgressPage(app);
    assert.match(shown(screen), /Imaginary &ensp;30 sets, aim 6 or more On target/);
    assert.doesNotMatch(screen, />High</);
  }
});

test('the card says how many muscles are short, shows three, and a row opens all of them', async () => {
  const app = progressPhone(p => { p.volume.high = 10; p.volume.muscles = ['Imaginary', 'Pretend', 'Attic', 'Cellar']; });
  did(app, 12, '2030-01-14', { workout: 0 });
  const screen = await onProgressPage(app);
  const card = shown(screen.match(/id="muscles">([\s\S]*?)id="trends"/)[1]);
  assert.match(card, /2 muscles are short Sets this week\. Imaginary/);
  assert.match(card, /Imaginary &ensp;12 sets, aim 6 to 10 High Pretend &ensp;6 sets, aim 6 to 10 On target Attic &ensp;0 sets, aim 6 to 10 Short All 4 muscles/);
  assert.doesNotMatch(card, /Cellar|Last trained/);
  await app.tap('pgOpen', { p: 'muscles' });
  const all = shown(app.screen());
  assert.match(all, /Sets per muscle This week, Mon to Sun/);
  assert.match(all, /High 2 over\. Last trained Mon\./);
  assert.match(all, /Cellar &ensp;0 sets, aim 6 to 10 Short by 6\. Not trained yet\./);
  assert.match(all, /Aims come from your program\. A set counts once it is ticked\./);
});

test('a program without the fields shows no card', async () => {
  const bare = {
    'no volume': p => { delete p.volume; },
    'no low': p => { delete p.volume.low; },
    'no muscles on any exercise': p => { for (const e of Object.values(p.exercises)) { delete e.muscles; delete e.volume; } },
  };
  for (const [name, change] of Object.entries(bare)) {
    const screen = await onProgressPage(progressPhone(change));
    assert.doesNotMatch(screen, /Sets per muscle/, name);
    assert.match(screen, /Last 28 days/, name);
  }
  assert.doesNotMatch(await onProgressPage(openApp()), /Sets per muscle/, 'no program');
});

test('with no list of muscles in the file, every muscle the exercises count for is listed', () => {
  const app = progressPhone(p => { delete p.volume.muscles; });
  assert.deepEqual(muscles(app).rows.map(m => m.name), ['Imaginary', 'Pretend']);
});

test('a day is full from 90% of its target, and today counts once it is full', async () => {
  const app = openApp();
  setClock(app, '2030-01-16T12:00:00');
  app.run(`ui.date=ui.now=today();S.targets.kcal=1000;S.targets.trainOn=false;S.targetHistory={}`);
  const ate = (k, kcal) => app.run(`S.log['${k}']={entries:[{id:'e${k}',slot:'Lunch',name:'Stew',g:100,kcal:${kcal},p:1,c:1,f:1}]}`);
  ate('2030-01-14', 900);
  ate('2030-01-15', 890);
  ate('2030-01-16', 500);
  let screen = await onProgressPage(app);
  assert.match(screen, />Enough food on 1 of 2 days</);
  assert.equal(screen.match(/class="dish no"/g).length, 4, 'the days to come are dashed');
  assert.match(screen, /height:100%[\s\S]*height:89%[\s\S]*height:50%/);
  ate('2030-01-16', 950);
  assert.match(await onProgressPage(app), />Enough food on 2 of 3 days</);
  setClock(app, '2030-01-21T12:00:00');
  assert.match(await onProgressPage(app), />No day with enough food yet</);
  ate('2030-01-21', 900);
  assert.match(await onProgressPage(app), />Enough food on 1 of 1 day</);
});

test('the week is counted from the first day with food, and says so before there is one', async () => {
  const app = openApp();
  const title = async () => (await onProgressPage(app)).match(/class="ctitle">([^<]*)</)[1];
  const ate = (k, kcal) => app.run(`S.log['${k}']={entries:[{id:'e${k}',slot:'Lunch',name:'Stew',g:100,kcal:${kcal},p:1,c:1,f:1}]}`);
  setClock(app, '2030-01-14T12:00:00'); // a Monday
  app.run('ui.date=ui.now=today()');
  assert.equal(await title(), 'No food logged yet');
  setClock(app, '2030-01-16T12:00:00');
  app.run('ui.date=ui.now=today()');
  assert.equal(await title(), 'No food logged yet', 'two days with nothing are not two days short');
  ate('2030-01-16', 500);
  assert.equal(await title(), 'No day with enough food yet', 'the first day, not yet full');
  ate('2030-01-16', 2600);
  assert.equal(await title(), 'Enough food on 1 of 1 day', 'the days before the first food are not counted');
  ate('2030-01-15', 500);
  assert.equal(await title(), 'Enough food on 1 of 2 days');
});

test('the last 28 days give weight, food and a lift a line each, with what changed', async () => {
  const app = progressPhone();
  assert.match(shown(await onProgressPage(app)), /Weight No weigh-ins yet Food No complete days in 28 days Lifts No sets yet/);
  app.run(`S.targets.kcal=2000;S.targets.trainOn=false;S.targetHistory={};
    S.weights['2029-12-01']=90;S.weights['2030-01-01']=83;S.weights['2030-01-16']=82;
    for(const[k,kcal]of[['2030-01-08',1900],['2030-01-15',2100],['2030-01-16',5000]])S.log[k]={complete:k!=='2030-01-16',entries:[{id:'e'+k,slot:'Lunch',name:'Stew',g:1,kcal,p:1,c:1,f:1}]}`);
  liftedOn(app, '2030-01-07', 35);
  liftedOn(app, '2030-01-14', 45, { cycle: 1 }); // the same program day, a cycle later
  const screen = shown(await onProgressPage(app));
  assert.match(screen, /Weight 180\.8 lb Down 2\.2 lb/);
  assert.match(screen, /Food 2,000 kcal A day, on target/);
  assert.match(screen, /Wobble press 45 lb Up 10 lb/);
  assert.doesNotMatch(screen, /ATP/, 'the website has no readings');
  await app.tap('pgOpen', { p: 'lift', id: 'wobble-press' });
  assert.match(app.screen(), /<h1>Training<\/h1>[\s\S]*id="liftpick"/);
});

test('the ATP line is the last four weeks of the 6-month view against the four before, and opens its chart', async () => {
  const { app, phone } = made();
  const k = app.run('today()');
  phone.spans.length = 0;
  await app.tap('tab', { t: 'progress' });
  assert.deepEqual(phone.spans, ['half']);
  assert.match(shown(app.screen()), /ATP Reading…/);
  const reply = bodyHalf(k);
  reply.marks.forEach((m, i) => { m.ready = i < 22 ? 60 : 68; });
  app.context.window.fuelBodyWeek(JSON.stringify(reply));
  assert.match(shown(app.screen()), /ATP 68 8 above last month/);
  await app.tap('pgOpen', { p: 'score' });
  assert.deepEqual(phone.spans, ['half', 'month']);
  app.context.window.fuelBodyWeek(JSON.stringify(bodyMonth(k)));
  assert.match(app.screen(), /aria-label="Back to Progress"[\s\S]*<h1>Last 30 days<\/h1>/);
  await app.tap('pgBack');
  assert.match(app.screen(), /<h1>Progress<\/h1>/);
  assert.equal(app.run('ui.span'), null);
});

// a correction was learned before, and the watch now has only two days that count
test('with too few watch days a correction already found is not used for now, and no line says not corrected yet', () => {
  const app = burnApp({ watch: [1, 2], eaten: 9 });
  app.run('S.usedCorrection={day:today(),factor:0.9};save()');
  const energy = app.energy(), copied = app.run('weekText(monday(today()))');
  assert.equal(app.burn(), 3000);
  assert.match(energy, /From your watch, only 2 days\. The correction is not used for now\./);
  assert.match(energy, /class="chip sun">Correction not used</);
  assert.match(energy, /Watch correction<\/span><span[^>]*>not used for now</);
  assert.match(copied, /\(from your watch, correction not used for now\)\n/);
  assert.match(copied, /\nWatch correction: not used for now · 9 complete days/);
  assert.doesNotMatch(energy, /Not corrected yet|not corrected yet/);
});

test('Energy says why a rejected food and weight burn is not used', () => {
  // no watch for two weeks, older complete days with a burn, and a steep swing
  const swung = watch => {
    const app = burnApp({ watch, ate: 2000, weigh: false, hours: 14, before: 28 });
    app.run('for(const n of [0,2,5,7,10])S.weights[addDays(today(),-n)]=80+n*0.3');
    return app;
  };
  for (const [watch, from] of [[range(14, 27), 'height, age and weight'], [[1, 2, ...range(14, 27)], 'watch days']]) {
    const app = swung(watch), energy = app.energy();
    assert.match(energy, new RegExp(`The weight change looks too fast to be real, or some food is missing\\. So your daily burn comes from your ${from} for now\\.`));
    assert.doesNotMatch(energy, /complete days with Health data|enough complete days/);
    assert.match(energy, /Watch correction<\/span><span[^>]*>not used for now</);
  }
  const app = swung([]);
  app.run('S.profile.age=0');
  assert.match(app.energy(), /Add your height and age in Settings, under Profile\./);
  assert.doesNotMatch(app.energy(), /too fast to be real/);
  // with too few complete days there is nothing to leave out, and the old advice stays
  assert.match(burnApp({ watch: [1], eaten: 9 }).energy(), /To use your own numbers, add 1 more complete day\./);
});

test('with no watch to correct, Energy counts to 10 complete days and 5 weigh-ins', () => {
  const energy = burnApp({ watch: [], eaten: 9 }).energy();
  assert.match(energy, /To use your own numbers, add 1 more complete day\./);
  assert.match(energy, /Complete days, last 28 days<\/span><span[^>]*>9 days, 10 needed to work it out from food</);
  assert.match(energy, /Weigh-ins, last 28 days<\/span><span[^>]*>28 weigh-ins, 5 needed</);
  assert.match(energy, />Daily burn<\/h2>/);
  assert.match(energy, /class="chip sun">Not corrected yet</);
  assert.match(energy, /Watch correction<\/span><span[^>]*>not started</);
  assert.match(burnApp({ watch: [], eaten: 10 }).energy(), /From your food and weight, 10 days\./); // one more was enough
  assert.match(burnApp({ watch: [], eaten: 9, weigh: false }).energy(), /add 1 more complete day and 5 weigh-ins across 10 days\./);
  // with a watch to correct it asks for what a correction needs
  const worn = burnApp({ watch: range(0, 13), eaten: 9 }).energy();
  assert.match(worn, /To correct it, add 13 more complete days with Health data\./);
  assert.match(worn, />9 days, 22 needed to correct the watch</);
  assert.match(worn, />28 weigh-ins, 12 needed</);
  assert.match(worn, /The burn from your watch is not corrected yet\. To correct it, add /);
});

test('the week’s average burn and pace leave out a short watch day, as the daily burn does', () => {
  const app = burnApp({ watch: range(0, 27), hours: 14, before: 28 }), start = app.run('monday(addDays(today(),-7))');
  app.run(`S.health[addDays('${start}',2)]={active:700,resting:0,watchHours:3};ui.week='${start}'`);
  // the other six days: 3,000 × 0.9 burned and 2,700 eaten, so no change is implied
  assert.deepEqual(app.json(`(s=>[s.burn,s.burnDays,Math.round(s.expKg*1000),s.bothN])(weekStats('${start}'))`), [3000, 6, 0, 6]);
  const copied = app.run(`weekText('${start}')`);
  assert.match(copied, /\nBurn from your watch: avg 3,000 kcal\/day over 6 days · daily burn avg 2,700 kcal\/day, corrected × 0\.90\n/);
  assert.match(copied, /· daily burn 2,700 \(from your watch, corrected\)\n/);
  assert.match(copied, /\nWatch correction: corrected × 0\.90 · 28 complete days in the last 28 \(22 needed to correct the watch\)\n/);
  assert.match(app.energy(), /class="chip lime">Corrected</);
  assert.equal(copied.match(/· daily burn [\d,]+ \(not counted\) ·/g).length, 1);
  assert.match(copied, /· daily burn 630 \(not counted\) ·/);
  assert.match(app.run('pWeek()'), /From intake − burn.{0,80}· 6 days/);
});

test('the Food page and the week summary give the same burn from the watch, and call the corrected one daily burn', () => {
  // the watch says 3,000 a day, and 2,700 eaten at a steady weight makes the daily burn 2,700
  const app = burnApp({ watch: range(0, 27), before: 28 }), start = app.run('monday(addDays(today(),-7))');
  app.run(`ui.week='${start}'`);
  const food = app.energy(), copied = app.run(`weekText('${start}')`);
  const onFood = food.match(/Burn from your watch, 7-day average<\/span><span[^>]*>([\d,]+) kcal/)[1];
  const inSummary = copied.match(/\nBurn from your watch: avg ([\d,]+) kcal/)[1];
  assert.deepEqual([onFood, inSummary], ['3,000', '3,000']);
  assert.match(food, /Daily burn, estimate[^<]*<\/div><div class="hero">2,700</);
  assert.match(copied, /· daily burn 2,700 \(from your watch, corrected\)\n/);
  assert.match(copied, /\nBurn from your watch: .* · daily burn avg 2,700 kcal\/day, corrected × 0\.90\n/);
  assert.equal(copied.match(/· daily burn 2,700 · /g).length, 7, 'each day line');
  assert.doesNotMatch(copied, /[·−] burn /, 'no number is called just burn');
});

// A Wednesday: 8 and 9 days before it are the Tuesday and Monday of the week summarised.
const WEDNESDAY = '2030-01-16T12:00:00';

test('while the watch correction is not used, the week summary calls only one number daily burn', () => {
  const app = burnApp({ watch: range(0, 27), before: 28, on: WEDNESDAY });
  app.energy();
  // the watch is left off: 2 of the last 14 days count, so food and weight give the daily burn
  app.run(`for(let n=0;n<14;n++)if(n!==8&&n!==9)delete S.health[addDays(today(),-n)]`);
  assert.deepEqual(app.json('(td=>[td.way,td.calibrated])(tdee())'), ['food', true]);
  const copied = app.run(`weekText(monday(addDays(today(),-7)))`);
  assert.match(copied, /· daily burn 2,700 \(from food and weight\)\n/);
  assert.equal(copied.match(/daily burn [\d,]/g).length, 1);
  assert.match(copied, /\nBurn from your watch: avg 3,000 kcal\/day over 2 days · burn from your watch, corrected: avg 2,700 kcal\/day, × 0\.90\n/);
  assert.match(copied, /· implied by intake − burn from your watch, corrected /);
  assert.match(copied, /· burn from your watch, corrected 2,700 · /);
  assert.match(copied, /\nWatch correction: not used for now · /);
});

test('a watch not corrected yet beside a burn from food: the week summary calls only one number daily burn', () => {
  const app = burnApp({ watch: [8, 9], ate: 2500, on: WEDNESDAY });
  assert.deepEqual(app.json('(td=>[td.way,td.calibrated])(tdee())'), ['food', false]);
  const copied = app.run(`weekText(monday(addDays(today(),-7)))`);
  assert.equal(copied.match(/daily burn [\d,]/g).length, 1);
  assert.match(copied, /· burn from your watch 3,000 · /);
  assert.doesNotMatch(copied, /burn from your watch, corrected/);
});

test('the lift line compares the latest workout only with workouts of the same program day', async () => {
  const app = progressPhone();
  // day 1 is heavy and day 2 light, and both go up
  liftedOn(app, '2030-01-01', 200);
  liftedOn(app, '2030-01-03', 120, { day: 1 });
  liftedOn(app, '2030-01-08', 210, { cycle: 1 });
  liftedOn(app, '2030-01-10', 130, { cycle: 1, day: 1 });
  assert.deepEqual(app.json('(l=>[l.says,l.pts])(liftLine())'), ['Up 10 lb', [120, 130]]);
  assert.match(shown(await onProgressPage(app)), /Wobble press 130 lb Up 10 lb/);
});

test('with one workout of the latest program day, the lift line compares it with nothing', () => {
  const app = progressPhone();
  liftedOn(app, '2030-01-08', 200);
  liftedOn(app, '2030-01-10', 120, { day: 1 });
  assert.equal(app.run('liftLine().says'), 'No same workout to compare');
  // the first day of another block is another program day
  app.run(`addProgram(readProgram(${JSON.stringify(read('test/browser/made-up-program.json').replace('"made-up-a"', '"made-up-c"'))}))`);
  liftedOn(app, '2030-01-14', 150, { block: 'made-up-c' });
  assert.equal(app.run('liftLine().says'), 'No same workout to compare');
});

// The made-up program's third cycle holds the loads: its lighter week. One lift, one workout a cycle, on the same day.
const byCycle = (lbs, change) => {
  const app = progressPhone(change);
  lbs.forEach((lb, cycle) => liftedOn(app, `2030-01-${String(2 + cycle * 4).padStart(2, '0')}`, lb, { cycle }));
  return app;
};
const liftLineOf = app => app.json('(l=>[l.says,l.pts])(liftLine())');
const liftTitle = async app => { await app.tap('pgOpen', { p: 'lift', id: 'wobble-press' }); return chartLabel(app, 'liftchart').split('. ')[0]; };

test('a planned lighter week is not counted as a loss of strength', async () => {
  const app = byCycle([100, 105, 60]);
  assert.deepEqual(liftLineOf(app), ['Up 5 lb', [100, 105]]);
  assert.match(shown(await onProgressPage(app)), /Wobble press 105 lb Up 5 lb/);
  assert.equal(await liftTitle(app), 'Wobble press is up 6 lb in 2 cycles');
  assert.equal(app.run('charts.liftchart.length'), 3, 'the lighter week keeps its dot');
});

test('a real loss still shows, with or without a lighter week after it', async () => {
  for (const lbs of [[105, 95], [105, 95, 60]]) {
    const app = byCycle(lbs);
    assert.deepEqual(liftLineOf(app), ['Down 10 lb', [105, 95]]);
    assert.match(shown(await onProgressPage(app)), /Wobble press 95 lb Down 10 lb/);
    assert.equal(await liftTitle(app), 'Wobble press is down 12 lb in 2 cycles');
  }
});

test('with one workout outside the lighter week, the lift compares it with nothing', async () => {
  const app = progressPhone();
  liftedOn(app, '2030-01-08', 100);
  liftedOn(app, '2030-01-14', 60, { cycle: 2 });
  assert.equal(app.run('liftLine().says'), 'No same workout to compare');
  await onProgressPage(app);
  assert.equal(await liftTitle(app), 'Wobble press');
});

/* The same block loaded again, with the lighter week on the cycle `marked`. Days finished before keep how they were
   done (keptHold), whatever their cycle says now */
const loadedAgain = (app, marked) => {
  const program = JSON.parse(read('test/browser/made-up-program.json'));
  program.cycles = program.cycles.map((_, i) => ({ plan: 'usual', ...(i === marked && { hold: true }) }));
  app.run(`addProgram(readProgram(${JSON.stringify(JSON.stringify(program))}))`);
};

test('a finished week stays a normal one after its cycle is loaded again as the lighter week', async () => {
  const app = byCycle([100, 110]);
  loadedAgain(app, 1);
  assert.deepEqual(app.json(`[0,1].map(c=>trHolds(blocks()['made-up-a'],c,0))`), [false, false]);
  assert.deepEqual(liftLineOf(app), ['Up 10 lb', [100, 110]]);
  assert.match(shown(await onProgressPage(app)), /Wobble press 110 lb Up 10 lb/);
  assert.equal(await liftTitle(app), 'Wobble press is up 12 lb in 2 cycles');
});

test('a finished lighter week stays one after the file is loaded without its mark', async () => {
  const app = byCycle([100, 105, 60]);
  loadedAgain(app);
  assert.equal(app.run(`trHolds(blocks()['made-up-a'],2,0)`), true);
  assert.deepEqual(liftLineOf(app), ['Up 5 lb', [100, 105]]);
  assert.match(shown(await onProgressPage(app)), /Wobble press 105 lb Up 5 lb/);
  assert.equal(await liftTitle(app), 'Wobble press is up 6 lb in 2 cycles');
});

test('a cycle with one day done normally and one held is compared by both on the lift chart', async () => {
  const app = byCycle([100, 110]);
  loadedAgain(app, 1); // day 1 of cycle 2 was finished before; day 2 is done as part of the lighter week
  liftedOn(app, '2030-01-12', 70, { cycle: 1, day: 1 });
  await onProgressPage(app);
  assert.equal(await liftTitle(app), 'Wobble press is up 12 lb in 2 cycles');
});

test('cycles that hold the loads are compared when there are no others', async () => {
  const app = byCycle([100, 95], p => { p.cycles[0].hold = p.cycles[1].hold = true; });
  assert.deepEqual(liftLineOf(app), ['Down 5 lb', [100, 95]]);
  await onProgressPage(app);
  assert.equal(await liftTitle(app), 'Wobble press is down 6 lb in 2 cycles');
});

test('the 7-day scale pace counts the days between the two sets of weigh-ins, and waits for 2 this week', () => {
  const app = openApp();
  // Mondays and Sundays, on an even made-up loss of 0.1 kg a day
  const weighed = day => {
    setClock(app, `2030-01-${day}T12:00:00`);
    for (const k of ['2030-01-07', '2030-01-13', '2030-01-14', '2030-01-15']) if (k <= `2030-01-${day}`) app.run(`S.weights['${k}']=80-0.1*dayDiff('2030-01-07','${k}')`);
    const kg = app.run(`weekStats('2030-01-14').actKg`);
    return [kg === null ? null : Math.round(kg * 1000) / 1000, app.run(`weekText('2030-01-14')`).match(/ · scale (.*)/)[1]];
  };
  assert.deepEqual(weighed(14), [null, 'n/a'], 'one weigh-in this week');
  assert.deepEqual(weighed(15), [-0.7, '−1.5 lb/wk']);
});

test('with cycleDays the planned workouts are one week’s share of the cycle', () => {
  const sixDays = cycleDays => progressPhone(p => {
    p.plans.usual = [1, 2, 3, 4, 5, 6].map(n => ({ name: `Made-up day ${n}`, slots: p.plans.usual[1].slots }));
    p.volume.cycleDays = cycleDays;
  });
  // 6 workouts in 8.5 days is 4.9 a week; in 7 days, or with no cycleDays, the count stands
  for (const [cycleDays, planned] of [[8.5, 5], [7, 6], [undefined, 6]]) {
    const app = sixDays(cycleDays);
    assert.equal(weekOf(app, '2030-01-14').planned, planned, `up next, cycleDays ${cycleDays}`);
    liftedOn(app, '2030-01-08', 100);
    assert.equal(weekOf(app, '2030-01-07').planned, planned, `trained, cycleDays ${cycleDays}`);
    assert.match(app.run(`weekText('2030-01-07')`), new RegExp(`\\nTraining: 1 workout of ${planned} planned `));
  }
});

test('the same block loaded with another day in the middle of a week leaves this week as the food holds it', () => {
  const load = (app, p) => app.run(`addProgram(readProgram(${JSON.stringify(JSON.stringify(p))}))`);
  let program;
  const app = progressPhone(p => { delete p.volume.cycleDays; program = p; });
  liftedOn(app, '2030-01-14', 100);
  app.run(`S.targets.trainFrom='rest';save()`);
  program.plans.usual = [...program.plans.usual, program.plans.usual[1]];
  load(app, program);
  assert.equal(weekOf(app, '2030-01-14').planned, 2);
  assert.match(app.run(`weekText('2030-01-14')`), /\nTraining: 1 workout of 2 planned /);
  // food that does not follow the training days holds no number: the program as it is now
  app.run(`delete S.targets.trainFrom;save()`);
  assert.equal(weekOf(app, '2030-01-14').planned, 3);
});

test('a finished block plans no workouts for a week with none, also when the food holds a number', () => {
  const app = progressPhone(p => { delete p.volume.cycleDays; });
  app.run(`const b=S.training.blocks['made-up-a'];for(const x of trDays(b))(b.saved||(b.saved={}))[trKey(x.c,x.d)]='made-up';
    S.targets.trainFrom='rest';save()`);
  assert.equal(app.run('S.targets.trainPlan.days'), 2, 'the food holds the days of the last cycle');
  assert.equal(weekOf(app, '2030-01-14').planned, null);
  assert.doesNotMatch(app.run(`weekText('2030-01-14')`), / planned/);
});

// Workout length, after a flight. The sets hold the date; the start and end are moments, which each zone dates its own way.
const inZone = async (zone, body) => {
  const was = process.env.TZ;
  try {
    process.env.TZ = zone;
    return await body();
  } finally {
    if (was === undefined) delete process.env.TZ; else process.env.TZ = was;
  }
};
// One ticked set and the times of its workout: 40 made-up minutes from `start`, written with the offset of where it was done.
const workoutOf = (app, date, start, { day = 0 } = {}) => {
  liftedOn(app, date, 100, { day });
  const from = Date.parse(start);
  app.run(`S.training.blocks['made-up-a'].times['0|${day}'] = { start: ${from}, end: ${from + 40 * 6e4} }; save()`);
};
const lengthDates = app => app.json(`trLengths(S.training.blocks['made-up-a']).map(x=>x.date)`);

test('after a flight east or west, Workout length keeps the date the workout was done on', async () => {
  const app = await inZone('America/Bogota', () => {
    const app = progressPhone();
    workoutOf(app, '2030-12-31', '2030-12-31T20:00:00-05:00'); // 8 PM, January 1 in Madrid
    workoutOf(app, '2031-01-01', '2031-01-01T00:30:00-05:00', { day: 1 }); // 12:30 AM, December 31 in Los Angeles
    return app;
  });
  for (const zone of ['America/Bogota', 'Europe/Madrid', 'America/Los_Angeles']) await inZone(zone, async () => {
    assert.deepEqual(lengthDates(app), ['2030-12-31', '2031-01-01'], zone);
    assert.match(shown(await onProgress(app)), /Kitchen day Dec 31 40 min .*Hallway day Jan 1 40 min/, zone);
  });
});

test('Workout length dates a workout by its earliest ticked set, and by its start when no set has a date', async () => {
  await inZone('America/Bogota', () => {
    const app = progressPhone();
    // begun before midnight, one set more after it
    workoutOf(app, '2030-01-09', '2030-01-08T23:40:00-05:00');
    liftedOn(app, '2030-01-08', 100);
    workoutOf(app, null, '2030-01-10T18:00:00-05:00', { day: 1 });
    assert.deepEqual(lengthDates(app), ['2030-01-08', '2030-01-10']);
  });
});

test('the same day in two years reads apart in the weigh-ins and at the ends of the weight chart', async () => {
  const app = openApp();
  setClock(app, '2030-03-10T12:00:00');
  app.run(`S.weights={'2029-03-02':80,'2030-03-02':78};ui.range=0;save()`);
  await app.tap('tab', { t: 'progress' });
  await app.tap('pgOpen', { p: 'weight' });
  const rows = [...app.screen().matchAll(/data-a="weigh" data-k="[^"]*"><span class="nm">([^<]*)/g)].map(m => m[1]);
  assert.deepEqual(rows, ['Sat, Mar 2', 'Fri, Mar 2, 2029']);
  // the longer first label starts at the card's edge, so that two of them still fit 320 wide
  assert.match(app.screen(), /<text x="0" [^>]*>Mar 2, 2029<\/text>\s*<text [^>]*>Mar 2<\/text>/);
});

test('a lift row from more than 11 months ago is written with its year', async () => {
  const app = await nothingLogged();
  setClock(app, '2030-03-10T12:00:00');
  addSets(app, 'made-up-a', [lift('made-up-a', { date: '2029-03-02' }), lift('made-up-a', { cycle: 1, date: '2030-03-02' })]);
  const screen = await onProgress(app);
  assert.match(screen, />Cycle 1 · Mar 2, 2029<small>/);
  assert.match(screen, />Cycle 2 · Mar 2<small>/);
});

test('an old week inside one month is written with both of its dates in full', () => {
  const app = openApp();
  setClock(app, '2030-03-10T12:00:00');
  const card = k => app.run(`ui.week='${k}';weekTotals(weekStats(ui.week),false)`).match(/<div class="big">([^<]*)</)[1];
  assert.equal(card('2030-02-04'), 'Feb 4 – 10');
  assert.equal(card('2029-02-05'), 'Feb 5, 2029 – Feb 11, 2029');
});

test('a week eaten on target stays on target after the goal changes, on Progress and in the week summary', () => {
  const app = openApp();
  moveTo(app, '2030-03-04'); // a Monday
  app.run('S.weights[today()] = 80');
  eatDays(app, '2030-03-04', 7);
  moveTo(app, '2030-03-11');
  assert.equal(app.run('foodWeek().title'), 'Food was on target 7 of the last 7 days');
  app.run("A.goal({ g: 'lose' })");
  assert.notEqual(app.run('S.targets.kcal'), 2600);
  assert.equal(app.run('foodWeek().title'), 'Food was on target 7 of the last 7 days');
  assert.equal(app.run('foodLine().says'), 'A day, on target');
  assert.equal(app.run("weekStats('2030-03-04').target"), 2600);
  assert.match(app.run("dayLine('2030-03-04', 0)"), /of 2,600 kcal, complete/);
  const copied = app.run("weekText('2030-03-04')");
  assert.match(copied, /\nGoal: Custom · target 2,600 kcal, /); // the week's own, so its days do not repeat it
  assert.doesNotMatch(copied.match(/\nMon, Mar 4: .*/)[0], / target /);
});

/* ---------- a past week keeps the goal it had ---------- */
// Four weeks on Lose from Monday, Feb 4, 2030, losing 1 lb a week. The app is open on the last Sunday, Mar 3
function fourWeeksOnLose() {
  const app = openApp();
  moveTo(app, '2030-02-04');
  app.run("S.settings.unit='lb';S.targets.goal='lose';save()");
  for (let i = 0; i < 28; i++) {
    eatDays(app, app.run(`addDays('2030-02-04', ${i})`), 1);
    app.run(`S.weights[today()]=(180-${i}/7)*KG_PER_LB;save()`);
  }
  return app;
}
const weekCard = (app, monday) => shown(app.run(`ui.week='${monday}';pWeek()`));
const goalLine = (app, monday) => app.run(`weekText('${monday}')`).match(/\nGoal: (.*)/)[1];

for (const [goal, name] of [['maintain', 'Maintain'], ['bulk', 'Bulk']]) {
  test(`after a tap on ${name}, the weeks lived on Lose are still judged by Lose`, () => {
    const app = fourWeeksOnLose();
    const judged = () => ['2030-02-18', '2030-02-25'].map(k => weekCard(app, k).match(/You (are|were)[^.]*\.( Plan · \w+ \S+)/)[0]);
    const before = judged();
    assert.deepEqual(before, ['You were on pace. Plan · Lose −1.0', 'You are on pace. Plan · Lose −1.0']);
    app.run(`A.goal({g:'${goal}'})`);
    assert.equal(app.run('S.targets.goal'), goal);
    assert.deepEqual(judged(), before);
  });

  test(`the summary of an old week names its own goal and target after a tap on ${name}`, () => {
    const app = fourWeeksOnLose();
    app.run(`A.goal({g:'${goal}'})`);
    assert.notEqual(app.run('S.targets.kcal'), 2600);
    const copied = app.run("weekText('2030-02-18')");
    assert.match(goalLine(app, '2030-02-18'), /^Lose · target 2,600 kcal, P 190 \/ C 290 \/ F 75 g · /);
    assert.match(copied, /\nIntake: avg 2,600 kcal on 7 complete days, 0 vs target · /);
    assert.match(copied, /\nPace: plan −1\.0 lb\/wk · /);
    assert.doesNotMatch(copied.split('\nDays:\n')[1], / target /);
  });
}

test('a week with a goal change is judged by the goal it had for most of its days', () => {
  for (const [day, goal] of [['2030-02-14', 'maintain'], ['2030-02-15', 'lose']]) { // a Thursday and a Friday
    const app = openApp();
    moveTo(app, '2030-02-11');
    app.run("S.targets.goal='lose';save()");
    eatDays(app, '2030-02-11', 7);
    moveTo(app, day);
    app.run("A.goal({g:'maintain'})");
    moveTo(app, '2030-02-20');
    assert.equal(app.run("weekStats('2030-02-11').goal"), goal, `changed on ${day}`);
    assert.equal(app.run("weekStats('2030-02-18').goal"), 'maintain');
    assert.equal(app.run("weekStats('2030-02-04').goal"), 'lose');
  }
});

test('the summary of a week with a goal change has the target of its goal, and each other day says its own', () => {
  const app = openApp();
  moveTo(app, '2030-02-11');
  app.run("S.targets.goal='lose';S.weights[today()]=80;save()");
  eatDays(app, '2030-02-11', 4);
  moveTo(app, '2030-02-15');
  app.run("A.goal({g:'maintain'})");
  const kcal = app.run('fmt(S.targets.kcal)');
  assert.notEqual(kcal, '2,600');
  moveTo(app, '2030-02-20');
  const copied = app.run("weekText('2030-02-11')");
  assert.match(copied, /\nGoal: Lose · target 2,600 kcal, /);
  assert.doesNotMatch(copied.match(/\nThu, Feb 14: .*/)[0], / target /);
  assert.match(copied.match(/\nFri, Feb 15: .*/)[0], new RegExp(` · target ${kcal} kcal · `));
});

test('in a week still under way, the newer goal counts once it has had as many days', () => {
  const app = openApp();
  moveTo(app, '2030-02-11');
  app.run("S.targets.goal='lose';save()");
  moveTo(app, '2030-02-13'); // Wednesday: Monday and Tuesday were on Lose
  app.run("A.goal({g:'maintain'})");
  assert.equal(app.run("weekStats('2030-02-11').goal"), 'lose');
  moveTo(app, '2030-02-14');
  assert.equal(app.run("weekStats('2030-02-11').goal"), 'maintain');
});

test('the summary of a week from before targets were kept says so, and not the target of a newer goal', () => {
  const app = fourWeeksOnLose();
  app.run("S.targetHistory={};A.goal({g:'maintain'})");
  const copied = app.run("weekText('2030-02-18')");
  assert.match(goalLine(app, '2030-02-18'), /^Lose · target not kept · /);
  assert.doesNotMatch(copied, /vs target/);
  assert.doesNotMatch(copied.split('\nDays:\n')[1], / target /);
});
