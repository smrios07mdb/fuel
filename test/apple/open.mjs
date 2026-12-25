// Opens the finished iPhone or watch app in a simulator, as GitHub does before each TestFlight upload:
//
//   node test/apple/open.mjs phone [commit]      or: node test/apple/open.mjs watch [commit]
//
// `commit` is the version before this one, such as the last one on TestFlight. Without it that is origin/main.
// 1. Builds both versions in Release, and makes over a year of made-up data (made-up-year.mjs, fuel-made-up).
// 2. Opens the version before on that data, so what is on the simulator is that version's own.
// 3. Installs this version over it and opens it. It must run for 30 seconds and show the right scores.
// 4. Checks that everything that was saved is still there.
// When the app crashes, the crash report is printed. It needs a Mac with Xcode, XcodeGen and Node 24, makes its own
// simulator and deletes it. KEEP=1 keeps that. Logs are in apple/build/open.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism, homedir, loadavg } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { DAYS, madeUpYear, packFrom } from './made-up-year.mjs';
import { crashLines, lost } from './open-parts.mjs';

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
const REPORTS = join(homedir(), 'Library/Logs/DiagnosticReports');
let device;

const began = Date.now();
const say = (text) => console.log(`==> ${String(Math.round((Date.now() - began) / 60_000)).padStart(2)} min  ${text}`);
const run = (command, ...args) => execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const simctl = (...args) => run('xcrun', 'simctl', ...args);
const must = (ok, text) => { if (!ok) throw new Error(text); };
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** The longest that one command may take. */
const MINUTES = 15;

/** Runs a command into a log file. When it fails or hangs, the lines that say why are shown. It is ended at once when
 *  `stop`, asked every second, says so. */
async function logged(log, command, args, env = {}, stop = () => false) {
  const path = join(WORK, `${log}.log`);
  const file = openSync(path, 'w');
  const code = await new Promise((done, failed) => {
    // SIGKILL: a test that hangs does not listen to less.
    const child = spawn(command, args, { stdio: ['ignore', file, file], env: { ...process.env, ...env }, timeout: MINUTES * 60_000, killSignal: 'SIGKILL' });
    let why = `took over ${MINUTES} minutes`;
    const look = setInterval(() => { if (stop()) { why = 'was stopped'; child.kill('SIGKILL'); } }, 1000);
    child.on('error', failed).on('close', (status, signal) => { clearInterval(look); done(signal ? why : status); });
  });
  if (code === 0) return;
  const lines = readFileSync(path, 'utf8').trimEnd().split('\n'), errors = lines.filter((line) => /error:/.test(line));
  throw new Error(`${log} ${Number.isInteger(code) ? 'failed' : code}, see ${path}\n${(errors.length ? errors.slice(0, 8) : lines.slice(-8)).join('\n')}`);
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

async function madeUp() {
  const at = ['--package-path', 'apple/FuelCore'];
  await logged('build-made-up', 'swift', ['build', ...at, '--product', 'fuel-made-up']);
  return join(run('swift', 'build', ...at, '--show-bin-path'), 'fuel-made-up');
}

// The simulator

function deleteOwn() {
  const { devices } = JSON.parse(simctl('list', 'devices', '-j'));
  for (const { name: own, udid } of Object.values(devices).flat()) {
    if (own !== DEVICE) continue;
    spawnSync('xcrun', ['simctl', 'shutdown', udid]);
    simctl('delete', udid);
  }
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
  return fits.sort((a, b) => b.version.localeCompare(a.version, undefined, { numeric: true }))[0].identifier;
}

async function start() {
  deleteOwn();
  const runtime = system();
  device = simctl('create', DEVICE, kind.type, runtime);
  await logged('boot', 'xcrun', ['simctl', 'bootstatus', device, '-b']);
  // A new simulator goes on setting itself up for minutes, which leaves GitHub's small Mac no room for the app.
  if (process.env.CI) for (let i = 0; i < 60 && loadavg()[0] > availableParallelism(); i++) await sleep(5000);
  return runtime.split('.').at(-1);
}

const close = () => spawnSync('xcrun', ['simctl', 'terminate', device, kind.app]);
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

/** A food from the watch that waits on the iPhone. The page adds it when it opens, and so writes all of its data anew. */
function wait(id) {
  if (name !== 'phone') return;
  const now = new Date(), day = Object.keys(readJSON(join(DATA, 'phone/fuel.json')).log).at(-1);
  writeFileSync(join(folder(), 'inbox.json'), JSON.stringify([JSON.stringify({
    format: 'fuel-entry', version: 1, id, at: now.getTime(), day, kind: 'meal', slot: 'Snacks',
    items: [{ foodId: 'madeoats', name: 'Made-up oats', g: 10, kcal: 38, p: 1.3, c: 6.8, f: 0.65 }],
  })]));
}

/** Opens the installed version with the UI test, which waits for these scores and half a minute. A crash ends it: the
 *  test itself can then take very long to give up. */
async function open(version, scores) {
  const since = Date.now();
  await logged(`open-${version}`, 'xcodebuild', ['-project', join(WORK, 'steps/PhoneOff.xcodeproj'), '-scheme', kind.steps,
    '-destination', `id=${device}`, '-derivedDataPath', join(WORK, 'build-steps'), 'test-without-building',
    `-only-testing:${kind.steps}/${kind.test}/testOpen`, '-collect-test-diagnostics', 'never'],
  { TEST_RUNNER_SLEEP: scores.sleep, TEST_RUNNER_ATP: scores.atp, TEST_RUNNER_LOAD: scores.load }, () => newReports(since).length > 0);
  close();
}

// Crash reports

const newReports = (since) => (existsSync(REPORTS) ? readdirSync(REPORTS) : [])
  .filter((f) => f.endsWith('.ips') && new RegExp(`^${kind.process}[-_]\\d`).test(f)).map((f) => join(REPORTS, f))
  .filter((f) => statSync(f).mtimeMs >= since);

/** The system takes a while to write one. */
async function crashes(since, seconds) {
  for (let i = 0; i < seconds && !newReports(since).length; i++) await sleep(1000);
  if (newReports(since).length) await sleep(2000); // it may still be writing
  return newReports(since);
}

// Nothing lost

/** What a person would miss. The other files are worked out from these again. */
const kept = () => files(folder()).map((f) => f.slice(folder().length + 1))
  .filter((f) => (name === 'phone' ? /^(fuel\.json|health-connected|Body\/(\d{4}-\d{2}|read)\.json)$/ : /^(entries|pack)\.json$/).test(f));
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
  const tool = await madeUp();
  const app = await build(process.cwd(), 'now');
  const oldApp = await build(OLD, 'before');
  await buildSteps();
  say('Starting the simulator');
  const os = await start();

  const year = madeUpYear();
  writeFileSync(join(DATA, 'phone/fuel.json'), JSON.stringify(year));
  writeFileSync(join(DATA, 'pack.json'), packFrom(join(OLD, 'index.html'), year));
  await logged('fill', tool, ['fill', DATA, String(DAYS)]);
  const scores = JSON.parse(run(tool, 'scores', DATA))[name];
  const { sets } = Object.values(year.training.blocks)[0];
  say(`Made up ${Object.keys(year.log).length} days of food, ${sets.length} sets and a heart rate for each minute. Simulator: ${os}`);

  // A version before this one that does not work must not stop the one that mends it.
  say('Opening the version before on it');
  let updated = true;
  try {
    await fill(oldApp);
    wait('madefrombefore');
    await open('before', scores);
  } catch (error) {
    console.log(`::warning::The version before this one did not open as it should. ${error.message.split('\n').join(' ')}`);
    close();
    if (!existsSync(join(folder(), name === 'phone' ? 'fuel.json' : 'pack.json'))) {
      updated = false;
      spawnSync('xcrun', ['simctl', 'uninstall', device, kind.app]);
      await fill(app);
    }
  }
  const saved = new Map(kept().map((file) => [file, contents(file)]));
  must(saved.size >= (name === 'phone' ? DAYS / 31 : 2), 'the made-up data is not in the app');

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
  if (name === 'phone') must(contents('fuel.json').synced?.madefromnow, 'the app saved nothing');
  say(`Nothing was lost: ${saved.size} files hold all they held before the update`);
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
