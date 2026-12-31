// Tor doing an exercise of Train, in a box 100 wide and 84 high. Each exercise is one drawing that takes t:
// 0 is the start of a rep, 1 is its end, and the numbers between are the way there.
// The drawings are in poses-*.mjs, by the part of the body. parts.mjs holds what they are made of, figures.mjs how Tor
// stands, sits, lies and hangs. match.mjs finds the drawing of an exercise from its name.
import { W, H, n, stroke, flexing, leg, floor } from './parts.mjs';
import { PUSH } from './poses-push.mjs';
import { PULL } from './poses-pull.mjs';
import { ARMS } from './poses-arms.mjs';
import { LEGS } from './poses-legs.mjs';
import { CORE } from './poses-core.mjs';
export { INK, WHITE, PINK, LIME, LILAC, W, H } from './parts.mjs';

/* When the sets of the exercise are done: Tor flexes, the same for every exercise. */
function done() {
  const one = s => leg([50 + s * 5, 66], [50 + s * 7 - 2, 78.5], { j: [50 + s * 6 - 1, 72], turn: s * 8 });
  return floor + one(-1) + one(1) + flexing(50, 48, 19, { flex: true, eyes: 'happy' })
    + stroke([[50, 12], [50, 18]], 2) + stroke([[36, 15], [39, 20]], 2) + stroke([[64, 15], [61, 20]], 2);
}
export const doneArt = done, DONE_BOX = [14, 6, 72, 76];

// the part of the body each group is listed under on the sheet
export const GROUPS = [['Chest, shoulders and lying triceps', PUSH], ['Back', PULL], ['Arms', ARMS], ['Legs', LEGS], ['Abs', CORE]];
// every drawing by its word: { name, muscle, start, end, draw, box }. box is the part of the picture shown.
export const EXERCISES = Object.fromEntries(GROUPS.flatMap(([, group]) => Object.entries(group)).map(([key, e]) => [key, { box: [0, 0, W, H], ...e }]));
// the three of the first cards keep the closer view they were drawn with
Object.assign(EXERCISES.bench, { box: [15, 3, 84, 79], how: 'From the side. He lies flat, head to the left, feet on the floor. The bar is seen from its end.' });
Object.assign(EXERCISES.squat, { box: [5, 10, 74, 72], how: 'From the side. The bar lies on his upper back and stays over his feet.' });
Object.assign(EXERCISES.pulldown, { box: [5, 0, 87, 82], how: 'From the front. He sits, grips wide, and the cable lifts mitochondria off the stack.' });

// One rep, as a loop: a hold at the start, the way there, a hold at the end, the way back. p runs from 0 to 1.
export function rep(p) {
  const ease = x => x * x * (3 - 2 * x), [hold, move] = [.1, .4];
  if (p < hold) return 0;
  if (p < hold + move) return ease((p - hold) / move);
  if (p < 2 * hold + move) return 1;
  return 1 - ease((p - 2 * hold - move) / move);
}
// true on the way back. A drawing that comes back another way than it went is told so: draw(t, { back: true }).
export const onWayBack = p => p >= .6;
// a drawing, `width` wide, showing the part of the box that holds it: [left, top, width, height]
export const svg = (art, width, [x, y, w, h] = [0, 0, W, H]) => `<svg viewBox="${x} ${y} ${w} ${h}" width="${n(width)}" height="${n(width * h / w)}">${art}</svg>`;
