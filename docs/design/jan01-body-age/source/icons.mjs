// The icons of the Body age page, each in a 32 by 32 box. Drawings only: nothing here is built.
// The hand is set A of docs/design/jan01-health-icons (pull request 350): a 2 point ink line, flat fills, the app's
// colours, no lime and no sun, since those two say "takes years" and "adds years" in the chips beside them.
// OLD are that set's drawings, copied here so these pictures can be drawn before it merges. NEW are this task's.
const f = c => `style="fill:var(--${c})" class="k"`;
const L = 'fill="none" class="k"';
const DOT = 'style="fill:var(--ink)"';
const ZED = '<path d="M24 2.500h4.500L24 7.500h4.500" fill="none" class="k" style="stroke-width:1.8"/>';
/** Lines drawn as a tube: the ink first, then the colour on top, so that where two meet they join. */
const tubes = (paths, c, w = 2.6, edge = 1.8) => paths.map(d => `<path d="${d}" fill="none" class="k" style="stroke-width:${w + 2 * edge}"/>`).join('')
  + paths.map(d => `<path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');

const OLD = {
  hrv: `<path d="M11 11L4 3.500M11 11L2.500 12.500M11 11l2-8.500M11 11l-4.500 8M11 11l8.500-4.500" ${L}/><path d="M14 14.500q6.500 3.500 8 9.500l-4 4.500M22 24l6 2.500M22 24l1.500 5" ${L}/><circle cx="11" cy="11" r="5.800" ${f('lilac')}/><circle cx="11" cy="11" r="2" ${DOT}/>`,
  resting: `<rect x="9.500" y="2" width="5" height="10" rx="1.500" transform="rotate(-8 12 7)" ${f('white')}/><path d="M17.500 11V7.500a3.750 3.750 0 0 1 7.500 0V9" ${L} style="stroke-width:6"/><path d="M17.500 11V7.500a3.750 3.750 0 0 1 7.500 0V9" fill="none" style="stroke:var(--white)" stroke-width="2.400" stroke-linecap="round"/><path d="M16 29.500C8 25 5 20 5 15.500c0-4 3-6.500 6-6.500 2 0 3.800 1 5 2.500 1.200-1.500 3-2.500 5-2.500 3 0 6 2.500 6 6.500 0 4.500-3 9.500-11 14z" ${f('pink')}/><path d="M12.500 14.500q5 3.500 4.500 10" ${L}/>`,
  breathing: `<path d="M13.500 10C8.500 10.500 4 16 4 23c0 3 1.500 5 4.500 5 3.500 0 5-2 5-5z" ${f('aqua')}/><path d="M18.500 10c5 .500 9.500 6 9.500 13 0 3-1.500 5-4.500 5-3.500 0-5-2-5-5z" ${f('aqua')}/><path d="M16 3v8.500M16 11.500l-2.500 3.500M16 11.500l2.500 3.500" ${L} style="stroke-width:2.600"/>`,
  onTime: `<circle cx="16" cy="16" r="12.500" ${f('white')}/><path d="M16 3.500v4M16 24.500v4M3.500 16h4M24.500 16h4M7.200 7.200L10 10M22 22l2.800 2.800M24.800 7.200L22 10M10 22l-2.800 2.800" ${L} style="stroke-width:1.600"/><circle cx="16" cy="16" r="8.300" ${f('violet-tint')}/><path d="M16 16v-5M16 16l3.800 2.500" ${L}/>`,
  steps: `<path d="M10.500 21.500l11-11" ${L} style="stroke-width:8.600;stroke-linecap:butt"/><circle cx="6.800" cy="21.200" r="3.800" ${f('white')}/><circle cx="10.800" cy="25.200" r="3.800" ${f('white')}/><circle cx="21.200" cy="6.800" r="3.800" ${f('white')}/><circle cx="25.200" cy="10.800" r="3.800" ${f('white')}/><path d="M8.500 23.500l15-15" fill="none" style="stroke:var(--white)" stroke-width="4.600" stroke-linecap="round"/>`,
  burn: `<g transform="rotate(-20 16 16)"><rect x="2.500" y="8.500" width="27" height="15" rx="7.500" ${f('pink')}/><path d="M9 9.500v7M14 22.500v-7M19 9.500v7M24 22.500v-7" ${L}/></g>`,
  asleep: `<path d="M20.500 20.500l5 7.500-4 2-4.500-8" ${f('white')}/><path d="M3.500 17c-2-3.500 0-8 4-9 1.500-3 6.500-4 9.500-2 3.500-1.500 8 .500 8.500 4 3 1.500 3.500 6 1 8.500-1 2.500-4 3.500-6.500 2.500-2 2-6 2-8 .500-3.500 1-7.500-1-8.500-4.500z" ${f('violet-tint')}/><path d="M10 12q3-1.500 5 1M17.500 9.500q0 3.500 3.500 4.500M8.500 17.500q3.500 1.500 6-1M19 18q2.500 1 4.500-1" ${L} style="stroke-width:1.800"/>${ZED}`,
  vo2max: `<g transform="rotate(-18 15 18)"><ellipse cx="15" cy="18" rx="12.500" ry="9.500" ${f('pink')}/><ellipse cx="15" cy="18" rx="6" ry="3.800" ${f('pink-tint')}/></g><circle cx="25.500" cy="5.500" r="2.700" ${f('white')}/><circle cx="29" cy="12" r="1.800" ${f('white')}/>`,
};

const ring = (r, n, turn = 0) => Array.from({ length: n }, (_, i) => { const t = turn + 2 * Math.PI * i / n; return [16 + r * Math.cos(t), 16 + r * Math.sin(t)]; });
const NEW = {
  // Small vessels: one trunk that parts in two, and each of those in two again.
  easy: tubes(['M16 29.500V20', 'M16 20L8.500 13.500', 'M16 20l7.500-6.500', 'M8.500 13.500L4 6.500', 'M8.500 13.500L12 4.500', 'M23.500 13.500L20 4.500', 'M23.500 13.500L28 6.500'], 'pink', 2.8),
  // Lactate: three carbons in a zigzag, with its three oxygens.
  hard: `<path d="M6 20.500l8-7 8 7M14 13.500V5M22 20.500l6.500-5" ${L}/><path d="M20.600 21.700l2.600 6.300M23.400 20.500l2.600 6.300" ${L} style="stroke-width:1.600"/><circle cx="6" cy="20.500" r="3.800" ${f('aqua')}/><circle cx="14" cy="13.500" r="3.800" ${f('aqua')}/><circle cx="22" cy="20.500" r="3.800" ${f('aqua')}/><circle cx="14" cy="5" r="3" ${f('white')}/><circle cx="28" cy="15.500" r="3" ${f('white')}/><circle cx="24.700" cy="27.800" r="3" ${f('white')}/>`,
  // A sarcomere, the unit that shortens when a muscle pulls: two end lines, thin threads from each, thick ones between.
  lifting: `<path d="M8.500 8.500H4M8.500 16H4M8.500 23.500H4M23.500 8.500H28M23.500 16H28M23.500 23.500H28" ${L}/><rect x="7.500" y="9.800" width="17" height="4.900" rx="2.400" ${f('lilac')}/><rect x="7.500" y="17.300" width="17" height="4.900" rx="2.400" ${f('lilac')}/><path d="M4 4.500v23M28 4.500v23" ${L} style="stroke-width:3"/>`,
  // A muscle cut across: bundles of fibres inside one sheath.
  lean: `<circle cx="16" cy="16" r="13" ${f('white')}/>${[[16, 16], ...ring(7.7, 6, Math.PI / 6)].map(([x, y]) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="3.350" class="k" style="fill:var(--pink);stroke-width:1.600"/>`).join('')}`,
};

// The slim DNA twist of docs/body.md, for Body age's own row and page. `caps` is the colour of its four ends.
export const dna = (caps = 'white') => `<path d="M11.500 6h9M13.500 10.500h5M13.500 21.500h5M11.500 26h9" ${L} style="stroke-width:1.800"/>${tubes(['M10 4.500C10 11.500 22 12 22 16S10 20.500 10 27.500', 'M22 4.500C22 11.500 10 12 10 16S22 20.500 22 27.500'], 'lilac', 1.9, 1.5)}${[[10, 3.200], [22, 3.200], [10, 28.800], [22, 28.800]].map(([x, y]) => `<rect x="${x - 2.6}" y="${y - 1.7}" width="5.200" height="3.400" rx="1.500" class="k" style="fill:var(--${caps});stroke-width:1.600"/>`).join('')}`;

export const ART = { ...OLD, ...NEW, age: dna() };
// [id, name on the page, what the drawing is, why it fits, new in this task]
export const ICONS = [
  ['vo2max', 'VO2 max', 'A red blood cell', 'It carries the oxygen the number measures', false],
  ['onTime', 'Sleep on time', 'The body clock', 'A ring of clock genes keeps the hour the body expects sleep', false],
  ['lifting', 'Lifting', 'A sarcomere', 'The unit inside a muscle that shortens when it pulls', true],
  ['resting', 'Resting heart rate', 'The heart', 'The muscle the number counts', false],
  ['asleep', 'Hours asleep', 'The brain, asleep', 'Sleep is the brain’s work', false],
  ['steps', 'Steps', 'A leg bone', 'The thigh bone carries every step', false],
  ['easy', 'Easy cardio', 'Small blood vessels', 'Easy cardio grows the fine vessels that feed a muscle', true],
  ['hard', 'Hard cardio', 'Lactate', 'Hard efforts make it, and training teaches the body to clear it', true],
  ['lean', 'Lean mass', 'A muscle cut across', 'Bundles of fibres in one sheath: most lean mass is muscle', true],
  ['hrv', 'Heart rate variability', 'A nerve cell', 'The vagus nerve slows the heart between beats', false],
  ['age', 'Body age', 'A slim DNA twist', 'The icon docs/body.md gave Body age', true],
];

export const LINE = '.k{stroke:var(--ink);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}';
/** A drawing in its pale pink square. size is the square's side. */
export const tile = (id, size = 36) => `<span class="hi tile" aria-hidden="true" style="width:${size}px;height:${size}px;border-radius:${size * .325}px"><svg viewBox="0 0 32 32" width="${size * .725}" height="${size * .725}">${ART[id]}</svg></span>`;
export const ICON_CSS = `${LINE}.hi{flex:none;display:inline-flex;align-items:center;justify-content:center}.hi.tile{border:2px solid var(--ink);background:var(--pink-tint)}`;
export const COLOURS = '--ink:#14102B;--white:#FFFFFF;--violet:#5B2EFF;--pink:#FF9BDD;--lilac:#B5A1FF;--aqua:#3DDBCB;--violet-tint:#E4DAFF;--pink-tint:#FFE4F5;--muted:#4A4563;--lime:#C6F432;--sun:#FFC736';
