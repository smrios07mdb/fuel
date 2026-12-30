// The parts of open.mjs that need no simulator. test/site.test.mjs tests them.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';

/** Runs a command and gives back what it printed. One that hangs is ended after `limit` milliseconds, and run again
 *  while `tries` are left: simctl can hang on a slow Mac. */
export function run(command, args, limit, tries = 1) {
  try {
    return execFileSync(command, args, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], timeout: limit, killSignal: 'SIGKILL' }).trim();
  } catch (error) {
    if (error.code !== 'ETIMEDOUT') throw error;
    if (tries > 1) return run(command, args, limit, tries - 1);
    throw new Error(`${[command, ...args].join(' ')} took over ${Math.round(limit / 1000)} seconds`);
  }
}

/** For a setup command only, never for a check. When it fails, `before` is told why, says so in the log and gets ready,
 *  and the command is run once more. A second failure is thrown. */
export function retriedOnce(command, before) {
  try {
    return command();
  } catch (error) {
    before(error);
    return command();
  }
}

/** Switches off all `labels` and gives back those that stayed on. `disable` gets a label and the round, and gives back why
 *  it failed, if it did. `read` gives what `launchctl print-disabled` prints: only that counts. What is not off there is
 *  done again, up to `rounds` times, also when it was off before: a simulator that starts again can forget it. */
export async function switchedOff(labels, disable, read, tell, rounds = 3) {
  let left = labels;
  for (let round = 1; round <= rounds && left.length; round++) {
    const why = (await Promise.all(left.map((label) => disable(label, round)))).find(Boolean);
    const off = read();
    left = labels.filter((label) => !off.includes(`"${label}" => disabled`));
    if (left.length) tell(left, why ?? 'No command failed.');
  }
  return left;
}

/** Whether Xcode's log of a failed test says nothing about the app. A check that fails, and an app that closes, leave a
 *  line with "error:". There is none when the test's own program, the runner, ended before the test did. */
export const noVerdict = (log) => log.includes('** TEST EXECUTE FAILED **') && !/error:/.test(log);

/** Runs `attempt`, given 1. Only when it fails with no verdict (`error.log`) and `crashed` finds no crash of the app, it
 *  runs once more, given 2, after `warn`. Every other failure, and any second one, is thrown. */
export async function judged(attempt, crashed, warn) {
  try {
    return await attempt(1);
  } catch (error) {
    if (!noVerdict(error.log ?? '') || await crashed()) throw error;
    warn(error);
  }
  return attempt(2);
}

/** What `find` finds, asked each second for at most so many `seconds`: the system takes a while to write a crash report. */
export async function awaited(find, seconds, pause = sleep) {
  for (let i = 0; i < seconds && !find().length; i++) await pause(1000);
  if (find().length) await pause(2000); // it may still be writing
  return find();
}

/** Why the tests failed, from what `xcresulttool get test-results summary` prints. The log does not always say. */
export const failures = (summary) => (JSON.parse(summary).testFailures ?? []).map((f) => `${f.testIdentifierString}: ${f.failureText}`);

/** An older Package.swift with the tool that makes the data, for a version from before that tool. */
export function withTool(manifest) {
  if (manifest.includes('"fuel-made-up"')) return manifest;
  const at = manifest.indexOf('        .testTarget(');
  if (at < 0) throw new Error('the version before has no place for fuel-made-up in its Package.swift');
  return `${manifest.slice(0, at)}        .executableTarget(name: "fuel-made-up", dependencies: ["FuelCore"]),\n${manifest.slice(at)}`;
}

/** The report's own lines: what happened, and where in the code, newest call first. */
export function crashLines(file, text) {
  // One line about the file, then the report.
  const r = JSON.parse(text.slice(text.indexOf('\n') + 1)), out = [`Crash report ${file}`];
  out.push(`Process: ${r.procName}, ${r.osVersion?.train ?? ''}`, `Exception: ${JSON.stringify(r.exception)}`);
  if (r.termination) out.push(`Termination: ${JSON.stringify(r.termination)}`);
  for (const [image, lines] of Object.entries(r.asi ?? {})) out.push(...[lines].flat().map((line) => `${image}: ${line}`));
  const thread = r.threads?.[r.faultingThread];
  out.push(`Thread ${r.faultingThread} crashed${thread?.queue ? `, queue ${thread.queue}` : ''}:`);
  for (const [i, f] of (thread?.frames ?? []).slice(0, 40).entries()) {
    const place = f.symbol ? `${f.symbol} + ${f.symbolLocation}` : `0x${f.imageOffset.toString(16)}`;
    out.push(`${String(i).padStart(2)}  ${r.usedImages?.[f.imageIndex]?.name ?? '?'}  ${place}${f.sourceLine ? ` (${f.sourceFile}:${f.sourceLine})` : ''}`);
  }
  return out;
}

/** Where `after` does not have what `before` has. More than that is fine: a newer version may add to the data. */
export function lost(before, after, at = '') {
  if (Array.isArray(before)) {
    if (!Array.isArray(after)) return [at];
    // A list may grow, and what was in it keeps its order.
    let from = 0;
    return before.flatMap((value, i) => {
      const found = after.findIndex((other, j) => j >= from && !lost(value, other).length);
      if (found < 0) return [`${at}[${i}]`];
      from = found + 1;
      return [];
    });
  }
  if (before === null || typeof before !== 'object') return Object.is(before, after) ? [] : [at || 'value'];
  if (after === null || typeof after !== 'object' || Array.isArray(after)) return [at || 'value'];
  return Object.keys(before).flatMap((k) => (Object.hasOwn(after, k) ? lost(before[k], after[k], `${at}/${k}`) : [`${at}/${k}`]));
}

/** Keeps the built app and tool of `commit` in `folder`, in place of what was there. The tool reads its scores.json from
 *  the bundle beside it, so that goes along. */
export function keep(folder, commit, app, tool) {
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const beside = readdirSync(dirname(tool)).filter((name) => name.endsWith('.bundle')).map((name) => join(dirname(tool), name));
  for (const path of [app, tool, ...beside]) cpSync(path, join(folder, basename(path)), { recursive: true, verbatimSymlinks: true });
  writeFileSync(join(folder, 'commit'), commit); // last, so half a copy is never used
}

/** The app of `scheme` and the tool kept there, or null when they are not of `commit`. */
export function keptOf(folder, commit, scheme) {
  const [app, tool] = [`${scheme}.app`, 'fuel-made-up'].map((name) => join(folder || '', name));
  const right = folder && existsSync(join(folder, 'commit')) && readFileSync(join(folder, 'commit'), 'utf8') === commit;
  return right && existsSync(app) && existsSync(tool) ? { app, tool } : null;
}
