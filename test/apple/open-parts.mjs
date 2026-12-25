// The parts of open.mjs that need no simulator. test/site.test.mjs tests them.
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
    out.push(`${String(i).padStart(2)}  ${r.usedImages?.[f.imageIndex]?.name ?? '?'}  ${place}${f.sourceFile ? ` (${f.sourceFile}:${f.sourceLine})` : ''}`);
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
