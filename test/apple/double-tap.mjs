// Checks the action behind a double tap on the iPhone's back (docs/body.md, "A double tap on the iPhone"), by hand:
//
//   node test/apple/double-tap.mjs
//
// It builds the iPhone app, opens it in a simulator of its own and runs Phone/DoubleTap.swift, which hands the app's
// action a made-up picture of Apple's Readiness page through the system, as Shortcuts does. Then it looks for the
// picture in the app's files: none may be left. It needs a Mac with Xcode 27, XcodeGen and Node 24. KEEP=1 keeps the
// simulator. Back Tap and Apple's real page are only on a real iPhone. Logs are in apple/build/double-tap.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../..', import.meta.url)));
const APP = 'io.github.smrios07mdb.fuel', DEVICE = 'mTOR double tap', WORK = resolve('apple/build/double-tap');
mkdirSync(join(WORK, 'steps'), { recursive: true });

const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8', timeout: 300_000 }).trim();
/** Runs a command into a log file. When it fails, the lines that say why are shown. */
function logged(name, command, args, env = {}) {
  const r = spawnSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 20 * 60_000, env: { ...process.env, ...env } });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`, path = join(WORK, `${name}.log`);
  writeFileSync(path, text);
  console.log(`==> ${name}: ${r.status === 0 ? 'done' : 'failed'}`);
  if (r.status !== 0) throw new Error(`${name} failed, see ${path}\n${text.split('\n').filter((line) => /error:/.test(line)).slice(0, 8).join('\n')}`);
}
function deleteOwn() {
  for (const { name, udid } of Object.values(JSON.parse(simctl('list', 'devices', '-j')).devices).flat()) {
    if (name !== DEVICE) continue;
    spawnSync('xcrun', ['simctl', 'shutdown', udid]);
    simctl('delete', udid);
  }
}
/** The pictures among the files of the app, by how the files start. */
const pictures = (folder) => readdirSync(folder, { recursive: true, withFileTypes: true }).filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name)).filter((path) => statSync(path).size > 8
    && ['89504e47', 'ffd8ff'].some((start) => readFileSync(path).subarray(0, 4).toString('hex').startsWith(start)));

deleteOwn();
try {
  logged('xcodegen', 'xcodegen', ['generate', '--quiet', '--spec', 'apple/project.yml']);
  logged('xcodegen-steps', 'xcodegen', ['generate', '--quiet', '--spec', 'test/apple/project.yml', '--project', join(WORK, 'steps')]);
  const fixed = ['ARCHS=arm64', 'COMPILER_INDEX_STORE_ENABLE=NO', '-destination', 'generic/platform=iOS Simulator'];
  logged('build', 'xcodebuild', ['-quiet', '-project', 'apple/Fuel.xcodeproj', '-scheme', 'Fuel', '-derivedDataPath', join(WORK, 'app'),
    `CODE_SIGN_ENTITLEMENTS=${resolve('test/apple/open.entitlements')}`, ...fixed, 'build']);
  logged('build-steps', 'xcodebuild', ['-quiet', '-project', join(WORK, 'steps/PhoneOff.xcodeproj'), '-scheme', 'PhoneSteps',
    '-derivedDataPath', join(WORK, 'tests'), ...fixed, 'build-for-testing']);
  const device = simctl('create', DEVICE, 'com.apple.CoreSimulator.SimDeviceType.iPhone-17');
  simctl('bootstatus', device, '-b');
  simctl('install', device, join(WORK, 'app/Build/Products/Debug-iphonesimulator/Fuel.app'));
  simctl('launch', device, APP);
  const files = simctl('get_app_container', device, APP, 'data');
  logged('double-tap', 'xcodebuild', ['test-without-building', '-project', join(WORK, 'steps/PhoneOff.xcodeproj'), '-scheme', 'PhoneSteps',
    '-derivedDataPath', join(WORK, 'tests'), '-destination', `id=${device}`, '-only-testing:PhoneSteps/DoubleTap'],
  { TEST_RUNNER_SCORES: join(files, 'Library/Application Support/Fuel/Apple/scores.json') });
  const left = pictures(files);
  if (left.length) throw new Error(`the app kept a picture:\n${left.join('\n')}`);
  console.log('==> The action read the picture, saved it once, took it back and kept no picture');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  if (!process.env.KEEP) deleteOwn();
}
