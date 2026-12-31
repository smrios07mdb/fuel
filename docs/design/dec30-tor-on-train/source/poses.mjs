// The drawings and the name rules were drawn here first. Since they were built, the page holds them, in
// page/tor-moves.js, and draw.mjs reads them from there.
import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../../../../page/tor-moves.js', import.meta.url), 'utf8');
export const { INK, WHITE, PINK, LIME, LILAC, W, H, EXERCISES, GROUPS, doneArt, DONE_BOX, rep, onWayBack, svg } = new Function(code + '\nreturn TOR_MOVES;')();
