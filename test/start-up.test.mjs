// Tests of page/app.js and the start, and what holds for the whole app: its files, look and notes.
// Shared helpers are in helpers.mjs. Run: node --test test/start-up.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { scriptsOf } from './one-page.mjs';
import { read, html, openApp, logByPaste, editEntry, todayTotals, rounded, LINES, LINES_TOTAL, fill, usedPhone, lookColours, screensPage, pictureWords, bodyStorage, made, text, memoryStorage, loadProgram, onTrain, typeWarm, LB, PROGRAM_A, serviceWorker } from './helpers.mjs';

test('the app starts on an empty phone and every tab renders', async () => {
  const app = openApp();
  assert.match(app.screen(), /kcal left/);
  await app.tap('tab', { t: 'foods' });
  assert.match(app.screen(), /kcal left/, 'Foods opens on the day');
  await app.tap('foodsView', { v: 'saved' });
  assert.match(app.screen(), /Oats, rolled, dry/);
  for (const [tab, heading] of [['progress', /<h1>Progress<\/h1>/], ['settings', /<h1>Settings<\/h1>/], ['foods', /kcal left/]]) {
    await app.tap('tab', { t: tab });
    assert.match(app.screen(), heading, `${tab} tab`);
  }
  for (const [p, heading] of [['week', 'Day by day'], ['weight', 'Weight'], ['food', 'Food'], ['lift', 'Training']]) {
    await app.tap('tab', { t: 'progress' });
    await app.tap('pgOpen', { p });
    assert.match(app.screen(), new RegExp(`<h1>${heading}</h1>`), `progress ${p}`);
    await app.tap('pgBack');
    assert.match(app.screen(), /<h1>Progress<\/h1>/, `back from ${p}`);
  }
});

test('VoiceOver is told a passing message: the box sits in a status that is always there', async () => {
  // the box itself is hidden between messages, and a status that appears together with its words is not read
  assert.match(html, /<div role="status"><div id="toast"><\/div><\/div>/);
  const app = openApp(); // nothing behind an open sheet is read, so the sheet says the message too
  await app.tap('navAdd');
  app.run("toast('Made-up message')");
  assert.equal(app.run("$('#shsaid').textContent"), 'Made-up message');
});

test('undo closes a sheet that still holds the old data', async () => {
  const app = openApp();
  await logByPaste(app, LINES);
  const [first, second] = app.json('entries(today()).map(e => e.id)');
  await editEntry(app, first);
  fill(app, { '#eg': '150', '#es': 'Lunch', '#ea': '' });
  await app.tap('entryOk');
  await editEntry(app, second);
  await app.tap('undo');
  assert.equal(app.sheet(), '', 'saving from that sheet would have been lost');
  assert.deepEqual(rounded(todayTotals(app)), LINES_TOTAL);
});

test('markup already in an id or the unit on this phone is written as text', async () => {
  const app = await usedPhone();
  const bad = '"><img src=x>';
  app.run(`entries(today())[0].id = ${JSON.stringify(bad)}; S.foods[0].id = ${JSON.stringify(bad)}; S.meals[0].id = ${JSON.stringify(bad)}; S.settings.unit = ${JSON.stringify(bad)}; save()`);
  for (const [tab, seg] of [['today'], ['foods', 'foods'], ['foods', 'meals'], ['progress'], ['settings']]) {
    await app.tap('tab', { t: tab });
    if (seg) { await app.tap('foodsView', { v: 'saved' }); await app.tap('seg', { s: seg }); }
    assert.doesNotMatch(app.screen(), /<img/, `${tab} ${seg || ''}`);
  }
});

test('nothing of the old look is left, and no font comes from another site', () => {
  for (const [file, text] of [['the page', html], ...['manifest.webmanifest', 'sw.js'].map(f => [f, read(f)])]) {
    assert.doesNotMatch(text, /D6F25F|0B0C0A|10120A|214,\s*242,\s*95|Instrument|JetBrains|googleapis|gstatic/i, file);
  }
});

test('the app carries the tokens in docs/look.md, and only they hold colours', () => {
  const tokens = text => Object.fromEntries([...text.matchAll(/(--[a-z-]+):([^;}]+)/g)].map(m => [m[1], m[2].trim()]));
  const wanted = tokens(read('docs/look.md').split('```css')[1].split('```')[0].split('.btn')[0]);
  const root = html.match(/:root\{[\s\S]*?\n\}/)[0];
  const got = tokens(root);
  assert.ok(Object.keys(wanted).length > 20);
  for (const [name, value] of Object.entries(wanted)) assert.equal(got[name], value, name);
  const rest = html.replace(root, '').replace(/<meta name="theme-color"[^>]*>/, '');
  assert.deepEqual(rest.match(/#[0-9a-fA-F]{6}\b|rgba?\(/g), null);
});

test('every font the app uses is cached for offline use and has its licence', () => {
  const fonts = [...html.matchAll(/url\((fonts\/[^)]+\.woff2)\)/g)].map(m => m[1]);
  assert.equal(fonts.length, 4);
  const sw = read('sw.js');
  for (const f of fonts) assert.ok(sw.includes(`'${f}'`), `${f} is not in sw.js`);
  for (const family of ['bricolage-grotesque', 'dm-sans', 'dm-mono']) { // DM Mono: the watch app builds from fonts/
    assert.match(read(`fonts/LICENSE-${family}.txt`), /SIL Open Font License/i);
    assert.ok(sw.includes(`'fonts/LICENSE-${family}.txt'`));
  }
});

test('a sheet ends with its full-width Save, below Delete and Paste from Health', async () => {
  const app = openApp();
  await logByPaste(app, 'Breakfast | Egg, whole | 100 g');
  app.run(`S.weights[today()]=80`);
  const sheets = {
    entryOk: 'openEntry(entries(today())[0].id)',
    foodOk: 'openFood(S.foods[0])',
    mealOk: 'openMeal(S.meals[0])',
    recipeOk: `openRecipe(null)`,
    saveW: 'openWeigh(today())',
  };
  for (const [save, open] of Object.entries(sheets)) {
    app.run(open);
    const buttons = app.sheet().match(/<button[^>]*>/g);
    assert.match(buttons.at(-1), new RegExp(`class="btn pri full" data-a="${save}"`), save);
    assert.doesNotMatch(app.sheet(), /class="btns"/, `${save}: no button shares a row`);
  }
});

test('every file the service worker caches for offline use exists', () => {
  const sw = read('sw.js');
  new vm.Script(sw, { filename: 'sw.js' }); // syntax
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\]/);
  assert.ok(shell, 'sw.js should declare SHELL');
  const files = [...shell[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  assert.ok(files.includes('index.html'));
  for (const f of readdirSync(new URL('../page/', import.meta.url))) assert.ok(files.includes('page/' + f), `page/${f} is not in sw.js`);
  // one missing file makes the whole service worker install fail
  for (const f of files) assert.ok(existsSync(new URL('../' + f, import.meta.url)), `${f} is missing`);
  JSON.parse(read('manifest.webmanifest'));
});

test('a kept version is fetched whole and never renewed one file at a time', async () => {
  const on = {}, kept = [], sent = [], served = 'kept';
  const cache = { match: async req => (req.url.endsWith('/kept.js') ? served : undefined), put: async req => { kept.push(req); } };
  vm.runInNewContext(read('sw.js'), {
    self: { addEventListener: (type, fn) => { on[type] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: { open: async () => cache, keys: async () => [] }, URL, location: { origin: 'https://made-up.example.test' },
    Request: class { constructor(url, options) { Object.assign(this, { url, ...options }); } },
    fetch: async req => { sent.push(req); return { ok: true, clone() {} }; },
  });
  let done;
  on.install({ waitUntil: p => { done = p; } });
  await done;
  assert.ok(sent.length > 20 && sent.every(r => r.cache === 'reload'), 'the browser\u2019s own cache may hold a file of the version before');
  assert.equal(kept.length, sent.length);
  sent.length = 0;
  const ask = async name => { let answer; on.fetch({ request: { method: 'GET', url: 'https://made-up.example.test/page/' + name }, respondWith: p => { answer = p; } }); return answer; };
  assert.equal(await ask('kept.js'), served);
  assert.deepEqual(sent, []);
  await ask('new.js');
  assert.deepEqual(sent.map(r => r.url), ['https://made-up.example.test/page/new.js']);
});

// A published version with made-up files: the real sw.js, its cache name and fingerprints filled as publishing does.
function release(n) {
  const sw = read('sw.js');
  const paths = [...sw.match(/const SHELL = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
  const files = Object.fromEntries(paths.map(f => [f, `version ${n} of ${f}`]));
  const prints = Object.fromEntries(Object.entries(files).map(([f, body]) => [f, createHash('sha256').update(body).digest('hex')]));
  return { files, source: sw.replace("'fuel-local'", `'fuel-${n}'`).replace('const PRINTS = {};', `const PRINTS = ${JSON.stringify(prints)};`) };
}
// A phone that has version 1 whole.
async function phoneWithOne() {
  const one = release(1), server = { files: one.files }, old = serviceWorker(one.source, server);
  await old.update();
  return { one, server, old };
}
// Every file of the version, and the address of the app itself, comes from what is kept, with no network.
async function servesWhole(worker, server, version) {
  server.offline = true;
  for (const [path, body] of Object.entries(version.files)) assert.equal(await worker.get(path), body);
  assert.equal(await worker.get(''), version.files['index.html']);
  server.offline = false;
}

test('an update with one old file in the mix is refused, and the old version stays whole', async () => {
  for (const stale of ['page/foods.js', 'index.html', 'fonts/dm-sans-latin-400.woff2']) {
    const { one, server, old } = await phoneWithOne(), two = release(2);
    server.files = { ...two.files, [stale]: one.files[stale] };
    // The page is asked for under two names, the app's own address and index.html, and either can be refused first.
    const refused = stale === 'index.html' ? '(\\./|index\\.html)' : stale.replaceAll('.', '\\.');
    await assert.rejects(serviceWorker(two.source, server, old.stores).update(), { message: new RegExp(`^${refused} is not the file of this version$`) });
    assert.deepEqual([...old.stores.keys()], ['fuel-1'], 'nothing of the new version is kept');
    await servesWhole(old, server, one);
  }
});

test('an update with one file that fails is refused', async () => {
  const { one, server, old } = await phoneWithOne(), two = release(2);
  server.files = { ...two.files };
  delete server.files['page/foods.js'];
  await assert.rejects(serviceWorker(two.source, server, old.stores).update()); // the server answers 404
  server.offline = true;
  await assert.rejects(serviceWorker(two.source, server, old.stores).update()); // no answer at all
  assert.deepEqual([...old.stores.keys()], ['fuel-1']);
  await servesWhole(old, server, one);
});

test('a whole update is kept, past the browser\u2019s own cache, and takes the place of the old version', async () => {
  const { server, old } = await phoneWithOne(), two = release(2);
  server.files = two.files;
  const next = serviceWorker(two.source, server, old.stores);
  await next.update();
  assert.ok(next.asked.length > 20 && next.asked.every(r => r.cache === 'reload'));
  assert.deepEqual([...next.stores.keys()], ['fuel-2']);
  await servesWhole(next, server, two);
});

test('the visit after a refused update tries again and gets the whole new version', async () => {
  const { one, server, old } = await phoneWithOne(), two = release(2);
  server.files = { ...two.files, 'page/foods.js': one.files['page/foods.js'] };
  await assert.rejects(serviceWorker(two.source, server, old.stores).update());
  server.files = two.files; // the server has caught up
  const next = serviceWorker(two.source, server, old.stores);
  await next.update();
  assert.deepEqual([...next.stores.keys()], ['fuel-2']);
  await servesWhole(next, server, two);
});

test('index.html loads every file in page/ once, data.js first and app.js last, and none is very long', () => {
  const page = read('index.html');
  const loaded = [...page.matchAll(/(?:href|src)="page\/([\w-]+\.(?:css|js))"/g)].map(m => m[1]);
  assert.deepEqual([...loaded].sort(), readdirSync(new URL('../page/', import.meta.url)).sort());
  assert.deepEqual([loaded.find(f => f.endsWith('.js')), loaded.at(-1)], ['data.js', 'app.js']);
  for (const f of loaded) {
    assert.ok(read('page/' + f).split('\n').length <= 1500, `page/${f} is over 1,500 lines`);
    if (f.endsWith('.js')) assert.match(read('page/' + f), /^'use strict';\n/, `page/${f}`);
  }
  // Only the version is written in the page itself, where publishing fills it in.
  assert.deepEqual([...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1].replace(/\/\*[\s\S]*?\*\//g, '').trim().split(/\n+/)),
    [["'use strict';", "const BUILD={version:'',published:''};"]]);
});

test('no tap is defined in two files', () => {
  const names = scriptsOf(read('index.html'), read).flatMap(({ code }) => {
    const taps = code.split('\nObject.assign(A,{\n')[1];
    return taps ? [...taps.split('\n});')[0].matchAll(/^  (?:async )?(\w+)\(.*\{/gm)].map(m => m[1]) : [];
  });
  assert.equal(names.length, openApp().run('Object.keys(A).length'));
  assert.equal(new Set(names).size, names.length);
});

// docs/look-culture: the page, and the script a building task copies shapes and words from.
const culturePage = read('docs/look-culture.md');
const cultureSection = title => culturePage.split('\n## ' + title)[1].split('\n## ')[0];
let cultureScreens;
function drawCulture() {
  if (cultureScreens) return cultureScreens;
  const dir = mkdtempSync(join(tmpdir(), 'look-culture-'));
  try {
    const script = fileURLToPath(new URL('../docs/look-culture/source/gen.py', import.meta.url));
    execFileSync('python3', ['-I', script], { cwd: dir });
    const names = ['Look', 'Main', 'Main-on', 'Meal', 'Workout', 'Progress'];
    cultureScreens = Object.fromEntries(names.map(n => [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return cultureScreens;
}

test('the Riptide Culture look sheet names each colour by its hex in docs/look.md', () => {
  const colours = lookColours(), sheet = drawCulture().Look;
  const swatches = { Violet: 'violet', Lime: 'lime', Aqua: 'aqua', Pink: 'pink', Sun: 'sun', Coral: 'coral', Lilac: 'violet tint', Ink: 'ink' };
  for (const [label, name] of Object.entries(swatches)) {
    const hex = sheet.match(new RegExp(`>${label}</span><span[^>]*>([0-9A-F]{6})<`))[1];
    assert.equal('#' + hex, colours[name], label);
  }
});

test('the meal sheet says what Tor still needs up to the 85% line, as Today does', () => {
  const { Meal, Main } = drawCulture();
  const today = Main.match(/([\d,]+) kcal to go/)[1];
  assert.equal(Meal.match(/Tor still needs <b>([\d,]+) kcal</)[1], today);
  assert.ok(cultureSection('The idea').includes('up to the 85% line'));
});

test('meal molecules carry no letters, and the grams beside each one say which is which', () => {
  const screens = drawCulture();
  const molecules = page => page.match(/<svg[^>]*viewBox="0 0 46 46"[\s\S]*?<\/svg>/g) || [];
  for (const name of ['Look', 'Main', 'Main-on', 'Meal'])
    for (const svg of molecules(screens[name])) assert.ok(!svg.includes('<text'), name);
  for (const name of ['Main', 'Main-on', 'Meal']) {
    assert.ok(molecules(screens[name]).length > 0, name);
    assert.equal((screens[name].match(/P \d+, C \d+, F \d+/g) || []).length, molecules(screens[name]).length, name);
  }
  assert.ok(culturePage.includes('No letters inside'));
});

test('the Riptide Culture page lists where its pictures change docs/look.md', () => {
  const screens = drawCulture(), changes = cultureSection('What changes in docs/look.md');
  const allowed = new Set(Object.values(lookColours()));
  for (const name of ['Main', 'Main-on', 'Meal', 'Workout', 'Progress'])
    for (const hex of screens[name].match(/#[0-9A-F]{6}\b/g))
      if (!allowed.has(hex)) assert.ok(changes.includes(hex), `${hex} on ${name} is not listed`);
  for (const words of ['gridlines', '"FIG."', '"7 DISHES"', 'wordmark']) assert.ok(changes.includes(words), words);
  assert.ok(!culturePage.includes('four changes'));
  assert.ok(culturePage.includes('follow `docs/look.md`'));
  // The pieces the page asks for win over look.md, so the fallback cannot take them back out.
  assert.ok(culturePage.includes('the piece wins'));
  for (const words of ['dots on the cell edge', 'wordmark cell', 'growth curve', 'protein meter', 'petri dishes'])
    assert.ok(changes.includes(words), words);
  const flips = page => page.match(/background: (#[0-9A-F]{6});[^>]*>FLIPS THE SWITCH</)[1];
  assert.equal(flips(screens.Look), flips(screens.Meal));
});

test('the Riptide Culture watch part says how it stands to the approved watch look', () => {
  const watch = cultureSection('The watch');
  assert.ok(watch.includes('docs/watch-look.md'));
  // Sergio decided on Dec 23: the page says what he chose and points to the file that draws it.
  assert.match(watch, /the top of the Food screen/);
  assert.ok(watch.includes('docs/look-culture-screens.md'));
  assert.ok(read('docs/look-culture-screens.md').includes('the top of screen 1, Food'));
});

let restScreens;
function drawRest() {
  if (restScreens) return restScreens;
  const dir = mkdtempSync(join(tmpdir(), 'look-screens-'));
  try {
    // -B and TMPDIR: the script imports gen.py, and nothing it writes on the way may stay behind.
    execFileSync('python3', ['-I', '-B', fileURLToPath(new URL('../docs/look-culture/screens/source/screens.py', import.meta.url))],
      { cwd: dir, env: { ...process.env, TMPDIR: dir } });
    const names = ['Over', 'WFood-black', 'WFood-light', 'WLogged-black', 'WLogged-light', 'WToday-black', 'WToday-light',
      'WRest-black', 'WRest-light', 'WDone-black', 'WDone-light', 'WFaceHRVWide'];
    restScreens = Object.fromEntries(names.map(n => [n, readFileSync(join(dir, 'preview', n + '.html'), 'utf8')]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  return restScreens;
}

test('the new watch pictures keep the approved words of docs/watch-look.md', () => {
  const pages = drawRest(), look = read('docs/watch-look.md').split('\n## Words\n')[1].split('\n## ')[0];
  for (const [page, screen, approved] of [
    ['WFood', 'Food', ['KCAL LEFT', 'G PROTEIN LEFT', 'SAVED']],
    ['WLogged', 'Meal logged', ['kcal left today', 'Undo']],
    ['WDone', 'Finish workout', ['TIME', 'SETS', 'AVG BPM', 'KCAL BURNED', 'Saved to Apple Health', 'Close']],
  ]) {
    const row = look.split('\n').find(line => line.startsWith(`| ${screen} |`));
    for (const words of approved) {
      assert.ok(row.includes(words), `${words} is not approved for ${screen}`);
      for (const side of ['black', 'light']) assert.ok(pictureWords(pages[`${page}-${side}`]).includes(words), `${page}-${side}: ${words}`);
    }
  }
});

test('docs/look-culture-screens.md lists each line the watch pictures add', () => {
  const pages = drawRest(), watch = screensPage.split('\n## Watch\n')[1].split('\n## ')[0];
  assert.ok(!watch.includes('change shapes only'));
  assert.ok(watch.includes('replaces none'));
  for (const [screen, page] of [['Food', 'WFood'], ['Meal logged', 'WLogged'], ["Today's workout", 'WToday'],
    ['Rest timer', 'WRest'], ['Finish workout', 'WDone']]) {
    const added = watch.split('\n').find(line => line.startsWith(`| ${screen} | "`)).split('|')[2];
    for (const [, words] of added.matchAll(/"([^"]+)"/g))
      for (const side of ['black', 'light']) assert.ok(pictureWords(pages[`${page}-${side}`]).includes(words), `${page}-${side}: ${words}`);
  }
});

test('the Finish workout tiles are the drawn height, and win over the height in docs/watch-look.md', () => {
  const drawn = drawRest()['WDone-black'].match(/height: (\d+)px;[^>]*>(<span[^>]*>)38 min</)[1];
  const approved = read('docs/watch-look.md').match(/\| Done tiles \| (\d+) high/)[1];
  assert.notEqual(drawn, approved);
  const order = screensPage.split('\n').find(line => line.startsWith('2. Where the drawing'));
  assert.ok(order.includes(`Finish workout tiles: they are ${drawn} high, as drawn here, not ${approved}.`));
});

test('the pictured ideas the app does not have are each listed, to be built only when a task names it', () => {
  const ideas = screensPage.split('\n## New ideas, not in the app today\n')[1].split('\n## ')[0];
  for (const [idea, where] of [['FIG. 3', 'Progress, charts'], ['6 weeks and 6 months', 'Progress, charts'],
    ['Kcal burned', 'Workout done'], ['Saved to Apple Health', 'Workout done'], ['Over-target notice', 'Today, over target']])
    assert.ok(ideas.split('\n').some(line => line.startsWith(`| ${idea}`) && line.includes(`| ${where} |`)), idea);
});

test('the over target picture says what its energy bar shows: all of it is coral', () => {
  const { Over } = drawRest();
  assert.match(Over, /width: 100%; [^"]*repeating-linear-gradient\(115deg, #FF6B5E /);
  assert.match(pictureWords(Over), /The energy bar is coral while you are over\./);
  assert.doesNotMatch(pictureWords(Over), /coral end|part past your target/);
});

test('the HRV face parts have colours for a light face', () => {
  const rule = screensPage.split('\n## Watch face: the newest HRV reading\n')[1].split('\n').find(line => line.startsWith('1. '));
  assert.match(rule, /corner part has no ground\..*On a light face both are ink/);
  assert.match(screensPage, /corner part also still uses the dark face colours on a light face\. Changing that is its own task\./);
});

test('the HRV face parts compare with usual only for a reading taken asleep, and the picture shows one', () => {
  const part = screensPage.split('\n## Watch face: the newest HRV reading\n')[1];
  assert.match(part, /Compare with usual only when the newest reading was taken asleep/);
  assert.match(part, /no "usual" text, no dashed usual line, no arc marker/);
  assert.match(part, /same for the round, corner and wide parts/);
  const picture = pictureWords(drawRest().WFaceHRVWide);
  assert.match(picture, /above usual .*READ 5:40 AM/);
});

test('docs/ARCHITECTURE.md names every stored key that a fresh install does not start with', () => {
  const fresh = openApp().run('Object.keys(seed())');
  const later = new Set([...html.matchAll(/\bS\.([a-zA-Z]\w*)/g)].map(m => m[1]).filter(k => !fresh.includes(k)));
  assert.ok(later.has('training'));
  const said = read('docs/ARCHITECTURE.md').split('## Food data, as stored')[1].split('\n## ')[0];
  for (const key of later) assert.ok(said.includes('`' + key + '`'), key);
  assert.ok(!read('CLAUDE.md').includes("the data's shape"));
});

test('both notes name the rules the watch applies itself', () => {
  for (const path of ['docs/ARCHITECTURE.md', 'CLAUDE.md']) {
    const line = read(path).split('\n').find(l => l.includes('which daily target applies')) || '';
    for (const words of ['which daily target applies', 'the order of sets in a superset', 'when a rest starts', 'in the page and in FuelCore'])
      assert.ok(line.includes(words), `${path}: ${words}`);
  }
});

test('a pull request that edits only a file under docs that a test reads still runs the tests', () => {
  const workflow = read('.github/workflows/test.yml');
  const used = [...readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.mjs')).map(f => read('test/' + f)).join('')
    .matchAll(/(?:read\('|new URL\('\.\.\/)(docs\/[^'$]+)'/g)].map(m => m[1]);
  assert.ok(used.includes('docs/look-culture-screens.md'));
  for (const path of [...used, 'CLAUDE.md']) assert.ok(workflow.includes(`\n      - ${path}\n`), path);
});

// apple/Phone/PageView.swift calls it with the last part of the address a widget opens.
test('a tap on an iPhone widget opens Today or Foods, and leaves an open sheet alone', async () => {
  const links = read('apple/FuelCore/Sources/FuelCore/Face/WidgetFace.swift').match(/case (today, foods)\n/)[1].split(', ');
  const { app } = made();
  await app.tap('tab', { t: 'train' });
  for (const link of links) {
    app.context.window.fuelOpen(link);
    assert.equal(app.run('ui.tab'), link);
  }
  // On an earlier day it comes back to today, as a tap on the tab does.
  app.run('ui.date=addDays(today(),-3)');
  app.context.window.fuelOpen('today');
  assert.equal(app.run('ui.date===today()'), true);

  await app.tap('navAdd');
  app.context.window.fuelOpen('foods');
  assert.equal(app.run('ui.tab'), 'today');
});

test('the website has no Today: it opens on Foods, with the gear there', async () => {
  const app = openApp(bodyStorage());
  assert.equal(app.run('ui.tab'), 'foods');
  app.run("ui.tab='today';render()");
  assert.equal(app.run('ui.tab'), 'foods');
  assert.equal(app.run("document.body.classList.contains('web')"), true);
  assert.match(app.screen(), /<h1>Foods<\/h1>[\s\S]*aria-label="Settings[^"]*"/);
  await app.tap('tab', { t: 'settings' });
  assert.match(app.screen(), /aria-label="Back to Foods"/);
  await app.tap('home');
  assert.equal(app.run('ui.tab'), 'foods');
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'health' });
  assert.doesNotMatch(app.screen(), /Show Body/);
});

async function openTargets(targets) {
  const app = openApp();
  app.run(`Object.assign(S.targets, ${JSON.stringify(targets)}); save()`);
  await app.tap('tab', { t: 'settings' });
  await app.tap('sp', { p: 'targets' });
  return app;
}
const typeIn = (app, set, value) => {
  const field = { dataset: { set }, value };
  app.fire('change', field);
  return field;
};
const grams = t => [t.p, t.c, t.f];
const saved = app => JSON.parse(app.localStorage.getItem('fuel.v1'));
const sent = app => app.json('makePack().targets.rest'); // what the watch and the widgets are sent

test('a typed Kcal in percent mode works the grams out again, whatever the goal', async () => {
  for (const goal of ['lose', 'maintain', 'bulk', 'custom']) {
    const app = await openTargets({ mode: 'pct', kcal: 2700, pp: 30, pc: 45, pf: 25, p: 203, c: 304, f: 75, goal });
    typeIn(app, 'targets.kcal', '1500');
    assert.deepEqual(grams(app.json('S.targets')), [113, 169, 42], goal);
    assert.deepEqual(grams(saved(app).targets), [113, 169, 42], `${goal}, saved`);
    assert.deepEqual(grams(sent(app)), [113, 169, 42], `${goal}, sent`);
    assert.equal(app.run('S.targets.goal'), 'custom');
  }
});

test('with a goal set, carbs make up the rest after a typed protein or fat', async () => {
  const app = await openTargets({ mode: 'g', kcal: 2700, p: 190, c: 316, f: 75, goal: 'lose' });
  typeIn(app, 'targets.p', '240');
  assert.deepEqual(grams(app.json('S.targets')), [240, 266, 75]);
  assert.deepEqual(grams(saved(app).targets), [240, 266, 75]);
  assert.deepEqual(grams(sent(app)), [240, 266, 75]);
  assert.equal(app.run(`document.querySelector('[data-set="targets.c"]').value`), 266, 'the Carbs field shows it');
  assert.match(app.run(`document.querySelector('#macronote').textContent`), /add up to 2,699 kcal/);
  typeIn(app, 'targets.f', '60');
  assert.deepEqual(grams(app.json('S.targets')), [240, 300, 60]);
  assert.equal(app.run('S.targets.goal'), 'lose');
});

test('with goal Custom a typed protein leaves the other grams alone, and typed Kcal makes carbs fill the rest', async () => {
  const app = await openTargets({ mode: 'g', kcal: 2700, p: 190, c: 316, f: 75, goal: 'custom' });
  typeIn(app, 'targets.p', '240');
  assert.deepEqual(grams(app.json('S.targets')), [240, 316, 75]);
  typeIn(app, 'targets.kcal', '2600');
  assert.deepEqual(grams(app.json('S.targets')), [240, 241, 75]);
  assert.deepEqual(grams(saved(app).targets), [240, 241, 75]);
  assert.deepEqual(grams(sent(app)), [240, 241, 75]);
  assert.equal(app.run(`document.querySelector('[data-set="targets.c"]').value`), 241, 'the Carbs field shows it');
  typeIn(app, 'targets.kcal', '1500'); // less than protein and fat alone: no carbs are left
  assert.deepEqual(grams(app.json('S.targets')), [240, 0, 75]);
});

test('with a goal set, a typed Kcal turns it to Custom and carbs fill the rest', async () => {
  const app = await openTargets({ mode: 'g', kcal: 2700, p: 190, c: 316, f: 75, goal: 'lose' });
  typeIn(app, 'targets.kcal', '2400');
  assert.deepEqual([app.run('S.targets.goal'), ...grams(app.json('S.targets'))], ['custom', 190, 241, 75]);
  assert.deepEqual(grams(sent(app)), [190, 241, 75]);
});

test('an empty or out of range profile or target number is refused, and the old one comes back', async () => {
  const app = await openTargets({ kcal: 2200, goal: 'lose' });
  const cases = [
    ['profile.heightCm', ['70', '5.10', '', '300'], 'Enter a height from 100 to 250 cm.'],
    ['profile.age', ['', '0', '350'], 'Enter an age from 10 to 100 years.'],
    ['targets.kcal', ['', '-200', '0', '22000', 'abc'], 'Enter calories from 800 to 10,000 kcal.'],
    ['targets.p', ['', '-5', '900'], 'Enter protein from 0 to 500 g.'],
    ['targets.c', ['', '-5', '2000'], 'Enter carbs from 0 to 1,500 g.'],
    ['targets.f', ['', '-5', '600'], 'Enter fat from 0 to 500 g.'],
    ['targets.pp', ['', '-5', '130'], 'Enter a protein share from 0 to 100%.'],
    ['targets.pc', ['', '130'], 'Enter a carbs share from 0 to 100%.'],
    ['targets.pf', ['', '130'], 'Enter a fat share from 0 to 100%.'],
  ];
  const before = app.json('[S.targets, S.profile]');
  for (const [set, typed, says] of cases) {
    const [part, key] = set.split('.');
    for (const value of typed) {
      app.run(`document.querySelector('#toast').innerHTML = ''`);
      const field = typeIn(app, set, value);
      assert.equal(field.value, app.run(`S.${part}.${key}`), `${set} "${value}" is put back`);
      assert.ok(text(app, '#toast').includes(says), `${set} "${value}": ${text(app, '#toast')}`);
      assert.deepEqual(app.json('[S.targets, S.profile]'), before, `${set} "${value}"`);
    }
  }
});

test('a number at the edge of its range, or with a thousands comma, is saved', async () => {
  const app = await openTargets({});
  for (const [set, value, want] of [['targets.kcal', '1,500', 1500], ['targets.c', '0', 0], ['profile.heightCm', '100', 100], ['profile.age', '100', 100]]) {
    typeIn(app, set, value);
    assert.equal(app.run(`S.${set}`), want, set);
  }
});

// Typing in a set. A save writes the whole data file, so it waits for half a second without a key. All made up.
async function typing() {
  const storage = memoryStorage(), app = openApp(storage);
  await loadProgram(app, PROGRAM_A);
  await onTrain(app);
  const due = new Map();
  let now = 0, last = 0;
  app.context.setTimeout = (fn, ms = 0) => { due.set(++last, { fn, at: now + ms }); return last; };
  app.context.clearTimeout = id => { due.delete(id); };
  const wait = ms => { now += ms; for (const [id, t] of [...due]) if (t.at <= now && due.delete(id)) t.fn(); };
  let saves = 0;
  const real = storage.setItem;
  storage.setItem = (k, v) => { if (k === 'fuel.v1') saves++; real(k, v); };
  const type = (i, field, value) => app.fire('input', { id: '', value, dataset: { tw: field, s: '0', i: String(i) } });
  const stored = () => JSON.parse(storage.getItem('fuel.v1')).training.blocks['made-up-a'];
  const sets = () => stored().sets.map(x => [x.set, x.weight, x.reps]);
  return { app, storage, wait, type, stored, sets, saves: () => saves };
}

test('ten quick keys in a set give one save, half a second after the last', async () => {
  const { wait, type, sets, saves } = await typing();
  for (const value of ['1', '12', '12.', '12.5', '12.', '12', '1', '10', '100', '105']) { type(0, 'weight', value); wait(100); }
  wait(399);
  assert.equal(saves(), 0, 'nothing is written while the keys come');
  wait(1);
  assert.equal(saves(), 1);
  assert.deepEqual(sets(), [[0, LB(105), null]]);
  wait(5000);
  assert.equal(saves(), 1);
});

test('a warm-up set waits the same way', async () => {
  const { app, wait, stored, saves } = await typing();
  for (const value of ['4', '45']) typeWarm(app, 0, 'weight', value);
  assert.equal(saves(), 0);
  wait(500);
  assert.equal(saves(), 1);
  assert.equal(stored().warmSets[0].weight, LB(45));
});

test('a tick saves what was typed at once', async () => {
  const { app, wait, type, stored, saves } = await typing();
  type(0, 'weight', '95');
  type(0, 'reps', '8');
  await app.tap('trTick', { s: '0', i: '0' });
  assert.equal(saves(), 1);
  const [x] = stored().sets;
  assert.deepEqual([x.weight, x.reps, x.done], [LB(95), 8, true]);
  wait(5000);
  assert.equal(saves(), 1, 'nothing is left waiting');
});

test('leaving the field saves at once', async () => {
  const { app, wait, type, sets, saves } = await typing();
  type(0, 'weight', '95');
  app.fire('focusout', {});
  assert.equal(saves(), 1);
  assert.deepEqual(sets(), [[0, LB(95), null]]);
  app.fire('focusout', {});
  wait(5000);
  assert.equal(saves(), 1, 'leaving a field with nothing typed writes nothing');
});

test('leaving the app saves at once', async () => {
  const { app, type, sets, saves } = await typing();
  type(0, 'weight', '95');
  type(0, 'reps', '8');
  app.run('document.hidden = true');
  app.fire('visibilitychange', {});
  assert.equal(saves(), 1);
  assert.deepEqual(sets(), [[0, LB(95), 8]]);
});

test('two sets typed one after the other both arrive', async () => {
  const { storage, wait, type, sets, saves } = await typing();
  type(0, 'weight', '95');
  type(0, 'reps', '8');
  wait(200);
  type(1, 'weight', '100');
  type(1, 'reps', '6');
  wait(500);
  assert.equal(saves(), 1);
  assert.deepEqual(sets(), [[0, LB(95), 8], [1, LB(100), 6]]);
  assert.deepEqual(openApp(storage).json("S.training.blocks['made-up-a'].sets.map(x => x.reps)"), [8, 6], 'and are there on the next open');
});

test('the first key takes away an older Undo, which would wipe what is typed', async () => {
  const { app, type } = await typing();
  await app.tap('trTick', { s: '0', i: '0' });
  app.run("toast('Made-up change', () => {})");
  type(1, 'weight', '95');
  assert.equal(app.run('toast.undo'), null);
});

// The cover itself is CSS: test/browser/foods.spec.mjs double taps through it.
test('only a sheet that was open covers the screen against a second tap when it closes', async () => {
  const app = openApp(), covered = () => app.run("document.body.classList.contains('shut')");
  app.run('closeSheet()');
  assert.equal(covered(), false);
  await app.run('A.navAdd()');
  await app.tap('close');
  assert.equal(covered(), true);
});
