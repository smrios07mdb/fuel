#!/usr/bin/env node
// Writes the watch face's drawings of the ten readings from BODY_ICONS in page/today.js, so there is one drawing of each.
//   node apple/reading-icons.mjs        writes apple/FuelCore/Sources/FuelCore/Face/ReadingIcons.swift
// A test in test/today.test.mjs fails while the two differ. Run it after a change to one of the ten.
//
// Each element becomes a path of M, L, C, Q and Z with absolute numbers in the drawing's box of 32, and a role that says
// how each ground of a watch face paints it (`ReadingIcon` in FuelCore).
import { readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = path => fileURLToPath(new URL(path, import.meta.url));
export const OUT = here('FuelCore/Sources/FuelCore/Face/ReadingIcons.swift');

// The line round a shape, as the iPhone's list draws it (`--lw` of `.hicon` in page/today.css).
const LINE = 2.5;

const FILLS = {
  lime: 'lime', pink: 'pink', aqua: 'aqua', lilac: 'lilac', white: 'white', 'violet-tint': 'violetTint', 'pink-tint': 'pinkTint',
};

/** The page's own drawings, worked out as it works them out. */
function drawings() {
  const page = readFileSync(here('../page/today.js'), 'utf8');
  const take = (from, to) => {
    const start = page.indexOf(from), end = page.indexOf(to, start);
    if (start < 0 || end < 0) throw new Error(`page/today.js has no ${from}`);
    return page.slice(start, end);
  };
  const code = take('const TOR_BODY=', '\n/* a health number\'s drawing') + '\n' + take('const NUMS=', 'const NUMS_FIRST');
  const { BODY_ICONS, NUMS } = new Function(`${code};return{BODY_ICONS,NUMS}`)();
  // The ten readings: Body age has a row on Today and no part on the face.
  return Object.entries(NUMS).filter(([id]) => id !== 'age').map(([id, [, name]]) => ({ id, name, art: BODY_ICONS[name] }));
}

// ---------- geometry ----------

// A matrix [a b c d e f] takes (x, y) to (ax + cy + e, bx + dy + f).
const SAME = [1, 0, 0, 1, 0, 0];
const times = (m, n) => [
  m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
];
const move = (x, y) => [1, 0, 0, 1, x, y];
const turn = degrees => {
  const r = degrees * Math.PI / 180;
  return [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0];
};
const put = (m, [x, y]) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
const scaleOf = m => Math.hypot(m[0], m[1]);

function transform(text = '') {
  let m = SAME;
  for (const [, name, args] of text.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const v = args.trim().split(/[\s,]+/).map(Number);
    if (name === 'translate') m = times(m, move(v[0], v[1] || 0));
    else if (name === 'scale') m = times(m, [v[0], 0, 0, v[1] ?? v[0], 0, 0]);
    else if (name === 'rotate') m = times(m, times(move(v[1] || 0, v[2] || 0), times(turn(v[0]), move(-(v[1] || 0), -(v[2] || 0)))));
    else throw new Error(`unknown transform ${name}`);
  }
  return m;
}

/** An arc of a circle as cubic curves, each of a quarter turn at most. */
function arc([x1, y1], r, large, sweep, [x2, y2]) {
  const dx = (x2 - x1) / 2, dy = (y2 - y1) / 2, half = Math.hypot(dx, dy);
  r = Math.max(r, half);
  const away = Math.sqrt(Math.max(0, r * r - half * half)) * (large === sweep ? -1 : 1);
  const cx = x1 + dx - away * dy / half, cy = y1 + dy + away * dx / half;
  const from = Math.atan2(y1 - cy, x1 - cx);
  let by = Math.atan2(y2 - cy, x2 - cx) - from;
  if (sweep && by < 0) by += 2 * Math.PI;
  if (!sweep && by > 0) by -= 2 * Math.PI;
  const n = Math.max(1, Math.ceil(Math.abs(by) / (Math.PI / 2) - 1e-9)), step = by / n, k = 4 / 3 * Math.tan(step / 4);
  return Array.from({ length: n }, (_, i) => {
    const a = from + i * step, b = a + step;
    const at = t => [cx + r * Math.cos(t), cy + r * Math.sin(t)];
    const [p, q] = [at(a), at(b)];
    return ['C', [p[0] - k * r * Math.sin(a), p[1] + k * r * Math.cos(a)], [q[0] + k * r * Math.sin(b), q[1] - k * r * Math.cos(b)], q];
  });
}

/** A path's `d` as absolute M, L, C, Q and Z. */
function steps(d) {
  const words = d.match(/[a-z]|-?(?:\d+\.?\d*|\.\d+)/gi);
  const out = [];
  let i = 0, command, at = [0, 0], start = [0, 0], last = null;
  const number = () => Number(words[i++]);
  while (i < words.length) {
    if (/[a-z]/i.test(words[i])) command = words[i++];
    const name = command.toUpperCase(), from = command === name ? [0, 0] : at;
    const point = () => [number() + from[0], number() + from[1]];
    // S and T go on from the control point of the curve before.
    const mirrored = () => last ? [2 * at[0] - last[0], 2 * at[1] - last[1]] : at;
    let control = null;
    if (name === 'Z') {
      out.push(['Z']);
      at = start;
    } else if (name === 'M') {
      at = start = point();
      out.push(['M', at]);
      command = command === 'M' ? 'L' : 'l';
    } else if (name === 'L' || name === 'H' || name === 'V') {
      at = name === 'L' ? point() : name === 'H' ? [number() + from[0], at[1]] : [at[0], number() + from[1]];
      out.push(['L', at]);
    } else if (name === 'C' || name === 'S') {
      const one = name === 'C' ? point() : mirrored(), two = point(), end = point();
      out.push(['C', one, two, end]);
      [control, at] = [two, end];
    } else if (name === 'Q' || name === 'T') {
      const one = name === 'Q' ? point() : mirrored(), end = point();
      out.push(['Q', one, end]);
      [control, at] = [one, end];
    } else if (name === 'A') {
      const r = number();
      number();
      number();
      const large = number(), sweep = number(), end = point();
      out.push(...arc(at, r, large, sweep, end));
      at = end;
    } else throw new Error(`unknown path command ${command}`);
    last = control;
  }
  return out;
}

/** A circle, an ellipse or a rectangle with round corners as a path. */
function shape(tag, a) {
  const n = name => Number(a[name] || 0);
  if (tag === 'rect') {
    const [x, y, w, h, r] = [n('x'), n('y'), n('width'), n('height'), Math.min(n('rx'), n('width') / 2, n('height') / 2)];
    return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
      `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
  }
  const [cx, cy] = [n('cx'), n('cy')], [rx, ry] = tag === 'circle' ? [n('r'), n('r')] : [n('rx'), n('ry')];
  const k = 0.5522847498;
  return `M${cx + rx} ${cy}C${cx + rx} ${cy + k * ry} ${cx + k * rx} ${cy + ry} ${cx} ${cy + ry}` +
    `C${cx - k * rx} ${cy + ry} ${cx - rx} ${cy + k * ry} ${cx - rx} ${cy}` +
    `C${cx - rx} ${cy - k * ry} ${cx - k * rx} ${cy - ry} ${cx} ${cy - ry}` +
    `C${cx + k * rx} ${cy - ry} ${cx + rx} ${cy - k * ry} ${cx + rx} ${cy}Z`;
}

/** The corners of a path, for telling what lies on a shape. */
function flat(path) {
  const points = [];
  let at;
  for (const [name, ...to] of path) {
    if (name === 'Z') continue;
    if (name === 'M' || name === 'L') points.push(at = to[0]);
    else {
      const all = [at, ...to];
      for (let i = 1; i <= 8; i++) {
        let row = all;
        while (row.length > 1) row = row.slice(1).map((p, j) => [row[j][0] + (p[0] - row[j][0]) * i / 8, row[j][1] + (p[1] - row[j][1]) * i / 8]);
        points.push(row[0]);
      }
      at = to[to.length - 1];
    }
  }
  return points;
}

function inside([x, y], ring) {
  let is = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, ay] = ring[i], [bx, by] = ring[j];
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) is = !is;
  }
  return is;
}

// ---------- the drawing ----------

/** The elements of a drawing, each with its attributes, its style and the transform it is under. */
function elements(art) {
  const found = [], under = [SAME];
  for (const [, close, tag, text] of art.matchAll(/<(\/?)(\w+)((?:\s+[\w-]+="[^"]*")*)\s*\/?>/g)) {
    if (close) {
      if (tag === 'g') under.pop();
      continue;
    }
    const a = Object.fromEntries([...text.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));
    const m = times(under[under.length - 1], transform(a.transform));
    if (tag === 'g') under.push(m);
    else {
      const style = Object.fromEntries((a.style || '').split(';').filter(Boolean).map(s => s.split(/:(.*)/s).slice(0, 2)));
      found.push({ tag, a, style, m });
    }
  }
  return found;
}

const colour = value => /var\(--([\w-]+)\)/.exec(value || '')?.[1];

/** A stroke's width in the box of 32, however the page writes it. */
function width({ a, style, m }) {
  const text = style['stroke-width'] || a['stroke-width'];
  if (!text) return LINE;
  const value = String(text).replace(/var\(--lw,\s*2\)/g, LINE).replace(/px/g, '').replace(/calc/g, '');
  if (!/^[\d.()*+\s-]+$/.test(value)) throw new Error(`a width that is not a sum: ${text}`);
  return new Function(`return ${value}`)() * scaleOf(m);
}

export function pieces(art) {
  const all = elements(art), out = [], fills = [];
  all.forEach((element, index) => {
    const { tag, a, style, m } = element;
    const local = steps(tag === 'path' ? a.d : shape(tag, a));
    const path = local.map(([name, ...points]) => [name, ...points.map(p => put(m, p))]);
    const fill = colour(style.fill);
    const stroke = colour(style.stroke) || (a.class === 'k' ? 'ink' : null);
    let role;
    if (fill === 'ink') role = '.dot';
    else if (fill) {
      if (!FILLS[fill]) throw new Error(`no colour for ${fill}`);
      role = `.${stroke ? 'shape' : 'flat'}(.${FILLS[fill]})`;
      fills.push(flat(path));
    } else if (stroke !== 'ink') {
      if (!FILLS[stroke]) throw new Error(`no colour for ${stroke}`);
      role = `.paint(.${FILLS[stroke]})`;
    } else if (all[index + 1]?.a.d === a.d && a.d) {
      role = '.under'; // the ink round the coloured line that comes next
    } else {
      // On a shape when all of it lies on one drawn before it: a face, a fold, a clock's hands.
      role = flat(path).every(p => fills.some(ring => inside(p, ring))) ? '.detail' : '.line';
    }
    out.push({ role, width: width(element), path });
  });
  return out;
}

const round = n => String(Math.round(n * 100) / 100);
const written = path => path.map(([name, ...points]) => name + points.map(p => p.map(round).join(' ')).join(' ')).join('');

export function swift() {
  const rows = drawings().map(({ id, name, art }) => {
    const lines = pieces(art).map(p => `            Piece(${p.role}, ${round(p.width)}, "${written(p.path)}"),`);
    return `        // ${name}\n        "${id}": [\n${lines.join('\n')}\n        ],`;
  });
  return `// Made by apple/reading-icons.mjs from BODY_ICONS in page/today.js. Do not edit: a test compares the two.

extension ReadingIcon {
    static let drawings: [String: [Piece]] = [
${rows.join('\n')}
    ]
}
`;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) writeFileSync(OUT, swift());
