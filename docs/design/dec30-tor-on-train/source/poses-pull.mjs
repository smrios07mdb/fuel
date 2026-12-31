// Pulling: the back, the rear of the shoulders and the lower back.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
import { TOE, WHITE, add, mix, lerp, far, polar, turned, stroke, box, dot, mito, sweat, arm, leg, foot, fist, patch, dbEnd, dbSide, benchFlat, pad, band, post, torHere, straight, floor } from './parts.mjs';
import { arrow, stand, prone, front, frontSeat } from './figures.mjs';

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
  const S = stand([24, 48], { lean: 72, effort: t > .5, toe: [22, TOE] });
  const c = S.c, s = add(c, [6, 6]), hand = mix([s[0] + 1, 72.5], [s[0] - 9, s[1] + 8], t), rest = [66, 60.5];
  return floor + benchFlat(56, 62, 38) + arrow(o, [14, 34], [14, 16])
    + S.farLeg + arm(add(c, [9, 4]), rest, { l: far(add(c, [9, 4]), rest) / 2 + .1 })
    + S.body + patch(add(c, [-6, -8.5]), 6, 2.7, -32) + S.nearLeg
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
  const S = stand([32, 51.7], { lean: -4, effort: t > .5 }), c = S.c, s = add(c, [8, -3]), anchor = [92, 33], hand = mix([c[0] + 29.5, c[1] - 5], [c[0] + 16, c[1] - 8], t);
  return floor + post(92, 8) + arrow(o, [78, 52], [58, 52]) + S.farLeg + S.body + patch(add(c, [-7.5, -9]), 3.8, 3, -38) + S.nearLeg
    + band([anchor, hand]) + arm(s, hand, { l: 10.9, side: -1, mark: true }) + (t > .5 ? sweat(60, 14) : '');
}
/* A straight-arm pulldown, from the side: a band from high up, and straight arms that swing down to the thighs. */
function straightArm(t, o) {
  const S = stand([34, 51.7], { lean: 14, effort: t > .5 }), c = S.c, A = straight(add(c, [8, 0]), 22, lerp(128, 24, t)), anchor = [93, 6];
  return floor + post(93, 4) + arrow(o, [80, 36], [62, 70], [80, 62]) + S.farLeg + S.body + patch(add(c, [-3, 6]), 2.8, 5.5, 14) + S.nearLeg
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
export const PULL = {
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
