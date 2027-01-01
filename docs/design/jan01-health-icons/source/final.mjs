// Round 3: two drawings for each health number, all in the square. Drawings only: nothing here is built.
// Each is drawn in a 32 by 32 box. class "k" is the ink outline; where a drawing is shown sets its width (--lw).
// No lime and no sun, also not in Tor: on this list those two say good and look again, in the chips.
const f = (c, w) => `style="fill:var(--${c})${w ? `;stroke-width:${w}` : ''}" class="k"`;
const L = 'fill="none" class="k"';
const DOT = 'style="fill:var(--ink)"';
const n = v => +v.toFixed(2);
const thin = w => `style="stroke-width:${w}"`;
/** A tube: an ink line with a colour inside. */
const tube = (d, c, w = 3, more = '') => `<path d="${d}" fill="none" class="k" style="stroke-width:calc(${w}px + 2 * var(--lw,2.5) * 1px)" ${more}/><path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const ZED = (x, y) => `<path d="M${x} ${y}h4.500l-4.500 5h4.500" ${L} ${thin(2)}/>`;
const HEART = 'M16 28C6.500 21.500 4 16 4 12.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3.500-2.500 9-12 15.500z';
const WAVE = x => `<path d="M${x} 1.800q-2.200 1.700 0 3.400t0 3.400" ${L} ${thin(2)}/>`;

/* Tor, as the workout drawings have him (`WORKOUT_ICONS` in page/today.js): a wobbly round cell with two eyes and a
   smile, and ink arms and legs that end in a fist or a foot. Here he is lilac, never lime, and never holds a number.
   r: half his width. eyes: open, happy or shut. look: moves the face sideways. mouth: false for none */
export const TOR = 'lilac';
const body = (x, y, r, fill) => `<path d="M${Array.from({ length: 48 }, (_, i) => { const t = 2 * Math.PI * i / 48, q = r * (1 + (1.1 * Math.sin(3 * t + .6) + .6 * Math.sin(5 * t + 1.2)) / 26.2); return n(x + q * Math.cos(t)) + ' ' + n(y + q * Math.sin(t)); }).join('L')}Z" ${f(fill)}/>`;
function tor(x, y, r, { eyes = 'open', look = 0, mouth = true, fill = TOR, turn = 0 } = {}) {
  const e = r * .36, ey = -r * .2, er = Math.max(1.1, r * .17);
  const eye = cx => eyes === 'open' ? `<circle cx="${n(cx)}" cy="${n(ey)}" r="${n(er)}" ${DOT}/>`
    : `<path d="M${n(cx - er * 1.3)} ${n(ey)}q${n(er * 1.3)} ${eyes === 'happy' ? '-' : ''}${n(er * 1.8)} ${n(er * 2.6)} 0" ${L} ${thin(1.6)}/>`;
  const smile = mouth ? `<path d="M${n(-r * .27)} ${n(r * .24)}q${n(r * .27)} ${n(r * .32)} ${n(r * .54)} 0" ${L} ${thin(1.6)}/>` : '';
  return `${body(x, y, r, fill)}<g transform="translate(${n(x + look)} ${y}) rotate(${turn})">${eye(-e)}${eye(e)}${smile}</g>`;
}
const end = d => d.trim().split(/[ ,LQ]+/).slice(-2).map(Number);
const arm = (d, fill = TOR) => { const [x, y] = end(d); return `<path d="${d}" ${L}/><circle cx="${x}" cy="${y}" r="2.200" ${f(fill, 1.8)}/>`; };
const leg = (d, turn = 0, fill = TOR) => { const [x, y] = end(d); return `<path d="${d}" ${L}/><ellipse cx="${x}" cy="${n(y + .5)}" rx="2.900" ry="1.900" transform="rotate(${turn} ${x} ${y})" ${f(fill, 1.8)}/>`; };

// [id, name on the list, option a: [what it is, why it fits, drawing, where it comes from], option b: the same]
// Option a is the one recommended.
export const FINAL = [
  ['hrv', 'Heart rate variability',
    ['A nerve cell, as a star', 'The vagus nerve slows the heart between beats. More of its signal, more variability.',
      `<path d="M16.500 16.500q7 2.500 8 8" ${L}/><circle cx="25" cy="26" r="3.300" ${f('lilac')}/><path d="M12.500 2l2.700 5.400 5.800-2.200-2.200 5.800 5.200 3.200-5.800 2 .800 6.300-5.500-3.500-5 4.500.500-6.700-6-1.300 4.800-3.800-2.800-5.900 6 2.200z" ${f('lilac')}/><circle cx="12.800" cy="12.800" r="2.300" ${DOT}/>`, 'B, kept'],
    ['A nerve cell and its wire', 'The same cell, with the beads of fat that speed its signal down the wire.',
      `<path d="M9.500 9.500L3 3.500M9.500 9.500L2 12M9.500 9.500l2-7.500M9.500 9.500l-4 7.500M9.500 9.500l8-5" ${L}/><path d="M12 12l17 17" ${L}/><circle cx="9.500" cy="9.500" r="5.600" ${f('lilac')}/><circle cx="9.500" cy="9.500" r="2" ${DOT}/>${[17.2, 22.4, 27.6].map(c => `<rect x="${n(c - 2.9)}" y="${n(c - 2.5)}" width="5.800" height="5" rx="2.300" transform="rotate(45 ${c} ${c})" ${f('white', 2)}/>`).join('')}`, 'A, redrawn'],
  ],
  ['resting', 'Resting heart rate',
    ['The heart', 'The muscle the number counts, with its two great vessels.',
      `<rect x="9" y="1.800" width="5.600" height="10" rx="1.800" transform="rotate(-8 12 7)" ${f('white')}/>${tube('M18 11.500V7.500a3.600 3.600 0 0 1 7.200 0V9.500', 'white', 2.6)}<path d="M16 30C8 25.500 4.500 20.500 4.500 15.500c0-4 3-7 6.300-7 2 0 4 1 5.200 2.700 1.200-1.700 3.200-2.700 5.200-2.700 3.300 0 6.300 3 6.300 7 0 5-3.500 10-11.500 14.500z" ${f('pink')}/><path d="M12 14.500q5.500 3.500 5 10" ${L}/>`, 'A, bolder'],
    ['The heart and its pacemaker', 'A small knot of cells at the top starts every beat. The ring is one beat leaving it.',
      `<path d="${HEART}" ${f('pink')}/><path d="M20.770 18.990A7 7 0 0 1 13.530 11.390" ${L} ${thin(2)}/><circle cx="20.500" cy="12" r="3.300" ${f('violet')}/>`, 'B, redrawn: its wiring read as a crack'],
  ],
  ['breathing', 'Breathing rate',
    ['The lungs', 'They fill and empty once for each breath counted.',
      `<path d="M13.200 10C8 10.500 3 16 3 23.500c0 3 1.800 5 5 5 3.500 0 5.200-2 5.200-5z" ${f('aqua')}/><path d="M18.800 10c5.200.500 10.200 6 10.200 13.500 0 3-1.800 5-5 5-3.500 0-5.200-2-5.200-5z" ${f('aqua')}/><path d="M16 2.500v9.500M16 12l-2.800 3.800M16 12l2.800 3.800" ${L} ${thin(3)}/>`, 'A, bolder'],
    ['Air sacs', 'The bunch of tiny sacs at the end of each airway, where air meets blood.',
      `<path d="M16 2v9.500" ${L} ${thin(3)}/><circle cx="9.300" cy="15.500" r="5.200" ${f('aqua')}/><circle cx="22.700" cy="15.500" r="5.200" ${f('aqua')}/><circle cx="11.300" cy="24.200" r="5.200" ${f('aqua')}/><circle cx="20.700" cy="24.200" r="5.200" ${f('aqua')}/><circle cx="16" cy="18" r="5.200" ${f('aqua')}/>`, 'B, kept'],
  ],
  ['onTime', 'Sleep on time',
    ['The eye, with the hour in it', 'Morning light through the eye sets the body clock each day.',
      `<path d="M1.800 17.500Q16 3.500 30.200 17.500 16 30.500 1.800 17.500z" ${f('white')}/><circle cx="16" cy="17" r="7" ${f('violet-tint')}/><path d="M16 17v-4.200M16 17l3 2" ${L} ${thin(2.2)}/><path d="M7 8L5 5M16 5.500V2.200M25 8l2-3" ${L}/>`, 'new'],
    ['A heavy eyelid', 'The eye closes when the body clock says so. A steady clock closes it at the same hour.',
      `<path d="M1.800 18Q14.500 3 27.200 18 14.500 33 1.800 18z" ${f('white')}/><circle cx="14.500" cy="20.800" r="3.500" ${DOT}/><path d="M1.800 18Q14.500 3 27.200 18 14.500 20.500 1.800 18z" ${f('lilac')}/><path d="M26.500 1.800a5.200 5.200 0 1 0 3.700 8.400 4.400 4.400 0 0 1-3.700-8.400z" ${f('white', 2)}/>`, 'new'],
  ],
  ['steps', 'Steps',
    ['Tor, walking', 'Tor takes the steps with you.',
      `${arm('M8 12.500L3.800 16.500')}${leg('M13 19.500L8 26.500', -18)}${leg('M19 19.500L23.500 26.500', 14)}${arm('M24 12.500L28.200 9.500')}${tor(16, 12, 8.6, { look: 1 })}`, 'new, Tor'],
    ['The sole of a foot', 'Every step lands on it.',
      `<path d="M9.500 24.500c-1.500-4 .800-6.500 .300-10-.600-4.300 2.500-7 6.700-6.500 4.200.500 6.300 3.800 5.300 8.300-.800 3.500-1.700 5.500-2.200 8.500-.600 3.500-2.500 5.200-5.200 5.200s-4.100-2-4.900-5.500z" ${f('pink')}/><circle cx="9.800" cy="5" r="2.900" ${f('pink', 2)}/><circle cx="15.800" cy="3.400" r="2.300" ${f('pink', 2)}/><circle cx="20.800" cy="4.300" r="2.100" ${f('pink', 2)}/><circle cx="24.700" cy="7.200" r="1.900" ${f('pink', 2)}/><circle cx="27" cy="11.200" r="1.700" ${f('pink', 2)}/>`, 'new'],
  ],
  ['burn', 'Burn from your watch',
    ['A mitochondrion, as a bean', 'The part of each cell that burns fuel. Your burn is their work added up.',
      `<path d="M4.500 23c-4-6.500 0-16 8.500-16 4 0 5 2.500 8 2.500 2.500 0 3.500-1.500 5.500-.500 4.500 2.200 3.500 9.500-1 13.800-5.200 5-17 6.500-21 .200z" ${f('pink')}/><path d="M8 19.500l2.700-6 3 6.500 3-6.500 3 6.500 3-6.500 1.800 3.300" ${L}/>`, 'B, kept'],
    ['A mitochondrion, at work', 'The same part cut open, with its folds and the heat it gives off.',
      `<g transform="rotate(-20 16 18)"><rect x="3" y="11.500" width="26" height="14.500" rx="7.250" ${f('pink')}/><path d="M9.500 12.500v6.500M14 25v-6.500M18.500 12.500v6.500M23 25v-6.500" ${L}/></g><path d="M4.500 4.500l2 2.800M10.500 2v3.300M2 10.200l3.200 1" ${L}/>`, 'A, bolder'],
  ],
  ['asleep', 'Hours of sleep',
    ['Tor, asleep', 'He dozes pale, as he does elsewhere in the app.',
      `<rect x="1.800" y="19" width="28.400" height="10.500" rx="5" ${f('white')}/>${tor(14.500, 15, 9.4, { eyes: 'shut', fill: 'violet-tint', turn: -6 })}${ZED(24.500, 2.500)}`, 'new, Tor'],
    ['The brain, asleep', 'Sleep is the brain at work: it is the brain that counts the hours.',
      `<path d="M19.500 21l5 7.500-4 2-4.500-8" ${f('white')}/><path d="M3 18c-2.200-3.700 0-8.500 4-9.500 1.500-3.200 6.500-4.200 9.500-2 3.500-1.500 8 .500 8.500 4.200 3 1.500 3.500 6.300 1 8.800-1 2.500-4 3.500-6.500 2.500-2 2.200-6 2.200-8 .700-3.500 1-7.500-1-8.500-4.700z" ${f('violet-tint')}/><path d="M9.500 13q3-1.500 5 1M17 10.500q0 3.500 3.500 4.500M8.500 18.500q3.500 1.500 6-1" ${L} ${thin(2)}/>${ZED(25, 1.800)}`, 'A, bolder'],
  ],
  ['weight', 'Weight',
    ['Tor on the scale', 'A scale with Tor on it is the number and nothing more: no verdict.',
      `<rect x="4.500" y="24.200" width="23" height="6" rx="2.600" ${f('white')}/><circle cx="16" cy="27.200" r="1.300" ${DOT}/>${arm('M8 13.500L5.200 17.800')}${arm('M24 13.500L26.800 17.800')}<ellipse cx="12.600" cy="22.200" rx="3" ry="1.900" ${f(TOR, 1.8)}/><ellipse cx="19.400" cy="22.200" rx="3" ry="1.900" ${f(TOR, 1.8)}/>${tor(16, 12, 8.800)}`, 'new, Tor'],
    ['A flexed arm', 'Much of your weight is muscle, and muscle is what this app grows.',
      `<path d="M29.500 28.500H11c-3 0-5-2-5-5V10h6.500v8.500c2-4 6.500-6 10.500-4.500 4 1.500 6.500 4.500 6.500 8z" ${f('pink')}/><circle cx="9.200" cy="7.400" r="5.300" ${f('pink')}/><path d="M17.500 20q3.500-3 7 0" ${L} ${thin(2)}/>`, 'A’s muscle, redrawn: it read as a leaf'],
  ],
  ['wrist', 'Wrist temperature',
    ['The wrist, with the watch on it', 'The watch reads the skin of the wrist. Blood carries the body’s heat there.',
      `${(() => {
        const parts = [['M10.800 14V8.500', 2.7], ['M14.500 14V5.300', 2.7], ['M18.200 14V5.800', 2.7], ['M21.800 14.500V9', 2.7], ['M9.500 19L5.300 15', 2.9], ['M11 13.500h10.500v6H11z', 5], ['M16.300 21V34', 6.5]];
        return parts.map(([d, w]) => `<path d="${d}" fill="none" class="k" style="stroke-width:${w + 5}"/>`).join('') + parts.map(([d, w]) => `<path d="${d}" style="fill:${d.endsWith('z') ? 'var(--pink)' : 'none'};stroke:var(--pink)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
      })()}<rect x="10" y="23.800" width="12.600" height="4.400" rx="1.600" ${f('white', 2)}/><rect x="13.300" y="22.600" width="6" height="6.800" rx="1.800" ${f('lilac', 2)}/>`, 'new'],
    ['Tor, warm', 'He stands by a thermometer and gives off heat. His cheeks are pink at any reading.',
      `${WAVE(8)}${WAVE(14.500)}${tube('M26.800 4.500V20', 'white', 2.4)}<circle cx="26.800" cy="22" r="3.400" ${f('pink', 2)}/>${tor(12, 19.800, 9)}<circle cx="6.600" cy="21.600" r="1.800" style="fill:var(--pink)"/><circle cx="17.400" cy="21.600" r="1.800" style="fill:var(--pink)"/>`, 'new, Tor'],
  ],
  ['vo2max', 'VO2 max',
    ['A red blood cell', 'It carries the oxygen. VO2 max is how much your body can use.',
      `<g transform="rotate(-18 14.500 18.500)"><ellipse cx="14.500" cy="18.500" rx="11.800" ry="9.200" ${f('pink')}/><ellipse cx="14.500" cy="18.500" rx="5.800" ry="3.700" ${f('pink-tint')}/></g><circle cx="26" cy="4.800" r="3" ${f('aqua', 2)}/><circle cx="29.500" cy="11.500" r="1.700" ${f('aqua', 2)}/>`, 'A, bolder'],
    ['Haemoglobin', 'The four-part protein in blood. Each part holds one oxygen.',
      `${[[10.3, 10.3], [21.7, 10.3], [10.3, 21.7], [21.7, 21.7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.200" ${f('pink')}/>`).join('')}${[[10.3, 10.3], [21.7, 10.3], [10.3, 21.7], [21.7, 21.7]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.600" ${f('aqua', 1.8)}/>`).join('')}`, 'B, kept'],
  ],
];

/** Tor twice, for the note on his colour: lilac as drawn here, and lime as the ATP cell and the workout drawings have him. */
export const TOR_SAMPLE = fill => `${leg('M13 20L12.500 25', 0, fill)}${leg('M19 20L19.500 25', 0, fill)}${arm('M7.800 14.500L4.800 18.500', fill)}${arm('M24.200 14.500L27.200 18.500', fill)}${tor(16, 13.500, 9, { fill })}`;

export const COLOURS = '--ink:#14102B;--white:#FFFFFF;--violet:#5B2EFF;--pink:#FF9BDD;--lilac:#B5A1FF;--aqua:#3DDBCB;--lime:#C6F432;--sun:#FFC83D;--violet-tint:#E4DAFF;--pink-tint:#FFE4F5;--muted:#4A4563';
/** The square of set A: pale pink with an ink edge. size is its side; the drawing fills 0.78 of it, with a line of 2.5 in its box of 32. */
export const square = (art, size = 36) => `<span class="hi tile" aria-hidden="true" style="width:${size}px;height:${size}px;border-radius:${n(size * .325)}px"><svg viewBox="0 0 32 32" width="${n(size * .78)}" height="${n(size * .78)}" style="--lw:${size < 30 ? 2.9 : 2.5}">${art}</svg></span>`;
export const SQUARE_CSS = `.hi .k{stroke:var(--ink);stroke-width:var(--lw,2.5);stroke-linecap:round;stroke-linejoin:round}.hi{flex:none;display:inline-flex;align-items:center;justify-content:center}.hi.tile{border:2px solid var(--ink);background:var(--pink-tint)}`;
