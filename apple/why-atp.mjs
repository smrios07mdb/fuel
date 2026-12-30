#!/usr/bin/env node
// Says in plain words why the live ATP on the watch is high or low, from the records on the iPhone.
// Run it from any folder: node apple/why-atp.mjs        (--all shows every change of the last 7 days)
// It only reads. The iPhone may be locked, once it has been unlocked since it was started.
// With more than one iPhone, name one: FUEL_IPHONE=<udid> node apple/why-atp.mjs
// What it prints is made from real health readings: never put it in a log, a pull request or this public repository.
// docs/watch-sync.md, "Why ATP is what it is", has the rules of the file.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = 'io.github.smrios07mdb.fuel';
const FILE = 'Library/Application Support/Fuel/ATP/live.json';
const SHOWN = 10;

// The readings by the names LiveReady.swift gives them.
const PARTS = {
  activity: ['Activity', { today: "Today's effort and active calories", recent: 'The last 7 days of effort' }],
  vitals: ['Vitals', {
    hrv: 'Heart rate variability last night', resting: 'Heart rate asleep', breathing: 'Breathing rate asleep',
    wrist: 'Wrist temperature', oxygen: 'Blood oxygen', typical: 'No reading of the night is off', dayHRV: 'Heart rate variability today', dayHeart: 'Heart rate at rest today',
  }],
  sleep: ['Sleep', { night: 'Last night', recent: 'The last 7 nights', nap: 'Naps today' }],
};

class Reason extends Error {}

// The word of the range a live number is in, by the rules of this checkout: a record keeps the word of the watch app
// that made it, and one from before the live number had ranges of its own has the morning's.
const RANGES = JSON.parse(readFileSync(new URL('FuelCore/Sources/FuelCore/scores.json', import.meta.url), 'utf8')).live.ranges;
export const rangeWord = value => RANGES.find(range => Math.round(value / 10) >= range.from)?.word;

const signed = n => { const text = Math.abs(n).toFixed(2); return text === '0.00' ? '0' : (n > 0 ? '+' : '-') + text; };
const sum = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

export function ago(at, now) {
  const minutes = Math.round((now - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${sum(minutes, 'minute')} ago`;
  if (minutes < 48 * 60) return `${sum(Math.floor(minutes / 60), 'hour')} ago`;
  return `${sum(Math.floor(minutes / 1440), 'day')} ago`;
}

const clock = at => new Date(at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** The file in plain words. `all` lists every change it holds. */
export function words(file, now, all = false) {
  const records = [...(file.records ?? [])].sort((a, b) => b.at - a.at);
  if (file.off) return 'mTOR on the iPhone is not connected to Apple Health, so it keeps no ATP records.';
  if (!records.length) {
    return 'The iPhone has no ATP record from the last 7 days. The watch sends one when the live ATP changes. '
      + 'If it just changed, wait for the watch to reach the iPhone. If this stays, check that the watch app is up to date.';
  }
  const [one] = records, lines = [];
  lines.push(`ATP ${one.value}${rangeWord(one.value) ? `, ${rangeWord(one.value)}` : ''}. Worked out ${ago(one.at, now)}, ${clock(one.at)}.`);
  lines.push(`The morning ATP that day was ${one.morning}.`);
  lines.push('This is the last change the iPhone has. The watch sends the next one when the number changes, at most every 10 minutes.');
  const known = Object.keys(PARTS).filter(key => one[key] && Object.keys(one[key].readings).length);
  const lowest = known.filter(key => one[key].number < 0).sort((a, b) => one[a].number - one[b].number)[0];
  lines.push('', lowest ? `${PARTS[lowest][0]} is the lowest part, and the lowest part leads.` : 'No part is under usual.');
  lines.push('Each number runs from -1 (worst) to +1. 0 is usual.');
  if (one.late) lines.push(`Staying up past the usual took ${one.late} of the 100 off, after the three parts.`);
  for (const [key, [name, readings]] of Object.entries(PARTS)) {
    const part = one[key];
    if (!part || !Object.keys(part.readings).length) { lines.push('', `${name}: nothing known, so it changed nothing.`); continue; }
    lines.push('', `${name} ${signed(part.number)}${part.mark ? `, ${part.mark.toLowerCase()}` : ''}`);
    // The one that counts most first. A name from a newer watch app is shown as it is.
    for (const [id, n] of Object.entries(part.readings).sort((a, b) => a[1] - b[1])) lines.push(`  ${signed(n).padStart(5)}  ${readings[id] ?? id}`);
    const missing = Object.keys(readings).filter(id => !(id in part.readings) && id !== 'nap' && id !== 'typical');
    if (missing.length) lines.push(`  Not known: ${missing.map(id => readings[id]).join(', ')}`);
  }
  const listed = all ? records : records.slice(0, SHOWN);
  lines.push('', `Changes, newest first (${listed.length} of ${records.length}):`);
  for (const r of listed) lines.push(`  ${clock(r.at)}  ATP ${r.value}  Activity ${signed(r.activity.number)}, Vitals ${signed(r.vitals.number)}, Sleep ${signed(r.sleep.number)}${r.late ? `, late -${r.late}` : ''}`);
  if (listed.length < records.length) lines.push('  Add --all for the rest.');
  lines.push('', `mTOR ${one.watch} on the watch, ${one.phone ?? 'unknown'} on the iPhone.`);
  lines.push('Made from real health readings: keep this out of logs, pull requests and the repository.');
  return lines.join('\n');
}

/** Why the copy failed, from what devicectl said. Its own words always follow. */
export function reason(said) {
  if (/no such file|couldn.t be opened because there is no such|does not exist|not find the (file|item)|file not found/i.test(said)) {
    return 'The iPhone has no ATP file yet. Update mTOR on the iPhone and open it once.';
  }
  if (/not installed|\bno app\b|unable to find (the )?app|container.*not found/i.test(said)) return 'mTOR is not installed on this iPhone.';
  if (/timed? ?out|unavailable|not connected|disconnected|not found|unable to (connect|locate)|tunnel/i.test(said)) {
    return 'The iPhone cannot be reached. Put it on the same Wi-Fi as this Mac or connect the cable, then run this again.';
  }
  if (/lock|passcode|permission|not permitted|protected/i.test(said)) {
    return 'The iPhone did not let this Mac read the file. Unlock it once after a restart. If it was unlocked, the installed mTOR may be from TestFlight: '
      + 'a Mac can read only an app installed from a Mac, with bash apple/install.sh.';
  }
  return 'The file could not be copied from the iPhone.';
}

function devicectl(dir, ...args) {
  const out = join(dir, 'answer.json');
  const run = spawnSync('xcrun', ['devicectl', ...args, '--quiet', '--timeout', '45', '--json-output', out], { encoding: 'utf8', timeout: 60000 });
  if (run.error?.code === 'ENOENT') throw new Reason('This needs a Mac with Xcode.');
  let answer = {};
  try { answer = JSON.parse(readFileSync(out, 'utf8')); } catch { /* it stopped before it could answer */ }
  const said = run.error?.code === 'ETIMEDOUT' ? 'The command timed out.' : `${run.stderr ?? ''}`.trim();
  return { ok: run.status === 0, answer, said };
}

// Field names differ between Xcode releases, as in install.sh.
function phones(answer) {
  return (answer.result?.devices ?? []).map(d => {
    const hardware = d.properties?.hardware ?? d.hardwareProperties ?? {}, link = d.properties?.connection ?? d.connectionProperties ?? {};
    return { type: hardware.deviceType, real: (hardware.reality ?? 'physical') === 'physical', paired: link.pairingState === 'paired',
      udid: hardware.udid, name: (d.properties?.state ?? d.deviceProperties ?? {}).name };
  }).filter(d => d.type === 'iPhone' && d.real && d.paired && d.udid);
}

function copied(dir) {
  let phone = process.env.FUEL_IPHONE;
  if (!phone) {
    const list = devicectl(dir, 'list', 'devices');
    if (!list.ok) throw new Reason(`This Mac could not list its devices.\n${list.said}`);
    const found = phones(list.answer);
    if (!found.length) throw new Reason('No paired iPhone found. Connect it to this Mac with a cable, unlock it and tap Trust.');
    if (found.length > 1) throw new Reason(`More than one iPhone found:\n${found.map(d => `${d.udid}  ${d.name}`).join('\n')}\nPick one: FUEL_IPHONE=<udid> node apple/why-atp.mjs`);
    phone = found[0].udid;
  }
  const to = join(dir, 'live.json');
  const copy = devicectl(dir, 'device', 'copy', 'from', '--device', phone, '--domain-type', 'appDataContainer',
    '--domain-identifier', APP, '--source', FILE, '--destination', to);
  if (!copy.ok) throw new Reason(`${reason(copy.said)}\nWhat the Mac said: ${copy.said || 'nothing'}`);
  let file;
  try { file = JSON.parse(readFileSync(to, 'utf8')); } catch { throw new Reason('The file came over but could not be read.'); }
  if (file.format !== 'mtor-atp') throw new Reason('The file is not an ATP file.');
  if (file.version !== 1) throw new Reason('The file is from a newer mTOR. Update this repository, then run this again.');
  return file;
}

function main() {
  if (process.env.CI || process.env.GITHUB_ACTIONS) throw new Reason('This prints health data, so it does not run in CI.');
  // Only this user can open the folder. A stop from outside waits for the step under way, so that the copy always goes.
  const dir = mkdtempSync(join(tmpdir(), 'mtor-atp-'));
  let stopped = false;
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => { stopped = true; });
  let file;
  try { file = copied(dir); } finally { rmSync(dir, { recursive: true, force: true }); }
  if (!stopped) console.log(words(file, Date.now(), process.argv.includes('--all')));
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(); } catch (e) {
    if (!(e instanceof Reason)) throw e;
    console.error(e.message);
    process.exitCode = 1;
  }
}
