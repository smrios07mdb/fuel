// Opens the finished iPhone or watch app in a simulator, as GitHub does before each TestFlight upload:
//
//   node test/apple/open.mjs phone [commit]      or: node test/apple/open.mjs watch [commit]
//
// `commit` is the version before this one, such as the last one on TestFlight. Without it that is origin/main.
// 1. Builds both versions in Release. Over a year of made-up data (made-up-year.mjs, fuel-made-up) goes through the
//    version before's own code: its page makes the pack, and its FuelCore writes the files.
// 2. Opens the version before on that data, so all that is on the simulator is that version's own.
// 3. Installs this version over it and opens it. It must run for 30 seconds and show the right scores.
// 4. Checks that everything that was saved is still there.
// When the app crashes, the crash report is printed. It needs a Mac with Xcode, XcodeGen and Node 24, makes its own
// simulator and deletes it. KEEP=1 keeps that. Logs are in apple/build/open.
import { execFile, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, homedir, loadavg } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { DAYS, madeUpYear, packFrom } from './made-up-year.mjs';
import { awaited, crashLines, failures, judged, keep, keptOf, lost, noVerdict, retriedOnce, run as limited, switchedOff, withTool } from './open-parts.mjs';

const PHONE_APP = 'io.github.smrios07mdb.fuel';
const GROUP = `group.${PHONE_APP}`;
const KINDS = {
  phone: {
    app: PHONE_APP, scheme: 'Fuel', process: 'Fuel', sdk: 'iphonesimulator', platform: 'iOS', steps: 'PhoneSteps', test: 'OpenPhone',
    type: 'com.apple.CoreSimulator.SimDeviceType.iPhone-17',
  },
  watch: {
    app: `${PHONE_APP}.watchkitapp`, scheme: 'FuelWatch', process: 'FuelWatch', sdk: 'watchsimulator', platform: 'watchOS', steps: 'WatchSteps', test: 'OpenWatch',
    type: 'com.apple.CoreSimulator.SimDeviceType.Apple-Watch-Ultra-4-49mm',
  },
};

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
const [name, before = 'origin/main'] = process.argv.slice(2);
const kind = KINDS[name];
if (!kind) {
  console.error('Say which app: node test/apple/open.mjs phone, or watch');
  process.exit(2);
}
const WORK = resolve('apple/build/open', name);
const OLD = join(WORK, 'before');
const DATA = join(WORK, 'data');
const DEVICE = `mTOR open ${name}`;
/** A folder that apple.yml hands from the run of one version to the runs after it. Not used on a Mac by hand. */
const KEPT = process.env.KEPT && resolve(process.env.KEPT);
const REPORTS = join(homedir(), 'Library/Logs/DiagnosticReports');
let device;

const began = Date.now();
const say = (text) => console.log(`==> ${String(Math.round((Date.now() - began) / 60_000)).padStart(2)} min  ${text}`);
/** The longest that one command may take, and all of them. GitHub ends the job at 60 minutes and then keeps no log. On a
 *  frozen Mac the clean-up after this check took 10 minutes, so it ends well before that. One that passes takes under 30. */
const MINUTES = 15, ALL = 40;
/** How long a command may take now, in milliseconds. */
const time = (minutes) => {
  const left = began + ALL * 60_000 - Date.now();
  if (left <= 0) throw new Error(`the check took over ${ALL} minutes`);
  return Math.min(minutes * 60_000, left);
};
const run = (command, ...args) => limited(command, args, time(5));
const simctl = (...args) => limited('xcrun', ['simctl', ...args], time(4), 2);
const must = (ok, text) => { if (!ok) throw new Error(text); };
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Runs a command into a log file. When it fails or hangs, the lines that say why are shown. It is ended at once when
 *  `stop`, asked every second, says so. */
async function logged(log, command, args, env = {}, stop = () => false) {
  const path = join(WORK, `${log}.log`);
  const file = openSync(path, 'w'), limit = time(MINUTES);
  const code = await new Promise((done, failed) => {
    // SIGKILL: a test that hangs does not listen to less.
    const child = spawn(command, args, { stdio: ['ignore', file, file], env: { ...process.env, ...env }, timeout: limit, killSignal: 'SIGKILL' });
    let why = `took over ${Math.round(limit / 60_000)} minutes`;
    const look = setInterval(() => { if (stop()) { why = 'was stopped'; child.kill('SIGKILL'); } }, 1000);
    child.on('error', failed).on('close', (status, signal) => { clearInterval(look); done(signal ? why : status); });
  });
  if (code === 0) return;
  const text = readFileSync(path, 'utf8'), lines = text.trimEnd().split('\n'), errors = lines.filter((line) => /error:/.test(line));
  const error = new Error(`${log} ${Number.isInteger(code) ? 'failed' : code}, see ${path}\n${(errors.length ? errors.slice(0, 8) : lines.slice(-8)).join('\n')}`);
  throw Object.assign(error, { log: text });
}

// Building

/** One version of the app from the checkout at `root`, optimized as it ships. Gives back the .app. */
async function build(root, version) {
  await logged(`xcodegen-${version}`, 'xcodegen', ['generate', '--quiet', '--spec', join(root, 'apple/project.yml')]);
  const out = join(WORK, `build-${version}`);
  await logged(`build-${version}`, 'xcodebuild', ['-quiet', '-project', join(root, 'apple/Fuel.xcodeproj'), '-scheme', kind.scheme,
    '-configuration', 'Release', '-destination', `generic/platform=${kind.platform} Simulator`, '-derivedDataPath', out,
    'ARCHS=arm64', 'COMPILER_INDEX_STORE_ENABLE=NO', `CODE_SIGN_ENTITLEMENTS=${resolve('test/apple/open.entitlements')}`, 'build']);
  return join(out, `Build/Products/Release-${kind.sdk}/${kind.scheme}.app`);
}

async function buildSteps() {
  mkdirSync(join(WORK, 'steps'), { recursive: true });
  await logged('xcodegen-steps', 'xcodegen', ['generate', '--quiet', '--spec', 'test/apple/project.yml', '--project', join(WORK, 'steps')]);
  await logged('build-steps', 'xcodebuild', ['-quiet', '-project', join(WORK, 'steps/PhoneOff.xcodeproj'), '-scheme', kind.steps,
    '-destination', `generic/platform=${kind.platform} Simulator`, '-derivedDataPath', join(WORK, 'build-steps'), 'ARCHS=arm64', 'COMPILER_INDEX_STORE_ENABLE=NO', 'build-for-testing']);
}

/** The tool that makes the data and works out the scores, with the FuelCore of the checkout at `root`. */
async function madeUp(root, version) {
  const core = join(root, 'apple/FuelCore'), at = ['--package-path', core], source = 'Sources/fuel-made-up';
  if (!existsSync(join(core, source))) {
    cpSync(join('apple/FuelCore', source), join(core, source), { recursive: true });
    const manifest = join(core, 'Package.swift');
    writeFileSync(manifest, withTool(readFileSync(manifest, 'utf8')));
  }
  await logged(`build-made-up-${version}`, 'swift', ['build', ...at, '--product', 'fuel-made-up']);
  return join(run('swift', 'build', ...at, '--show-bin-path'), 'fuel-made-up');
}

// The simulator

function deleteOwn() {
  const { devices } = JSON.parse(simctl('list', 'devices', '-j'));
  for (const { name: own, udid } of Object.values(devices).flat()) {
    if (own !== DEVICE) continue;
    spawnSync('xcrun', ['simctl', 'shutdown', udid], { timeout: 60_000, killSignal: 'SIGKILL' });
    simctl('delete', udid);
  }
}

/** Services of iOS that mTOR does not use: wallpapers, widgets, Siri, search, photos and such. A new simulator sets them
 *  all up at once, which kept hundreds of threads waiting for the three cores of GitHub's Mac until it froze. */
const UNUSED = /^com\.apple\.(chronod|assistant|intelligence|siri|search|spotlight|corespotlight|hybridsearch|knowledge|proactive|suggestd|photo|cloudphoto|mediaanalysis|newsd|weatherd|fitness|remindd|contacts\.postersyncd|callintelligenced)/;

/** Switches them off in the new iPhone simulator. That takes a running one and counts from its next start, so this first
 *  start is as short as it can be: all at the same time. `simctl boot --disabledJob` does nothing on iOS 27. */
async function quiet({ runtimeRoot }) {
  const all = readdirSync(join(runtimeRoot, 'System/Library/LaunchDaemons')).map((f) => basename(f, '.plist'));
  const labels = ['com.apple.PosterBoard', ...all.filter((label) => UNUSED.test(label))];
  simctl('boot', device);
  // On a busy Mac some of these fail or hang. With 6 or more services left on, 90 to 314 threads were often waiting.
  const disable = (label, round) => new Promise((done) => {
    execFile('xcrun', ['simctl', 'spawn', device, 'launchctl', 'disable', `system/${label}`], { timeout: time(round === 1 ? 4 : 2), killSignal: 'SIGKILL' },
      (error) => done(error && (error.killed ? 'took too long' : error.message)));
  });
  // This one stopped a TestFlight run: the simulator had gone down by then. So the one retry starts it again first.
  const read = () => retriedOnce(() => limited('xcrun', ['simctl', 'spawn', device, 'launchctl', 'print-disabled', 'system'], time(4)), (error) => {
    console.log(`::warning::A simulator setup command failed and is retried once, after the simulator is started again. ${error.message.trim().split('\n').join(' ')}`);
    spawnSync('xcrun', ['simctl', 'shutdown', device], { timeout: 60_000, killSignal: 'SIGKILL' });
    simctl('boot', device);
  });
  const on = await switchedOff(labels, disable, read, (left, why) => say(`${left.length} of ${labels.length} services are still on. ${why.split('\n').join(' ')}`));
  simctl('shutdown', device);
  say(`Switched off ${labels.length - on.length} of ${labels.length} services that mTOR does not use`);
  if (on.length) console.log(`::warning::These services stayed on, which can freeze this Mac: ${on.join(', ')}`);
}

/** The newest system that this Xcode knows: a newer one can be there for another Xcode. */
function system() {
  const parts = (version) => version.split('.').map(Number);
  const [major, minor = 0] = parts(run('xcrun', '--sdk', kind.sdk, '--show-sdk-version'));
  const fits = JSON.parse(simctl('list', 'runtimes', '-j')).runtimes.filter((r) => {
    const [a, b = 0] = parts(r.version);
    return r.isAvailable && r.platform === kind.platform && (a < major || (a === major && b <= minor))
      && r.supportedDeviceTypes.some((d) => d.identifier === kind.type);
  });
  must(fits.length, `no ${kind.platform} simulator for this Xcode: add one in Xcode, Settings, Components`);
  return fits.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))[0];
}

async function start() {
  deleteOwn();
  const runtime = system();
  device = simctl('create', DEVICE, kind.type, runtime.identifier);
  if (name === 'phone') await quiet(runtime);
  await logged('boot', 'xcrun', ['simctl', 'bootstatus', device, '-b']);
  // A new simulator goes on setting itself up for minutes, which leaves GitHub's small Mac no room for the app.
  if (process.env.CI) for (let i = 0; i < 60 && loadavg()[0] > 10 * availableParallelism(); i++) await sleep(5000);
  return `${runtime.name}, with ${Math.round(loadavg()[0])} threads at work on the Mac`;
}

const close = () => spawnSync('xcrun', ['simctl', 'terminate', device, kind.app], { timeout: 60_000, killSignal: 'SIGKILL' });
const home = () => simctl('get_app_container', device, kind.app, 'data');
/** Where the app keeps its data. */
const folder = () => (name === 'phone' ? join(home(), 'Library/Application Support/Fuel')
  : join(simctl('get_app_container', device, kind.app, GROUP), 'Fuel'));

const files = (root) => (existsSync(root) ? readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : []);

/** Marks Apple Health as connected, as the page does in its own storage in the web view. That storage is a file named
 *  after a secret of this install, so the app has to have been open once. */
function connectHealth() {
  const web = files(join(home(), 'Library/WebKit'));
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

/** Installs a version for the first time, opens it empty, and puts the made-up year in it. */
async function fill(app) {
  simctl('install', device, app);
  simctl('launch', device, kind.app);
  if (name === 'phone') {
    for (let i = 0; i < 60 && !files(join(home(), 'Library/WebKit')).some((f) => basename(f) === 'origin'); i++) await sleep(1000);
    await sleep(3000);
  } else await sleep(5000);
  close();
  if (name === 'phone') connectHealth();
  rmSync(folder(), { recursive: true, force: true });
  cpSync(join(DATA, name), folder(), { recursive: true });
}

/** A food and an Apple score from the watch that wait on the iPhone. When it opens, the page adds the food and so writes
 *  all of its data anew, and the app does the same with Apple's scores. Without one it would not even read those. */
function wait(id) {
  if (name !== 'phone') return;
  const now = new Date(), day = Object.keys(readJSON(join(DATA, 'phone/fuel.json')).log).at(-1);
  writeFileSync(join(folder(), 'inbox.json'), JSON.stringify([JSON.stringify({
    format: 'fuel-entry', version: 1, id, at: now.getTime(), day, kind: 'meal', slot: 'Snacks',
    items: [{ foodId: 'madeoats', name: 'Made-up oats', g: 10, kcal: 38, p: 1.3, c: 6.8, f: 0.65 }],
  }), JSON.stringify({ format: 'fuel-entry', version: 2, id: `${id}apple`, at: now.getTime(), day, kind: 'apple', score: 6 })]));
}

/** Opens the installed version with the UI test, which waits for these scores and half a minute. A crash ends it: the
 *  test itself can then take very long to give up. On GitHub's Mac the test's own program once ended before the test did,
 *  which says nothing about the app. Only then the app is opened once more, for the whole test. */
async function open(version, scores) {
  const since = Date.now();
  const attempt = async (number) => {
    const from = Date.now(), log = number === 1 ? `open-${version}` : `open-${version}-again`, result = join(WORK, `${log}.xcresult`);
    try {
      await logged(log, 'xcodebuild', ['-project', join(WORK, 'steps/PhoneOff.xcodeproj'), '-scheme', kind.steps,
        '-destination', `id=${device}`, '-derivedDataPath', join(WORK, 'build-steps'), '-resultBundlePath', result, 'test-without-building',
        `-only-testing:${kind.steps}/${kind.test}/testOpen`, '-collect-test-diagnostics', 'never'],
      { TEST_RUNNER_SLEEP: scores.sleep, TEST_RUNNER_ATP: scores.atp, TEST_RUNNER_LOAD: scores.load }, () => newReports(since).length > 0);
    } catch (error) {
      await explain(result, from, noVerdict(error.log ?? ''));
      throw error;
    }
  };
  await judged(attempt, async () => (await crashes(since, 60)).length > 0, (error) => {
    console.log(`::warning::The test's own program ended before the test did, so the ${name} app is opened once more. ${error.message.split('\n')[0]}`);
    close();
  });
  close();
}

/** Prints why a test failed: Xcode's own words, and the crash report of the test's program. That one is waited for when
 *  the program `ended` early, as nothing is left of GitHub's Mac later. Never fails itself. */
async function explain(result, since, ended) {
  try {
    for (const why of failures(run('xcrun', 'xcresulttool', 'get', 'test-results', 'summary', '--path', result))) console.log(why);
  } catch (error) { console.log(`Xcode kept no reason. ${error.message.split('\n')[0]}`); }
  try {
    const reports = await awaited(() => newReports(since, `${kind.steps}-Runner`), ended ? 60 : 0);
    if (ended && !reports.length) console.log("The test's own program left no crash report within a minute.");
    for (const report of reports) console.log(crashLines(basename(report), readFileSync(report, 'utf8')).join('\n'));
  } catch (error) { console.log(`The crash report of the test's program cannot be read. ${error.message}`); }
}

// Crash reports

const newReports = (since, of = kind.process) => (existsSync(REPORTS) ? readdirSync(REPORTS) : [])
  .filter((f) => f.endsWith('.ips') && new RegExp(`^${of}[-_]\\d`).test(f)).map((f) => join(REPORTS, f))
  .filter((f) => statSync(f).mtimeMs >= since);

const crashes = (since, seconds) => awaited(() => newReports(since), seconds);

// Nothing lost

/** What a person would miss. The other files are worked out from these again, or hold what is on its way. */
const kept = () => files(folder()).map((f) => f.slice(folder().length + 1))
  .filter((f) => (name === 'phone' ? /^(fuel\.json|health-connected|Apple\/scores\.json|Body\/(\d{4}-\d{2}|read)\.json)$/ : /^(entries|pack)\.json$/).test(f));
const contents = (file) => { const text = readFileSync(join(folder(), file), 'utf8'); return text ? JSON.parse(text) : text; };

// The check

async function check() {
  rmSync(WORK, { recursive: true, force: true });
  mkdirSync(join(DATA, 'phone'), { recursive: true });
  mkdirSync(OLD, { recursive: true });
  const commit = run('git', 'rev-parse', '--verify', `${before}^{commit}`);
  run('git', 'archive', '-o', join(WORK, 'before.tar'), commit);
  run('tar', '-xf', join(WORK, 'before.tar'), '-C', OLD);

  say(`Building this version and the one before it, ${commit.slice(0, 7)}, with ${run('xcodebuild', '-version').replace('\n', ', ')}`);
  // One after another, and the simulator last: GitHub's Mac is small, and all at once took it 39 minutes.
  const timed = async (what, work) => { const from = Date.now(), made = await work; say(`${what}: ${Math.round((Date.now() - from) / 1000)} seconds`); return made; };
  const tool = await timed('The tool of this version', madeUp(process.cwd(), 'now'));
  const had = keptOf(KEPT, commit, kind.scheme);
  if (had) say('The one before was built and kept by its own run');
  const oldTool = had?.tool ?? await timed('The tool of the one before', madeUp(OLD, 'before'));
  const app = await timed('This version', build(process.cwd(), 'now'));
  const oldApp = had?.app ?? await timed('The one before', build(OLD, 'before'));
  await timed('The steps', buildSteps());
  say('Starting the simulator');
  const os = await start();

  const year = madeUpYear();
  writeFileSync(join(DATA, 'phone/fuel.json'), JSON.stringify(year));
  writeFileSync(join(DATA, 'pack.json'), packFrom(join(OLD, 'index.html'), year));
  // The files are the version before's own. This version's tool only reads them, in a copy, to say what must show.
  // A version before this one that does not work must not stop the one that mends it.
  let updated = true;
  const fails = (error) => console.log(`::warning::The version before this one does not work as it should. ${error.message.split('\n').join(' ')}`);
  try { await logged('fill-before', oldTool, ['fill', DATA, String(DAYS)]); } catch (error) {
    fails(error);
    updated = false;
    for (const made of ['phone/Body', 'phone/Apple', 'watch']) rmSync(join(DATA, made), { recursive: true, force: true });
    await logged('fill-now', tool, ['fill', DATA, String(DAYS)]);
  }
  const shown = (by) => {
    const copy = `${DATA}-read`;
    rmSync(copy, { recursive: true, force: true });
    cpSync(DATA, copy, { recursive: true });
    return JSON.parse(run(by, 'scores', copy))[name];
  };
  const scores = shown(tool);
  const { sets } = Object.values(year.training.blocks)[0];
  say(`Made up ${Object.keys(year.log).length} days of food, ${sets.length} sets and a heart rate for each minute. Simulator: ${os}`);

  if (updated) say('Opening the version before on it');
  try {
    if (updated) {
      await fill(oldApp);
      wait('madefrombefore');
      await open('before', shown(oldTool));
    } else await fill(app);
  } catch (error) {
    if (!updated) throw error;
    fails(error);
    close();
    if (!existsSync(join(folder(), name === 'phone' ? 'fuel.json' : 'pack.json'))) {
      updated = false;
      spawnSync('xcrun', ['simctl', 'uninstall', device, kind.app]);
      await fill(app);
    }
  }
  const saved = new Map(kept().map((file) => [file, contents(file)]));
  must(saved.size >= (name === 'phone' ? DAYS / 31 : 2) && (name !== 'phone' || saved.get('Apple/scores.json')?.length >= 5), 'the made-up data is not in the app');

  say(updated ? 'Installing this version over it, and opening it' : 'Opening this version');
  const since = Date.now();
  simctl('install', device, app);
  wait('madefromnow');
  let failure;
  try { await open('now', scores); } catch (error) { failure = error; }
  const reports = await crashes(since, failure ? 60 : 3);
  for (const report of reports) console.log(`\n${crashLines(basename(report), readFileSync(report, 'utf8')).join('\n')}\n`);
  if (reports.length) throw new Error(`the ${name} app crashed. Its crash report is above`);
  if (failure) throw failure;
  say(`It ran for 30 seconds and showed ${Object.values(scores).join(' / ')}`);

  const gone = [...saved].flatMap(([file, was]) => (existsSync(join(folder(), file)) ? lost(was, contents(file), file) : [file]));
  must(!gone.length, `the update lost ${gone.length} things: ${gone.slice(0, 10).join(', ')}`);
  if (name === 'phone') {
    must(contents('fuel.json').synced?.madefromnow, 'the app saved nothing');
    must(contents('Apple/scores.json').some((kept) => kept.id === 'madefromnowapple'), 'the app did not keep a new Apple score');
  }
  say(`Nothing was lost: ${saved.size} files hold all they held before`);
  if (KEPT) keep(KEPT, run('git', 'rev-parse', 'HEAD'), app, tool);
  if (!updated) console.log('::warning::The update was not checked: the version before could not make its own data or be opened on it.');
}

try {
  await check();
  console.log(`\nThe ${name} app opens.`);
} catch (error) {
  console.log(`::error::The ${name} app did not pass: ${error.message.split('\n')[0]}`);
  console.log(error.message);
  process.exitCode = 1;
} finally {
  // GitHub's Mac is thrown away after this, and a clean-up that hangs would hold up the answer.
  if (device && !process.env.KEEP && !process.env.CI) deleteOwn();
}
