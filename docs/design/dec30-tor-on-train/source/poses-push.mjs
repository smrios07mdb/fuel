// Pressing and raising: chest, shoulders, and the triceps moves done lying or overhead.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
import { TOE, add, mix, lerp, far, polar, turned, stroke, box, mito, sweat, arm, leg, foot, fist, patch, dbEnd, dbSide, plate, ezEnd, barFront, benchFlat, block, band, bandOver, post, torHere, straight, floor } from './parts.mjs';
import { arrow, lie, shifted, stand, front, frontSeat } from './figures.mjs';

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
  return floor + (incline ? box(37, 22, 26, 46, 6, '#FFFFFF') : '') + stroke([[50, 68], [50, 79]]) + box(40, 62, 20, 6, 3, '#FFFFFF')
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
export function inclineRaise(t) {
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
  return floor + stroke([[26, 52], [26, 79]]) + stroke([[62, 70], [62, 79]]) + `<g transform="rotate(30 60 67)">${box(8, 64, 54, 6, 3, '#FFFFFF')}</g>`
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
export const PUSH = {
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
export { stand, fist };
