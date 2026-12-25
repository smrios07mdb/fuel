// The parts of open.mjs that need no simulator. test/site.test.mjs tests them.
import { execFileSync } from 'node:child_process';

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
