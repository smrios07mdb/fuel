'use strict';
/* Tor doing an exercise of Train (docs/design/dec30-tor-on-train), and which exercise has which drawing. All of it
   is inside TOR_MOVES, so its short names meet none of the page's. page/train.js puts the tile on the open card. */
const TOR_MOVES=(() => {

/* ---------- Tor and the lines, as in the workout drawings ---------- */
/* docs/design/dec30-workout-icons, set B */
const BODY = 'M' + Array.from({ length: 72 }, (_, i) => {
  const t = 2 * Math.PI * i / 72, r = 26.2 + 1.1 * Math.sin(3 * t + .6) + .6 * Math.sin(5 * t + 1.2);
  return (28 + r * Math.cos(t)).toFixed(2) + ' ' + (28 + r * Math.sin(t)).toFixed(2);
}).join('L') + 'Z';
const line = (d, w = 2, colour = INK, more = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const shape = (tag, fill, w = 2) => `<${tag} fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill, w = 1.6) => shape(`circle cx="${x}" cy="${y}" r="${r}"`, fill, w);
const oval = (x, y, rx, ry, fill, turn = 0, w = 1.6) => shape(`ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}`, fill, w);
const box = (x, y, w, h, r, fill, turn = 0, sw = 1.8) => shape(`rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${turn ? ` transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"` : ''}`, fill, sw);
/* Tor: the body in flat lime, two eyes and a smile. r: half his width. turn: degrees. eyes: open, happy, shut or none. look: eyes moved sideways */
function tor(x, y, r = 7, { turn = 0, eyes = 'open', look = 0, flex = false, mouth = true } = {}) {
  const k = r / 26.2;
  const arms = flex ? `<path d="M5.500 36c-8 0-11-8-7.500-15M50.500 36c8 0 11-8 7.500-15" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + [-2.5, 58.5].map(cx => `<circle cx="${cx}" cy="19" r="5.500" fill="${LIME}" stroke="${INK}" stroke-width="1.600" vector-effect="non-scaling-stroke"/>`).join('') : '';
  const body = `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${n(k)}) translate(-28 -28)">${arms}<path d="${BODY}" fill="${LIME}" stroke="${INK}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g>`;
  const e = r * .34, ey = -r * .2, er = Math.max(1, r * .16);
  const eye = cx => eyes === 'none' ? '' : eyes === 'open' ? `<circle cx="${n(cx)}" cy="${n(ey)}" r="${n(er)}" fill="${INK}"/>`
    : line(eyes === 'happy' ? `M${n(cx - er * 1.2)} ${n(ey + .5)}q${n(er * 1.2)}-${n(er * 1.7)} ${n(er * 2.4)} 0` : `M${n(cx - er * 1.2)} ${n(ey - .3)}q${n(er * 1.2)} ${n(er * 1.6)} ${n(er * 2.4)} 0`, 1.3);
  const face = `<g transform="translate(${x} ${y}) rotate(${turn}) translate(${look} 0)">${eye(-e)}${eye(e)}${mouth ? line(`M${n(-r * .27)} ${n(r * .22)}q${n(r * .27)} ${n(r * .3)} ${n(r * .54)} 0`, 1.3) : ''}</g>`;
  return body + face;
}
const mito = (x, y, rx, ry, turn = 0) => `<g transform="rotate(${turn} ${x} ${y})">${oval(x, y, rx, ry, PINK, 0, 1.8)}${line(`M${n(x - rx * .55)} ${y}l${n(rx * .27)}-1.300 ${n(rx * .27)} 2.600 ${n(rx * .27)}-2.600 ${n(rx * .27)} 1.300`, 1.1)}</g>`;
const sweat = (x, y) => shape(`path d="M${x} ${y}q-1.600 2.300 0 3.300 1.600-1 0-3.300z"`, WHITE, 1.2);

/* ---------- the parts of a drawing ---------- */
// the colours are the look's tokens (page/style.css), so a drawing has no colour of its own
const INK = 'var(--ink)', WHITE = 'var(--white)', PINK = 'var(--pink)', LIME = 'var(--lime)', LILAC = 'var(--lilac)', SUN = 'var(--sun)';
const W = 100, H = 84, LINE = 2, FLOOR = 80, TOE = 78.5;

const n = v => +v.toFixed(2);
const lerp = (a, b, t) => a + (b - a) * t;
const mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];
const turned = ([x, y], deg) => { const a = deg * Math.PI / 180; return [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]; };
// p turned around a point. More degrees is clockwise on the page.
const around = (p, pivot, deg) => add(pivot, turned(add(p, pivot, -1), deg));
// the point `len` from p at an angle: 0 is straight down, 90 to the right, 180 straight up, -90 to the left
const polar = (p, len, deg) => add(p, [len * Math.sin(deg * Math.PI / 180), len * Math.cos(deg * Math.PI / 180)]);
const far = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
const path = pts => 'M' + pts.map(p => n(p[0]) + ' ' + n(p[1])).join('L');
const stroke = (pts, w = LINE, colour = INK, more = '') => `<path d="${path(pts)}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;

// Tor's outline, as in tor.mjs, rx wide and ry high from his middle. He is a cell, so he flattens when he lies down.
const WOBBLE = Array.from({ length: 72 }, (_, i) => { const a = 2 * Math.PI * i / 72; return [a, (26.2 + 1.1 * Math.sin(3 * a + .6) + .6 * Math.sin(5 * a + 1.2)) / 26.2]; });
const outline = (rx, ry) => `<path d="${path(WOBBLE.map(([a, k]) => [rx * k * Math.cos(a), ry * k * Math.sin(a)]))}Z" fill="${LIME}" stroke="${INK}" stroke-width="${LINE}" stroke-linejoin="round"/>`;
// the eyes and the smile of tor.mjs, for a Tor r wide
const features = r => { const all = tor(0, 0, r, { eyes: 'open' }); return all.slice(all.indexOf('</g>') + 4); };
// Tor flexing, with the outline as wide as his arms. In tor.mjs the outline keeps one width at every size.
function flexing(x, y, r, options) {
  const k = r / 26.2;
  return tor(x, y, r, options).replace(/stroke-width="([\d.]+)"([^>]*?) vector-effect="non-scaling-stroke"/g, (_, w, rest) => `stroke-width="${n(w * LINE / 2 / k)}"${rest}`);
}
// The elbow or the knee between a and b, for an upper part l1 long and a lower part l2 long. side picks the way it bends.
function bend(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], gap = Math.hypot(dx, dy) || .01, d = Math.min(gap, l1 + l2 - .01);
  const along = (d * d + l1 * l1 - l2 * l2) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [a[0] + dx / gap * along - dy / gap * off * side, a[1] + dy / gap * along + dx / gap * off * side];
}
const fist = (p, r = 3) => dot(n(p[0]), n(p[1]), r, LIME, 1.8);
const foot = (p, turn = 0) => `<g transform="rotate(${n(turn)} ${n(p[0])} ${n(p[1])})">${oval(n(p[0] + 2), n(p[1]), 4.4, 2.6, LIME, 0, 1.8)}</g>`;
// the joint that bends: a white dot
const hinge = p => dot(n(p[0]), n(p[1]), 2.3, WHITE, 1.5);
// the muscle that works: pink muscle fibre, along a part of an arm or a leg, or as a patch on Tor
const fibreLine = (a, b) => stroke([a, b], 8.2) + stroke([a, b], 5, PINK) + stroke([a, b], 5, INK, 'stroke-dasharray="1 3.2" stroke-linecap="butt"').replace('stroke-linecap="round" ', '');
const patch = ([x, y], rx, ry, turn = 0) => `<g transform="rotate(${n(turn)} ${n(x)} ${n(y)})">${oval(n(x), n(y), rx, ry, PINK, 0, 1.6)}`
  + (rx >= ry ? [-.5, 0, .5].map(k => stroke([[x + k * rx * 1.1, y - ry * .55], [x + k * rx * 1.1 - 1, y + ry * .55]], 1.1)) : [-.5, 0, .5].map(k => stroke([[x - rx * .55, y + k * ry * 1.1], [x + rx * .55, y + k * ry * 1.1 - 1]], 1.1))).join('') + '</g>';
const floor = `<path d="M3 ${FLOOR}h94" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.1 4.6"/>`;
// where the weight goes: a white arrow from its start to its end, bent through `via` when it swings
function way(from, to, via) {
  const back = via || from, a = Math.atan2(to[1] - back[1], to[0] - back[0]), tip = add(to, [Math.cos(a), Math.sin(a)], 1);
  const wing = s => add(tip, [Math.cos(a + s * 2.5), Math.sin(a + s * 2.5)], 5);
  const shaft = via ? `<path d="M${n(from[0])} ${n(from[1])}Q${n(via[0])} ${n(via[1])} ${n(tip[0])} ${n(tip[1])}" fill="none" stroke="${WHITE}" stroke-width="2.2" stroke-linecap="round"/>` : stroke([from, tip], 2.2, WHITE);
  return shaft + stroke([wing(1), tip, wing(-1)], 2.2, WHITE);
}

/* Tor at c. Calm: two open eyes and a smile. Effort: eyes pressed shut and teeth. at moves the face on him, and
   faceTurn turns it: he looks up from the bench with his head to the left. */
function torHere(c, { r = 14, rx = r, ry = r, turn = 0, at = [0, 0], faceTurn = turn, effort = false } = {}) {
  const e = r * .34, y = -r * .2, s = r * .15;
  const eye = (x, dir) => stroke([[x - s * dir, y - s], [x + s * dir, y], [x - s * dir, y + s]], 1.5);
  const hard = eye(-e, 1) + eye(e, -1) + box(n(-r * .26), n(r * .2), n(r * .52), n(r * .26), 1.2, WHITE, 0, 1.3) + stroke([[0, r * .2], [0, r * .46]], 1);
  return `<g transform="translate(${n(c[0])} ${n(c[1])}) rotate(${n(turn)})">${outline(rx, ry)}</g>`
    + `<g transform="translate(${n(c[0] + at[0])} ${n(c[1] + at[1])}) rotate(${n(faceTurn)})">${effort ? hard : features(r)}</g>`;
}

/* An arm from a to b. The elbow is j when given, else worked out for two parts l long. fibre: 'upper' or 'lower'. */
function arm(a, b, { l = 10, side = 1, j, mark = false, fibre, hand = true, r = 3 } = {}) {
  const e = j || bend(a, b, l, l, side);
  return stroke([a, e, b]) + (fibre === 'upper' ? fibreLine(mix(a, e, .2), mix(a, e, .92)) : fibre === 'lower' ? fibreLine(mix(e, b, .1), mix(e, b, .72)) : '')
    + (mark ? hinge(e) : '') + (hand ? fist(b, r) : '');
}
/* A leg from a to b, with the foot turned `turn` degrees. fibre: 'upper' (the thigh) or 'lower' (the calf). */
function leg(a, b, { l = 13.5, side = -1, j, mark = false, fibre, turn = 0, shoe = true } = {}) {
  const k = j || bend(a, b, l, l, side);
  return stroke([a, k, b]) + (fibre === 'upper' ? fibreLine(mix(a, k, .12), mix(a, k, .9)) : fibre === 'lower' ? fibreLine(mix(k, b, .1), mix(k, b, .8)) : '')
    + (mark ? hinge(k) : '') + (shoe ? foot(b, turn) : '');
}
// a straight arm: `len` long from the shoulder at an angle, with a slightly bent elbow
const straight = (shoulder, len, deg, more = {}) => { const hand = polar(shoulder, len, deg); return { hand, art: arm(shoulder, hand, { j: polar(shoulder, len / 2, deg), ...more }) }; };

/* ---------- gear ---------- */
// a dumbbell seen from its end: one round mitochondrion
const dbEnd = (p, r = 5.8) => mito(n(p[0]), n(p[1]), r, r);
// a dumbbell seen from its side, turned `deg` degrees: a short bar with a mitochondrion at each end
function dbSide(p, deg = 0, half = 6) {
  const d = turned([half, 0], deg), a = add(p, d, -1), b = add(p, d);
  return stroke([a, b], 2.4) + mito(n(a[0]), n(a[1]), 2.3, 4, deg) + mito(n(b[0]), n(b[1]), 2.3, 4, deg);
}
// a plate seen from the end of the bar: a mitochondrion with a fold above and a fold below the fist that holds the bar
const plate = ([x, y], rx = 8, ry = 9.6) => oval(n(x), n(y), rx, ry, PINK, 0, 1.8)
  + [-1, 1].map(s => stroke([-2, -1, 0, 1, 2].map(i => [x + i * rx * .22, y + s * ry * .58 + (i % 2 ? -1.2 : 1.2) * s]), 1.1)).join('');
// an EZ bar seen from its end is a small plate
const ezEnd = p => plate(p, 5.6, 6.8);
// a bar seen from the front, from x1 to x2 at y. ez: the bends of an EZ bar between the hands
function barFront(y, x1, x2, { ez = false, rx = 2.8, ry = 5.6 } = {}) {
  const mid = (x1 + x2) / 2, bends = ez ? [[x1, y], [mid - 12, y], [mid - 8, y - 2], [mid - 3, y + 1], [mid + 3, y + 1], [mid + 8, y - 2], [mid + 12, y], [x2, y]] : [[x1, y], [x2, y]];
  return stroke(bends, 2.8) + mito(n(x1), y, rx, ry) + mito(n(x2), y, rx, ry);
}
// a flat bench: its top from x to x + w at y
const benchFlat = (x, y, w, legs = [x + 10, x + w - 8]) => legs.map(lx => stroke([[lx, y + 6], [lx, 79]])).join('') + box(x, y, w, 6, 3, WHITE);
// a pad from a to b, on a post down to the floor from `from` (0 to 1 along the pad)
function pad(a, b, from = .5, thick = 5.4) {
  const deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, len = far(a, b), mid = mix(a, b, .5), foot = mix(a, b, from);
  return (from === null ? '' : stroke([foot, [foot[0], 79]])) + `<g transform="rotate(${n(deg)} ${n(mid[0])} ${n(mid[1])})">${box(n(mid[0] - len / 2), n(mid[1] - thick / 2), n(len), thick, n(thick / 2), WHITE)}</g>`;
}
const block = (x, y, w, h = 80 - y) => box(x, y, w, h, 1.6, WHITE);
// a band: a yellow cord with an ink edge
const band = pts => stroke(pts, 4) + stroke(pts, 1.7, SUN);
const post = (x, top, bottom = 79) => stroke([[x, top], [x, bottom]], 2.8);
const wheel = p => dot(n(p[0]), n(p[1]), 5.4, WHITE, 1.8) + dot(n(p[0]), n(p[1]), 1.4, INK, 0);
// a band that lies over Tor's back: an arc around his middle c, from one angle to another
const bandOver = (c, r, from, to) => band(Array.from({ length: 13 }, (_, i) => polar(c, r, from + (to - from) * i / 12)));

/* ---------- how Tor stands, sits, lies and hangs ---------- */
const arrow = (o, ...a) => o && o.path === false ? '' : way(...a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* Standing, from the side, facing right. lean tips him forward around the hip. rise: his middle from the hip.
   look: where the face sits on him. */
function stand(hip, { lean = 0, effort = false, toe = [hip[0] + 1, TOE], toeFar, spread = [7, -2], legs = {}, farLegs = {}, r = 14, rise = [1, -11], look = [2.5, 0] } = {}) {
  const c = add(hip, turned(rise, lean));
  return {
    c, hip, at: (x, y) => add(c, turned([x, y], lean)),
    farLeg: leg(add(hip, spread), toeFar || add(toe, spread), { ...legs, fibre: undefined, mark: false, ...farLegs }),
    nearLeg: leg(hip, toe, legs),
    body: torHere(c, { r, turn: lean, faceTurn: clamp(lean, -40, 40), at: turned(look, lean), effort }),
  };
}

/* Lying on his back on a bench, head to the left, feet on the floor. tilt lifts the head end: 30 is an incline,
   -15 a decline. Places are given as on a flat bench with its top at 63, and R puts them on this one. */
function lie({ tilt = 0, effort = false, y = 63, floorFeet = true } = {}) {
  const pivot = [60, y], R = p => around([p[0], p[1] + y - 63], pivot, tilt);
  const c = R([38, 50.5]);
  const one = s => { const hip = R(add([54, 54], s)); return floorFeet ? leg(hip, add([70, TOE], s), { j: add([69, y - 8], s) }) : leg(hip, add(R([76, 66]), s), { j: add(R([70, 50]), s), turn: 60 }); };
  return {
    c, R, sh: R([36, 41.5]),
    bench: stroke([R([20, 68]), [R([20, 68])[0], 79]]) + stroke([[56, y + 5], [56, 79]]) + `<g transform="rotate(${tilt} ${pivot[0]} ${pivot[1]})">${box(9, y, 54, 6, 3, WHITE)}</g>`,
    farLeg: one([3, -2.5]), nearLeg: one([0, 0]),
    body: torHere(c, { rx: 19.5, ry: 12.5, turn: tilt, at: turned([-8.5, .5], tilt), faceTurn: -90 + tilt, effort }),
    chest: patch(R([45.5, 41.6]), 6.6, 2.8, 9 + tilt),
  };
}
// a lying drawing sits a little to the right in its box
const shifted = art => floor + `<g transform="translate(9 0)">${art}</g>`;

/* Lying face down on a bench that rises to the right, feet on the floor behind him. on(along, off) is a place
   `along` the bench from its low end and `off` above it. */
function prone({ rise = 30, effort = false } = {}) {
  const a = rise * Math.PI / 180, u = [Math.cos(a), -Math.sin(a)], up = [-Math.sin(a), -Math.cos(a)], low = [24, 70];
  const on = (along, off = 0) => add(add(low, u, along), up, off), c = on(33, 11.5);
  const one = s => leg(add(on(19, 9), s), add([12, TOE], s), { side: 1 });
  return {
    c, on, sh: on(43, 7), rise,
    bench: pad(on(4, -2.7), on(52, -2.7), .97),
    farLeg: one([5, -1.5]), nearLeg: one([0, 0]),
    body: torHere(c, { rx: 17, ry: 12, turn: -rise, at: add(on(42, 9), c, -1), faceTurn: 15 - rise / 2, effort }),
  };
}

/* Seated, from the side, facing right, on a seat with its top at y. back: a backrest behind him. */
function seat({ x = 38, y = 60, lean = 0, effort = false, back = false, knee, toe, legs = {}, r = 14 } = {}) {
  const hip = [x, y - 3], c = add(hip, turned([1, -11], lean)), k = knee || [x + 15, y - 2], f = toe || [x + 16, TOE];
  return {
    c, hip, knee: k, toe: f, at: (px, py) => add(c, turned([px, py], lean)),
    seat: stroke([[x - 4, y + 5], [x - 4, 79]]) + box(x - 15, y, 24, 5.5, 2.75, WHITE) + (back ? pad([x - 13, y - 3], [x - 15 - (typeof back === 'number' ? back : 0), y - 34], null) : ''),
    farLeg: leg(add(hip, [3, -2]), add(f, [3, -2]), { j: add(k, [3, -2]) }),
    nearLeg: leg(hip, f, { j: k, ...legs }),
    body: torHere(c, { r, turn: lean, faceTurn: clamp(lean, -40, 40), at: turned([2.5, 0], lean), effort }),
  };
}

/* From the front, standing. c is his middle. feet: where each foot stands, left then right. look moves the face. */
function front(c = [50, 40], { effort = false, feet = [c[0] - 7, c[0] + 7], look = [0, 0], rx = 14, ry = 14, turn = 0 } = {}) {
  const one = (s, i) => leg([c[0] + s * 5, c[1] + 12], [feet[i] - 2, TOE], { l: 13.4, side: s, turn: s * 8 });
  return {
    c, sh: s => add(c, turned([s * 13, 2], turn)),
    legs: one(-1, 0) + one(1, 1),
    body: torHere(c, { rx, ry, turn, at: look, faceTurn: turn, effort }),
  };
}
/* From the front, seated on a seat. back: a backrest behind him. */
function frontSeat(c = [50, 54], { effort = false, back = false, look = [0, 0], rx = 14, ry = 14 } = {}) {
  const one = s => { const f = [c[0] + s * 9 - 2, TOE]; return stroke([[c[0] + s * 5, c[1] + 13], f]) + foot(f, s * 8); };
  return {
    c, sh: s => [c[0] + s * 13, c[1] + 2],
    seat: (back ? box(c[0] - 12, c[1] - 24, 24, 40, 5, WHITE) : '') + stroke([[c[0], c[1] + 19], [c[0], 79]]) + box(c[0] - 11, c[1] + 14, 22, 5, 2.5, WHITE),
    legs: one(-1) + one(1),
    body: torHere(c, { rx, ry, at: look, effort }),
  };
}

/* ---------- the drawings, by part of the body ---------- */
// Pressing and raising: chest, shoulders, and the triceps moves done lying or overhead.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
const { PUSH, inclineRaise } = (() => {
/* A press lying on a bench, from the side. The bar or the dumbbell is seen from its end. t 0: at the chest. t 1: arms straight. */
function press(t, o, { tilt = 0, gear = 'db', muscle = 'chest', y = 63 } = {}) {
  const L = lie({ tilt, y, effort: t < .5 }), s = L.sh, low = add(s, [7.5, -7]), high = add(s, [1, -28.5]), hand = mix(low, high, t);
  const held = gear === 'bar' ? plate(hand) : gear === 'ez' ? ezEnd(hand) : dbEnd(hand);
  const delt = muscle === 'delts' ? patch(L.R([40, 40.6]), 4, 3, tilt) : '';
  const ax = tilt > 50 ? -62 : Math.min(20, 84 - low[0]);
  return shifted(L.bench + arrow(o, add(low, [ax, -3]), [high[0] + ax, Math.max(8, high[1] + 1)]) + L.farLeg + (gear === 'bar' ? held : '') + L.body + (muscle === 'chest' ? L.chest : delt) + L.nearLeg
    + (gear === 'bar' ? '' : held) + arm(s, hand, { l: far(s, high) / 2 + .15, mark: true, fibre: muscle === 'triceps' ? 'upper' : undefined })
    + (t < .5 ? sweat(L.c[0] - 25, L.c[1] - 18) : ''));
}
/* A skull crusher, lying. The upper arm stays still and the elbow opens. behind: the bar goes down behind the head. */
function skull(t, o, { gear = 'ez', behind = false } = {}) {
  const L = lie({ effort: t < .5 }), s = L.sh, e = polar(s, 14, behind ? 204 : 182), deg = lerp(behind ? 312 : 286, behind ? 204 : 182, t), hand = polar(e, 14, deg);
  return shifted(L.bench + arrow(o, [behind ? 8 : 12, 26], [48, 10], [16, 8])
    + L.farLeg + L.body + L.nearLeg + (gear === 'ez' ? ezEnd(hand) : dbEnd(hand)) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t < .5 ? sweat(66, 30) : ''));
}
/* A pullover, lying. Long arms swing from behind the head to over the chest. */
function pullover(t, o) {
  const L = lie({ effort: t < .5 }), s = L.sh, deg = lerp(283, 184, t), e = polar(s, 12.5, deg - 7), hand = polar(e, 12.5, deg + 7);
  return shifted(L.bench + arrow(o, [6, 30], [50, 10], [12, 6])
    + L.farLeg + L.body + patch(L.R([46, 46]), 6.5, 3, 10) + L.nearLeg + dbEnd(hand, 5.6) + arm(s, hand, { j: e }) + (t < .5 ? sweat(66, 30) : ''));
}
/* A fly, seen from his feet. He lies on the bench and opens his arms wide. incline: the bench back shows behind him. */
function fly(t, o, { incline = false } = {}) {
  const c = [50, incline ? 48 : 50], deg = lerp(103, 171, t);
  const one = s => { const sh = [c[0] + s * 13, c[1] - 3], e = polar(sh, 12.5, s * (deg - 9)), hand = polar(e, 12.5, s * (deg + 7)); return dbEnd(hand) + arm(sh, hand, { j: e, mark: true }); };
  const legOne = s => leg([c[0] + s * 7, c[1] + 9], [c[0] + s * 17 - 2, TOE], { l: 10.5, side: s, turn: s * 8 });
  return floor + (incline ? box(37, 22, 26, 46, 6, WHITE) : '') + stroke([[50, 68], [50, 79]]) + box(40, 62, 20, 6, 3, WHITE)
    + arrow(o, [84, 44], [62, 12], [82, 18]) + legOne(-1) + legOne(1)
    + torHere(c, { rx: incline ? 15 : 17, ry: incline ? 14 : 12.5, effort: t < .5 }) + patch([c[0] - 6, c[1] + 6.5], 4.6, 2.6, 8) + patch([c[0] + 6, c[1] + 6.5], 4.6, 2.6, -8)
    + one(-1) + one(1) + (t < .5 ? sweat(26, 24) : '');
}
/* A push-up, from the side. deficit: hands on blocks that high. t 0: arms straight. t 1: chest down. */
function pushup(t, o, { deficit = 0, load = false, banded = false, tri = false } = {}) {
  const handY = TOE - deficit, c = [55, lerp(handY - 27.5, 62.5, t)], hand = [65, handY], s = add(c, [7, 5]), hip = add(c, [-10, 5]), toe = [13, TOE - 1];
  return floor + (deficit ? block(58, handY + 2.6, 14) : '') + arrow(o, [86, 44], [86, 62])
    + stroke([add(hip, [2, -2]), add(toe, [3, -1])]) + foot(add(toe, [1, -1]), 62)
    + (banded ? band([hand, polar(c, 15.6, 78)]) + bandOver(c, 15.6, 78, 250) : '')
    + torHere(c, { at: [3.5, 1.5], faceTurn: 18, effort: t > .5 }) + (tri ? '' : patch(add(c, [6.5, 8.5]), 5.4, 2.7, -32))
    + (load ? mito(c[0] - 3, +(c[1] - 16).toFixed(2), 9.5, 3.2, -6) : '')
    + stroke([hip, toe]) + foot(add(toe, [-2, 0]), 62)
    + arm(s, hand, { l: 11.4, side: -1, mark: true, fibre: tri ? 'upper' : undefined }) + (t > .5 ? sweat(84, 30) : '');
}
/* A dip on two bars, from the front. The bars are seen from their ends. lean: he tips forward, which moves the work to the chest. */
function dip(t, o, { lean = false, load = false } = {}) {
  const c = [50, lerp(29, 44, t)], hip = add(c, [0, 12]);
  const one = s => post(50 + s * 19, 52) + arm([c[0] + s * 13, c[1] + 3], [50 + s * 19, 50], { l: 9.4, side: s, mark: true, fibre: lean ? undefined : 'upper' });
  const legOne = s => leg(add(hip, [s * 5, 0]), add(hip, [-s * 3 - 2, 15]), { l: 8.2, side: s, turn: s * 10 });
  return floor + arrow(o, [88, 26], [88, 42]) + legOne(-1) + legOne(1)
    + (load ? stroke([hip, add(hip, [0, 8])], 1.6) + mito(hip[0], +(hip[1] + 9.5).toFixed(2), 8, 3) : '')
    + torHere(c, { at: [0, lean ? 3.5 : 0], effort: t > .5 }) + (lean ? patch([c[0] - 6, c[1] + 8.5], 4.6, 2.6, 8) + patch([c[0] + 6, c[1] + 8.5], 4.6, 2.6, -8) : '')
    + one(-1) + one(1) + (t > .5 ? sweat(72, 14) : '');
}
/* A bench dip, from the side: hands on the bench behind him, heels on the floor. */
function benchDip(t, o) {
  const c = [46, lerp(42, 55, t)], hand = [30, 52.5], s = add(c, [-9, 3]), hip = add(c, [5, 10]), heel = [86, TOE];
  return floor + benchFlat(4, 55, 30, [10, 28]) + arrow(o, [70, 26], [70, 42])
    + stroke([add(hip, [2, -2]), add(heel, [2, -2])]) + foot(add(heel, [0, -2]), -60)
    + torHere(c, { at: [2.5, 0], effort: t > .5 }) + arm(s, hand, { l: 7.6, side: 1, mark: true, fibre: 'upper' })
    + stroke([hip, heel]) + foot(add(heel, [-2, 0]), -60) + (t > .5 ? sweat(64, 46) : '');
}
/* A shoulder press, seated, from the front. arnold: the dumbbells start in front of the chest and turn on the way up.
   raise: up as a press, and back down wide with straight arms, as a lateral raise. */
function shoulderPress(t, o, { arnold = false, raise = false } = {}) {
  const F = frontSeat([50, 56], { effort: t < .5, back: true }), c = F.c, down = raise && o && o.back;
  const one = s => {
    if (down) { const A = straight(F.sh(s), lerp(18, 29, t), s * lerp(14, 172, t), { mark: true }); return dbEnd(A.hand) + A.art; }
    const ears = [c[0] + s * 20.5, c[1] - 10], side = polar(F.sh(s), 18, s * 14), k = raise ? Math.max(0, (t - .25) / .75) : t;
    if (raise && t < .25) { const hand = mix(side, ears, t / .25); return dbEnd(hand) + arm(F.sh(s), hand, { l: 14.7, side: s, mark: true }); } // first up to the ears
    const low = arnold ? [c[0] + s * 9, c[1] + 9.5] : ears, hand = mix(low, [c[0] + s * 11.5, c[1] - 31], k);
    return (arnold && t < .35 ? dbSide(hand, 90, 4.4) : dbSide(hand, 0, 5.5)) + arm(F.sh(s), hand, { l: 14.7, side: s, mark: true });
  };
  return floor + F.seat + arrow(o, [86, 46], [86, 24]) + F.legs + F.body
    + [-1, 1].map(s => patch([c[0] + s * 10, c[1] - 7], 3.4, 3.2, s * 30)).join('') + one(-1) + one(1) + (t < .5 ? sweat(14, 30) : '');
}
/* A lateral raise, from the front. Straight arms go from his sides out to shoulder height, or all the way up. */
function lateral(t, o, { top = 92, seated = false, banded = false, low = 9 } = {}) {
  const F = seated ? frontSeat([50, 52], { effort: t > .5, back: true }) : front([50, 41], { effort: t > .5 }), c = F.c, deg = lerp(low, top, t);
  const arms = [-1, 1].map(s => straight([c[0] + s * 13, c[1] + 1], seated ? 19 : 22, s * deg, { mark: true }));
  return floor + (seated ? F.seat : '') + arrow(o, [74, 72], top > 100 ? [70, 8] : [93, 56], top > 100 ? [98, 40] : [92, 72])
    + F.legs + (banded ? arms.map((a, i) => band([[c[0] + (i ? 5 : -5), TOE], a.hand])).join('') : '')
    + F.body + [-1, 1].map(s => patch([c[0] + s * 11, c[1] - 7.5], 3.4, 3.2, s * 35)).join('')
    + arms.map(a => (banded ? '' : dbEnd(a.hand)) + a.art).join('') + (t > .5 ? sweat(50, 8) : '');
}
/* An incline lateral raise, from the side: he lies back on an incline bench and the arms hang straight down beside it.
   They go out to the sides, which is toward us: the arm gets short and the dumbbell grows. The dumbbell swings round
   the shoulder, clear of the pink muscle. */
function inclineRaise(t) {
  const L = lie({ tilt: 50, y: 66, effort: t > .5 });
  return { L, hand: polar(L.sh, lerp(20, 13.8, t), lerp(3, 122, t)), r: lerp(5.8, 7.4, t), muscle: { at: L.R([41, 41]), rx: 3.6, ry: 3.2, turn: 50 } };
}
function lateralIncline(t, o) {
  const { L, hand, r, muscle: m } = inclineRaise(t), s = L.sh;
  // the muscle is painted after the arm, which crosses it on the way up
  return shifted(L.bench + arrow(o, [10, 62], [10, 40]) + L.farLeg + L.body + L.nearLeg
    + dbEnd(hand, r) + arm(s, hand, { j: mix(s, hand, .5), r: lerp(3, 4.2, t) }) + patch(m.at, m.rx, m.ry, m.turn) + (t > .5 ? sweat(20, 20) : ''));
}
/* A lean-in lateral raise, from the front: one hand on a post, he leans to it and raises the other arm. */
function lateralLean(t, o) {
  const F = front([44, 42], { effort: t > .5, turn: -11, feet: [45, 57] }), c = F.c, A = straight(F.sh(1), 22, lerp(-4, 96, t), { mark: true }), hold = [17, 30];
  return floor + post(17, 8) + arrow(o, [70, 72], [90, 50], [90, 68]) + F.legs + arm(F.sh(-1), hold, { l: 9, side: -1 }) + F.body
    + patch(add(c, turned([11, -7.5], -11)), 3.4, 3.2, 25) + dbEnd(A.hand) + A.art + (t > .5 ? sweat(62, 14) : '');
}
/* A side-lying lateral raise, seen from his front: he lies on his side on a low incline and raises the top arm. */
function lateralLying(t, o) {
  const c = [44, 50], sh = add(c, [5, -8]), A = straight(sh, 22, lerp(52, 172, t), { mark: true });
  return floor + stroke([[26, 52], [26, 79]]) + stroke([[62, 70], [62, 79]]) + `<g transform="rotate(30 60 67)">${box(8, 64, 54, 6, 3, WHITE)}</g>`
    + arrow(o, [78, 62], [66, 16], [88, 30])
    + stroke([add(c, [11, 9]), [84, 75]]) + foot([84, 75], 20) + stroke([add(c, [12, 6]), [86, 70]]) + foot([86, 70], 20)
    + torHere(c, { rx: 17, ry: 13, turn: 30, at: [-5, -3], faceTurn: -60, effort: t > .5 }) + patch(add(c, [9, -9.5]), 3.4, 3.2, 40)
    + dbEnd(A.hand) + A.art + (t > .5 ? sweat(22, 22) : '');
}
/* A shrug, from the front: straight arms, and only the shoulders go up. */
function shrug(t, o) {
  const up = lerp(0, 6, t), F = front([50, 41], { effort: t > .5, ry: 14 + up / 3 }), c = F.c;
  const one = s => { const A = straight([c[0] + s * 13.5, c[1] - 1 - up], 23, s * 4); return dbEnd(A.hand) + A.art; };
  return floor + arrow(o, [86, 44], [86, 30]) + F.legs + F.body + [-1, 1].map(s => patch([c[0] + s * 7, c[1] - 11 - up / 3], 4.6, 2.6, s * 22)).join('') + one(-1) + one(1) + (t > .5 ? sweat(26, 16) : '');
}
/* An upright row, from the front: the bar goes from the thighs to the chest, elbows high and wide. */
function uprightRow(t, o) {
  const F = front([50, 40], { effort: t > .5 }), c = F.c, y = lerp(66, 51.5, t), grip = 13;
  return floor + arrow(o, [88, 66], [88, 48]) + F.legs + F.body + [-1, 1].map(s => patch([c[0] + s * 11, c[1] - 7.5], 3.4, 3.2, s * 35)).join('')
    + barFront(y, 22, 78, { ez: true }) + [-1, 1].map(s => arm([c[0] + s * 13.5, c[1] + 1], [c[0] + s * grip, y], { l: 12.6, side: -s, mark: true })).join('') + (t > .5 ? sweat(26, 16) : '');
}

const lyingPress = (name, muscle, opts, startWords = 'Dumbbells at the chest') => ({ name, muscle, start: startWords, end: 'Arms straight', draw: (t, o) => press(t, o, opts) });
const PUSH = {
  bench: { name: 'Bench press', muscle: 'Chest', start: 'Bar at the chest', end: 'Arms straight', draw: (t, o) => press(t, o, { gear: 'bar' }) },
  'db-bench': lyingPress('Dumbbell bench press', 'Chest', {}),
  'db-incline-low': lyingPress('Low incline dumbbell press', 'Chest', { tilt: 20, y: 65 }),
  'db-incline': lyingPress('Incline dumbbell press', 'Chest', { tilt: 40, y: 66 }),
  'db-decline': lyingPress('Decline dumbbell press', 'Chest', { tilt: -14, y: 58 }),
  'close-bench': lyingPress('Close-grip EZ-bar bench press', 'Triceps', { gear: 'ez', muscle: 'triceps' }, 'Bar at the chest'),
  'db-fly': { name: 'Dumbbell fly', muscle: 'Chest', start: 'Arms wide', end: 'Dumbbells together', draw: (t, o) => fly(t, o) },
  'db-fly-incline': { name: 'Low incline dumbbell fly', muscle: 'Chest', start: 'Arms wide', end: 'Dumbbells together', draw: (t, o) => fly(t, o, { incline: true }) },
  pushup: { name: 'Push-up', muscle: 'Chest', start: 'Arms straight', end: 'Chest at the floor', draw: (t, o) => pushup(t, o) },
  'pushup-banded': { name: 'Banded push-up', muscle: 'Chest', start: 'Arms straight', end: 'Chest at the floor', draw: (t, o) => pushup(t, o, { banded: true }) },
  'pushup-deficit': { name: 'Weighted deficit push-up', muscle: 'Chest', start: 'Arms straight', end: 'Chest below the hands', draw: (t, o) => pushup(t, o, { deficit: 9, load: true }) },
  'pushup-close-deficit': { name: 'Close-grip deficit push-up', muscle: 'Triceps', start: 'Arms straight', end: 'Chest below the hands', draw: (t, o) => pushup(t, o, { deficit: 9, tri: true }) },
  'pushup-diamond': { name: 'Diamond push-up', muscle: 'Triceps', start: 'Arms straight', end: 'Chest at the hands', draw: (t, o) => pushup(t, o, { tri: true }) },
  dip: { name: 'Close-grip dip', muscle: 'Triceps', start: 'Arms straight', end: 'Shoulders at the elbows', draw: (t, o) => dip(t, o) },
  'dip-chest': { name: 'Weighted chest dip', muscle: 'Chest', start: 'Arms straight', end: 'Shoulders at the elbows', draw: (t, o) => dip(t, o, { lean: true, load: true }) },
  'dip-bench': { name: 'Bench dip', muscle: 'Triceps', start: 'Arms straight', end: 'Hips near the floor', draw: benchDip },
  'shoulder-press': { name: 'Seated dumbbell shoulder press', muscle: 'Front delts', start: 'Dumbbells at the ears', end: 'Arms straight up', draw: (t, o) => shoulderPress(t, o) },
  'shoulder-press-incline': { ...lyingPress('High incline dumbbell shoulder press', 'Front delts', { tilt: 62, y: 67, muscle: 'delts' }, 'Dumbbells at the shoulders') },
  'arnold-press': { name: 'Arnold press', muscle: 'Front delts', start: 'Dumbbells in front of the chest', end: 'Arms straight up', draw: (t, o) => shoulderPress(t, o, { arnold: true }) },
  'press-raise': { name: 'Seated press and lateral raise', muscle: 'Side delts', start: 'Dumbbells at the sides', end: 'Arms straight up', draw: (t, o) => shoulderPress(t, o, { raise: true }) },
  'lateral-raise': { name: 'Dumbbell lateral raise', muscle: 'Side delts', start: 'Arms at the sides', end: 'Arms level', draw: (t, o) => lateral(t, o) },
  'lateral-raise-full': { name: 'Full-range lateral raise', muscle: 'Side delts', start: 'Arms at the sides', end: 'Arms overhead', draw: (t, o) => lateral(t, o, { top: 168 }) },
  'lateral-raise-lean': { name: 'Lean-in lateral raise', muscle: 'Side delts', start: 'Arm at the side', end: 'Arm level', draw: lateralLean },
  'lateral-raise-lying': { name: 'Side-lying lateral raise', muscle: 'Side delts', start: 'Arm across the body', end: 'Arm straight up', draw: lateralLying },
  'lateral-raise-incline': { name: 'Incline lateral raise', muscle: 'Side delts', start: 'Arms hang beside the bench', end: 'Arms out to the sides', draw: lateralIncline },
  'lateral-raise-band': { name: 'Band lateral raise', muscle: 'Side delts', start: 'Arms at the sides', end: 'Arms level', draw: (t, o) => lateral(t, o, { banded: true }) },
  shrug: { name: 'Dumbbell shrug', muscle: 'Traps', start: 'Shoulders down', end: 'Shoulders up', draw: shrug },
  'upright-row': { name: 'Wide-grip EZ-bar upright row', muscle: 'Side delts', start: 'Bar at the thighs', end: 'Bar at the chest', draw: uprightRow },
  skull: { name: 'EZ-bar skull crusher', muscle: 'Triceps', start: 'Bar at the forehead', end: 'Arms straight', draw: (t, o) => skull(t, o) },
  'skull-behind': { name: 'EZ-bar skull crusher behind the head', muscle: 'Triceps', start: 'Bar behind the head', end: 'Arms straight', draw: (t, o) => skull(t, o, { behind: true }) },
  'skull-db': { name: 'Dumbbell skull crusher', muscle: 'Triceps', start: 'Dumbbells at the ears', end: 'Arms straight', draw: (t, o) => skull(t, o, { gear: 'db' }) },
  pullover: { name: 'Dumbbell pullover', muscle: 'Lats', start: 'Dumbbell behind the head', end: 'Dumbbell over the chest', draw: pullover },
};
return { PUSH, inclineRaise };
})();

// Pulling: the back, the rear of the shoulders and the lower back.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
const PULL = (() => {
/* Lat pulldown, from the front. He sits, and the cable lifts mitochondria from the stack. The cable and the bar run behind him,
   so his face stays clear all the way down, and the elbows stay outside his body. t 0: the bar overhead. t 1: at the upper chest. */
function pulldown(t, o) {
  const c = [42, 52], top = 22, low = 57, y = lerp(top, low, t), wide = 21, stack = 80, lift = y - top;
  // the elbow goes down outside the body and ends under the hand, the forearm upright. Seen from the front, the upper arm gets short.
  const one = s => arm([c[0] + s * 13.5, 55], [c[0] + s * wide, y], { j: mix([c[0] + s * 19, 39.5], [c[0] + s * 22, 69], t), mark: true });
  const plates = [76, 70.4, 64.8, 59.2, 53.6].map((py, i) => mito(stack, +(i > 2 ? py - lift : py).toFixed(2), 8, 2.9)).join('');
  const legOne = s => { const f = [c[0] + s * 9 - 2, TOE]; return stroke([[c[0] + s * 5, 65], f]) + foot(f, s * 8); };
  return floor + stroke([[c[0], 5], [stack, 5]], 2.8) + stroke([[stack, 5], [stack, 50.8 - lift]], 1.4) + plates
    + stroke([[c[0], 5], [c[0], y]], 1.4) + dot(c[0], 5, 3, WHITE, 1.6) + dot(stack, 5, 3, WHITE, 1.6)
    + arrow(o, [c[0] - 32, top + 2], [c[0] - 32, low - 2])
    + stroke([[c[0], 71], [c[0], 79]]) + box(31, 66, 22, 5, 2.5, WHITE) + legOne(-1) + legOne(1)
    + stroke([[c[0] - wide - 6, y + 4], [c[0] - wide - 1, y], [c[0] + wide + 1, y], [c[0] + wide + 6, y + 4]], 2.8)
    + torHere(c, { at: [0, lerp(-1.5, -4.5, t)], effort: t > .5 })
    + patch([c[0] - 10, 54], 2.8, 5, 14) + patch([c[0] + 10, 54], 2.8, 5, -14)
    + one(-1) + one(1) + (t > .5 ? sweat(63, 36) : '');
}
/* A pull-up, from the front. The bar passes behind him, and at the top his chin is over it. grip: half the width
   between his hands. handles: two handles that point at us, for a neutral grip. */
function pullup(t, o, { grip = 19, handles = false, load = false, chin = false } = {}) {
  const barY = 22, hang = 48, c = [50, lerp(hang, 17, t)], hip = add(c, [0, 12]);
  const one = s => { const hand = [50 + s * grip, barY]; return arm([50 + s * 13, c[1] + 2], hand, { l: far([50 + s * 13, hang + 2], hand) / 2 + .15, side: s, mark: true, fibre: chin ? 'upper' : undefined }); };
  const legOne = s => leg(add(hip, [s * 5, 0]), add(hip, [-s * 3 - 2, 14]), { l: 7.6, side: s, turn: s * 10 });
  return floor + post(13, barY) + post(87, barY) + stroke([[13, barY], [87, barY]], 2.8)
    + (handles ? [-1, 1].map(s => dot(50 + s * grip, barY, 4, WHITE, 1.6)).join('') : '')
    + arrow(o, [6, 58], [6, 32]) + legOne(-1) + legOne(1)
    + (load ? stroke([hip, add(hip, [0, 8])], 1.6) + mito(hip[0], +(hip[1] + 9.5).toFixed(2), 8, 3) : '')
    + torHere(c, { effort: t > .5 }) + patch([c[0] - 9.5, c[1] + 5], 2.8, 5.5, 14) + patch([c[0] + 9.5, c[1] + 5], 2.8, 5.5, -14)
    + one(-1) + one(1) + (t > .5 ? sweat(94, 8) : '');
}
/* An inverted row, from the side: he hangs under a bar with his heels on the floor and pulls his chest to it. */
function invertedRow(t, o) {
  const c = [42, lerp(64, 53, t)], hand = [46, 38], s = add(c, [4, -9]), hip = add(c, [15, 3]), heel = [88, TOE - 1];
  return floor + post(46, 8) + arrow(o, [16, 62], [16, 44])
    + stroke([add(hip, [1, -2.5]), add(heel, [2, -2.5])]) + foot(add(heel, [0, -3]), -65)
    + torHere(c, { rx: 18, ry: 12, turn: -9, at: [-8, -.5], faceTurn: -99, effort: t > .5 }) + patch(add(c, [0, 10.4]), 6.4, 2.6, -6)
    + stroke([hip, heel]) + foot(add(heel, [-2, 0]), -65)
    + dot(hand[0], hand[1], 4.2, WHITE, 1.6) + arm(s, hand, { l: 8.3, side: -1, mark: true }) + (t > .5 ? sweat(22, 30) : '');
}
/* A one-arm dumbbell row, from the side. One hand is on the bench and the elbow stays by his side.
   bothFeet: a heavier dumbbell, as in a Kroc row. */
function rowOne(t, o, { bothFeet = false } = {}) {
  const man = stand([24, 48], { lean: 72, effort: t > .5, toe: [22, TOE] });
  const c = man.c, s = add(c, [6, 6]), hand = mix([s[0] + 1, 72.5], [s[0] - 9, s[1] + 8], t), rest = [66, 60.5];
  return floor + benchFlat(56, 62, 38) + arrow(o, [14, 34], [14, 16])
    + man.farLeg + arm(add(c, [9, 4]), rest, { l: far(add(c, [9, 4]), rest) / 2 + .1 })
    + man.body + patch(add(c, [-6, -8.5]), 6, 2.7, -32) + man.nearLeg
    + dbSide(hand, 0, bothFeet ? 7.5 : 6) + arm(s, hand, { l: 10.4, side: 1, mark: true }) + (t > .5 ? sweat(80, 30) : '');
}
/* A one-arm row with the arm out, from the front: one hand on the bench, and the elbow goes out to the side. */
function rowOut(t, o) {
  const F = front([52, 46], { effort: t > .5, look: [0, 4], feet: [47, 63] }), c = F.c, hand = mix([68, 72], [72, 55], t);
  return floor + stroke([[26, 70], [26, 79]]) + box(16, 64, 20, 6, 3, WHITE) + arrow(o, [90, 72], [90, 52])
    + F.legs + arm(F.sh(-1), [27, 62.5], { l: far(F.sh(-1), [27, 62.5]) / 2 + .1 }) + F.body + patch(add(c, [4, -9.6]), 6.2, 2.7, 10)
    + dbSide(hand, 0) + arm(F.sh(1), hand, { l: 12.3, side: -1, mark: true }) + (t > .5 ? sweat(30, 22) : '');
}
/* A chest-supported row, from the side: he lies face down on an incline bench and rows two dumbbells. */
function rowChest(t, o) {
  const P = prone({ rise: 30, effort: t > .5 }), s = P.sh, hand = mix(add(s, [1, 20.6]), add(s, [-7, 5]), t);
  return floor + arrow(o, [86, 72], [86, 52]) + P.farLeg + P.bench + P.body + patch(P.on(30, 21.4), 6.2, 2.7, -30) + P.nearLeg
    + dbSide(hand, 0) + arm(s, hand, { l: 10.5, side: 1, mark: true }) + (t > .5 ? sweat(84, 22) : '');
}
/* A trap-3 raise, from the side: face down on an incline bench, one straight arm goes up in line with his body. */
function trap3(t, o) {
  const P = prone({ rise: 40, effort: t > .5 }), A = straight(P.sh, 22, lerp(2, 128, t), { mark: true });
  return floor + arrow(o, [78, 74], [92, 30], [96, 62]) + P.farLeg + P.bench + P.body + patch(P.on(31, 21.3), 5.4, 2.7, -40) + P.nearLeg
    + dbEnd(A.hand) + A.art + (t > .5 ? sweat(50, 8) : '');
}
/* A reverse fly, from the front. He is bent over, so we see the top of his back: the arms hang under him and open
   out to the sides. how: standing, seated, or with his chest on an incline bench. */
function rearFly(t, o, { how = 'stand' } = {}) {
  const c = how === 'seat' ? [50, 54] : [50, 47], look = [0, 5], effort = t > .5, deg = lerp(-15, 98, t);
  const F = how === 'seat' ? frontSeat(c, { look, effort }) : front(c, { look, effort, feet: how === 'bench' ? [32, 68] : [41, 59] });
  const one = s => { const A = straight([c[0] + s * 11, c[1] + 6], how === 'seat' ? 19 : 22, s * deg, { mark: true }); return dbEnd(A.hand) + A.art; };
  return floor + (how === 'seat' ? F.seat : '') + arrow(o, [70, 76], [92, 60], [90, 76]) + F.legs
    + (how === 'bench' ? stroke([[50, 70], [50, 79]]) + box(41, c[1] + 2, 18, 22, 5, WHITE) : '')
    + F.body + [-1, 1].map(s => patch([c[0] + s * 9.5, c[1] - 9], 3.8, 3, s * 38)).join('') + one(-1) + one(1) + (t > .5 ? sweat(50, 18) : '');
}
/* A face pull, from the side: a band from a post at face height, pulled to the face with the elbows high. */
function facePull(t, o) {
  const man = stand([32, 51.7], { lean: -4, effort: t > .5 }), c = man.c, s = add(c, [8, -3]), anchor = [92, 33], hand = mix([c[0] + 29.5, c[1] - 5], [c[0] + 16, c[1] - 8], t);
  return floor + post(92, 8) + arrow(o, [78, 52], [58, 52]) + man.farLeg + man.body + patch(add(c, [-7.5, -9]), 3.8, 3, -38) + man.nearLeg
    + band([anchor, hand]) + arm(s, hand, { l: 10.9, side: -1, mark: true }) + (t > .5 ? sweat(60, 14) : '');
}
/* A straight-arm pulldown, from the side: a band from high up, and straight arms that swing down to the thighs. */
function straightArm(t, o) {
  const man = stand([34, 51.7], { lean: 14, effort: t > .5 }), c = man.c, A = straight(add(c, [8, 0]), 22, lerp(128, 24, t)), anchor = [93, 6];
  return floor + post(93, 4) + arrow(o, [80, 36], [62, 70], [80, 62]) + man.farLeg + man.body + patch(add(c, [-3, 6]), 2.8, 5.5, 14) + man.nearLeg
    + band([anchor, A.hand]) + A.art + (t > .5 ? sweat(18, 20) : '');
}
/* A 45 degree back extension, from the side: his thighs are on a pad, his feet held low, and he hinges at the hip. */
function backExtension(t, o) {
  const feet = [19, 76], hip = [42, 54], ang = lerp(140, 47, t), c = add(hip, turned([0, -12], ang));
  return floor + stroke([[19, 70], [19, 79]], 2.8) + pad([27, 69.5], [41, 55.5], .6) + arrow(o, [84, 70], [78, 32], [92, 50])
    + stroke([add(hip, [2, -2]), add(feet, [2, -2])]) + stroke([hip, feet]) + foot(add(feet, [-1, 0]), 135)
    + torHere(c, { at: turned([3.5, -1], ang), faceTurn: ang * .45, effort: t > .5 }) + patch(add(c, turned([-10, 1], ang)), 2.8, 5.6, ang)
    + fist(add(c, turned([7, 5], ang))) + (t > .5 ? sweat(70, 20) : '');
}

const pull = (name, start, opts) => ({ name, muscle: 'Lats', start: 'Arms straight', end: 'Chin over the bar', draw: (t, o) => pullup(t, o, opts) });
const PULL = {
  pulldown: { name: 'Lat pulldown', muscle: 'Lats', start: 'Bar overhead', end: 'Bar at the upper chest', draw: pulldown },
  pullup: pull('Pull-up', '', { grip: 20 }),
  'pullup-wide': pull('Wide-grip pull-up', '', { grip: 28 }),
  'pullup-neutral': pull('Neutral-grip pull-up', '', { grip: 14.5, handles: true }),
  chinup: pull('Chin-up', '', { grip: 16, chin: true }),
  'pullup-weighted': pull('Weighted pull-up', '', { grip: 20, load: true }),
  'inverted-row': { name: 'Inverted row', muscle: 'Upper back', start: 'Arms straight', end: 'Chest at the bar', draw: invertedRow },
  'row-one-arm': { name: 'One-arm dumbbell row, elbow in', muscle: 'Lats', start: 'Arm straight', end: 'Dumbbell at the hip', draw: (t, o) => rowOne(t, o) },
  'row-kroc': { name: 'Kroc row', muscle: 'Lats', start: 'Arm straight', end: 'Dumbbell at the hip', draw: (t, o) => rowOne(t, o, { bothFeet: true }) },
  'row-one-arm-out': { name: 'One-arm dumbbell row, arm out', muscle: 'Upper back', start: 'Arm straight', end: 'Elbow out and up', draw: rowOut },
  'row-chest': { name: 'Chest-supported dumbbell row', muscle: 'Upper back', start: 'Arms straight', end: 'Dumbbells at the ribs', draw: rowChest },
  'trap3-raise': { name: 'Trap-3 raise', muscle: 'Traps', start: 'Arm hangs', end: 'Arm in line with the body', draw: trap3 },
  'rear-fly': { name: 'Bent-over reverse dumbbell fly', muscle: 'Rear delts', start: 'Arms hang under him', end: 'Arms out wide', draw: (t, o) => rearFly(t, o) },
  'rear-fly-seated': { name: 'Seated reverse dumbbell fly', muscle: 'Rear delts', start: 'Arms hang under him', end: 'Arms out wide', draw: (t, o) => rearFly(t, o, { how: 'seat' }) },
  'rear-fly-bench': { name: 'Chest-supported rear-delt fly', muscle: 'Rear delts', start: 'Arms hang under him', end: 'Arms out wide', draw: (t, o) => rearFly(t, o, { how: 'bench' }) },
  'face-pull': { name: 'Band face pull', muscle: 'Rear delts', start: 'Arms straight ahead', end: 'Hands at the face', draw: facePull },
  'straight-arm-pulldown': { name: 'Band straight-arm pulldown', muscle: 'Lats', start: 'Arms up ahead', end: 'Hands at the thighs', draw: straightArm },
  'back-extension': { name: '45 degree back extension', muscle: 'Lower back', start: 'Folded at the hip', end: 'Body in one line', draw: backExtension },
};
return PULL;
})();

// Arms: curls, and the triceps moves done seated or bent over.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
const ARMS = (() => {
// what the hand holds. A dumbbell held palm-up is seen from its end. In a hammer grip it is seen from its side, across the forearm.
const held = (gear, hand, deg) => gear === 'ez' ? ezEnd(hand) : gear === 'hammer' ? dbSide(hand, -deg, 5.5) : dbEnd(hand);

/* A standing curl, from the side. The elbow stays at his side and the forearm swings up. alternate: one arm at a time. */
function curl(t, o, { gear = 'db', reverse = false, alternate = false } = {}) {
  const man = stand([36, 51.7], { effort: t > .5 }), c = man.c;
  const one = (k, d, near) => { const s = add(c, [11 + d[0], 6 + d[1]]), e = add(s, [0, 10.5]), deg = lerp(8, 140, k), hand = polar(e, 10.5, deg); return held(gear, hand, deg) + arm(s, hand, { j: e, mark: near, fibre: near ? (reverse ? 'lower' : 'upper') : undefined }); };
  return floor + arrow(o, [68, 72], [70, 44], [78, 60]) + man.farLeg + (alternate ? one(1 - t, [5, -1.5], false) : '') + man.body + man.nearLeg + one(t, [0, 0], true) + (t > .5 ? sweat(66, 22) : '');
}
/* A preacher curl, from the side. The upper arm lies on a sloped pad. top: how far up the curl goes, 1 for all the way. */
function preacher(t, o, { slope = 62, gear = 'db', top = 1 } = {}) {
  const P = seat({ x: 30, y: 62, lean: 12, effort: t > .5 }), a = slope * Math.PI / 180, u = [Math.cos(a), Math.sin(a)], A = [49, 40], B = add(A, u, 21);
  const s = add(A, [-3, -3]), e = add(add(A, u, 15.5), [2.2, -2.6]), from = 90 - slope + 12, deg = lerp(from, from + (186 - from) * top, t), hand = polar(e, 11, deg);
  return floor + P.seat + arrow(o, [84, 64], [70, 30], [90, 40]) + P.farLeg + P.body + P.nearLeg + pad(A, B, .72)
    + held(gear, hand, deg) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(60, 20) : '');
}
/* An incline curl, from the side: he lies back on an incline bench and the arms hang straight down behind him. */
function inclineCurl(t, o) {
  const L = lie({ tilt: 50, y: 66, effort: t > .5 }), s = L.sh, e = add(s, [1, 11]), deg = lerp(2, 150, t), hand = polar(e, 10.5, deg);
  return shifted(L.bench + arrow(o, [10, 62], [14, 36], [4, 48]) + L.farLeg + L.body + L.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(20, 20) : ''));
}
/* A spider curl, from the side: chest on an incline bench, the arms hang straight down in front of it. */
function spiderCurl(t, o) {
  const P = prone({ rise: 45, effort: t > .5 }), s = P.sh, e = add(s, [0, 10.5]), deg = lerp(0, 148, t), hand = polar(e, 10.5, deg);
  return floor + arrow(o, [84, 70], [90, 44], [96, 60]) + P.farLeg + P.bench + P.body + P.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(50, 8) : '');
}
/* A concentration curl, from the side: seated and bent forward, the elbow rests inside the knee. */
function concentration(t, o) {
  const P = seat({ x: 34, y: 62, lean: 38, effort: t > .5 }), s = P.at(6, 6), e = [53, 66.5], deg = lerp(-6, 172, t), hand = polar(e, 10.5, deg);
  return floor + P.seat + arrow(o, [70, 76], [72, 52], [80, 66]) + P.farLeg + P.body + P.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(70, 30) : '');
}
/* A lying curl, from the side: flat on his back on the bench, the arms hang down beside it. */
function lyingCurl(t, o) {
  const L = lie({ effort: t > .5 }), s = L.sh, e = add(s, [3, 12]), deg = lerp(4, 150, t), hand = polar(e, 10.5, deg);
  return shifted(L.bench + arrow(o, [76, 40], [70, 18], [82, 26]) + L.farLeg + L.body + L.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(6, 30) : ''));
}
/* A wrist curl, from the side: seated, the forearm lies on the thigh and only the wrist bends. */
function wristCurl(t, o) {
  const P = seat({ x: 32, y: 62, lean: 30, effort: t > .5 }), s = P.at(6, 6), e = [39, 57], w = [53, 57.6], hand = polar(w, 5.2, lerp(38, 152, t));
  return floor + P.seat + arrow(o, [72, 64], [72, 48], [78, 56]) + P.farLeg + P.body + P.nearLeg + arm(s, w, { j: e, fibre: 'lower', hand: false })
    + stroke([w, hand]) + dbEnd(hand, 5) + fist(hand) + (t > .5 ? sweat(66, 30) : '');
}
/* An overhead triceps extension, seated, from the side. The elbow points up and the weight goes down behind the head. */
function overhead(t, o, { gear = 'ez' } = {}) {
  const P = seat({ x: 40, y: 62, effort: t < .5, back: true }), s = P.at(1, -9), e = add(s, [1, -12]), deg = lerp(302, 178, t), hand = polar(e, 12, deg);
  return floor + P.seat + arrow(o, [14, 34], [34, 8], [14, 10]) + P.farLeg + (gear === 'db2' ? dbSide(add(hand, [0, 3]), 90, 5) : '') + P.body + P.nearLeg
    + (gear === 'ez' ? ezEnd(hand) : gear === 'db1' ? dbEnd(hand) : '') + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t < .5 ? sweat(66, 24) : '');
}
/* A triceps kickback, from the side: bent over with a hand on the bench, the upper arm along his body, the forearm swings back. */
function kickback(t, o) {
  const man = stand([32, 50], { lean: 68, effort: t > .5 }), c = man.c, s = add(c, [7, 6]), e = add(c, [-5, 8.5]), deg = lerp(8, -84, t), hand = polar(e, 11, deg), rest = [66, 60.5];
  return floor + benchFlat(52, 62, 40) + arrow(o, [30, 74], [12, 62], [16, 76]) + man.farLeg + arm(add(c, [9, 4]), rest, { l: far(add(c, [9, 4]), rest) / 2 + .1 })
    + man.body + man.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(78, 30) : '');
}

const C = (name, muscle, draw, start = 'Arm straight', end = 'Hand at the shoulder') => ({ name, muscle, start, end, draw });
const ARMS = {
  'curl-ez': C('EZ-bar curl', 'Biceps', (t, o) => curl(t, o, { gear: 'ez' }), 'Arms straight', 'Bar at the shoulders'),
  'curl-ez-reverse': C('Reverse-grip EZ-bar curl', 'Forearms', (t, o) => curl(t, o, { gear: 'ez', reverse: true }), 'Arms straight', 'Bar at the shoulders'),
  'curl-db': C('Dumbbell curl', 'Biceps', (t, o) => curl(t, o), 'Arms straight', 'Dumbbells at the shoulders'),
  'curl-alternating': C('Alternating dumbbell curl', 'Biceps', (t, o) => curl(t, o, { alternate: true }), 'One arm up', 'The other arm up'),
  'curl-hammer': C('Hammer curl', 'Biceps', (t, o) => curl(t, o, { gear: 'hammer' }), 'Arms straight', 'Dumbbells at the shoulders'),
  'curl-preacher': C('Dumbbell preacher curl', 'Biceps', (t, o) => preacher(t, o)),
  'curl-preacher-45': C('45 degree dumbbell preacher curl', 'Biceps', (t, o) => preacher(t, o, { slope: 45 })),
  'curl-preacher-hammer': C('Hammer preacher curl', 'Biceps', (t, o) => preacher(t, o, { gear: 'hammer' })),
  'curl-preacher-ez-low': C('EZ-bar preacher curl, bottom two thirds', 'Biceps', (t, o) => preacher(t, o, { gear: 'ez', top: .62 }), 'Arms straight', 'Two thirds of the way up'),
  'curl-incline': C('Incline dumbbell curl', 'Biceps', inclineCurl, 'Arms hang behind him'),
  'curl-spider': C('Spider curl', 'Biceps', spiderCurl, 'Arms hang in front'),
  'curl-concentration': C('Concentration curl', 'Biceps', concentration),
  'curl-lying': C('Lying dumbbell curl', 'Biceps', lyingCurl, 'Arms hang beside the bench'),
  'wrist-curl': C('Dumbbell wrist curl', 'Forearms', wristCurl, 'Wrist down', 'Wrist up'),
  'overhead-extension-ez': C('Seated EZ-bar overhead extension', 'Triceps', (t, o) => overhead(t, o), 'Bar behind the head', 'Arms straight up'),
  'overhead-extension-db': C('Seated dumbbell French press', 'Triceps', (t, o) => overhead(t, o, { gear: 'db2' }), 'Dumbbell behind the head', 'Arms straight up'),
  'overhead-extension-one-arm': C('One-arm dumbbell overhead extension', 'Triceps', (t, o) => overhead(t, o, { gear: 'db1' }), 'Dumbbell behind the head', 'Arm straight up'),
  kickback: C('Triceps kickback', 'Triceps', kickback, 'Forearm hangs', 'Arm straight back'),
};
return ARMS;
})();

// Legs, hips and calves. Each drawing takes t: 0 is the start of a rep, 1 is its end.
const { LEGS, squatBar } = (() => {
const thigh = { mark: true, fibre: 'upper' };
// two dumbbells that hang at his sides, seen from the side
const hanging = (man, len = 19) => { const A = straight(man.at(3, 5), len, 0); return dbSide(A.hand, 0, 5.5) + A.art; };

/* A back squat, from the side. The bar lies on top of his upper back and is seen from its end. It stays over the middle
   of his feet all the way: the hips go back and the body tips forward under it. t 1: thighs level. */
const MID_FOOT = 50, BAR_ON = [-4, -13.5], HIP_FROM = [3, -11];
function squatBar(t) {
  const lean = lerp(0, 30, t), bar = [MID_FOOT, lerp(27.2, 44.3, t)], c = add(bar, turned(BAR_ON, lean), -1);
  return { lean, bar, hip: add(c, turned(HIP_FROM, lean), -1), toe: [MID_FOOT - 2, TOE] }; // the foot is drawn 2 ahead of its toe point
}
function squat(t, o) {
  const { lean, bar, hip, toe } = squatBar(t), man = stand(hip, { lean, toe, rise: HIP_FROM, look: mix([3.5, 0], [-2.2, -4], t), effort: t > .5, legs: thigh });
  // the near plate is drawn behind him, as on the bench, so it does not hide his face
  return floor + arrow(o, [16, 28], [16, 46]) + man.farLeg + mito(+bar[0].toFixed(2), +(bar[1] - 1.5).toFixed(2), 6.5, 8.5) + man.body + man.nearLeg
    + arm(man.at(-12, -7), bar, { l: 4.4, side: -1, hand: false }) + fist(bar)
    + (t > .5 ? sweat(man.c[0] + 19, man.c[1] - 12) : '');
}
/* A goblet squat, from the side: one dumbbell held at the chest. */
function goblet(t, o) {
  const man = stand(mix([47, 51.7], [38, 66], t), { lean: lerp(0, 12, t), toe: [48, TOE], look: [2.5, lerp(0, -4, t)], effort: t > .5, legs: thigh }), hand = man.at(15.5, 4);
  return floor + arrow(o, [14, 28], [14, 48]) + man.farLeg + man.body + man.nearLeg + dbEnd(hand, 6.4) + arm(man.at(7, 11), hand, { l: 5.4 }) + (t > .5 ? sweat(man.c[0] + 17, man.c[1] - 16) : '');
}
// the lever of a belt squat machine: a strap from his hips to an arm that carries the plate
const lever = hip => { const end = add(hip, [2, 19]), pivot = [91, 71]; return stroke([pivot, end], 2.8) + stroke([hip, end], 1.6) + mito(+mix(pivot, end, .5)[0].toFixed(2), +(mix(pivot, end, .5)[1] - 5).toFixed(2), 3, 6.5); };
/* A belt squat, from the side: he stands on a platform, the load hangs from a belt at his hips, his hands hold a post. */
function beltSquat(t, o) {
  const man = stand(mix([46, 43.7], [38, 57.5], t), { lean: lerp(2, 12, t), toe: [47, 70.5], effort: t > .5, legs: thigh }), hand = [74, 38];
  return floor + block(24, 72, 46) + post(74, 32, 72) + arrow(o, [10, 24], [10, 44]) + man.farLeg + lever(man.hip) + man.body + man.nearLeg
    + arm(man.at(6, 3), hand, { l: 13, side: 1 }) + (t > .5 ? sweat(60, 20) : '');
}
/* A lunge or a split squat, from the side, with two dumbbells. rear: the back foot is on a bench the whole rep.
   step: the foot that moves, 'back' or 'forward'. */
function lunge(t, o, { rear = false, step = 'back' } = {}) {
  const lead = rear ? [58, TOE] : step === 'back' ? [50, TOE] : mix([40, TOE], [64, TOE], t);
  const back = rear ? [21, 58.5] : step === 'back' ? mix([44, TOE], [20, TOE - 1], t) : [34, TOE - t];
  const hip = rear ? mix([42, 49], [40, 62], t) : step === 'back' ? mix([47, 51.7], [37, 61.5], t) : mix([37, 51.7], [48, 61.5], t);
  const man = stand(hip, { lean: 6, toe: lead, toeFar: back, spread: [-2, 0], effort: t > .5, legs: { ...thigh, l: rear ? 16.6 : 13.5 }, farLegs: { l: 13.5, turn: rear ? 105 : 55 * t } });
  return floor + (rear ? benchFlat(4, 61, 24, [10, 24]) : '') + arrow(o, ...(step === 'forward' && !rear ? [[66, 30], [84, 46]] : [[84, 30], [70, 48]]))
    + man.farLeg + man.body + man.nearLeg + hanging(man, 17) + (t > .5 ? sweat(man.c[0] + 17, man.c[1] - 14) : '');
}
/* A curtsy lunge, from the front: one leg steps behind and across the other. */
function curtsy(t, o) {
  const F = front([50, lerp(40, 49.5, t)], { effort: t > .5, feet: [44, lerp(57, 27, t)] }), c = F.c;
  const one = s => { const A = straight([c[0] + s * 13.5, c[1] + 1], 19, s * 5); return dbEnd(A.hand) + A.art; };
  return floor + arrow(o, [78, 70], [58, 72], [68, 62]) + F.legs + F.body + patch([c[0] - 9.5, c[1] + 8.5], 3.8, 3.2, -30) + one(-1) + one(1) + (t > .5 ? sweat(78, 30) : '');
}
/* A step-up, from the side: one foot on a box, and he stands up on it. */
function stepUp(t, o) {
  const man = stand(mix([42, 49], [60, 35.6], t), { lean: lerp(16, 0, t), toe: [61, 62.5], toeFar: mix([32, TOE], [57, 62.5], t), spread: [-2, 0], effort: t < .5, legs: { mark: true } });
  return floor + block(52, 64, 34) + arrow(o, [16, 50], [26, 26]) + man.farLeg + man.body + patch(man.at(-8.5, 8), 3.8, 3.2, -30) + man.nearLeg + hanging(man, 15) + (t < .5 ? sweat(70, 24) : '');
}
/* A pistol squat, from the side: all the way down on one leg, the other held out in front. */
function pistol(t, o) {
  const man = stand(mix([43, 51.7], [34, 66], t), { lean: lerp(0, 26, t), toe: [44, TOE], toeFar: mix([50, 75], [70, 65], t), spread: [3, -1], effort: t > .5, legs: thigh, farLegs: { l: 13.6, turn: -30 * t } });
  const A = straight(man.at(7, 3), 17, lerp(40, 86, t));
  return floor + arrow(o, [12, 28], [12, 48]) + man.farLeg + man.body + man.nearLeg + A.art + (t > .5 ? sweat(60, 34) : '');
}
/* A sissy squat or a reverse Nordic, from the side. The knees go forward and he leans back in one line from knee to head.
   kneeling: his shins lie on the floor, as in a reverse Nordic. */
function leanBack(t, o, { kneeling = false } = {}) {
  const knee = kneeling ? [54, 75.5] : mix([42, 65], [58, 69.5], t), hip = polar(knee, 13.5, lerp(180, kneeling ? 226 : 232, t));
  const man = stand(hip, { lean: lerp(0, kneeling ? -44 : -38, t), toe: kneeling ? [28, TOE - .5] : [40, TOE - .5], effort: t > .5, spread: [3, -1],
    legs: { ...thigh, j: knee, turn: kneeling ? 180 : -24 * t }, farLegs: { j: add(knee, [3, -1]) } });
  return floor + arrow(o, [80, 30], [70, 52], [82, 44]) + man.farLeg + man.body + man.nearLeg + fist(man.at(7, 5)) + (t > .5 ? sweat(man.c[0] + 20, man.c[1] - 10) : '');
}
/* A leg extension or a seated leg curl, from the side: he sits, and only the shin swings, with a roller on the ankle. */
function legMachine(t, o, { curl = false } = {}) {
  const knee = [52, 53], deg = curl ? lerp(84, -26, t) : lerp(-12, 86, t), toe = polar(knee, 13.5, deg), roller = polar(polar(knee, 10.5, deg), 3.4, deg + (curl ? -90 : 90));
  const P = seat({ x: 36, y: 54, lean: -12, back: 5, knee, toe, effort: t > .5, legs: { ...thigh, turn: -deg } });
  return floor + P.seat + (curl ? arrow(o, [80, 56], [60, 76], [78, 74]) : arrow(o, [62, 76], [80, 58], [78, 76])) + P.farLeg + P.body + P.nearLeg
    + dot(+roller[0].toFixed(2), +roller[1].toFixed(2), 3, WHITE, 1.6) + fist([38, 56]) + (t > .5 ? sweat(62, 24) : '');
}
/* A lying leg curl, from the side: face down on the bench, and the heels come up to the hips. */
function lyingLegCurl(t, o) {
  const c = [34, 48.5], hip = [50, 55], knee = [66, 58], deg = lerp(97, 206, t), toe = polar(knee, 13.5, deg), roller = polar(polar(knee, 10.5, deg), 3.4, deg - 90);
  return floor + benchFlat(12, 61, 58, [22, 62]) + arrow(o, [90, 52], [68, 34], [90, 34])
    + leg(add(hip, [2, -2]), add(toe, [2, -2]), { j: add(knee, [2, -2]), turn: -deg })
    + torHere(c, { rx: 18, ry: 12, at: [-9, 2.5], faceTurn: 60, effort: t > .5 })
    + leg(hip, toe, { j: knee, turn: -deg, ...thigh }) + dot(+roller[0].toFixed(2), +roller[1].toFixed(2), 3, WHITE, 1.6) + fist([17, 59]) + (t > .5 ? sweat(14, 30) : '');
}
/* A Romanian deadlift with dumbbells, from the side: the hips go back, the back stays flat, the dumbbells slide down the legs. */
function rdl(t, o) {
  const man = stand(mix([44, 51.7], [37, 53.5], t), { lean: lerp(0, 72, t), toe: [45, TOE], effort: t > .5, legs: thigh }), s = add(man.c, [4, 4]), hand = add(s, [0, 19.5]);
  return floor + arrow(o, [80, 46], [80, 66]) + man.farLeg + man.body + man.nearLeg + dbEnd(hand) + arm(s, hand, { j: add(s, [.4, 9.7]) }) + (t > .5 ? sweat(78, 30) : '');
}
/* A hip thrust, from the side: upper back on a bench, feet on the floor, a dumbbell on the hips that go up.
   oneLeg: the other leg is held up. */
function hipThrust(t, o, { oneLeg = false } = {}) {
  const onFloor = false;
  const hip = onFloor ? mix([51, 68.5], [51, 59.5], t) : mix([50, 69], [52, 55], t), ang = onFloor ? lerp(0, -22, t) : lerp(32, 2, t), c = add(hip, turned([-14.5, onFloor ? -1 : -3], ang));
  const toe = [onFloor ? 64 : 70, TOE];
  return floor + (onFloor ? '' : benchFlat(0, 50, 24, [6, 20])) + arrow(o, [84, 66], [84, 46])
    + (oneLeg ? leg(add(hip, [3, -2]), add(hip, [21, -15]), { l: 13.2, turn: -50 }) : leg(add(hip, [3, -2]), add(toe, [3, -2]), { l: onFloor ? 10.5 : 13 }))
    + torHere(c, { rx: 17, ry: 12, turn: ang, at: turned([-8, 0], ang), faceTurn: -90 + ang, effort: t > .5 }) + patch(add(hip, turned([-6.5, 5.6], ang)), 5.2, 2.7, ang - 12)
    + leg(hip, toe, { l: onFloor ? 10.5 : 13, mark: true }) + (onFloor ? '' : dbEnd(add(hip, [-5, -11.5])) + fist(add(hip, [-5, -11.5]))) + (t > .5 ? sweat(c[0] - 14, c[1] - 22) : '');
}
/* A frog pump, seen from his feet: on his back on the floor, soles together and knees out wide, and the hips go up. */
function frogPump(t, o) {
  const c = [50, lerp(63.5, 55, t)], soles = [50, 76.5];
  const one = s => { const knee = [50 + s * 25, lerp(64, 58, t)]; return leg([c[0] + s * 6, c[1] + 8], [soles[0] + s * 3.4 - 2, soles[1]], { j: knee, mark: true, turn: -s * 62 }); };
  return floor + arrow(o, [88, 50], [88, 30]) + stroke([[c[0] - 13, c[1] + 3], [20, 77]]) + fist([20, 77]) + stroke([[c[0] + 13, c[1] + 3], [80, 77]]) + fist([80, 77])
    + torHere(c, { rx: 16, ry: 12.5, effort: t > .5 }) + patch([c[0] - 7, c[1] + 8.4], 4.4, 2.6, 10) + patch([c[0] + 7, c[1] + 8.4], 4.4, 2.6, -10)
    + one(-1) + one(1) + (t > .5 ? sweat(24, 34) : '');
}
/* A calf raise, from the side: the ball of the foot stays, and the heel goes up. how: 'belt' on the belt squat machine,
   'one' on one leg on a block with a dumbbell, 'jump' leaves the floor, 'seated' with a dumbbell on the knees. */
function calfRaise(t, o, { how = 'belt' } = {}) {
  const top = how === 'belt' ? 72 : how === 'jump' ? 80 : 73, air = how === 'jump' ? lerp(0, 7, t) : 0, ball = [how === 'seated' ? 59 : 51, top - 1.5 - air];
  const turn = lerp(how === 'jump' ? 0 : 12, -36, t), ankle = add(ball, turned([-4.6, -.4], turn));
  const calf = { fibre: 'lower', turn };
  if (how === 'seated') {
    const knee = add(ankle, [-2, -13.4]), P = seat({ x: 34, y: 60, knee, toe: ankle, effort: t > .5, legs: calf }), on = add(knee, [1, -6.5]);
    return floor + P.seat + block(48, top, 16) + arrow(o, [84, 62], [84, 46]) + P.farLeg + P.body + P.nearLeg + dbSide(on, 0, 5.5) + arm(P.at(6, 5), on, { l: 7.5, side: -1 }) + (t > .5 ? sweat(62, 26) : '');
  }
  const hip = [ankle[0] - 1, ankle[1] - (how === 'jump' ? lerp(25.4, 26.9, t) : 26.9)];
  const man = stand(hip, { toe: ankle, effort: t > .5, legs: calf, ...(how === 'one' ? { toeFar: add(hip, [-9, 20]), spread: [1, 0], farLegs: { turn: 70, l: 11.5, side: -1 } } : {}) });
  const gear = how === 'belt' ? block(24, top, 46) + post(74, 32, top) : how === 'one' ? block(40, top, 20) + post(80, 24) : '';
  const hold = how === 'belt' ? arm(man.at(6, 3), [74, 38], { l: 13, side: 1 }) : how === 'one' ? '' : hanging(man, 18);
  return floor + gear + arrow(o, [12, 40], [12, 24]) + man.farLeg + (how === 'belt' ? lever(man.hip) : how === 'one' ? arm(man.at(7, 2), [80, 34], { l: 14, side: 1 }) : '') + man.body + man.nearLeg
    + hold + (how === 'one' ? (() => { const A = straight(man.at(-4, 6), 18, -8); return dbEnd(A.hand) + A.art; })() : '') + (t > .5 ? sweat(64, 14) : '');
}
/* A Copenhagen hip adduction, seen from his front: he is on his side with the top foot on a bench, and lifts the hips
   until the body is one line. The lower leg comes up to the bench. */
function copenhagen(t, o) {
  const c = [38, lerp(62, 54.5, t)], elbow = [22, 77.5], top = add(c, [11, 3]), on = [78, 52], low = add(c, [9, 8]);
  return floor + benchFlat(66, 54, 30, [72, 90]) + arrow(o, [54, 44], [54, 28])
    + stroke([low, mix([72, 76], [74, 63], t)]) + foot(mix([72, 76], [74, 63], t), -15)
    + stroke([add(c, [-9, 5]), elbow, [34, 78]]) + fist([34, 78])
    + torHere(c, { turn: 24, at: [-1, -1], faceTurn: 12, effort: t > .5 })
    + leg(top, on, { l: far(top, on) / 2 + .1, fibre: 'upper', turn: -15 }) + (t > .5 ? sweat(16, 34) : '');
}
/* A lateral band walk, from the front: a band round the legs, knees soft, and one foot steps out to the side. */
function bandWalk(t, o) {
  const F = front([lerp(46, 52, t), 44], { effort: t > .5, feet: [40, lerp(53, 67, t)] }), c = F.c;
  return floor + arrow(o, [62, 22], [84, 22]) + F.legs + band([[c[0] - 8.5, 68], [lerp(53, 62, t), 68]]) + F.body
    + [-1, 1].map(s => patch([c[0] + s * 9.5, c[1] + 8.5], 3.8, 3.2, s * 30) + arm([c[0] + s * 13, c[1] + 1], [c[0] + s * 13, c[1] + 10], { l: 6.5, side: s })).join('') + (t > .5 ? sweat(20, 24) : '');
}
/* A farmer's walk, from the side: he walks with a heavy dumbbell in each hand. */
function farmer(t, o) {
  const man = stand([47, 52.4], { toe: mix([36, TOE], [60, TOE], t), toeFar: mix([60, TOE], [36, TOE], t), spread: [0, 0], effort: true, legs: { l: 14 }, farLegs: { l: 14 } });
  const A = straight(man.at(3, 5), 19, 0, { fibre: 'lower' });
  return floor + arrow(o, [66, 18], [88, 18]) + man.farLeg + man.body + man.nearLeg + dbSide(A.hand, 0, 7) + A.art + sweat(20, 30);
}

const L = (name, muscle, start, end, draw) => ({ name, muscle, start, end, draw });
const LEGS = {
  squat: L('Back squat', 'Quads', 'Standing', 'Thighs level', squat),
  'goblet-squat': L('Goblet squat', 'Quads', 'Standing', 'Thighs level', goblet),
  'belt-squat': L('Belt squat', 'Quads', 'Standing', 'Thighs level', beltSquat),
  'split-squat': L('Bulgarian split squat', 'Quads', 'Standing tall', 'Back knee near the floor', (t, o) => lunge(t, o, { rear: true })),
  'reverse-lunge': L('Dumbbell reverse lunge', 'Quads', 'Feet together', 'One foot back, knee low', (t, o) => lunge(t, o)),
  lunge: L('Dumbbell lunge', 'Quads', 'Feet together', 'One foot ahead, knee low', (t, o) => lunge(t, o, { step: 'forward' })),
  'curtsy-lunge': L('Curtsy lunge', 'Glutes', 'Feet apart', 'One foot behind and across', curtsy),
  'step-up': L('Dumbbell step-up', 'Glutes', 'One foot on the box', 'Standing on the box', stepUp),
  'pistol-squat': L('Pistol squat', 'Quads', 'Standing on one leg', 'All the way down', pistol),
  'sissy-squat': L('Sissy squat', 'Quads', 'Standing', 'Knees forward, leaning back', (t, o) => leanBack(t, o)),
  'reverse-nordic': L('Reverse Nordic', 'Quads', 'Kneeling tall', 'Leaning back', (t, o) => leanBack(t, o, { kneeling: true })),
  'leg-extension': L('Leg extension', 'Quads', 'Shins down', 'Legs straight', (t, o) => legMachine(t, o)),
  'leg-curl-seated': L('Seated leg curl', 'Hamstrings', 'Legs straight', 'Heels under the seat', (t, o) => legMachine(t, o, { curl: true })),
  'leg-curl-lying': L('Lying leg curl', 'Hamstrings', 'Legs straight', 'Heels at the hips', lyingLegCurl),
  rdl: L('Dumbbell Romanian deadlift', 'Hamstrings', 'Standing', 'Hips back, back flat', rdl),
  'hip-thrust': L('Hip thrust', 'Glutes', 'Hips low', 'Hips level', (t, o) => hipThrust(t, o)),
  'hip-thrust-one-leg': L('Single-leg hip thrust', 'Glutes', 'Hips low', 'Hips level', (t, o) => hipThrust(t, o, { oneLeg: true })),
  'frog-pump': L('Frog pump', 'Glutes', 'Hips on the floor, knees out', 'Hips up', frogPump),
  'calf-raise': L('Standing calf raise, belt loaded', 'Calves', 'Heels low', 'Up on the toes', (t, o) => calfRaise(t, o)),
  'calf-raise-one-leg': L('Single-leg dumbbell calf raise', 'Calves', 'Heel low', 'Up on the toes', (t, o) => calfRaise(t, o, { how: 'one' })),
  'calf-raise-seated': L('Seated calf raise', 'Calves', 'Heels low', 'Heels high', (t, o) => calfRaise(t, o, { how: 'seated' })),
  'calf-jump': L('Dumbbell calf jump', 'Calves', 'Feet on the floor', 'Off the floor', (t, o) => calfRaise(t, o, { how: 'jump' })),
  copenhagen: L('Copenhagen hip adduction', 'Adductors', 'Hips low', 'Body in one line', copenhagen),
  'band-walk': L('Lateral band walk', 'Glutes', 'Feet together', 'One step to the side', bandWalk),
  'farmer-walk': L('Farmer\'s walk', 'Forearms', 'One foot ahead', 'The other foot ahead', farmer),
};
return { LEGS, squatBar };
})();

// The middle of the body: abs. Each drawing takes t: 0 is the start of a rep, 1 is its end.
const CORE = (() => {
/* A hanging leg raise, from the side: he hangs from a bar and lifts his legs in front. knees: the knees come up, bent. */
function hangRaise(t, o, { knees = false } = {}) {
  const c = [42, 36], bar = [42, 8], hip = add(c, [1, 11]), deg = lerp(3, knees ? 100 : 92, t);
  const one = d => { const h = add(hip, d), knee = polar(h, 13.5, deg), toe = knees ? polar(knee, 13.5, lerp(0, -14, t)) : polar(h, 27, deg); return leg(h, toe, { j: knee, turn: knees ? 0 : -deg, mark: !d[0] }); };
  return floor + post(22, 8) + stroke([[22, 8], [46, 8]], 2.8) + arrow(o, [70, 76], [84, 56], [84, 74])
    + one([3, -1]) + arm(add(c, [0, -9]), bar, { l: far(add(c, [0, -9]), bar) / 2 + .1, hand: false })
    + torHere(c, { at: [2.5, 0], effort: t > .5 }) + patch(add(c, [9.5, 4]), 2.8, 5.6, -8) + one([0, 0]) + dot(bar[0], bar[1], 3.6, WHITE, 1.6) + fist(bar, 2.6) + (t > .5 ? sweat(66, 20) : '');
}
/* An ab wheel rollout, from the side: on his knees, he rolls the wheel out until his body is long, and back. */
function abWheel(t, o) {
  const knee = [30, 76], man = stand(mix([32, 62.5], [40, 64], t), { lean: lerp(55, 86, t), toe: [12, TOE - 1], spread: [3, -1], effort: t > .5, legs: { j: knee, turn: 170 }, farLegs: { j: add(knee, [3, -1]) } });
  const at = mix([58, 74.6], [82, 74.6], t), s = add(man.c, [7, 5]);
  return floor + arrow(o, [62, 40], [84, 40]) + man.farLeg + man.body + patch(add(man.c, turned([9.5, 3], lerp(55, 86, t))), 2.8, 5.6, lerp(55, 86, t)) + man.nearLeg
    + wheel(at) + arm(s, at, { l: 11.6, side: -1, r: 2.4 }) + (t > .5 ? sweat(60, 34) : '');
}
/* A sit-up with the hips held, from the side: the legs stay and the body swings up. decline: on a bench with the head
   end low and a plate on the chest. Otherwise on a GHD: hips on a pad, legs level, the body drops below them. */
function sitUp(t, o, { decline = false } = {}) {
  const hip = decline ? [54, 50] : [46, 50], ang = lerp(decline ? -113 : -112, decline ? -18 : -6, t), c = add(hip, turned([0, -12], ang));
  const legs = decline ? [[3, -2], [0, 0]].map(d => leg(add(hip, d), add([72, 60], d), { j: add([67, 44], d), turn: 50 })).join('') + dot(66, 51, 3, WHITE, 1.6)
    : [[2, -2], [0, 0]].map(d => stroke([add(hip, d), add([80, 50], d)]) + foot(add([79, 50], d), -80)).join('') + dot(77, 43.5, 3, WHITE, 1.6);
  const gear = decline ? pad([14, 76.5], [58, 56.5], .86) : post(84, 40) + pad([36, 57], [52, 57], .5);
  return floor + gear + arrow(o, [20, 34], [40, 16], [22, 18]) + legs
    + torHere(c, { at: turned([2.5, 0], ang), faceTurn: ang * .62, effort: t > .5 }) + patch(add(c, turned([9.6, 4], ang)), 2.8, 5.6, ang - 8)
    + (decline ? mito(+add(c, turned([12.5, -3], ang))[0].toFixed(2), +add(c, turned([12.5, -3], ang))[1].toFixed(2), 3, 7, ang) : '') + fist(add(c, turned([decline ? 12.5 : 8, -3], ang))) + (t > .5 ? sweat(70, 20) : '');
}
/* A half-kneeling Pallof press, from the front. The band comes from a post at his side. He holds it at the chest and
   presses it straight ahead, which is toward us: the fists grow and the elbows tuck in. */
function pallof(t, o) {
  const c = [54, 44], hands = [54, lerp(48, 50.5, t)], anchor = [10, 47], r = lerp(3, 4.7, t);
  const one = s => arm([c[0] + s * 13, c[1] + 2], hands, { j: [c[0] + s * lerp(15.5, 8, t), lerp(57, 51, t)], hand: false });
  return floor + post(10, 12) + stroke([[49, 56], [47, 76]]) + dot(47, 76, 2.3, WHITE, 1.5) + leg([59, 56], [62, TOE], { j: [63, 65], turn: 8 })
    + torHere(c, { effort: t > .5 }) + patch([c[0], c[1] + 10.5], 5.4, 2.6) + band([anchor, hands]) + one(-1) + one(1) + fist(hands, r) + (t > .5 ? sweat(78, 24) : '');
}
/* A stomach vacuum, from the front: he breathes out and pulls the belly in. Tor is a cell, so his whole middle gets narrower. */
function vacuum(t, o) {
  const F = front([50, 41], { effort: t > .5, rx: lerp(14, 10.8, t), ry: lerp(14, 15, t) }), c = F.c, w = lerp(13.5, 10.4, t);
  return floor + arrow(o, [14, 47], [26, 47]) + arrow(o, [86, 47], [74, 47]) + F.legs + F.body + patch([c[0], c[1] + 7.5], lerp(5.6, 3.8, t), 2.8)
    + [-1, 1].map(s => arm([c[0] + s * w, c[1]], [c[0] + s * (w - 1), c[1] + 9], { l: 6.6, side: s })).join('') + (t > .5 ? sweat(74, 16) : '');
}
/* A lying leg raise, from the side: flat on his back on the floor, straight legs go from the floor to straight up. */
function lyingRaise(t, o) {
  const c = [30, 67], hip = [45, 70.5], deg = lerp(87, 176, t);
  const one = d => { const h = add(hip, d), toe = polar(h, 27, deg); return leg(h, toe, { j: polar(h, 13.5, deg), turn: -deg }); };
  return floor + arrow(o, [84, 62], [58, 34], [86, 36]) + one([2, -2])
    + torHere(c, { rx: 18, ry: 12, at: [-8, 0], faceTurn: -90, effort: t > .5 }) + patch([40.5, 57.4], 5.6, 2.6, 12) + one([0, 0])
    + stroke([[34, 71], [50, 77]]) + fist([50, 77]) + (t > .5 ? sweat(10, 44) : '');
}

const A = (name, start, end, draw) => ({ name, muscle: 'Abs', start, end, draw });
const CORE = {
  'hanging-leg-raise': A('Hanging leg raise', 'Legs hang', 'Legs level', (t, o) => hangRaise(t, o)),
  'hanging-knee-raise': A('Hanging knee raise', 'Legs hang', 'Knees at the chest', (t, o) => hangRaise(t, o, { knees: true })),
  'ab-wheel': A('Ab wheel rollout', 'Wheel under the shoulders', 'Body long', abWheel),
  'ghd-situp': A('GHD sit-up', 'Body below the hips', 'Sitting up', (t, o) => sitUp(t, o)),
  'decline-situp': A('Weighted decline sit-up', 'Back on the bench', 'Sitting up', (t, o) => sitUp(t, o, { decline: true })),
  pallof: A('Half-kneeling Pallof press', 'Hands at the chest', 'Arms straight ahead', pallof),
  vacuum: A('Stomach vacuum', 'Belly relaxed', 'Belly pulled in', vacuum),
  'lying-leg-raise': A('Lying leg raise', 'Legs on the floor', 'Legs straight up', lyingRaise),
};
return CORE;
})();

/* ---------- all of them, and one rep ---------- */
/* When the sets of the exercise are done: Tor flexes, the same for every exercise. */
function done() {
  const one = s => leg([50 + s * 5, 66], [50 + s * 7 - 2, 78.5], { j: [50 + s * 6 - 1, 72], turn: s * 8 });
  return floor + one(-1) + one(1) + flexing(50, 48, 19, { flex: true, eyes: 'happy' })
    + stroke([[50, 12], [50, 18]], 2) + stroke([[36, 15], [39, 20]], 2) + stroke([[64, 15], [61, 20]], 2);
}
const doneArt = done, DONE_BOX = [14, 6, 72, 76];

// the part of the body each group is listed under on the sheet
const GROUPS = [['Chest, shoulders and lying triceps', PUSH], ['Back', PULL], ['Arms', ARMS], ['Legs', LEGS], ['Abs', CORE]];
// every drawing by its word: { name, muscle, start, end, draw, box }. box is the part of the picture shown.
const EXERCISES = Object.fromEntries(GROUPS.flatMap(([, group]) => Object.entries(group)).map(([key, e]) => [key, { box: [0, 0, W, H], ...e }]));
// the three of the first cards keep the closer view they were drawn with
Object.assign(EXERCISES.bench, { box: [15, 3, 84, 79], how: 'From the side. He lies flat, head to the left, feet on the floor. The bar is seen from its end.' });
Object.assign(EXERCISES.squat, { box: [5, 10, 74, 72], how: 'From the side. The bar lies on his upper back and stays over his feet.' });
Object.assign(EXERCISES.pulldown, { box: [5, 0, 87, 82], how: 'From the front. He sits, grips wide, and the cable lifts mitochondria off the stack.' });

// One rep, as a loop: a hold at the start, the way there, a hold at the end, the way back. p runs from 0 to 1.
function rep(p) {
  const ease = x => x * x * (3 - 2 * x), [hold, move] = [.1, .4];
  if (p < hold) return 0;
  if (p < hold + move) return ease((p - hold) / move);
  if (p < 2 * hold + move) return 1;
  return 1 - ease((p - 2 * hold - move) / move);
}
// true on the way back. A drawing that comes back another way than it went is told so: draw(t, { back: true }).
const onWayBack = p => p >= .6;
// a drawing, `width` wide, showing the part of the box that holds it: [left, top, width, height]
const svg = (art, width, [x, y, w, h] = [0, 0, W, H]) => `<svg viewBox="${x} ${y} ${w} ${h}" width="${n(width)}" height="${n(width * h / w)}">${art}</svg>`;

/* ---------- which drawing a name finds ---------- */
// How an exercise finds its drawing. First the words in its name. If they find nothing, one optional word in the
// program file: "drawing", the word of a drawing in poses.mjs. If that finds nothing either, the card shows no tile.
//
// The name always wins, so a rule must not fit an exercise done another way: better no drawing than a wrong one.
// A rule is [drawing, words the main name must have, words anywhere in the name, words that rule it out].
// "a|b" is either word. The first rule that fits wins, so a narrower rule stands before a wider one.
// The main name is the name without what follows " - ", " w/ ", " + ", " or " and without brackets: gear, a second
// move and remarks are named there, and must not pick the drawing by themselves.
const GEAR = 'cable|machine|pec|deck|rope'; // a name with one of these is done on gear the drawing does not show
const RULES = [
  ['pallof', 'pallof'],
  ['pushup-close-deficit', 'pushup deficit close'], ['pushup-deficit', 'pushup deficit'], ['pushup-diamond', 'pushup diamond|close'],
  ['pushup-banded', 'pushup banded|band'], ['pushup', 'pushup'],
  ['dip-bench', 'dip bench'], ['dip', 'dip close|triceps', '', 'machine|assisted'], ['dip-chest', 'dip', '', 'machine|assisted'],
  ['pullup-weighted', 'pullup weighted'], ['pullup-wide', 'pullup wide'], ['pullup-neutral', 'pullup neutral'], ['chinup', 'chinup'], ['pullup', 'pullup'],
  ['inverted-row', 'row inverted'], ['row-chest', 'row chest supported', '', 'machine|cable|tbar'], ['row-kroc', 'row kroc'], ['row-one-arm-out', 'row onearm out', '', 'cable|machine'],
  ['row-one-arm', 'row onearm', '', 'cable|machine'], ['upright-row', 'row upright ez'],
  ['straight-arm-pulldown', 'pulldown straight'], ['pulldown', 'pulldown', '', 'triceps|rope|pushdown'],
  ['rear-fly-bench', 'fly rear|reverse', 'chest', GEAR], ['rear-fly-seated', 'fly rear|reverse seated', '', GEAR], ['rear-fly', 'fly rear|reverse', '', GEAR],
  ['face-pull', 'facepull'],
  ['db-fly-incline', 'fly incline', '', GEAR], ['db-fly', 'fly', '', GEAR],
  ['arnold-press', 'press arnold'], ['press-raise', 'press lateral raise', '', 'leg|calf'], ['overhead-extension-db', 'french press'],
  ['shoulder-press-incline', 'shoulder press incline dumbbell'], ['shoulder-press', 'shoulder press dumbbell'], ['shoulder-press', 'seated press dumbbell', '', 'incline|decline|bench|leg|chest'],
  ['close-bench', 'bench press close'],
  ['db-decline', 'press decline dumbbell'], ['db-incline-low', 'press incline low dumbbell'], ['db-incline', 'press incline dumbbell'],
  ['bench', 'bench press', '', 'dumbbell|incline|decline|machine|smith'], ['db-bench', 'press dumbbell', '', 'leg|shoulder|overhead|seated|standing|military'],
  ['lateral-raise-lean', 'lateral raise lean', '', GEAR], ['lateral-raise-lying', 'lateral raise lying', '', GEAR], ['lateral-raise-incline', 'lateral raise incline', '', GEAR],
  ['lateral-raise-band', 'lateral raise band'], ['lateral-raise-full', 'lateral raise rom|full', '', GEAR], ['lateral-raise', 'lateral raise', '', GEAR],
  ['shrug', 'shrug dumbbell'], ['trap3-raise', 'trap raise'],
  ['leg-curl-seated', 'leg curl seated'], ['leg-curl-lying', 'leg curl', '', 'standing'], ['wrist-curl', 'wrist curl'], ['reverse-nordic', 'nordic reverse'],
  ['curl-preacher-hammer', 'preacher curl hammer', '', GEAR], ['curl-preacher-ez-low', 'preacher curl ez bottom'], ['curl-preacher-45', 'preacher curl 45', '', GEAR], ['curl-preacher', 'preacher curl', '', GEAR],
  ['curl-spider', 'curl spider', '', GEAR], ['curl-concentration', 'curl concentration', '', GEAR], ['curl-incline', 'curl incline', '', GEAR], ['curl-lying', 'curl lying|supine|flat', '', GEAR],
  ['curl-hammer', 'curl hammer', '', GEAR], ['curl-alternating', 'curl alternating'], ['curl-ez-reverse', 'curl ez reverse'], ['curl-ez', 'curl ez'], ['curl-db', 'curl dumbbell'],
  ['leg-extension', 'leg extension'], ['back-extension', 'back extension'],
  ['skull-db', 'skull dumbbell'], ['skull-behind', 'skull', 'behind', GEAR], ['skull', 'skull', '', GEAR],
  ['overhead-extension-one-arm', 'extension onearm', '', GEAR + '|leg'], ['overhead-extension-ez', 'overhead extension ez'], ['overhead-extension-db', 'overhead extension dumbbell'], ['kickback', 'kickback', '', GEAR + '|glute'],
  ['belt-squat', 'belt squat'], ['goblet-squat', 'goblet squat'], ['split-squat', 'split squat', '', 'smith|barbell'], ['pistol-squat', 'pistol'], ['sissy-squat', 'sissy'],
  ['squat', 'squat', '', 'hack|front|smith|machine|zercher|jump|dumbbell'],
  ['curtsy-lunge', 'curtsy'], ['reverse-lunge', 'lunge reverse', '', 'smith|barbell'], ['lunge', 'lunge', '', 'smith|barbell|lateral|side'], ['step-up', 'stepup'], ['rdl', 'rdl dumbbell'],
  ['hip-thrust-one-leg', 'hip thrust oneleg'], ['hip-thrust', 'hip thrust'], ['frog-pump', 'frog pump'],
  ['calf-jump', 'calf jump'], ['calf-raise-seated', 'calf raise seated'], ['calf-raise-one-leg', 'calf raise oneleg'], ['calf-raise', 'calf raise', 'belt'],
  ['copenhagen', 'copenhagen'], ['band-walk', 'band walk'], ['farmer-walk', 'farmer'],
  ['hanging-knee-raise', 'hanging knee raise'], ['hanging-leg-raise', 'hanging leg raise'], ['ab-wheel', 'wheel'], ['decline-situp', 'situp decline'], ['ghd-situp', 'situp ghd'],
  ['vacuum', 'vacuum'], ['lying-leg-raise', 'lying leg raise'], ['lying-leg-raise', 'lying lsit'], ['pullover', 'pullover', '', GEAR],
];

// The words of a name, with the many ways gyms write them made one.
function words(text) {
  return new Set(String(text).toLowerCase().replace(/°/g, ' deg ')
    .replace(/\b(1|one|single)[- ]arm\b/g, 'onearm').replace(/\b(1|one|single)[- ]leg\b/g, 'oneleg leg').replace(/\bt[- ]bar\b/g, 'tbar')
    .replace(/\bpush[- ]?ups?\b/g, 'pushup').replace(/\bpull[- ]?ups?\b/g, 'pullup').replace(/\bchin[- ]?ups?\b/g, 'chinup')
    .replace(/\bsit[- ]?ups?\b/g, 'situp').replace(/\bstep[- ]?ups?\b/g, 'stepup').replace(/\bface[- ]?pulls?\b/g, 'facepull')
    .replace(/\bpull[- ]?downs?\b/g, 'pulldown').replace(/\bpull[- ]?overs?\b/g, 'pullover').replace(/\bkick[- ]?backs?\b/g, 'kickback')
    .replace(/\bl[- ]sit\b/g, 'lsit').replace(/\bromanian deadlifts?\b/g, 'rdl').replace(/\bdbs?\b/g, 'dumbbell').replace(/\bdumbbells\b/g, 'dumbbell')
    .replace(/\bez[- ]bar\b/g, 'ez').replace(/\bfly(e|es)?\b|\bflies\b/g, 'fly').replace(/\btricep\b/g, 'triceps').replace(/\bpresses\b/g, 'press')
    .replace(/\b(jump|vacuum|raise|curl|squat|lunge|row|dip|shrug|extension|walk|crusher|thrust|pump)s\b/g, '$1')
    .split(/[^a-z0-9]+/).filter(Boolean));
}
const mainName = name => String(name).replace(/^[^:()]{1,24}:\s+/, '').replace(/\([^)]*\)/g, ' ').split(/\s-\s|\sw\/\s|\s\+\s|\sor\s/i)[0];
const has = (set, list) => !list || list.split(' ').every(word => word.split('|').some(w => set.has(w)));
const none = (set, list) => !list || !list.split('|').some(w => set.has(w));

// The drawing the words of a name find, or null.
function drawingByName(name) {
  const main = words(mainName(name)), all = words(name);
  const rule = RULES.find(([, need, anywhere, not]) => has(main, need) && has(all, anywhere) && none(all, not));
  return rule ? rule[0] : null;
}
/* The drawing of an exercise of a program file: { name, drawing }. known: the words that have a drawing. */
function drawingFor(exercise, known) {
  const byName = drawingByName(exercise.name || '');
  if (byName) return byName;
  return typeof exercise.drawing === 'string' && known.has(exercise.drawing) ? exercise.drawing : null;
}
const RULE_DRAWINGS = new Set(RULES.map(r => r[0]));

return { INK, WHITE, PINK, LIME, LILAC, W, H, EXERCISES, GROUPS, doneArt, DONE_BOX, rep, onWayBack, svg, squatBar, inclineRaise, patch, sweat, words, drawingByName, drawingFor, RULE_DRAWINGS };
})();
