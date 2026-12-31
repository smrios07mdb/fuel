// Tor in the few ways he stands, sits, lies and hangs. A drawing in poses-*.mjs takes one, then adds arms and gear.
// Each gives back the parts in drawing order and the places an arm or a muscle can start from.
import { TOE, WHITE, add, turned, around, far, stroke, box, leg, foot, torHere, patch, pad, floor, way } from './parts.mjs';

export const arrow = (o, ...a) => o && o.path === false ? '' : way(...a);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* Standing, from the side, facing right. lean tips him forward around the hip. rise: his middle from the hip.
   look: where the face sits on him. */
export function stand(hip, { lean = 0, effort = false, toe = [hip[0] + 1, TOE], toeFar, spread = [7, -2], legs = {}, farLegs = {}, r = 14, rise = [1, -11], look = [2.5, 0] } = {}) {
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
export function lie({ tilt = 0, effort = false, y = 63, floorFeet = true } = {}) {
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
export const shifted = art => floor + `<g transform="translate(9 0)">${art}</g>`;

/* Lying face down on a bench that rises to the right, feet on the floor behind him. on(along, off) is a place
   `along` the bench from its low end and `off` above it. */
export function prone({ rise = 30, effort = false } = {}) {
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
export function seat({ x = 38, y = 60, lean = 0, effort = false, back = false, knee, toe, legs = {}, r = 14 } = {}) {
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
export function front(c = [50, 40], { effort = false, feet = [c[0] - 7, c[0] + 7], look = [0, 0], rx = 14, ry = 14, turn = 0 } = {}) {
  const one = (s, i) => leg([c[0] + s * 5, c[1] + 12], [feet[i] - 2, TOE], { l: 13.4, side: s, turn: s * 8 });
  return {
    c, sh: s => add(c, turned([s * 13, 2], turn)),
    legs: one(-1, 0) + one(1, 1),
    body: torHere(c, { rx, ry, turn, at: look, faceTurn: turn, effort }),
  };
}
/* From the front, seated on a seat. back: a backrest behind him. */
export function frontSeat(c = [50, 54], { effort = false, back = false, look = [0, 0], rx = 14, ry = 14 } = {}) {
  const one = s => { const f = [c[0] + s * 9 - 2, TOE]; return stroke([[c[0] + s * 5, c[1] + 13], f]) + foot(f, s * 8); };
  return {
    c, sh: s => [c[0] + s * 13, c[1] + 2],
    seat: (back ? box(c[0] - 12, c[1] - 24, 24, 40, 5, WHITE) : '') + stroke([[c[0], c[1] + 19], [c[0], 79]]) + box(c[0] - 11, c[1] + 14, 22, 5, 2.5, WHITE),
    legs: one(-1) + one(1),
    body: torHere(c, { rx, ry, at: look, effort }),
  };
}
export { far, floor };
