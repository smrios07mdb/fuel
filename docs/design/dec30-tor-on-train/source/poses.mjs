// Tor doing an exercise of Train, in a box 100 wide and 84 high. Each exercise is one drawing that takes t:
// 0 is the start of a rep, 1 is its end, and the numbers between are the way there.
// Tor, the mitochondria and the lines are those of the workout drawings (docs/design/dec30-workout-icons, set B).
import { tor, mito, dot, oval, box, sweat } from '../../dec30-workout-icons/source/tor.mjs';

export const INK = '#14102B', WHITE = '#FFFFFF', PINK = '#FF9BDD', LIME = '#C6F432', LILAC = '#B5A1FF';
export const W = 100, H = 84;
const LINE = 2, FLOOR = 80;

const n = v => +v.toFixed(2);
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const turned = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
const path = pts => 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L');
const stroke = (pts, w = LINE, colour = INK, more = '') => `<path d="${path(pts)}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

// Tor's outline, as in tor.mjs, rx wide and ry high from his middle. He is a cell, so he flattens when he lies down.
const WOBBLE = Array.from({ length: 72 }, (_, i) => { const a = 2 * Math.PI * i / 72; return [a, (26.2 + 1.1 * Math.sin(3 * a + .6) + .6 * Math.sin(5 * a + 1.2)) / 26.2]; });
const outline = (rx, ry) => `<path d="${path(WOBBLE.map(([a, k]) => [rx * k * Math.cos(a), ry * k * Math.sin(a)]))}Z" fill="${LIME}" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
// the eyes and the smile of tor.mjs, for a Tor r wide
const features = r => { const all = tor(0, 0, r, { eyes: 'open' }); return all.slice(all.indexOf('</g>') + 4); };
// Tor flexing, with the outline as wide as his arms. In tor.mjs the outline keeps one width at every size.
function body(x, y, r, options) {
  const k = r / 26.2;
  return tor(x, y, r, options).replace(/stroke-width="([\d.]+)"([^>]*?) vector-effect="non-scaling-stroke"/g, (_, w, rest) => `stroke-width="${n(w * LINE / 2 / k)}"${rest}`);
}
// The elbow or the knee between a and b, for an upper part l1 long and a lower part l2 long. side picks the way it bends.
function bend(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), d = Math.min(far, l1 + l2 - .01);
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [a[0] + dx / far * along - dy / far * off * side, a[1] + dy / far * along + dx / far * off * side];
}
const fist = p => dot(n(p[0]), n(p[1]), 3, LIME, 1.8);
const foot = (p, turn = 0) => oval(n(p[0] + 2), n(p[1]), 4.4, 2.6, LIME, turn, 1.8);
// the joint that bends: a white dot
const hinge = p => dot(n(p[0]), n(p[1]), 2.3, WHITE, 1.5);
// the muscle that works: pink muscle fibre, along a part of a leg or as a patch on Tor
const fibreLine = (a, b) => stroke([a, b], 8.2) + stroke([a, b], 5, PINK) + stroke([a, b], 5, INK, 'stroke-dasharray="1 3.2" stroke-linecap="butt"').replace('stroke-linecap="round" ', '');
const fibrePatch = (x, y, rx, ry, turn) => `<g transform="rotate(${turn} ${n(x)} ${n(y)})">${oval(n(x), n(y), rx, ry, PINK, 0, 1.6)}`
  + [-.5, 0, .5].map(k => stroke([[x + k * rx * 1.1, y - ry * .55], [x + k * rx * 1.1 - 1, y + ry * .55]], 1.1)).join('') + '</g>';
// a plate seen from the end of the bar: a mitochondrion with a fold above and a fold below the fist that holds the bar
const plate = ([x, y], rx, ry) => oval(n(x), n(y), rx, ry, PINK, 0, 1.8)
  + [-1, 1].map(s => stroke([-2, -1, 0, 1, 2].map(i => [x + i * rx * .22, y + s * ry * .58 + (i % 2 ? -1.2 : 1.2) * s]), 1.1)).join('');
const floor = `<path d="M3 ${FLOOR}h94" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 4.6"/>`;
// where the bar goes: a white arrow from its start to its end
function way(from, to) {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]), tip = add(to, [Math.cos(a), Math.sin(a)], 1);
  const wing = s => add(tip, [Math.cos(a + s * 2.5), Math.sin(a + s * 2.5)], 5);
  return stroke([from, tip], 2.2, WHITE) + stroke([wing(1), tip, wing(-1)], 2.2, WHITE);
}

/* Tor at c. Calm: two open eyes and a smile. Effort: eyes pressed shut and teeth. at moves the face on him, and
   faceTurn turns it: he looks up from the bench with his head to the left. */
function torHere(c, { r = 14, rx = r, ry = r, turn = 0, at = [0, 0], faceTurn = turn, effort = false }) {
  const e = r * .34, y = -r * .2, s = r * .15;
  const eye = (x, way) => stroke([[x - s * way, y - s], [x + s * way, y], [x - s * way, y + s]], 1.5);
  const hard = eye(-e, 1) + eye(e, -1) + box(n(-r * .26), n(r * .2), n(r * .52), n(r * .26), 1.2, WHITE, 0, 1.3) + stroke([[0, r * .2], [0, r * .46]], 1);
  return `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${n(turn)})">${outline(rx, ry)}</g>`
    + `<g transform="translate(${n(c[0] + at[0])} ${n(c[1] + at[1])}) rotate(${n(faceTurn)})">${effort ? hard : features(r)}</g>`;
}
// an arm or a leg from a to b, bent at j
const limb = (a, j, b, mark) => stroke([a, j, b]) + (mark ? hinge(j) : '');

/* Bench press, from the side. He lies flat on the bench, head to the left, with his feet on the floor. The bar is seen
   from its end, so the fist stands on the near plate. t 0: the bar at the chest. t 1: arms straight, the bar over the shoulder. */
function bench(t, { path: showWay = true } = {}) {
  const c = [38, 50.5], low = [43.5, 34.5], high = [37, 13], hand = mix(low, high, t);
  const shoulder = [36, 41.5], reach = Math.hypot(shoulder[0] - high[0], shoulder[1] - high[1]) / 2 + .15, elbow = bend(shoulder, hand, reach, reach, 1);
  const leg = shift => { const hip = add([54, 54], shift), knee = add([69, 55], shift), toe = add([70, 78.5], shift); return stroke([hip, knee, toe]) + foot(toe); };
  return floor + '<g transform="translate(9 0)">'
    + stroke([[19, 69], [19, 79]]) + stroke([[55, 69], [55, 79]]) + box(9, 63, 54, 6, 3, WHITE)
    + (showWay ? way(add(low, [22, -3]), add(high, [22, 1])) : '')
    + leg([3, -2.5])
    + torHere(c, { rx: 19.5, ry: 12.5, at: [-8.5, .5], faceTurn: -90, effort: t < .5 })
    + fibrePatch(50.5, 41.8, 7, 2.7, 14)
    + leg([0, 0])
    + plate(hand, 8, 9.6) + limb(shoulder, elbow, hand, true) + fist(hand)
    + (t < .5 ? sweat(13, 33) : '') + '</g>';
}

/* Back squat, from the side. The bar lies on his upper back. t 0: standing. t 1: thighs level with the floor. */
function squat(t, { path: showWay = true } = {}) {
  const toe = [48, 78.5], part = 13.5, r = 14, lean = lerp(0, 22, t), hip = mix([47, 51.7], [38, 66], t);
  const c = add(add(hip, turned([0, -11], lean)), [1, 0]), deep = [9, -4];
  const barAt = k => { const h = mix([47, 51.7], [38, 66], k), l = lerp(0, 22, k); return add(add(add(h, turned([0, -11], l)), [1, 0]), turned([-11, -11], l)); };
  const bar = barAt(t), near = add(bar, deep, -1), hand = add(bar, deep, -.42);
  const shoulder = add(c, turned([-2, 2], lean)), elbow = bend(shoulder, hand, 9.5, 9.5, -1);
  const knee = bend(hip, toe, part, part, -1);
  const leg = shift => { const h = add(hip, shift), k = add(knee, shift), f = add(toe, shift); return stroke([h, k, f]) + foot(f); };
  return floor
    + (showWay ? way(add(barAt(0), [-21, 1]), add(barAt(1), [-21, 1])) : '')
    + leg([7, -2])
    + torHere(c, { r, turn: lean, at: turned([2.5, 0], lean), effort: t > .5 })
    + stroke([hip, knee, toe]) + fibreLine(mix(hip, knee, .12), mix(hip, knee, .9)) + hinge(knee) + foot(toe)
    + stroke([near, add(bar, deep, .25)], 2.8) + limb(shoulder, elbow, hand) + mito(n(near[0]), n(near[1]), 6.5, 8.5) + fist(hand)
    + (t > .5 ? sweat(n(c[0] + 17), n(c[1] - 14)) : '');
}

/* Lat pulldown, from the front. He sits, and the cable lifts mitochondria from the stack. t 0: the bar overhead. t 1: at the upper chest. */
function pulldown(t, { path: showWay = true } = {}) {
  const c = [42, 52], r = 14, top = 22, low = 57, y = lerp(top, low, t), wide = 21, stack = 80;
  const side = s => {
    const shoulder = [c[0] + s * 13.5, 52], hand = [c[0] + s * wide, y], reach = Math.hypot(wide - 13.5, 52 - top) / 2 + .15;
    return { shoulder, hand, elbow: bend(shoulder, hand, reach, reach, s) };
  };
  const arms = [side(-1), side(1)], lift = y - top;
  const plates = [76, 70.4, 64.8, 59.2, 53.6].map((py, i) => mito(stack, n(i > 2 ? py - lift : py), 8, 2.9)).join('');
  const leg = s => { const f = [c[0] + s * 9 - 2, 78.5]; return stroke([[c[0] + s * 5, 65], f]) + foot(f, s * 8); };
  return floor
    + stroke([[c[0], 5], [stack, 5]], 2.8) + stroke([[stack, 5], [stack, 50.8 - lift]], 1.4) + plates
    + dot(c[0], 5, 3, WHITE, 1.6) + dot(stack, 5, 3, WHITE, 1.6)
    + (showWay ? way([c[0] - 32, top + 2], [c[0] - 32, low - 2]) : '')
    + stroke([[c[0], 71], [c[0], 79]]) + box(31, 66, 22, 5, 2.5, WHITE) + leg(-1) + leg(1)
    + torHere(c, { r, at: [0, lerp(-1.5, -3, t)], effort: t > .5 })
    + fibrePatch(c[0] - 9.5, 56.5, 2.8, 5.5, 14) + fibrePatch(c[0] + 9.5, 56.5, 2.8, 5.5, -14)
    + stroke([[c[0], 5], [c[0], y]], 1.4)
    + stroke([[c[0] - wide - 6, y + 4], [c[0] - wide - 1, y], [c[0] + wide + 1, y], [c[0] + wide + 6, y + 4]], 2.8)
    + arms.map(a => limb(a.shoulder, a.elbow, a.hand, true) + fist(a.hand)).join('')
    + (t > .5 ? sweat(63, 36) : '');
}

/* When the sets of the exercise are done: Tor flexes, the same for every exercise. */
function done() {
  const leg = s => { const f = [50 + s * 7 - 2, 78.5]; return stroke([[50 + s * 5, 66], f]) + foot(f, s * 8); };
  return floor + leg(-1) + leg(1) + body(50, 48, 19, { flex: true, eyes: 'happy' })
    + stroke([[50, 12], [50, 18]], 2) + stroke([[36, 15], [39, 20]], 2) + stroke([[64, 15], [61, 20]], 2);
}

export const EXERCISES = {
  bench: { name: 'Bench press', muscle: 'Chest', joint: 'elbow', start: 'Bar at the chest', end: 'Arms straight', how: 'From the side. He lies flat, head to the left, feet on the floor. The bar is seen from its end.', draw: bench, box: [15, 3, 84, 79] },
  squat: { name: 'Back squat', muscle: 'Thighs', joint: 'knee', start: 'Standing', end: 'Thighs level', how: 'From the side. The bar lies on his upper back and stays over his feet.', draw: squat, box: [5, 10, 74, 72] },
  pulldown: { name: 'Lat pulldown', muscle: 'Lats', joint: 'elbow', start: 'Bar overhead', end: 'Bar at the upper chest', how: 'From the front. He sits, grips wide, and the cable lifts mitochondria off the stack.', draw: pulldown, box: [5, 0, 87, 82] },
};
export const doneArt = done;
// One rep, as a loop: a hold at the start, the way there, a hold at the end, the way back. p runs from 0 to 1.
export function rep(p) {
  const ease = x => x * x * (3 - 2 * x), [hold, move] = [.1, .4];
  if (p < hold) return 0;
  if (p < hold + move) return ease((p - hold) / move);
  if (p < 2 * hold + move) return 1;
  return 1 - ease((p - 2 * hold - move) / move);
}
export const DONE_BOX = [14, 6, 72, 76];
// a drawing, `width` wide, showing the part of the box that holds it: [left, top, width, height]
export const svg = (art, width, [x, y, w, h] = [0, 0, W, H]) => `<svg viewBox="${x} ${y} ${w} ${h}" width="${n(width)}" height="${n(width * h / w)}">${art}</svg>`;
