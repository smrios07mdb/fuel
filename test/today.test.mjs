// Tests of page/today.js: Today, ATP and the week view.
// Shared helpers are in helpers.mjs. Run: node --test test/today.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as atp from '../apple/why-atp.mjs';
import * as readingIcons from '../apple/reading-icons.mjs';
import { atpDays, bodyDay, bodyHalf, bodyMonth, bodyReading, bodyWeek, emptyDay, habits, learningDay, liveNow } from './browser/made-up-body.mjs';
import { onExercise, read, html, memoryStorage, openApp, fillUp, PROGRAM_A, PROGRAM_B, loadProgram, training, withTwoBlocks, setClock, freshBlockA, lookColours, screensPage, phoneInbox, arrive, tapTime, entryOf, meal, bodyPhone, bodyStorage, atHour, made, openBody, words, addProgramTo, firstDay, trainedOn, openNote, text, flush } from './helpers.mjs';

test('Today shows the workout ticked on that date, the later of two, and none on a past day without one', async () => {
  const app = await withTwoBlocks();
  freshBlockA(app);
  setClock(app, '2030-01-15T12:00:00');
  const shown = k => app.json(`(() => { const v = dayWorkout('${k}'); return v && [v.b, v.c, v.d]; })()`);
  assert.deepEqual(shown('2030-01-15'), ['made-up-a', 0, 0], 'today: the next unfinished day of the current block');
  assert.equal(shown('2030-01-14'), null);

  app.run(`const addSet = (day, exercise, done, at) => S.training.blocks['made-up-a'].sets.push(
    { block: 'made-up-a', cycle: 0, day, slot: 0, set: 0, exercise, name: exercise, weight: 20, reps: 9, done, date: '2030-01-14', at })`);
  app.run(`addSet(1, 'sofa-lift', false, 1)`);
  assert.equal(shown('2030-01-14'), null, 'a set that is not ticked starts nothing');
  app.run(`addSet(1, 'sofa-lift', true, 2); addSet(0, 'wobble-press', true, 3)`);
  assert.deepEqual(shown('2030-01-14'), ['made-up-a', 0, 0]);
});

test('with every day finished on an earlier date, Today shows no workout, and a program loaded then becomes current', async () => {
  const app = openApp();
  await loadProgram(app, PROGRAM_A);
  setClock(app, '2030-01-15T12:00:00');
  app.run(`(() => { const b = S.training.blocks['made-up-a'];
    for (const { c, d } of trDays(b)) trDay(b, c, d).slots.forEach(({ exercise, sets }, slot) => {
      for (let set = 0; set < sets; set++)
        b.sets.push({ block: 'made-up-a', cycle: c, day: d, slot, set, exercise, name: exercise, weight: 20, reps: 9, done: true, date: '2030-01-10' });
    }); save(); })()`);
  assert.equal(app.run(`dayWorkout('2030-01-15')`), null);
  assert.equal(app.run('todayWorkout(today())'), null, 'a rest day on Today');

  await loadProgram(app, PROGRAM_B);
  assert.equal(training(app).current, 'made-up-b');
  assert.equal(app.json(`dayWorkout('2030-01-15')`).b, 'made-up-b');
});

// docs/body.md: the Body design, and the script that drew its pictures.
const bodyPage = read('docs/body.md');
const bodySection = title => bodyPage.split('\n## ' + title + '\n')[1].split('\n## ')[0];
let bodyScreens;
function drawBody() {
  if (bodyScreens) return bodyScreens;
  const dir = mkdtempSync(join(tmpdir(), 'body-'));
  try {
    execFileSync('python3', ['-I', fileURLToPath(new URL('../docs/body/source/gen.py', import.meta.url))], { cwd: dir });
    const names = ['Main', 'Ready', 'Week', 'Age', 'Face'];
    bodyScreens = Object.fromEntries(names.map(n =>
      [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/g, '')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return bodyScreens;
}

test('the Ready picture has no wrist temperature in the number, as docs/body.md says', () => {
  assert.match(bodyPage, /## The three scores[\s\S]*?No number without enough heart rate variability readings/);
  assert.match(bodyPage, /\*\*Beside ATP, and not in it\*\*[\s\S]*?wrist temperature or breathing rate/);
  const ready = drawBody().Ready;
  assert.doesNotMatch(ready, /Wrist temperature/);
  for (const bar of ['Heart rate variability', 'Resting heart rate', 'Sleep', 'Breathing rate']) assert.match(ready, new RegExp(`>${bar}</div>`));
});

test('the watch face word in docs/body.md takes the Ready band colour, readable as text', () => {
  const bands = [...bodyPage.matchAll(/^\| [^|]+ \| (lime|sun|coral) \| ([^|]+?) \|/gm)].map(m => [m[1], m[2]]);
  assert.equal(bands.length, 3);
  const watch = bodySection('Watch').split('\n');
  const screen = watch.find(l => l.startsWith('- The Body screen')), face = watch.find(l => l.startsWith('- Face parts'));
  for (const [colour, word] of bands) assert.ok(face.includes(`${colour} for ${word}`), `${colour} for ${word}`);
  // The Body screen has no block for a band: Tor alone says it.
  assert.match(screen, /No band has a block/);
  assert.match(face, /On a light face it is ink/);
  const light = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
  const colours = lookColours();
  for (const [colour] of bands)
    for (const text of ['ink', 'ink on colour'])
      assert.ok((light(colours[colour]) + 0.05) / (light(colours[text]) + 0.05) >= 4.5, `${text} on ${colour}`);
});

test('the one line face part is plain text wherever docs/body.md and its picture show it', () => {
  const face = bodySection('Watch').split('\n').find(l => l.startsWith('- Face parts'));
  assert.match(face, /The one line is plain text in every band, white on a dark face and ink on a light face/);
  const lines = [...drawBody().Face.matchAll(/<div class="wm" style="([^"]*)">READY \d+ &middot; LOAD/g)];
  assert.equal(lines.length, 2);
  for (const [, style] of lines) assert.doesNotMatch(style, /color/);
});

test('the face part tracks are drawn in the colours docs/body.md names for them', () => {
  const intro = bodyPage.split('\n## ')[0];
  const body = intro.match(/ATP and Load dial tracks in the face parts are (#[0-9A-F]{6})/)[1];
  const kcal = intro.match(/kcal left gauge keeps (#[0-9A-F]{6}) from `docs\/watch-look\.md`/)[1];
  assert.ok(read('docs/watch-look.md').includes(`${kcal} on a dark face`));
  // A dial is its edge, its track, then its fill: the track is the middle circle.
  const dials = [...drawBody().Face.matchAll(/<svg[^>]*rotate\(-90deg\)[\s\S]*?<\/svg>\s*<div[^>]*>([\d.]+)/g)]
    .map(([svg, value]) => [value, [...svg.matchAll(/stroke="(#[0-9A-F]{6})"/g)][1][1]]);
  assert.deepEqual([...new Set(dials.map(d => d[0]))].sort(), ['6.3', '72', '960']);
  for (const [value, track] of dials) assert.equal(track, value === '960' ? kcal : body, value);
});

// The round ATP face part as Tor: docs/body/ready-face/source/gen.py drew its pictures.
let torDrawn;
function drawTor() {
  if (torDrawn) return torDrawn;
  const dir = mkdtempSync(join(tmpdir(), 'ready-face-'));
  try {
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/body/ready-face/source/gen.py', import.meta.url)), '/fonts', dir]);
    const pages = ['1-on-your-face', '2-every-state', '3-one-colour']
      .map(n => readFileSync(join(dir, n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/, ''));
    // A row per state: its name, its caption, then a cell per version. B. Tor is the third.
    const rows = [...pages[1].matchAll(/<tr><td class="n">([^<]+)<small>([^<]+)<\/small><\/td>([\s\S]*?)<\/tr>/g)]
      .map(([, name, caption, cells]) => ({ name, caption, tor: cells.split('<td class="c">')[3] }));
    torDrawn = { pages, rows };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return torDrawn;
}

test('the ATP as Tor script has no f-string that Python before 3.12 cannot read', () => {
  // From 3.12 a quote may repeat inside an f-string, so compiling there proves nothing: look at the tokens instead.
  execFileSync('python3', ['-I', '-c', `
import sys, tokenize
if sys.version_info < (3, 12):
    compile(open(sys.argv[1]).read(), sys.argv[1], 'exec')
    sys.exit()
quotes = []
with tokenize.open(sys.argv[1]) as f:
    for t in tokenize.generate_tokens(f.readline):
        if t.type in (tokenize.STRING, tokenize.FSTRING_START):
            assert t.string.lstrip('rRbBfF')[0] not in quotes, f'line {t.start[0]} repeats the quote of its f-string'
        if t.type == tokenize.FSTRING_START: quotes.append(t.string[-1])
        if t.type == tokenize.FSTRING_END: quotes.pop()
`, fileURLToPath(new URL('../docs/body/ready-face/source/gen.py', import.meta.url))]);
});

test('the ATP as Tor picture names the band edges of scores.json', () => {
  const [go, ease] = JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json')).ready.bands;
  const captions = Object.fromEntries(drawTor().rows.map(r => [r.name, r.caption]));
  assert.equal(captions['Go'], `${go.from} and up`);
  assert.equal(captions['Ease off'], `${ease.from} to ${go.from - 1}`);
  assert.equal(captions['Rest'], `under ${ease.from}`);
});

test('Tor carries no word, in docs/body.md, its drawing and the watch widget', () => {
  const watch = bodySection('Watch');
  assert.match(watch, /There is no word on Tor/);
  assert.match(watch, /the eyes and number are white/);
  assert.doesNotMatch(watch, /word READY is/);
  const { rows } = drawTor(), widget = read('apple/Widget/TorPart.swift');
  assert.equal(rows.length, 7);
  for (const { name, tor } of rows) assert.doesNotMatch(tor, />(READY|ATP)</, name);
  assert.doesNotMatch(widget, /Text\("(READY|ATP)"\)/);
  // The number sits at the same height in the drawing and on the watch.
  assert.match(widget, /Text\(tor\.number\).*y: tor\.baseline\)/);
  const [, y] = read('apple/FuelCore/Sources/FuelCore/Face/CellLook.swift').match(/static let baseline = (\d+)\.0/);
  assert.match(rows[0].tor, new RegExp(`<text x="28" y="${y}"[^>]*>72</text>`));
});

test('the Tor design and its pictures call the score ATP', () => {
  const tor = bodySection('Watch').split('\n- The round ATP part is Tor')[1].split('\n- ')[0];
  assert.doesNotMatch(tor, /READY|round Ready/);
  for (const page of drawTor().pages) assert.doesNotMatch(page, />[^<]*\b(Ready|READY)\b/);
  for (const text of [bodyPage, read('apple/FuelCore/Sources/FuelCore/Face/Tor.swift')]) assert.doesNotMatch(text, /round Ready/);
});

test('VoiceOver reads the Tor part in the same words as the other sizes of its widget', () => {
  // Two names for one score on the watch would leave the part, which shows no word, with a name seen nowhere else.
  assert.match(read('apple/Widget/BodyWidgets.swift'), /TorPart\(tor[\s\S]{0,200}accessibilityLabel\(face\.readyWords\)/);
  assert.match(bodySection('Watch'), /VoiceOver says "ATP, 72 of 100, Go" here/);
});

// The second score is shown as "ATP" (CLAUDE.md). The code and the data keep `ready`, in lower case or inside a longer
// name, so a "Ready" or "READY" of its own in a string is one Sergio would read or hear.
test('no text shown to the user names the score "Ready"', () => {
  const bare = /\b(Ready|READY)\b/;
  const files = ['Phone', 'PhoneWidget', 'Watch', 'Widget', 'Config', 'FuelCore/Sources'].flatMap(dir =>
    readdirSync(new URL(`../apple/${dir}`, import.meta.url), { recursive: true }).map(file => `apple/${dir}/${file}`));
  // In Swift only the strings are shown. A comment is passed over whole, so a quote in one starts no string.
  const strings = path => [...read(path).matchAll(/\/\/.*|\/\*[\s\S]*?\*\/|("""[\s\S]*?"""|"(?:\\.|[^"\\\n])*")/g)]
    .flatMap(m => (m[1] ? [m[1]] : []));
  const shown = [
    ...files.filter(f => f.endsWith('.swift')).flatMap(f => strings(f).map(text => [f, text])),
    ...[...files.filter(f => /\.(plist|strings|xcstrings)$/.test(f)), 'apple/project.yml'].map(f => [f, read(f)]),
    ['the page', html.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|(?<=^|[\s;{}),])\/\/.*$/gm, '')],
  ];
  assert.ok(shown.some(([file, text]) => file.endsWith('BodyScores.swift') && text === '"ATP"'), 'the strings are read');
  assert.deepEqual(shown.filter(([, text]) => bare.test(text))
    .map(([file, text]) => `${file}: ${text.split('\n').find(line => bare.test(line)).trim()}`), []);
});

test('docs/body.md judges a day that is still counting against the usual by the same time of day', () => {
  assert.match(drawBody().Main, />SO FAR</);
  const usual = bodySection('Colours and chips').split('\n').find(l => l.startsWith('- "Usual"'));
  assert.match(usual, /Steps and burn/);
  assert.match(usual, /Until the day is over, .* by the same time of day/);
});

test('docs/body.md keeps the midnights of older days still to be read after a flight', () => {
  const kept = bodySection('Where the readings are kept');
  assert.doesNotMatch(kept, /new midnight/);
  assert.match(kept, /After a flight, older days still to be read keep the midnights of the zone they were filed by/);
});

test('docs/body.md lists where the design leaves the phone and watch looks, and wins there', () => {
  const intro = bodyPage.split('\n## ')[0];
  assert.doesNotMatch(intro, /Nothing here changes/);
  for (const words of ['docs/look.md', 'docs/watch-look.md', 'this file wins', 'coral also means Rest',
    'sun does not only mean not synced', 'protein, carbs and fat apart by colour', 'three numbers'])
    assert.ok(intro.includes(words), words);
  // Any type size on a phone screen that is not one of the six in docs/look.md has to be named.
  const six = read('docs/look.md').match(/Six sizes, in px: ([\d, ]+)\./)[1].split(', ').map(Number);
  const { Main, Ready, Week, Age } = drawBody();
  const drawn = [Main, Ready, Week, Age].join('').matchAll(/font-size(?::|=")(\d+)/g);
  for (const size of new Set([...drawn].map(m => Number(m[1]))))
    if (!six.includes(size)) assert.ok(intro.includes(`${size} px`), `${size} px is not listed`);
});

const day = more => ({ ready: 72, band: 'Go', readyDiff: 9, load: 6.3, loadFrom: 6, loadTo: 8, tonight: { bed: 22 * 60 + 50, base: 455, fromLoad: 10 }, ...more });
const message = (app, more) => app.json(`todayMessage(${JSON.stringify({ d: day(), past: false, workout: null, short: { protein: 0, kcal: 0 }, ...more })})`);
const planned = { name: 'Push day', done: false, started: false }, done = { name: 'Push day', done: true, started: true };

test('with a score the card says nothing about the day, and has at most one button', () => {
  const app = openApp(), says = (button, more) => assert.deepEqual(message(app, more), { line: '', sub: '', button });
  for (const band of ['Go', 'Ease off', 'Rest']) {
    says('workout', { workout: planned, d: day({ band }) });
    says(null, { d: day({ band }) }); // a rest day
  }
  says('foods', { workout: done, short: { protein: 40, kcal: 900 } });
  says('foods', { workout: done, short: { protein: 0, kcal: 1300 } });
  says(null, { workout: done });
  says(null, { short: { protein: 40, kcal: 0 } });
  says(null, { past: true, workout: done, short: { protein: 40, kcal: 0 } });
  says(null, { past: true, workout: planned });
});

test('with no score the card says what is missing and why, whatever the workout', () => {
  const app = openApp(), none = day({ ready: undefined, band: undefined, readyDiff: undefined, why: 'noSleep' });
  const noSleep = { line: 'No ATP today.', sub: 'No sleep was recorded last night. Wear your watch to bed.' };
  assert.deepEqual(message(app, { d: none, workout: planned }), { ...noSleep, button: 'workout' });
  assert.deepEqual(message(app, { d: none }), { ...noSleep, button: null });
  assert.deepEqual(message(app, { d: none, workout: done, short: { protein: 40, kcal: 0 } }), { ...noSleep, button: 'foods' });
  const learning = day({ ready: undefined, band: undefined, learning: true, nights: 4, nightsNeeded: 7 });
  assert.deepEqual(message(app, { d: learning }), { line: 'Learning your usual.', sub: 'ATP needs 7 nights. 4 are in.', button: null });
  assert.deepEqual(message(app, { d: { readings: false }, workout: planned }),
    { line: 'No readings yet.', sub: 'Wear your watch to bed and through the day.', button: 'workout' });
  assert.deepEqual(message(app, { d: { state: 'unlinked' }, workout: planned }),
    { line: 'Connect Apple Health.', sub: 'Today reads your sleep and heart readings from it.', button: 'health' });
  assert.deepEqual(message(app, { d: { state: 'failed' }, workout: planned }),
    { line: 'Today could not be worked out.', sub: 'Unlock the phone, then try again.', button: 'retry' });
  assert.deepEqual(message(app, { past: true, d: none, workout: done }), { line: 'No ATP that day.', sub: 'No sleep was recorded that night.', button: null });
});

test('the score’s name is the one in FuelCore', () => {
  const app = openApp();
  assert.match(read('apple/FuelCore/Sources/FuelCore/BodyScores.swift'), new RegExp(`public static let name = "${app.run('SCORE')}"`));
});

test('Today shows the three drawings with their names, one button, My day and six readings, and no food', async () => {
  const { app, phone, k } = await openBody();
  assert.deepEqual(phone.asked, [k]);
  addProgramTo(app);
  app.run(`S.log['${k}']={entries:[{id:'m',slot:'Lunch',name:'Test stew',g:300,kcal:640,p:50,c:40,f:12}]};render()`);
  const name = firstDay(app), seen = words(app.screen());
  assert.match(seen, /^Today [A-Z][a-z]{2}, [A-Z][a-z]{2} \d+/);
  assert.deepEqual(drawings(app), [['84', '84'], ['12.6', '12.6']], 'what VoiceOver says, and what is drawn');
  // a button is read as one, and the check that opens the iPhone app looks for each score at its start
  assert.deepEqual([...app.screen().matchAll(/data-id="(?:sleep|load)" aria-label="([^"]+)"/g)].map(m => m[1]),
    ['84, Sleep, 7:42 h of the 8:00 h needed. Open Sleep', '12.6, Load, aim 11.5 to 14.5. Open Load']);
  const steps = read('test/apple/Phone/OpenPhone.swift');
  assert.ok(steps.includes('sleep + ", Sleep"') && steps.includes('load + ", Load"'));
  // the button names the workout, so My day holds what happened: no planned row, and Sleep is on the card
  assert.match(seen, new RegExp(`\\d Sleep 7:42 of 8:00 ATP Load aim 11\\.5–14\\.5 Start ${name} My day`));
  assert.match(seen, /My day Walk 7:30 to 8:05 AM 3\.4 Load \. Open Walk Weights 18 sets, 70 minutes 11\.2 Load \. Open Weights Health today, against usual Edit/);
  assert.match(seen, /Last 7 days$/);
  assert.doesNotMatch(seen, /kcal left|protein left|Test stew|Breakfast|Lunch/);
  assert.equal(app.screen().match(/class="btn pri/g).length, 1);
  assert.equal(app.screen().match(/class="tor\b/g).length, 1);
  assert.match(app.screen(), /class="tor atp" data-eyes="happy"/);
});

test('My day shows a finished workout with Tor lifting, and the card opens Foods while food is short', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  trainedOn(app, k);
  const name = firstDay(app), seen = words(app.screen());
  assert.match(seen, /aim 11\.5–14\.5 Open Foods My day/);
  assert.match(seen.split('My day')[1], new RegExp(name));
  assert.match(app.screen(), /class="bi wk-lilac" data-workout="weights"/, 'a workout done in mTOR has Tor lifting');
  assert.doesNotMatch(seen, /Not done yet/);
  await app.tap('tab', { t: 'foods' });
  assert.equal(app.run('ui.tab'), 'foods');
});

test('after a set the button carries the sets done, and the watch’s record of the workout shows with its Load', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  const name = firstDay(app);
  app.run(`{const b=S.training.blocks['made-up-a'],q=trSlots(b,0,0)[0];
    for(let i=0;i<2;i++)b.sets.push({block:'made-up-a',cycle:0,day:0,slot:q.s,set:i,exercise:q.id,name:q.ex.name,weight:20,reps:9,done:true,date:'${k}'});render()}`);
  const sets = app.run('todayWorkout(today()).sets');
  // the watch has recorded it too: the planned row is not there to stand for it
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [{ name: 'Strength training', load: 4.1, sets: 2, fuel: true,
    start: +new Date(`${k}T10:00:00`), end: +new Date(`${k}T10:20:00`) }] })));
  const seen = words(app.screen());
  assert.match(seen, new RegExp(`aim 11\\.5–14\\.5 Continue ${name}, 2 of ${sets} sets My day ${name} 2 sets, 20 minutes 4\\.1 Load`));
  assert.doesNotMatch(seen, /Not done yet/);
});

test('after sets are added, Today counts them as Train and the watch data do', async () => {
  const { app } = await openBody();
  addProgramTo(app);
  const name = firstDay(app);
  await app.tap('tab', { t: 'train' });
  await onExercise(app, '0', 'trAdd');
  await onExercise(app, '0', 'trAdd');
  for (let i = 0; i < 5; i++) await app.tap('trTick', { s: '0', i: String(i) });
  assert.match(words(app.screen()), /5 of 7 sets done/, 'Train');
  const rows = app.json('makePack().program.days[0].exercises.flatMap(x => x.rows)');
  assert.deepEqual([rows.filter(r => r.done).length, rows.length], [5, 7], 'the watch data');
  await app.tap('tab', { t: 'today' });
  assert.match(words(app.screen()), new RegExp(`Continue ${name}, 5 of 7 sets`), 'Today');
});

test('the planned workout keeps its row whenever the card has no button that opens it', async () => {
  const { app, phone, k } = await openBody();
  addProgramTo(app);
  const name = firstDay(app);
  const row = () => new RegExp(`My day .*${name} Planned, \\d+ sets Not done yet`);
  const send = day => { app.context.window.fuelBody(JSON.stringify(day)); return words(app.screen()); };
  const only = () => [...app.screen().matchAll(/data-a="openWorkout"/g)].length;
  assert.doesNotMatch(send(bodyDay(k)), /Not done yet/);
  assert.equal(only(), 1, 'the button');

  // the day could not be worked out: the card's button is Try again
  app.run('bodyDays={}');
  assert.match(send({ ok: false, k }), row());
  assert.equal(only(), 1, 'the row');
  // the day is still being read, with no card
  app.run('bodyDays={};render()');
  assert.match(words(app.screen()), row());
  // read again after an update, with no scores to show
  phone.last = () => ({ at: Date.now(), updating: true });
  assert.match(send({ ...emptyDay(k), updating: true }), row());
  // the last scores are of the day before, and their card has no button
  const y = app.run('addDays(today(),-1)');
  assert.match(send(bodyDay(k, { updating: true, at: Date.now(), of: y })), row());
  // those of today have it
  assert.doesNotMatch(send(bodyDay(k, { updating: true, at: Date.now() })), /Not done yet/);
  // Apple Health is not connected
  const apart = made(memoryStorage()).app;
  addProgramTo(apart);
  await apart.tap('tab', { t: 'today' });
  assert.match(words(apart.screen()), new RegExp(`Connect Apple Health My day ${name} Planned, \\d+ sets Not done yet`));
});

test('a day marked Rest day on Foods has no planned workout', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  app.run(`(S.log['${k}']||={entries:[]}).train=false;render()`);
  const seen = words(app.screen());
  assert.match(seen, /aim 11\.5–14\.5 My day/, 'nothing under the drawings');
  assert.doesNotMatch(seen, /Not done yet|Start |Continue /);
});

test('on a day that says Rest, the button that starts the workout is not lime', async () => {
  const { app, k } = await openBody();
  addProgramTo(app);
  const button = band => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, { band }))); return app.screen().match(/<button class="(btn[^"]*)"[^>]*>Start [^<]*<\/button>/)[1]; };
  assert.equal(button('Go'), 'btn pri full');
  assert.equal(button('Ease off'), 'btn pri full');
  assert.equal(button('Rest'), 'btn full');
});

// docs/today-health.md, "Tor is the ATP score".
// how Tor is painted: his one colour, or for a half full one the pale above and the colour below, as 'lime-pale/lime'
const torFill = svg => {
  const pale = svg.match(/<g clip-path="[^"]*"><rect x[^>]*style="fill:var\(--([\w-]+)\)/)?.[1];
  return pale ? `${pale}/${svg.match(/<rect class="lit"[^>]*style="fill:var\(--([\w-]+)\)/)[1]}` : svg.match(/class="blob"[^>]*?style="fill:var\(--([\w-]+)\)/)[1];
};
const torOn = app => {
  const svg = app.screen().match(/<svg class="tor atp"[\s\S]*?<\/svg>/)[0];
  return { eyes: svg.match(/data-eyes="(\w+)"/)[1], fill: torFill(svg),
    says: svg.match(/>([\d-]+)<\/text><\/svg>/)[1], arms: svg.includes('class="arms"') ? svg.match(/data-arms="(\w+)"/)[1] : null, dashed: svg.includes('stroke-dasharray'), svg };
};
const torDay = async () => {
  const { app, k } = await openBody();
  const show = more => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, more))); const { svg, ...tor } = torOn(app); return tor; };
  return { app, k, show };
};

test('Tor has the colour, the eyes and the arms of the ATP word, the number inside, and no % sign', async () => {
  const { app, show } = await torDay();
  assert.deepEqual(show({ load: 4.2 }), { eyes: 'open', fill: 'lime', says: '72', arms: 'go', dashed: false });
  assert.deepEqual(show({ load: 4.2, ready: 48, band: 'Ease off' }), { eyes: 'half', fill: 'lime-pale/lime', says: '48', arms: 'ease', dashed: false });
  assert.deepEqual(show({ load: 4.2, ready: 30, band: 'Rest' }), { eyes: 'down', fill: 'red', says: '30', arms: 'rest', dashed: false });
  assert.doesNotMatch(torOn(app).svg, /%/);
  // three figures are written smaller, to stay inside
  show({ ready: 100 });
  assert.match(torOn(app).svg, /font-size="17\.6"[^>]*>100</);
  // no score on Night blue: the dim body, a dashed line, shut eyes with a z, two dashes and no arms
  assert.deepEqual(show({ ready: undefined, band: undefined, why: 'noSleep' }), { eyes: 'shut', fill: 'cell-dim', says: '--', arms: null, dashed: true });
  assert.match(torOn(app).svg, /M40\.500 8\.500h3\.500l-3\.500 4h3\.500/, 'the sleeping z');
  // on a light card it is white, in an ink line
  app.run("S.settings.cardColour='soft'");
  assert.equal(show({ ready: undefined, band: undefined, why: 'noSleep' }).fill, 'white');
  assert.match(app.screen(), /<div class="cell" data-card="soft">/);
});

test('Tor has his arms all day, and happy eyes once that day’s Load is inside its aim, never on Rest', async () => {
  const { app, show } = await torDay(), happy = (load, more) => show({ load, loadFrom: 11.5, loadTo: 14.5, ...more }).eyes === 'happy';
  assert.equal(happy(11.4), false);
  assert.equal(happy(11.5), true, 'the start of the aim is inside it');
  assert.equal(happy(14.5), true, 'the end of the aim is inside it');
  assert.equal(happy(14.54), true, 'it shows as 14.5, the end of the aim');
  assert.equal(happy(14.6), false);
  assert.equal(happy(undefined), false);
  assert.equal(happy(12.6, { loadFrom: undefined, loadTo: undefined }), false, 'no aim');
  assert.equal(happy(12.6, { ready: undefined, band: undefined }), false, 'no score');
  assert.deepEqual(show({ load: 5, loadFrom: 0, loadTo: 7, ready: 30, band: 'Rest' }), { eyes: 'down', fill: 'red', says: '30', arms: 'rest', dashed: false }, 'never on Rest');
  // the arms do not wait for the aim: the pose follows his colour
  for (const load of [0, 4.2, 12.6, 17.3, undefined]) assert.equal(show({ load }).arms, 'go', `Go, Load ${load}`);
  assert.deepEqual(show({ load: 12.6, ready: 48, band: 'Ease off' }), { eyes: 'happy', fill: 'lime-pale/lime', says: '48', arms: 'ease', dashed: false });
  // ATP opened draws the same Tor: his colour, and his arms in its pose, whatever the Load
  for (const [more, tor] of [[{ load: 12.6, ready: 48, band: 'Ease off' }, { eyes: 'happy', fill: 'lime-pale/lime', says: '48', arms: 'ease', dashed: false }],
    [{ load: 4.2, ready: 48, band: 'Ease off' }, { eyes: 'half', fill: 'lime-pale/lime', says: '48', arms: 'ease', dashed: false }],
    [{ load: 4.2, ready: 30, band: 'Rest' }, { eyes: 'down', fill: 'red', says: '30', arms: 'rest', dashed: false }],
    [{ load: 4.2 }, { eyes: 'open', fill: 'lime', says: '72', arms: 'go', dashed: false }]]) {
    assert.deepEqual(show(more), tor);
    await app.tap('readyOpen');
    const { svg, ...opened } = torOn(app);
    assert.deepEqual(opened, tor, 'ATP opened');
    await app.tap('readyClose');
  }
});

test('a past day has its own Tor', async () => {
  const { app, k } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()');
  assert.notEqual(before, k);
  app.context.window.fuelBody(JSON.stringify(bodyDay(before, { ready: 30, band: 'Rest', load: 4.2 })));
  const { eyes, fill, says } = torOn(app);
  assert.deepEqual({ eyes, fill, says }, { eyes: 'down', fill: 'red', says: '30' });
});

test('ATP opened shows Tor in place of the circle, and keeps the learning and no-score words', async () => {
  const { app, k } = await openBody();
  await app.tap('readyOpen');
  assert.equal(torOn(app).arms, 'go');
  assert.match(torOn(app).svg, /role="img" aria-label="ATP 72 percent"/);
  assert.doesNotMatch(app.screen(), /class="dial(?! cdial)/);
  app.context.window.fuelBody(JSON.stringify(learningDay(k)));
  assert.equal(torOn(app).dashed, true);
  assert.match(words(app.screen()), /Learning your usual ATP needs 7 nights\. 4 are in\./);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { ready: undefined, band: undefined, why: 'noSleep' })));
  assert.equal(torOn(app).dashed, true);
  assert.match(words(app.screen()), /No ATP today: no sleep was recorded last night\./);
});

const NOTICE = /<button class="alert" data-a="cardOpen" data-id="(\w+)">([\s\S]*?)<\/button>/g;

test('the notice of a reading far above usual opens that reading, and only on Today', async () => {
  const far = k => bodyDay(k, { warnings: [{ id: 'wrist', diff: 0.9 }, { id: 'breathing', diff: 1.4 }] });
  const { app } = await openBody(far);
  const notices = [...app.screen().matchAll(NOTICE)];
  assert.deepEqual(notices.map(m => m[1]), ['wrist', 'breathing']);
  assert.match(words(notices[0][2]), /wrist temperature was 0\.9 °C above your usual\. Open Wrist temperature$/);
  assert.match(words(notices[1][2]), /breathing rate was 1\.4 a minute above your usual\. Open Breathing rate$/);
  await app.tap('readyOpen');
  assert.match(app.screen(), /class="status bodywarn"><div class="alert">/);
});

test('a reading far below usual is no notice, on Today or on ATP opened', async () => {
  // an iPhone app from before this rule may still send one
  const one = k => bodyDay(k, { warnings: [{ id: 'wrist', diff: -0.9 }, { id: 'breathing', diff: 1.4 }] });
  const { app } = await openBody(one);
  assert.deepEqual([...app.screen().matchAll(NOTICE)].map(m => m[1]), ['breathing']);
  assert.doesNotMatch(words(app.screen()), /below your usual\./);
  for (const warnings of [[{ id: 'wrist', diff: -0.9 }, { id: 'breathing', diff: -1.4 }], [{ id: 'wrist', diff: 0 }]]) {
    const { app } = await openBody(k => bodyDay(k, { warnings }));
    assert.doesNotMatch(app.screen(), /bodywarn/);
    await app.tap('readyOpen');
    assert.doesNotMatch(app.screen(), /bodywarn/);
  }
});

test('each reading is a row with its unit and a chip that says how far it is from the usual', async () => {
  const { app } = await openBody();
  const rows = app.screen().split('class="card hrows">')[1].split('Last 7 days')[0].split(/<button class="row hread"[^>]*>/).slice(1);
  // the unit stands under the name, and VoiceOver hears it after the number
  assert.deepEqual(rows.map(c => words(c.replace(/<div class="card tlinks">[\s\S]*/, ''))), [
    'Heart rate variability ms 62 ms 4 4 above usual . Open Heart rate variability',
    'Resting heart rate bpm 51 bpm 1 1 below usual . Open Resting heart rate',
    'Breathing rate a minute 14.1 a minute Same Same as usual . Open Breathing rate',
    'Sleep on time % 78 % 3 3 below usual . Open Sleep on time',
    'Steps so far 8,420 so far 680 680 below usual . Open Steps',
    'Burn from your watch kcal so far 2,710 kcal so far 70 70 above usual . Open Burn from your watch',
  ]);
  assert.match(rows[0], /<small aria-hidden="true">ms<\/small><\/span><span class="hend"><span class="val"><b>62<\/b><i class="sr"> ms<\/i>/);
  const cells = rows;
  assert.deepEqual(cells.map(c => c.match(/<span class="chip ?(\w*)">/)[1]), ['lime', 'lime', '', 'sun', 'sun', '']);
  // an arrow says which way, except when it is the same
  assert.deepEqual(cells.map(c => /viewBox="0 0 12 10"/.test(c)), [true, true, false, true, true, true]);
});

test('Edit chooses the readings on Today and their order, and they stay over a reload', async () => {
  const storage = bodyStorage(), { app } = await openBody(bodyDay, storage);
  await app.tap('bodyEdit');
  assert.match(app.sheet(), /aria-label="Show Wrist temperature"/);
  // one list of two groups, with nothing drawn on a row but its name and the grip
  const listed = () => words(app.sheet().match(/<div class="card" id="numlist">[\s\S]*?(?=<button class="btn pri)/)[0]);
  assert.equal(listed(), 'Shown on Today Heart rate variability Resting heart rate Breathing rate Sleep on time Steps Burn from your watch'
    + ' Hidden Wrist temperature VO2 max Weight Hours of sleep');
  assert.match(app.sheet(), /aria-label="Steps, 5 of 6 on Today"/);
  assert.match(app.sheet(), /aria-label="Weight, hidden"/);
  assert.equal(storage.getItem('fuel.body.rows'), null, 'opening the list saves nothing');
  for (const id of ['hrv', 'resting', 'breathing', 'steps']) await app.tap('bodyRow', { id });
  for (const id of ['wrist', 'weight', 'asleep', 'vo2max']) await app.tap('bodyRow', { id });
  await app.tap('bodyMove', { id: 'weight', n: '-1' });
  assert.deepEqual(JSON.parse(storage.getItem('fuel.body.rows')), ['onTime', 'burn', 'weight', 'wrist', 'asleep', 'vo2max'], 'the ids shown, in order');
  const names = a => [...a.screen().matchAll(/<button class="row hread"[^>]*><span class="hicon"[\s\S]*?<span class="nm">([^<]+)/g)].map(m => m[1]);
  assert.deepEqual(names(app), ['Sleep on time', 'Burn from your watch', 'Weight', 'Wrist temperature', 'Hours of sleep', 'VO2 max']);
  const seen = words(app.screen());
  // Weight is shown in the unit of the profile, with its difference worked out in that unit.
  assert.match(seen, /Weight lb 179\.9 lb 0\.9 0\.9 below usual/);
  assert.match(seen, /Wrist temperature °C 34\.6 °C 0\.1 0\.1 above usual/);
  assert.match(seen, /Hours of sleep h 7:42 h 12 min 12 min above usual/);
  assert.match(seen, /VO2 max ml\/kg\/min 46\.2 ml\/kg\/min 0\.4 0\.4 above usual/);
  const again = await openBody(bodyDay, storage);
  assert.deepEqual(names(again.app), names(app));
});

// FuelCore works the same out for the watch (`PackBody.weightDiff`), on the same made-up weights.
test('weight’s distance from usual is taken after both sides are turned into his unit and rounded', async () => {
  const { app } = await openBody();
  const diff = (unit, value, usual) => app.run(`S.settings.unit='${unit}';reading({id:'weight',value:${value},usual:${usual}}).diff`);
  assert.equal(diff('lb', 81.62, 82), -0.9);
  assert.equal(diff('kg', 81.64, 82.06), -0.5);
  assert.equal(diff('kg', 82.01, 81.99), 0);
});

test('the day arrows move one day at a time, and a day with no readings says so', async () => {
  const { app, phone, k } = await openBody();
  assert.doesNotMatch(app.screen(), /aria-label="Next day"/);
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('addDays(today(),-1)');
  assert.deepEqual(phone.asked, [k, y]);
  assert.match(app.screen(), /Reading this day/);
  app.context.window.fuelBody(JSON.stringify(emptyDay(y)));
  assert.match(app.screen(), /No readings for this day\. Apple Health has nothing from the watch for it\./);
  assert.doesNotMatch(app.screen(), /class="cell"|hrows/);
  // An answer for another day does not take the screen over.
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  assert.match(app.screen(), /No readings for this day/);
  await app.tap('bodyStep', { n: '1' });
  assert.match(app.screen(), /class="cell"/);
  assert.equal(app.run('ui.bodyDay'), null);
});

test('the arrows hold the date under the title, and only the gear is at the top right', async () => {
  const { app } = await openBody();
  const head = () => app.screen().slice(app.screen().indexOf('class="top foodtop"'), app.screen().indexOf('class="datenav"'));
  const parts = () => [...head().matchAll(/aria-label="(Previous day|Next day)"|<p>/g)].map(m => m[1] || 'date');
  const corner = () => app.screen().match(/<div class="datenav">([\s\S]*?)<\/div>/)[1];
  assert.deepEqual(parts(), ['Previous day', 'date'], 'today has no day after');
  assert.doesNotMatch(corner(), /data-a="bodyStep"/);
  assert.match(corner(), /aria-label="Settings/);
  await app.tap('bodyStep', { n: '-1' });
  app.context.window.fuelBody(JSON.stringify(bodyDay(app.run('addDays(today(),-1)'))));
  assert.deepEqual(parts(), ['Previous day', 'date', 'Next day']);
  assert.match(head(), /<p>Yesterday<\/p>/);
});

test('only today’s Burn row says so far: a day that is over has its whole burn', async () => {
  const { app } = await openBody();
  const burn = () => words(app.screen().match(/<button class="row hread" data-a="cardOpen" data-id="burn">[\s\S]*?<\/button>/)[0]);
  assert.match(burn(), /2,710 kcal so far/);
  await app.tap('bodyStep', { n: '-1' });
  app.context.window.fuelBody(JSON.stringify(bodyDay(app.run('addDays(today(),-1)'))));
  assert.match(burn(), /2,710 kcal/);
  assert.doesNotMatch(burn(), /so far/);
});

test('while an update has the readings read again, Today says so over the last scores and their time', async () => {
  const { app, phone, k } = await openBody();
  const at = new Date(); at.setHours(7, 10, 0, 0);
  const says = 'Updating your readings after the update. Keep mTOR open.', send = b => app.context.window.fuelBody(JSON.stringify(b));
  phone.last = () => ({ at: +at, updating: true });

  // before the app has answered, and on an earlier day too
  app.run('bodyDays={};render()');
  assert.ok(words(app.screen()).includes(says));
  assert.doesNotMatch(app.screen(), /Reading this day/);

  send(bodyDay(k, { updating: true, at: +at }));
  let seen = words(app.screen());
  assert.ok(seen.includes(says + ' These are your last scores, from today at 7:10 AM. Sleep'), seen);
  assert.deepEqual(drawings(app)[0], ['84', '84']);
  assert.equal(torOn(app).says, '72');
  assert.match(seen, /Health today, against usual Edit/);

  // those of the day before speak of that day, and give no advice for this one
  const y = app.run('addDays(today(),-1)');
  send(bodyDay(k, { updating: true, at: +at, of: y, tonight: undefined }));
  seen = words(app.screen());
  assert.match(seen, /Health that day, against usual Edit/);
  assert.doesNotMatch(seen, /Start /);

  // with no scores to show there is the line, and no word of a night without the watch
  send(emptyDay(k));
  assert.match(app.screen(), /No readings yet\./);
  send({ ...emptyDay(k), updating: true });
  seen = words(app.screen());
  assert.ok(seen.includes(says));
  assert.doesNotMatch(seen, /No readings|Wear your watch|last scores/);

  // with only a Load it is drawn, and the missing ATP is not put down to a night without the watch
  const bare = { ready: undefined, band: undefined, sleep: undefined, why: 'noSleep', updating: true, at: +at };
  send(bodyDay(k, bare));
  seen = words(app.screen());
  assert.match(seen, /last scores, from today at 7:10 AM\. .*Load .*No ATP yet\./);
  assert.deepEqual(drawings(app)[1], ['12.6', '12.6']);
  assert.doesNotMatch(seen, /Wear your watch|No sleep was recorded/);
  send(bodyDay(k, { ...bare, load: undefined }));
  assert.doesNotMatch(app.screen(), /last scores|class="cell"/);

  // Health gave nothing: no read is under way, and the line says where to look
  const none = 'No Health data found. Check Settings, Health, Data Access.';
  phone.last = () => ({ at: +at, updating: true, nothing: true });
  send(bodyDay(k, { updating: true, nothing: true, at: +at }));
  seen = words(app.screen());
  assert.ok(seen.includes(none + ' Try again These are your last scores, from today at 7:10 AM. Sleep'), seen);
  assert.deepEqual(drawings(app)[0], ['84', '84']);
  assert.doesNotMatch(seen, /Keep mTOR open/);
  assert.equal(app.run('healthLine()'), none);
  phone.last = () => ({ at: +at, updating: true });

  // the other screens with scores, when none can be worked out meanwhile
  await app.tap('bodyWeekOpen');
  app.context.window.fuelBodyWeek(JSON.stringify({ ok: false, span: app.run('ui.span') }));
  assert.ok(words(app.screen()).includes(says));
  assert.doesNotMatch(app.screen(), /Unlock the phone/);
  assert.equal(app.run('healthLine()'), says);
});

test('with no readings yet, Today stays and says to wear the watch', async () => {
  const { app } = await openBody(emptyDay);
  addProgramTo(app);
  const seen = words(app.screen());
  assert.match(seen, /^Today .*No readings yet\. Wear your watch to bed and through the day\./);
  assert.deepEqual(drawings(app), [['––', '--'], ['––', '--']]);
  // one line stands for the rows, and there are none to edit
  assert.match(seen, /Sleep ATP Load No readings yet\..* Start [^.]+ Health today No readings from Apple Health yet today\. Last 7 days$/);
  assert.doesNotMatch(app.screen(), /class="row hread"|data-a="bodyEdit"/);
  assert.doesNotMatch(app.screen(), /ATP is worked out|data-a="readyOpen"/);
  assert.equal(app.run('ui.tab'), 'today');
});

test('until Apple Health is read, Today says it is still reading and not that there is nothing', async () => {
  const { app, phone } = await openBody(emptyDay);
  const screen = () => { app.run('render()'); return words(app.screen()); };
  const still = /Sleep ATP Load Still reading Apple Health\. It is quicker while mTOR is open\./;
  const saidNothing = /No readings yet|Wear your watch/; // the card's words, not the line in place of the rows
  // nothing read by either side yet. Then, with the page's own read in, the app's under way, and then with older months to come
  for (const [read, last] of [[null, null], [{ at: Date.now() }, {}], [{ at: Date.now() }, { reached: app.run('addDays(today(),-60)') }]]) {
    app.run(`S.healthRead=${JSON.stringify(read)}`);
    phone.last = () => last;
    const seen = screen();
    assert.match(seen, still);
    assert.doesNotMatch(seen, saidNothing);
  }
  phone.last = () => ({ at: Date.now() });
  assert.match(screen(), /No readings yet\. Wear your watch to bed and through the day\./);
});

// such as weights from a scale app and no other access: the page's read finds them, and the app saves nothing, ever
test('with a read that found only weights and an app that reports no progress, Today does not say it is still reading', async () => {
  const { app, phone } = await openBody(emptyDay);
  phone.last = () => null;
  app.run('S.weights[today()]=81.6;S.healthRead={at:Date.now()};render()');
  assert.match(words(app.screen()), /No readings yet\. Wear your watch to bed and through the day\./);
  await app.tap('bodyStep', { n: '-1' });
  app.context.window.fuelBody(JSON.stringify(emptyDay(app.run('addDays(today(),-1)'))));
  assert.match(app.screen(), /No readings for this day\. Apple Health has nothing from the watch for it\./);
});

test('a past day Apple Health has not been read back to yet says so', async () => {
  const { app, phone } = await openBody();
  const day = n => app.run(`addDays(today(),${n})`), nothing = /No readings for this day\. Apple Health has nothing from the watch for it\./;
  const still = /No readings for this day yet\. mTOR is still reading Apple Health\./;
  const step = async k => { await app.tap('bodyStep', { n: '-1' }); app.context.window.fuelBody(JSON.stringify(emptyDay(k))); return app.screen(); };
  phone.last = () => ({ at: Date.now(), reached: day(-1) });
  assert.match(await step(day(-1)), nothing, 'the oldest day it has reached is read');
  assert.match(await step(day(-2)), still);
  phone.last = () => ({ at: Date.now() });
  app.run('render()');
  assert.match(app.screen(), nothing, 'all is read');
  // before the first read is done
  phone.last = () => null;
  app.run('render()');
  assert.match(app.screen(), still);
});

test('after Try again opens the data, Today asks for the day', async () => {
  const kept = new Map(), phone = bodyPhone();
  let locked = true;
  const files = {
    getItem: k => { if (locked && k === 'fuel.v1') throw new Error('locked'); return kept.get(k) ?? null; },
    setItem: (k, v) => kept.set(k, v), removeItem: k => kept.delete(k),
  };
  const app = openApp(bodyStorage(), undefined, files, undefined, phone);
  assert.match(app.screen(), /mTOR did not open/);
  assert.deepEqual(phone.asked, []);
  locked = false;
  await app.tap('reopen');
  assert.deepEqual(phone.asked, [app.run('today()')]);
});

test('without Apple Health, Today asks to connect it', async () => {
  const { app, phone } = made(memoryStorage());
  atHour(app, 9); // before breakfast is due
  await app.tap('tab', { t: 'today' });
  assert.deepEqual(drawings(app), [['––', '--'], ['––', '--']]);
  assert.match(words(app.screen()), /^Today .*Sleep ATP Load Connect Apple Health\. Today reads your sleep and heart readings from it\. Connect Apple Health$/);
  assert.match(app.screen(), /aria-label="Settings, 2 things to check"/); // and its targets are still the starting numbers
  assert.deepEqual(phone.asked, []);
  await app.tap('bodyHealth');
  assert.match(app.screen(), /<h1>Apple Health<\/h1>/);
});

test('a past day speaks of that day, and a day that could not be worked out can be tried again', async () => {
  const { app, phone } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('addDays(today(),-1)');
  app.context.window.fuelBody(JSON.stringify(bodyDay(y, { tonight: undefined })));
  assert.match(words(app.screen()), /aim 11\.5–14\.5 My day .* Health that day, against usual Edit .* Steps 8,420 680 680 below usual/);
  app.context.window.fuelBody(JSON.stringify({ ok: false, k: y }));
  assert.match(words(app.screen()), /This day could not be worked out\. Unlock the phone, then try again\. Try again/);
  assert.doesNotMatch(app.screen(), /Health that day|class="row hread"|data-a="bodyEdit"/); // nothing is known: no rows
  await app.tap('bodyAsk');
  assert.equal(phone.asked.filter(d => d === y).length, 2);
});

// docs/three-cells.md, "The charts of Sleep and Load": the part done is today's Load, in the colour of the Load cell
test('the “Aim for Load” bar has the colour of the Load cell: Load’s own, red over the aim and lilac with no aim', async () => {
  const { app } = await openBody();
  app.run("S.settings.loadColour='sunny'");
  await app.tap('readyOpen');
  const k = app.run('today()');
  for (const [more, shown] of [[{}, 'load-sunny'], [{ load: 2 }, 'load-sunny'], [{ load: 14.5 }, 'load-sunny'], [{ load: 15 }, 'red'],
    [{ loadFrom: undefined, loadTo: undefined }, 'lilac']]) {
    app.context.window.fuelBody(JSON.stringify(bodyDay(k, more)));
    assert.ok(app.screen().includes(`<div class="loadbar" style="--load:var(--load-sunny);--load-pale:var(--load-sunny-pale);--shown:var(--${shown})" aria-hidden="true"><i class="sofar"`), JSON.stringify(more));
  }
  assert.doesNotMatch(app.screen(), /class="aim"/, 'no aim marks with no aim');
});

test('a tap on the ATP circle or its row opens what made it, today’s Load range and tonight’s bedtime', async () => {
  const { app } = await openBody();
  await app.tap('readyOpen');
  const seen = words(app.screen());
  assert.match(seen, /ATP This morning Go 9 above your usual of 63\./);
  assert.match(seen, /last night your usual normal range/);
  assert.match(seen, /What made this morning’s 72 last night/);
  assert.match(seen, /Heart rate variability 62 ms \+7 30 90 \. Open Heart rate variability Resting heart rate 51 bpm \+2 70 40 \. Open Resting heart rate Sleep 84 \+1 40 100 \. Open Sleep Breathing rate 14\.1 a minute 0 11 17 \. Open Breathing rate/);
  assert.match(seen, /How ATP is worked out ATP is how recovered your body is today, 0 to 100, named after the fuel cells run on\. The chips beside each reading are points against a usual night, which scores 68\. ATP’s usual leans to recent nights, so it can differ from the usual on Today\./);
  assert.doesNotMatch(seen, /Apple’s value for the day/);
  assert.match(seen, /Today Aim for Load 11\.5 to 14\.5 0 12\.6 so far 21 You are inside the range\. Tonight /);
  assert.doesNotMatch(app.screen(), /class="chip lime">Go/, 'Tor says the band, and no sticker does');
  assert.match(seen, /Tonight Asleep by 10:50 PM For 7:55 of sleep\. How ATP/);
  assert.match(app.screen(), /aria-label="62 ms last night, usual 58 ms, normal range 51 ms to 66 ms"/);
  // Resting heart rate runs from 70 to 40, so lower is further right: 51 sits at 19 of the 30 steps.
  assert.match(app.screen(), /left:calc\(63\.3% - 6px\)/);

  const k = app.run('today()');
  const load = more => { app.context.window.fuelBody(JSON.stringify(bodyDay(k, more))); return words(app.screen()); };
  const daily = list => list.map(x => (x.id === 'resting' ? { ...x, daily: true } : x));
  assert.match(load({ parts: daily(bodyDay(k).parts) }), /resting heart rate is Apple’s value for the day\. It can still change today\./);
  assert.match(load({ load: 2 }), /You are under the range so far\./);
  assert.match(load({ load: 15 }), /You are over the range, so take the rest of the day easy\./);
  assert.match(load({ load: 9.1, band: 'Rest', loadFrom: 0, loadTo: 9 }), /Aim for Load under 9 .* You are over the range/);
  // 12.6 of 21 is 60%, and the aim runs from 11.5 to 14.5.
  load({});
  assert.match(app.screen(), /class="sofar" style="width:60%"><\/i><i class="aim" style="left:54\.8%;width:14\.2%"/);
  // Sets with no time around them have no Load of their own.
  const untimed = load({ workouts: [{ name: 'Sets in mTOR', sets: 10, fuel: true }] });
  assert.doesNotMatch(untimed, /NaN/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
  assert.match(words(app.screen()), /Sets in mTOR 10 sets – Load/);
});

test('the page draws Load on the scale the app works it out on', () => {
  const { top } = JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json')).load;
  assert.equal(openApp().run('LOAD_TOP'), top);
});

test('a bar on ATP never starts below zero', async () => {
  const { app, k } = await openBody();
  const day = bodyDay(k);
  Object.assign(day.parts[0], { value: 22, usual: 20, low: 16, high: 24 });
  app.context.window.fuelBody(JSON.stringify(day));
  await app.tap('readyOpen');
  const seen = words(app.screen());
  assert.match(seen, /Heart rate variability 22 ms \+7 0 50 \. Open Heart rate variability Resting/);
  // the usual sits where 20 is on a scale from 0 to 50
  assert.match(app.screen(), /class="mk below" style="left:calc\(40% - 6px\)"/);
});

test('under 7 nights ATP says it is learning your usual', async () => {
  const { app } = await openBody(learningDay);
  const seen = words(app.screen());
  assert.match(seen, /Learning your usual\. ATP needs 7 nights. 4 are in\./);
  // no row has a usual: the line under the heading says it, and no row has a chip
  assert.match(seen, /Health today Edit No usual yet\. Heart rate variability ms 62 ms \. Open Heart rate variability/);
  assert.doesNotMatch(app.screen().split('class="card hrows">')[1].split('Last 7 days')[0], /class="chip/);
  await app.tap('readyOpen');
  const open = words(app.screen());
  assert.match(open, /Learning your usual ATP needs 7 nights\. 4 are in\./);
  assert.match(open, /No Load yet|Load 12\.6/);
  assert.doesNotMatch(open, /normal range|points against|Aim for/);
});

// docs/today-health.md, "The readings": Today says "nothing yet" once
const healthPart = app => words((app.screen().match(/<div class="tcells">[\s\S]*?(?=<div class="card tlinks">)/) || [''])[0]);
const chips = app => [...app.screen().matchAll(/<button class="row hread"[\s\S]*?<\/button>/g)].map(m => (m[0].match(/<span class="chip[^>]*>([\s\S]*?)<\/span><svg/) || [])[1]);

test('a day that could not be worked out has no health rows, and says nothing about Apple Health', async () => {
  const { app, k } = await openBody();
  app.context.window.fuelBody(JSON.stringify({ ok: false, k }));
  const seen = words(app.screen());
  assert.match(seen, /Today could not be worked out\. Unlock the phone, then try again\. Try again .*Last 7 days$/);
  assert.doesNotMatch(seen, /Health today|Edit|No readings|No usual|Heart rate variability/);
});

test('a day with readings but none in the chosen rows keeps the rows and Edit', async () => {
  const { app, k } = await openBody();
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { numbers: bodyDay(k).numbers.map(({ id }) => ({ id })) })));
  assert.match(healthPart(app), /^Health today, against usual Edit Heart rate variability –– \./);
  assert.equal(chips(app).length, 6);
  assert.doesNotMatch(app.screen(), /No readings from Apple Health|No usual yet/);
});

test('with one row that has a usual, the others keep their chip', async () => {
  const { app, k } = await openBody();
  const numbers = bodyDay(k).numbers.map(n => n.id === 'hrv' ? n : { id: n.id, value: n.value });
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { numbers })));
  assert.match(healthPart(app), /^Health today, against usual Edit Heart rate variability/);
  const [first, ...rest] = chips(app);
  assert.match(first, /4 above usual/);
  assert.deepEqual(rest, Array(5).fill('No usual yet'));
  // a row with no number has no say: with no usual among those that have one, it is said once
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { numbers: numbers.map(n => n.id === 'hrv' ? { id: 'hrv' } : n) })));
  assert.match(healthPart(app), /^Health today Edit No usual yet\. Heart rate variability –– \./);
  assert.deepEqual(chips(app), Array(6).fill(undefined));
});

test('a weigh-in in a chosen row keeps the rows on a day with no readings from the watch', async () => {
  const { app, k } = await openBody();
  app.run("setBodyRows(['hrv','weight'])");
  const numbers = [{ id: 'hrv' }, { id: 'weight', value: 81.6, usual: 82 }];
  app.context.window.fuelBody(JSON.stringify({ ...emptyDay(k), numbers }));
  assert.match(healthPart(app), /^Health today, against usual Edit Heart rate variability –– .*Weight/);
  assert.doesNotMatch(app.screen(), /No readings from Apple Health/);
});

// docs/today-health.md, "The live number on Today", and docs/today-pages.md, "ATP: this morning and right now".
// The made-up day is Tuesday, Jan 15, 2030, at 2:10 PM.
const local = (day, hour, minute) => new Date(2030, 0, day, hour, minute).getTime();
const TUE = '2030-01-15';
// Today, opened at `clock`, with the app's answer for it, and ATP opened from it.
const atpPage = async (more = {}, { clock = TUE + 'T14:10:00', day = bodyDay, open = true } = {}) => {
  const { app, phone } = made();
  setClock(app, clock);
  await app.tap('tab', { t: 'today' });
  const k = app.run('today()');
  const answer = extra => app.context.window.fuelBody(JSON.stringify(day(k, { week: atpDays(k), ...more, ...extra })));
  answer();
  if (open) await app.tap('readyOpen');
  return { app, phone, k, answer };
};
const liveCardOf = app => { const found = app.screen().match(/<div class="card bcard livecard">[\s\S]*?(?=<div class="card bcard (?:weekcard|whycard)">)/); return found ? words(found[0]) : null; };
const madeAt = (hour, minute, shown, more) => ({ liveNow: liveNow(TUE, local(15, hour, minute), shown, more) });
const morningLine = app => { const found = app.screen().match(/<p class="mornrow">[\s\S]*?<\/p>/); return found ? words(found[0]) : null; };
const bigTor = app => app.screen().match(/<svg class="tor atp"[^>]*viewBox[\s\S]*?<\/svg>/)[0];
const torLook = app => {
  const tor = bigTor(app), look = name => (tor.match(new RegExp(` data-${name}="([\\w-]+)"`)) || [])[1];
  return [tor.match(/<text[^>]*>([^<]*)<\/text>/)[1], torFill(tor), look('eyes'), look('arms'), (tor.match(/class="spark"/g) || []).length];
};
const atpLabel = app => app.screen().match(/data-a="readyOpen" aria-label="([^"]*)"/)[1];
const todayAt = (more, options) => atpPage(more, { ...options, open: false });

test('with a live number Tor on Today shows it in its range, and the morning number has a line of its own', async () => {
  const { app } = await todayAt({ load: 4.2, ...madeAt(14, 5, 64) });
  assert.deepEqual(torLook(app), ['64', 'lime', 'open', 'go', 0]);
  assert.equal(morningLine(app), 'This morning 72');
  assert.match(app.screen(), /<i class="mdot at-go" aria-hidden="true">/);
  assert.equal(atpLabel(app), 'ATP 64 now, Steady, this morning 72, Go, heart rate variability level over 7 nights. Open ATP');
  assert.doesNotMatch(words(app.screen()), /No ATP|mTOR’s own/);
  assert.equal(app.screen().match(/<svg class="tor atp"/g).length, 1, 'one Tor with a score');
});

// The four ranges, at their edges. The word is the app's, so the page has no cut-off of its own.
test('Tor has the live number’s four ranges, and happy eyes inside the aim in the lime two only', async () => {
  const look = async (shown, more) => torLook((await todayAt({ load: 4.2, ...madeAt(14, 5, shown), ...more })).app);
  assert.deepEqual(await look(100), ['100', 'lime', 'open', 'go', 2]);
  assert.deepEqual(await look(75), ['75', 'lime', 'open', 'go', 2]);
  assert.deepEqual(await look(74), ['74', 'lime', 'open', 'go', 0]);
  assert.deepEqual(await look(45), ['45', 'lime', 'open', 'go', 0]);
  assert.deepEqual(await look(44), ['44', 'lime-pale/lime', 'half', 'ease', 0]);
  assert.deepEqual(await look(15), ['15', 'lime-pale/lime', 'half', 'ease', 0]);
  assert.deepEqual(await look(14), ['14', 'red', 'down', 'rest', 0]);
  assert.deepEqual(await look(0), ['0', 'red', 'down', 'rest', 0]);
  const inside = { load: 12.6 };
  assert.deepEqual(await look(80, inside), ['80', 'lime', 'happy', 'go', 2]);
  assert.deepEqual(await look(52, inside), ['52', 'lime', 'happy', 'go', 0]);
  assert.deepEqual(await look(39, inside), ['39', 'lime-pale/lime', 'half', 'ease', 0]);
  assert.deepEqual(await look(9, inside), ['9', 'red', 'down', 'rest', 0]);
  // also after a Rest morning: the eyes go by the live number's range
  assert.deepEqual(await look(52, { load: 4.2, ready: 31, band: 'Rest', loadFrom: 0, loadTo: 10.5 }), ['52', 'lime', 'happy', 'go', 0]);
});

test('in another colour than the morning the line says which number sets the aim, and the aim and button stay its own', async () => {
  const rest = { ready: 31, band: 'Rest', loadFrom: 0, loadTo: 10.5 };
  const { app } = await todayAt({ ...rest, ...madeAt(14, 5, 52) }, {});
  assert.equal(morningLine(app), 'This morning 31, which sets the aim');
  assert.match(app.screen(), /class="mdot at-rest"/);
  assert.match(words(app.screen()), /aim 0–10\.5/);
  addProgramTo(app);
  app.run('render()');
  assert.match(app.screen(), /<button class="btn full" [^>]*>Start /, 'plain after a Rest morning, also under a lime Tor');
  // Charged and Steady have the level of Go, so after a Go morning nothing is added
  assert.equal(morningLine((await todayAt(madeAt(14, 5, 90))).app), 'This morning 72');
  assert.equal(morningLine((await todayAt(madeAt(14, 5, 39))).app), 'This morning 72, which sets the aim');
});

// docs/three-cells.md, "A medium cell": Go and Ease off are both lime, so the page goes by the level.
test('which sets the aim shows when Steady follows an Ease off morning and when Low follows a Go morning', async () => {
  const ease = { ready: 48, band: 'Ease off', loadFrom: 8.5, loadTo: 11.5 };
  const line = async more => morningLine((await todayAt(more)).app);
  assert.equal(await line({ ...ease, ...madeAt(14, 5, 60) }), 'This morning 48, which sets the aim', 'Steady after Ease off');
  assert.equal(await line({ ...ease, ...madeAt(14, 5, 90) }), 'This morning 48, which sets the aim', 'Charged after Ease off');
  assert.equal(await line({ ...ease, ...madeAt(14, 5, 30) }), 'This morning 48', 'Low after Ease off is the same level');
  assert.equal(await line(madeAt(14, 5, 30)), 'This morning 72, which sets the aim', 'Low after Go');
});

test('a live number in Low inside the Load aim keeps the medium face, and an Ease off morning there has happy eyes', async () => {
  const look = async more => torLook((await todayAt({ load: 12.6, ...more })).app);
  assert.deepEqual(await look(madeAt(14, 5, 30)), ['30', 'lime-pale/lime', 'half', 'ease', 0]);
  assert.deepEqual(await look({ ready: 48, band: 'Ease off' }), ['48', 'lime-pale/lime', 'happy', 'ease', 0]);
});

test('the dot beside This morning is half on a medium morning and full lime on a good one', async () => {
  const dot = async more => (await todayAt({ ...more, ...madeAt(14, 5, 90) })).app.screen().match(/<i class="(mdot [\w-]+)"/)[1];
  assert.equal(await dot({ ready: 48, band: 'Ease off' }), 'mdot at-ease');
  assert.equal(await dot({}), 'mdot at-go');
  const css = read('page/today.css');
  assert.match(css, /\.mdot\.at-ease\{background:linear-gradient\(var\(--white\) 50%,var\(--lime\) 50%\);border-color:var\(--ink\)\}/);
  assert.match(css, /\.mdot\.at-go\{background:var\(--lime\)\}/);
});

test('a melted Tor holds his number, also three figures, with his eyes over it, and an old or empty one stays round', async () => {
  const app = openApp();
  const body = d => d.match(/-?[\d.]+ -?[\d.]+/g).map(p => p.split(' ').map(Number));
  const inside = (x, y, points) => points.reduce((within, a, i) => {
    const b = points[(i + 1) % points.length];
    return (a[1] > y) !== (b[1] > y) && x < a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) ? !within : within;
  }, false);
  const drawn = (n, more = '') => app.run(`torShapes(${JSON.stringify(n)},'red','down',{at:'rest'${more}})`);
  for (const n of ['0', '31', '100']) {
    const svg = drawn(n), [, y, size] = svg.match(/<text x="28" y="(\d+)" text-anchor="middle" font-size="([\d.]+)"/);
    assert.deepEqual([+y, +size], [47, n.length > 2 ? 16 : 20], n);
    const blob = body(svg.match(/class="blob" d="([^"]+)"/)[1]), half = n.length * 0.65 * size / 2;
    for (const x of [28 - half, 28 + half]) for (const at of [y - 0.72 * size, +y]) assert.ok(inside(x, at, blob), `${n}: ${x}, ${at}`);
    assert.ok(y - 0.72 * size > 26.9 + 1, `${n}: clear of the lines under his eyes`);
  }
  // 108% as wide and 78% as high as the round one, on the same foot
  const size = points => [0, 1].map(i => Math.max(...points.map(p => p[i])) - Math.min(...points.map(p => p[i])));
  const [round, low] = [body(app.run('TOR_BODY')), body(app.run('TOR_MELTED'))];
  assert.ok(Math.abs(size(low)[0] / size(round)[0] - 1.08) < 0.001 && Math.abs(size(low)[1] / size(round)[1] - 0.78) < 0.001);
  // an old score and none keep the round body and shut eyes, on Rest too
  const rest = { ready: 30, band: 'Rest' };
  for (const more of [{ ...rest, ...madeAt(9, 40, 9) }, { ready: undefined, band: undefined, why: 'noSleep' }]) {
    const tor = bigTor((await todayAt(more)).app);
    assert.match(tor, /data-eyes="shut"/);
    assert.equal(tor.match(/class="blob" d="([^"]+)"/)[1], app.run('TOR_BODY'));
    assert.match(tor, /<text x="28" y="40"/);
  }
});

test('an hour old, Tor keeps the number and loses his colour, and the line says when it was', async () => {
  for (const [card, body, edge] of [['night', 'cell-dim', 'cell-dim-line'], ['soft', 'white', 'ink']]) {
    const { app } = await todayAt(madeAt(9, 40, 64));
    app.run(`S.settings.cardColour='${card}';render()`);
    assert.deepEqual(torLook(app), ['64', body, 'shut', undefined, 0], card);
    assert.match(bigTor(app), new RegExp(`class="blob"[^>]*stroke:var\\(--${edge}\\)`), card);
    assert.doesNotMatch(bigTor(app), /class="arms"|stroke-dasharray/, card);
    assert.equal(morningLine(app), 'From 9:40 AM. This morning 72');
    assert.equal(atpLabel(app), 'ATP was 64 at 9:40 AM, this morning 72, Go. Open ATP');
  }
  assert.equal(morningLine((await todayAt(madeAt(13, 11, 64))).app), 'This morning 72', '59 minutes old is under an hour');
  assert.equal(morningLine((await todayAt(madeAt(13, 10, 64))).app), 'From 1:10 PM. This morning 72');
  // an old number has no colour, so the line says nothing about the aim
  assert.equal(morningLine((await todayAt(madeAt(9, 40, 9))).app), 'From 9:40 AM. This morning 72');
});

test('with none yet today Tor goes by the morning band, as on any morning', async () => {
  const none = [
    {}, // the app has none
    { liveNow: liveNow('2030-01-14', local(14, 21, 20)) }, // one of another day
    { liveNow: { day: TUE, at: local(15, 14, 5) } }, // and one without its number
    { liveNow: liveNow(TUE, local(15, 14, 5), 64, { band: undefined }) },
    { live: { at: local(15, 14, 5), day: TUE, value: 40, band: 'Low' } }, // the watch's record alone is not drawn
  ];
  for (const more of none) {
    const { app } = await todayAt({ ready: 48, band: 'Ease off', loadFrom: 8.5, loadTo: 11.5, ...more });
    assert.deepEqual(torLook(app), ['48', 'lime-pale/lime', 'half', 'ease', 0]);
    assert.equal(morningLine(app), null);
    assert.equal(atpLabel(app), 'ATP 48 percent, Ease off, heart rate variability level over 7 nights. Open ATP');
  }
});

test('with no morning ATP, and on a day before today, there is no live number', async () => {
  const { app } = await todayAt({ ready: undefined, band: undefined, why: 'noSleep', ...madeAt(14, 5, 64) });
  assert.equal(morningLine(app), null);
  assert.match(words(app.screen()), /No ATP today\./);
  assert.match(bigTor(app), />--<\/text>/);
  const past = await todayAt(madeAt(14, 5, 64));
  await past.app.tap('bodyStep', { n: '-1' });
  const before = past.app.run('bodyKey()');
  past.app.context.window.fuelBody(JSON.stringify(bodyDay(before, { ready: 77, liveNow: liveNow(before, local(14, 14, 5)) })));
  assert.deepEqual(torLook(past.app).slice(0, 2), ['77', 'lime']);
  assert.equal(morningLine(past.app), null);
  // while the last scores are those of a day before, a live number is not set beside them
  const last = await todayAt({ updating: true, of: '2030-01-14', at: local(14, 22, 0), ...madeAt(14, 5, 64) });
  assert.equal(morningLine(last.app), null);
  assert.deepEqual(torLook(last.app).slice(0, 2), ['72', 'lime']);
});

test('a number that turns old while Today is open is drawn again, and so is ATP opened', async () => {
  const { app } = await todayAt(madeAt(14, 0, 64));
  app.run('liveTick()');
  assert.equal(morningLine(app), 'This morning 72');
  setClock(app, TUE + 'T15:00:00');
  app.run('liveTick()');
  assert.equal(morningLine(app), 'From 2:00 PM. This morning 72');
  const open = await atpPage(madeAt(14, 0, 64));
  setClock(open.app, TUE + 'T15:00:00');
  open.app.run('liveTick()');
  assert.match(words(open.app.screen()), /It was 64 at 2:00 PM\./);
});

test('ATP opened with a live number: Tor is it, then what moves it, then the morning and what made it', async () => {
  const { app } = await atpPage({ load: 4.2, ...madeAt(14, 5, 64) });
  assert.deepEqual(torLook(app), ['64', 'lime', 'open', 'go', 0]);
  assert.match(bigTor(app), /aria-label="ATP 64"/);
  const page = words(app.screen());
  assert.match(page, /^Tue, Jan 15 ATP Right now Steady As of 2:05 PM\. mTOR’s own estimate\. What moves it /);
  assert.equal(liveCardOf(app), 'What moves it Activity. Today’s Load Lowering Vitals. Readings by night and day Neutral'
    + ' Sleep. Last night and the week Raising It is below this morning’s 72, and Activity is lowering it.');
  const card = app.screen().match(/<div class="card bcard livecard">[\s\S]*?(?=<div class="card bcard whycard">)/)[0];
  assert.deepEqual([...card.matchAll(/<span class="chip ?(\w*)">(?:<svg[\s\S]*?d="M1 (\d)[\s\S]*?<\/svg>)?(\w+)/g)].map(m => [m[3], m[1], m[2]]),
    [['Lowering', 'sun', '1'], ['Neutral', '', undefined], ['Raising', 'lime', '9']], 'the arrows point the way of the mark');
  assert.match(page, /This morning 72, Go 9 above your usual of 63\. It sets today’s aim and does not move\. Heart rate variability over 7 nights: level\. What made it /);
  const places = ['Right now', 'What moves it', 'This morning', 'What made it', 'Last 7 days', 'Today Aim for Load', 'Tonight Asleep by', 'How ATP is worked out'].map(text => page.indexOf(text));
  assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), String(places));
  assert.doesNotMatch(page, /What made this|From your watch|can show here/);
  assert.equal(app.screen().match(/class="tor atp"[^>]*viewBox/g).length, 1, 'the big Tor is on the screen once');
  // with no aim the sentence says only that it does not move
  assert.match(words((await atpPage({ loadFrom: undefined, loadTo: undefined, ...madeAt(14, 5, 64) })).app.screen()), /of 63\. It does not move\./);
});

test('after another colour than now, ATP opened says whose the Load aim is', async () => {
  const ease = { ready: 48, band: 'Ease off', loadFrom: 8.5, loadTo: 11.5 };
  const page = async more => words((await atpPage({ ...ease, ...more })).app.screen());
  assert.match(await page(madeAt(14, 5, 78)), /Today The morning’s aim is Load 8\.5 to 11\.5 /);
  assert.match(await page(madeAt(14, 5, 39)), /Today Aim for Load 8\.5 to 11\.5 /);
  assert.match(await page(madeAt(9, 40, 78)), /Today Aim for Load 8\.5 to 11\.5 /, 'an old number has no colour');
  assert.match(await page({}), /Today Aim for Load 8\.5 to 11\.5 /);
});

test('ATP opened on an old number says so, and leaves out what moves it', async () => {
  const { app } = await atpPage(madeAt(9, 40, 64));
  assert.deepEqual(torLook(app), ['64', 'cell-dim', 'shut', undefined, 0]);
  const page = words(app.screen());
  assert.match(page, /Earlier today It was 64 at 9:40 AM\. mTOR has no newer readings from Apple Health yet\. This morning 72, Go/);
  assert.equal(liveCardOf(app), null);
  assert.doesNotMatch(page, /What moves it|Right now|Activity\./);
});

test('a new live number that arrives while ATP is open is drawn', async () => {
  const { app, answer } = await atpPage(madeAt(9, 40, 64));
  answer(madeAt(14, 9, 81));
  assert.match(words(app.screen()), /Right now Charged As of 2:09 PM\./);
});

test('with none yet today ATP opened keeps the morning’s page and one card says so', async () => {
  const { app } = await atpPage();
  assert.equal(liveCardOf(app), 'Right now No live number yet. mTOR works it out from today’s readings in Apple Health.');
  const page = words(app.screen());
  const places = ['This morning', '9 above your usual', 'No live number yet', 'Last 7 days', 'What made this morning’s 72', 'Today Aim for Load'].map(text => page.indexOf(text));
  assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), String(places));
  assert.deepEqual(torLook(app).slice(0, 2), ['72', 'lime']);
});

test('a day with no morning ATP has no live number and no bars, and keeps the days before, Load and bedtime', async () => {
  const none = k => ({ ready: undefined, band: undefined, why: 'noSleep', week: atpDays(k, [58, 66, 44, 31, 64, 77, null], 'No ATP today. The six days before are below.') });
  const { app } = await atpPage({}, { day: (k, more) => bodyDay(k, { ...more, ...none(k), ...madeAt(14, 0, 64) }) });
  assert.equal(liveCardOf(app), 'Right now No live number today. It starts from this morning’s ATP, and today has none.');
  const page = words(app.screen());
  assert.match(page, /No ATP today: no sleep was recorded last night\./);
  assert.match(page, /Last 7 days No ATP today\. The six days before are below\./);
  assert.match(page, /Today Aim for Load|Today Load 12\.6/);
  assert.match(page, /Tonight Asleep by 10:50 PM/);
  assert.doesNotMatch(page, /What made|This morning|Open Heart rate variability/);
});

test('under 7 nights ATP opened is learning your usual, keeps its bars and has no live number', async () => {
  const { app } = await atpPage(madeAt(14, 0, 64), { day: (k, more) => learningDay(k) && { ...learningDay(k), ...more } });
  const page = words(app.screen());
  assert.match(page, /Learning your usual ATP needs 7 nights\. 4 are in\./);
  assert.match(liveCardOf(app), /No live number today\./);
  assert.match(page, /What made it .* Open Heart rate variability/);
});

test('a day before today has no live card, and its 7 days end on it', async () => {
  const { app, k } = await atpPage(madeAt(14, 0, 64), { open: false });
  await app.tap('bodyStep', { n: '-1' });
  const before = app.run('bodyKey()');
  app.context.window.fuelBody(JSON.stringify(bodyDay(before, { week: atpDays(before), liveNow: liveNow(k, local(15, 14, 0)) })));
  await app.tap('readyOpen');
  assert.equal(liveCardOf(app), null);
  const page = words(app.screen());
  assert.match(page, /That morning Go .* 7 days to Mon, Jan 14 /);
  assert.match(page, /What made that morning’s 72/);
  assert.doesNotMatch(page, /Right now|Earlier today|Last 7 days|Tonight/);
});

test('one sentence sets the live number against the morning one, naming the parts that push its way', async () => {
  const why = async (ready, shown, more = {}, day = {}) => {
    const { app } = await atpPage({ ready, ...day, ...madeAt(14, 0, shown, more) });
    return liveCardOf(app).match(/Sleep\. Last night and the week (?:Raising|Lowering|Neutral|Not known) (.*)/)[1];
  };
  assert.equal(await why(40, 70, { activity: 'Neutral', sleep: 'Raising' }), 'It is above this morning’s 40, and Sleep is raising it.');
  assert.equal(await why(90, 30, { activity: 'Lowering', vitals: 'Lowering', sleep: 'Lowering' }), 'It is below this morning’s 90, and Activity, Vitals and Sleep are lowering it.');
  assert.match(await why(90, 70, { activity: 'Neutral', vitals: 'Neutral', sleep: 'Neutral' }), /^It is worked out by itself from these three parts, not from this morning’s 90\./);
  assert.equal(await why(72, 72), 'It is the same as this morning’s 72.');
  assert.match(await why(40, 30, { activity: 'Raising', vitals: undefined, sleep: 'Neutral' }), /^It is worked out by itself/, 'a part that pushes the other way is not named');
  const { app } = await atpPage(madeAt(14, 0, 64, { vitals: undefined }));
  assert.match(liveCardOf(app), /Vitals\. Readings by night and day Not known/);
});

test('the last 7 days have a Tor a day in its band, two dashes for a day with none, and the title of the app', async () => {
  const { app, k } = await atpPage({}, { day: (k, more) => bodyDay(k, { ...more, week: atpDays(k, [58, 66, 44, 31, null, 77, 72]) }) });
  const card = app.screen().match(/<div class="card bcard weekcard">[\s\S]*?(?=<div class="card bcard whycard">)/)[0];
  assert.deepEqual([...card.matchAll(/<g class="tor atp" data-band="(\w*)"/g)].map(m => m[1]), ['go', 'go', 'ease', 'rest', 'go', 'go']);
  // each Tor is painted at that level, and at 26 wide has no arms
  assert.deepEqual(card.split('<g class="tor atp"').slice(1).map(torFill), ['lime', 'lime', 'lime-pale/lime', 'red', 'lime', 'lime']);
  assert.doesNotMatch(card, /class="arms"/);
  assert.match(words(card), /Last 7 days ATP dipped after two hard days and was back by Tuesday\./);
  assert.match(card, />––<\/text><text[^>]*>S 13</);
  assert.equal(card.match(/<polyline/g).length, 2, 'the day with none breaks the line');
  assert.match(card, /aria-label="Wed, Jan 9: ATP 58, go\.[^"]*Sun, Jan 13: no ATP\./);
  assert.match(card, /<button class="row" data-a="bodyWeekOpen"><span class="nm">Week, month and 6 months<\/span><svg class="chev"/);
});

test('the row under the last 7 days opens the week view, which goes back to ATP and then to Today', async () => {
  const { app, phone, k } = await atpPage();
  await app.tap('bodyWeekOpen');
  assert.equal(phone.spans.at(-1), 'week');
  app.context.window.fuelBodyWeek(JSON.stringify(bodyWeek(k)));
  assert.match(app.screen(), /data-a="bodyWeekClose" data-back aria-label="Back to ATP"/);
  await app.tap('bodyWeekClose');
  assert.match(app.screen(), /data-a="readyClose" data-back aria-label="Back to Today"/);
  await app.tap('readyClose');
  assert.match(app.screen(), /class="cell"/);
  await app.tap('bodyWeekOpen');
  assert.match(app.screen(), /data-a="bodyWeekClose" data-back aria-label="Back to Today"/, 'from Today it goes back to Today');
});

test('each of the four bars opens its reading’s page, Sleep opens Sleep, and back comes to ATP', async () => {
  const { app, phone } = await atpPage(madeAt(14, 0));
  assert.deepEqual([...app.screen().matchAll(/<button class="why" data-a="cardLink" data-id="(\w+)"/g)].map(m => m[1]), ['hrv', 'resting', 'sleep', 'breathing']);
  for (const [id, title] of [['hrv', 'Heart rate variability'], ['resting', 'Resting heart rate'], ['sleep', 'Sleep'], ['breathing', 'Breathing rate']]) {
    phone.readings.length = 0;
    await app.tap('cardLink', { id });
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], title);
    assert.match(app.screen(), /data-a="cardClose" data-back aria-label="Back to ATP"/);
    assert.deepEqual(phone.readings, id === 'sleep' ? [] : [`${id} ${app.run('today()')}`], 'a reading’s page asks for its days');
    await app.tap('cardClose');
    assert.equal(app.screen().match(/<h1>([^<]*)<\/h1>/)[1], 'ATP');
  }
  // from a reading's page to ATP, on to a bar, and back through each to Today
  await app.tap('readyClose');
  await app.tap('cardOpen', { id: 'hrv' });
  app.context.window.fuelBodyReading(JSON.stringify(bodyReading(app.run('today()'), 'hrv', bodyDay(app.run('today()')))));
  await app.tap('cardReady');
  await app.tap('cardLink', { id: 'sleep' });
  await app.tap('cardClose');
  assert.match(app.screen(), /aria-label="Back to Heart rate variability"/);
  await app.tap('readyClose');
  await app.tap('cardClose');
  assert.match(app.screen(), /class="cell"/);
});

test('coming back to mTOR draws an old number as old and asks the app again', async () => {
  const { app, phone, k } = await atpPage(madeAt(14, 0, 64));
  setClock(app, TUE + 'T15:05:00');
  phone.asked.length = 0;
  app.context.document.hidden = false;
  app.fire('visibilitychange');
  assert.match(words(app.screen()), /It was 64 at 2:00 PM\./);
  assert.ok(phone.asked.includes(k), 'a newer number may have come in meanwhile');
});

test('new readings on the phone bring Today up to date, and nothing of it is saved in the data', async () => {
  const { app, phone, k } = await openBody();
  app.context.window.fuelScoresChanged();
  assert.deepEqual(phone.asked, [k, k]);
  app.run('save()');
  assert.doesNotMatch(app.localStorage.getItem('fuel.v1'), /"sleep"|"ready"|bodyDays/);
});

test('a workout from the watch brings new scores to the open screen, once it is saved', async () => {
  const watch = phoneInbox(), health = bodyPhone(), storage = bodyStorage();
  // what each ask found saved: the app works Load out from the file, not from the page
  const saved = [], lifted = () => JSON.parse(storage.getItem('fuel.v1')).training?.blocks['made-up-a'].times['0|0'] ? 'with the workout' : 'without it';
  health.body = k => { health.asked.push(k); saved.push(lifted()); };
  health.bodyWeek = s => { health.spans.push(s); saved.push(lifted()); };
  const app = openApp(storage, undefined, undefined, watch, health);
  await loadProgram(app, PROGRAM_A);
  const workout = (id, day) => entryOf(id, '2030-01-01', '12:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day },
    start: tapTime('2030-01-01', '11:00'), end: tapTime('2030-01-01', '12:00') });
  const after = entry => {
    health.asked.length = health.spans.length = saved.length = 0;
    arrive(app, watch, entry);
    return [health.asked.length, [...health.spans], [...saved]];
  };

  await app.tap('tab', { t: 'today' });
  assert.deepEqual(after(workout('w1', 0)), [1, [], ['with the workout']]);
  assert.deepEqual(after(workout('w1', 0)), [0, [], []], 'the same entry again changes nothing');
  await app.tap('bodyWeekOpen');
  assert.deepEqual(after(workout('w2', 1)), [1, ['week'], ['with the workout', 'with the workout']]);
  await app.tap('tab', { t: 'progress' });
  assert.deepEqual(after(workout('w3', 2)), [0, ['half'], ['with the workout']]);
  await app.tap('pgOpen', { p: 'score' });
  assert.deepEqual(after(workout('w4', 3)), [0, ['month'], ['with the workout']]);
  await app.tap('tab', { t: 'foods' });
  assert.deepEqual(after(meal('m1', '2030-01-01')), [0, [], []], 'no score is on Foods');
});

test('a watch workout saved only by Try again brings new scores then', async () => {
  const watch = phoneInbox(), health = bodyPhone(), storage = bodyStorage();
  const saved = [], lifted = () => JSON.parse(storage.getItem('fuel.v1')).training?.blocks['made-up-a'].times['0|0'] ? 'with the workout' : 'without it';
  health.body = k => { health.asked.push(k); saved.push(lifted()); };
  const app = openApp(storage, undefined, undefined, watch, health);
  await loadProgram(app, PROGRAM_A);
  await app.tap('tab', { t: 'today' });
  health.asked.length = saved.length = 0;

  const free = fillUp(storage);
  arrive(app, watch, entryOf('w1', '2030-01-01', '12:00', 'workout', { key: { block: 'made-up-a', cycle: 0, day: 0 },
    start: tapTime('2030-01-01', '11:00'), end: tapTime('2030-01-01', '12:00') }));
  assert.match(app.bar(), /Not saved/);
  await app.tap('retry');
  assert.deepEqual(saved, [], 'no save has worked, so there is nothing new to read');
  free();
  await app.tap('retry');
  assert.deepEqual(saved, ['with the workout']);
});

// This reads what BodyRuns.swift does with a wake for new steps or sleep. BodyRunsTests.swift runs it, also on a locked
// phone, and ReadTurnsTests.swift runs what happens to a read already under way.
test('the iPhone app reads new steps and sleep also while it is in front', () => {
  const woken = read('apple/FuelCore/Sources/FuelCore/BodyRuns.swift').match(/private func woken\([\s\S]*?\n    \}\n/)[0];
  assert.doesNotMatch(woken, /applicationState/, 'in front or behind, it reads');
  assert.match(woken, /guard phone\.isUnlocked else \{[^}]*owed = true/, 'a locked phone owes the read');
  assert.match(woken, /update\(newReadings: true, done: done\)/);
});

async function openWeek(week = bodyWeek) {
  const opened = await openBody();
  await opened.app.tap('bodyWeekOpen');
  opened.answer = reply => { opened.app.context.window.fuelBodyWeek(JSON.stringify(reply)); return words(opened.app.screen()); };
  opened.seen = opened.answer(week(opened.k));
  return opened;
}

test('the week view opens from Today with its title, each value, Lift and today in bold', async () => {
  const { app, phone, k, seen } = await openWeek();
  assert.deepEqual(phone.spans, ['week']);
  assert.match(seen, /Last 7 days Week Month 6 months Fig\. 4 Load and ATP ATP dipped after two hard days and was back by Tuesday\. /);
  const chart = app.screen().split('wkchart')[1].split('</svg>')[0];
  assert.match(words(chart.slice(chart.indexOf('>') + 1)), /8\.6 14\.8 16\.2 4\.6 6\.8 11\.1 12\.6 58 66 44 31 64 77 72/);
  assert.deepEqual([...chart.matchAll(/class="tor atp" data-band="(\w+)"/g)].map(m => m[1]), ['go', 'go', 'ease', 'rest', 'go', 'go', 'go']);
  assert.doesNotMatch(chart, /class="arms"/);
  assert.match(app.screen(), /<i class="round at-go"><\/i>go<\/span><span><i class="round at-ease"><\/i>ease off<\/span><span><i class="round at-rest"><\/i>rest</);
  assert.doesNotMatch(chart, /class="dot/);
  assert.equal(chart.match(/>Lift</g).length, 4);
  assert.equal(chart.match(/<polyline/g).length, 1);
  assert.match(chart, new RegExp(`class="b">[A-Z] ${+k.slice(8)}<`), 'today is bold');
  assert.match(seen, /Load go ease off rest/);
  await app.tap('bodyWeekClose');
  assert.match(app.screen(), /class="cell"/);
});

test('“ATP” is written inside its chart at the usual text size, in a week, a month and 6 months', async () => {
  const { app, k } = await openWeek();
  for (const [span, reply] of [['week', bodyWeek], ['month', bodyMonth], ['half', bodyHalf]]) {
    await app.tap('bodySpan', { s: span });
    app.context.window.fuelBodyWeek(JSON.stringify(reply(k)));
    // the baseline: a line of the usual 12 px text over it is still under the chart's top, 0
    assert.match(app.screen().split('wkchart')[1], /<text x="0\.0" y="14\.0" text-anchor="start">ATP<\/text>/, span);
  }
});

test('a week that starts near 100 keeps “ATP” above that number, and only that week', async () => {
  const { app, k, answer } = await openWeek();
  for (const [day, ready, y] of [[0, 97, '8.0'], [0, 96, '14.0'], [1, 100, '14.0']]) {
    const week = bodyWeek(k);
    week.marks[day].ready = ready;
    answer(week);
    assert.ok(app.screen().includes(`<text x="0.0" y="${y}" text-anchor="start">ATP</text>`), `day ${day + 1} at ${ready}`);
  }
});

test('a day with no ATP breaks the line, and one with no Load has no bar', async () => {
  const { app, k, answer } = await openWeek();
  const week = bodyWeek(k);
  delete week.marks[3].ready; delete week.marks[3].band; delete week.marks[5].load;
  answer(week);
  const chart = app.screen().split('wkchart')[1].split('</svg>')[0];
  assert.equal(chart.match(/<polyline/g).length, 2);
  assert.equal(chart.match(/class="tor atp"/g).length, 6);
  assert.equal(chart.match(/<rect(?![^>]* x="-10")/g).length, 6); // the Load bars: a half full Tor has squares of its own
  assert.doesNotMatch(chart, /NaN|undefined|null/);
  assert.match(chart, /no ATP · Load 4\.6/);
});

test('Month has a mark a day and 6 months a mark a week, and a late answer does not take the screen over', async () => {
  const { app, phone, k, answer } = await openWeek();
  await app.tap('bodySpan', { s: 'month' });
  assert.match(app.screen(), /Working out these days/);
  answer(bodyWeek(k));
  assert.match(app.screen(), /Working out these days/);
  assert.match(answer(bodyMonth(k)), /One mark a day\. Touch the chart for values\./);
  assert.equal(app.screen().match(/class="dot/g).length, 30);
  assert.equal(app.screen().match(/class="lifted" x/g).length, 10);
  await app.tap('bodySpan', { s: 'half' });
  assert.match(answer(bodyHalf(k)), /One mark for each 7 days, their mean\./);
  assert.equal(app.screen().match(/class="dot/g).length, 26);
  assert.deepEqual(phone.spans, ['week', 'month', 'half']);
  assert.match(answer({ ok: false, span: 'half' }), /These days could not be worked out\. Unlock the phone/);
  await app.tap('bodyWeekAsk');
  assert.equal(phone.spans.length, 4);
});

test('what helps and what hurts show the points on a chip and both day counts in words', async () => {
  const { app, k, seen, answer } = await openWeek();
  assert.match(seen, /What helps Protein target hit ATP next morning, 22 days against 8 \+9 Asleep before 11 PM ATP next morning, 19 days against 11 \+7 8,000 steps or more Sleep that night, 17 days against 13 \+4 What hurts 20 or more sets for legs ATP next morning, 6 days against 24 -11/);
  assert.match(seen, /From your last 30 days of meals, workouts, steps and nights in mTOR and Apple Health\. A line shows only with 5 days or more on each side and a gap of 4 points or more\./);
  assert.match(app.screen(), /chip lime">\+9</);
  assert.match(app.screen(), /chip sun">-11</);
  const same = structuredClone(habits);
  same.helps[2].sameAs = 'Protein target hit';
  assert.match(answer(bodyWeek(k, { habits: same })), /17 days against 13\. The same days as “Protein target hit”, so either could be the reason/);
  // The protein target was hit on 22 days, and the 8 days without it are the ones under the kcal line.
  const other = structuredClone(habits);
  Object.assign(other.hurts[2], { with: 8, without: 22, sameAs: 'Protein target hit', opposite: true });
  const opposite = answer(bodyWeek(k, { habits: other }));
  assert.match(opposite, /Under 2,200 kcal ATP next morning, 8 days against 22\. Exactly the days without “Protein target hit”, so either could be the reason/);
  assert.doesNotMatch(opposite, /The same days as/);
  assert.match(answer(bodyWeek(k, { habits: { ...habits, hurts: [] } })), /What hurts Nothing stands out yet\. From your last/);
});

test('with nothing to show it says how many more days are needed', async () => {
  const { k, answer } = await openWeek();
  const none = more => answer(bodyWeek(k, { habits: { ...habits, helps: [], hurts: [], compared: 0, ...more } }));
  const next = { id: 'steps', name: '8,000 steps or more', with: 3, without: 1 };
  assert.match(none({ next }), /Too few days to compare yet The closest is “8,000 steps or more”\. It needs at least 4 more days: 3 with it and 1 without it\. From your last/);
  assert.match(none({ next: { ...next, with: 1, without: 0 } }), /at least 1 more day: 1 with it\./);
  assert.match(none({ compared: 2, next }), /No habit moved ATP or Sleep by 4 points The next habit to compare is/);
  assert.match(none({ compared: 6 }), /No habit moved ATP or Sleep by 4 points From your last/);
});

test('new readings on the phone bring the open week view up to date', async () => {
  const { app, phone, k } = await openWeek();
  app.context.window.fuelScoresChanged();
  assert.deepEqual(phone.spans, ['week', 'week']);
  assert.deepEqual(phone.asked, [k, k], 'and the day, for the morning note');
});

test('every Body icon is the drawing in docs/body/source/gen.py', () => {
  const gen = read('docs/body/source/gen.py');
  const icons = html.match(/const BODY_ICONS=\{[\s\S]*?\n\};/)[0];
  const paths = [...icons.matchAll(/ d="([^"]+)"/g)].map(m => m[1]);
  assert.equal(icons.match(/^ \w+:/gm).length, 28);
  assert.ok(paths.length >= 20);
  const heart = gen.match(/^HEART='([^']+)'/m)[1];
  for (const d of paths) assert.ok(gen.includes(d) || d === heart, d);
  for (const [, shape] of icons.matchAll(/<(?:circle|ellipse|rect) ([^>]*?)(?: style| class)/g)) assert.ok(gen.includes(shape.replace(/ fill="none"$/, '')), shape);
});

// docs/look.md, "Health drawings": the ten of docs/design/jan01-health-icons that Sergio picked on Jan 1, 2027.
const healthDrawings = app => app.json('Object.entries(NUMS).map(([id, n]) => [id, n[1], BODY_ICONS[n[1]]])');

test('every health number has a drawing of its own, and only Tor in it is lime', () => {
  const app = openApp(), drawn = healthDrawings(app);
  assert.equal(drawn.length, 11, 'ten readings and Body age');
  assert.equal(new Set(drawn.map(d => d[2])).size, 11, 'no two numbers share one');
  for (const [id, name, art] of drawn) {
    assert.ok(art, `${id} has the drawing ${name}`);
    assert.doesNotMatch(art, /--(sun|orange|red|coral)\b/, name);
    // green is Tor: his outline, and the fists and feet at the end of his arms and legs
    const green = (art.match(/<\w+ [^>]*--lime[^>]*>/g) || []).filter(tag => !/ (rx="(2\.900|3)"|r="2\.200") /.test(tag));
    const tor = ['torclock', 'torsleep', 'torscale', 'steps', 'temp'].includes(name);
    assert.equal(green.length, tor ? 1 : 0, name);
    if (tor) assert.ok(green[0].includes(`d="${app.run('TOR_BODY')}"`), `${name} has Tor's own outline`);
    else assert.doesNotMatch(art, /--lime/, name);
  }
});

test('Tor in a health drawing is where docs/body/source/gen.py puts him', () => {
  const dir = mkdtempSync(join(tmpdir(), 'body-icons-'));
  let sheet;
  try {
    execFileSync('python3', ['-I', fileURLToPath(new URL('../docs/body/source/gen.py', import.meta.url))], { cwd: dir });
    sheet = readFileSync(join(dir, 'preview', 'Icons.html'), 'utf8');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  const app = openApp();
  const placed = healthDrawings(app).flatMap(([, , art]) => [...art.matchAll(/ d="[^"]+" transform="translate\([^"]+"/g)].map(m => m[0]));
  assert.equal(placed.length, 5);
  for (const tor of placed) assert.ok(sheet.includes(tor), tor.slice(-60));
});

test('the watch face has the same ten drawings', () => {
  assert.equal(readFileSync(readingIcons.OUT, 'utf8'), readingIcons.swift(), 'run: node apple/reading-icons.mjs');
  const ids = [...readingIcons.swift().matchAll(/^        "(\w+)": \[$/gm)].map(m => m[1]);
  assert.deepEqual(ids.sort(), openApp().json('Object.keys(NUMS).filter(id => id !== "age")').sort());
  // Each element of a drawing is a piece of it: none is passed over.
  for (const [, , art] of healthDrawings(openApp()).filter(([id]) => id !== 'age')) {
    assert.equal(readingIcons.pieces(art).length, (art.match(/<(path|circle|ellipse|rect)\b/g) || []).length);
  }
});

test('each row on Today and in the Edit list starts with its drawing, which VoiceOver skips', async () => {
  const { app } = await openBody();
  const drawing = (id, small) => app.run(`hicon(NUMS.${id}[1]${small ? ', true' : ''})`);
  assert.match(drawing('hrv'), /^<span class="hicon" aria-hidden="true"><svg viewBox="0 0 32 32">/);
  const rows = [...app.screen().matchAll(/<button class="row hread" data-a="cardOpen" data-id="(\w+)">/g)];
  assert.equal(rows.length, 6);
  for (const row of rows) assert.ok(app.screen().slice(row.index + row[0].length).startsWith(drawing(row[1]) + '<span class="nm">'), row[1]);
  await app.tap('bodyEdit');
  const listed = [...app.sheet().matchAll(/<div class="numrow[^>]*data-id="(\w+)"[^>]*>/g)];
  assert.equal(listed.length, 10);
  for (const row of listed) assert.ok(app.sheet().slice(row.index + row[0].length).startsWith(drawing(row[1], true) + '<span class="nm">'), row[1]);
});

test('the date of a measured number never breaks between the month and the day', async () => {
  const { app } = await openBody();
  const said = app.run(`reading({ id: 'vo2max', value: 47.2, usual: 46.8, diff: 0.4, measured: '2029-12-28' }).cap`);
  assert.equal(said, 'ml/kg/min on\u00a0Dec\u00a028');
});

// docs/today-health.md: the health-first design that building tasks copy.
const todayPage = read('docs/today-health.md');
const todaySection = title => todayPage.split('\n## ' + title + '\n')[1].split('\n## ')[0];

test('docs/today-health.md gives completing a day and Usual days a place on Foods, and says skipping a meal goes', () => {
  const foods = todaySection('Foods'), built = html.match(/function foodDay\(k\)\{[\s\S]*?\n\}/)[0];
  for (const row of ['Usual days', 'Mark day complete', 'Day is complete. Tap to reopen']) {
    assert.ok(built.includes(row), row);
    assert.ok(foods.includes(row), row);
  }
  assert.match(foods, /Skipping a meal is removed/);
});

test('docs/today-health.md says where the top of the muscle aim comes from', () => {
  assert.match(todaySection('Progress'), /\*\*The top of the aim\*\* is `volume\.high`/);
  assert.doesNotMatch(todayPage, /already accepts/);
});

test('docs/today-health.md keeps food eaten off Today, but for the button to Foods', () => {
  const line = todaySection('Today').split('\n').find(l => l.startsWith('No food eaten is on Today'));
  for (const words of [/no kcal eaten, no protein meters and no meal rows/, /opens Foods while protein or kcal are short/])
    assert.match(line, words);
});

test('docs/today-health.md drops each signal line of the older watch screens, and keeps the crossed-eyes Tor', () => {
  const older = screensPage.split('\n## Watch\n')[1].split('\n## ')[0];
  const signals = [...older.matchAll(/^\| [^|]+ \| ("[^|]+) \|/gm)]
    .flatMap(m => [...m[1].matchAll(/"([^"]+)"/g)].map(q => q[1])).filter(words => /signal|Switch/.test(words));
  assert.equal(signals.length, 5);
  const changes = todaySection('What this changes in the other design files');
  for (const words of signals) assert.ok(changes.includes(`"${words}"`), words);
  assert.match(changes, /crossed eyes and a plaster stays on "mTOR did not open"/);
});

test('docs/today-health.md says what Today shows with no score, and that the Show Body switch goes', () => {
  const states = todaySection('Today').split('\n### When a score is missing\n')[1].split('\n### ')[0];
  for (const state of ['Apple Health is not connected', 'The day could not be worked out', 'No readings yet today',
    'Fewer than 7 nights of readings', 'Last night is missing']) {
    const row = states.split('\n').find(l => l.startsWith('| ' + state));
    assert.equal(row?.split('|').length, 7, `${state}: message, line, button, circles and cells`);
  }
  assert.match(states, /The Show Body switch goes away/);
});

let todayPictures;
function drawTodayHealth() {
  if (todayPictures) return todayPictures;
  const dir = mkdtempSync(join(tmpdir(), 'today-health-'));
  try {
    execFileSync('python3', ['-B', fileURLToPath(new URL('../docs/today-health/source/gen.py', import.meta.url))], { cwd: dir });
    todayPictures = Object.fromEntries(['today', 'train'].map(n => [n, readFileSync(join(dir, n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return todayPictures;
}

test('the set checks in the Train picture are 44 points, the least for a thing to tap', () => {
  const { train } = drawTodayHealth();
  const checks = [...train.matchAll(/<span class="rb(?: lime)?" style="([^"]*)"/g)].map(m => m[1]);
  assert.equal(checks.length, 2);
  for (const style of checks) assert.doesNotMatch(style, /width|height/);
  assert.match(train, /\.rb\{[^}]*width:44px;height:44px/);
});

test('the Today picture’s heading keeps only food eaten off Today, as docs/today-health.md does', () => {
  const { today } = drawTodayHealth();
  assert.doesNotMatch(today, /No kcal, protein or meals/);
  assert.match(today, /No food eaten is here any more/);
});

test('docs/today-health.md says what the watch shows before Apple Health is connected, now that Show Body goes', () => {
  const watch = todaySection('Watch');
  for (const words of ['`off` mark now means just that: Apple Health is not connected', '"No scores yet"',
    '"Connect Apple Health on your iPhone."', '`BodyFace.swift`']) assert.ok(watch.includes(words), words);
  assert.match(watch, /`docs\/watch-sync\.md` must .*`off` its new meaning/);
});

// docs/body.md, "Watch": the three looks of the round Load part, drawn by the script a building task copies.
let loadFace;
function drawLoadFace() {
  if (loadFace) return loadFace;
  const dir = mkdtempSync(join(tmpdir(), 'load-face-'));
  const run = `
import json, runpy, sys
script, out = sys.argv[1], sys.argv[2]
sys.argv = [script, 'no-fonts', out]
g = runpy.run_path(script)
aims = [(0, 3), (4, 6), (9, 11.5), (11.5, 14.5), (16, 18)]
drawn = [{'look': look, 'load': i / 10, 'lo': lo, 'hi': hi, 'svg': g[look](i / 10, lo, hi, False, None)}
         for look in ('pulse', 'bundle') for lo, hi in aims for i in range(211)]
states = {'under': (9.8, 11.5, 14.5, False), 'over': (17.3, 11.5, 14.5, False), 'old': (9.2, None, None, True),
          'none': (None, None, None, False)}
light = [{'look': look, 'state': name, 'svg': g[look](*state, None, True)}
         for look in ('stack', 'pulse', 'bundle') for name, state in states.items()]
print(json.dumps({'drawn': drawn, 'light': light, 'page': open(out + '/2-every-state.html').read()}))`;
  try {
    const script = fileURLToPath(new URL('../docs/body/load-face/source/gen.py', import.meta.url));
    loadFace = JSON.parse(execFileSync('python3', ['-I', '-B', '-c', run, script, dir], { maxBuffer: 1 << 26 }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return loadFace;
}
const tags = (svg, name) => [...svg.matchAll(new RegExp(`<${name} [^>]*>`, 'g'))].map(m => m[0]);
const attr = (tag, name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];

test('the pulse Load look shows under and over the aim, even within the same whole beat', () => {
  for (const { load, lo, hi, svg } of drawLoadFace().drawn.filter(d => d.look === 'pulse')) {
    const paths = tags(svg, 'path'), at = `Load ${load}, aim ${lo} to ${hi}`;
    const lime = paths.filter(p => attr(p, 'stroke') === '#C6F432' && attr(p, 'stroke-dasharray'));
    const sun = paths.filter(p => attr(p, 'stroke') === '#FFC736');
    assert.equal(lime.length > 0, load < lo, `${at}: dashed lime`);
    assert.equal(sun.length > 0, load > hi, `${at}: sun`);
  }
});

test('the bundle Load look keeps what is left of the aim clear of the number', () => {
  for (const { load, lo, hi, svg } of drawLoadFace().drawn.filter(d => d.look === 'bundle')) {
    const fibres = tags(svg, 'circle'), at = `Load ${load}, aim ${lo} to ${hi}`;
    const baseline = Number(attr(tags(svg, 'text')[0], 'y'));
    assert.equal(fibres.length, 19);
    for (const f of fibres) assert.ok(attr(f, 'cy') - attr(f, 'r') > baseline, `${at}: a fibre is behind the number`);
    assert.equal(fibres.some(f => attr(f, 'stroke') === '#C6F432'), load < lo, `${at}: lime ring`);
  }
});

test('the three Load looks have their own colours on a light watch face', () => {
  const { light, page } = drawLoadFace();
  assert.ok(page.includes('Light face'), 'no light face row in the picture');
  for (const { look, state, svg } of light) {
    const at = `${look}, ${state}`, number = tags(svg, 'text')[0];
    assert.equal(attr(number, 'fill'), state === 'old' || state === 'none' ? '#4A4563' : '#14102B', `${at}: number`);
    assert.ok(!svg.includes('#C6F432'), `${at}: lime cannot be seen on a light face`);
    assert.ok(!svg.includes('#3B3170') && !svg.includes('#2C2553'), `${at}: a dark face's unlit colour`);
  }
});

// Each shape of a drawing with its place, size and paint. The page paints with the look's colours by name, in a style,
// and the script by their hex: both come out as the hex.
function shapes(svg) {
  const colours = lookColours();
  return [...svg.matchAll(/<(rect|circle|path|text) ([^>]*?)\/?>([^<]*)/g)].map(([, tag, attrs, text]) => {
    const own = Object.fromEntries([...attrs.matchAll(/(?<![\w-])([a-z-]+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
    const style = Object.fromEntries((own.style || '').split(';').filter(Boolean).map(x => x.split(':')));
    const paint = which => {
      let hex = style[which] ?? own[which], opacity = +(own[which + '-opacity'] ?? 1);
      const name = hex?.match(/^var\(--([a-z-]+)\)$/);
      if (name) hex = colours[name[1].replaceAll('-', ' ')];
      const rgba = hex?.match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/);
      if (rgba) [hex, opacity] = ['#' + rgba.slice(1, 4).map(n => (+n).toString(16).padStart(2, '0')).join(''), +rgba[4]];
      if (hex === '#fff') hex = '#FFFFFF';
      return hex === undefined || hex === 'none' ? '' : hex.toUpperCase() + (opacity < 1 ? ' ' + opacity : '');
    };
    const number = n => +Number(n).toFixed(1);
    return {
      tag, text: tag === 'text' ? text : '',
      at: ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'font-size'].map(n => (n in own ? number(own[n]) : null)),
      d: (own.d || '').replace(/-?\d*\.?\d+/g, n => ' ' + number(n)).replace(/\s+/g, ' '),
      fill: paint('fill'), stroke: paint('stroke'), width: paint('stroke') ? +(own['stroke-width'] ?? 1) : 0,
      dash: (own['stroke-dasharray'] || '').split(' ').filter(Boolean).map(Number).join(' '),
    };
  });
}

// docs/three-cells.md, "The pages behind the cells": ATP opened starts with Tor as Today has him, on the chosen card.
// What differs is the width of his line, since he is larger there.
test('ATP opened starts on the chosen card with Today’s Tor, on every card and in every band', async () => {
  const { app, k } = await openBody();
  const tor = () => app.screen().match(/<svg class="tor atp"[\s\S]*?<\/svg>/)[0].replace(/ (role|aria-\w+)="[^"]*"/g, '').replace(/bit\d+/g, 'bit').replace(/stroke-width="2(\.5)?"/g, '');
  for (const card of THREE_CARDS) for (const more of [{}, { ready: 48, band: 'Ease off' }, { ready: 30, band: 'Rest' }, { load: 4.2 }, { ready: undefined, band: undefined }]) {
    const at = `${card}, ${JSON.stringify(more)}`;
    app.run(`S.settings.cardColour='${card}'`);
    app.context.window.fuelBody(JSON.stringify(bodyDay(k, more)));
    const today = tor();
    assert.match(app.screen(), new RegExp(`<div class="cell" data-card="${card}">`), at);
    app.run("ui.ready=true;render()");
    assert.match(app.screen(), new RegExp(`<div class="cell readyhero" data-card="${card}">`), at);
    assert.equal(tor(), today, at);
    app.run("ui.ready=false;render()");
  }
  assert.doesNotMatch(app.screen() + read('page/today.js') + read('page/readings.js'), /beanShapes|heartShapes|heroblock readyhero/, 'the old drawings are gone');
});

// docs/three-cells.md: the three cells of Today's scores card. docs/three-cells/source/barbell.py drew the settled sheets
// and holds every shape and colour as a named value, so the page is held to what that script draws and names.
const THREE_SLEEPS = [100, 84, 75, 74, 67, 66, 48, 34, 33, 9, 0, null], THREE_LOADS = [0, 2.4, 4.2, 9.8, 11.4, 11.5, 12.6, 14.5, 14.6, 17.3, 20.9, 21, null];
const THREE_AIMS = [[11.5, 14.5], [0, 5.5], [16.5, 19.5], null], THREE_CARDS = ['night', 'soft', 'sunshine', 'violet'], THREE_BANDS = ['go', 'ease', 'rest'];
let threeDrawn;
function drawThree() {
  if (threeDrawn) return threeDrawn;
  const dir = mkdtempSync(join(tmpdir(), 'three-cells-'));
  const run = `
import json, runpy, sys
script, repo, out = sys.argv[1], sys.argv[2], sys.argv[3]
sys.argv = [script, repo, out]
g = runpy.run_path(script)
sleeps, loads, aims, cards, bands = json.loads(${JSON.stringify(JSON.stringify([THREE_SLEEPS, THREE_LOADS, THREE_AIMS, THREE_CARDS, THREE_BANDS]))})
CARDS, LOADS, S = g['CARDS'], g['LOADS'], g['S']
drawn = {'sleep': {}, 'load': {}, 'tor': {}}
for card in cards:
    c = CARDS[card]; g['DARK'][0] = c['dark']; g['HALO'][0] = c if 'halo' in c else None
    # no score on a dark card is the dim body, as on Black (docs/three-cells.md, "The finish and the colours")
    ground = lambda v: 'black' if v is None and c['dark'] else 'violet'
    drawn['sleep'][card] = [g['sleep_cell'](v, ground(v)) for v in sleeps]
    for colour in LOADS:
        g['use'](load=colour, card=card)
        drawn['load'][card + ' ' + colour] = [g['load_cell'](v, ground(v), aim and tuple(aim)) for v in loads for aim in aims]
    with g['place'](c['dark'], True): drawn['tor'][card] = [g['tor_cell']('72', band, 96) for band in bands]
g['DARK'][0] = False; g['HALO'][0] = None; g['use']()
cells = [g['BLUE'], g['LIME'], g['RED'], g['LILAC']] + [c for _, c in LOADS.values()]
step = lambda name: min(v for v in range(101) if g['srng'](v) == name)
print(json.dumps({'drawn': drawn, 'cards': CARDS, 'start': g['START'], 'light': g['LIGHTLINE'], 'aimedge': g['AIMEDGE'], 'halo': g['HALO_WIDE'],
    'half': g['HALF'], 'colours': {'sleep-blue': g['BLUE'], 'sleep-blue-pale': g['SLEEP_PALE'], 'lime': g['LIME'], 'lime-pale': g['LIME_PALE'], 'red': g['RED'], 'lilac': g['LILAC'],
                'cell-dim': S.DIMFILL, 'cell-dim-line': S.DIMLINE, 'light-line': g['LIGHTLINE']},
    'loads': {k: [c, g['flat'](c)['pale']] for k, (_, c) in LOADS.items()},
    'near': sorted(c for c in cells if g['apart'](c, g['VIOLET']) < g['HALO_NEAR']),
    'steps': {'sparks': step('Charged'), 'good': step('Steady'), 'medium': step('Low')},
    'poses': g['POSES'], 'fist': g['FIST'], 'cap': g['CAP']}))`;
  try {
    const script = fileURLToPath(new URL('../docs/three-cells/source/barbell.py', import.meta.url));
    // -B and TMPDIR: it imports other drawing scripts, and nothing it writes on the way may stay behind. It prints its
    // colour tables first, so the answer is its last line.
    const said = execFileSync('python3', ['-I', '-B', '-c', run, script, fileURLToPath(new URL('..', import.meta.url)), dir],
      { env: { ...process.env, TMPDIR: dir }, maxBuffer: 1 << 27, encoding: 'utf8' });
    return threeDrawn = JSON.parse(said.trim().split('\n').at(-1));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
// the tokens of the page, by name
const pageTokens = () => Object.fromEntries([...read('page/style.css').match(/:root\{[\s\S]*?\n\}/)[0].matchAll(/--([a-z-]+):(#[0-9A-F]{6})/g)].map(m => [m[1], m[2]]));
// the sparks of a good night, which `shapes` leaves out: each point, to one decimal
const sparkPoints = svg => tags(svg, 'polygon').map(t => attr(t, 'points').split(/[ ,]/).map(n => +(+n).toFixed(1)));
const sized = svg => svg.replace(/(<text [^>]*?)style="[^"]*font-size:([\d.]+)px[^"]*"/, '$1font-size="$2"'); // the script writes the number's size in its style

test('Today’s three cells have the shapes and colours of docs/three-cells/source/barbell.py, on every card and in every state', () => {
  const app = openApp(), python = drawThree().drawn, loads = Object.keys(drawThree().loads);
  for (const card of THREE_CARDS) {
    THREE_SLEEPS.forEach((v, i) => {
      const page = app.run(`sleepShapes(${v},'${card}')`), drawn = python.sleep[card][i], at = `Sleep ${v} on ${card}`;
      assert.deepEqual(shapes(page), shapes(sized(drawn)), at);
      assert.deepEqual(sparkPoints(page), sparkPoints(drawn), `${at}: the sparks`);
      assert.equal(sparkPoints(page).length, v >= 75 ? 2 : 0, `${at}: sparks from 75 only`);
      // where the cap is, which the shapes leave out
      assert.equal(page.match(/<g class="cap" transform="([^"]+)"/)[1], drawn.match(/<g transform="([^"]+)"><path d="M-9 0/)[1], `${at}: the cap`);
    });
    for (const colour of loads) {
      let i = 0;
      for (const load of THREE_LOADS) for (const aim of THREE_AIMS) {
        const page = app.run(`loadShapes(${load},${JSON.stringify(aim)},{card:'${card}',colour:'${colour}'})`), drawn = python.load[`${card} ${colour}`][i++];
        const at = `Load ${load}, aim ${aim}, ${colour} on ${card}`;
        assert.deepEqual(shapes(page), shapes(sized(drawn)), at);
        const turns = svg => tags(svg, 'rect').map(t => (attr(t, 'transform') || '').replace(/-?\d*\.?\d+/g, n => ' ' + +(+n).toFixed(1)).replace(/\s+/g, ' ')); // of the plates on a bent bar
        assert.deepEqual(turns(page), turns(drawn), `${at}: the plates’ turn`);
        assert.equal(page.match(/<g transform="([^"]+)"><path class="drop"/)?.[1], drawn.match(/<g transform="([^"]+)"><path d="M44\.800 6\.400/)?.[1], `${at}: the sweat drop`);
      }
    }
    // Tor's arms: the line and the two fists, behind his body, with his colour
    THREE_BANDS.forEach((band, i) => {
      const said = { go: 'Go', ease: 'Ease off', rest: 'Rest' }[band];
      app.run(`S.settings.cardColour='${card}';S.settings.loadColour='grape'`);
      const page = app.run(`scoreTor({ready:72,band:'${said}'},'',2,'${card}')`), drawn = shapes(python.tor[card][i]);
      assert.deepEqual(shapes(page).slice(0, 3), drawn.slice(0, 3), `Tor on ${said}, ${card}: the arms`);
      // A whole Tor: the script cuts a square of the colour to his outline, and the page fills the outline. The same
      // colour and line. A half full one is drawn by both as the two squares and then the line
      const mine = shapes(page), at = `Tor on ${said}, ${card}`, half = band === 'ease';
      if (half) assert.deepEqual(mine.slice(3, 7), drawn.slice(3, 7), `${at}: his two colours and his line`);
      else {
        const body = mine[3], line = drawn.find(s => s.tag === 'path' && s.stroke && s.d === body.d);
        assert.equal(body.fill, drawn.find(s => s.tag === 'rect').fill, `${at}: his colour`);
        assert.deepEqual([body.stroke, body.width], [line.stroke, line.width], `${at}: his line`);
      }
      // his eyes and his number, which follow
      assert.deepEqual(mine.slice(half ? 7 : 4), shapes(sized(python.tor[card][i])).slice(half ? 7 : 6), `${at}: the eyes and the number`);
    });
  }
  app.run("S.settings.cardColour='night';S.settings.loadColour='grape'");
});

test('every colour of the cells and the cards is a token with the value barbell.py names, and the page starts on its pair', () => {
  const { colours, loads, cards, near, start, light, aimedge, halo, steps, poses, fist, cap, half } = drawThree(), tokens = pageTokens(), app = openApp();
  for (const [name, hex] of Object.entries(colours)) assert.equal(tokens[name], hex, name);
  assert.equal(tokens['cell-dim-ink'], '#C3BCE0'); // the two dashes with no score on a dark ground, as Tor has them
  const choice = app.json('CELL_LOADS');
  assert.deepEqual(Object.keys(choice), Object.keys(loads));
  for (const [k, [hex, pale]] of Object.entries(loads)) assert.deepEqual([tokens[choice[k]], tokens[choice[k] + '-pale']], [hex, pale], `Load in ${k}`);
  assert.deepEqual(app.json('({card:cellPick.card,load:cellPick.load})'), start, 'what a new install has');
  // the card: its ground, text, edge, the line and the empty part of a bar, and the line at the ends of a colour on a white bar
  const css = read('page/today.css'), value = v => v.startsWith('var(--') ? tokens[v.slice(6, -1)] : v, mine = app.json('CELL_CARDS');
  assert.deepEqual(Object.keys(mine), Object.keys(cards));
  for (const [k, c] of Object.entries(cards)) {
    const rule = Object.fromEntries([...css.match(new RegExp(`\\.cell\\[data-card=${k}\\]\\{([^}]*)\\}`))[1].matchAll(/--([a-z-]+):([^;]+)/g)].map(m => [m[1], m[2]]));
    assert.deepEqual({ ground: value(rule.ground), text: value(rule.text), wall: value(rule.wall), line: value(rule['bar-line']), track: value(rule.track) },
      { ground: c.bg, text: c.text, wall: c.edge, line: c.line, track: c.track }, c.name);
    assert.equal(rule['bar-end'], c.aimedge ? `${aimedge}px solid var(--ink)` : '0', `${c.name}: the ends of the aim`);
    assert.equal(tokens.ink, c.aimedge || tokens.ink);
    assert.equal(tokens[mine[k].line], c.line, `${c.name}: the line of a cell`);
    assert.equal(!!mine[k].dark, c.dark, c.name);
    // the thin light edge, round the cells that are near the card
    assert.deepEqual((mine[k].near || []).map(n => tokens[n]).sort(), c.halo ? near : [], `${c.name}: the cells with a light edge`);
    if (c.halo) assert.deepEqual([c.halo, halo], [light, 1]);
  }
  assert.match(app.run("loadShapes(12.6,[11.5,14.5],{card:'violet'})"), /<path class="near"[^>]*stroke:var\(--light-line\)[^>]*stroke-width="4"[^>]*non-scaling-stroke/, '1 px outside the 2 px line, at every size');
  assert.doesNotMatch(app.run("loadShapes(17.3,[11.5,14.5],{card:'violet'})"), /class="near"/, 'red is far from violet');
  // where a medium cell's colour starts, also in the apps
  assert.equal(app.run('CELL_HALF'), half);
  assert.match(read('apple/FuelCore/Sources/FuelCore/Face/CellLook.swift'), new RegExp(`static let halfFrom = ${half}\\.0`));
  // Sleep's steps, Tor's poses and the cap
  assert.deepEqual(app.json('SLEEP_STEPS'), steps);
  const bundled = JSON.parse(read('apple/FuelCore/Sources/FuelCore/scores.json')).sleep.steps;
  assert.deepEqual(app.json('SLEEP_STEPS'), { good: bundled.good, medium: bundled.medium, sparks: bundled.sparks }, 'scores.json');
  assert.deepEqual([app.json('TOR_POSES'), app.run('TOR_FIST'), app.json('SLEEP_CAP')], [poses, fist, cap]);
});

// Load's cell on Today, as the page draws it for what the phone answers with.
const loadOn = app => app.screen().match(/<svg class="bit load"[\s\S]*?<\/svg>/)[0];
// Its colour and where that starts in the box of 56, the pale colour over it, the four lines, and what the barbell says.
function loadParts(app) {
  const svg = loadOn(app), rects = tags(svg, 'rect'), token = t => t?.match(/fill:var\(--([a-z-]+)\)/)[1] ?? null;
  const lit = rects.find(t => attr(t, 'class') === 'lit'), plates = rects.filter(t => attr(t, 'class') === 'plate');
  return { colour: token(lit), from: +attr(lit, 'y'), pale: token(rects.find(t => !attr(t, 'class'))), lines: rects.filter(t => attr(t, 'class') === 'aim').length,
    plates: plates.length, tall: +attr(plates[0], 'height'), bent: /class="bar" d="M[\d. ]+Q/.test(svg), drop: svg.includes('class="drop"') };
}
const fillAt = (load, from) => +(54 - (54 - 34.6) * load / from).toFixed(2); // from the foot, 54, to the lower lines, 34.6, as Load reaches the aim
async function heartDay() {
  const { app, k } = await openBody();
  const show = more => app.context.window.fuelBody(JSON.stringify(bodyDay(k, { loadFrom: 11.5, loadTo: 14.5, ...more })));
  return { app, k, show };
}

test('Load fills with its colour under its aim, is all that colour inside it and red over it, with two lines a side', async () => {
  const { app, show } = await heartDay();
  const under = load => ({ colour: 'load-grape', from: fillAt(load, 11.5), pale: 'load-grape-pale', lines: 4, plates: 2, tall: 8, bent: false, drop: false });
  const inside = { colour: 'load-grape', from: -10, pale: null, lines: 4, plates: 2, tall: 10, bent: false, drop: false };
  const over = { ...inside, colour: 'red', plates: 4, bent: true, drop: true };
  for (const [load, want] of [[0, under(0)], [4.2, under(4.2)], [11.4, under(11.4)], [11.5, inside], [12.6, inside], [14.5, inside], [14.54, inside], [14.6, over], [15.4, over], [20.9, over]]) {
    show({ load });
    assert.deepEqual(loadParts(app), want, `Load ${load}`);
  }
  assert.equal(under(0).from, 54, 'nothing filled with no Load');
  // an aim from nothing, as on a Rest day, has no under: the cell has its colour from the first minute
  for (const [load, want] of [[0, inside], [2.4, inside], [10.5, inside], [12.2, over]]) {
    show({ load, loadFrom: 0, loadTo: 10.5 });
    assert.deepEqual(loadParts(app), want, `Rest day, Load ${load}`);
  }
  // the lines are fixed marks: in the same place at a low aim and at a high one
  const lines = () => tags(loadOn(app), 'rect').filter(t => attr(t, 'class') === 'aim').map(t => ['x', 'y', 'width', 'height'].map(n => attr(t, n)).join(' '));
  show({ load: 4.2, loadFrom: 0, loadTo: 5.5 });
  const low = lines();
  show({ load: 4.2, loadFrom: 16.5, loadTo: 19.5 });
  assert.deepEqual(lines(), low);
  assert.deepEqual(low.map(l => +l.split(' ')[1] + 1.1), [29, 29, 34.6, 34.6], 'the middles of the upper pair and of the lower one');
  // no score: the dim body on Night blue, with collars only, no lines and no fill
  show({ load: undefined });
  assert.deepEqual(loadParts(app), { colour: 'cell-dim', from: -10, pale: 'cell-dim', lines: 0, plates: 2, tall: 5.2, bent: false, drop: false });
  assert.doesNotMatch(loadOn(app), /var\(--(load-[a-z-]+|red|lilac)\)/);
  // too few days for an aim: lilac, whatever the Load, with collars only
  show({ load: 20.9, loadFrom: undefined, loadTo: undefined });
  assert.deepEqual(loadParts(app), { colour: 'lilac', from: -10, pale: null, lines: 0, plates: 2, tall: 5.2, bent: false, drop: false });
  // another choice changes the cell inside and under its aim, and nothing else
  app.run("S.settings.loadColour='jade'");
  show({ load: 4.2 });
  assert.deepEqual(loadParts(app), { ...under(4.2), colour: 'load-jade', pale: 'load-jade-pale' });
  show({ load: 17.3 });
  assert.equal(loadParts(app).colour, 'red');
  show({ load: 6.3, loadFrom: undefined, loadTo: undefined });
  assert.equal(loadParts(app).colour, 'lilac');
});

test('a Load at the top of an aim from nothing is inside it, in the cell and on ATP opened', async () => {
  const { app, show } = await heartDay(), aim = { band: 'Rest', loadFrom: 0, loadTo: 10.5 };
  for (const [load, opened, red] of [
    [10.5, /You are inside the range/, false],
    [10.6, /You are over the range/, true],
  ]) {
    show({ ...aim, load });
    assert.equal(loadParts(app).colour === 'red', red, `cell, Load ${load}`);
    await app.tap('readyOpen');
    assert.match(words(app.screen()), opened, `ATP opened, Load ${load}`);
    await app.tap('readyClose');
  }
});

// What stands under a drawing: each part of its bar with where it starts and how wide it is, and the words. VoiceOver
// has them from the button.
const underDrawing = (app, id) => {
  const col = app.screen().match(new RegExp(`data-id="${id}" aria-label="([^"]+)">[\\s\\S]*?</button>`));
  return { said: col[1], bar: [...col[0].matchAll(/<i class="(\w+)" style="([^"]+)"/g)].map(m => m[1] + ' ' + m[2]), text: words(col[0].split('</svg></div>')[1]) };
};

test('under Load is a bar from 0 to 21 with the aim and the Load so far, and nothing without an aim', async () => {
  const { app, show } = await heartDay();
  show({ load: 10.5 });
  assert.deepEqual(underDrawing(app, 'load'), { said: '10.5, Load, aim 11.5 to 14.5. Open Load', bar: ['goal left:54.8%;width:14.3%;background:var(--load-grape)', 'sofar left:50.0%'], text: 'aim 11.5–14.5' });
  show({ load: 2.1, loadFrom: 0, loadTo: 10.5 });
  assert.deepEqual(underDrawing(app, 'load'), { said: '2.1, Load, aim under 10.5. Open Load', bar: ['goal left:0.0%;width:50.0%;background:var(--load-grape)', 'sofar left:10.0%'], text: 'aim 0–10.5' });
  show({ load: undefined });
  assert.deepEqual(underDrawing(app, 'load').bar, ['goal left:54.8%;width:14.3%;background:var(--load-grape)'], 'no Load, no mark');
  show({ loadFrom: undefined, loadTo: undefined });
  assert.deepEqual(underDrawing(app, 'load'), { said: '12.6, Load. Open Load', bar: [], text: '' }, 'none under 7 days of Load');
  // the aim on the bar has Load's colour, whichever is chosen, also over the aim, where the cell is red
  app.run("S.settings.loadColour='turquoise'");
  show({ load: 17.3 });
  assert.deepEqual(underDrawing(app, 'load').bar, ['goal left:54.8%;width:14.3%;background:var(--load-turquoise)', 'sofar left:82.4%']);
});

test('under Sleep is a bar of the hours needed, full once they are reached', async () => {
  const { app, show } = await heartDay(), hours = 3600;
  show({ asleep: 6 * hours, needed: 8 * hours });
  assert.deepEqual(underDrawing(app, 'sleep'), { said: '84, Sleep, 6:00 h of the 8:00 h needed. Open Sleep', bar: ['got width:75.0%;background:var(--sleep-blue)'], text: '6:00 of 8:00' });
  show({ asleep: 9 * hours, needed: 8 * hours });
  assert.deepEqual(underDrawing(app, 'sleep').bar, ['got width:100.0%;background:var(--sleep-blue)']);
  // the bar takes the colour of the cell: blue from 34, red under it. Under 67 the cell is half full of it
  for (const [sleep, colour, half] of [[67, 'sleep-blue', false], [66, 'sleep-blue', true], [34, 'sleep-blue', true], [33, 'red', false]]) {
    show({ sleep, asleep: 6 * hours, needed: 8 * hours });
    assert.deepEqual(underDrawing(app, 'sleep').bar, [`got width:75.0%;background:var(--${colour})`], `Sleep ${sleep}`);
    assert.match(app.screen().match(/<svg class="bit sleep"[\s\S]*?<\/svg>/)[0], new RegExp(`class="lit"[^>]*fill:var\\(--${colour}\\)`), `Sleep ${sleep}: the cell`);
  }
  show({ sleep: undefined, asleep: 6 * hours, needed: 8 * hours });
  assert.deepEqual(underDrawing(app, 'sleep').bar, ['got width:75.0%'], 'hours with no score: the bar keeps its own blue');
  // the app has not said how much was needed: the hours, and no bar to fill
  show({ asleep: 6 * hours, needed: undefined });
  assert.deepEqual(underDrawing(app, 'sleep'), { said: '84, Sleep, 6:00 h. Open Sleep', bar: [], text: '6:00 h' });
  show({ asleep: undefined });
  assert.deepEqual(underDrawing(app, 'sleep').text, '');
});

test('the names stand over the drawings', async () => {
  const { app } = await heartDay();
  const names = () => [...app.screen().matchAll(/<b>(\w+)<svg class="go"[\s\S]*?<\/b><div class="cdraw">/g)].map(m => m[1]);
  assert.deepEqual(names(), ['Sleep', 'ATP', 'Load']);
});

// The number in Sleep's drawing and in Load's, with what VoiceOver says for each.
const drawings = app => [...app.screen().matchAll(/<svg class="bit \w+"[^>]*aria-label="([^"]*)">[\s\S]*?>([^<]*)<\/text>/g)]
  .map(m => [m[1], m[2]]);

test('each number shows on Today, and Sleep with no % sign', async () => {
  const { app, show } = await heartDay();
  for (const load of [0, 2.4, 4.2, 9.8, 12.6, 17.3, 20.9, undefined]) {
    show({ load });
    assert.deepEqual(drawings(app)[1], load === undefined ? ['––', '--'] : [load.toFixed(1), load.toFixed(1)], `${load}`);
  }
  for (const sleep of [48, 84, 100, undefined]) {
    show({ sleep });
    assert.deepEqual(drawings(app)[0], sleep === undefined ? ['––', '--'] : [String(sleep), String(sleep)]);
    assert.doesNotMatch(app.screen().match(/<svg class="bit sleep"[\s\S]*?<\/svg>/)[0], /%<\/text>/);
  }
});

test('the cell with a barbell is the one drawing for Load on every day, and Settings has no row for a look', async () => {
  const { app } = await heartDay();
  for (const day of ['2026-01-01', '2026-01-02', '2026-01-03']) {
    setClock(app, day + 'T12:00:00');
    app.run('rollDay()');
    app.context.window.fuelBody(JSON.stringify(bodyDay(app.run('bodyKey()'))));
    assert.deepEqual([...app.screen().matchAll(/<svg class="bit (\w+)"/g)].map(m => m[1]), ['sleep', 'load'], day);
  }
  await app.tap('tab', { t: 'settings' });
  assert.doesNotMatch(app.screen(), /Load look|data-p="look"/);
  // a screen that was on the old page opens Settings
  app.run("ui.sp='look';render()");
  assert.match(app.screen(), /<h1>Settings<\/h1>/);
});

// docs/widgets.md with Tor: docs/tor-everywhere/source/gen.py drew its pictures.
let torWidgetsDrawn;
function drawTorWidgets() {
  if (torWidgetsDrawn) return torWidgetsDrawn;
  const dir = mkdtempSync(join(tmpdir(), 'tor-widgets-'));
  try {
    // -B and TMPDIR: the script imports other drawing scripts, and nothing it writes on the way may stay behind.
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/tor-everywhere/source/gen.py', import.meta.url)),
      fileURLToPath(new URL('..', import.meta.url)), dir], { env: { ...process.env, TMPDIR: dir } });
    const page = n => readFileSync(join(dir, n + '.html'), 'utf8').replace(/<style>[\s\S]*?<\/style>/, '');
    // A piece for each widget on the page of the smallest iPhone, with its Tor.
    const widgets = page('9-widgets-smallest').split(/(?=<div class="(?:lw|wg S c|wg M c)")/).slice(1).map(html => ({
      size: { lw: 'lock', 'wg S c': 'small', 'wg M c': 'medium' }[html.match(/^<div class="([^"]+)"/)[1]],
      html, tor: html.match(/<svg[^>]*viewBox="0 0 56 56"[\s\S]*?<\/svg>/)[0],
    }));
    torWidgetsDrawn = { widgets, states: page('3-iphone-states') };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return torWidgetsDrawn;
}

test('Tor at the widths in docs/widgets.md fits the widgets of the smallest iPhone', () => {
  const doc = read('docs/widgets.md');
  // Tor's width in a row of the table: on a larger phone, then on the smallest.
  const said = start => doc.split('\n').find(l => l.startsWith(start))
    .match(/(\d+) (?:wide )?\((\d+) on the smallest iPhone/).slice(1).map(Number);
  // The lock box, as docs/tor-everywhere drew it.
  const { widgets } = drawTorWidgets();
  const px = (html, re) => Number(html.match(re)[1]);
  const { html, tor } = widgets.find(w => w.size === 'lock');
  const lock = said('| Lock screen |')[1];
  assert.equal(px(tor, /width="(\d+)"/), lock, 'lock: the drawn Tor');
  assert.match(html, /width:153px;height:68px/);
  // 87 is the widest of its lines, "aim 10.5–12.5", in 14 px DM Sans as a browser measures it.
  assert.ok(2 * px(html, /padding:0 (\d+)px/) + lock + px(html, /gap:(\d+)px/) + 87 <= 153, 'lock box: too wide');
  assert.ok(lock <= 68, 'lock box: too high');
  // The lowest point of Tor's body, as a part of its box of 56.
  const low = Math.max(...[...tor.match(/<path d="(M[\d. L]+Z)"/)[1].matchAll(/[\d.]+ ([\d.]+)/g)].map(m => Number(m[1]))) / 56;

  // The medium and small widgets, from the code that draws them.
  const swift = read('apple/PhoneWidget/Views.swift');
  const read2 = re => {
    const found = swift.match(re);
    assert.ok(found, `Views.swift no longer has ${re}`);
    return found.slice(1).map(Number);
  };
  const [smallest, larger, noScore] = read2(/face\.band != nil \? compact \? (\d+) : (\d+) : compact \? (\d+) :/);
  assert.deepEqual([larger, smallest], said('| B. Body and food |'), 'medium: the doc and the code');
  // 148 high, less the edge of 2 and the membrane 7.5 in from it, twice. With no score, "Open mTOR" is 17 under Tor.
  const inside = 148 - 2 * (2 + 7.5);
  assert.ok(smallest <= inside && noScore + 17 <= inside, 'medium: too high');
  // Flexing, the arms reach from -6.7 to 62.7 in the box of 56, and their line 1 more. No reading goes under them, in
  // any pose: he has his arms all day.
  const [reach, line] = read2(/let middle = tor \* \(1 \+ 2 \* ([\d.]+) \/ 56\) \+ (\d+)/), [gap] = read2(/let gap: CGFloat = (\d+)/);
  assert.ok(reach >= 6.7 && line >= 2 && gap >= 0, 'medium: the arms reach the readings');
  // The two columns still hold a bar, and the widest reading at its smallest size.
  const [edge] = read2(/let edge: CGFloat = compact \? (\d+) : \d+\s+let gap/);
  assert.ok((321 - 2 * edge - (smallest * (1 + 2 * reach / 56) + line)) / 2 - gap >= 76, 'medium: the columns are too narrow');

  const [smallSmallest, smallLarger] = read2(/let tor: CGFloat = compact \? (\d+) : (\d+)/);
  assert.deepEqual([smallLarger, smallSmallest], said('| ATP |'), 'small: the doc and the code');
  // From the foot of 148: the space under the bar, the bar of 11, 3, and the line of the Load.
  const [top] = read2(/\.padding\(\.top, compact \? (\d+) : \d+\)\s+foot/);
  const [under] = read2(/\.padding\(\.bottom, compact \? (\d+) : \d+\)\s+\.frame\(maxHeight/);
  assert.ok(top + low * smallSmallest <= 148 - under - 11 - 3 - 24, 'small: Tor runs into the Load');
});

// docs/widget-cells.md, layout A: Sleep, Tor and Load as three cells in a row on the medium Body widget.
test('the three cells of the Body widget have the sizes of docs/widget-cells.md and fit the smallest iPhone', () => {
  const swift = read('apple/PhoneWidget/Views.swift'), body = swift.split('struct BodyView')[1].split('\nstruct ')[0];
  const num = re => { const found = body.match(re); assert.ok(found, `BodyView no longer has ${re}`); return found.slice(1).map(Number); };
  const [side] = num(/side = \(size\.height \* ([\d.]+)\)\.rounded\(\)/), [tor] = num(/tor = \(size\.height \* ([\d.]+)\)\.rounded\(\)/);
  const [under, narrow, wide] = num(/edge = size\.width < (\d+) \? (\d+) : (\d+)/);
  const [reach, line] = num(/\(tor \* ([\d.]+) \/ 56 \+ (\d+)\)/);
  const [name, bar, words] = num(/static let \(name, bar, words\): \(CGFloat, CGFloat, CGFloat\) = \((\d+), (\d+), (\d+)\)/);
  const sizes = (w, h) => ({ side: Math.round(h * side), tor: Math.round(h * tor), edge: w < under ? narrow : wide });
  // The table "Sizes" of the doc, and the row of docs/widgets.md.
  const row = start => read('docs/widget-cells.md').split('\n').find(l => l.startsWith(start) && l.split('|').length === 7).split('|').slice(3, 6).map(c => Number(c.trim()));
  const all = [[364, 170], [338, 158], [321, 148]].map(([w, h]) => sizes(w, h));
  assert.deepEqual(all.map(s => s.side), row('| Sleep and Load |'));
  assert.deepEqual(all.map(s => s.tor), row('| Tor |'));
  assert.deepEqual(all.map(s => s.edge), row('| Space at the left and right edge |'));
  const said = read('docs/widgets.md').split('\n').find(l => l.startsWith('| A. Body |'));
  assert.match(said, new RegExp(`${all[0].tor} wide \\(${all[2].tor} on the smallest iPhone\\)`));
  assert.match(said, new RegExp(`${all[0].side} wide \\(${all[2].side} on the smallest iPhone\\)`));
  for (const [i, [w, h]] of [[364, 170], [338, 158], [321, 148]].entries()) {
    const s = all[i], arms = s.tor * reach / 56 + line;
    // Each cell has its column, from the edge to where Tor's widest arms end.
    assert.ok((w - s.tor) / 2 - arms - s.edge >= s.side, `${w}: a cell is wider than its column`);
    // The name, the cell, the bar and the words, inside the dotted line 9.5 from each edge.
    const high = name + 1 + s.side + 5 + bar + 2 + words;
    assert.ok(high <= h - 2 * 9.5, `${w}: too high`);
    // Tor's middle is as high as the middle of the two cells, and he ends above the words.
    const middle = (h - high) / 2 + name + 1 + s.side / 2;
    assert.ok(middle - s.tor / 2 >= 9.5 && middle + s.tor / 2 <= (h + high) / 2 - words, `${w}: Tor runs into the words or the edge`);
  }
  assert.deepEqual([name, bar, words], [19, 10, 17]);
  assert.match(read('docs/widget-cells.md'), /These are 139 high at 170 and 128 at 148/);
  assert.equal(name + 1 + all[0].side + 5 + bar + 2 + words, 139);
  assert.equal(name + 1 + all[2].side + 5 + bar + 2 + words, 128);
});

test('the Body widget keeps what there is when a score is missing, and writes nothing under 14', () => {
  const swift = read('apple/PhoneWidget/Views.swift'), body = swift.split('struct BodyView')[1].split('\nstruct ')[0];
  // No Sleep score: no bar and no words. Sleep goes by its own data, not by ATP.
  assert.match(body, /let scored = face\.sleep != \.unknown/);
  assert.match(body, /bar: scored \? face\.sleptPart\.map/);
  assert.match(body, /if !scored \|\| face\.asleep == \.unknown \{\s+nil/);
  // Load missing with an aim: the bar stays without its mark, and the aim's words stay.
  assert.match(body, /let mark = face\.load == \.unknown \? nil : face\.load\.part/);
  assert.match(body, /bar: face\.aimPart\.map \{ \.load\(aim: \$0, mark: mark, loadColour\.colour\) \}/);
  assert.match(body, /words: face\.aim\.map/);
  // No ATP of today: "Open mTOR" under Tor, and VoiceOver's words are as they were.
  assert.match(body, /if face\.band == nil \{\s+Text\(WidgetFace\.open\)\.font\(Type\.sans\(14, \.bold\)\)/);
  assert.match(body, /accessibilityLabel\(face\.bodyWords\)/);
  // In one colour: no dotted line, and Tor keeps his arms on this widget only.
  assert.match(body, /if !oneColour \{ Membrane/);
  assert.equal(swift.split('armsInOneColour: true').length, 2);
  const sizes = [...(swift + read('apple/PhoneWidget/Parts.swift')).matchAll(/(?:Type\.sans|\.display)\((\d+)/g)].map(m => Number(m[1]));
  assert.ok(sizes.length > 20 && Math.min(...sizes) >= 14, 'a widget writes under 14');
});

// docs/watch-sync.md, "The two colours in the pack": the watch draws Load in the colour the iPhone chose.
test('the watch takes Load\u2019s colour from the pack, on the Body screen and in the round Load part, and one colour shows no choice', () => {
  const page = read('apple/Watch/Body/BodyPage.swift'), parts = read('apple/Widget/BodyWidgets.swift');
  const face = read('apple/FuelCore/Sources/FuelCore/Face/BodyFace.swift'), model = read('apple/Watch/WatchModel.swift');
  // One place reads the pack, and it is the first choice with no pack or none in it.
  assert.match(face, /public func coloured\(by pack: Pack\?\) -> BodyFace \{\s+var face = self\s+face\.loadColour = pack\?\.loadColour \?\? \.first/);
  assert.match(read('apple/FuelCore/Sources/FuelCore/Pack.swift'), /public var loadColour: LoadColour \{ LoadColour\(saved: colours\?\.load\) \}/);
  // The Body screen, each time it is drawn, and the face parts, from the pack the watch keeps.
  assert.match(page, /BodyFace\(pack\.body, live: model\.ready, slept: model\.slept, at: \.now\)\.coloured\(by: pack\)/);
  assert.match(face, /BodyFace\(body, live: live, slept: slept, at: \$0, timeZone: timeZone\)\.coloured\(by: pack\)/);
  assert.match(page, /LoadCellPart\(cell: LoadCell\(face\), choice: face\.loadColour, ground: ground/);
  assert.match(parts, /LoadCellPart\(cell: cell, choice: face\.loadColour, ground: ground/);
  // No watch file fixes a colour of Load or a card.
  assert.doesNotMatch(page + parts + read('apple/Widget/CellParts.swift'), /\.(grape|jade|spring|sunny|turquoise|night|soft|sunshine)\b|ScoreCard/);
  // A pack that changes only the colour has the round Load part drawn again. Other scores draw all three again.
  assert.match(model, /let \(before, colour\) = \(store\?\.pack\?\.body, store\?\.pack\?\.loadColour\)/);
  assert.match(model, /\} else if store\?\.pack\?\.loadColour != colour \{[^}]*reloadTimelines\(ofKind: BodyFace\.loadKind\)/);
  // One colour: a tinted watch face and the Lock Screen draw on `.tint`, where no choice shows.
  assert.match(parts, /let ground: CellGround = mode != \.fullColor \? \.tint : scheme == \.light \? \.light : \.black/);
  const lock = read('apple/PhoneWidget/Views.swift').split('struct LoadCircleView')[1];
  assert.match(lock, /LoadCellPart\(cell: LoadCell\(face\), ground: \.tint\)/);
  assert.doesNotMatch(lock, /loadColour|card/);
  assert.doesNotMatch(read('apple/PhoneWidget/PhoneWidgets.swift').split('struct LockWidget')[1], /CardGround|LargeGround|\.card\b/);
});

// docs/three-cells.md, "The two choices" and "Every colour, in one place".
test('the iPhone widgets take every colour of the cells from the shared code, and the two choices from one place', () => {
  const files = ['Parts', 'Views', 'PhoneWidgets', 'Shapes'].map(f => read(`apple/PhoneWidget/${f}.swift`)).join('\n');
  const cells = read('apple/Widget/CellParts.swift');
  // No widget fixes a card or a colour of Load: each reads `card` and `loadColour` of the face.
  assert.doesNotMatch(files + cells, /\.(grape|jade|spring|sunny|turquoise|night|soft|sunshine)\b/);
  assert.doesNotMatch(files, /Color\.violet|ground: \.violet|MitoPart|LoadPart\(|LoadDrawing|ScoreBar/);
  assert.match(read('apple/PhoneWidget/PhoneWidgets.swift'), /\.environment\(\\\.card, face\.card\)\s+\.environment\(\\\.loadColour, face\.loadColour\)/);
  assert.match(read('apple/FuelCore/Sources/FuelCore/Face/WidgetFace.swift'), /public var card = ScoreCard\.first\s+public var loadColour = LoadColour\.first/);
  // The cells name no colour of their own, but the white of an eye and of the sweat drop.
  assert.deepEqual([...cells.matchAll(/hex: 0x\w+|CellColour\(0x\w+/g)].map(m => m[0]), []);
  // The bar under Sleep has the cell's colour, and Load's aim has Load's, in place of pink and lime.
  const bar = read('apple/PhoneWidget/Parts.swift').split('struct ReadingBar')[1].split('\nstruct ')[0];
  assert.match(bar, /case \.slept\(let part, let colour\):\s+block\(0, part, oneColour \? \.white : Color\(colour\)\)/);
  assert.match(bar, /case \.load\(let aim, _, let colour\):\s+block\(aim\.lowerBound, aim\.upperBound, oneColour \? \.white\.opacity\(0\.4\) : Color\(colour\)\)/);
  assert.doesNotMatch(bar, /\.pink/);
  assert.match(bar, /card\.track/);
  assert.match(bar, /card\.aimEdge/);
  // The Lock Screen's Load circle is the cell in one colour, and Tor has no arms there.
  const views = read('apple/PhoneWidget/Views.swift');
  assert.match(views, /LoadCellPart\(cell: LoadCell\(face\), ground: \.tint\)/);
  assert.equal(views.split('place: .lockScreen').length, 3);
  for (const place of ['largeWidget', 'mediumWidget', 'smallWidget']) assert.ok(views.includes(`place: .${place}`), place);
});

// docs/three-cells.md, build task 4: the watch.
test('the watch draws the three cells from the shared code, Load in its chosen colour, and Tor without arms', () => {
  const page = read('apple/Watch/Body/BodyPage.swift'), parts = read('apple/Widget/BodyWidgets.swift'), tor = read('apple/Widget/TorPart.swift');
  // The Body screen: the three cells at one size, with one line. VoiceOver's words are as they were.
  assert.match(page, /score\("Sleep", face\.sleepWords\) \{\s+SleepCellPart\(cell: SleepCell\(face\), ground: ground, line: Self\.line\)/);
  assert.match(page, /score\("Load", face\.loadWords\) \{\s+LoadCellPart\(cell: LoadCell\(face\), choice: face\.loadColour, ground: ground, line: Self\.line\)/);
  assert.match(page, /score\(BodyScores\.name, face\.readyWords\) \{\s+TorPart\(\s+tor: Tor\(face\), full: true, ground: look == \.light \? \.light : \.black, line: Self\.line\)/);
  const [, wide, line] = page.match(/private static let \(cell, line\) = \(([\d.]+), ([\d.]+)\)/);
  // "the three stand 6 apart at 57 wide", with Tor's line of 1.7 on the watch.
  assert.match(read('docs/three-cells.md'), new RegExp(`the three stand 6 apart at ${Number(wide)} wide`));
  assert.match(read('docs/three-cells/source/set.py'), new RegExp(`2 if px > 70 else ${line}\\b`));
  // The round Load part: the same cell in Black, Light and one colour.
  assert.match(parts, /let ground: CellGround = mode != \.fullColor \? \.tint : scheme == \.light \? \.light : \.black\n\s+let cell = LoadCell\(face\)\n/);
  assert.match(parts, /LoadCellPart\(cell: cell, choice: face\.loadColour, ground: ground, line: Self\.line\)/);
  // It gets room for its line wherever its paint has one: on a light face, and for an old score and none on a black one.
  assert.match(parts, /\.padding\(cell\.paint\(face\.loadColour, on: ground\)\.line == nil \? 0 : Self\.line\)/);
  assert.doesNotMatch(parts, /\.padding\(ground == \.light/);
  assert.match(parts, /accessibilityLabel\(face\.loadWords\)/);
  // No watch view fixes Load's colour: each reads it from the face, which has the first one until the iPhone sends it.
  assert.doesNotMatch(page + parts + tor, /\.(grape|jade|spring|sunny|turquoise)\b/);
  assert.match(read('apple/FuelCore/Sources/FuelCore/Face/BodyFace.swift'), /public var loadColour = LoadColour\.first/);
  // Tor has no arms on the watch, and takes orange and red from the cells' colours, not the look's sun and coral.
  assert.doesNotMatch(page + parts, /pose:/);
  assert.match(tor, /Color\(CellLook\.colour\(band\)\)/);
  assert.doesNotMatch(tor, /band\?\.colour|\.sun\b|\.coral\b/);
  // The mitochondrion and the heart are gone from the apps.
  const core = 'apple/FuelCore/Sources/FuelCore/Face/';
  const swift = [page, parts, tor, read(core + 'Mito.swift'), read(core + 'LoadFace.swift'), read('apple/project.yml')].join('\n');
  assert.doesNotMatch(swift, /MitoPart|LoadPart\b|LoadDrawing|DrawingGround|struct Mito\b/);
  assert.deepEqual(readdirSync(new URL('../apple/Widget', import.meta.url)).filter(f => /^(Load|Mito)Part/.test(f)), []);
});

// docs/widget-cells.md: the app works out the aim from Tor's colour. wide.py drew the pictures from these days.
test('the wide widget is drawn with no Load aim on a day without ATP of today', () => {
  const days = read('docs/widget-cells/source/wide.py').match(/^DAYS = \{[\s\S]*?\}$/m)[0];
  const without = [...days.matchAll(/'(\w+)': dict\(((?:[^()]|\([^()]*\))*)\)/g)].filter(([, , day]) => /\br=None\b|\bold=True\b/.test(day));
  assert.deepEqual(without.map(([, name]) => name), ['none', 'noatp', 'old']);
  for (const [, name, day] of without) assert.match(day, /\baim=None\b/, name);
});

test('docs/widgets.md keeps the number of an old score in a solid line, and dashes only no score', () => {
  const rule = read('docs/widgets.md').split('\n').find(l => l.startsWith('- No score yet'));
  assert.match(rule, /An old score keeps its number in a dim Tor with a solid line and shut eyes/);
  assert.match(rule, /Only no score is dashed/);
  const { widgets, states } = drawTorWidgets();
  const old = widgets.filter(w => w.html.includes('Open mTOR'));
  assert.deepEqual(old.map(w => w.size), ['lock', 'small', 'medium']);
  for (const { size, html, tor } of old) {
    assert.ok(tor.includes('>72</text>'), `${size}: the old number`);
    assert.ok(!tor.includes('stroke-dasharray'), `${size}: a dashed line`);
    assert.equal(tor.split('q2.600 2.800').length, 3, `${size}: two shut eyes`);
    assert.ok(!html.includes('class="stk'), `${size}: a sticker`);
    if (size === 'lock') assert.ok(tor.includes('opacity="0.22"'), 'lock: the body at 22%');
    else assert.ok(tor.includes('fill="#1B1638" stroke="#8C84B8"'), `${size}: the dim colours`);
  }
  // No score yet, as the same script draws it on Today.
  const none = states.match(/<svg[^>]*viewBox="0 0 56 56"(?:(?!<\/svg>)[\s\S])*>--<\/text><\/svg>/)[0];
  assert.ok(none.includes('stroke-dasharray'), 'no score: dashed');
});

/* ---------- why ATP is what it is, read on the Mac (apple/why-atp.mjs) ---------- */
// Every number is made up, and no device is touched: a stand-in for xcrun answers.
const ATP_NOW = new Date(2030, 0, 15, 14, 20).getTime();
const atpRecord = (minutes, more) => ({ at: ATP_NOW - minutes * 60000, day: '2030-01-15', value: 40, morning: 72, band: 'Ease off',
  activity: { number: -0.36, mark: 'Lowering', readings: { today: -0.36 } },
  vitals: { number: -0.6, mark: 'Lowering', readings: { breathing: -0.6, hrv: 0.25, madeUpLater: 0.1 } },
  sleep: { number: 0, readings: {} }, watch: '1.0 (71)', phone: '1.0 (72)', ...more });
const atpFile = (...records) => ({ format: 'mtor-atp', version: 1, off: false, records });

test('the ATP script says in plain words which part leads, what each reading gave and how old it is', () => {
  const said = atp.words(atpFile(atpRecord(200, { value: 70 }), atpRecord(12)), ATP_NOW);
  // The record has the morning's word, from a watch app of before the live number's own ranges.
  assert.match(said, /^ATP 40, Low\. Worked out 12 minutes ago, Tue, Jan 15/);
  assert.deepEqual([0, 10, 20, 40, 50, 70, 80, 100].map(atp.rangeWord), ['Empty', 'Empty', 'Low', 'Low', 'Steady', 'Steady', 'Charged', 'Charged']);
  for (const line of ['The morning ATP that day was 72.', 'Vitals is the lowest part, and the lowest part leads.',
    'Activity -0.36, lowering', "  -0.36  Today's effort and active calories", '  Not known: The last 7 days of effort',
    'Vitals -0.60, lowering', '  -0.60  Breathing rate asleep', '  +0.25  Heart rate variability last night', '  +0.10  madeUpLater',
    'Sleep: nothing known, so it changed nothing.', 'Changes, newest first (2 of 2):', 'mTOR 1.0 (71) on the watch, 1.0 (72) on the iPhone.']) {
    assert.ok(said.split('\n').includes(line), `${line}\n---\n${said}`);
  }
  assert.doesNotMatch(said, /past the usual|, late -/);
  const up = atp.words(atpFile(atpRecord(12, { late: 9 })), ATP_NOW);
  assert.match(up, /^Staying up past the usual took 9 of the 100 off, after the three parts\.$/m);
  assert.match(up, /ATP 40  Activity -0\.36, Vitals -0\.60, Sleep 0, late -9$/m);
  const many = atpFile(...Array.from({ length: 14 }, (_, i) => atpRecord(i * 30)));
  assert.match(atp.words(many, ATP_NOW), /\(10 of 14\):[\s\S]*Add --all for the rest\./);
  assert.match(atp.words(many, ATP_NOW, true), /\(14 of 14\):/);
  assert.match(atp.words({ ...atpFile(), off: true }, ATP_NOW), /not connected to Apple Health/);
  assert.match(atp.words(atpFile(), ATP_NOW), /no ATP record from the last 7 days/);
  assert.deepEqual([0, 1, 59, 60, 47 * 60, 48 * 60].map(m => atp.ago(ATP_NOW - m * 60000, ATP_NOW)),
    ['just now', '1 minute ago', '59 minutes ago', '1 hour ago', '47 hours ago', '2 days ago']);
});

test('the ATP script names every reading that the watch sends', () => {
  const code = name => read(`apple/FuelCore/Sources/FuelCore/${name}.swift`), script = read('apple/why-atp.mjs');
  // In a list, one on each line, or put in by its name.
  const names = [...(code('LiveReady') + code('LiveInputs')).matchAll(/^ {12,16}"(\w+)": |night\["(\w+)"\] = /gm)].map(m => m[1] ?? m[2]);
  assert.equal(names.length, 13);
  for (const name of names) assert.match(script, new RegExp(`[{ ]${name}: ['"]`), name);
});

test('the ATP script copies one file, deletes its copy and says why when it cannot read', () => {
  const root = mkdtempSync(join(tmpdir(), 'atp-test-')), bin = join(root, 'bin'), temp = join(root, 'tmp'), calls = join(root, 'calls');
  try {
    mkdirSync(bin);
    mkdirSync(temp);
    const phone = udid => ({ properties: { hardware: { deviceType: 'iPhone', reality: 'physical', udid }, connection: { pairingState: 'paired' }, state: { name: 'Made up' } } });
    const older = { hardwareProperties: { deviceType: 'iPhone', udid: 'OLD' }, connectionProperties: { pairingState: 'paired' }, deviceProperties: { name: 'Made up' } };
    const run = ({ devices = [phone('ONE')], file = atpFile(atpRecord(5)), fails = '', env = {} } = {}) => {
      writeFileSync(join(root, 'devices.json'), JSON.stringify({ result: { devices } }));
      writeFileSync(join(root, 'file.json'), JSON.stringify(file));
      writeFileSync(join(root, 'fails'), fails);
      writeFileSync(calls, '');
      writeFileSync(join(bin, 'xcrun'), `#!/bin/bash
echo "$*" >>'${calls}'
kind=$2
while [[ $# -gt 0 ]]; do
  [[ $1 == --json-output ]] && json=$2
  [[ $1 == --destination ]] && to=$2
  shift
done
if [[ $kind == list ]]; then cp '${root}/devices.json' "$json"; exit; fi
cp '${root}/file.json' "$to"
if [[ -s '${root}/fails' ]]; then cat '${root}/fails' >&2; exit 1; fi
`);
      chmodSync(join(bin, 'xcrun'), 0o755);
      const { CI, GITHUB_ACTIONS, FUEL_IPHONE, ...clean } = process.env;
      const done = spawnSync(process.execPath, [fileURLToPath(new URL('../apple/why-atp.mjs', import.meta.url))],
        { encoding: 'utf8', env: { ...clean, PATH: `${bin}:/usr/bin:/bin`, TMPDIR: temp, ...env } });
      assert.deepEqual(readdirSync(temp), [], 'the copy is deleted');
      return { ...done, calls: readFileSync(calls, 'utf8') };
    };
    const good = run();
    assert.equal(good.status, 0, good.stderr);
    assert.match(good.stdout, /^ATP 40, Low/);
    // It lists, it copies from the phone, and it asks for nothing else.
    const asked = good.calls.trim().split('\n');
    assert.equal(asked.length, 2);
    assert.match(asked[0], /^devicectl list devices /);
    assert.match(asked[1], /^devicectl device copy from --device ONE .*--source Library\/Application Support\/Fuel\/ATP\/live\.json /);

    assert.match(run({ devices: [older] }).calls, /--device OLD /);
    assert.match(run({ devices: [], env: { FUEL_IPHONE: 'MINE' } }).calls, /^devicectl device copy from --device MINE /);
    const refused = (how, why) => {
      const { status, stdout, stderr } = run(how);
      assert.deepEqual([status, stdout], [1, '']);
      assert.match(stderr, why);
    };
    refused({ devices: [] }, /No paired iPhone found/);
    refused({ devices: [phone('ONE'), phone('TWO')] }, /More than one iPhone[\s\S]*ONE[\s\S]*TWO/);
    refused({ fails: 'ERROR: made up, new' }, /could not be copied[\s\S]*ERROR: made up, new/);
    refused({ file: { ...atpFile(), version: 2 } }, /from a newer mTOR/);
    refused({ file: { format: 'other' } }, /not an ATP file/);
    refused({ env: { CI: 'true' } }, /does not run in CI/);
  } finally { rmSync(root, { recursive: true, force: true }); }
  assert.match(atp.reason('The specified device was not found.'), /cannot be reached/);
  assert.match(atp.reason('The operation timed out.'), /cannot be reached/);
  assert.match(atp.reason('No such file or directory'), /no ATP file yet/);
  assert.match(atp.reason('Operation not permitted'), /Unlock it once after a restart/);
});

test('after midnight and before the night is in, Today and ATP do not say the watch was not worn', async () => {
  const app = openApp(), ahead = day({ ready: undefined, band: undefined, readyDiff: undefined, why: 'nightAhead' });
  const soon = { line: 'No ATP yet.', sub: 'It comes once your night’s sleep is in.', button: null };
  assert.deepEqual(message(app, { d: ahead }), soon);
  assert.deepEqual(message(app, { d: { ...ahead, readings: false } }), soon);
  const open = await openBody(k => bodyDay(k, { ready: undefined, band: undefined, why: 'nightAhead' }));
  await open.app.tap('readyOpen');
  const atp = words(open.app.screen());
  assert.match(atp, /No ATP today: your night’s sleep is not in yet\./);
  assert.match(atp, /Tonight Asleep by/);
  assert.doesNotMatch(atp, /Wear your watch|No sleep was recorded/);
});

test('one workout recorded by two apps is one row in My day', async () => {
  const walk = bodyDay('2030-01-15').workouts[0]; // the second record of it is marked by the app
  const two = k => bodyDay(k, { workouts: [...bodyDay(k).workouts, { ...walk, start: walk.start + 6e4, again: true }] });
  const { app } = await openBody(two);
  assert.equal(words(app.screen()).split('My day')[1].match(/Walk \d/g).length, 1);
});

test('a month of ATP more than 11 months old has the year on its last day only, with no tick beside it', () => {
  const app = openApp();
  setClock(app, '2030-03-10T12:00:00');
  const ticks = last => {
    const chart = app.run(`chartW=260;weekChart({span:'month',marks:Array.from({length:30},(_,i)=>({k:addDays('${last}',i-29),ready:60,band:'ok',load:8}))})`);
    return [...chart.matchAll(/<text [^>]*>((?:Jan|Feb)[^<]*)<\/text>/g)].map(m => m[1]);
  };
  assert.deepEqual(ticks('2030-02-28'), ['Jan 31', 'Feb 7', 'Feb 14', 'Feb 21', 'Feb 28']);
  assert.deepEqual(ticks('2029-02-28'), ['Jan 31', 'Feb 7', 'Feb 14', 'Feb 28, 2029']);
});

test('Today says the year of a day more than 11 months old under its title, not in it', () => {
  const app = openApp();
  setClock(app, '2030-03-10T12:00:00');
  const title = k => app.run(`window.fuelHealth={};ui.bodyDay='${k}';vToday()`).match(/<h1>(.*?)<\/h1>.*?<p>(.*?)<\/p>/s).slice(1);
  assert.deepEqual(title('2030-02-04'), ['Feb 4', 'Monday']);
  assert.deepEqual(title('2029-02-04'), ['Feb 4', 'Sunday, 2029']);
});

test('Today says the goal weight is reached, on today only, until it is answered', async () => {
  const { app } = await openBody();
  app.run("S.settings.unit='kg';S.targets.goal='lose';S.targets.goalKg=80;S.weights[today()]=79;S.weights[addDays(today(),-2)]=79;save();render()");
  assert.match(words(app.screen()), /Your 7-day average reached your 80 kg goal on .*Switch to Maintain Keep losing/);
  await app.tap('bodyStep', { n: '-1' });
  assert.doesNotMatch(words(app.screen()), /reached your 80 kg goal/);
  await app.tap('bodyStep', { n: '1' });
  await app.tap('goalKeep');
  assert.doesNotMatch(words(app.screen()), /reached your 80 kg goal/);
});

// ---------- opening mTOR before the night is read ----------
// What the phone answers while it reads Apple Health on a morning (BodyScreen.Reply.shown): the scores of the day before.
const yesterdays = (k, waits) => ({ ...bodyDay('2030-01-14'), k, of: '2030-01-14', updating: true, waits, at: new Date(2030, 0, 14, 22, 10).getTime(), tonight: undefined });

test('while Apple Health is read in the morning, the last scores stay with their day', async () => {
  const { app } = made();
  setClock(app, '2030-01-15T07:53:00');
  const arrives = reply => app.context.window.fuelBody(JSON.stringify(reply));
  await app.tap('tab', { t: 'today' });
  arrives(yesterdays('2030-01-15', 'reading'));
  let said = words(app.screen());
  assert.match(said, /Reading Apple Health…/);
  assert.match(said, /These are your last scores, from yesterday at 10:10 PM\./);
  assert.match(said, /Health that day, against usual/);
  assert.doesNotMatch(said, /No readings yet|Wear your watch|Updating your readings/);
  assert.ok(!app.screen().includes('data-a="bodyReread"'));

  arrives(yesterdays('2030-01-15', 'failed'));
  said = words(app.screen());
  assert.match(said, /Apple Health could not be read\. Try again\./);
  assert.match(said, /from yesterday at 10:10 PM/);
  assert.ok(app.screen().includes('data-a="bodyReread"'));

  arrives(bodyDay('2030-01-15'));
  assert.doesNotMatch(words(app.screen()), /last scores/);
});

test('Try again after a failed read asks for Apple Health and the day again', async () => {
  const reads = [], { app, phone } = made(bodyStorage(), { ...bodyPhone(), read: since => reads.push(since) });
  setClock(app, '2030-01-15T07:53:00');
  await app.context.window.fuelHealthRead(JSON.stringify({ ok: false }));
  await app.tap('tab', { t: 'today' });
  app.context.window.fuelBody(JSON.stringify(yesterdays('2030-01-15', 'failed')));
  reads.length = phone.asked.length = 0;
  await app.tap('bodyReread');
  assert.equal(reads.length, 1);
  assert.deepEqual(phone.asked, ['2030-01-15']);
});

test('with no last scores, a read under way is one line and no row of dashes', async () => {
  const { app } = await openBody(k => ({ ...emptyDay(k), updating: true, waits: 'reading' }));
  assert.match(words(app.screen()), /Reading Apple Health…/);
  assert.ok(!app.screen().includes('hrows') && !app.screen().includes('class="cell"'));
});

test('a return to mTOR asks for Today again, and a locked phone does not wipe it meanwhile', async () => {
  const { app, phone, k } = await openBody();
  const before = app.screen();
  app.context.document.hidden = true;
  app.context.window.fuelScoresChanged(); // the watch sent something, and the files are closed
  app.context.window.fuelBody(JSON.stringify({ ok: false, k }));
  assert.equal(app.screen(), before);

  app.context.document.hidden = false;
  phone.asked.length = 0;
  app.fire('visibilitychange', {});
  assert.deepEqual(phone.asked, [k]);
  // looked at, a day that fails says so
  app.context.window.fuelBody(JSON.stringify({ ok: false, k }));
  assert.match(words(app.screen()), /Today could not be worked out\. Unlock the phone, then try again\./);
});

test('a read that failed has Today ask again, as nothing else follows it', async () => {
  const { app, phone, k } = await openBody();
  phone.asked.length = 0;
  await app.context.window.fuelHealthRead(JSON.stringify({ ok: false }));
  assert.deepEqual(phone.asked, [k]);
});

test('when Apple Health gives nothing at all, Today says where to look', async () => {
  const { app } = await openBody(emptyDay);
  app.run('S.healthRead={at:Date.now(),none:true};render()');
  assert.match(words(app.screen()), /No readings yet\. No Health data found\. Check Settings, Health, Data Access\./);
});

test('a phone that has read Apple Health stays connected when the browser storage is lost', () => {
  const at = Date.now(), phone = { ...bodyPhone(), last: () => ({ at }) }, packs = [];
  const watch = { waiting: () => [], added() {}, pack: (text, scores) => packs.push(scores), erased() {} };
  const { app } = made(memoryStorage(), phone, watch);
  assert.doesNotMatch(words(app.screen()), /Connect Apple Health/);
  assert.equal(phone.asked.length, 1);
  assert.deepEqual(packs, [true], 'the watch and the widgets keep their scores');
  // one that never read it is still asked to connect
  const fresh = made(memoryStorage(), { ...bodyPhone(), last: () => null });
  assert.match(words(fresh.app.screen()), /Connect Apple Health/);
});

test('a file that opens late, with the browser storage lost, still sends the watch its scores', () => {
  let locked = true;
  const packs = [], files = memoryStorage();
  const file = { ...files, getItem: k => { if (locked) throw new Error('locked'); return files.getItem(k); } };
  // while the phone is locked it cannot say either that Apple Health was read
  const phone = { ...bodyPhone(), last: () => (locked ? null : { at: Date.now() }) };
  const watch = { waiting: () => [], added() {}, pack: (text, scores) => packs.push(scores), erased() {} };
  const app = openApp(memoryStorage(), undefined, file, watch, phone);
  assert.match(app.screen(), /mTOR did not open/);
  assert.deepEqual(packs, []);
  locked = false;
  app.fire('visibilitychange');
  assert.doesNotMatch(words(app.screen()), /did not open|Connect Apple Health/);
  assert.deepEqual(packs, [true]);
});

// A workout is called by its kind (`kindOf` in page/today.js). The app gives the name Load goes by, and `kind` where
// that name says only "Workout". Made up.
const myDayRows = app => [...app.screen().matchAll(/<button class="row"[^>]*data-id="workout"[\s\S]*?<\/button>/g)].map(m => m[0]);

test('My day calls each workout by its kind, with its drawing: jump rope, weights and an unknown kind', async () => {
  const { app, k } = await openBody();
  const at = time => +new Date(`${k}T${time}:00`);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k, { workouts: [
    { name: 'Workout', kind: 'Jump rope', load: 10.2, start: at('08:57'), end: at('09:30') },
    { name: 'Strength training', load: 6.1, start: at('12:00'), end: at('12:40') },
    { name: 'Workout', load: 2.4, start: at('18:00'), end: at('18:20') },
  ] })));
  const rows = myDayRows(app);
  assert.equal(rows.length, 3, 'each has its row');
  // the name is in the row's words, so VoiceOver reads the kind. The drawing is hidden from it
  [['Jump rope', '10.2', 'rope', 'sun'], ['Weights', '6.1', 'weights', 'lilac'], ['Workout', '2.4', 'general', 'pink']].forEach(([kind, load, icon, ground], i) => {
    assert.match(words(rows[i]), new RegExp(`^${kind} [\\d:]+.*${load.replace('.', '\\.')} Load \\. Open ${kind}$`));
    assert.ok(rows[i].includes(`<span class="bi wk-${ground}" data-workout="${icon}" aria-hidden="true">`), `${kind} has the ${icon} drawing on ${ground}`);
    assert.ok(rows[i].includes(app.run(`WORKOUT_ICONS.${icon}[1]`)), `${kind} has what ${icon} draws behind Tor`);
  });
});

test('every kind with a drawing is one the app can say, and Walking, Running and Cycling are put in plain words', () => {
  const { app } = made();
  const swift = path => read('apple/' + path);
  const names = [...swift('Phone/Health/HealthReader.swift').split('private static func name(')[1].matchAll(/: "([^"]+)"/g)].map(m => m[1]);
  const kinds = [...swift('FuelCore/Sources/FuelCore/WorkoutKind.swift').matchAll(/\d+: "([^"]+)"/g)].map(m => m[1]);
  assert.ok(names.length > 25 && kinds.length > 40, `${names.length} names, ${kinds.length} kinds`);
  const said = [...names.map(name => app.run(`kindOf(${JSON.stringify({ name })})`)), ...kinds];
  for (const [kind, icon] of Object.entries(app.json('KIND_ICONS'))) {
    assert.ok(said.includes(kind), `${kind} is a kind the app says`);
    assert.ok(app.run(`!!WORKOUT_ICONS[${JSON.stringify(icon)}]`), `${icon} is drawn`);
  }
  assert.deepEqual(['Walking', 'Running', 'Cycling', 'Hiking', 'Swimming', 'Strength training', 'Interval training', 'Yoga', 'Workout']
    .map(name => app.run(`kindOf({name:'${name}'})`)), ['Walk', 'Run', 'Bike', 'Hike', 'Swim', 'Weights', 'HIIT', 'Yoga', 'Workout']);
});

// docs/design/dec30-workout-icons, set B: Tor doing each kind of workout
test('every kind the app can say has a drawing, and an unknown kind has the general one', () => {
  const { app } = made();
  const swift = path => read('apple/' + path);
  const names = [...swift('Phone/Health/HealthReader.swift').split('private static func name(')[1].matchAll(/: "([^"]+)"/g)].map(m => m[1]);
  const kinds = [...swift('FuelCore/Sources/FuelCore/WorkoutKind.swift').matchAll(/\d+: "([^"]+)"/g)].map(m => m[1]);
  const drawn = app.json('Object.keys(WORKOUT_ICONS)');
  assert.equal(drawn.length, 17);
  const icon = w => app.run(`workoutIcon(${JSON.stringify(w)})`);
  for (const name of names) assert.ok(drawn.includes(icon({ name })), `${name} has a drawing`);
  for (const kind of kinds) assert.ok(drawn.includes(icon({ name: 'Workout', kind })), `${kind} has a drawing`);
  // the kinds the set was drawn for, by the name Apple Health gives or the kind the app keeps
  const own = { 'Jump rope': 'rope', 'Strength training': 'weights', Running: 'run', Walking: 'walk', Cycling: 'bike', Swimming: 'swim', Rowing: 'row',
    Elliptical: 'elliptical', Stairs: 'stairs', 'Interval training': 'hiit', 'Core training': 'core', Yoga: 'yoga', Flexibility: 'yoga', Boxing: 'boxing',
    Tennis: 'tennis', Pickleball: 'tennis', Soccer: 'soccer', Hiking: 'hike' };
  for (const [name, key] of Object.entries(own)) assert.equal(icon(names.includes(name) ? { name } : { name: 'Workout', kind: name }), key, name);
  assert.deepEqual([...new Set(Object.values(own)), 'general'].sort(), [...drawn].sort(), 'each of the 17 is used');
  // no kind, a kind with no drawing of its own, and one Apple adds later
  for (const w of [{ name: 'Workout' }, { name: 'Golf' }, { name: 'Workout', kind: 'Curling' }, { name: 'Workout', kind: 'A kind made up here' }])
    assert.equal(icon(w), 'general', JSON.stringify(w));
  assert.equal(icon({ name: 'Running', fuel: true }), 'weights', 'a workout done in mTOR is lifting');
  assert.match(app.run(`workoutBadge('a drawing made up here')`), /^<span class="bi wk-pink" data-workout="general" aria-hidden="true">/);
});

test('each workout drawing has its own shape, Tor in flat lime, a ground of its family, and no letters', () => {
  const { app } = made();
  const icons = app.json('Object.entries(WORKOUT_ICONS).map(([key,[ground,under,tor,over]])=>[key,ground,under,tor,over])');
  const grounds = { sun: ['rope', 'run', 'elliptical', 'stairs', 'hiit'], lilac: ['weights', 'core', 'boxing'], aqua: ['walk', 'bike', 'swim', 'row', 'hike'],
    pink: ['yoga', 'tennis', 'soccer', 'general'] };
  const css = read('page/today.css');
  for (const [ground, keys] of Object.entries(grounds)) {
    assert.deepEqual(icons.filter(i => i[1] === ground).map(i => i[0]).sort(), [...keys].sort(), ground);
    assert.ok(css.includes(`.wk-${ground}{background:var(--${ground})}`), `${ground} is a ground`);
  }
  // told apart by shape: what is drawn around Tor differs in every one, and so does where and how Tor stands
  assert.equal(new Set(icons.map(i => i[2] + i[4])).size, 17);
  assert.equal(new Set(icons.map(i => i[3])).size, 17);
  for (const [key, , under, tor, over] of icons) {
    assert.ok((under + over).length > 100, `${key} has a prop`);
    // Tor is the app's lime, flat: docs/three-cells.md, "The finish is plain"
    assert.match(tor, /<path d="M[^"]+Z" style="fill:var\(--lime\);stroke:var\(--ink\)"/, `${key} has Tor in lime`);
    assert.doesNotMatch(under + tor + over, /[Gg]radient|clip-path|opacity/, `${key} is flat`);
    assert.doesNotMatch(under + tor + over, /<text|<image|<use|\p{Extended_Pictographic}/u, `${key} has no letters, symbols or emoji`);
  }
  assert.match(app.run(`workoutBadge('weights','white')`), /^<span class="bi wk-white" data-workout="weights"/);
});

// docs/body.md, "Past midnight": the day goes on until the new night is in, and the app says so with `still`.
test('past midnight Today stays on the day before until the new night is in', async () => {
  const MON = '2030-01-14';
  const { app, phone } = await atpPage({ liveNow: liveNow(MON, local(14, 23, 40)) }, { clock: MON + 'T23:50:00', open: false });
  assert.match(words(app.screen()), /^Today Mon, Jan 14 /);
  setClock(app, TUE + 'T00:20:00');
  phone.asked.length = 0;
  app.run('rollDay()');
  assert.deepEqual(phone.asked, [TUE], 'it asks for the new date, so that the answer can end the day');
  // also before the answer: the screen does not go empty for a moment
  assert.match(words(app.screen()), /^Today Mon, Jan 14, until you sleep /);
  const answer = more => app.context.window.fuelBody(JSON.stringify({ ...bodyDay(MON, { week: atpDays(MON), liveNow: liveNow(MON, local(15, 0, 10), 39) }), ...more }));
  answer({ still: TUE });
  assert.match(words(app.screen()), /^Today Mon, Jan 14, until you sleep /);
  assert.doesNotMatch(words(app.screen()), /No ATP|that day/);
  assert.match(app.screen(), /data-n="-1"/);
  assert.doesNotMatch(app.screen(), /data-n="1"/, 'there is no day after it yet');
  // the day goes on with its live number and its morning line, and the pages behind Today ask for the same day
  assert.equal(morningLine(app), 'This morning 72, which sets the aim');
  await app.tap('readyOpen');
  assert.match(words(app.screen()), /Right now Low As of 12:10 AM\..*This morning.*Last 7 days/);
  await app.tap('readyClose');
  await app.tap('cardOpen', { id: 'sleep' });
  assert.equal(phone.sleeps.at(-1), MON);
  // the new night is in, and the open page moves on with it
  app.context.window.fuelBody(JSON.stringify(bodyDay(TUE, { week: atpDays(TUE) })));
  assert.equal(phone.sleeps.at(-1), TUE);
  await app.tap('cardClose');
  assert.match(words(app.screen()), /^Today Tue, Jan 15 /);
  assert.doesNotMatch(words(app.screen()), /until you sleep/);
  await app.tap('bodyStep', { n: '-1' });
  assert.match(words(app.screen()), /^Mon, Jan 14 Yesterday |^Jan 14 Yesterday |Yesterday/);
});

test('past midnight the day is over when the app says so, and a day with no ATP ends there', async () => {
  const MON = '2030-01-14', noATP = { ready: undefined, band: undefined, why: 'nightAhead' };
  for (const more of [{}, noATP]) {
    const { app } = await atpPage(more, { clock: MON + 'T23:50:00', open: false });
    setClock(app, TUE + 'T00:20:00');
    app.run('rollDay()');
    app.context.window.fuelBody(JSON.stringify(bodyDay(TUE, { week: atpDays(TUE), ...noATP })));
    assert.match(words(app.screen()), /^Today Tue, Jan 15 .*No ATP yet\. It comes once your night’s sleep is in\./);
  }
});

test('past midnight a phone that is locked leaves the day as it is', async () => {
  const MON = '2030-01-14';
  const { app } = await atpPage({}, { clock: MON + 'T23:50:00', open: false });
  setClock(app, TUE + 'T00:20:00');
  app.run('rollDay()');
  app.context.window.fuelBody(JSON.stringify({ ok: false, k: TUE }));
  assert.match(words(app.screen()), /^Today Mon, Jan 14, until you sleep /);
});

test('past midnight Today keeps a workout that is not started, and shows one done after midnight as done', async () => {
  const MON = '2030-01-14', walk = bodyDay(MON).workouts.filter(w => w.name === 'Walk');
  const { app } = await atpPage({ workouts: walk }, { clock: MON + 'T23:50:00', open: false });
  addProgramTo(app);
  const name = firstDay(app), says = () => words(app.screen());
  assert.match(says(), new RegExp(`Start ${name}`));
  setClock(app, TUE + 'T00:20:00');
  app.run('rollDay()');
  const answer = () => app.context.window.fuelBody(JSON.stringify({ ...bodyDay(MON, { week: atpDays(MON), workouts: walk }), still: TUE }));
  for (const step of [() => {}, answer]) {
    step();
    assert.match(says(), new RegExp(`^Today Mon, Jan 14, until you sleep .*Start ${name}`));
  }
  // its sets have the new date, and Today does not go on to the next workout
  trainedOn(app, TUE);
  app.run('render()');
  assert.doesNotMatch(says(), /Start |Continue |Not done yet/);
  assert.match(says(), new RegExp(`My day.*${name} \\d+ sets`));
  // a day before it still has no planned one
  await app.tap('bodyStep', { n: '-1' });
  assert.doesNotMatch(says(), /Start |Not done yet/);
});

test('a page next looked at after more than one midnight does not say that the old day goes on', async () => {
  const { app } = await atpPage({}, { clock: '2030-01-13T23:50:00', open: false });
  setClock(app, TUE + 'T09:00:00');
  app.run('rollDay()');
  assert.match(words(app.screen()), /^Today Tue, Jan 15 /);
  assert.doesNotMatch(words(app.screen()), /until you sleep/);
});

// The morning note on Today (docs/design/dec29-sleep-causes, section 3, pictures 05 and 07). The made-up night ends at 6:47 AM.
const noteOf = (app, k) => app.json(`S.mornings['${k}'] || null`);
const stored = (app, k) => (JSON.parse(app.localStorage.getItem('fuel.v1')).mornings || {})[k] || null;
const asks = app => /id="mnote"/.test(app.screen());
// what the night gave: the three scores, the readings and the week
const held = app => !/class="cell"|Health today|Last 7 days|class="[^"]*bodywarn/.test(app.screen());
const pressed = app => [...app.screen().matchAll(/data-q="(\w+)" data-v="(\d)" class="on" aria-pressed="true"/g)].map(m => m[1] + ' ' + m[2]);

test('under 4 hours after waking Today asks the three questions where the scores will be, and holds the scores, the readings and the week back', async () => {
  const { app } = await openNote('08:00');
  assert.match(words(app.screen()), /^Today .* Before your scores How did you wake up\? Skip How rested do you feel\? 1 2 3 4 5 1 worn out 5 fully rested Drinks last night\? Yes No Ill today\? Yes No Show my scores My day Walk /);
  assert.ok(held(app), 'no score, no reading and no week');
  assert.doesNotMatch(words(app.screen()), /Sleep|ATP|Heart rate variability|84|72/);
  assert.match(app.screen(), /id="myday"/, 'My day stays');
  assert.deepEqual(pressed(app), [], 'nothing is chosen at the start');
  assert.equal((app.screen().match(/aria-pressed="false"/g) || []).length, 9);
  // Skip comes before the questions, so it is on the first screen
  assert.ok(app.screen().indexOf('data-a="noteSkip"') < app.screen().indexOf('data-a="noteSet"'));
  assert.equal((app.screen().match(/btn pri/g) || []).length, 1, 'one filled button');
  assert.equal((app.screen().match(/<h1/g) || []).length, 1);
  assert.doesNotMatch(app.bar() + app.screen(), /badge[^>]*>[^<]*note/i);
});

test('three taps and "Show my scores" store the answers and show the scores at once; a tap on a chosen answer clears it', async () => {
  const { app, k } = await openNote('08:00');
  await app.tap('noteSet', { q: 'rested', v: '4' });
  await app.tap('noteSet', { q: 'drinks', v: '1' });
  await app.tap('noteSet', { q: 'ill', v: '0' });
  assert.deepEqual(pressed(app), ['rested 4', 'drinks 1', 'ill 0']);
  assert.equal(noteOf(app, k), null, 'nothing is stored before the button');
  assert.ok(held(app));
  await app.tap('noteSet', { q: 'drinks', v: '0' });
  assert.deepEqual(pressed(app), ['rested 4', 'drinks 0', 'ill 0'], 'the other answer takes its place');
  await app.tap('noteSet', { q: 'drinks', v: '0' });
  assert.deepEqual(pressed(app), ['rested 4', 'ill 0'], 'a tap on a chosen answer clears it');
  await app.tap('noteDone');
  const at = app.run('Date.now()');
  assert.deepEqual(noteOf(app, k), { at, rested: 4, ill: false });
  assert.deepEqual(stored(app, k), { at, rested: 4, ill: false }, 'saved at once, and the open question has no field');
  assert.ok(!asks(app) && !held(app), 'the scores show at once');
  assert.match(words(app.screen()), /Sleep .* ATP .* Health today, against usual .* Last 7 days/);
});

test('a question left open is stored as nothing: never false, never 0', async () => {
  for (const [taps, want] of [[[['ill', '1']], { ill: true }], [[['rested', '1']], { rested: 1 }], [[['drinks', '0']], { drinks: false }], [[['rested', '5'], ['rested', '5']], {}]]) {
    const { app, k } = await openNote('08:00');
    for (const [q, v] of taps) await app.tap('noteSet', { q, v });
    await app.tap('noteDone');
    const { at, ...rest } = stored(app, k);
    assert.deepEqual(rest, want);
    assert.equal(typeof at, 'number');
  }
  // an answer the page does not offer changes nothing
  const { app } = await openNote('08:00');
  for (const d of [{ q: 'rested', v: '0' }, { q: 'rested', v: '6' }, { q: 'rested', v: '2.5' }, { q: 'at', v: '1' }, { q: 'constructor', v: '1' }]) await app.tap('noteSet', d);
  assert.deepEqual(pressed(app), []);
  assert.equal(app.json('ui.note || null'), null);
});

test('Skip is one tap, stores the day with its time alone, shows the scores at once and is never asked again that day', async () => {
  const storage = bodyStorage();
  const { app, k } = await openNote('08:00', bodyDay, storage);
  await app.tap('noteSet', { q: 'rested', v: '2' });
  await app.tap('noteSkip');
  assert.deepEqual(stored(app, k), { at: app.run('Date.now()') }, 'a skip keeps no answer');
  assert.ok(!asks(app) && !held(app));
  const again = await openNote('08:30', bodyDay, storage);
  assert.ok(!asks(again.app) && !held(again.app), 'opened again the same morning');
  // "Show my scores" with nothing chosen skips too
  const other = await openNote('08:00');
  await other.app.tap('noteDone');
  assert.deepEqual(stored(other.app, other.k), { at: other.app.run('Date.now()') });
  assert.ok(!asks(other.app) && !held(other.app));
});

test('the note is asked up to 4 hours after waking, and not after', async () => {
  for (const [time, due] of [['06:47', true], ['10:46', true], ['10:47', false], ['12:00', false], ['06:46', false]]) {
    const { app } = await openNote(time);
    assert.equal(asks(app), due, time);
    assert.equal(held(app), due, time);
  }
});

test('the note is not asked with no night, with no sleep recorded, without Apple Health, on an earlier day or with the switch off', async () => {
  const none = await openNote('08:00', emptyDay);
  assert.ok(!asks(none.app), 'no readings');
  const ahead = await openNote('08:00', bodyDay, bodyStorage(), { sleep: undefined, asleep: undefined, bed: undefined, wake: undefined, ready: undefined, band: undefined, why: 'nightAhead' });
  assert.ok(!asks(ahead.app), 'the night is not in yet');
  assert.match(words(ahead.app.screen()), /It comes once your night’s sleep is in\./);
  const noSleep = await openNote('08:00', bodyDay, bodyStorage(), { sleep: undefined, asleep: undefined });
  assert.ok(!asks(noSleep.app), 'no sleep recorded');
  const failed = await openNote('08:00', k => ({ ok: false, k }));
  assert.ok(!asks(failed.app));
  // the last scores of a day before, while the readings are read again
  const before = await openNote('08:00', bodyDay, bodyStorage(), { updating: true, of: '2020-01-01' });
  assert.ok(!asks(before.app));

  const unlinked = await openNote('08:00', bodyDay, memoryStorage());
  assert.ok(!asks(unlinked.app), 'Apple Health is not connected');
  assert.match(words(unlinked.app.screen()), /Connect Apple Health\./);

  const { app, k } = await openNote('08:00');
  assert.ok(asks(app));
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('bodyKey()');
  assert.notEqual(y, k);
  app.context.window.fuelBody(JSON.stringify({ ...bodyDay(y), wake: app.run('Date.now()') - 36e5 }));
  assert.ok(!asks(app) && !held(app), 'an earlier day shows its scores');
  assert.equal(noteOf(app, y), null);
  await app.tap('bodyStep', { n: '1' });
  assert.ok(asks(app), 'back on today it still waits');

  app.run('S.settings.morningNote = false; render()');
  assert.ok(!asks(app) && !held(app));
});

test('a note he is answering stays when the 4 hours end, and the answers stay when the day is read again', async () => {
  const { app, k } = await openNote('10:40');
  await app.tap('noteSet', { q: 'rested', v: '3' });
  setClock(app, `${k}T10:50:00`);
  app.context.window.fuelBody(JSON.stringify(bodyDay(k)));
  assert.ok(asks(app) && held(app));
  assert.deepEqual(pressed(app), ['rested 3']);
  await app.tap('noteDone');
  assert.deepEqual(stored(app, k), { at: app.run('Date.now()'), rested: 3 });
  assert.ok(!asks(app) && !held(app));
});

test('a page of scores left open from the day before is held back while the note waits; a workout’s page still opens from My day', async () => {
  for (const state of ["ui.card = { id: 'sleep' }", "ui.card = { id: 'hrv' }", 'ui.ready = true', "ui.span = 'week'"]) {
    const { app } = await openNote('08:00');
    app.run(state + '; render()');
    assert.ok(asks(app) && held(app), state);
    assert.doesNotMatch(words(app.screen()), /Sleep|ATP|Heart rate variability/, state);
    await app.tap('noteSkip');
    assert.ok(!asks(app), state);
    assert.match(words(app.screen()), /Sleep|ATP|Heart rate variability|Last 7 days/, state + ': what was open shows at once');
  }
  const { app } = await openNote('08:00');
  await app.tap('cardOpen', { id: 'workout', w: app.screen().match(/data-id="workout" data-w="([^"]*)"/)[1], name: 'Walk' });
  assert.ok(!asks(app));
  assert.match(words(app.screen()), /^[^]*Walk/);
  assert.doesNotMatch(words(app.screen()), /Before your scores/);
  await app.tap('cardClose');
  assert.ok(asks(app) && held(app), 'back on Today the note still waits');
});

// A week page left open on Today overnight. The app answers the day and the week in any order. `atp`: opened from ATP
// opened, `back`: from the day before
const MON = '2030-01-14', SUN = '2030-01-13';
const weekLeftOpen = async ({ atp = false, back = false } = {}) => {
  const { app, phone } = made();
  setClock(app, MON + 'T12:00:00');
  app.run('S.settings.morningNote = true');
  await app.tap('tab', { t: 'today' });
  const answer = (k, more) => app.context.window.fuelBody(JSON.stringify(bodyDay(k, { week: atpDays(k), ...more })));
  const week = k => app.context.window.fuelBodyWeek(JSON.stringify(bodyWeek(k, { title: 'The week of ' + k })));
  answer(MON);
  if (back) { await app.tap('bodyStep', { n: '-1' }); answer(SUN); }
  if (atp) await app.tap('readyOpen');
  await app.tap('bodyWeekOpen');
  week(MON);
  assert.match(app.screen(), new RegExp('The week of ' + MON));
  phone.asked.length = phone.spans.length = 0;
  return { app, phone, answer, week };
};
const waitsForDay = app => /Working out these days/.test(app.screen()) && !/wkchart|The week of/.test(app.screen());

test('a week page left open overnight asks for the new day too, and holds the week back until that answer and the note', async () => {
  for (const atp of [false, true]) {
    const { app, phone, answer, week } = await weekLeftOpen({ atp });
    setClock(app, TUE + 'T08:00:00');
    app.context.document.hidden = false;
    app.fire('visibilitychange');
    assert.ok(phone.asked.includes(TUE) && phone.spans.includes('week'), 'both are asked');
    assert.ok(waitsForDay(app), 'the old week goes with the old day');
    week(TUE);
    assert.ok(waitsForDay(app) && !asks(app), 'the week came first');
    answer(TUE);
    assert.ok(asks(app) && held(app));
    assert.doesNotMatch(app.screen(), /wkchart|The week of/);
    await app.tap('noteSkip');
    assert.match(app.screen(), new RegExp('The week of ' + TUE), 'the week page is still the open one');
  }
});

test('a week page open as the day rolls over in front holds new readings back until the day says the night is in', async () => {
  const { app, phone, answer, week } = await weekLeftOpen();
  setClock(app, TUE + 'T00:00:30');
  app.run('rollDay()');
  assert.deepEqual([phone.asked, phone.spans], [[TUE], ['week']]);
  assert.ok(waitsForDay(app));
  week(MON);
  answer(MON, { still: TUE });
  assert.match(app.screen(), new RegExp('The week of ' + MON), 'the day goes on');

  setClock(app, TUE + 'T07:30:00');
  phone.asked.length = phone.spans.length = 0;
  app.context.window.fuelScoresChanged();
  assert.deepEqual([phone.asked, phone.spans], [[TUE], ['week']]);
  week(TUE);
  assert.match(app.screen(), new RegExp('The week of ' + MON), 'the page is left as it was');
  assert.doesNotMatch(app.screen(), new RegExp('The week of ' + TUE));
  answer(TUE);
  assert.ok(asks(app) && held(app));
});

test('a week page opened from an earlier day asks for today too, and shows the note before this morning’s week', async () => {
  for (const atp of [false, true]) {
    const { app, phone, answer, week } = await weekLeftOpen({ atp, back: true });
    setClock(app, TUE + 'T08:00:00');
    app.context.document.hidden = false;
    app.fire('visibilitychange');
    assert.ok(phone.asked.includes(SUN) && phone.asked.includes(TUE), 'the chosen day and today');
    week(TUE);
    assert.ok(waitsForDay(app) && !asks(app), 'the week came first');
    answer(SUN);
    assert.ok(waitsForDay(app) && !asks(app), 'the earlier day decides nothing');
    answer(TUE);
    assert.ok(asks(app) && held(app));
    assert.doesNotMatch(app.screen(), /wkchart|The week of/);
    await app.tap('noteSkip');
    assert.match(app.screen(), new RegExp('The week of ' + TUE));
    assert.ok(stored(app, TUE) && !stored(app, SUN), 'the note is today’s');
  }
});

test('opening a week from an earlier day asks for today first, and the arrows of the note leave that week', async () => {
  const { app, phone, answer, week } = await weekLeftOpen();
  await app.tap('bodyWeekClose');
  await app.tap('bodyStep', { n: '-1' });
  answer(SUN);
  // midnight passes and the night ends on the earlier day's page, where only that day is asked for
  setClock(app, TUE + 'T08:00:00');
  app.run('rollDay()');
  phone.asked.length = 0;
  await app.tap('bodyWeekOpen');
  assert.deepEqual(phone.asked, [SUN, TUE]);
  week(TUE);
  assert.ok(waitsForDay(app));
  answer(TUE);
  assert.ok(asks(app) && held(app));
  await app.tap('bodyStep', { n: '-1' });
  assert.ok(!asks(app), 'the day before shows its own page');
  assert.match(words(app.screen()), /^Jan 14 Yesterday /);
  assert.doesNotMatch(app.screen(), /wkchart|The week of/);
});

test('a week page stops waiting when the new day could not be worked out, and not while the phone is locked', async () => {
  const { app, week } = await weekLeftOpen();
  setClock(app, TUE + 'T08:00:00');
  app.run('rollDay()');
  week(TUE);
  const failed = () => app.context.window.fuelBody(JSON.stringify({ ok: false, k: TUE }));
  app.context.document.hidden = true;
  failed();
  assert.ok(waitsForDay(app));
  app.context.document.hidden = false;
  failed();
  assert.match(app.screen(), new RegExp('The week of ' + TUE));
});

test('a week page does not wait for the day once the note is off', async () => {
  const { app, week } = await weekLeftOpen();
  app.run('S.settings.morningNote = false');
  setClock(app, TUE + 'T08:00:00');
  app.run('rollDay()');
  week(TUE);
  assert.match(app.screen(), new RegExp('The week of ' + TUE));
});

test('the watch’s line has the iPhone’s word for every kind Health is read by', () => {
  const { app } = made();
  const reader = read('apple/Phone/Health/HealthReader.swift').split('private static func name(')[1].split('default:')[0];
  const shared = read('apple/FuelCore/Sources/FuelCore/WorkoutKind.swift').split('let named:')[1].split('= [')[1].split(']')[0];
  const tested = read('apple/FuelCore/Tests/FuelCoreTests/WorkoutKindTests.swift');
  const cases = [...reader.matchAll(/case ([^:]+): "([^"]+)"/g)].flatMap(m => m[1].split(',').map(type => [type.trim(), app.run(`kindOf(${JSON.stringify({ name: m[2] })})`)]));
  assert.ok(cases.length > 30, `${cases.length} types`);
  // the Swift test holds each pair against Apple’s numbers
  for (const [type, kind] of cases) assert.ok(tested.includes(`(${type}, "${kind}")`), `${type} is ${kind} on the watch too`);
  assert.equal([...shared.matchAll(/\d+: "[^"]+"/g)].length, cases.length, 'and the watch names no other type in words of its own');
});

/* ---------- one look for waiting and one for what failed (docs/look.md) ---------- */
// the read of Apple Health that opening the app started comes back with nothing new
const readOver = async app => { app.context.window.fuelHealthRead(JSON.stringify({ ok: true, days: [], workouts: [] })); await flush(); };
const notice = (words, act) => `<div class="fail"><span class="ft">${words}</span><button class="btn sm" data-a="${act}">Try again</button></div>`;

test('a day being read is a wait row; one that failed is the notice over its dim cell, and Try again asks for it', async () => {
  const { app, phone } = await openBody();
  await app.tap('bodyStep', { n: '-1' });
  const y = app.run('addDays(today(),-1)');
  assert.ok(app.screen().includes('<div class="tsay"><p class="wait">Reading this day…</p></div>'));
  app.context.window.fuelBody(JSON.stringify({ ok: false, k: y }));
  assert.ok(app.screen().includes(notice('This day could not be worked out. Unlock the phone, then try again.', 'bodyAsk')));
  assert.doesNotMatch(app.screen(), /class="btn pri full" data-a="bodyAsk"|class="cright"/);
  const asked = phone.asked.length;
  await app.tap('bodyAsk');
  assert.deepEqual(phone.asked.slice(asked), [y]);
  assert.match(app.screen(), /<p class="wait">Reading this day…<\/p>/);
});

test('Apple’s score and the scores wait in a row and fail in the notice, and each Try again reads again', async () => {
  const { app, phone } = await openBody();
  let saved = null;
  const asked = [];
  phone.apple = () => saved;
  phone.scores = () => asked.push('scores');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.ok(app.screen().includes(notice('Your saved scores could not be read.', 'appleAsk')));
  assert.ok(app.screen().includes('<p class="wait">Working out the scores…</p>'));
  await app.tap('appleAsk');
  assert.equal(text(app, '#toast'), '<span>Your saved scores still could not be read.</span>');
  saved = { count: 0 };
  await app.tap('appleAsk');
  assert.match(app.screen(), /None saved yet/);
  assert.doesNotMatch(app.screen(), /could not be read/);

  app.context.window.fuelScores(JSON.stringify({ ok: false }));
  assert.ok(app.screen().includes(notice('The scores could not be worked out. Unlock the phone, then tap Try again.', 'scoresAsk')));
  const before = asked.length;
  await app.tap('scoresAsk');
  assert.equal(asked.length, before + 1);
  assert.ok(app.screen().includes('<p class="wait">Working out the scores…</p>'));
});

test('Apple Health’s first line is a wait row or the notice, and then the notice’s button is the one that reads', async () => {
  const { app, phone } = await openBody();
  let got = { updating: true, waits: 'failed' }, reads = 0;
  phone.last = () => got;
  phone.read = () => reads++;
  await readOver(app);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.ok(app.screen().includes('<div class="fail"><span class="ft" id="leadp">Apple Health could not be read. Try again.</span><button class="btn sm" data-a="healthRead">Try again</button></div>'));
  assert.doesNotMatch(app.screen(), />Read Apple Health</);
  assert.match(app.screen(), />Enter burn</);
  const before = reads;
  await app.tap('healthRead');
  assert.equal(reads, before + 1);
  assert.ok(app.screen().includes('<p class="wait" id="leadp">Reading Apple Health…</p>'));
  assert.match(app.screen(), />Read Apple Health</);
});

test('what Apple Health refuses to take is a notice; Try again writes again and says when it still cannot', async () => {
  const { app, phone } = await openBody();
  let writes = 0;
  phone.write = () => writes++;
  await readOver(app);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  const refused = list => app.context.window.fuelHealthWritten(JSON.stringify({ ok: true, refused: list }));
  refused(['Weight']);
  assert.ok(app.screen().includes(notice('mTOR cannot write Weight. Turn it on in Settings, Health, Data Access.', 'healthRewrite')));
  const before = writes;
  await app.tap('healthRewrite');
  assert.equal(writes, before + 1);
  refused(['Weight']);
  assert.equal(text(app, '#toast'), '<span>mTOR still cannot write. Turn it on in Settings, Health, Data Access.</span>');
  await app.tap('healthRewrite');
  refused([]);
  assert.doesNotMatch(app.screen(), /cannot write/);
});
