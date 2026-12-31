// Arms: curls, and the triceps moves done seated or bent over.
// Each drawing takes t: 0 is the start of a rep, 1 is its end.
import { add, lerp, far, polar, stroke, sweat, arm, fist, dbEnd, dbSide, ezEnd, benchFlat, pad, floor } from './parts.mjs';
import { arrow, stand, lie, shifted, prone, seat } from './figures.mjs';

// what the hand holds. A dumbbell held palm-up is seen from its end. In a hammer grip it is seen from its side, across the forearm.
const held = (gear, hand, deg) => gear === 'ez' ? ezEnd(hand) : gear === 'hammer' ? dbSide(hand, -deg, 5.5) : dbEnd(hand);

/* A standing curl, from the side. The elbow stays at his side and the forearm swings up. alternate: one arm at a time. */
function curl(t, o, { gear = 'db', reverse = false, alternate = false } = {}) {
  const S = stand([36, 51.7], { effort: t > .5 }), c = S.c;
  const one = (k, d, near) => { const s = add(c, [11 + d[0], 6 + d[1]]), e = add(s, [0, 10.5]), deg = lerp(8, 140, k), hand = polar(e, 10.5, deg); return held(gear, hand, deg) + arm(s, hand, { j: e, mark: near, fibre: near ? (reverse ? 'lower' : 'upper') : undefined }); };
  return floor + arrow(o, [68, 72], [70, 44], [78, 60]) + S.farLeg + (alternate ? one(1 - t, [5, -1.5], false) : '') + S.body + S.nearLeg + one(t, [0, 0], true) + (t > .5 ? sweat(66, 22) : '');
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
  const S = stand([32, 50], { lean: 68, effort: t > .5 }), c = S.c, s = add(c, [7, 6]), e = add(c, [-5, 8.5]), deg = lerp(8, -84, t), hand = polar(e, 11, deg), rest = [66, 60.5];
  return floor + benchFlat(52, 62, 40) + arrow(o, [30, 74], [12, 62], [16, 76]) + S.farLeg + arm(add(c, [9, 4]), rest, { l: far(add(c, [9, 4]), rest) / 2 + .1 })
    + S.body + S.nearLeg + dbEnd(hand) + arm(s, hand, { j: e, mark: true, fibre: 'upper' }) + (t > .5 ? sweat(78, 30) : '');
}

const C = (name, muscle, draw, start = 'Arm straight', end = 'Hand at the shoulder') => ({ name, muscle, start, end, draw });
export const ARMS = {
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
