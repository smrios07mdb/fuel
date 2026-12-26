// The steps of phone-off.sh. It drives the two apps with the UI tests in Phone/ and Watch/, and counts what is
// in each app's files and each simulator's Health database. It ends with one line for each step.
//
// The simulators have no readings in Health, so there are no scores there. For the last two steps both apps are
// installed anew and given made-up daily records (fuel-made-up), with Health marked as connected but never asked.
// So the apps cannot read Health, and they keep the records. open.mjs does the same. From then on the iPhone app
// asks for Health and the system's sheet lies over the page, so what needs a tap is done before the mark.
//
// Two things a simulator does differently from a real iPhone and watch:
// - The Simulator has no transferUserInfo, which is how entries travel to the iPhone (Apple's documentation
//   says so). That step is reported as not tested. So that the rest can still be checked, the command puts the
//   watch's waiting entries into the iPhone's inbox file itself, as the iPhone app does when they arrive.
// - The iPhone's simulator loses sight of the watch app after it restarts or gets another app installed.
//   Installing the watch app again shows it, and keeps the watch's data.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { madeUpYear, packFrom } from './made-up-year.mjs';

const PHONE_APP = 'io.github.smrios07mdb.fuel';
const WATCH_APP = `${PHONE_APP}.watchkitapp`;
const GROUP = `group.${PHONE_APP}`;
const WORK = resolve('apple/build/phone-off');
const LOGS = join(WORK, 'logs');
const APP = join(WORK, 'app/Build/Products/Debug-iphonesimulator/Fuel.app');
const TESTS = join(WORK, 'tests/PhoneOff.xcodeproj');
// The file picker is tapped by place, so the iPhone's model is fixed.
const PHONE_TYPE = 'com.apple.CoreSimulator.SimDeviceType.iPhone-17';
const WATCH_TYPE = 'com.apple.CoreSimulator.SimDeviceType.Apple-Watch-Ultra-4-49mm';
const PHONE_NAME = 'mTOR phone-off iPhone';
const WATCH_NAME = 'mTOR phone-off watch';

const results = [];
let phone, watch;

const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...options });
const simctl = (...args) => run('xcrun', ['simctl', ...args]).trim();
const say = (text) => console.log(`==> ${text}`);
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));
const must = (ok, text) => { if (!ok) throw new Error(text); };

/** Runs a command into a log file. On failure the error lines are shown. */
function logged(name, command, args, env = {}) {
  const r = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ...env } });
  const log = join(LOGS, `${name}.log`);
  writeFileSync(log, `${r.stdout ?? ''}${r.stderr ?? ''}`);
  if (r.status === 0) return;
  const lines = readFileSync(log, 'utf8').split('\n').filter((line) => /error:/.test(line));
  throw new Error(`${name} failed, see ${log}${lines.length ? `\n${lines.slice(0, 5).join('\n')}` : ''}`);
}

/** Waits until `check` returns something. */
async function until(what, seconds, check) {
  const end = Date.now() + seconds * 1000;
  let last;
  do {
    try {
      const value = check();
      if (value) return value;
    } catch (error) {
      last = error; // such as a file that is not there yet
    }
    await sleep(2000);
  } while (Date.now() < end);
  throw new Error(`waited ${seconds} s for ${what}${last ? `: ${last.message}` : ''}`);
}

// The simulators

function newest(platform, type) {
  const { runtimes } = JSON.parse(simctl('list', 'runtimes', '-j'));
  const fits = runtimes.filter((r) => r.isAvailable && r.platform === platform
    && r.supportedDeviceTypes.some((d) => d.identifier === type));
  must(fits.length, `no ${platform} simulator runtime for ${type}: add one in Xcode, Settings, Components`);
  return fits.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))[0].identifier;
}

/** Removes the two simulators of an earlier run, and only those: they are found by their names. */
function deleteOwn() {
  const { devices } = JSON.parse(simctl('list', 'devices', '-j'));
  for (const device of Object.values(devices).flat()) {
    if (device.name === PHONE_NAME || device.name === WATCH_NAME) {
      spawnSync('xcrun', ['simctl', 'shutdown', device.udid]);
      simctl('delete', device.udid);
    }
  }
}

function boot(udid) {
  simctl('boot', udid);
  run('xcrun', ['simctl', 'bootstatus', udid]);
}

const state = (udid) => Object.values(JSON.parse(simctl('list', 'devices', '-j')).devices).flat()
  .find((device) => device.udid === udid).state;
const launch = (udid, app) => simctl('launch', udid, app);
const close = (udid, app) => spawnSync('xcrun', ['simctl', 'terminate', udid, app]);
/**
 * After the iPhone app, always: installing the iPhone app can remove the watch app. The iPhone's own request to
 * remove it can still be under way, and then the install fails, so it is tried again.
 */
const installWatch = () => until('the watch app to install', 120, () => {
  simctl('install', watch, join(APP, 'Watch/FuelWatch.app'));
  return true;
});
const container = (udid, app, kind) => simctl('get_app_container', udid, app, kind);
const phoneFolder = () => join(container(phone, PHONE_APP, 'data'), 'Library/Application Support/Fuel');
const watchFolder = () => join(container(watch, WATCH_APP, GROUP), 'Fuel');
const phoneData = () => readJSON(join(phoneFolder(), 'fuel.json'));
const watchEntries = () => readJSON(join(watchFolder(), 'entries.json'));
const watchPack = () => readJSON(join(watchFolder(), 'pack.json'));

function uiTest(scheme, test, udid, { from = scheme, env = {} } = {}) {
  logged(test, 'xcodebuild', ['-project', TESTS, '-scheme', scheme, '-destination', `id=${udid}`,
    '-derivedDataPath', join(WORK, 'dd'), 'test-without-building', `-only-testing:${scheme}/${from}/${test}`,
    '-collect-test-diagnostics', 'never'], env);
}

async function prepare() {
  mkdirSync(LOGS, { recursive: true });
  say('Building both apps');
  logged('xcodegen', 'xcodegen', ['generate', '--quiet', '--spec', 'apple/project.yml']);
  // Signed to run on this Mac only, so that the apps have their Health and app group rights. No team is needed.
  logged('build', 'xcodebuild', ['-quiet', '-project', 'apple/Fuel.xcodeproj', '-scheme', 'Fuel',
    '-destination', 'generic/platform=iOS Simulator', '-derivedDataPath', join(WORK, 'app'), 'build']);
  mkdirSync(join(WORK, 'tests'), { recursive: true });
  logged('xcodegen-tests', 'xcodegen', ['generate', '--quiet', '--spec', 'test/apple/project.yml',
    '--project', join(WORK, 'tests')]);

  say('Making up the scores for the last steps');
  shown = madeUpScores();

  say('Making a paired iPhone and watch simulator');
  deleteOwn();
  phone = simctl('create', PHONE_NAME, PHONE_TYPE, newest('iOS', PHONE_TYPE));
  watch = simctl('create', WATCH_NAME, WATCH_TYPE, newest('watchOS', WATCH_TYPE));
  simctl('pair', watch, phone);
  boot(watch);
  boot(phone);
  for (const [scheme, udid] of [['PhoneSteps', phone], ['WatchSteps', watch]]) {
    logged(`build-${scheme}`, 'xcodebuild', ['-quiet', '-project', TESTS, '-scheme', scheme,
      '-destination', `id=${udid}`, '-derivedDataPath', join(WORK, 'dd'), 'build-for-testing']);
  }

  say('Installing both apps and putting the made-up files on the iPhone');
  simctl('install', phone, APP);
  await installWatch();
  // The Files app makes its local storage when it first opens.
  launch(phone, 'com.apple.DocumentsApp');
  await sleep(5000);
  close(phone, 'com.apple.DocumentsApp');
  const groups = container(phone, 'com.apple.DocumentsApp', 'groups');
  const local = groups.split('\n').find((line) => line.startsWith('group.com.apple.FileProvider.LocalStorage'));
  const files = join(local.split('\t')[1], 'File Provider Storage');
  mkdirSync(files, { recursive: true });
  copyFileSync('test/apple/made-up-backup.json', join(files, 'made-up-backup.json'));
  copyFileSync('test/browser/made-up-program.json', join(files, 'made-up-program.json'));
}

// The made-up scores

const DATA = join(WORK, 'made-up');

/** A made-up phone and the daily records it would have read from Health. Gives back what both apps must show. */
function madeUpScores() {
  const core = ['--package-path', 'apple/FuelCore'];
  logged('build-made-up', 'swift', ['build', ...core, '--product', 'fuel-made-up']);
  const tool = join(run('swift', ['build', ...core, '--show-bin-path']).trim(), 'fuel-made-up');
  rmSync(DATA, { recursive: true, force: true });
  mkdirSync(join(DATA, 'phone'), { recursive: true });
  const year = madeUpYear();
  writeFileSync(join(DATA, 'phone/fuel.json'), JSON.stringify(year));
  writeFileSync(join(DATA, 'pack.json'), packFrom('index.html', year));
  run(tool, ['fill', DATA, '60']);
  return JSON.parse(run(tool, ['scores', DATA]));
}

const env = (scores) => ({ TEST_RUNNER_SLEEP: scores.sleep, TEST_RUNNER_ATP: scores.atp, TEST_RUNNER_LOAD: scores.load });

/** Marks Apple Health as connected, as the page does in its own storage in the web view (as in open.mjs). */
function markHealthConnected() {
  const root = join(container(phone, PHONE_APP, 'data'), 'Library/WebKit');
  const web = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
  const found = web.find((f) => f.endsWith('LocalStorage/localstorage.sqlite3'));
  const origin = web.find((f) => basename(f) === 'origin');
  must(found || origin, 'the page did not open');
  const path = found ?? join(dirname(origin), 'LocalStorage/localstorage.sqlite3');
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('CREATE TABLE IF NOT EXISTS ItemTable (key TEXT UNIQUE ON CONFLICT REPLACE, value BLOB NOT NULL ON CONFLICT FAIL)');
  db.prepare('INSERT INTO ItemTable VALUES (?, ?)').run('fuel.health', Buffer.from('1', 'utf16le'));
  db.close();
}

/**
 * Both apps anew, the iPhone's with the made-up data. Removing them also takes back what they may do with Health.
 * `unconnected` runs on that data before Health is marked as connected.
 */
async function installMadeUp(unconnected) {
  // An earlier step that failed can have left the iPhone shut down, and then nothing can be installed on it.
  if (state(phone) === 'Shutdown') boot(phone);
  close(phone, PHONE_APP);
  close(watch, WATCH_APP);
  simctl('uninstall', watch, WATCH_APP);
  simctl('uninstall', phone, PHONE_APP);
  simctl('install', phone, APP);
  await installWatch();
  launch(phone, PHONE_APP);
  await sleep(8000);
  close(phone, PHONE_APP);
  const putData = () => {
    rmSync(phoneFolder(), { recursive: true, force: true });
    cpSync(join(DATA, 'phone'), phoneFolder(), { recursive: true });
  };
  putData();
  unconnected();
  close(phone, PHONE_APP);
  markHealthConnected();
  putData();
}

/** The copy the iPhone widgets read, in the app group. */
function widgetCopy() {
  const root = container(phone, PHONE_APP, GROUP);
  const file = readdirSync(root, { recursive: true }).find((f) => basename(f) === 'widget.json');
  return file && existsSync(join(root, file)) ? readJSON(join(root, file)) : null;
}

// What is in the data, and in Health

const today = (entries) => entries[0].entry.day;

/** The counts on the iPhone of what the watch logged, from `fuel.json`. */
function phoneCounts(entries) {
  const data = phoneData();
  const ids = (kind) => new Set(entries.filter((e) => e.entry.kind === kind).map((e) => e.entry.id));
  const meals = ids('meal'), sets = ids('set'), workouts = ids('workout'), weights = ids('weight');
  const blocks = Object.values(data.training?.blocks ?? {});
  const done = blocks.flatMap((b) => b.sets.filter((s) => s.done));
  return {
    foodEntries: Object.values(data.log).flatMap((d) => d.entries).length,
    mealFoods: Object.values(data.log).flatMap((d) => d.entries).filter((e) => meals.has(e.from)).length,
    weighIns: Object.keys(data.weights).length,
    watchWeighIns: Object.values(data.weighed ?? {}).filter((w) => weights.has(w.from)).length,
    setsDone: done.length,
    watchSets: done.filter((s) => sets.has(s.from)).length,
    differentSets: new Set(done.map((s) => [s.block, s.cycle, s.day, s.slot, s.set].join())).size,
    workouts: blocks.flatMap((b) => Object.values(b.times)).length,
    watchWorkouts: blocks.flatMap((b) => Object.values(b.times)).filter((t) => workouts.has(t.from) && t.health).length,
    entriesInData: Object.keys(data.synced ?? {}).length,
  };
}

function watchCounts() {
  const entries = watchEntries();
  const count = (kind) => entries.filter((e) => e.entry.kind === kind).length;
  return {
    meals: count('meal'), weights: count('weight'), sets: count('set'), workouts: count('workout'),
    entries: entries.length, confirmed: entries.filter((e) => e.confirmed).length,
  };
}

/** A simulator's Health samples, as `{type, sid}`. `sid` is the sync id an app gave the sample. */
function health(udid) {
  const path = join(homedir(), 'Library/Developer/CoreSimulator/Devices', udid, 'data/Library/Health/healthdb_secure.sqlite');
  const db = new DatabaseSync(path, { readOnly: true, timeout: 10_000 });
  try {
    return db.prepare(`SELECT s.data_type AS type, x.sid AS sid FROM samples s
      LEFT JOIN external_sync_ids x ON x.object_id = s.data_id AND x.deleted = 0`).all();
  } finally {
    db.close();
  }
}

/** How often each thing the test logged is in one Health. All samples of a type count, also one with no sync id. */
function healthCounts(udid, entries, foodIds) {
  const samples = health(udid);
  const workout = entries.find((e) => e.entry.kind === 'workout').entry.id;
  const ofType = (sid) => {
    const type = samples.find((s) => s.sid === sid)?.type;
    return type === undefined ? 0 : samples.filter((s) => s.type === type).length;
  };
  return {
    energy: ofType(`${foodIds[0]}.energy`),
    foodsOnce: foodIds.filter((id) => samples.filter((s) => s.sid === `${id}.energy`).length === 1).length,
    weights: ofType(`weight.${today(entries)}`),
    workouts: ofType(`watch-workout.${workout}`),
  };
}

const foodIds = (entries) => {
  const meal = entries.find((e) => e.entry.kind === 'meal').entry.id;
  return Object.values(phoneData().log).flatMap((d) => d.entries).filter((e) => e.from === meal).map((e) => e.id);
};

const all = (entries) => ({
  watch: watchCounts(), phone: phoneCounts(entries),
  phoneHealth: healthCounts(phone, entries, foodIds(entries)),
  watchHealth: healthCounts(watch, entries, foodIds(entries)),
});

const differences = (want, got) => Object.entries(want).filter(([key, value]) => got[key] !== value)
  .map(([key, value]) => `${key} is ${got[key]}, not ${value}`);

// The steps

async function step(number, title, work) {
  // Steps 7 and 8 install the apps anew, so only a failure among themselves stops them.
  const own = (n) => Number.parseInt(n, 10) >= 7;
  if (results.some((r) => r.state === 'failed' && (!own(number) || own(r.number)))) {
    results.push({ number, title, state: 'failed', note: 'not run, because an earlier step failed' });
    return;
  }
  say(`Step ${number}: ${title}`);
  try {
    const { state = 'passed', note = '' } = (await work()) ?? {};
    results.push({ number, title, state, note });
  } catch (error) {
    results.push({ number, title, state: 'failed', note: error.message });
  }
  console.log(`    ${results.at(-1).state}${results.at(-1).note ? `: ${results.at(-1).note}` : ''}`);
}

let entries;
/** What Today and the watch's Body must show in the last steps. */
let shown;
/** The sets of the day the watch opens on. */
let planned;

async function steps() {
  await step('1', 'the iPhone loads the backup and program, and the watch gets its pack', async () => {
    uiTest('PhoneSteps', 'testLoad', phone);
    await installWatch();
    close(phone, PHONE_APP);
    launch(phone, PHONE_APP);
    launch(watch, WATCH_APP);
    const pack = await until('the pack with the program on the watch', 600, () => {
      const p = watchPack();
      return p.program?.block === 'made-up-a' && p.saved.some((m) => m.name === 'Teapot bowl') && p;
    });
    const data = phoneData();
    must(data.foods.length === 2 && data.meals.length === 1, 'the backup is not in the iPhone’s data');
    const next = pack.program.days.find((d) => d.cycle === pack.program.next.cycle && d.day === pack.program.next.day);
    planned = next.exercises.reduce((n, e) => n + e.sets, 0);
    must(next.exercises.some((e) => e.myNote === 'Elbows in.'), 'the pack does not hold the exercise note');
    return { note: `${data.foods.length} foods, 1 saved meal, ${Object.keys(data.weights).length} weigh-in; the watch has them and ${next.name}, ${planned} sets` };
  });

  await step('2', 'the iPhone is shut down', async () => {
    close(watch, WATCH_APP);
    simctl('shutdown', phone);
    must(state(phone) === 'Shutdown', 'the iPhone is still on');
  });

  await step('3', 'with the iPhone off, the watch logs a meal, a weight and a workout, with one restart', async () => {
    uiTest('WatchSteps', 'testLogWithPhoneOff', watch);
    entries = watchEntries();
    const wrong = differences({ meals: 1, weights: 1, sets: planned, workouts: 1, confirmed: 0 }, watchCounts());
    must(!wrong.length, `on the watch ${wrong.join(', ')}`);
    must(entries.find((e) => e.entry.kind === 'workout').entry.health === true, 'the watch did not write the workout to Health');
    return { note: `${entries.length} entries wait on the watch: 1 meal, 1 weight, ${planned} sets, 1 workout` };
  });

  await step('4', 'the iPhone starts again and mTOR opens', async () => {
    boot(phone);
    await installWatch();
    launch(phone, PHONE_APP);
    await until('mTOR’s data on the iPhone', 120, () => phoneData());
  });

  await step('4b', 'the entries travel from the watch to the iPhone by themselves', async () => {
    launch(watch, WATCH_APP);
    const arrived = () => entries.filter((e) => phoneData().synced?.[e.entry.id] !== undefined).length;
    try {
      await until('the entries on the iPhone', 120, () => arrived() === entries.length);
      return {};
    } catch {
      const n = arrived();
      must(n === 0, `only ${n} of ${entries.length} entries arrived`);
    }
    // As PhoneLink does when they arrive: the inbox file is a list of the entries' own text.
    close(phone, PHONE_APP);
    writeFileSync(join(phoneFolder(), 'inbox.json'), JSON.stringify(entries.map((e) => JSON.stringify(e.entry))));
    launch(phone, PHONE_APP);
    await until('the iPhone to add them', 300, () => arrived() === entries.length);
    return {
      state: 'not tested',
      note: 'the Simulator cannot send them, so the command put them in the iPhone’s inbox. Check on your watch: on-your-wrist.md step 9, “Turn the iPhone on”',
    };
  });

  await step('5a', 'the counts match on both sides, and the meal and each set show once on the iPhone', async () => {
    launch(watch, WATCH_APP);
    await until('the watch to hear that the iPhone has them', 600, () => watchCounts().confirmed === entries.length);
    const got = phoneCounts(entries);
    // Made-up data has one food entry and one weigh-in before the watch adds its own.
    const want = {
      foodEntries: 3, mealFoods: 2, weighIns: 2, watchWeighIns: 1, setsDone: planned, watchSets: planned,
      differentSets: planned, workouts: 1, watchWorkouts: 1, entriesInData: entries.length,
    };
    const wrong = differences(want, got);
    must(!wrong.length, `on the iPhone ${wrong.join(', ')}`);
    const kg = entries.find((e) => e.entry.kind === 'weight').entry.kg;
    must(phoneData().weights[today(entries)] === Math.round(kg * 1000) / 1000, 'the weight on the iPhone is another number');
    must(readJSON(join(phoneFolder(), 'inbox.json')).length === 0, 'the inbox still holds entries');
    return { note: `watch 1 meal (2 foods), 1 weight, ${planned} sets, 1 workout; iPhone the same, once each` };
  });

  await step('5b', 'Health has the meal, the weight and one workout, once each', async () => {
    const want = { energy: 2, foodsOnce: 2, weights: 1, workouts: 1 };
    const onPhone = () => differences(want, healthCounts(phone, entries, foodIds(entries)));
    const onWatch = () => differences({ workouts: 1 }, healthCounts(watch, entries, foodIds(entries)));
    try {
      await until('Health', 600, () => !onPhone().length && !onWatch().length);
    } catch {
      const wrong = [...onPhone().map((w) => `iPhone ${w}`), ...onWatch().map((w) => `watch ${w}`)];
      throw new Error(`in Health: ${wrong.join(', ')}`);
    }
    return { note: 'iPhone Health: the meal’s 2 foods, 1 weight and 1 workout; watch Health: 1 workout' };
  });

  await step('5c', 'the watch’s meal is on Foods, and Today shows no food', async () => {
    close(phone, PHONE_APP);
    uiTest('PhoneSteps', 'testMealOnFoods', phone);
    close(phone, PHONE_APP);
  });

  await step('6', 'both apps closed and opened again, and no count changed', async () => {
    const before = all(entries);
    close(phone, PHONE_APP);
    close(watch, WATCH_APP);
    launch(phone, PHONE_APP);
    launch(watch, WATCH_APP);
    // Long enough for the iPhone to add what waits, read Health and write to it.
    await sleep(90_000);
    close(phone, PHONE_APP);
    close(watch, WATCH_APP);
    const after = all(entries);
    const changed = Object.keys(before).flatMap((side) => differences(before[side], after[side]).map((d) => `${side} ${d}`));
    must(!changed.length, `after opening again: ${changed.join(', ')}`);
  });

  await step('7', 'with made-up scores, Today shows them and no food, and the widgets’ copy holds them', async () => {
    await installMadeUp(() => uiTest('PhoneSteps', 'testMadeUpFoodOnFoods', phone));
    uiTest('PhoneSteps', 'testOpen', phone, { from: 'OpenPhone', env: env(shown.phone) });
    uiTest('PhoneSteps', 'testTodayIsHealthOnly', phone);
    await installWatch();
    close(phone, PHONE_APP);
    launch(phone, PHONE_APP);
    launch(watch, WATCH_APP);
    await until('the pack with the scores on the watch', 600, () => {
      const body = watchPack().body;
      return body?.sleep && body?.ready && body?.load;
    });
    await until('the widgets’ copy of the scores', 120, () => widgetCopy()?.body?.ready);
    return { note: `${shown.phone.atp}; the watch has the scores. The widgets themselves are not drawn on a simulator` };
  });

  await step('8', 'with the iPhone off, the watch’s Body shows the scores and the Load to aim for', async () => {
    close(watch, WATCH_APP);
    simctl('shutdown', phone);
    uiTest('WatchSteps', 'testBodyWithPhoneOff', watch, { env: env(shown.watch) });
    const body = watchPack().body;
    must(body.ready.from != null && body.ready.to != null, 'the pack holds no Load to aim for');
    return { note: 'Sleep, ATP, Load and the aim. The watch face parts are not added to a face on a simulator' };
  });
}

try {
  await prepare();
  await steps();
} catch (error) {
  results.push({ number: '0', title: 'the apps are built and the simulators are ready', state: 'failed', note: error.message });
} finally {
  if (phone && !process.env.KEEP) deleteOwn();
}

console.log('');
for (const r of results) console.log(`Step ${r.number} ${r.state}: ${r.title}.${r.note ? ` (${r.note})` : ''}`);
const count = (state) => results.filter((r) => r.state === state).length;
console.log(`\n${count('passed')} passed, ${count('failed')} failed, ${count('not tested')} not tested.`);
process.exit(count('failed') ? 1 : 0);
