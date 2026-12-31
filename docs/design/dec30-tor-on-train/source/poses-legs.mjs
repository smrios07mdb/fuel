// Legs, hips and calves. Each drawing takes t: 0 is the start of a rep, 1 is its end.
import { TOE, WHITE, add, mix, lerp, far, polar, turned, stroke, box, dot, mito, sweat, arm, leg, foot, fist, patch, dbEnd, dbSide, benchFlat, block, band, post, torHere, straight, floor } from './parts.mjs';
import { arrow, stand, seat, front } from './figures.mjs';

const thigh = { mark: true, fibre: 'upper' };
// two dumbbells that hang at his sides, seen from the side
const hanging = (S, len = 19) => { const A = straight(S.at(3, 5), len, 0); return dbSide(A.hand, 0, 5.5) + A.art; };

/* A back squat, from the side. The bar lies on top of his upper back and is seen from its end. It stays over the middle
   of his feet all the way: the hips go back and the body tips forward under it. t 1: thighs level. */
const MID_FOOT = 50, BAR_ON = [-4, -13.5], HIP_FROM = [3, -11];
export function squatBar(t) {
  const lean = lerp(0, 30, t), bar = [MID_FOOT, lerp(27.2, 44.3, t)], c = add(bar, turned(BAR_ON, lean), -1);
  return { lean, bar, hip: add(c, turned(HIP_FROM, lean), -1), toe: [MID_FOOT - 2, TOE] }; // the foot is drawn 2 ahead of its toe point
}
function squat(t, o) {
  const { lean, bar, hip, toe } = squatBar(t), S = stand(hip, { lean, toe, rise: HIP_FROM, look: mix([3.5, 0], [-2.2, -4], t), effort: t > .5, legs: thigh });
  // the near plate is drawn behind him, as on the bench, so it does not hide his face
  return floor + arrow(o, [16, 28], [16, 46]) + S.farLeg + mito(+bar[0].toFixed(2), +(bar[1] - 1.5).toFixed(2), 6.5, 8.5) + S.body + S.nearLeg
    + arm(S.at(-12, -7), bar, { l: 4.4, side: -1, hand: false }) + fist(bar)
    + (t > .5 ? sweat(S.c[0] + 19, S.c[1] - 12) : '');
}
/* A goblet squat, from the side: one dumbbell held at the chest. */
function goblet(t, o) {
  const S = stand(mix([47, 51.7], [38, 66], t), { lean: lerp(0, 12, t), toe: [48, TOE], look: [2.5, lerp(0, -4, t)], effort: t > .5, legs: thigh }), hand = S.at(15.5, 4);
  return floor + arrow(o, [14, 28], [14, 48]) + S.farLeg + S.body + S.nearLeg + dbEnd(hand, 6.4) + arm(S.at(7, 11), hand, { l: 5.4 }) + (t > .5 ? sweat(S.c[0] + 17, S.c[1] - 16) : '');
}
// the lever of a belt squat machine: a strap from his hips to an arm that carries the plate
const lever = hip => { const end = add(hip, [2, 19]), pivot = [91, 71]; return stroke([pivot, end], 2.8) + stroke([hip, end], 1.6) + mito(+mix(pivot, end, .5)[0].toFixed(2), +(mix(pivot, end, .5)[1] - 5).toFixed(2), 3, 6.5); };
/* A belt squat, from the side: he stands on a platform, the load hangs from a belt at his hips, his hands hold a post. */
function beltSquat(t, o) {
  const S = stand(mix([46, 43.7], [38, 57.5], t), { lean: lerp(2, 12, t), toe: [47, 70.5], effort: t > .5, legs: thigh }), hand = [74, 38];
  return floor + block(24, 72, 46) + post(74, 32, 72) + arrow(o, [10, 24], [10, 44]) + S.farLeg + lever(S.hip) + S.body + S.nearLeg
    + arm(S.at(6, 3), hand, { l: 13, side: 1 }) + (t > .5 ? sweat(60, 20) : '');
}
/* A lunge or a split squat, from the side, with two dumbbells. rear: the back foot is on a bench the whole rep.
   step: the foot that moves, 'back' or 'forward'. */
function lunge(t, o, { rear = false, step = 'back' } = {}) {
  const lead = rear ? [58, TOE] : step === 'back' ? [50, TOE] : mix([40, TOE], [64, TOE], t);
  const back = rear ? [21, 58.5] : step === 'back' ? mix([44, TOE], [20, TOE - 1], t) : [34, TOE - t];
  const hip = rear ? mix([42, 49], [40, 62], t) : step === 'back' ? mix([47, 51.7], [37, 61.5], t) : mix([37, 51.7], [48, 61.5], t);
  const S = stand(hip, { lean: 6, toe: lead, toeFar: back, spread: [-2, 0], effort: t > .5, legs: { ...thigh, l: rear ? 16.6 : 13.5 }, farLegs: { l: 13.5, turn: rear ? 105 : 55 * t } });
  return floor + (rear ? benchFlat(4, 61, 24, [10, 24]) : '') + arrow(o, ...(step === 'forward' && !rear ? [[66, 30], [84, 46]] : [[84, 30], [70, 48]]))
    + S.farLeg + S.body + S.nearLeg + hanging(S, 17) + (t > .5 ? sweat(S.c[0] + 17, S.c[1] - 14) : '');
}
/* A curtsy lunge, from the front: one leg steps behind and across the other. */
function curtsy(t, o) {
  const F = front([50, lerp(40, 49.5, t)], { effort: t > .5, feet: [44, lerp(57, 27, t)] }), c = F.c;
  const one = s => { const A = straight([c[0] + s * 13.5, c[1] + 1], 19, s * 5); return dbEnd(A.hand) + A.art; };
  return floor + arrow(o, [78, 70], [58, 72], [68, 62]) + F.legs + F.body + patch([c[0] - 9.5, c[1] + 8.5], 3.8, 3.2, -30) + one(-1) + one(1) + (t > .5 ? sweat(78, 30) : '');
}
/* A step-up, from the side: one foot on a box, and he stands up on it. */
function stepUp(t, o) {
  const S = stand(mix([42, 49], [60, 35.6], t), { lean: lerp(16, 0, t), toe: [61, 62.5], toeFar: mix([32, TOE], [57, 62.5], t), spread: [-2, 0], effort: t < .5, legs: { mark: true } });
  return floor + block(52, 64, 34) + arrow(o, [16, 50], [26, 26]) + S.farLeg + S.body + patch(S.at(-8.5, 8), 3.8, 3.2, -30) + S.nearLeg + hanging(S, 15) + (t < .5 ? sweat(70, 24) : '');
}
/* A pistol squat, from the side: all the way down on one leg, the other held out in front. */
function pistol(t, o) {
  const S = stand(mix([43, 51.7], [34, 66], t), { lean: lerp(0, 26, t), toe: [44, TOE], toeFar: mix([50, 75], [70, 65], t), spread: [3, -1], effort: t > .5, legs: thigh, farLegs: { l: 13.6, turn: -30 * t } });
  const A = straight(S.at(7, 3), 17, lerp(40, 86, t));
  return floor + arrow(o, [12, 28], [12, 48]) + S.farLeg + S.body + S.nearLeg + A.art + (t > .5 ? sweat(60, 34) : '');
}
/* A sissy squat or a reverse Nordic, from the side. The knees go forward and he leans back in one line from knee to head.
   kneeling: his shins lie on the floor, as in a reverse Nordic. */
function leanBack(t, o, { kneeling = false } = {}) {
  const knee = kneeling ? [54, 75.5] : mix([42, 65], [58, 69.5], t), hip = polar(knee, 13.5, lerp(180, kneeling ? 226 : 232, t));
  const S = stand(hip, { lean: lerp(0, kneeling ? -44 : -38, t), toe: kneeling ? [28, TOE - .5] : [40, TOE - .5], effort: t > .5, spread: [3, -1],
    legs: { ...thigh, j: knee, turn: kneeling ? 180 : -24 * t }, farLegs: { j: add(knee, [3, -1]) } });
  return floor + arrow(o, [80, 30], [70, 52], [82, 44]) + S.farLeg + S.body + S.nearLeg + fist(S.at(7, 5)) + (t > .5 ? sweat(S.c[0] + 20, S.c[1] - 10) : '');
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
  const S = stand(mix([44, 51.7], [37, 53.5], t), { lean: lerp(0, 72, t), toe: [45, TOE], effort: t > .5, legs: thigh }), s = add(S.c, [4, 4]), hand = add(s, [0, 19.5]);
  return floor + arrow(o, [80, 46], [80, 66]) + S.farLeg + S.body + S.nearLeg + dbEnd(hand) + arm(s, hand, { j: add(s, [.4, 9.7]) }) + (t > .5 ? sweat(78, 30) : '');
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
  const S = stand(hip, { toe: ankle, effort: t > .5, legs: calf, ...(how === 'one' ? { toeFar: add(hip, [-9, 20]), spread: [1, 0], farLegs: { turn: 70, l: 11.5, side: -1 } } : {}) });
  const gear = how === 'belt' ? block(24, top, 46) + post(74, 32, top) : how === 'one' ? block(40, top, 20) + post(80, 24) : '';
  const hold = how === 'belt' ? arm(S.at(6, 3), [74, 38], { l: 13, side: 1 }) : how === 'one' ? '' : hanging(S, 18);
  return floor + gear + arrow(o, [12, 40], [12, 24]) + S.farLeg + (how === 'belt' ? lever(S.hip) : how === 'one' ? arm(S.at(7, 2), [80, 34], { l: 14, side: 1 }) : '') + S.body + S.nearLeg
    + hold + (how === 'one' ? (() => { const A = straight(S.at(-4, 6), 18, -8); return dbEnd(A.hand) + A.art; })() : '') + (t > .5 ? sweat(64, 14) : '');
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
  const S = stand([47, 52.4], { toe: mix([36, TOE], [60, TOE], t), toeFar: mix([60, TOE], [36, TOE], t), spread: [0, 0], effort: true, legs: { l: 14 }, farLegs: { l: 14 } });
  const A = straight(S.at(3, 5), 19, 0, { fibre: 'lower' });
  return floor + arrow(o, [66, 18], [88, 18]) + S.farLeg + S.body + S.nearLeg + dbSide(A.hand, 0, 7) + A.art + sweat(20, 30);
}

const L = (name, muscle, start, end, draw) => ({ name, muscle, start, end, draw });
export const LEGS = {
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
