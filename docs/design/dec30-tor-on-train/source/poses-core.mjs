// The middle of the body: abs. Each drawing takes t: 0 is the start of a rep, 1 is its end.
import { TOE, WHITE, add, mix, lerp, far, polar, turned, stroke, dot, mito, sweat, arm, leg, foot, fist, patch, pad, band, post, wheel, torHere, floor } from './parts.mjs';
import { arrow, stand, front } from './figures.mjs';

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
  const knee = [30, 76], S = stand(mix([32, 62.5], [40, 64], t), { lean: lerp(55, 86, t), toe: [12, TOE - 1], spread: [3, -1], effort: t > .5, legs: { j: knee, turn: 170 }, farLegs: { j: add(knee, [3, -1]) } });
  const at = mix([58, 74.6], [82, 74.6], t), s = add(S.c, [7, 5]);
  return floor + arrow(o, [62, 40], [84, 40]) + S.farLeg + S.body + patch(add(S.c, turned([9.5, 3], lerp(55, 86, t))), 2.8, 5.6, lerp(55, 86, t)) + S.nearLeg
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
export const CORE = {
  'hanging-leg-raise': A('Hanging leg raise', 'Legs hang', 'Legs level', (t, o) => hangRaise(t, o)),
  'hanging-knee-raise': A('Hanging knee raise', 'Legs hang', 'Knees at the chest', (t, o) => hangRaise(t, o, { knees: true })),
  'ab-wheel': A('Ab wheel rollout', 'Wheel under the shoulders', 'Body long', abWheel),
  'ghd-situp': A('GHD sit-up', 'Body below the hips', 'Sitting up', (t, o) => sitUp(t, o)),
  'decline-situp': A('Weighted decline sit-up', 'Back on the bench', 'Sitting up', (t, o) => sitUp(t, o, { decline: true })),
  pallof: A('Half-kneeling Pallof press', 'Hands at the chest', 'Arms straight ahead', pallof),
  vacuum: A('Stomach vacuum', 'Belly relaxed', 'Belly pulled in', vacuum),
  'lying-leg-raise': A('Lying leg raise', 'Legs on the floor', 'Legs straight up', lyingRaise),
};
