// The parts every drawing of Tor on Train is made of, in a box 100 wide and 84 high: Tor, an arm, a leg, the muscle,
// the arrow, and the gear (bench, dumbbell, bar, band, block). Tor, the mitochondria and the lines are those of the
// workout drawings (docs/design/dec30-workout-icons, set B).
import { tor, mito, dot, oval, box, sweat } from '../../dec30-workout-icons/source/tor.mjs';
export { mito, dot, oval, box, sweat };

export const INK = '#14102B', WHITE = '#FFFFFF', PINK = '#FF9BDD', LIME = '#C6F432', LILAC = '#B5A1FF', SUN = '#FFC736';
export const W = 100, H = 84, LINE = 2, FLOOR = 80, TOE = 78.5;

export const n = v => +v.toFixed(2);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
export const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
export const turned = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
// p turned around a point. More degrees is clockwise on the page.
export const around = (p, pivot, deg) => add(pivot, turned(add(p, pivot, -1), deg));
// the point `len` from p at an angle: 0 is straight down, 90 to the right, 180 straight up, -90 to the left
export const polar = (p, len, deg) => add(p, [len * Math.sin(deg * Math.PI / 180), len * Math.cos(deg * Math.PI / 180)]);
export const far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const path = pts => 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L');
export const stroke = (pts, w = LINE, colour = INK, more = '') => `<path d="${path(pts)}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

// Tor's outline, as in tor.mjs, rx wide and ry high from his middle. He is a cell, so he flattens when he lies down.
const WOBBLE = Array.from({ length: 72 }, (_, i) => { const a = 2 * Math.PI * i / 72; return [a, (26.2 + 1.1 * Math.sin(3 * a + .6) + .6 * Math.sin(5 * a + 1.2)) / 26.2]; });
const outline = (rx, ry) => `<path d="${path(WOBBLE.map(([a, k]) => [rx * k * Math.cos(a), ry * k * Math.sin(a)]))}Z" fill="${LIME}" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
// the eyes and the smile of tor.mjs, for a Tor r wide
const features = r => { const all = tor(0, 0, r, { eyes: 'open' }); return all.slice(all.indexOf('</g>') + 4); };
// Tor flexing, with the outline as wide as his arms. In tor.mjs the outline keeps one width at every size.
export function flexing(x, y, r, options) {
  const k = r / 26.2;
  return tor(x, y, r, options).replace(/stroke-width="([\d.]+)"([^>]*?) vector-effect="non-scaling-stroke"/g, (_, w, rest) => `stroke-width="${n(w * LINE / 2 / k)}"${rest}`);
}
// The elbow or the knee between a and b, for an upper part l1 long and a lower part l2 long. side picks the way it bends.
export function bend(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], gap = Math.hypot(dx, dy) || .01, d = Math.min(gap, l1 + l2 - .01);
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [a[0] + dx / gap * along - dy / gap * off * side, a[1] + dy / gap * along + dx / gap * off * side];
}
export const fist = (p, r = 3) => dot(n(p[0]), n(p[1]), r, LIME, 1.8);
export const foot = (p, turn = 0) => `<g transform="rotate(${n(turn)} ${n(p[0])} ${n(p[1])})">${oval(n(p[0] + 2), n(p[1]), 4.4, 2.6, LIME, 0, 1.8)}</g>`;
// the joint that bends: a white dot
export const hinge = p => dot(n(p[0]), n(p[1]), 2.3, WHITE, 1.5);
// the muscle that works: pink muscle fibre, along a part of an arm or a leg, or as a patch on Tor
export const fibreLine = (a, b) => stroke([a, b], 8.2) + stroke([a, b], 5, PINK) + stroke([a, b], 5, INK, 'stroke-dasharray="1 3.2" stroke-linecap="butt"').replace('stroke-linecap="round" ', '');
export const patch = ([x, y], rx, ry, turn = 0) => `<g transform="rotate(${n(turn)} ${n(x)} ${n(y)})">${oval(n(x), n(y), rx, ry, PINK, 0, 1.6)}`
  + (rx >= ry ? [-.5, 0, .5].map(k => stroke([[x + k * rx * 1.1, y - ry * .55], [x + k * rx * 1.1 - 1, y + ry * .55]], 1.1)) : [-.5, 0, .5].map(k => stroke([[x - rx * .55, y + k * ry * 1.1], [x + rx * .55, y + k * ry * 1.1 - 1]], 1.1))).join('') + '</g>';
export const floor = `<path d="M3 ${FLOOR}h94" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 4.6"/>`;
// where the weight goes: a white arrow from its start to its end, bent through `via` when it swings
export function way(from, to, via) {
  const back = via || from, a = Math.atan2(to[1] - back[1], to[0] - back[0]), tip = add(to, [Math.cos(a), Math.sin(a)], 1);
  const wing = s => add(tip, [Math.cos(a + s * 2.5), Math.sin(a + s * 2.5)], 5);
  const shaft = via ? `<path d="M${n(from[0])} ${n(from[1])}Q${n(via[0])} ${n(via[1])} ${n(tip[0])} ${n(tip[1])}" fill="none" stroke="${WHITE}" stroke-width="2.2" stroke-linecap="round"/>` : stroke([from, tip], 2.2, WHITE);
  return shaft + stroke([wing(1), tip, wing(-1)], 2.2, WHITE);
}

/* Tor at c. Calm: two open eyes and a smile. Effort: eyes pressed shut and teeth. at moves the face on him, and
   faceTurn turns it: he looks up from the bench with his head to the left. */
export function torHere(c, { r = 14, rx = r, ry = r, turn = 0, at = [0, 0], faceTurn = turn, effort = false } = {}) {
  const e = r * .34, y = -r * .2, s = r * .15;
  const eye = (x, dir) => stroke([[x - s * dir, y - s], [x + s * dir, y], [x - s * dir, y + s]], 1.5);
  const hard = eye(-e, 1) + eye(e, -1) + box(n(-r * .26), n(r * .2), n(r * .52), n(r * .26), 1.2, WHITE, 0, 1.3) + stroke([[0, r * .2], [0, r * .46]], 1);
  return `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${n(turn)})">${outline(rx, ry)}</g>`
    + `<g transform="translate(${n(c[0] + at[0])} ${n(c[1] + at[1])}) rotate(${n(faceTurn)})">${effort ? hard : features(r)}</g>`;
}

/* An arm from a to b. The elbow is j when given, else worked out for two parts l long. fibre: 'upper' or 'lower'. */
export function arm(a, b, { l = 10, side = 1, j, mark = false, fibre, hand = true, r = 3 } = {}) {
  const e = j || bend(a, b, l, l, side);
  return stroke([a, e, b]) + (fibre === 'upper' ? fibreLine(mix(a, e, .2), mix(a, e, .92)) : fibre === 'lower' ? fibreLine(mix(e, b, .1), mix(e, b, .72)) : '')
    + (mark ? hinge(e) : '') + (hand ? fist(b, r) : '');
}
/* A leg from a to b, with the foot turned `turn` degrees. fibre: 'upper' (the thigh) or 'lower' (the calf). */
export function leg(a, b, { l = 13.5, side = -1, j, mark = false, fibre, turn = 0, shoe = true } = {}) {
  const k = j || bend(a, b, l, l, side);
  return stroke([a, k, b]) + (fibre === 'upper' ? fibreLine(mix(a, k, .12), mix(a, k, .9)) : fibre === 'lower' ? fibreLine(mix(k, b, .1), mix(k, b, .8)) : '')
    + (mark ? hinge(k) : '') + (shoe ? foot(b, turn) : '');
}
// a straight arm: `len` long from the shoulder at an angle, with a slightly bent elbow
export const straight = (shoulder, len, deg, more = {}) => { const hand = polar(shoulder, len, deg); return { hand, art: arm(shoulder, hand, { j: polar(shoulder, len / 2, deg), ...more }) }; };

/* ---------- gear ---------- */
// a dumbbell seen from its end: one round mitochondrion
export const dbEnd = (p, r = 5.8) => mito(n(p[0]), n(p[1]), r, r);
// a dumbbell seen from its side, turned `deg` degrees: a short bar with a mitochondrion at each end
export function dbSide(p, deg = 0, half = 6) {
  const d = turned([half, 0], deg), a = add(p, d, -1), b = add(p, d);
  return stroke([a, b], 2.4) + mito(n(a[0]), n(a[1]), 2.3, 4, deg) + mito(n(b[0]), n(b[1]), 2.3, 4, deg);
}
// a plate seen from the end of the bar: a mitochondrion with a fold above and a fold below the fist that holds the bar
export const plate = ([x, y], rx = 8, ry = 9.6) => oval(n(x), n(y), rx, ry, PINK, 0, 1.8)
  + [-1, 1].map(s => stroke([-2, -1, 0, 1, 2].map(i => [x + i * rx * .22, y + s * ry * .58 + (i % 2 ? -1.2 : 1.2) * s]), 1.1)).join('');
// an EZ bar seen from its end is a small plate
export const ezEnd = p => plate(p, 5.6, 6.8);
// a bar seen from the front, from x1 to x2 at y. ez: the bends of an EZ bar between the hands
export function barFront(y, x1, x2, { ez = false, rx = 2.8, ry = 5.6 } = {}) {
  const mid = (x1 + x2) / 2, bends = ez ? [[x1, y], [mid - 12, y], [mid - 8, y - 2], [mid - 3, y + 1], [mid + 3, y + 1], [mid + 8, y - 2], [mid + 12, y], [x2, y]] : [[x1, y], [x2, y]];
  return stroke(bends, 2.8) + mito(n(x1), y, rx, ry) + mito(n(x2), y, rx, ry);
}
// a flat bench: its top from x to x + w at y
export const benchFlat = (x, y, w, legs = [x + 10, x + w - 8]) => legs.map(lx => stroke([[lx, y + 6], [lx, 79]])).join('') + box(x, y, w, 6, 3, WHITE);
// a pad from a to b, on a post down to the floor from `from` (0 to 1 along the pad)
export function pad(a, b, from = .5, thick = 5.4) {
  const deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, len = far(a, b), mid = mix(a, b, .5), foot = mix(a, b, from);
  return (from === null ? '' : stroke([foot, [foot[0], 79]])) + `<g transform="rotate(${n(deg)} ${n(mid[0])} ${n(mid[1])})">${box(n(mid[0] - len / 2), n(mid[1] - thick / 2), n(len), thick, n(thick / 2), WHITE)}</g>`;
}
export const block = (x, y, w, h = 80 - y) => box(x, y, w, h, 1.6, WHITE);
// a band: a yellow cord with an ink edge
export const band = pts => stroke(pts, 4) + stroke(pts, 1.7, SUN);
export const post = (x, top, bottom = 79) => stroke([[x, top], [x, bottom]], 2.8);
export const wheel = p => dot(n(p[0]), n(p[1]), 5.4, WHITE, 1.8) + dot(n(p[0]), n(p[1]), 1.4, INK, 0);
// a band that lies over Tor's back: an arc around his middle c, from one angle to another
export const bandOver = (c, r, from, to) => band(Array.from({ length: 13 }, (_, i) => polar(c, r, from + (to - from) * i / 12)));
