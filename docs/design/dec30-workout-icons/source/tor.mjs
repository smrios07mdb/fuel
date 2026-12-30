// Round two: Tor doing each workout, in a 32 by 32 box. A: plain props. B: props from biology.
// Tor's outline and the Candy finish are those of docs/three-cells.md, in lime.
const INK = '#14102B', WHITE = '#FFFFFF', VIOLET = '#5B2EFF', SUN = '#FFC736', PINK = '#FF9BDD', AQUA = '#3DDBCB', LIME = '#D2FA3C';
export const GROUNDS = { sun: '#FFC736', lilac: '#B5A1FF', aqua: '#3DDBCB', pink: '#FF9BDD' };

const BODY = 'M' + Array.from({ length: 72 }, (_, i) => {
  const t = 2 * Math.PI * i / 72, r = 26.2 + 1.1 * Math.sin(3 * t + .6) + .6 * Math.sin(5 * t + 1.2);
  return (28 + r * Math.cos(t)).toFixed(2) + ' ' + (28 + r * Math.sin(t)).toFixed(2);
}).join('L') + 'Z';

const n = v => +v.toFixed(2);
const line = (d, w = 2, colour = INK, more = '') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const shape = (tag, fill, w = 2) => `<${tag} fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, fill, w = 1.6) => shape(`circle cx="${x}" cy="${y}" r="${r}"`, fill, w);
const oval = (x, y, rx, ry, fill, turn = 0, w = 1.6) => shape(`ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${turn ? ` transform="rotate(${turn} ${x} ${y})"` : ''}`, fill, w);
const box = (x, y, w, h, r, fill, turn = 0, sw = 1.8) => shape(`rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"${turn ? ` transform="rotate(${turn} ${x + w / 2} ${y + h / 2})"` : ''}`, fill, sw);
const fist = (x, y, r = 2) => dot(x, y, r, LIME);
const foot = (x, y, turn = 0) => oval(x, y, 2.5, 1.7, LIME, turn);
// an arm or a leg: an ink line that ends in a fist or a foot
const arm = (d, r) => { const [x, y] = d.trim().split(/[ ,LQ]+/).slice(-2).map(Number); return line(d) + fist(x, y, r); };
const leg = (d, turn) => { const [x, y] = d.trim().split(/[ ,LQ]+/).slice(-2).map(Number); return line(d) + foot(x, y + .6, turn); };
// a DNA ladder along a line: two ink rails with white rungs between
const ladder = (d, w = 4.6, inner = WHITE) => line(d, w) + `<path d="${d}" fill="none" stroke="${inner}" stroke-width="${n(w - 2.4)}" stroke-dasharray="1.700 1.500"/>`;
const bolt = (x, y, k = 1, fill = SUN) => `<g transform="translate(${x} ${y}) scale(${k})">${shape('path d="M1.500-4.500l-3.500 5h2.500l-1 4 4-5.500h-2.500z"', fill, 1.4)}</g>`;
const mito = (x, y, rx, ry, turn = 0) => `<g transform="rotate(${turn} ${x} ${y})">${oval(x, y, rx, ry, PINK, 0, 1.8)}${line(`M${n(x - rx * .55)} ${y}l${n(rx * .27)}-1.300 ${n(rx * .27)} 2.600 ${n(rx * .27)}-2.600 ${n(rx * .27)} 1.300`, 1.1)}</g>`;
const cell = (x, y, r, fill = PINK) => dot(x, y, r, fill, 1.8) + `<circle cx="${n(x + r * .25)}" cy="${n(y - r * .2)}" r="${n(r * .42)}" fill="${VIOLET}"/>`;
const virus = (x, y, r) => Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4; return line(`M${n(x + r * Math.cos(a))} ${n(y + r * Math.sin(a))}L${n(x + (r + 1.7) * Math.cos(a))} ${n(y + (r + 1.7) * Math.sin(a))}`, 1.5); }).join('') + dot(x, y, r, VIOLET, 1.6);

let made = 0;
/* Tor: the body in Candy, two eyes and a smile. r: half his width. turn: degrees. eyes: open, happy or shut. look: eyes moved sideways */
function tor(x, y, r = 7, { turn = 0, eyes = 'open', look = 0, flex = false, mouth = true } = {}) {
  const k = r / 26.2, id = 't' + (made++);
  const candy = `<defs><linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="36" y2="56"><stop offset="0" stop-color="#E3FF79"/><stop offset=".3" stop-color="#D2FA3C"/><stop offset="1" stop-color="#B2EC1C"/></linearGradient><clipPath id="${id}c"><path d="${BODY}"/></clipPath></defs>`
    + `<g clip-path="url(#${id}c)"><rect x="-10" y="-10" width="76" height="80" fill="url(#${id}g)"/><ellipse cx="31" cy="60" rx="32" ry="12" fill="#76C506" opacity=".45"/><ellipse cx="21" cy="8.6" rx="13.500" ry="5.200" transform="rotate(-17 21 8.6)" fill="#fff" opacity=".6"/><path d="${BODY}" fill="none" stroke="#fff" stroke-width="2.400" opacity=".3"/></g>`;
  const arms = flex ? `<path d="M5.500 36c-8 0-11-8-7.500-15M50.500 36c8 0 11-8 7.500-15" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
    + [-2.5, 58.5].map(cx => `<circle cx="${cx}" cy="19" r="5.500" fill="${LIME}" stroke="${INK}" stroke-width="1.600" vector-effect="non-scaling-stroke"/>`).join('') : '';
  const body = `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${n(k)}) translate(-28 -28)">${arms}${candy}<path d="${BODY}" fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></g>`;
  const e = r * .34, ey = -r * .2, er = Math.max(1, r * .16);
  const eye = cx => eyes === 'open' ? `<circle cx="${n(cx)}" cy="${n(ey)}" r="${n(er)}" fill="${INK}"/>`
    : line(eyes === 'happy' ? `M${n(cx - er * 1.2)} ${n(ey + .5)}q${n(er * 1.2)}-${n(er * 1.7)} ${n(er * 2.4)} 0` : `M${n(cx - er * 1.2)} ${n(ey - .3)}q${n(er * 1.2)} ${n(er * 1.6)} ${n(er * 2.4)} 0`, 1.3);
  const face = `<g transform="translate(${x} ${y}) rotate(${turn}) translate(${look} 0)">${eye(-e)}${eye(e)}${mouth ? line(`M${n(-r * .27)} ${n(r * .22)}q${n(r * .27)} ${n(r * .3)} ${n(r * .54)} 0`, 1.3) : ''}</g>`;
  return body + face;
}

const sweat = (x, y) => shape(`path d="M${x} ${y}q-1.600 2.300 0 3.300 1.600-1 0-3.300z"`, WHITE, 1.2);
const ticks = d => line(d, 1.6);

/* each: key, name, ground, and what is drawn in A and in B */
const draw = {
  rope: b => {
    const rope = 'M5 17.500C2.500 33.500 29.500 33.500 27 17.500';
    return (b ? ladder(rope) : line(rope, 2.2)) + arm('M10.500 13.500L5 17') + arm('M21.500 13.500L27 17') + leg('M13.500 19.500L13 23') + leg('M18.500 19.500L19 23') + tor(16, 13, 7, { eyes: 'happy' });
  },
  weights: b => {
    const plates = b ? mito(5, 7, 2.8, 5.2) + mito(27, 7, 2.8, 5.2) : box(3.2, 2.5, 3.8, 9, 1.7, WHITE) + box(25, 2.5, 3.8, 9, 1.7, WHITE);
    return line('M3 7h26', 2.6) + plates + arm('M10.500 17L10 7.500') + arm('M21.500 17L22 7.500') + leg('M13 26L12.500 28.300') + leg('M19 26L19.500 28.300') + tor(16, 19.500, 7.300);
  },
  run: b => (b ? ladder('M1 29.800h30', 4.2) : line('M3 30h26', 2, INK, 'stroke-dasharray="0.100 4.300"')) + ticks('M2.500 6h5M1.500 10h3.500')
    + arm('M11 12L6 15.500') + leg('M14 19L8.500 23L4.500 21.500', -30) + leg('M19.500 19.500L23.500 22L24.500 26', 10) + tor(17, 13, 7, { turn: 10, look: 1 }) + arm('M22 15L27 11.500'),
  walk: b => (b ? '' : line('M3 30.500h26', 2, INK, 'stroke-dasharray="0.100 4.300"'))
    + (b ? arm('M7 13.500L3.500 16.500') + leg('M11.500 19L9 26') + leg('M15.500 19L18 26') + tor(13, 12.500, 7, { look: 1 }) + line('M22 15.500L25.500 22', 1.3) + arm('M18.500 14.500L22 15.500')
        + oval(26, 25.500, 4, 2.800, PINK, -8, 1.8) + `<circle cx="25" cy="25" r=".7" fill="${INK}"/><circle cx="27.600" cy="24.700" r=".7" fill="${INK}"/>` + line('M3 30.500h26', 2, INK, 'stroke-dasharray="0.100 4.300"')
      : arm('M9.500 13.500L6 17.500') + leg('M14 19L11 26.500') + leg('M18 19L21.500 26.500') + tor(16, 12.500, 7, { look: 1 }) + arm('M22.500 13.500L26 10.500')),
  bike: b => {
    const wheel = x => b ? cell(x, 24, 5.2, WHITE) : dot(x, 24, 5.2, WHITE, 2) + `<circle cx="${x}" cy="24" r="1.100" fill="${INK}"/>`;
    return wheel(8) + wheel(24) + line('M8 24L13.500 17.500H21L24 24M13.500 17.500L16.500 24L21 17.500M24 24L22 13.500') + leg('M14.500 16L16.500 22.500') + tor(14.500, 10, 6.5, { turn: 8, look: 1 }) + arm('M19.500 12L22.500 13.500');
  },
  swim: b => (b ? line('M9 14.500q-1.500-3-3 0t-3 0t-2.500-.500', 2) : leg('M9 16L4.500 14', -20) + ticks('M2.500 9.500l1.500 1.500M6 7.500l.500 2'))
    + tor(15.500, 14.500, 7, { turn: -6, look: 1 }) + arm('M20 9.500Q25.500 3.500 28.500 11')
    + shape('path d="M-2 20.500q2.700-3 5.400 0t5.400 0t5.400 0t5.400 0t5.400 0t5.400 0t5.400 0V34H-2z"', WHITE) + ticks('M4 26.500q2-1.500 4 0M14 26.500q2-1.500 4 0M24 26.500q2-1.500 4 0')
    + (b ? dot(26.500, 3.500, 1.2, WHITE, 1.2) + dot(30, 6.500, .9, WHITE, 1.2) : ''),
  row: b => tor(16, 12, 7)
    + shape('path d="M3.500 19.500h25q-1.500 8-8 8h-9q-6.500 0-8-8z"', b ? PINK : WHITE) + (b ? line('M8.500 23.500l2.500-1.700 2.500 1.700 2.500-1.700 2.500 1.700 2.500-1.700 2.500 1.700', 1.2) : '')
    + line('M10 16L3.500 28.500') + line('M22 16L28.500 28.500') + oval(3, 28.500, 1.9, 3, WHITE, 28) + oval(29, 28.500, 1.9, 3, WHITE, -28) + fist(9.500, 16.500) + fist(22.500, 16.500),
  elliptical: b => (b ? ladder('M4.500 25.500a11.500 4.500 0 1 0 23 0a11.500 4.500 0 1 0 -23 0', 4.2) : line('M4.500 25.500a11.500 4.500 0 1 0 23 0a11.500 4.500 0 1 0 -23 0', 1.8, INK, 'stroke-dasharray="2.200 2.400"'))
    + line('M6.500 9L11 24.500M25.500 11.500L21 21.500', 2.2) + line('M10 11.500L7 10.500M22 12.500L25 13') + line('M14 17.500L12 23.500M18 17.500L20.500 20.500')
    + box(8.300, 23.200, 6.400, 2.600, 1.300, WHITE) + box(17.800, 20.200, 6.400, 2.600, 1.300, WHITE) + tor(16, 11.500, 6.500) + fist(7, 10.500) + fist(25, 13),
  stairs: b => (b ? line('M3 30q6-1 8.500-5.500t7-5.500 7-5 5-6', 2) + [[2, 26.5, PINK], [9, 21.5, AQUA], [16, 16.5, PINK], [23, 11.5, AQUA]].map(([x, y, c]) => box(x, y, 7.5, 3.2, 1.6, c)).join('')
      : shape('path d="M2 30.500V26.500h7v-5h7v-5h7v-5h7.500v19z"', WHITE))
    + arm('M5.500 12L3 15.500') + leg('M9 17L6 23.500') + leg('M12.500 17L13.500 19') + tor(11, 11, 6.5, { look: 1 }) + arm('M16.500 11.500L20 8.500'),
  hiit: b => (b ? bolt(3.700, 17, .95) + bolt(28.300, 17, .95) : ticks('M2 14.500h2.500M2.500 18.500l2-.500M27.500 14.500H30M27.500 18l2 .500'))
    + arm('M10.500 12L5 6') + arm('M21.500 12L27 6') + leg('M12.500 20.500L8 26.500', -25) + leg('M19.500 20.500L24 26.500', 25) + tor(16, 14.500, 7, { eyes: 'happy' }) + (b ? '' : ticks('M16 2v2.500')) + (b ? bolt(16, 3.600, .6) : ''),
  core: b => (b ? box(2, 27, 28, 3.6, 1.8, PINK) + ticks('M7.500 27.300l-1 3M12.500 27.300l-1 3M17.500 27.300l-1 3M22.500 27.300l-1 3M27 27.300l-1 3') : box(2, 27.200, 28, 3.200, 1.600, WHITE))
    + leg('M15 17.500L5 24.500', 20) + arm('M18 19L17.500 24.800') + arm('M23.500 19L24.500 24.800') + tor(20.500, 13.500, 6.500, { look: 1 }) + sweat(28.500, 4.500),
  yoga: b => (b ? `<circle cx="16" cy="14.500" r="13" fill="none" stroke="${WHITE}" stroke-width="2.200" stroke-linecap="round" stroke-dasharray="0.100 4.540"/>` : line('M4 29.500h24', 2))
    + arm('M10 15L5 19.500') + arm('M22 15L27 19.500') + leg('M12 20.500Q16 26.500 23.500 23.500') + leg('M20 20.500Q16 26.500 8.500 23.500') + tor(16, 13.500, 7, { eyes: 'shut' }),
  boxing: b => {
    const glove = (x, y, turn) => `<g transform="rotate(${turn} ${x} ${y})">${box(x - 1.7, y + 2.6, 3.4, 2.6, .8, VIOLET, 0, 1.4)}${dot(x - 2.6, y + .4, 1.6, PINK, 1.6)}${dot(x, y, 3.4, PINK, 1.8)}</g>`;
    return (b ? virus(27.200, 7, 2.5) + ticks('M23 10l-1.500 1M26 12.500l-.500 1.500') : ticks('M28.500 9l1.500-1.500M30 13.500h1.500M28.500 18l1.500 1.500'))
      + leg('M10 23.500L9 27.500') + leg('M15 23.500L16.500 27.500') + line('M7 15L5 12') + line('M19 16L21 14.500') + tor(12.500, 17, 7.300, { look: 1 }) + glove(5.500, 10.500, -20) + glove(b ? 22.500 : 24, b ? 13.500 : 14, 60);
  },
  tennis: b => line('M22.500 12.500L24 9.500', 2.6) + oval(25.800, 5.500, 3.800, 4.800, WHITE, 28, 1.8) + `<g transform="rotate(28 25.800 5.500)">${line('M25.800 1.200v8.600M22.500 5.500h6.600M24 2v7M27.600 2v7M22.800 3.700h6M22.800 7.300h6', .8)}</g>`
    + (b ? cell(6.500, 5.500, 2.900, SUN) : dot(6.500, 5.500, 2.600, SUN)) + arm('M7 18L3.500 21') + leg('M10.500 25L10 28') + leg('M16 25L16.500 28') + tor(13, 18.500, 7.300, { look: 1 }) + arm('M19.500 15.500L22.500 12.500'),
  soccer: b => line('M2 30.500h28', 2, INK, 'stroke-dasharray="0.100 4.300"') + arm('M6.500 11.500L3 8.500') + arm('M19 11L23.500 8.500') + leg('M11 19L9.500 26') + leg('M15.500 18.500L21 22', -25) + tor(12.500, 12.500, 7, { turn: -8, look: 1 })
    + (b ? cell(26.300, 24.500, 4, PINK) : dot(26.300, 24.500, 4, WHITE, 1.8) + shape('path d="M26.300 22.800l1.620 1.170-.620 1.910h-2l-.620-1.910z"', INK, .8) + line('M26.300 22.800v-2.300M27.920 23.970l2.180-.710M27.300 25.880l1.350 1.860M25.300 25.880l-1.350 1.860M24.680 23.970l-2.180-.710', 1)),
  hike: b => (b ? line('M17 29.500h2.500l3-15.500 3.500 12.500 2-6.500 1.500 9.500h1.500', 4.6) + line('M17 29.500h2.500l3-15.500 3.500 12.500 2-6.500 1.500 9.500h1.500', 2, WHITE)
      : line('M23.500 10V4') + shape('path d="M23.500 4h4.500l-1.500 1.700 1.500 1.800h-4.500z"', VIOLET, 1.4) + shape('path d="M15.500 30L23.500 10l8 20z"', WHITE) + ticks('M21.400 15.500l2.100 1.600 2.100-1.600'))
    + box(2, 13.500, 4.500, 7.500, 1.800, VIOLET) + leg('M8 24L6.500 27.500') + leg('M13 24L14.500 27.500') + tor(10.500, 17.500, 7, { look: 1 }) + arm('M16.500 18.500L19 16'),
  general: b => (b ? line('M1.500 28.500h7.500l2.500-3.500 4.500 6 2.500-3.500 2 1h10', 2) : ticks('M11.500 4.500l-1-2.500M16 4V1.500M20.500 4.500l1-2.500'))
    + tor(16, b ? 14.500 : 17.500, 8.300, { flex: true, eyes: 'happy' }),
};
const NAMES = [['rope', 'Jump rope', 'sun'], ['weights', 'Weights', 'lilac'], ['run', 'Run', 'sun'], ['walk', 'Walk', 'aqua'], ['bike', 'Bike', 'aqua'], ['swim', 'Swim', 'aqua'],
  ['row', 'Rowing', 'aqua'], ['elliptical', 'Elliptical', 'sun'], ['stairs', 'Stairs', 'sun'], ['hiit', 'HIIT', 'sun'], ['core', 'Core', 'lilac'], ['yoga', 'Yoga or stretching', 'pink'],
  ['boxing', 'Boxing', 'lilac'], ['tennis', 'Tennis or padel', 'pink'], ['soccer', 'Soccer', 'pink'], ['hike', 'Hike', 'aqua'], ['general', 'Any other workout', 'pink']];
export const iconsOf = version => NAMES.map(([key, name, ground]) => [key, name, ground, draw[key](version === 'B')]);

export const tile = ([, , ground, art], size) => {
  const side = Math.round(size * 44 / 32), r = Math.round(side * 14 / 44), edge = Math.max(2, Math.round(side * 2 / 44));
  return `<span class="tile" style="width:${side}px;height:${side}px;border-radius:${r}px;border-width:${edge}px;background:${GROUNDS[ground]}"><svg viewBox="0 0 32 32" width="${size}" height="${size}">${art}</svg></span>`;
};
