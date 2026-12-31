// Tests of page/train.js: training.
// Shared helpers are in helpers.mjs. Run: node --test test/train.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openApp, replace, importFile, PROGRAM_A, PROGRAM_B, loadProgram, training, withTwoBlocks, eraseAll, setClock, onTrain, shown, under, onExercise, freshBlockA, phoneInbox, watchApp, arrive, watchWithProgram, slotHolds, swapped, warmEntry, typeWarm, LB, warmPack, tapTime, zoneAt, entryOf, setEntry } from './helpers.mjs';

test('the app ships with no training program', () => {
  const app = openApp();
  assert.equal(training(app), null);
});

// the set with the fields on Train: a warm-up set, or a set of the sets
const upNext = screen => {
  const m = screen.match(/<h2>([^<]*)<\/h2><button class="btn round" data-a="trSheet"[\s\S]*?<b>(Set|Warm-up) (\d+), now<\/b>/);
  return m && `${m[1]}, ${m[2] === 'Set' ? `set ${m[3]} of ${screen.match(/data-a="trTick"/g).length}` : 'warm-up ' + m[3]}`;
};

async function focusOn(app) {
  await app.tap('trDaySheet');
  await app.tap('focusOn');
}
const loads = (app, block) => training(app).blocks[block].sets.map(x => [x.cycle, x.day, x.slot, x.set, x.done, x.date]);

test('sets ticked before and after midnight keep the day the workout began', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; S.training.blocks['made-up-b'].sets = []; save()`);
  setClock(app, '2030-01-15T23:58:00');
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  setClock(app, '2030-01-16T00:05:00');
  await app.tap('trTick', { s: '0', i: '1' });
  assert.deepEqual(loads(app, 'made-up-a'), [[0, 0, 0, 0, true, '2030-01-15'], [0, 0, 0, 1, true, '2030-01-15']]);
  const { sets, times } = training(app).blocks['made-up-a'];
  assert.deepEqual(times['0|0'], { start: sets[0].at, end: sets[1].at, offset: zoneAt(sets[0].at) });
  assert.equal(sets[1].at - sets[0].at, 7 * 60 * 1000, 'each set keeps the moment it was ticked');

  // with every tick taken back, the next one starts the workout again
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '1' });
  assert.deepEqual(training(app).blocks['made-up-a'].times, {});
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(training(app).blocks['made-up-a'].sets[0].date, '2030-01-16');
});

test('Train opens on the next unfinished day, after the furthest one trained', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; save()`);
  const heading = async () => (await onTrain(app)).match(/<h1>(.*?)<\/h1>/)[1];
  assert.equal(await heading(), 'Kitchen day');
  app.run(`const b = S.training.blocks['made-up-a'];
    b.sets = [0, 1].map(i => ({ block: 'made-up-a', cycle: 0, day: 1, slot: 0, set: i, exercise: 'sofa-lift', name: 'Sofa lift', weight: null, reps: 9, done: true, date: '2030-01-15' }))`);
  const cycleShown = async () => { await onTrain(app); await app.tap('trDaySheet'); return app.sheet(); };
  assert.match(await cycleShown(), /Cycle 2 of 3/, 'the day before it was left out, and does not pull the screen back');
  assert.equal(await heading(), 'Kitchen day');
  app.run(`b.program.cycles.forEach((c, i) => b.program.plans[c.plan].forEach((d, j) => d.slots.forEach((x, s) => { b.skips[i + '|' + j + '|' + s] = true; })))`);
  assert.match(await cycleShown(), /Cycle 3 of 3/, 'with everything done or skipped, the last day shows');
});

const lead = screen => screen.match(/<p id="leadp">(.*?)<\/p>/)[1];

test('sets logged for an exercise the program no longer has in that slot stay under their own name', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  app.fire('input', { id: '', value: '95', dataset: { tw: 'weight', s: '0', i: '0' } });
  await app.tap('trTick', { s: '0', i: '0' });
  const before = training(app).blocks['made-up-a'].sets[0];

  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots.shift(); // the teapot row moves up into the wobble press's slot
  await loadProgram(app, JSON.stringify(changed));
  const screen = await onTrain(app);
  assert.deepEqual([upNext(screen), under(screen)], ['Teapot row, set 1 of 2', '0 of 2 sets done']);
  assert.doesNotMatch(screen, /aria-pressed="true" aria-label="Teapot row/);
  assert.match(shown(screen), /Logged before the plan changed .*These sets keep their old name\. Wobble press 95 lb/);

  await app.tap('trTick', { s: '0', i: '0' });
  const { sets } = training(app).blocks['made-up-a'];
  assert.deepEqual(sets[0], before, 'the older record is left as it was');
  assert.deepEqual([sets[1].exercise, sets[1].name, sets[1].done], ['teapot-row', 'Teapot row', true]);
});

test('a day resumed days later dates the new sets that day, and keeps the workout’s times', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  setClock(app, '2030-01-14T18:00:00');
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  const monday = block().times['0|0'];

  setClock(app, '2030-01-17T18:00:00');
  await app.tap('trTick', { s: '0', i: '1' });
  setClock(app, '2030-01-17T18:05:00');
  await app.tap('trTick', { s: '0', i: '2' });
  assert.deepEqual(block().sets.map(x => x.date), ['2030-01-14', '2030-01-17', '2030-01-17']);
  assert.deepEqual(block().times['0|0'], monday);

  setClock(app, '2030-01-30T09:00:00'); // a tick corrected long afterwards
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(block().sets[0].date, '2030-01-30');
  assert.deepEqual(block().times['0|0'], monday);
});

// A workout of two sets the watch saved, 18:00 to 18:30, with its day open on Train. health: the watch wrote it to Health.
async function watchSaved(health) {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  const at = time => tapTime('2030-01-14', time), times = { start: at('18:00'), end: at('18:30') };
  setClock(app, '2030-01-14T18:30:00');
  arrive(app, phone, setEntry('s1', '2030-01-14', '18:05'), setEntry('s2', '2030-01-14', '18:10', { set: 1 }),
    entryOf('w1', '2030-01-14', '18:30', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 }, ...times, ...(health ? { health } : {}) }));
  await onTrain(app);
  await app.tap('trDaySheet');
  await app.tap('trPick', { d: '0' });
  return {
    app, times,
    now: () => { const t = training(app).blocks['made-up-a'].times['0|0']; return t && { start: t.start, end: t.end }; },
    toHealth: () => app.json("doneWorkouts('2030-01-01').map(w => ({ start: w.start, end: w.end }))"), // what the phone writes itself
  };
}

test('a set ticked or ticked again later leaves the times of a workout the watch saved', async () => {
  // health false: Health refused the watch, so the phone writes this workout, with the watch’s times
  for (const health of [true, false]) {
    const { app, times, now, toHealth } = await watchSaved(health);
    const tick = i => app.tap('trTick', { s: '0', i });
    setClock(app, '2030-01-14T19:00:00');
    await tick('2'); // a forgotten set, soon after
    assert.deepEqual(now(), times, 'not made longer');
    await tick('2');
    setClock(app, '2030-01-15T09:00:00');
    await tick('2'); // and the next day
    assert.deepEqual(now(), times);
    assert.deepEqual(toHealth(), health ? [] : [times]);
  }
});

test('the only ticked set ticked again later does not replace a watch workout’s times, so Health gets no second one', async () => {
  for (const health of [true, false]) {
    const { app, times, now, toHealth } = await watchSaved(health);
    const tick = i => app.tap('trTick', { s: '0', i });
    setClock(app, '2030-01-15T09:00:00');
    await tick('0'); await tick('1'); // every set unticked
    assert.deepEqual(now(), times);
    await tick('0');
    assert.deepEqual(now(), times);
    assert.deepEqual(toHealth(), health ? [] : [times]);
  }
});

test('a swap after the watch saved the workout keeps its times, so Health gets no second workout', async () => {
  for (const health of [true, false]) {
    const { app, times, now, toHealth } = await watchSaved(health);
    setClock(app, '2030-01-14T19:00:00');
    await onExercise(app, '0', 'trSwap'); // it holds the only ticked sets
    await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
    assert.deepEqual(now(), times);
    await app.tap('trTick', { s: '0', i: '0' });
    assert.deepEqual(now(), times);
    assert.deepEqual(toHealth(), health ? [] : [times]);
  }
});

test('in a superset the next set is the partner’s, the one with fewer done', async () => {
  const paired = JSON.parse(PROGRAM_A);
  paired.plans.usual[0].slots[0].superset = 'pair'; // the teapot row already carries it
  const app = openApp();
  await loadProgram(app, JSON.stringify(paired));
  assert.equal(upNext(await onTrain(app)), 'Wobble press, warm-up 1');
  for (const [s, i, next] of [['0', '0', 'Teapot row, set 1 of 2'], ['1', '0', 'Wobble press, set 2 of 3'],
    ['0', '1', 'Teapot row, set 2 of 2'], ['1', '1', 'Wobble press, set 3 of 3']]) {
    await app.tap('trTick', { s, i });
    assert.equal(upNext(app.screen()), next, `after slot ${s} set ${i}`);
  }
});

test('planned sets can be removed down to one, and the day is done against what remains', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '0', i: '1' });
  await onExercise(app, '0', 'trRemove');
  await onExercise(app, '1', 'trSkip');
  assert.match(shown(app.screen()), /Kitchen day done ?2 sets/);
  await onExercise(app, '0', 'trRemove'); // a ticked planned set goes too, and Undo brings it back
  assert.deepEqual([block().cuts, block().sets.length], [{ '0|0|0': 2 }, 1]);
  await app.tap('undo');
  assert.deepEqual([block().cuts, block().sets.length], [{ '0|0|0': 1 }, 2]);
  await onExercise(app, '0', 'trAdd');
  assert.deepEqual(block().cuts, {});
  assert.equal(upNext(app.screen()), 'Wobble press, set 3 of 3');
});

test('a removed set stays with its exercise, so one that a changed program moves into the slot shows all its sets', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await onExercise(app, '0', 'trRemove');
  await onExercise(app, '0', 'trRemove'); // one of the wobble press's three planned sets is left

  const changed = JSON.parse(PROGRAM_A);
  changed.plans.usual[0].slots.shift(); // the two-set teapot row moves up into its slot
  await loadProgram(app, JSON.stringify(changed));
  assert.equal(upNext(await onTrain(app)), 'Teapot row, set 1 of 2');
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(upNext(app.screen()), 'Teapot row, set 2 of 2');
  await onExercise(app, '0', 'trAdd'); // an added set is a third one, and the old cut is not spent on it
  assert.deepEqual([block().cuts, block().cutFor], [{ '0|0|0': 2 }, { '0|0|0': 'wobble-press' }]);

  await loadProgram(app, PROGRAM_A);
  assert.equal(upNext(await onTrain(app)), 'Wobble press, warm-up 1');
  assert.equal(app.screen().match(/data-a="trTick"/g).length, 1, 'the cut is still the wobble press’s');
});

test('a set removed before cuts named their exercise is tied to the one in its slot when the app opens', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  app.run(`const b = S.training.blocks['made-up-a']; b.cuts = { '0|0|0': 2, '7|0|0': 1 }; delete b.cutFor; save()`);
  const again = openApp(app.localStorage);
  const b = training(again).blocks['made-up-a'];
  assert.deepEqual([b.cuts, b.cutFor], [{ '0|0|0': 2 }, { '0|0|0': 'wobble-press' }], 'a cut for no slot goes');
  assert.equal(upNext(await onTrain(again)), 'Wobble press, warm-up 1');
  assert.equal(again.screen().match(/data-a="trTick"/g).length, 1);
});

test('a swap takes the slot’s sets with it, counts warm-ups as typed for the old exercise, and Undo returns all of it', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  app.run(`Object.assign(S.training.blocks['made-up-a'], { cuts: { '0|0|0': 1 }, cutFor: { '0|0|0': 'wobble-press' }, warmTicks: { '0|0|0': [true] }, warmCounts: { '0|0|0': 2 } }); save()`);
  const block = () => training(app).blocks['made-up-a'];
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('trTick', { s: '1', i: '0' });
  const before = block();
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  const b = block();
  assert.deepEqual([b.swaps, b.cuts, b.cutFor, b.warmTicks, b.warmCounts], [{ '0|0|0': 'alt:mop-twirl' }, {}, {}, {}, {}]);
  assert.deepEqual(b.sets.map(x => x.name), ['Teapot row'], 'the other slot keeps its set');
  assert.deepEqual(b.times, before.times, 'a set is still ticked, so the workout keeps its times');
  await app.tap('undo');
  assert.deepEqual(block(), before);

  await app.tap('trTick', { s: '1', i: '0' }); // now the swapped slot holds the only tick
  const only = block();
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  assert.deepEqual(block().times, {}, 'no set is ticked, so the day has no workout time');
  await app.tap('undo');
  assert.deepEqual(block(), only);
});

test('a superset moves as one, even when its slots are apart in the program', async () => {
  const p = JSON.parse(PROGRAM_A);
  const [press, row] = p.plans.usual[0].slots;
  p.plans.usual[0].slots = [row, { ...press, superset: undefined }, { ...row, exercise: 'sofa-lift' }]; // row and sofa lift share "pair"
  const app = openApp();
  await loadProgram(app, JSON.stringify(p));
  const block = () => training(app).blocks['made-up-a'];
  const shown = () => app.json('trSlots(blocks()[ui.tr.b], ui.tr.c, ui.tr.d).map(q => q.s)');
  await onTrain(app);
  assert.deepEqual(shown(), [0, 2, 1]);
  await onExercise(app, '0', 'trMove', { n: '1' });
  assert.deepEqual([block().order, shown()], [{ '0|0': [1, 0, 2] }, [1, 0, 2]]);
  await onExercise(app, '2', 'trMove', { n: '-1' }); // either of the pair names it
  assert.deepEqual([block().order, shown()], [{}, [0, 2, 1]]);
  await app.tap('undo');
  assert.deepEqual(shown(), [1, 0, 2]);
});

test('a swapped-out exercise stays with its own slot, so no other slot can take it', async () => {
  const p = JSON.parse(PROGRAM_A);
  p.exercises['pan-flip'] = { name: 'Pan flip', muscles: ['Imaginary'] };
  p.exercises['shelf-reach'] = { name: 'Shelf reach', muscles: ['Imaginary'] };
  p.plans.usual[0].slots[1] = { exercise: 'pan-flip', sets: 2, reps: '13', rule: 'steady' };
  const app = openApp();
  await loadProgram(app, JSON.stringify(p));
  const offered = () => [...app.sheet().matchAll(/data-a="trSwapTo" data-id="([^"]+)"/g)].map(m => m[1]);
  await onTrain(app);
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'alt:mop-twirl' });
  await onExercise(app, '1', 'trSwap');
  assert.deepEqual(offered(), ['shelf-reach'], 'not Wobble press, which Use original can bring back to slot 1');
  await onExercise(app, '0', 'trOriginal');
  assert.deepEqual(training(app).blocks['made-up-a'].swaps, {});
});

// Targets: which sets count as the last time, and what each rule asks for. Loads are in the program's unit.
async function withLogs(sets, { program = JSON.parse(PROGRAM_A), swaps = {}, holds = [], ago = {}, phone } = {}) {
  const app = phone ? watchApp(phone) : openApp();
  delete program.history;
  program.cycles = [0, 1, 2, 3].map(c => ({ plan: 'usual', ...(holds.includes(c) && { hold: true }) }));
  await loadProgram(app, JSON.stringify(program));
  const records = sets.map(([cycle, day, slot, exercise, lb, reps, set = 0, done = true]) =>
    ({ block: 'made-up-a', cycle, day, slot, set, exercise, name: exercise, weight: Math.round(lb * 453.59237) / 1000, reps, done, date: app.run(`addDays(today(), -${ago[cycle] || 0})`) }));
  app.run(`Object.assign(S.training.blocks['made-up-a'], ${JSON.stringify({ sets: records, swaps })})`);
  return app;
}
const look = (app, c, d, s) => app.json(`(()=>{const b=S.training.blocks['made-up-a'];ui.tr={b:'made-up-a',c:${c},d:${d}};
  const{last,t}=trLook(b,trSlot(b,${c},${d},${s}));return{last:last&&last.sets.map(x=>[x.load,x.reps]),kind:t.kind,fill:t.fill}})()`);
// every planned set of an exercise with 3 (Wobble press) in one cycle, or the reps given set by set
const press = (cycle, lb, reps = 11) => [].concat(Array.isArray(reps) ? reps : [reps, reps, reps]).map((n, set) => [cycle, 0, 0, 'wobble-press', lb, n, set]);

test('the programmed exercise looks back to the same day, past a cycle without it', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 9], [1, 1, 0, 'wobble-press', 99, 9]]);
  assert.deepEqual(look(app, 2, 0, 0), { last: [[40, 9]], kind: 'more', fill: [40] });
});

test('after a lighter rest cycle the target comes from the last normal cycle', async () => {
  const app = await withLogs([...press(0, 90), ...press(1, 100), ...press(2, 60, 8)], { holds: [2] });
  assert.deepEqual(look(app, 3, 0, 0), { last: [[100, 11], [100, 11], [100, 11]], kind: 'up', fill: [105, 105, 105] });
});

test('a rest cycle at the same weight does not take back the raise that was earned', async () => {
  const app = await withLogs([...press(0, 100), ...press(1, 100, 5)], { holds: [1] });
  assert.deepEqual(look(app, 2, 0, 0), { last: [[100, 11], [100, 11], [100, 11]], kind: 'up', fill: [105, 105, 105] });
});

test('a rest cycle with no normal log before it is still the last time', async () => {
  const first = await withLogs(press(0, 60), { holds: [0] });
  assert.deepEqual(look(first, 1, 0, 0), { last: [[60, 11], [60, 11], [60, 11]], kind: 'up', fill: [65, 65, 65] });
  const two = await withLogs([[0, 0, 0, 'wobble-press', 50, 9], [1, 0, 0, 'wobble-press', 60, 9]], { holds: [0, 1] });
  assert.deepEqual(look(two, 2, 0, 0).last, [[60, 9]], 'the newer of two rest cycles');
});

test('a swapped exercise looks at other days too, this cycle first, and takes the lowest slot there', async () => {
  const swaps = { '2|0|1': 'sofa-lift' };
  const app = await withLogs([[1, 0, 1, 'sofa-lift', 10, 9], [2, 1, 0, 'sofa-lift', 20, 9]], { swaps });
  assert.deepEqual(look(app, 2, 0, 1).last, [[20, 9]]);
  const program = JSON.parse(PROGRAM_A);
  program.plans.usual[1].slots.push({ ...program.plans.usual[1].slots[0] });
  const two = await withLogs([[1, 1, 1, 'sofa-lift', 77, 9], [1, 1, 0, 'sofa-lift', 33, 9]], { program, swaps });
  assert.deepEqual(look(two, 2, 0, 1).last, [[33, 9]], 'not slot 1 just because the slot on screen is slot 1');
});

test('a set left blank between two logged ones keeps its place, and a target past the last set repeats it', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 50, 11, 2]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [null, null], [50, 11]], kind: 'more', fill: [40, null, 50] });
  assert.equal(app.run("trFill({fill:[45,55]},4)"), 55);
});

test('a rule with no load step asks for reps, and at the top for something harder', async () => {
  const row = reps => [0, 1].map(set => [0, 0, 1, 'teapot-row', 30, reps, set]);
  const below = await withLogs(row(9));
  assert.equal(look(below, 1, 0, 1).kind, 'reps');
  const program = JSON.parse(PROGRAM_A);
  Object.assign(program.plans.usual[0].slots[1], { repsLow: 10, repsHigh: 13 });
  const top = await withLogs(row(13), { program });
  assert.deepEqual(look(top, 1, 0, 1), { last: [[30, 13], [30, 13]], kind: 'harder' });
});

test('a ticked set with blank reps has not reached the top, so the weight stays', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 40, null, 1]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [40, null]], kind: 'more', fill: [40, 40] });
});

test('a set that was filled but never ticked is not part of the last time', async () => {
  const app = await withLogs([[0, 0, 0, 'wobble-press', 40, 11, 0], [0, 0, 0, 'wobble-press', 65, null, 1, false], [0, 0, 0, 'wobble-press', 40, 11, 2]]);
  assert.deepEqual(look(app, 1, 0, 0), { last: [[40, 11], [null, null], [40, 11]], kind: 'more', fill: [40, null, 40] });
});

test('a tick takes the reps the target names, and last time’s only when it names none', async () => {
  const ticked = async (rule, sets, extra = {}) => {
    const program = JSON.parse(PROGRAM_A);
    program.rules.flat = { kind: 'fixed-reps', text: 'Add to the heaviest.' };
    Object.assign(program.plans.usual[0].slots[0], { rule }, extra);
    const app = await withLogs(sets, { program });
    app.run("ui.tr={b:'made-up-a',c:1,d:0};trFillSet(0,0)");
    return app.json("S.training.blocks['made-up-a'].sets.find(x=>x.cycle===1).reps");
  };
  const press = reps => [0, 1, 2].map(set => [0, 0, 0, 'wobble-press', 60, reps, set]);
  assert.equal(await ticked('climb', press(11)), 7, 'the low end of the range after a raise');
  assert.equal(await ticked('flat', press(6), { reps: '8' }), 8, 'the slot’s fixed reps');
  assert.equal(await ticked('steady', press(9)), 10, 'one more than the best set');
  assert.equal(await ticked('climb', press(9)), 9, 'more reps names no number, so last time’s');
});

// When the weight goes up: the program with a slot of each rule that adds load, 3 sets of Wobble press.
function ruled(rule, extra = {}) {
  const program = JSON.parse(PROGRAM_A);
  program.rules.stack = { kind: 'every-set', text: 'Add to every set.' };
  program.rules.flat = { kind: 'fixed-reps', text: 'Add to the heaviest.' };
  Object.assign(program.plans.usual[0].slots[0], { rule }, rule === 'climb' ? {} : { reps: '5', repsLow: undefined, repsHigh: undefined }, extra);
  return program;
}
const target = async (sets, rule = 'climb', opts = {}, cycle = 1) => {
  const app = await withLogs(sets, { program: ruled(rule), ...opts });
  const { kind, fill } = look(app, cycle, 0, 0);
  return [kind, fill];
};

test('the weight goes up only when every planned set made its reps', async () => {
  assert.deepEqual(await target(press(0, 200, 5), 'stack'), ['every-set', [205, 205, 205]]);
  assert.deepEqual(await target(press(0, 200, 5), 'flat'), ['fixed-reps', [205, 205, 205]]);
  assert.deepEqual(await target(press(0, 60, 11)), ['up', [65, 65, 65]]);
  for (const rule of ['stack', 'flat']) {
    assert.deepEqual(await target(press(0, 200, [5, 3, 2]), rule), ['repeat', [200, 200, 200]], rule + ': short sets');
    assert.deepEqual(await target(press(0, 200, [5, 5]), rule), ['repeat', [200, 200]], rule + ': a set not logged');
    assert.deepEqual(await target(press(0, 200, [5, null, 5]), rule), ['repeat', [200, 200, 200]], rule + ': blank reps');
  }
  assert.deepEqual(await target(press(0, 40, [11])), ['more', [40]], 'one set of three at the top is not all of them');
});

test('a set removed with Remove set is not planned, so it does not hold the weight back', async () => {
  const app = await withLogs(press(0, 200, [5, 5]), { program: ruled('stack') });
  app.run("Object.assign(blocks()['made-up-a'],{cuts:{'0|0|0':1},cutFor:{'0|0|0':'wobble-press'}})");
  assert.deepEqual(look(app, 1, 0, 0).fill, [205, 205]);
});

test('the heaviest set does not go on every set unless every set was done with it', async () => {
  const sets = [200, 180, 180].map((lb, set) => [0, 0, 0, 'wobble-press', lb, 5, set]);
  assert.deepEqual(await target(sets, 'flat'), ['repeat', [200, 180, 180]]);
  assert.deepEqual(await target(sets, 'stack'), ['every-set', [205, 185, 185]], 'each set was earned at its own weight');
});

test('after a miss the next session repeats the weight, and says what earns the raise', async () => {
  const app = await withLogs(press(0, 200, [5, 3, 2]), { program: ruled('flat') });
  app.run("ui.tr={b:'made-up-a',c:1,d:0};trFillSet(0,0)");
  assert.equal(app.run("(b=>{const q=trSlot(b,1,0,0);return targetText(b,q,trLook(b,q).t)})(blocks()['made-up-a'])"),
    'Target: 200 lb × 5 reps, the same weight as last time. Add 5 lb once every set makes its reps at 200 lb.');
  assert.equal(app.json("blocks()['made-up-a'].sets.find(x=>x.cycle===1).reps"), 5, 'a tick takes the planned reps, not the missed ones');
});

test('after two misses in a row the next session goes up to 10% lighter, in whole load steps', async () => {
  for (const [rule, reps] of [['stack', [5, 5, 4]], ['flat', [5, 3, 2]], ['climb', 6]]) {
    const two = [...press(0, 200, reps), ...press(1, 200, reps)];
    assert.deepEqual(await target(two, rule, {}, 2), ['lighter', [180, 180, 180]], rule);
  }
  // the drop rounds down to whole 5 lb steps: at most 10%, and one step where one is more than that
  for (const [from, to] of [[45, 40], [55, 50], [60, 55], [65, 60], [75, 70], [95, 90], [105, 95]]) {
    const two = [...press(0, from, 6), ...press(1, from, 6)];
    assert.deepEqual(await target(two, 'climb', {}, 2), ['lighter', [to, to, to]], from + ' lb');
  }
  assert.deepEqual(await target([...press(0, 5, 6), ...press(1, 5, 6)], 'climb', {}, 2), ['more', [5, 5, 5]], 'no step down to nothing, so it does not say lighter');
  assert.deepEqual(await target([...press(0, 200, 6), ...press(1, 200, 8), ...press(2, 200, 6)], 'climb', {}, 3), ['more', [200, 200, 200]], 'not in a row');
  assert.deepEqual(await target([...press(0, 200, [5, 5]), ...press(1, 200, [5, 5])], 'stack', {}, 2), ['repeat', [200, 200]], 'a set not logged is no miss');
});

test('a planned lighter week is not a miss, and after two misses it goes lighter too', async () => {
  const missedOnce = [...press(0, 200), ...press(1, 200, 6), ...press(2, 120, 4)];
  assert.deepEqual(await target(missedOnce, 'climb', { holds: [2] }, 3), ['more', [200, 200, 200]], 'the lighter week does not make it two');
  const twice = [...press(0, 200, 6), ...press(1, 200, 6)];
  assert.deepEqual(await target(twice, 'climb', { holds: [2] }, 2), ['lighter', [180, 180, 180]]);
  assert.deepEqual(await target(twice, 'climb', { holds: [2] }, 3), ['lighter', [180, 180, 180]], 'and the week after is not lowered again');
  assert.deepEqual(await target([...press(0, 100, 6), ...press(1, 100, 6)], 'climb', { holds: [0, 1] }, 2), ['more', [100, 100, 100]], 'two lighter weeks alone');
});

test('after more than two weeks away from an exercise the weight is not raised', async () => {
  for (const rule of ['stack', 'flat', 'climb']) {
    const sets = press(0, 200, rule === 'climb' ? 11 : 5);
    assert.deepEqual(await target(sets, rule, { ago: { 0: 15 } }), ['away', [200, 200, 200]], rule);
    assert.notEqual((await target(sets, rule, { ago: { 0: 14 } }))[0], 'away', rule + ': two weeks to the day');
  }
  // done since on the other day, or in another block: not away
  const since = [...press(0, 200), [1, 1, 0, 'wobble-press', 50, 9]];
  assert.deepEqual((await target(since, 'climb', { ago: { 0: 30, 1: 2 } }))[0], 'up');
  const app = await withLogs(press(0, 200), { ago: { 0: 30 } });
  await loadProgram(app, PROGRAM_B);
  app.run("blocks()['made-up-b'].sets.push({block:'made-up-b',cycle:0,day:0,slot:0,set:0,exercise:'wobble-press',name:'x',weight:20,reps:9,done:true,date:addDays(today(),-3)})");
  assert.equal(look(app, 1, 0, 0).kind, 'up');
  app.run("blocks()['made-up-b'].sets[0].date=null");
  assert.equal(look(app, 1, 0, 0).kind, 'away', 'a log with no date says nothing about when');
});

test('the sets ticked today do not end the break for the workout they are in', async () => {
  const app = await withLogs(press(0, 200), { ago: { 0: 20 } });
  app.run("ui.tr={b:'made-up-a',c:1,d:0};trFillSet(0,0);trToggle(0,0)");
  assert.deepEqual(look(app, 1, 0, 0).kind, 'away');
  assert.equal(app.run("(b=>trLook(b,trSlot(b,1,0,0)).t.kind)(blocks()['made-up-a'])"), 'away');
});

test('a skipped exercise looks back to its last real log', async () => {
  const app = await withLogs([...press(0, 200), ...press(2, 210, [4, 4, 4])], { ago: { 0: 9 }, holds: [2] });
  app.run("blocks()['made-up-a'].skips['1|0|0']=true");
  assert.deepEqual(look(app, 3, 0, 0), { last: [[200, 11], [200, 11], [200, 11]], kind: 'up', fill: [205, 205, 205] });
});

test('a new exercise asks for a weight at the lowest reps', async () => {
  const app = await withLogs([]);
  assert.equal(app.run("(b=>{ui.tr={b:'made-up-a',c:0,d:0};const q=trSlot(b,0,0,0);return targetText(b,q,trLook(b,q).t)})(blocks()['made-up-a'])"),
    'No history yet. Pick a weight you can lift for the lowest reps.');
});

// what a tick would put in, on the phone's screen and in the watch's rows, for the workout after `sets`
async function ticked(sets, opts) {
  const phone = phoneInbox(), app = await withLogs(sets, { ...opts, phone });
  saveUpTo(app, 1);
  const rows = phone.lastPack().program.days.find(x => x.cycle === 1 && x.day === 0).exercises[0].rows.map(x => x.reps);
  const screen = await onTrain(app);
  // the warm-up comes first, so the three sets are lines of text
  const onScreen = [...screen.matchAll(/>Set [123]<\/b><span class="amt">.*?<b>(\d+)<\/b> <span class="u">reps/g)].map(m => +m[1]);
  assert.deepEqual(onScreen, rows, 'the screen and the watch show the same reps');
  app.run('for(const i of [0,1,2]){trFillSet(0,i);trToggle(0,i)}');
  assert.deepEqual(app.json("[0,1,2].map(i=>S.training.blocks['made-up-a'].sets.find(x=>x.cycle===1&&x.set===i).reps)"), rows, 'and a tick takes them');
  return { app, rows };
}

test('after a short session a tick takes no fewer reps than planned, so it cannot be a second miss', async () => {
  const { app, rows } = await ticked(press(0, 100, [6, 5, 4]), { program: ruled('climb') });
  assert.deepEqual(rows, [7, 7, 7]);
  assert.deepEqual(look(app, 2, 0, 0), { last: [[100, 7], [100, 7], [100, 7]], kind: 'more', fill: [100, 100, 100] });
  // reps at or over the low end of the range stay as last time had them
  assert.deepEqual((await ticked(press(0, 100, [9, 7, 6]), { program: ruled('climb') })).rows, [9, 7, 7]);
  // the same for a rule that only adds reps, when there is a weight on it
  const program = ruled('climb');
  program.rules.climb = { kind: 'reps', text: 'Add reps.' };
  const only = await ticked(press(0, 100, 4), { program });
  assert.deepEqual(only.rows, [7, 7, 7]);
  assert.equal(only.app.run("(b=>trLook(b,trSlot(b,1,0,0)).t.aim)(blocks()['made-up-a'])"), 7, 'and the words ask for the same');
});

// the workouts before a cycle count as done, so the pack starts at that cycle
const saveUpTo = (app, cycle) => app.run(`for(let c=0;c<${cycle};c++)for(const d of [0,1])(blocks()['made-up-a'].saved||(blocks()['made-up-a'].saved={}))[c+'|'+d]=true;save();sendPack()`);

test('the watch gets the target the phone shows, also for a swap choice after a removed set', async () => {
  const cases = {
    up: press(0, 60), more: press(0, 40, 9), lighter: [...press(0, 40, 6), ...press(1, 40, 6)], away: press(0, 60),
  };
  for (const [kind, sets] of Object.entries(cases)) {
    const phone = phoneInbox(), app = await withLogs(sets, { phone, ago: kind === 'away' ? { 0: 30 } : {} });
    const cycle = Math.max(...sets.map(x => x[0])) + 1;
    saveUpTo(app, cycle);
    const day = phone.lastPack().program.days.find(x => x.cycle === cycle && x.day === 0), mine = day.exercises[0];
    const here = app.json(`(b=>{const v={b:'made-up-a',c:${day.cycle},d:0},q=trSlot(b,v.c,0,0),look=trLook(b,q,v);
      return{kind:look.t.kind,target:targetText(b,q,look.t),rows:[0,1,2].map(i=>trPlanSet(b,q,look,i))}})(blocks()['made-up-a'])`);
    assert.equal(here.kind, kind);
    assert.equal(mine.target, here.target, kind);
    assert.deepEqual(mine.rows.map(({ weight, reps }) => ({ weight, reps })), here.rows, kind);
  }
  // the swap choice was done with one set removed: the watch must not count that set as missed
  const phone = phoneInbox(), mop = [0, 1].map(set => [0, 0, 0, 'alt:mop-twirl', 60, 11, set]);
  const app = await withLogs(mop, { phone, swaps: { '0|0|0': 'alt:mop-twirl' } });
  app.run("Object.assign(blocks()['made-up-a'],{cuts:{'0|0|0':1},cutFor:{'0|0|0':'alt:mop-twirl'}})");
  saveUpTo(app, 1);
  const next = phone.lastPack().program.days.find(x => x.cycle === 1 && x.day === 0);
  assert.match(next.exercises[0].swaps.find(x => x.exercise === 'alt:mop-twirl').target, /Every set reached 11, so add 5 lb\./);
});

test('with a log on another day only, the first-time text says it is this day that has none', async () => {
  const app = await withLogs([[0, 1, 0, 'wobble-press', 40, 9]]);
  app.run("delete S.training.blocks['made-up-a'].program.history");
  const text = (c, d) => app.run(`(()=>{const b=S.training.blocks['made-up-a'];ui.tr={b:'made-up-a',c:${c},d:${d}};const q=trSlot(b,${c},${d},0);return targetText(b,q,trLook(b,q).t)})()`);
  assert.equal(text(1, 0), 'No log for this day yet. Pick a weight you can lift for the lowest reps.');
  assert.equal(text(0, 0), 'No log for this day yet. Pick a weight you can lift for the lowest reps.', 'done on the other day this cycle');
  assert.equal(text(0, 1), 'No history yet. Pick a weight you can lift for the lowest reps.', 'an exercise with no log at all');
});

// A new block after made-up-a, its sets `ago` days old: the same program under a new name, as `change` leaves it.
async function nextBlock(sets, { ago = { 0: 9, 1: 5, 2: 2 }, change, phone, ...opts } = {}) {
  const app = await withLogs(sets, { ago, phone, ...opts });
  const program = { ...JSON.parse(PROGRAM_A), block: 'made-up-c', name: 'Made-up block C' };
  delete program.history;
  if (change) change(program);
  await loadProgram(app, JSON.stringify(program));
  return app;
}
const wordsIn = (app, id, c, d, s) => app.json(`(()=>{const v={b:'${id}',c:${c},d:${d}},b=blocks()[v.b],q=trSlot(b,v.c,v.d,${s}),k=trLook(b,q,v);
  return{last:lastText(b,k.last),target:targetText(b,q,k.t),kind:k.t.kind,rows:[...Array(q.rows).keys()].map(i=>trPlanSet(b,q,k,i))}})()`);
const pounds = rows => rows.map(x => [x.weight === null ? null : Math.round(x.weight / 0.45359237 * 100) / 100, x.reps]);

test('a new block takes the last time and the first target from the newest normal sets of the block before', async () => {
  const sets = [...press(0, 90), ...press(1, 100), ...press(2, 60, 8)];
  const app = await nextBlock(sets, { holds: [2] });
  const before = app.json("blocks()['made-up-a'].sets");
  const now = wordsIn(app, 'made-up-c', 0, 0, 0);
  assert.match(now.last, /^Last time, Made-up block A, cycle 2 \(.+\): 100 lb × 11, 11, 11$/);
  assert.equal(now.target, 'Target: 105 lb × 7 reps. Every set reached 11, so add 5 lb.');
  assert.deepEqual(pounds(now.rows), [[105, 7], [105, 7], [105, 7]]);
  assert.deepEqual(wordsIn(app, 'made-up-c', 0, 0, 1), { last: '', target: 'No history yet. Pick a weight you can lift for the lowest reps.', kind: 'first', rows: [{ weight: null, reps: null }, { weight: null, reps: null }] }, 'a lift never done');
  assert.equal(wordsIn(app, 'made-up-a', 0, 0, 0).last, '', 'the first cycle of the old block has nothing before it');
  assert.deepEqual(app.json("blocks()['made-up-a'].sets"), before, 'the saved workouts stay as they are');
  // once the new block has a set of its own, that is the last time
  app.run("blocks()['made-up-c'].sets.push({...blocks()['made-up-a'].sets[0],block:'made-up-c',weight:49.895,reps:9,date:today()})");
  assert.match(wordsIn(app, 'made-up-c', 1, 0, 0).last, /^Last time, cycle 1 .*: 110 lb × 9$/);
  assert.equal(app.run("blocks()['made-up-a'].sets.length"), before.length);
});

// Wobble press on two days, heavy (4-6 reps) and light (10-12), or the ranges given: [day, lb, reps] a day of the old block
const twoDays = ([lo, hi] = [4, 6], [low, high] = [10, 12]) => program => {
  const slot = (a, z) => ({ exercise: 'wobble-press', sets: 3, reps: `${a}-${z}`, repsLow: a, repsHigh: z, rule: 'climb', step: 5 });
  program.plans.usual = [{ name: 'Heavy day', slots: [slot(lo, hi)] }, { name: 'Light day', slots: [slot(low, high)] }];
  return program;
};
const onDay = (cycle, day, lb, reps) => press(cycle, lb, reps).map(x => [cycle, day, ...x.slice(2)]);
async function nextTwoDays(sets, { next = twoDays(), ...opts } = {}) {
  const app = await nextBlock(sets, { program: twoDays()(JSON.parse(PROGRAM_A)), change: next, ...opts });
  return { app, first: day => wordsIn(app, 'made-up-c', 0, day, 0) };
}

test('a new block starts each rep range from its own last weight, whichever day was last', async () => {
  for (const ago of [{ 0: 2, 1: 5 }, { 0: 5, 1: 2 }]) { // cycle 0 is the heavy day, cycle 1 the light one: heavy last, then light last
    const phone = phoneInbox(), { app, first } = await nextTwoDays([...onDay(0, 0, 160, 6), ...onDay(1, 1, 110, 12)], { ago, phone });
    assert.deepEqual(pounds(first(0).rows)[0], [165, 4]);
    assert.deepEqual(pounds(first(1).rows)[0], [115, 10]);
    assert.match(first(1).last, /^Last time, Made-up block A, cycle 2 \(.+\): 110 lb × 12, 12, 12$/);
    app.run("S.training.current='made-up-c';save();sendPack()"); // the watch is sent the same
    const sent = phone.lastPack().program.days.filter(x => x.cycle === 0).map(x => x.exercises[0]);
    assert.deepEqual(sent.map(x => [x.last, x.target]), [0, 1].map(day => [first(day).last, first(day).target]));
    assert.deepEqual(sent.map(x => x.rows.map(({ weight, reps }) => ({ weight, reps }))), [first(0).rows, first(1).rows]);
  }
});

test('a close rep range serves as the same one, and with none close the newest session is the last time', async () => {
  const sets = [...onDay(0, 0, 160, 6), ...onDay(0, 1, 110, 12)];
  const close = await nextTwoDays(sets, { next: twoDays([6, 8], [8, 10]) }); // middles 2 away from 4-6 and 10-12
  assert.match(close.first(0).last, /160 lb/);
  assert.match(close.first(1).last, /110 lb/);
  const far = await nextTwoDays(sets, { next: twoDays([15, 20], [20, 25]), ago: { 0: 3 } });
  assert.match(far.first(0).last, /110 lb/, 'the later day of the two, as before');
  assert.match(far.first(1).last, /110 lb/);
  assert.equal(far.first(1).kind, 'other', 'shown, but no weight is taken from it');
});

test('a new block offers no weight from a very different rep range, on the page and on the watch', async () => {
  const twelves = p => { Object.assign(p.plans.usual[0].slots[0], { reps: '12-15', repsLow: 12, repsHigh: 15 }); return p; };
  const fives = p => { Object.assign(p.plans.usual[0].slots[0], { reps: '5', repsLow: 5, repsHigh: 5 }); return p; };
  const phone = phoneInbox(), app = await nextBlock(press(0, 185, 5), { program: fives(JSON.parse(PROGRAM_A)), change: twelves, phone });
  const now = wordsIn(app, 'made-up-c', 0, 0, 0);
  assert.match(now.last, /^Last time, Made-up block A, cycle 1 .*: 185 lb × 5, 5, 5$/);
  assert.deepEqual([now.kind, now.target], ['other', 'No log in a similar rep range. ' + PICK]);
  assert.deepEqual(now.rows, [0, 1, 2].map(() => ({ weight: null, reps: null })));
  app.run("S.training.current='made-up-c';save();sendPack()");
  const sent = phone.lastPack().program.days[0].exercises[0];
  assert.deepEqual([sent.last, sent.target], [now.last, now.target]);
  assert.deepEqual(sent.rows.map(x => [x.weight, x.reps]), [[null, null], [null, null], [null, null]]);
});

test('a new program’s own history gives numbers only for a similar rep range, else a block with one does', async () => {
  const history = load => ({ label: 'Attic block', sets: [0, 1, 2].map(() => ({ load, reps: 5 })) });
  const words = async (sets, hist, reps = [12, 15]) => {
    const app = await nextBlock(sets, { change: p => {
      Object.assign(p.plans.usual[0].slots[0], { reps: `${reps[0]}-${reps[1]}`, repsLow: reps[0], repsHigh: reps[1] });
      p.history = { 'wobble-press': hist };
    } });
    return wordsIn(app, 'made-up-c', 0, 0, 0);
  };
  const far = await words([], history(185));
  assert.deepEqual([far.kind, far.last, far.rows[0]], ['other', 'Last time, Attic block: 185 lb × 5, 5, 5', { weight: null, reps: null }]);
  assert.equal((await words([], history(185), [4, 6])).kind, 'more', 'similar history, as before');
  const older = await words(press(0, 100, 9), history(185), [8, 10]); // the old block planned 7-11
  assert.match(older.last, /Made-up block A.*100 lb × 9/);
  assert.deepEqual(pounds(older.rows)[0], [100, 9]);
});

test('a similar rep range is found in a lighter week, in a session the program no longer plans, and not without a weight', async () => {
  // only the lighter week has the light day
  const light = await nextTwoDays([...onDay(0, 0, 160, 6), ...onDay(2, 1, 60, 11)], { holds: [2] });
  assert.match(light.first(1).last, /cycle 3 .*60 lb/);
  assert.equal(light.first(1).kind, 'more', 'a lighter week is no miss');
  // a slot gone from the old block's program: the reps logged tell its range
  const gone = await nextTwoDays([...onDay(0, 0, 160, 5), ...onDay(0, 1, 110, 11).map(x => [0, 1, 4, ...x.slice(3)])], { ago: { 0: 3 } });
  gone.app.run("blocks()['made-up-a'].program.plans.usual[1].slots[0].exercise='sofa-lift'");
  assert.match(gone.first(0).last, /160 lb/);
  assert.match(gone.first(1).last, /110 lb/);
  // ticked with nothing typed: the older light day that has a weight
  const ticked = await nextTwoDays([...onDay(0, 1, 100, 12), ...onDay(1, 1, 0, null)], { ago: { 0: 9, 1: 2 } });
  ticked.app.run("for(const x of blocks()['made-up-a'].sets)if(x.cycle===1)x.weight=null");
  assert.match(ticked.first(1).last, /cycle 1 .*100 lb/);
});

test('two misses lower the load only when both were in the rep range', async () => {
  const sets = [...onDay(0, 1, 160, 3), ...onDay(1, 1, 110, 8)];
  const twice = await nextTwoDays(sets);
  assert.equal(twice.first(1).kind, 'lighter');
  // the old block's first cycle had the light day at 4-6: that miss was in another range
  const once = await nextTwoDays(sets);
  once.app.run(`const p=blocks()['made-up-a'].program;p.plans.first=JSON.parse(JSON.stringify(p.plans.usual));
    Object.assign(p.plans.first[1].slots[0],{reps:'4-6',repsLow:4,repsHigh:6});p.cycles[0].plan='first'`);
  assert.equal(once.first(1).kind, 'more', 'the same weight again');
});

test('an old block on screen does not take its last time from a later one', async () => {
  const app = await nextBlock([...press(0, 90)], { ago: { 0: 30 } });
  app.run("blocks()['made-up-c'].sets.push({...blocks()['made-up-a'].sets[0],block:'made-up-c',date:addDays(today(),-1)});blocks()['made-up-a'].sets.length=1");
  assert.equal(wordsIn(app, 'made-up-a', 0, 0, 0).last, '');
});

test('sets of the block before must also make the reps the new block plans, and two misses there still count', async () => {
  const change = p => { p.rules.climb = { kind: 'every-set', text: 'Add to every set.' }; Object.assign(p.plans.usual[0].slots[0], { reps: '12', repsLow: undefined, repsHigh: undefined }); };
  const tens = ruled('stack', { reps: '10' }); // close to 12, so its weight serves
  const fewer = await nextBlock(press(0, 200, 10), { program: tens, change });
  assert.deepEqual(wordsIn(fewer, 'made-up-c', 0, 0, 0).kind, 'repeat', '10 reps do not earn more weight for 12');
  const same = await nextBlock(press(0, 200, 12), { program: tens, change });
  assert.equal(wordsIn(same, 'made-up-c', 0, 0, 0).kind, 'every-set');
  const missed = await nextBlock([...press(0, 200, 6), ...press(1, 200, 6)]);
  assert.equal(wordsIn(missed, 'made-up-c', 0, 0, 0).kind, 'lighter');
});

test('a new block with a lower rep range keeps the weight and says it is to start the block', async () => {
  const range = (lo, hi) => p => { Object.assign(p.plans.usual[0].slots[0], { reps: `${lo}-${hi}`, repsLow: lo, repsHigh: hi }); return p; };
  const phone = phoneInbox();
  const app = await nextBlock(press(0, 100, 9), { program: range(8, 10)(JSON.parse(PROGRAM_A)), change: range(6, 8), phone });
  const now = wordsIn(app, 'made-up-c', 0, 0, 0);
  assert.equal(now.target, 'Target: 100 lb, same weight to start this block.');
  assert.deepEqual(pounds(now.rows), [[100, 9], [100, 9], [100, 9]]);
  app.run("S.training.current='made-up-c';save();sendPack()"); // the watch is sent the same
  assert.equal(phone.lastPack().program.days[0].exercises[0].target, now.target);
  // a set short of the new top still says what earns the step
  const short = await nextBlock(press(0, 100, [9, 9, 7]), { program: range(8, 10)(JSON.parse(PROGRAM_A)), change: range(6, 8) });
  assert.equal(wordsIn(short, 'made-up-c', 0, 0, 0).target, 'Target: 100 lb, more reps than last time. Add 5 lb once every set reaches 8.');
});

test('a later cycle of the same block with a lower rep range says the reps are lower, not that a block starts', async () => {
  const program = JSON.parse(PROGRAM_A);
  Object.assign(program.plans.usual[0].slots[0], { reps: '8-10', repsLow: 8, repsHigh: 10 });
  program.plans.low = JSON.parse(JSON.stringify(program.plans.usual));
  Object.assign(program.plans.low[0].slots[0], { reps: '6-8', repsLow: 6, repsHigh: 8 });
  const app = await withLogs(press(0, 100, 9), { program });
  app.run("blocks()['made-up-a'].program.cycles[1].plan='low'");
  assert.equal(wordsIn(app, 'made-up-a', 1, 0, 0).target, 'Target: 100 lb, same weight for the lower reps.');
});

test('a first set typed but never ticked does not take the date from the last block’s session', async () => {
  const phone = phoneInbox(), app = await nextBlock([...press(0, 90), ...press(1, 100)], { phone });
  app.run("Object.assign(blocks()['made-up-a'].sets.find(x=>x.cycle===1&&x.set===0),{done:false,date:null})");
  assert.match(wordsIn(app, 'made-up-c', 0, 0, 0).last, /^Last time, Made-up block A, cycle 2 \(.+\): 100 lb × 11, 11, 11$/);
  app.run("S.training.current='made-up-c';save();sendPack()");
  assert.match(phone.lastPack().program.days[0].exercises[0].last, /cycle 2/);
  assert.match(await onTrain(app), /Last time: 100 lb/);
});

test('sets whose slot is gone from the last block’s program are judged by the new block’s slot', async () => {
  for (const [kind, reps, expected] of [['every-set', 5, 'every-set'], ['every-set', 4, 'lighter'], ['fixed-reps', 5, 'fixed-reps']]) {
    const phone = phoneInbox();
    const app = await nextBlock([...press(0, 200, reps), ...press(1, 200, reps)].map(x => [x[0], 0, 5, ...x.slice(3)]), {
      phone,
      change: p => { p.rules.novel = { kind, text: 'A rule the last block does not have.' }; Object.assign(p.plans.usual[0].slots[0], { rule: 'novel', reps: '5', repsLow: undefined, repsHigh: undefined }); },
    });
    app.run("S.training.current='made-up-c';save();sendPack()");
    assert.equal(wordsIn(app, 'made-up-c', 0, 0, 0).kind, expected);
    assert.match(phone.lastPack().program.days[0].exercises[0].last, /200 lb/);
    assert.match(await onTrain(app), /Last time: 200 lb/);
  }
});

// A heavy day with Wobble press at 4-6 reps and a light day with Mop twirl at 12-15, where Wobble press is swapped in.
const heavyAndLight = (rule = 'climb', reps = [12, 15], first = [4, 6]) => {
  const program = JSON.parse(PROGRAM_A), slot = (exercise, [lo, hi]) => ({ exercise, sets: 3, reps: `${lo}-${hi}`, repsLow: lo, repsHigh: hi, rule, step: 5 });
  program.rules.stack = { kind: 'every-set', text: 'Add to every set.' };
  program.plans.usual = [{ name: 'Heavy day', slots: [slot('wobble-press', first)] },
    { name: 'Light day', slots: [{ ...slot('alt:mop-twirl', reps), warmups: { min: 1, usual: 1, max: 1 } }] }];
  return program;
};
const heavy = (cycle, lb = 185, reps = 5) => onDay(cycle, 0, lb, reps);
/* the light day of a cycle with Wobble press swapped in: what the page shows, what a tick saves, and what the watch is
   sent, both as a swap still to make and as one made */
async function swapIn(sets, { cycle = 0, program = heavyAndLight(), history, ...opts } = {}) {
  const phone = phoneInbox(), app = await withLogs(sets, { program, phone, ...opts });
  if (history) app.run(`blocks()['made-up-a'].program.history={'wobble-press':${JSON.stringify(history)}}`);
  saveUpTo(app, cycle);
  const sent = () => phone.lastPack().program.days.find(x => x.cycle === cycle && x.day === 1).exercises[0];
  const choice = sent().swaps.find(x => x.exercise === 'wobble-press');
  app.run(`blocks()['made-up-a'].swaps['${cycle}|1|0']='wobble-press';ui.tr={b:'made-up-a',c:${cycle},d:1};save();sendPack()`);
  const page = { ...wordsIn(app, 'made-up-a', cycle, 1, 0), warm: app.json(`(()=>{const b=blocks()['made-up-a'],q=trSlot(b,${cycle},1,0);return trWarm(b,q,trLook(b,q)).base})()`) };
  const watch = x => ({ last: x.last, target: x.target, rows: pounds(x.rows.map(({ weight, reps }) => ({ weight, reps }))), warm: x.warmups[0].weight });
  assert.deepEqual(watch(choice), watch(sent()), 'the swap choice is what the slot holds after the swap');
  return { app, page: { ...page, rows: pounds(page.rows) }, watch: watch(sent()) };
}
const PICK = 'Pick a weight you can lift for the lowest reps.';

test('a swap takes its weight from a log in a similar rep range, also when a newer log is in another', async () => {
  // Wobble press done at 10-14 on the light day of cycle 1, then heavy in cycle 2
  const light = p => { p.plans.first = JSON.parse(JSON.stringify(p.plans.usual)); p.plans.first[1].slots[0] = { ...p.plans.usual[0].slots[0], reps: '10-14', repsLow: 10, repsHigh: 14 }; return p; };
  const program = light(heavyAndLight()), app = await withLogs([...onDay(0, 1, 100, 11), ...heavy(1)], { program, swaps: { '0|1|0': 'wobble-press' } });
  app.run("blocks()['made-up-a'].program.cycles[0].plan='first'");
  assert.deepEqual(wordsIn(app, 'made-up-a', 2, 0, 0).rows.length, 3); // the heavy day itself still goes by its own log
  assert.deepEqual(pounds(wordsIn(app, 'made-up-a', 2, 0, 0).rows)[0], [185, 5]);
  app.run("blocks()['made-up-a'].swaps['2|1|0']='wobble-press'");
  const now = wordsIn(app, 'made-up-a', 2, 1, 0);
  assert.match(now.last, /^Last time, cycle 1 .*: 100 lb × 11, 11, 11$/);
  assert.equal(now.target, 'Target: 100 lb, more reps than last time. Add 5 lb once every set reaches 15.');
  assert.deepEqual(pounds(now.rows), [[100, 12], [100, 12], [100, 12]]);
});

test('a swap within one block into a lower rep range says the reps are lower, not that a block starts', async () => {
  // Wobble press done at 8-10 on the heavy day, then swapped into the 6-8 slot of the light day of the same cycle
  const { page, watch } = await swapIn(heavy(0, 100, 9), { program: heavyAndLight('climb', [6, 8], [8, 10]) });
  assert.equal(page.target, 'Target: 100 lb, same weight for the lower reps.');
  assert.equal(watch.target, page.target);
});

test('a swap with a log in a similar rep range offers it on the page and on the watch', async () => {
  const { page, watch } = await swapIn(heavy(0, 100, 11), { program: heavyAndLight('climb', [12, 15], [10, 14]) });
  assert.match(page.last, /^Last time, cycle 1 .*: 100 lb × 11, 11, 11$/);
  assert.deepEqual([page.kind, page.rows, page.warm], ['more', [[100, 12], [100, 12], [100, 12]], 100]);
  assert.deepEqual([watch.target, watch.last, watch.rows], [page.target, page.last, page.rows]);
  assert.ok(Math.abs(watch.warm / 0.45359237 - 55) < .01, '55% of 100, to the nearest 5 lb');

  const history = { label: 'Attic block', sets: [{ load: 90, reps: 12 }, { load: 90, reps: 13 }, { load: 90, reps: 12 }] };
  const older = await swapIn(heavy(0), { history });
  assert.deepEqual(older.page.rows, [[90, 12], [90, 13], [90, 12]], 'the program’s own history, when its reps are similar');
  assert.match(older.watch.last, /^Last time, Attic block: 90 lb/);
  assert.deepEqual([older.watch.rows, older.watch.target], [older.page.rows, older.page.target]);
});

test('a swap with a log only in a very different rep range offers no weight, on the page and on the watch', async () => {
  const { app, page, watch } = await swapIn(heavy(0));
  assert.match(page.last, /^Last time, cycle 1 .*: 185 lb × 5, 5, 5$/, 'what was done is still said');
  assert.deepEqual([page.kind, page.target], ['other', 'No log in a similar rep range. ' + PICK]);
  assert.deepEqual(page.rows, [[null, null], [null, null], [null, null]]);
  assert.equal(page.warm, null);
  assert.deepEqual([watch.target, watch.last, watch.rows, watch.warm], [page.target, page.last, page.rows, null]);
  // the same in a lighter week, and for a session in a slot that was set back to its own exercise: the reps logged count
  assert.equal((await swapIn(heavy(0), { cycle: 1, holds: [1] })).page.kind, 'other');
  const undone = await swapIn(onDay(0, 1, 185, 5), { cycle: 1 });
  assert.deepEqual([undone.page.kind, undone.watch.rows[0]], ['other', [null, null]]);
  // the boxes show no 185, and Done as offered saves none of it
  const screen = await onTrain(app);
  assert.doesNotMatch(screen, /placeholder="185"/);
  assert.doesNotMatch(screen, /data-a="trUse"/);
  app.run("ui.tr={b:'made-up-a',c:0,d:1}");
  await app.tap('trTick', { s: '0', i: '0' });
  assert.deepEqual(app.json("blocks()['made-up-a'].sets.filter(x=>x.day===1).map(x=>[x.done,x.weight,x.reps])"), [[true, null, null]]);
});

test('a swap with no log at all asks for a weight, on the page and on the watch', async () => {
  const { page, watch } = await swapIn([]);
  assert.deepEqual([page.kind, page.last, page.target], ['first', '', 'No history yet. ' + PICK]);
  assert.deepEqual([page.rows, page.warm], [[[null, null], [null, null], [null, null]], null]);
  assert.deepEqual(watch, { last: '', target: page.target, rows: page.rows, warm: null });
});

// Wobble press swapped into a slot whose plan names no number, on the light day
const unnumbered = text => {
  const program = heavyAndLight();
  Object.assign(program.plans.usual[1].slots[0], { reps: text, repsLow: undefined, repsHigh: undefined, rule: 'steady' });
  return program;
};

test('a slot with no rep number finds its own log: two slots with the same plan text are similar', async () => {
  for (const text of ['AMRAP', 'Max']) {
    const { page, watch } = await swapIn(onDay(0, 1, 50, 20), { cycle: 1, program: unnumbered(text), swaps: { '0|1|0': 'wobble-press' } });
    assert.match(page.last, /^Last time, cycle 1 .*: 50 lb × 20, 20, 20$/);
    assert.deepEqual([page.kind, page.rows[0]], ['reps', [50, 21]]);
    assert.deepEqual([watch.target, watch.rows], [page.target, page.rows]);
  }
});

test('a new block’s AMRAP slot takes the weight of the last block’s AMRAP slot', async () => {
  const amrap = p => { Object.assign(p.plans.usual[0].slots[0], { reps: 'AMRAP', repsLow: undefined, repsHigh: undefined, rule: 'steady' }); return p; };
  const app = await nextBlock(press(0, 50, 20), { program: amrap(JSON.parse(PROGRAM_A)), change: amrap });
  assert.deepEqual(pounds(wordsIn(app, 'made-up-c', 0, 0, 0).rows)[0], [50, 21]);
  const max = await nextBlock(press(0, 50, 20), { program: amrap(JSON.parse(PROGRAM_A)), change: p => Object.assign(amrap(p).plans.usual[0].slots[0], { reps: 'Max' }) });
  assert.equal(wordsIn(max, 'made-up-c', 0, 0, 0).kind, 'other', 'other text is another plan');
});

test('a new AMRAP or Max slot takes its own last weight before the program’s history, and history when it has none', async () => {
  for (const text of ['AMRAP', 'Max']) {
    const slot = p => { Object.assign(p.plans.usual[0].slots[0], { reps: text, repsLow: undefined, repsHigh: undefined, rule: 'steady' }); return p; };
    const change = p => { slot(p).history = { 'wobble-press': { label: 'Attic block', sets: [0, 1, 2].map(() => ({ load: 185, reps: 5 })) } }; };
    const both = wordsIn(await nextBlock(press(0, 50, 20), { program: slot(JSON.parse(PROGRAM_A)), change }), 'made-up-c', 0, 0, 0);
    assert.match(both.last, /Made-up block A.*50 lb × 20, 20, 20$/);
    assert.deepEqual(pounds(both.rows)[0], [50, 21]);
    const only = wordsIn(await nextBlock([], { change }), 'made-up-c', 0, 0, 0);
    assert.deepEqual([only.kind, only.last], ['reps', 'Last time, Attic block: 185 lb × 5, 5, 5']);
    assert.equal(pounds(only.rows)[0][0], 185);
  }
});

test('a swap looks past this block’s other rep range to the block before', async () => {
  const app = await nextBlock(onDay(0, 1, 100, 13), { program: heavyAndLight(), change: p => Object.assign(p, heavyAndLight(), { block: 'made-up-c', name: 'Made-up block C', history: undefined }), ago: { 0: 9 } });
  app.run(`const b=blocks()['made-up-a'];b.program.plans.usual[1].slots[0].exercise='wobble-press';
    blocks()['made-up-c'].sets.push(...b.sets.map(x=>({...x,block:'made-up-c',day:0,weight:83.91459,reps:5,date:today()})));
    blocks()['made-up-c'].swaps['0|1|0']='wobble-press'`);
  const now = wordsIn(app, 'made-up-c', 0, 1, 0);
  assert.match(now.last, /^Last time, Made-up block A, cycle 1 .*: 100 lb × 13/);
  assert.deepEqual(pounds(now.rows)[0], [100, 13]);
});

test('a swap raises the weight only when its sets made the reps of the slot it is swapped into', async () => {
  // the heavy slot plans 6, close to 8: its sets count, but 6 reps do not earn more weight for 8
  const six = heavyAndLight('stack', [8, 8], [6, 6]);
  const short = (await swapIn(onDay(0, 0, 100, 6), { program: six, cycle: 1 })).page;
  assert.deepEqual([short.kind, short.rows[0]], ['repeat', [100, 8]]);
  const made = (await swapIn(onDay(0, 0, 100, 8), { program: six, cycle: 1 })).page;
  assert.deepEqual([made.kind, made.rows[0]], ['every-set', [105, 8]]);
});

test('after a big step is earned a tick fills in the planned reps, so the next one is earned again', async () => {
  for (const [rule, reps, planned] of [['stack', '5', 5], ['flat', '5', 5], ['stack', '5-8', 8], ['flat', '5-8', 8]]) {
    const app = await withLogs(press(0, 20, planned + 2), { program: ruled(rule, { reps }) });
    const raised = wordsIn(app, 'made-up-a', 1, 0, 0);
    assert.deepEqual(pounds(raised.rows), [[25, planned], [25, planned], [25, planned]], rule + ' ' + reps);
    // the line names the reps the program plans, not the 2 more he did, so it agrees with the boxes
    assert.equal(raised.target, `Target: 25 lb × ${reps} reps. ` + (rule === 'stack' ? 'Every set made its reps, so add 5 lb.' : 'That is 5 lb more than your heaviest set last time.'));
    app.run("ui.tr={b:'made-up-a',c:1,d:0};for(const i of [0,1,2]){trFillSet(0,i);trToggle(0,i)}");
    const then = wordsIn(app, 'made-up-a', 2, 0, 0);
    assert.equal(then.kind, 'repeat', rule + ' ' + reps);
    assert.deepEqual(pounds(then.rows)[0], [25, planned + 2]);
  }
});

test('a lighter week fills in its own reps when the program lists them only as the slot’s reps', async () => {
  const filled = async (reps, last, extra = {}) => {
    const program = JSON.parse(PROGRAM_A), app = await withLogs(press(0, 60, last), { program, holds: [1] });
    app.run(`Object.assign(blocks()['made-up-a'].program.plans.usual[0].slots[0],${JSON.stringify({ reps, ...extra })})`);
    return wordsIn(app, 'made-up-a', 1, 0, 0).rows.map(x => x.reps);
  };
  assert.deepEqual(await filled('7', 11), [7, 7, 7]);
  assert.deepEqual(await filled('5-8', [11, 7, 4]), [8, 7, 5], 'last time’s as far as they fit in its range');
  assert.deepEqual(await filled('5', 11, { setReps: ['6', '5', '4'] }), [6, 5, 4]);
  assert.deepEqual(await filled('to taste', 11), [11, 11, 11], 'no number to go by');
});

test('a step over 10% of the load is earned with 2 more reps first', async () => {
  const words = async (lb, reps, rule = 'climb', opts = {}) => {
    const { own, ...rest } = opts, app = await withLogs(press(0, lb, reps), { program: ruled(rule), ...rest });
    if (own) app.run(`blocks()['made-up-a'].steps['wobble-press']=${own}*KG_PER_LB`);
    const { target, rows } = wordsIn(app, 'made-up-a', 1, 0, 0);
    return [target, pounds(rows)[0]];
  };
  assert.deepEqual(await words(20, 11), ['Target: 20 lb, more reps than last time. Add 5 lb once every set reaches 13.', [20, 11]]);
  assert.deepEqual(await words(20, 13), ['Target: 25 lb × 7 reps. Every set reached 13, so add 5 lb.', [25, 7]]);
  assert.deepEqual(await words(50, 11), ['Target: 55 lb × 7 reps. Every set reached 11, so add 5 lb.', [55, 7]], 'exactly 10% is no big step');
  // the step he set himself, both ways
  assert.match((await words(60, 11, 'climb', { own: 10 }))[0], /^Target: 60 lb, .* Add 10 lb once every set reaches 13\.$/);
  assert.match((await words(30, 11, 'climb', { own: 2.5 }))[0], /^Target: 32\.5 lb × 7 reps/);
  // a rule that only adds reps never adds the step
  const reps = ruled('climb');
  reps.rules.climb = { kind: 'reps', text: 'Add reps.' };
  assert.equal((await words(20, 11, 'climb', { program: reps }))[0], 'Target: make it harder, then start again at 7 reps. Every set reached 11.');
  // the rules without a range: 2 more than the reps they plan, in the words they have
  for (const rule of ['stack', 'flat']) {
    const [asks, row] = await words(20, 5, rule);
    assert.match(asks, /^Target: 20 lb × 7 reps, the same weight as last time\. Add 5 lb once every set makes its reps/, rule);
    assert.deepEqual(row, [20, 7]);
    assert.match((await words(20, 7, rule))[0], /^Target: 25 lb/, rule);
    assert.equal((await words(20, 4, rule))[0], 'Target: 20 lb × 5 reps, the same weight as last time.', rule + ': a miss first repeats the plan');
  }
});

test('in a superset no rest starts before the partner’s set, as on the watch', async () => {
  const paired = JSON.parse(PROGRAM_A);
  Object.assign(paired.plans.usual[0].slots[0], { superset: 'pair' }); // the teapot row already carries it
  const app = openApp();
  await loadProgram(app, JSON.stringify(paired));
  await onTrain(app);
  const rests = () => app.json('rest&&rest.ex'), says = () => app.screen().match(/trgo"[^>]*>(.*?)</)[1];
  assert.equal(says(), 'Done');
  for (const [s, i, after, button] of [['0', '0', null, 'Done, start rest'], ['1', '0', 'teapot-row', 'Done'], ['0', '1', null, 'Done, start rest'], ['1', '1', 'teapot-row', 'Done, start rest']]) {
    await app.tap('trTick', { s, i });
    assert.equal(rests(), after, `after slot ${s} set ${i}`);
    assert.equal(says(), button);
  }
  await app.tap('trTick', { s: '0', i: '2' });
  assert.equal(rests(), 'wobble-press', 'the partner has no set left');
});

test('a partner that is skipped, ahead or still to warm up does not take the rest away', async () => {
  const paired = JSON.parse(PROGRAM_A), [press0, row] = paired.plans.usual[0].slots;
  press0.superset = 'pair';
  const after = async (before, s = '1') => {
    const app = openApp();
    await loadProgram(app, JSON.stringify(paired));
    await onTrain(app);
    app.run(`{const b=blocks()['made-up-a'];${before}}`);
    await app.tap('trTick', { s, i: '0' });
    return app.json('rest&&rest.ex');
  };
  assert.equal(row.superset, 'pair');
  assert.equal(await after(''), 'teapot-row', 'Wobble press still has its warm-up');
  assert.equal(await after("b.warmTicks['0|0|0']=[true,true]"), null);
  assert.equal(await after("b.warmTicks['0|0|0']=[true,true];b.skips['0|0|0']=true"), 'teapot-row');
  assert.equal(await after('trToggle(1,0)', '0'), 'wobble-press', 'the partner has as many done');
});

test('a program in kilograms shown in pounds reads the pounds that were typed, for every load', async () => {
  const program = ruled('climb');
  Object.assign(program, { unit: 'kg' });
  program.plans.usual[0].slots[0].step = 2.5;
  const loads = Array.from({ length: 120 }, (_, i) => 5 * (i + 1));
  const app = await withLogs(press(0, 135), { program });
  const stored = app.json("blocks()['made-up-a'].sets.map(x=>x.weight)");
  assert.equal(app.run('wUnit()'), 'lb');
  assert.deepEqual(app.json(`${JSON.stringify(loads)}.filter(lb=>shownLoad('kg',inUnit('kg',toKg('lb',lb)))!==lb)`), []);
  assert.match(wordsIn(app, 'made-up-a', 1, 0, 0).last, /: 135 lb × 11, 11, 11$/);
  // his own 5 lb step gives a whole target, and the watch is sent the same load
  app.run("blocks()['made-up-a'].steps['wobble-press']=toKg('lb',5)");
  assert.match(wordsIn(app, 'made-up-a', 1, 0, 0).target, /^Target: 140 lb × 7 reps\. Every set reached 11, so add 5 lb\.$/);
  app.run("S.settings.unit='kg'");
  assert.match(wordsIn(app, 'made-up-a', 1, 0, 0).last, /: 61\.2[34] kg × /, 'in kilograms, to two places');
  assert.deepEqual(app.json("blocks()['made-up-a'].sets.map(x=>x.weight)"), stored, 'the stored load stays');
});

test('the watch shows the same next target as the phone after a new block, a big step, a lighter week and in kilograms', async () => {
  const kilos = p => { p.unit = 'kg'; p.plans.usual[0].slots[0].step = 2.5; };
  const week = p => { Object.assign(p.cycles[0], { hold: true }); p.plans.usual[0].slots[0].reps = '7'; };
  for (const [sets, change, target, reps] of [
    [press(0, 100), undefined, /^Target: 105 lb × 7 reps/, 7],
    [press(0, 20), undefined, /^Target: 20 lb, .* reaches 13\.$/, 11],
    [press(0, 100), week, /^Target: 100 lb, same as last time/, 7],
    [press(0, 135), kilos, /^Target: 140\.51 lb × 7 reps/, 7],
  ]) {
    const phone = phoneInbox(), app = await nextBlock(sets, { phone, change });
    app.run("S.training.current='made-up-c';save();sendPack()");
    const mine = phone.lastPack().program.days.find(x => x.cycle === 0 && x.day === 0).exercises[0];
    const here = wordsIn(app, 'made-up-c', 0, 0, 0);
    assert.match(mine.target, target);
    assert.equal(mine.target, here.target);
    assert.equal(mine.last, here.last);
    assert.deepEqual(mine.rows.map(({ weight, reps }) => ({ weight, reps })), here.rows);
    assert.equal(mine.rows[0].reps, reps);
  }
});

test('a rest time is his own, else the exercise’s, else the slot’s, else 90 seconds', async () => {
  const app = await withTwoBlocks();
  const of = (own, exercise, slot) => app.run(`restOf({ rest: ${JSON.stringify(own)} }, { id: 'x', ex: ${JSON.stringify({ rest: exercise })}, slot: ${JSON.stringify({ rest: slot })} })`);
  assert.equal(of({ x: 45 }, 105, 75), 45);
  assert.equal(of({ y: 45 }, 105, 75), 105);
  assert.equal(of({}, undefined, 75), 75);
  assert.equal(of({}, undefined, undefined), 90);
});

test('the running rest is not part of the data, and goes when its set is no longer there', async () => {
  const app = await withTwoBlocks();
  app.run(`S.training.blocks['made-up-a'].sets = []; save()`);
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  const running = () => JSON.parse(app.localStorage.getItem('fuel.v1.rest'));
  assert.equal(running().ex, 'wobble-press');
  assert.ok(Math.abs(running().end - Date.now() - 105000) < 5000);
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /"rang"/, 'a backup never carries a running timer');
  assert.equal(openApp(app.localStorage).run('rest.end'), running().end, 'still there after a reload');
  await eraseAll(app);
  await replace(app);
  assert.equal(running(), null);
});

const focused = app => app.screen().match(/<h1>(.*?)<\/h1>/)[1];

test('focus mode opens on the next unfinished exercise in the order set, and steps one at a time', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  await focusOn(app);
  assert.equal(focused(app), 'Wobble press');
  await app.tap('focusStep', { n: '1' });
  assert.equal(focused(app), 'Teapot row');
  await app.tap('focusStep', { n: '1' });
  assert.equal(focused(app), 'Teapot row', 'none past the last');
  await app.tap('focusStep', { n: '-1' });
  assert.equal(focused(app), 'Wobble press');
  await app.tap('focusOff');

  await onExercise(app, '1', 'trMove', { n: '-1' });
  await focusOn(app);
  assert.equal(focused(app), 'Teapot row');
});

test('the last set of the day shows the done cell with the day, the sets and the minutes', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-15T12:00:00');
  await onTrain(app);
  await focusOn(app);
  for (const i of ['0', '1', '2']) await app.tap('trTick', { s: '0', i });
  assert.equal(focused(app), 'Teapot row', 'a finished exercise moves on by itself');
  await app.tap('trTick', { s: '1', i: '0' });
  assert.doesNotMatch(app.screen(), /class="fdone"/);
  setClock(app, '2030-01-15T12:42:00');
  await app.tap('trTick', { s: '1', i: '1' });
  assert.match(app.screen(), /class="fdone" role="status"><div><div><h2>Kitchen day done<\/h2><p class="ans">5 sets · 42 minutes<\/p><\/div><span class="bi wk-lilac" data-workout="weights"/);
  // Train shows the same cell, on its card
  const cell = app.screen().match(/<h2>Kitchen day done<[\s\S]*?<\/svg><\/span>/)[0];
  await app.tap('focusOff');
  assert.ok(app.screen().includes(`class="card trx trdone" role="status"><div class="fdone"><div><div>${cell}</div></div>`));
});

test('the sets of an exercise skipped partway still count when the day is done', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  await onTrain(app);
  await focusOn(app);
  for (const i of ['0', '1']) await app.tap('trTick', { s: '0', i });
  await onExercise(app, '0', 'trSkip');
  assert.doesNotMatch(app.screen(), /class="fdone"/);
  await app.tap('focusStep', { n: '1' }); // the skipped card stays until Next
  for (const i of ['0', '1']) await app.tap('trTick', { s: '1', i });
  assert.match(app.screen(), /Kitchen day done<\/h2><p class="ans">4 sets</);
  await app.tap('focusOff');
  assert.match(shown(app.screen()), /Kitchen day done ?4 sets/);
});

test('the Started date of a day under way includes an exercise skipped partway', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-14T18:00:00');
  await onTrain(app);
  for (const i of ['0', '1']) await app.tap('trTick', { s: '0', i });
  await onExercise(app, '0', 'trSkip');
  setClock(app, '2030-01-17T18:00:00');
  await app.tap('trTick', { s: '1', i: '0' });
  assert.match(shown(app.screen()), /sets done\. Started Mon, Jan 14\./);
});

// Train: the exercise that is open, and the names in the "Next" list.
const openCard = screen => screen.match(/<h2>([^<]*)<\/h2><button class="btn round" data-a="trSheet"/)[1];
const nextRows = screen => [...(screen.match(/>Next<\/h2>([\s\S]*?)<\/div>/)?.[1] || '').matchAll(/<b>([^<]*)<\/b>/g)].map(m => m[1]);
const typeNote = async (app, s, exercise, value) => {
  await onTrain(app);
  await app.tap('trSheet', { s });
  app.fire('input', { id: 'mynote', value, dataset: { note: exercise } });
};
const freshTrain = async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  return app;
};

test('one exercise is open on Train, and a tap on a line opens another one without logging anything', async () => {
  const app = await freshTrain();
  const first = await onTrain(app);
  assert.deepEqual([openCard(first), nextRows(first)], ['Wobble press', ['Teapot row']]);
  assert.equal(first.match(/data-a="trSheet"/g).length, 1, 'one exercise has its three dots and its sets');
  const before = training(app);

  await app.tap('trOpenEx', { s: '1' });
  const then = app.screen();
  assert.deepEqual([openCard(then), nextRows(then)], ['Teapot row', ['Wobble press']]);
  assert.equal(upNext(then), 'Teapot row, set 1 of 2');
  assert.deepEqual(training(app), before);

  await app.tap('trTick', { s: '1', i: '0' });
  assert.deepEqual(training(app).blocks['made-up-a'].sets.map(x => [x.exercise, x.set, x.done]), [['teapot-row', 0, true]]);
});

// what the boxes of the set with the fields show before anything is typed, and how many such sets the screen has
const boxes = screen => [...screen.matchAll(/data-(?:tw|ww)="(?:weight|reps)"[^>]*placeholder="([^"]*)" value="([^"]*)"/g)].map(m => m[2] || m[1]);
const lime = screen => [...screen.matchAll(/class="btn pri full trgo"[^>]*aria-label="([^"]*)"/g)].map(m => m[1]);
const warmRecord = (app, i = 0) => app.json(`(x=>x&&[x.done,x.weight==null?null:r2(x.weight/KG_PER_LB),x.reps])(blocks()['made-up-a'].warmSets.find(x=>x.set===${i}))`);
const setRecord = (app, i) => app.json(`(x=>x&&[x.done,x.weight==null?null:r2(x.weight/KG_PER_LB),x.reps])(blocks()['made-up-a'].sets.find(x=>x.slot===0&&x.set===${i}))`);

test('only the set to do now has fields: warm-ups first, and a tap on a line moves them', async () => {
  const app = await freshTrain();
  const first = await onTrain(app);
  assert.equal(upNext(first), 'Wobble press, warm-up 1');
  assert.deepEqual([boxes(first).length, lime(first)], [2, ['Done, Wobble press warm-up set 1']]);
  assert.equal(first.match(/data-a="trSetOpen"/g).length, 4, 'the other warm-up and the three sets are lines');
  assert.doesNotMatch(first, /trWarmN/, 'the number of warm-ups is not on the card');

  await app.tap('trSetOpen', { s: '0', i: '1' });
  assert.deepEqual([upNext(app.screen()), lime(app.screen())], ['Wobble press, set 2 of 3', ['Done, start rest, Wobble press set 2']]);
  await app.tap('trSetOpen', { s: '0', i: '1', warm: '1' });
  assert.equal(upNext(app.screen()), 'Wobble press, warm-up 2');

  await app.tap('trWarmTick', { s: '0', i: '1' });
  assert.equal(upNext(app.screen()), 'Wobble press, warm-up 1', 'the one left comes next');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.equal(upNext(app.screen()), 'Wobble press, set 1 of 3');

  // a done warm-up opened to be corrected: no lime button shows, and the set to do is a line that says it is next
  await app.tap('trSetOpen', { s: '0', i: '0', warm: '1' });
  assert.match(app.screen(), /<b>Warm-up 1, done<\/b>[\s\S]*?>Save<\/button>[\s\S]*?>Set 1, next<\/b>/);
  assert.deepEqual(lime(app.screen()), []);
});

test('a working set ticked with a warm-up left takes the fields to the sets', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(upNext(app.screen()), 'Wobble press, set 2 of 3');
});

test('Done or a tick on an empty set saves the target its boxes show', async () => {
  const app = await freshTrain();
  // a warm-up set, by the lime button
  const shows = boxes(await onTrain(app)).map(Number);
  assert.ok(shows.every(n => n > 0), 'the boxes hold a target');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.deepEqual(warmRecord(app), [true, ...shows]);
  // a working set, by the lime button, and the next by the tick on its line
  await app.tap('trSetOpen', { s: '0', i: '0' });
  const set = boxes(app.screen()).map(Number);
  assert.ok(set.every(n => n > 0));
  await app.tap('trTick', { s: '0', i: '0' });
  assert.deepEqual(setRecord(app, 0), [true, ...set]);
  await app.tap('trSetOpen', { s: '0', i: '1' });
  const second = boxes(app.screen()).map(v => v === '' ? null : +v); // last time had no weight for set 2: nothing to save
  assert.equal(second[0], null);
  await app.tap('trSetOpen', { s: '0', i: '2' }); // the fields leave set 2, so it is a line again
  await app.tap('trTick', { s: '0', i: '1' });
  assert.deepEqual(setRecord(app, 1), [true, ...second]);
});

test('the rest bar and the day’s row name the warm-up the next exercise still has, as its card does', async () => {
  const app = await freshTrain();
  await onTrain(app);
  const bar = () => app.run("$('#rnext').textContent"), row = async () => {
    await app.tap('trDaySheet');
    return app.sheet().match(/<b>Go to next set<\/b><span class="mu">([^<]*)</)[1];
  };
  // the Teapot row done first: Wobble press comes next, with two warm-up sets still to do
  for (const i of ['0', '1']) await app.tap('trTick', { s: '1', i });
  assert.equal(upNext(app.screen()), 'Wobble press, warm-up 1');
  assert.equal(bar(), 'Next: Wobble press, warm-up 1');
  assert.equal(await row(), 'Wobble press, warm-up 1 of 2');
  // a working set ticked, the sets come next, with the warm-ups left as they are
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(bar(), 'Next: Wobble press, set 2');
  assert.equal(await row(), 'Wobble press, set 2 of 3');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.equal(bar(), 'Next: Wobble press, set 2', 'also after a warm-up ticked late');
});

test('Done in focus mode saves the target too, on a set and on a warm-up set', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await focusOn(app);
  const at = (id) => app.screen().match(new RegExp(`id="${id}"[^>]*placeholder="([^"]*)"`))[1];
  const warm = [+at('ww-0-0'), +at('wr-0-0')];
  await app.tap('trWarmTick', { s: '0', i: '0' });
  await app.tap('trWarmTick', { s: '0', i: '1' });
  const set = [+at('w-0-0'), +at('r-0-0')]; // the fields are on set 1 now
  await app.tap('trTick', { s: '0', i: '0' });
  assert.deepEqual([warmRecord(app), setRecord(app, 0)], [[true, ...warm], [true, ...set]]);
});

test('focus mode has the card’s parts: one set with fields, a line for each other, the rest behind the dots', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await focusOn(app);
  const screen = app.screen(), words = shown(screen);
  assert.equal(upNext(screen.replace(/h1>/g, 'h2>')), 'Wobble press, warm-up 1');
  assert.equal(boxes(screen).length, 2, 'only the set to do now has fields');
  assert.deepEqual(lime(screen), ['Done, Wobble press warm-up set 1']);
  assert.equal(screen.match(/Weight \(lb\)<\/span>/g).length, 1, 'one heading');
  assert.match(words, /Kitchen day · 1 of 2 Close/);
  assert.match(words, /Last time: .* Target: [^.]*(\.\d[^.]*)*\. Warm-up 1, now/, 'the target is one sentence');
  assert.doesNotMatch(words, /Cycle|once every|Use target|Rest time|Add set|Skip|Swap|Load step|How to progress|effort/);
  assert.doesNotMatch(screen, /class="btn pri"[^>]*data-a="focusStep"/, 'Next is plain while a set is left');

  await app.tap('trSetOpen', { s: '0', i: '2' }); // a tap on a line moves the fields there
  assert.match(shown(app.screen()), /Set 3, now/);
  await app.tap('focusStep', { n: '1' });
  await app.tap('focusStep', { n: '-1' });
  assert.match(shown(app.screen()), /Warm-up 1, now/, 'and back again, the fields are on the set to do now');
});

test('in focus mode Next turns lime once the exercise is done, and Undo puts the fields back', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await focusOn(app);
  const limeNext = () => /class="btn pri" data-a="focusStep" data-n="1"/.test(app.screen());
  for (const i of ['0', '1', '2']) await app.tap('trTick', { s: '0', i });
  await app.tap('focusStep', { n: '-1' });
  assert.ok(limeNext());
  assert.deepEqual(lime(app.screen()), [], 'no set left to do');
  await app.tap('trTick', { s: '0', i: '2' }); // unticked
  assert.ok(!limeNext());
  assert.match(shown(app.screen()), /Set 3, now/);
  await app.tap('undo');
  assert.ok(limeNext());
  assert.doesNotMatch(shown(app.screen()), /, now|Mark not done/);
});

test('a tick on an empty set in focus mode saves the target shown on its line', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await focusOn(app);
  const line = shown(app.screen()).match(/Set 2 (\d+) lb × (\d+) reps|Set 2 (\d+) reps/);
  await app.tap('trTick', { s: '0', i: '1' });
  const [done, weight, reps] = setRecord(app, 1);
  assert.deepEqual([done, weight, reps], [true, line[1] ? +line[1] : null, +(line[2] ?? line[3])]);
});

test('in focus mode a range of reps is named beside the set, its field is empty, and Done saves no reps', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await focusOn(app);
  const field = id => app.screen().match(new RegExp(`id="${id}"[^>]*placeholder="([^"]*)"`))[1];
  await app.tap('trSetOpen', { s: '0', i: '2' }); // set 3: no last time, and the plan says 7-11
  assert.match(shown(app.screen()), /Set 3, now Planned: 7-11 reps Weight/);
  assert.deepEqual([field('w-0-2'), field('r-0-2')], ['', '']);
  await app.tap('trTick', { s: '0', i: '2' });
  assert.deepEqual(setRecord(app, 2), [true, null, null]);

  await app.tap('trSetOpen', { s: '0', i: '0', warm: '1' });
  assert.match(shown(app.screen()), /Warm-up 1, now/);
  assert.doesNotMatch(shown(app.screen()), /Planned:/, 'nothing to name where a tick saves the number');
  app.run(`blocks()['made-up-a'].program.warmup.ramp['2'][0].reps = '3-5'; render()`); // a warm-up with a range
  assert.match(shown(app.screen()), /Warm-up 1, now Planned: 3-5 reps/);
  assert.equal(field('wr-0-0'), '');
  const weight = +field('ww-0-0');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.deepEqual(warmRecord(app), [true, weight, null]);

  await app.tap('focusOff'); // Train's card is as it was: the range stands muted in the field
  await app.tap('trSetOpen', { s: '0', i: '1' });
  assert.doesNotMatch(shown(app.screen()), /Planned:/);
});

test('unticking a warm-up takes away the numbers its tick saved, not the ones he typed', async () => {
  const app = await freshTrain();
  await onTrain(app);
  typeWarm(app, 0, 'reps', '6');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  const [, weight] = warmRecord(app);
  assert.ok(weight > 0);
  typeSet(app, 0, 'weight', '200');
  assert.equal(warmRecord(app)[1], weight, 'a done warm-up keeps what it was ticked with');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.deepEqual(warmRecord(app), [false, null, 6]);
  assert.equal(upNext(app.screen()), 'Wobble press, warm-up 1', 'the fields stay on it');
  assert.equal(+boxes(app.screen())[0], 70, 'and it follows the working weight again: 35% of 200');
});

test('a warm-up turned on the watch replaces the number the phone’s tick saved, also an older one', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  await app.tap('trWarmTick', { s: '0', i: '0' });
  arrive(app, phone, warmEntry('w1', app.run('today()'), '00:01', { weight: LB(45) }));
  assert.deepEqual(warmPack(app)[0], [45, '9', true]);
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.equal(warmPack(app)[0][0], 45, 'a number he turned stays');
});

test('the number of warm-up sets is behind the dots of the exercise', async () => {
  const app = await freshTrain();
  await onTrain(app);
  await app.tap('trSheet', { s: '0' });
  assert.match(app.sheet(), /<b>Warm-up sets<\/b>[\s\S]*?<b>2<\/b> <span class="u">sets/);
  await app.tap('trPanel', { p: 'warm' });
  await app.tap('trWarmN', { s: '0', n: '-1' });
  assert.equal(app.json("blocks()['made-up-a'].warmCounts['0|0|0']"), 1);
  assert.match(app.sheet(), /<b>1<\/b> <span class="u">set</);
  assert.equal(app.screen().match(/data-a="trWarmTick"/g).length, 1);
});

test('a note typed for an exercise is saved, shows under its name and survives a reload', async () => {
  const app = await freshTrain();
  assert.doesNotMatch(await onTrain(app), /Your note/);
  await typeNote(app, '0', 'wobble-press', 'Elbows in. <Seat> at 4.');
  assert.deepEqual(training(app).notes, { 'wobble-press': 'Elbows in. <Seat> at 4.' });
  assert.match(app.screen(), /<b>Your note\.<\/b> Elbows in\. &lt;Seat&gt; at 4\./);

  const reloaded = openApp(app.localStorage);
  assert.match(await onTrain(reloaded), /<b>Your note\.<\/b> Elbows in\./);

  await typeNote(reloaded, '0', 'wobble-press', '   ');
  assert.deepEqual(training(reloaded).notes || {}, {}, 'an emptied note is not kept');
  assert.doesNotMatch(reloaded.screen(), /Your note\./);
});

test('a note stays with its exercise from workout to workout, and through the same program loaded again', async () => {
  const app = await freshTrain();
  await typeNote(app, '0', 'wobble-press', 'Seat at 4.');
  app.run('closeSheet()');
  await app.tap('trDaySheet');
  await app.tap('trCycle', { n: '1' });
  app.run('closeSheet()');
  assert.match(app.screen(), /<b>Your note\.<\/b> Seat at 4\./, 'the next cycle’s workout has it');
  await loadProgram(app, PROGRAM_A);
  assert.match(await onTrain(app), /<b>Your note\.<\/b> Seat at 4\./);
});

test('a note is in the backup and comes back from it on another phone', async () => {
  const app = await freshTrain();
  await typeNote(app, '0', 'wobble-press', 'Seat at 4.');
  const backup = app.json('backupData()');
  assert.deepEqual(backup.notes || backup.training.notes, { 'wobble-press': 'Seat at 4.' });

  const other = openApp();
  await importFile(other, JSON.stringify(backup));
  assert.deepEqual(training(other).notes, { 'wobble-press': 'Seat at 4.' });
  assert.match(await onTrain(other), /<b>Your note\.<\/b> Seat at 4\./);

  const bad = JSON.parse(JSON.stringify(backup));
  bad.training.notes = { 'wobble-press': 4 };
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(bad))})`), null);
});

test('data and backups saved before there were notes still load', async () => {
  const app = await freshTrain();
  const old = app.json('backupData()');
  assert.equal(old.training.notes, undefined);
  const other = openApp();
  await importFile(other, JSON.stringify(old));
  const screen = await onTrain(other);
  assert.equal(openCard(screen), 'Wobble press');
  assert.doesNotMatch(screen, /Your note\./);
  assert.doesNotMatch(await onTrain(openApp(app.localStorage)), /Your note\./);
});

const typeSet = (app, i, field, value) => app.fire('input', { id: '', value, dataset: { tw: field, s: '0', i: String(i) } });

test('a changed warm-up survives a restart, a backup and an import, and one left alone follows the working weight', async () => {
  const app = await watchWithProgram();
  await onTrain(app);
  typeSet(app, 0, 'weight', '100');
  assert.deepEqual(warmPack(app), [[35, '9', false], [65, '3', false]]);
  typeWarm(app, 0, 'weight', '42,5');
  await app.tap('trWarmTick', { s: '0', i: '0' });
  typeSet(app, 0, 'weight', '120');
  const kept = [[42.5, '9', true], [80, '3', false]]; // 65% of 120, to the nearest 5
  assert.deepEqual(warmPack(app), kept);

  app.fire('focusout', {}); // leaving the field saves what was typed
  const again = watchApp(phoneInbox(), app.localStorage);
  assert.deepEqual(warmPack(again), kept);
  assert.match(await onTrain(again), />Warm-up 1<\/b><span class="amt"><b>42.5<\/b>/);
  await again.tap('trSetOpen', { s: '0', i: '0', warm: '1' });
  assert.match(again.screen(), /data-ww="weight"[^>]*Wobble press warm-up set 1" placeholder="40" value="42.5"/);

  const other = watchApp(phoneInbox());
  await importFile(other, app.run('madeBackup()'));
  assert.deepEqual(warmPack(other), kept);

  await again.tap('trWarmPlan', { s: '0', i: '0' });
  assert.deepEqual(warmPack(again), [[40, '9', true], [80, '3', false]], 'back to the suggestion, and still ticked');
  await again.tap('undo');
  assert.deepEqual(warmPack(again), kept);
  typeWarm(again, 0, 'weight', ''); // an emptied box does the same
  assert.deepEqual(warmPack(again)[0], [40, '9', true]);
});

test('warm-ups change no count, target, last time, date or later workout', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  const count = () => app.json(`(b=>({sets:b.sets,times:b.times,start:trStart(b),done:trTicked(trSlots(b,0,0)),trained:tickedOn(today()),
    days:makePack().program.days.map(d=>d.exercises.map(x=>[x.target,x.last,x.lastSets,x.rows]))}))(blocks()['made-up-a'])`);
  const before = count(), later = warmPack(app, 2);
  for (const i of [0, 1]) { typeWarm(app, i, 'weight', '300'); typeWarm(app, i, 'reps', '30'); await app.tap('trWarmTick', { s: '0', i: String(i) }); }
  arrive(app, phone, warmEntry('p1', app.run('today()'), '12:00', { weight: LB(310) }));
  assert.deepEqual(count(), before);
  assert.deepEqual(warmPack(app, 2), later, 'the same exercise in the next cycle starts from the program');
});

test('a warm-up belongs to its exercise: a swap on the watch shows its own, and one on the phone drops the old', async () => {
  const phone = phoneInbox(), app = await watchWithProgram(phone);
  await onTrain(app);
  typeWarm(app, 0, 'weight', '45');
  arrive(app, phone, warmEntry('q1', '2020-03-02', '18:00', { weight: LB(20) }, 0, 'alt:mop-twirl'));
  assert.equal(slotHolds(app), 'wobble-press', 'a warm-up swaps nothing');
  assert.equal(warmPack(app)[0][0], 45);
  const offered = app.json('makePack().program.days[0].exercises[0].swaps').find(x => x.exercise === 'alt:mop-twirl');
  assert.deepEqual([offered.warmups[0].weight, offered.warmups[0].done], [LB(20), true], 'the watch, which swapped, still shows its tick');
  arrive(app, phone, swapped('q2'));
  assert.equal(slotHolds(app), 'alt:mop-twirl');
  assert.deepEqual(warmPack(app)[0].filter((_, i) => i !== 1), [20, true]);
  await onTrain(app);
  await app.tap('trOriginal', { s: '0' });
  assert.equal(warmPack(app)[0][0], 45);
  assert.deepEqual(app.json("S.training.blocks['made-up-a'].warmSets").map(x => x.exercise), ['wobble-press']);
});

test('data and backups from before warm-ups could be changed keep their ticks, and a damaged record is refused', async () => {
  const app = await watchWithProgram();
  app.run("blocks()['made-up-a'].warmTicks['0|0|0']=[true];save()");
  const old = JSON.parse(app.run('madeBackup()'));
  delete old.training.blocks['made-up-a'].warmSets;
  const other = watchApp(phoneInbox());
  await importFile(other, JSON.stringify(old));
  assert.deepEqual(warmPack(other).map(w => w[2]), [true, false]);
  await onTrain(other);
  await other.tap('trWarmTick', { s: '0', i: '0' });
  typeWarm(other, 1, 'reps', '4');
  assert.deepEqual(warmPack(other).map(w => w.slice(1)), [['9', false], ['4', false]]);

  old.training.blocks['made-up-a'].warmSets = [{ cycle: 0, day: 0, slot: 0, set: 0, exercise: 'wobble-press', weight: 'heavy', reps: null, done: true }];
  assert.equal(app.run(`readData(${JSON.stringify(JSON.stringify(old))})`), null);
});

// The last day of a block, and the next one. C is block B under another name.
const PROGRAM_C = JSON.stringify({ ...JSON.parse(PROGRAM_B), block: 'made-up-c', name: 'Made-up block C' });
// every set of a block ticked long ago, but for the last `left` ones of its last day
const finish = (app, id, left = 0) => app.run(`{const b=S.training.blocks['${id}'];
  trDays(b).forEach(({c,d})=>trDay(b,c,d).slots.forEach((x,s)=>{for(let i=0;i<x.sets;i++)
    b.sets.push({block:'${id}',cycle:c,day:d,slot:s,set:i,exercise:x.exercise,name:x.exercise,weight:20,reps:9,done:true,date:'2020-01-02',at:1})}));
  b.sets.splice(b.sets.length-${left},${left});save()}`);
async function withBlocks(programs, app = openApp()) {
  for (const p of programs) await loadProgram(app, p);
  return app;
}
const offers = app => (app.screen().match(/data-a="trStartBlock" data-id="([^"]*)"/) || [])[1] || null;
const filled = app => [...app.screen().matchAll(/class="btn pri[^"]*"[^>]*>([^<]*)</g)].map(m => m[1]);
// Train on the last day of the current block, with its one set left just ticked
async function lastDay(app, id = 'made-up-a') {
  finish(app, id, 1);
  await onTrain(app);
  const [, s, i] = app.screen().match(/data-a="trTick" data-s="(\d+)" data-i="(\d+)" aria-label="Done, start rest/);
  await app.tap('trTick', { s, i });
}

test('the done card of a block’s last day names the next block, and one tap starts it', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_B]);
  await lastDay(app);
  assert.match(shown(app.screen()), /Hallway day done.*Start Made-up block B It starts with Day 1, Garden day\./);
  assert.deepEqual(filled(app), ['Start Made-up block B']);
  assert.equal(training(app).current, 'made-up-a', 'nothing changes without the tap');
  await app.tap('trStartBlock', { id: 'made-up-b' });
  assert.equal(training(app).current, 'made-up-b');
  assert.match(app.screen(), /<h1>Garden day<\/h1>/);
  assert.equal(under(app.screen()), '0 of 2 sets done');
  await app.tap('undo');
  assert.equal(training(app).current, 'made-up-a');
  assert.match(shown(app.screen()), /Hallway day done.*Start Made-up block B/);
});

test('with two other blocks it is the next one in the order loaded, past one that is finished', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_C, PROGRAM_B]);
  await lastDay(app);
  assert.equal(offers(app), 'made-up-c');
  finish(app, 'made-up-c');
  app.run('render()');
  assert.equal(offers(app), 'made-up-b');
  app.run("S.training.current='made-up-b';ui.tr=null");
  await lastDay(app, 'made-up-b');
  assert.equal(offers(app), null, 'A and C are finished');
});

test('after the block loaded last comes the first one', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_B]);
  app.run("S.training.current='made-up-b'");
  await lastDay(app, 'made-up-b');
  assert.equal(offers(app), 'made-up-a');
});

test('with no other block to start, the done card is as it was', async () => {
  const alone = await withBlocks([PROGRAM_A]);
  await lastDay(alone);
  assert.match(shown(alone.screen()), /Hallway day done/);
  assert.equal(offers(alone), null);
  assert.deepEqual(filled(alone), []);
  const two = await withBlocks([PROGRAM_A, PROGRAM_B]);
  finish(two, 'made-up-b');
  await lastDay(two);
  assert.equal(offers(two), null, 'the other one is finished too');
  two.run("ui.tr={b:'made-up-b',c:1,d:2};render()");
  assert.match(shown(two.screen()), /Porch day done/);
  assert.equal(offers(two), null, 'a finished block that is not current');
});

test('a done day that is not the last offers no block', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_B]);
  await onTrain(app);
  for (const [s, n] of [[0, 3], [1, 2]]) for (let i = 0; i < n; i++) await app.tap('trTick', { s: String(s), i: String(i) });
  assert.match(shown(app.screen()), /Kitchen day done/);
  assert.equal(offers(app), null);
});

test('a set missed early on keeps the way back, under the next block', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_B]);
  finish(app, 'made-up-a', 1);
  app.run(`S.training.blocks['made-up-a'].sets.shift()`);
  await onTrain(app);
  await app.tap('trTick', { s: '0', i: '0' });
  assert.deepEqual(filled(app), ['Start Made-up block B']);
  assert.match(shown(app.screen()), /Open the next day Next is Day 1, Kitchen day, in cycle 1\./);
  await app.tap('trNext');
  assert.match(app.screen(), /<h1>Kitchen day<\/h1>/);
});

test('a last day skipped, or saved on the watch with sets left, offers the next block without a done card', async () => {
  const skipped = await withBlocks([PROGRAM_A, PROGRAM_B]);
  finish(skipped, 'made-up-a', 1);
  await onTrain(skipped);
  await onExercise(skipped, 0, 'trSkip');
  assert.match(shown(skipped.screen()), /Every exercise on this day is skipped\./);
  assert.deepEqual(filled(skipped), ['Start Made-up block B']);
  const saved = await withBlocks([PROGRAM_A, PROGRAM_B]);
  finish(saved, 'made-up-a', 1);
  await onTrain(saved);
  assert.equal(offers(saved), null, 'still to do');
  saved.run(`{const {c,d}=ui.tr;S.training.blocks['made-up-a'].saved={[trKey(c,d)]:'w1'};render()}`);
  assert.equal(offers(saved), 'made-up-b');
  assert.deepEqual(filled(saved), ['Done, start rest'], 'the set to do keeps the one filled button');
});

test('after the tap the watch gets the new block’s days, and Today its workout', async () => {
  const phone = phoneInbox(), app = await withBlocks([PROGRAM_A, PROGRAM_B], watchApp(phone));
  setClock(app, '2030-01-15T18:00:00');
  await lastDay(app);
  app.run('sendPack()');
  assert.equal(phone.lastPack().program.block, 'made-up-a');
  await app.tap('trStartBlock', { id: 'made-up-b' });
  app.run('sendPack()');
  const program = phone.lastPack().program;
  assert.equal(program.block, 'made-up-b');
  assert.deepEqual(program.next, { cycle: 0, day: 0 });
  assert.deepEqual(program.days.map(d => [d.cycle, d.name]),
    [[0, 'Garden day'], [0, 'Shed day'], [0, 'Porch day'], [1, 'Garden day'], [1, 'Shed day'], [1, 'Porch day']]);
  assert.equal(app.json('dayWorkout(today()).b'), 'made-up-a', 'today keeps what was trained today');
  setClock(app, '2030-01-16T08:00:00');
  assert.deepEqual(app.json('dayWorkout(today())'), { b: 'made-up-b', c: 0, d: 0 });
});

test('a set added to a finished last day takes the next block button away until it is ticked', async () => {
  const app = await withBlocks([PROGRAM_A, PROGRAM_B]);
  await lastDay(app);
  const s = app.screen().match(/data-a="trOpenEx" data-s="(\d+)"/)[1];
  await onExercise(app, +s, 'trAdd');
  assert.match(app.screen(), /Done, start rest/, 'the added set is to do');
  assert.equal(offers(app), null);
  const [, i] = app.screen().match(/data-a="trTick" data-s="\d+" data-i="(\d+)" aria-label="Done, start rest/);
  await app.tap('trTick', { s, i });
  assert.equal(offers(app), 'made-up-b');
});

// The same block loaded again, mid-block. Made-up block A with a press of 8 to 10 reps over a twirl of 15 to 20.
function twoLifts(change) {
  const program = JSON.parse(PROGRAM_A);
  delete program.history;
  program.cycles = [0, 1, 2, 3].map(() => ({ plan: 'usual' }));
  program.plans.usual[0].slots = [
    { exercise: 'wobble-press', sets: 3, reps: '8-10', repsLow: 8, repsHigh: 10, rule: 'climb', step: 5 },
    { exercise: 'alt:mop-twirl', sets: 3, reps: '15-20', repsLow: 15, repsHigh: 20, rule: 'climb', step: 5 },
  ];
  change?.(program.plans.usual[0].slots, program);
  return JSON.stringify(program);
}
const moved = slots => slots.reverse();
const wider = slots => Object.assign(slots[0], { reps: '12-15', repsLow: 12, repsHigh: 15 });
const fourSets = slots => { slots[0].sets = 4; };

// Day A (cycle `c`, day 0) with every set ticked, `days` ago: the press at `lb` for `reps`, the twirl for 20.
function didDayA(app, c, days, { lb = 100, reps = 10 } = {}) {
  const sets = [0, 1].flatMap(slot => [0, 1, 2].map(set => ({ block: 'made-up-a', cycle: c, day: 0, slot, set,
    exercise: slot ? 'alt:mop-twirl' : 'wobble-press', name: slot ? 'Mop twirl' : 'Wobble press',
    weight: Math.round((slot ? 20 : lb) * 453.59237) / 1000, reps: slot ? 20 : reps, done: true,
    date: app.run(`addDays(today(), -${days})`), at: app.run(`Date.now() - ${days} * 864e5`) })));
  app.run(`S.training.blocks['made-up-a'].sets.push(...${JSON.stringify(sets)}); save()`);
}
async function onTwoLifts(phone) {
  const app = phone ? watchApp(phone) : openApp();
  await loadProgram(app, twoLifts());
  return app;
}
const sortedById = sets => [...sets].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
// the press's target in cycle 3, wherever the program now has it, on the phone and in the watch's pack
function pressTarget(app, phone) {
  const s = app.run("trDay(blocks()['made-up-a'],2,0).slots.findIndex(x=>x.exercise==='wobble-press')");
  const here = wordsIn(app, 'made-up-a', 2, 0, s);
  app.run('sendPack()');
  const day = phone.lastPack().program.days.find(x => x.cycle === 2 && x.day === 0);
  const there = day.exercises.find(x => x.exercise === 'wobble-press');
  assert.equal(there.target, here.target, 'the watch shows the phone’s target');
  assert.deepEqual(there.rows.map(({ weight, reps }) => ({ weight, reps })), here.rows);
  return here;
}

for (const [name, change, reps, target] of [
  ['moved below a 15 to 20 rep lift', moved, 10, /^Target: 105 lb × 8 reps\. Every set reached 10, so add 5 lb\.$/],
  ['given a range of 12 to 15', wider, 10, /^Target: 100 lb, more reps than last time\. Add 5 lb once every set reaches 15\.$/],
  ['given a fourth set', fourSets, 10, /^Target: 105 lb × 8 reps\. Every set reached 10, so add 5 lb\.$/],
  ['moved, after two misses', moved, 6, /^Target: 90 lb × 8-10 reps\. Reps fell short two times in a row, so this is lighter\.$/],
]) {
  test(`a lift ${name} mid-block keeps what its sets earned under the old plan`, async () => {
    const phone = phoneInbox(), app = await onTwoLifts(phone);
    didDayA(app, 0, 9, { reps });
    didDayA(app, 1, 5, { reps });
    const logged = app.json("blocks()['made-up-a'].sets");
    await loadProgram(app, twoLifts(change));
    assert.match(pressTarget(app, phone).target, target);
    assert.deepEqual(app.json("blocks()['made-up-a'].sets"), logged, 'no logged set changes');
  });
}

for (const [name, change] of [['its order changed', moved], ['one more set', fourSets]]) {
  test(`a finished day stays finished when the program comes back with ${name}`, async () => {
    const phone = phoneInbox(), app = await onTwoLifts(phone);
    didDayA(app, 0, 0);
    const logged = app.json("blocks()['made-up-a'].sets");
    await loadProgram(app, twoLifts(change));
    assert.deepEqual(app.json("trStart(blocks()['made-up-a'])"), { c: 0, d: 1 }, 'Day B is next');
    assert.equal(app.run("trDone(blocks()['made-up-a'],0,0)"), true);
    const today = app.json('todayWorkout(today())');
    assert.deepEqual([today.done, today.did, today.sets], [true, 6, 6]);
    app.run('sendPack()');
    const { next, days } = phone.lastPack().program;
    assert.deepEqual(next, { cycle: 0, day: 1 });
    const dayA = days.find(x => x.cycle === 0 && x.day === 0);
    assert.ok(dayA.exercises.every(x => x.rows.length === 3 && x.rows.every(r => r.done)), 'the watch sees every set done');
    // the next Day A follows the new program
    const press = days.find(x => x.cycle === 1 && x.day === 0).exercises.find(x => x.exercise === 'wobble-press');
    assert.equal(press.sets, change === fourSets ? 4 : 3);
    assert.deepEqual(app.json("blocks()['made-up-a'].sets"), logged);
  });
}

test('a new order of the days does not offer the finished one again', async () => {
  const two = slots => [{ name: 'Kitchen day', slots: [slots[0]] }, { name: 'Hallway day', slots: [slots[1]] }];
  const app = openApp(), split = turned => twoLifts((slots, p) => { p.plans.usual = turned ? two(slots).reverse() : two(slots); });
  await loadProgram(app, split(false));
  didDayA(app, 0, 0);
  app.run(`S.training.blocks['made-up-a'].sets = S.training.blocks['made-up-a'].sets.filter(x => x.slot === 0); save()`);
  await loadProgram(app, split(true));
  const days = c => app.json(`trDays(blocks()['made-up-a']).filter(x=>x.c===${c}).map(x=>trDay(blocks()['made-up-a'],x.c,x.d).name)`);
  assert.deepEqual([days(0), days(1)], [['Kitchen day', 'Hallway day'], ['Hallway day', 'Kitchen day']]);
  assert.deepEqual(app.json("trStart(blocks()['made-up-a'])"), { c: 0, d: 1 });
});

test('a kept day keeps what the new program dropped, the backup takes it, and loading again adds nothing', async () => {
  const phone = phoneInbox(), app = await onTwoLifts(phone);
  didDayA(app, 0, 9);
  const without = twoLifts((slots, p) => {
    slots.splice(0, 2, { exercise: 'sofa-lift', sets: 2, reps: '9', rule: 'climb' });
    delete p.exercises['wobble-press'];
    delete p.plans.easy;
    p.rules.climb = { kind: 'reps', text: 'Add reps only.' };
    delete p.warmup;
  });
  await loadProgram(app, without);
  const program = () => app.json("blocks()['made-up-a'].program");
  const first = program();
  assert.equal(app.run("trDone(blocks()['made-up-a'],0,0)"), true);
  assert.deepEqual(app.json("trSlots(blocks()['made-up-a'],0,0).map(q=>[q.ex.name,q.done,blocks()['made-up-a'].program.rules[q.slot.rule].kind])"),
    [['Wobble press', 3, 'double'], ['Mop twirl', 3, 'double']]);
  assert.equal(first.exercises['wobble-press'].swap, false, 'it is not offered as a swap');
  assert.deepEqual(app.json("trSlots(blocks()['made-up-a'],1,0).map(q=>q.ex.name)"), ['Sofa lift']);
  assert.equal(app.run('!!readProgram(JSON.stringify(blocks()["made-up-a"].program))'), true);
  assert.equal(app.run('!!madeBackup()'), true);
  await loadProgram(app, without);
  assert.deepEqual(program(), first);
});

test('the day he is in the middle of takes the new program, and one left behind keeps its own', async () => {
  for (const [days, sets] of [[0, 4], [2, 3]]) {
    const app = await onTwoLifts();
    didDayA(app, 0, days);
    app.run(`S.training.blocks['made-up-a'].sets.pop(); save()`);
    await loadProgram(app, twoLifts(fourSets));
    assert.equal(app.run("trSlot(blocks()['made-up-a'],0,0,0).need"), sets, days + ' days ago');
    assert.equal(app.run("trDone(blocks()['made-up-a'],0,0)"), false);
  }
});

test('a lighter cycle already done stays lighter, so its sets set no target', async () => {
  const light = (slots, p) => { p.cycles[1].hold = true; };
  const app = openApp();
  await loadProgram(app, twoLifts(light));
  didDayA(app, 0, 9);
  didDayA(app, 1, 5, { lb: 60 });
  await loadProgram(app, twoLifts());
  assert.equal(app.run("trHolds(blocks()['made-up-a'],1,0)"), true);
  assert.match(wordsIn(app, 'made-up-a', 2, 0, 0).target, /^Target: 105 lb/);
});

test('a kept day’s load step follows the program to another unit', async () => {
  const app = await onTwoLifts();
  didDayA(app, 0, 9);
  await loadProgram(app, twoLifts((slots, p) => { p.unit = 'kg'; }));
  assert.equal(app.run("trDay(blocks()['made-up-a'],0,0).slots[0].step"), 2.268);
});

// Three days of one lift each, or two of them.
const split = (...names) => twoLifts((slots, p) => {
  const day = { Push: slots[0], Pull: slots[1], Legs: { exercise: 'sofa-lift', sets: 2, reps: '9', rule: 'steady' }, Arms: { exercise: 'teapot-row', sets: 2, reps: '9', rule: 'steady' } };
  p.plans.usual = names.map(name => ({ name, slots: [day[name]] }));
});
const dayNames = (app, c) => app.json(`trDays(blocks()['made-up-a']).filter(x=>x.c===${c}).map(x=>trDay(blocks()['made-up-a'],x.c,x.d).name)`);

for (const [how, after, days] of [
  ['dropped', ['Pull', 'Legs'], ['Push', 'Pull', 'Legs']],
  ['replaced by one at the end', ['Pull', 'Legs', 'Arms'], ['Push', 'Pull', 'Legs', 'Arms']],
]) {
  test(`with the finished day ${how}, every day still to do is offered`, async () => {
    const phone = phoneInbox(), app = watchApp(phone);
    await loadProgram(app, split('Push', 'Pull', 'Legs'));
    didDayA(app, 0, 0);
    app.run(`S.training.blocks['made-up-a'].sets = S.training.blocks['made-up-a'].sets.filter(x => x.slot === 0); save()`);
    await loadProgram(app, split(...after));
    assert.deepEqual(dayNames(app, 0), days);
    assert.deepEqual(app.json("trStart(blocks()['made-up-a'])"), { c: 0, d: 1 });
    app.run('sendPack()');
    assert.deepEqual(phone.lastPack().program.days.filter(x => x.cycle === 0 && x.day > 0).map(x => x.name), days.slice(1));
  });
}

test('a cycle newly marked lighter keeps its finished day as a normal one, and the days left are lighter', async () => {
  const two = lighter => twoLifts((slots, p) => {
    p.plans.usual = [{ name: 'Kitchen day', slots: [slots[0]] }, { name: 'Hallway day', slots: [slots[1]] }];
    if (lighter) p.cycles[1].hold = true;
  });
  const app = openApp();
  await loadProgram(app, two(false));
  didDayA(app, 0, 9, { lb: 95 });
  app.run(`S.training.blocks['made-up-a'].sets.filter(x => x.slot === 1).forEach(x => { x.day = 1; x.slot = 0; }); save()`);
  didDayA(app, 1, 5);
  app.run(`S.training.blocks['made-up-a'].sets = S.training.blocks['made-up-a'].sets.filter(x => !(x.cycle === 1 && x.slot === 1)); save()`);
  await loadProgram(app, two(true));
  assert.match(wordsIn(app, 'made-up-a', 2, 0, 0).target, /^Target: 105 lb/);
  assert.equal(wordsIn(app, 'made-up-a', 1, 1, 0).kind, 'hold', 'the day left takes the new mark');
  const program = app.json("blocks()['made-up-a'].program");
  assert.deepEqual(app.json("programFields(blocks()['made-up-a'].program)"), program, 'the backup keeps the mark');
  assert.equal(app.run('!!readProgram(JSON.stringify(blocks()["made-up-a"].program))'), true);
  await loadProgram(app, two(true));
  assert.deepEqual(app.json("blocks()['made-up-a'].program"), program);
});

test('Train with no program says where a program file comes from and what is in it', async () => {
  const app = openApp(), screen = await onTrain(app);
  assert.match(screen, />No training program yet\.</);
  assert.ok(screen.includes('<p>mTOR does not make programs. It reads one from a .json file: a set number of weeks with your days, exercises and sets. Save the file to Files on this iPhone, then tap Load program file.</p>'));
  assert.match(screen, /class="petri sleeps"/);
  assert.match(screen, /data-a="loadProgram">Load program file</);
  assert.doesNotMatch(screen, /training block|dish is empty/);
});

test('a set ticked by mistake and unticked is not part of the last time', async () => {
  const app = await withLogs(press(0, 40, 9));
  await onTrain(app);
  app.run("ui.tr={b:'made-up-a',c:1,d:0};ui.ex=ui.set=null;render()");
  const tick = i => app.tap('trTick', { s: '0', i });
  await tick('0'); await tick('0');
  // a weight typed for the set: the reps are still the ones the app filled in
  app.fire('input', { id: '', value: '95', dataset: { tw: 'weight', s: '0', i: '1' } });
  await tick('1'); await tick('1');
  assert.deepEqual(look(app, 2, 0, 0).last, [[40, 9], [40, 9], [40, 9]]);
  // both numbers typed, never ticked: they are his own
  app.run("ui.tr={b:'made-up-a',c:1,d:0};ui.ex=ui.set=null;render();trPin(0);render()");
  app.fire('input', { id: '', value: '50', dataset: { tw: 'weight', s: '0', i: '2' } });
  app.fire('input', { id: '', value: '8', dataset: { tw: 'reps', s: '0', i: '2' } });
  assert.deepEqual(look(app, 2, 0, 0).last, [[null, null], [null, null], [50, 8]]);
});

// Wobble press and Teapot row as a superset. warm: which of the two has warm-up sets
async function paired({ warm = ['press'], rows = 2 } = {}) {
  const program = JSON.parse(PROGRAM_A), [first, row] = program.plans.usual[0].slots;
  first.superset = 'pair'; // the teapot row already carries it
  row.sets = rows;
  if (warm.includes('row')) row.warmups = first.warmups;
  if (!warm.includes('press')) delete first.warmups;
  const app = openApp();
  await loadProgram(app, JSON.stringify(program));
  await onTrain(app);
  return app;
}
const restBar = app => app.run("$('#rnext').textContent");

test('in a superset the set after a tick is the watch’s: the exercise with the fewest sets done, not just the partner', async () => {
  const app = await paired({ rows: 3 });
  for (const i of ['0', '1']) await app.tap('trTick', { s: '1', i });
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(restBar(app), 'Next: Wobble press, set 2');
  assert.equal(upNext(app.screen()), 'Wobble press, set 2 of 3');
});

test('in a superset a warm-up set left comes before the sets done, as on the watch', async () => {
  const app = await paired({ warm: ['row'] });
  assert.equal(upNext(app.screen()), 'Teapot row, warm-up 1');
});

test('in a superset the last warm-up set hands over to the partner, as on the watch', async () => {
  const app = await paired();
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.deepEqual([upNext(app.screen()), restBar(app)], ['Wobble press, warm-up 2', 'Next: Wobble press, warm-up 2']);
  await app.tap('trWarmTick', { s: '0', i: '1' });
  assert.deepEqual([upNext(app.screen()), restBar(app)], ['Teapot row, set 1 of 2', 'Next: Teapot row, set 1']);
});

test('in focus mode too, a warm-up set can hand over to the partner', async () => {
  const app = await paired();
  await focusOn(app);
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.equal(focused(app), 'Wobble press');
  await app.tap('trWarmTick', { s: '0', i: '1' });
  assert.equal(focused(app), 'Teapot row');
});

test('a done set with its numbers cleared stays that way, on the watch and after Use target', async () => {
  const app = await withLogs(press(0, 100));
  app.run("ui.tr={b:'made-up-a',c:1,d:0};S.training.current='made-up-a'");
  await onTrain(app);
  app.run("ui.tr={b:'made-up-a',c:1,d:0};ui.ex=ui.set=null;render()");
  await app.tap('trTick', { s: '0', i: '0' });
  for (const field of ['weight', 'reps']) app.fire('input', { id: '', value: '', dataset: { tw: field, s: '0', i: '0' } });
  const sent = () => app.json("makePack().program.days.find(x=>x.cycle===1&&x.day===0).exercises[0].rows");
  assert.deepEqual(sent()[0], { weight: null, reps: null, done: true });
  assert.equal(sent()[1].reps, 7, 'a set still to do has its target');
  await onExercise(app, '0', 'trPanel', { p: 'how' });
  await app.tap('trUse', { s: '0' });
  const sets = app.json("blocks()['made-up-a'].sets.filter(x=>x.cycle===1).map(x=>[x.set,x.done,x.weight==null?null:r2(x.weight/KG_PER_LB),x.reps])");
  assert.deepEqual(sets, [[0, true, null, null], [1, false, 105, null], [2, false, 105, null]]);
});

test('Use target is off when only done sets are without a weight', async () => {
  const app = await withLogs(press(0, 100));
  await onTrain(app);
  app.run("ui.tr={b:'made-up-a',c:1,d:0};ui.ex=ui.set=null;render()");
  await app.tap('trTick', { s: '0', i: '0' });
  app.fire('input', { id: '', value: '', dataset: { tw: 'weight', s: '0', i: '0' } });
  for (const i of ['1', '2']) app.fire('input', { id: '', value: '105', dataset: { tw: 'weight', s: '0', i } });
  assert.match(app.run("(()=>{const b=blocks()['made-up-a'],q=trSlot(b,1,0,0);return trTargetHTML(b,q,trLook(b,q).t)})()"), /data-a="trUse"[^>]*disabled/);
});

test('a warm-up set with no rest after it ends the rest before it', async () => {
  const program = JSON.parse(PROGRAM_A);
  delete program.warmup.rest.last;
  const app = openApp();
  await loadProgram(app, JSON.stringify(program));
  await onTrain(app);
  await app.tap('trWarmTick', { s: '0', i: '0' });
  assert.equal(app.json('rest&&rest.i'), 0, 'between the warm-ups');
  await app.tap('trWarmTick', { s: '0', i: '1' });
  assert.equal(app.json('rest'), null);
  assert.equal(app.localStorage.getItem('fuel.v1.rest'), null);
});

/* ---------- after lifting ---------- */
const KITCHEN = { b: 'made-up-a', c: '0', d: '0' };
const pick = async (app, f, v) => { // on the card, else in the sheet behind the row or "Add" and "Change"
  if (!app.screen().includes('data-a="feltPick"')) await app.tap('feltOpen', KITCHEN);
  await app.tap('feltPick', { ...KITCHEN, f, v: String(v) });
};
const feltOf = app => (training(app).blocks['made-up-a'].felt || {})['0|0'];
// Kitchen day with `n` of its 5 sets ticked on the iPhone, the first at 5:10 PM and then `apart` minutes from one another
async function lifted(n, { apart = 12, on = '2030-01-15' } = {}) {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, on + 'T17:10:00');
  await onTrain(app);
  for (let i = 0; i < n; i++) {
    setClock(app, `${on}T${17 + Math.floor((10 + i * apart) / 60)}:${String((10 + i * apart) % 60).padStart(2, '0')}:00`);
    app.run(`ui.tr = { b: 'made-up-a', c: 0, d: 0 }; trToggle(trSlots(blocks()['made-up-a'], 0, 0)[${i < 3 ? 0 : 1}].s, ${i < 3 ? i : i - 3}); save(); render()`);
  }
  return app;
}
const showAgain = app => app.run(`ui.tab = 'train'; ui.tr = { b: 'made-up-a', c: 0, d: 0 }; render()`);
const kind = app => { showAgain(app); const h = app.screen(); return [/After lifting/.test(h) && 'ask', /data-a="feltOpen"[^>]*><span class="nm">/.test(h) && 'row', /How it felt/.test(h) && 'show'].filter(Boolean).join(); };

test('a day with sets left has one row, a finished one the card, and an earlier one only an answer it has', async () => {
  const none = await lifted(0);
  assert.equal(kind(none), '', 'no set ticked: nothing to ask');
  const app = await lifted(2);
  assert.equal(kind(app), 'row');
  assert.match(app.screen(), /How hard was it\?<\/b><span class="mu">Answer when you stop, also with sets left/);
  await pick(app, 'effort', 8);
  assert.equal(kind(app), 'row');
  assert.match(app.screen(), /Effort 8 of 10, hard<\/b><span class="mu">Caffeine: not answered/);
  setClock(app, '2030-01-16T09:00:00');
  assert.equal(kind(app), 'show');
  await pick(app, 'effort', 8);
  assert.equal(kind(app), '', 'the answer taken back: an earlier day does not ask');

  const all = await lifted(5);
  assert.equal(kind(all), 'ask');
  assert.match(all.screen(), /<h2>How hard was it\?<\/h2>/);
  setClock(all, '2030-01-16T09:00:00');
  assert.equal(kind(all), '');
});

test('a workout saved on the watch with sets left has the card, and says who answered', async () => {
  const app = await lifted(3);
  app.run(`const b = S.training.blocks['made-up-a']; b.saved = { '0|0': 'made-up-entry' };
    feltPut(b, 0, 0, 'effort', 7, Date.now(), 'made-up-felt'); feltPut(b, 0, 0, 'caffeine', true, Date.now(), 'made-up-felt')`);
  assert.equal(kind(app), 'ask');
  assert.match(app.screen(), /<h2>7 of 10, hard\.<\/h2>/);
  assert.match(app.screen(), /Answered on your watch\. Started 5:10 PM\.</);
});

test('each tap is kept, one on the answer takes it back, and no answer is never "no"', async () => {
  const app = await lifted(5);
  assert.match(app.screen(), /Started 5:10 PM\. mTOR saved the time\./, 'no earlier caffeine answer: nothing dashed');
  assert.doesNotMatch(app.screen(), /flast/);
  await pick(app, 'effort', 3);
  assert.match(app.screen(), /<h2>3 of 10, easy\.<\/h2>/);
  assert.equal(feltOf(app).effort, 3);
  assert.equal('caffeine' in feltOf(app), false);
  await pick(app, 'caffeine', 0);
  assert.equal(feltOf(app).caffeine, false);
  await pick(app, 'caffeine', 0);
  assert.equal('caffeine' in feltOf(app), false);
  assert.ok(feltOf(app).caffeineAt, 'the time it was taken back stays, so an older answer does not return');
  await app.tap('undo');
  assert.equal(feltOf(app).caffeine, false);

  setClock(app, '2030-01-16T09:00:00');
  app.run(`delete S.training.blocks['made-up-a'].felt['0|0'].caffeine`);
  assert.equal(kind(app), 'show');
  assert.match(app.screen(), /Caffeine before<\/span><span class="mu">Not answered<\/span>/);
});

test('the half answered last time is dashed, and still has no answer', async () => {
  const app = await lifted(5);
  app.run(`feltPut(S.training.blocks['made-up-a'], 0, 1, 'caffeine', true, 1000); render()`);
  assert.match(app.screen(), /<button class="flast" data-a="feltPick"[^>]*data-v="1" aria-pressed="false">Yes/);
  assert.match(app.screen(), /Last time: yes\. A tap answers\./);
  assert.equal(feltOf(app), undefined);
});

test('the start is the clock where he trained, and not known for a workout typed in afterwards', async () => {
  const app = await lifted(5);
  app.run(`S.training.blocks['made-up-a'].times['0|0'].offset = 540; render()`);
  const at = app.json(`S.training.blocks['made-up-a'].times['0|0'].start`);
  const there = new Date(at + 540 * 60000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).replace(/\s/g, ' ');
  assert.match(app.screen(), new RegExp(`Started ${there}\\.`));
  // a workout from before this has no clock difference: it is read in the zone the phone is in
  app.run(`delete S.training.blocks['made-up-a'].times['0|0'].offset; render()`);
  assert.match(app.screen(), /Started 5:10 PM\./);
  const typed = await lifted(5, { apart: 2 });
  assert.match(typed.screen(), /Started: not known\./);
});

test('a set ticked after midnight keeps the card for the day it was ticked on', async () => {
  const app = await lifted(4, { apart: 8 });
  setClock(app, '2030-01-16T00:05:00');
  app.run(`const b = S.training.blocks['made-up-a'], last = b.sets[b.sets.length - 1]; last.at = Date.now()`);
  app.run(`trToggle(trSlots(blocks()['made-up-a'], 0, 0)[1].s, 1); save()`);
  assert.equal(kind(app), 'ask');
});

test('focus mode has the card under the done cell, and none with sets left', async () => {
  const app = await lifted(2);
  await focusOn(app);
  assert.doesNotMatch(app.screen(), /After lifting|How hard was it/);
  const all = await lifted(5);
  await focusOn(all);
  assert.match(all.screen(), /class="fdone"[\s\S]*After lifting[\s\S]*data-a="trSheet"/);
});

test('an Undo that takes the last tick away closes the sheet of the row', async () => {
  const app = await lifted(0);
  await app.tap('trTick', { s: '0', i: '0' });
  await app.tap('feltOpen', KITCHEN);
  assert.match(app.sheet(), /How hard was it\?/);
  await app.tap('undo');
  assert.equal(app.sheet(), '');
  assert.equal(kind(app), '');
});

test('an added set still to do keeps the day on one row, not the card', async () => {
  const app = await lifted(5);
  app.run(`trSet(trSlots(blocks()['made-up-a'], 0, 0)[0].s, 3); save()`);
  assert.equal(kind(app), 'row');
  await app.tap('trOpenEx', { s: '0' });
  await app.tap('trTick', { s: '0', i: '3' });
  assert.equal(kind(app), 'ask');
});

/* ---------- Tor does the exercise ---------- */
// Common gym names and made-up numbers. "Sofa lift" is found by the word of its drawing, "Teapot row" by nothing.
const TOR_PROGRAM = JSON.stringify({
  format: 'fuel-program', version: 1, block: 'made-up-tor', name: 'Made-up block', unit: 'lb',
  exercises: { bench: { name: 'Bench press' }, teapot: { name: 'Teapot row' }, sofa: { name: 'Sofa lift', drawing: 'curl-spider' }, chair: { name: 'Chair lift', drawing: 'no-such-drawing' } },
  rules: { steady: { kind: 'reps', text: 'Add reps only.' } },
  cycles: [{ plan: 'usual' }],
  plans: { usual: [{ name: 'Made-up day', slots: ['bench', 'teapot', 'sofa', 'chair'].map(exercise => ({ exercise, sets: 2, reps: '10', rule: 'steady' })) }] },
});
async function torTrain({ still = false } = {}) {
  const app = openApp();
  if (still) app.context.window.matchMedia = () => ({ matches: true, addEventListener() {} });
  await loadProgram(app, TOR_PROGRAM);
  await onTrain(app);
  return app;
}
const torTile = screen => screen.match(/<(figure|button) class="tortile"[\s\S]*?<\/\1>/)?.[0] || '';
const torSays = screen => torTile(screen).match(/aria-label="([^"]*)"/)?.[1] || '';
const openOne = async (app, s) => { await app.tap('trOpenEx', { s: String(s) }); return app.screen(); };

test('the open card has Tor beside the note and last time, and the lines under Next have none', async () => {
  const app = await torTrain(), screen = app.screen();
  assert.equal(screen.match(/class="tortile"/g).length, 1);
  assert.equal(torSays(screen), 'Tor shows Bench press: Bar at the chest, then Arms straight. It works the chest. Play it again.');
  assert.match(torTile(screen), /^<button class="tortile" id="tortile" data-a="torPlay"/);
  assert.match(torTile(screen), /<span class="chip pink">Chest<\/span>/);
  assert.match(screen, /<div class="torrow"><div class="tortext">[\s\S]*Last time: none yet<\/p><\/div><button class="tortile"[\s\S]*?<\/button><\/div>\s*<div class="trsets">/);
});

test('a name with no drawing has no tile, and the program’s word finds one when the name does not', async () => {
  const app = await torTrain();
  const none = await openOne(app, 1);
  assert.doesNotMatch(none, /tortile|torrow/);
  assert.match(none, /<h2>Teapot row<\/h2>/);
  assert.equal(torSays(await openOne(app, 2)), 'Tor shows Sofa lift: Arms hang in front, then Hand at the shoulder. It works the biceps. Play it again.');
  assert.doesNotMatch(await openOne(app, 3), /tortile|torrow/, 'a word with no drawing');
});

test('with Reduce Motion the start and the end stand still side by side', async () => {
  const app = await torTrain({ still: true }), tile = torTile(app.screen());
  assert.match(tile, /^<figure class="tortile" id="tortile" role="img"/);
  assert.equal(torSays(app.screen()), 'Tor shows Bench press: Bar at the chest, then Arms straight. It works the chest.');
  assert.match(tile, /<span class="tart poses"><svg viewBox[\s\S]*<\/svg><svg class="then"[\s\S]*<\/svg><svg viewBox[\s\S]*<\/svg><\/span>/);
  assert.doesNotMatch(tile, /data-a=|torart/);
});

test('a done exercise opened again has Tor flexing, still, and one with no drawing has no tile', async () => {
  const app = await torTrain();
  for (const s of ['0', '1']) for (const i of ['0', '1']) await app.tap('trTick', { s, i });
  const done = await openOne(app, 0);
  assert.equal(torSays(done), 'Tor flexes: Bench press is done');
  assert.match(torTile(done), /^<figure class="tortile"[\s\S]*<span class="chip lime">Done<\/span>/);
  assert.doesNotMatch(torTile(done), /data-a=|torart/);
  assert.doesNotMatch(await openOne(app, 1), /tortile/);
});

test('a skipped exercise has no tile', async () => {
  const app = await torTrain();
  await app.tap('trSheet', { s: '0' });
  await app.tap('trSkip', { s: '0' });
  assert.doesNotMatch(await openOne(app, 0), /tortile/);
});

/* Where focus mode puts the target: beside Tor where only last time would stand there, under him where a flag, a
   note, a swap, a superset or a technique line does (docs/design/dec31-after-the-week, fix 3) */
const FIRST_TIME = 'No history yet. Pick a weight you can lift for the lowest reps.';
const NONE_YET = 'Last time: none yet';
const plain = (exercise, more = {}) => ({ exercise, sets: 2, reps: '10', rule: 'steady', ...more });
const BESIDE_PROGRAM = JSON.stringify({
  format: 'fuel-program', version: 1, block: 'made-up-beside', name: 'Made-up block', unit: 'lb',
  exercises: { row: { name: 'Chest-supported dumbbell row', muscles: ['back'] }, cable: { name: 'One-arm dumbbell row', muscles: ['back'] }, flagged: { name: 'Seated leg curl' }, slow: { name: 'Back squat' },
    bench: { name: 'Bench press' }, press: { name: 'Seated dumbbell shoulder press' }, pulldown: { name: 'Lat pulldown' }, teapot: { name: 'Teapot row' } },
  rules: { steady: { kind: 'reps', text: 'Add reps only.' } },
  history: { pulldown: { label: 'Made-up block', sets: [10, 10].map(reps => ({ load: 70, reps })) } },
  cycles: [{ plan: 'usual' }],
  plans: { usual: [
    { name: 'Made-up day', slots: [plain('row'), plain('flagged', { flag: 'Easy on the left knee' }), plain('slow', { technique: 'Slow lowering: three seconds down.' }),
      plain('bench', { superset: 'A' }), plain('press', { superset: 'A' }), plain('pulldown'), plain('teapot')] },
    { name: 'Other day', slots: [plain('row')] },
  ] },
});
// what stands beside the tile, and the target wherever it is
const besideTor = screen => screen.match(/<div class="tortext">([\s\S]*?)<\/div><(?:button|figure) class="tortile"/)?.[1] ?? null;
const targetOf = screen => screen.match(/<p id="tg-\d+">(.*?)<\/p>/)?.[1];
const underTor = screen => /<\/(button|figure)><\/div>\s*<p id="tg-\d+">/.test(screen);
async function besideFocus({ notes } = {}) {
  const app = openApp();
  await loadProgram(app, BESIDE_PROGRAM);
  if (notes) app.run(`S.training.notes = ${JSON.stringify(notes)}; save()`);
  await onTrain(app);
  await focusOn(app);
  const at = async s => { app.run(`ui.focus = { s: ${s} }; render()`); return app.screen(); };
  return { app, at };
}

test('focus mode puts the target beside Tor where only last time would be there, and says “none yet” once', async () => {
  const { app, at } = await besideFocus();
  // no history: the target is all that stands beside him
  let screen = await at(0);
  assert.equal(besideTor(screen), `<p id="tg-0">${FIRST_TIME}</p>`);
  assert.equal(underTor(screen), false);
  assert.doesNotMatch(screen, /none yet/);

  // with history: last time, then the target
  screen = await at(5);
  assert.match(besideTor(screen), /^<p class="mu">Last time: 70 lb, 10 and 10 reps<\/p><p id="tg-5">Target: [^<]*<\/p>$/);
  assert.equal(underTor(screen), false);

  // no drawing, so no tile: the target stands where it did, and “none yet” is still left out
  screen = await at(6);
  assert.doesNotMatch(screen, /tortile|torrow|none yet/);
  assert.equal(targetOf(screen), FIRST_TIME);

  // the card on Train has no target line, and keeps its “none yet”
  await app.tap('focusOff');
  screen = await openOne(app, 0);
  assert.equal(besideTor(screen), `<p class="mu">${NONE_YET}</p>`);
  assert.equal(targetOf(screen), undefined);
});

test('a flag, a note, a swap, a superset or a technique line keeps the target under Tor', async () => {
  const { app, at } = await besideFocus({ notes: { bench: 'Feet flat.' } });
  const under = (screen, words, name) => {
    assert.match(besideTor(screen), words, name);
    assert.doesNotMatch(besideTor(screen), /tg-/, name);
    assert.equal(underTor(screen), true, name);
    assert.doesNotMatch(screen, /none yet/, name);
    assert.equal(targetOf(screen), FIRST_TIME, name);
  };
  under(await at(1), /^<p><span class="chip sun">Easy on the left knee<\/span><\/p>$/, 'a flag');
  under(await at(2), /Slow lowering:/, 'a technique line');
  under(await at(3), /Your note\.[\s\S]*Superset/, 'a note and a superset');
  under(await at(4), /^<p><b>Superset<\/b>/, 'a superset');

  await at(0);
  await onExercise(app, '0', 'trSwap');
  await app.tap('trSwapTo', { id: 'cable' });
  under(app.screen(), /Swapped in/, 'a swap');
});

test('a day with no log of its own keeps “Last time: none yet” beside the target that says so', async () => {
  const { app } = await besideFocus();
  await app.tap('trTick', { s: '0', i: '0' });
  app.run(`ui.tr = { b: 'made-up-beside', c: 0, d: 1 }; ui.focus = { s: 0 }; render()`);
  assert.equal(besideTor(app.screen()), `<p class="mu">${NONE_YET}</p><p id="tg-0">No log for this day yet. Pick a weight you can lift for the lowest reps.</p>`);
});
