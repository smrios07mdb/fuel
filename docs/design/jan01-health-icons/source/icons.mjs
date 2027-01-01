// The ten health icons, in two sets, drawn in a 32 by 32 box. Drawings only: nothing here is built.
// class "k" is the ink outline. Where a drawing is shown sets its width and colour (--lw, --ln).
// No lime and no sun: on this list those two say good and look again, in the chips.
const f = c => `style="fill:var(--${c})" class="k"`;
const L = 'fill="none" class="k"';
const DOT = 'style="fill:var(--ln,var(--ink))"';
const tube = (d, c, w = 3) => `<path d="${d}" fill="none" class="k" style="stroke-width:${w + 3.6}"/><path d="${d}" fill="none" style="stroke:var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const HEART = 'M16 28C6.500 21.500 4 16 4 12.500a6 6 0 0 1 12-2 6 6 0 0 1 12 2c0 3.500-2.500 9-12 15.500z';
const ZED = '<path d="M24 2.500h4.500L24 7.500h4.500" fill="none" class="k" style="stroke-width:1.8"/>';

// [id, name on the list, A: [what it is, why it fits, drawing], B: the same]
export const ICONS = [
  ['hrv', 'Heart rate variability',
    ['A nerve cell', 'The vagus nerve slows the heart between beats. More of its signal, more variability.',
      `<path d="M11 11L4 3.500M11 11L2.500 12.500M11 11l2-8.500M11 11l-4.500 8M11 11l8.500-4.500" ${L}/><path d="M14 14.500q6.500 3.500 8 9.500l-4 4.500M22 24l6 2.500M22 24l1.500 5" ${L}/><circle cx="11" cy="11" r="5.800" ${f('lilac')}/><circle cx="11" cy="11" r="2" ${DOT}/>`],
    ['A nerve cell, as a star', 'The same cell, drawn as one bold shape.',
      `<path d="M15 15q8 3 9 9.500" ${L}/><circle cx="24.500" cy="26.500" r="3" ${f('lilac')}/><path d="M12 2.500l2.500 5.500 6-2-2.500 5.500 5 3.500-6 1.500.500 6.500-5-4-5 4.500.500-6.500-6-1.500 5-3.500-2.500-6 6 2.500z" ${f('lilac')}/><circle cx="12" cy="12.500" r="2" ${DOT}/>`]],
  ['resting', 'Resting heart rate',
    ['The heart', 'The muscle the number counts, with its two great vessels.',
      `<rect x="9.500" y="2" width="5" height="10" rx="1.500" transform="rotate(-8 12 7)" ${f('white')}/><path d="M17.500 11V7.500a3.750 3.750 0 0 1 7.500 0V9" ${L} style="stroke-width:6"/><path d="M17.500 11V7.500a3.750 3.750 0 0 1 7.500 0V9" fill="none" style="stroke:var(--white)" stroke-width="2.400" stroke-linecap="round"/><path d="M16 29.500C8 25 5 20 5 15.500c0-4 3-6.500 6-6.500 2 0 3.800 1 5 2.500 1.200-1.500 3-2.500 5-2.500 3 0 6 2.500 6 6.500 0 4.500-3 9.500-11 14z" ${f('pink')}/><path d="M12.500 14.500q5 3.500 4.500 10" ${L}/>`],
    ['The heart and its pacemaker', 'A small knot of cells at the top starts every beat. The lines are the wiring that carries it.',
      `<path d="${HEART}" ${f('pink')}/><path d="M21.500 11.500L16 16.500v3.500M16 20l-3.500 3M16 20l3.500 3" ${L}/><circle cx="21.500" cy="11.500" r="2.800" ${f('violet')}/>`]],
  ['breathing', 'Breathing rate',
    ['The lungs', 'They fill and empty once for each breath counted.',
      `<path d="M13.500 10C8.500 10.500 4 16 4 23c0 3 1.500 5 4.500 5 3.500 0 5-2 5-5z" ${f('aqua')}/><path d="M18.500 10c5 .500 9.500 6 9.500 13 0 3-1.500 5-4.500 5-3.500 0-5-2-5-5z" ${f('aqua')}/><path d="M16 3v8.500M16 11.500l-2.500 3.500M16 11.500l2.500 3.500" ${L} style="stroke-width:2.600"/>`],
    ['Air sacs', 'The bunch of tiny sacs at the end of each airway, where air meets blood.',
      `<path d="M16 2.500v9" ${L} style="stroke-width:2.600"/><circle cx="9.500" cy="15.500" r="5" ${f('aqua')}/><circle cx="22.500" cy="15.500" r="5" ${f('aqua')}/><circle cx="11.500" cy="24" r="5" ${f('aqua')}/><circle cx="20.500" cy="24" r="5" ${f('aqua')}/><circle cx="16" cy="17.500" r="5" ${f('aqua')}/>`]],
  ['onTime', 'Sleep on time',
    ['The eye', 'Morning light through the eye sets the body clock each day.',
      `<path d="M2.500 17Q16 3.500 29.500 17 16 29.500 2.500 17z" ${f('white')}/><circle cx="16" cy="16.500" r="5.800" ${f('lilac')}/><circle cx="16" cy="16.500" r="2.200" ${DOT}/><path d="M6.500 8L4.500 5M16 5V2M25.500 8l2-3" ${L}/>`],
    ['The brain’s clock cells', 'A small bunch of cells sits on the crossing of the two eye nerves. It keeps the hour the body expects sleep.',
      `${tube('M8 11.500Q10 19 15 22', 'white', 2.6)}${tube('M24 11.500Q22 19 17 22', 'white', 2.6)}<circle cx="7" cy="7.500" r="5.200" ${f('white')}/><circle cx="25" cy="7.500" r="5.200" ${f('white')}/><circle cx="7.800" cy="8.300" r="2.100" ${DOT}/><circle cx="24.200" cy="8.300" r="2.100" ${DOT}/><circle cx="11.500" cy="25" r="4.400" ${f('lilac')}/><circle cx="20.500" cy="25" r="4.400" ${f('lilac')}/><circle cx="16" cy="20.500" r="4.400" ${f('pink')}/>`]],
  ['steps', 'Steps',
    ['A leg bone', 'The thigh bone carries every step.',
      `<path d="M10.500 21.500l11-11" ${L} style="stroke-width:8.600;stroke-linecap:butt"/><circle cx="6.800" cy="21.200" r="3.800" ${f('white')}/><circle cx="10.800" cy="25.200" r="3.800" ${f('white')}/><circle cx="21.200" cy="6.800" r="3.800" ${f('white')}/><circle cx="25.200" cy="10.800" r="3.800" ${f('white')}/><path d="M8.500 23.500l15-15" fill="none" style="stroke:var(--white)" stroke-width="4.600" stroke-linecap="round"/>`],
    ['A walking protein', 'Kinesin walks on two feet inside every cell, carrying a load.',
      `<path d="M16 15v3M16 18l-6 7.500M16 18l6 7.500" ${L} style="stroke-width:2.600"/><circle cx="16" cy="8.500" r="6.500" ${f('aqua')}/><ellipse cx="9" cy="26" rx="3.800" ry="2.300" ${f('lilac')}/><ellipse cx="23" cy="26" rx="3.800" ry="2.300" ${f('lilac')}/><path d="M2.500 30.200h27" fill="none" class="k" style="stroke-dasharray:.1 4.400"/>`]],
  ['burn', 'Burn from your watch',
    ['A mitochondrion', 'The part of each cell that burns fuel. Your burn is their work added up.',
      `<g transform="rotate(-20 16 16)"><rect x="2.500" y="8.500" width="27" height="15" rx="7.500" ${f('pink')}/><path d="M9 9.500v7M14 22.500v-7M19 9.500v7M24 22.500v-7" ${L}/></g>`],
    ['A mitochondrion, as a bean', 'The same part, bent, with its inner folds as one line.',
      `<path d="M5 22.500c-4-6 0-15 8-15 4 0 5 2.500 8 2.500 2.500 0 3.500-1.500 5.500-.500 4 2 3 9-1 13-5 5-16.500 6-20.500 0z" ${f('pink')}/><path d="M8.500 19l2.500-5.500 3 6 3-6 3 6 3-6 1.500 3" ${L}/>`]],
  ['asleep', 'Hours of sleep',
    ['The brain, asleep', 'Sleep is the brain at work: it is the brain that counts the hours.',
      `<path d="M20.500 20.500l5 7.500-4 2-4.500-8" ${f('white')}/><path d="M3.500 17c-2-3.500 0-8 4-9 1.500-3 6.500-4 9.500-2 3.500-1.500 8 .500 8.500 4 3 1.500 3.500 6 1 8.500-1 2.500-4 3.500-6.500 2.500-2 2-6 2-8 .500-3.500 1-7.500-1-8.500-4.500z" ${f('violet-tint')}/><path d="M10 12q3-1.500 5 1M17.500 9.500q0 3.500 3.500 4.500M8.500 17.500q3.500 1.500 6-1M19 18q2.500 1 4.500-1" ${L} style="stroke-width:1.800"/>`],
    ['The brain from above', 'Its two halves, with the waves of deep sleep.',
      `<ellipse cx="16" cy="17.500" rx="12.500" ry="10.500" ${f('violet-tint')}/><path d="M16 7v21" ${L}/><path d="M6.500 15q2.500-3 5 0t4.500 0M16 21q2.500-3 5 0t4.500 0M8 22q2 2 4.500 .500M20 13.500q2.500 1.500 4.500-.500" ${L} style="stroke-width:1.800"/>`]],
  ['weight', 'Weight',
    ['A muscle', 'Much of your weight is muscle, and muscle is what this app grows.',
      `<g transform="rotate(-32 16 16)"><rect x="-.500" y="13.500" width="7" height="5" rx="1.500" ${f('white')}/><rect x="25.500" y="13.500" width="7" height="5" rx="1.500" ${f('white')}/><path d="M4.500 16c2-10.500 21-10.500 23 0-2 10.500-21 10.500-23 0z" ${f('pink')}/><path d="M8 16h16M9 12.500q7-3 14 0M9 19.500q7 3 14 0" ${L} style="stroke-width:1.600"/></g>`],
    ['A fat cell', 'One big drop of stored energy, with the nucleus pushed to the rim.',
      `<circle cx="16" cy="16" r="12.500" ${f('lilac')}/><circle cx="14.500" cy="15" r="8.200" ${f('white')}/><ellipse cx="24.300" cy="21.500" rx="1.500" ry="2.600" transform="rotate(-38 24.300 21.500)" ${DOT}/>`]],
  ['wrist', 'Wrist temperature',
    ['Skin and its blood', 'The watch reads the skin. A loop of blood under it carries the body’s heat there.',
      `${tube('M3.500 25.500q4.200-6 8.400-1t8.400 0 8.200-2.500', 'violet', 2.8)}<path d="M2.500 17V10.500q3.400-3 6.750 0t6.750 0 6.750 0 6.750 0V17z" ${f('pink')}/><path d="M9.500 9.500L6.500 2M22.500 9.500l3-7.500" ${L}/>`],
    ['A sweat gland', 'The coil under the skin that cools it.',
      `<path d="M2.500 10.500h27" ${L} style="stroke-width:2.600"/><path d="M16 10.500V16c4 0 6.500 2.500 6.500 6S20 28.500 16 28.500 9.500 26 9.500 22.500s2.500-4 5-3.500 3 2.500 1.500 4" ${L} style="stroke-width:2.600"/><path d="M16 1.500c2 2.500 3 3.800 3 5.200a3 3 0 0 1-6 0c0-1.400 1-2.700 3-5.200z" ${f('aqua')}/>`]],
  ['vo2max', 'VO2 max',
    ['A red blood cell', 'It carries the oxygen. VO2 max is how much your body can use.',
      `<g transform="rotate(-18 15 18)"><ellipse cx="15" cy="18" rx="12.500" ry="9.500" ${f('pink')}/><ellipse cx="15" cy="18" rx="6" ry="3.800" ${f('pink-tint')}/></g><circle cx="25.500" cy="5.500" r="2.700" ${f('white')}/><circle cx="29" cy="12" r="1.800" ${f('white')}/>`],
    ['Haemoglobin', 'The four-part protein in blood that holds the oxygen.',
      `<circle cx="10.500" cy="10.500" r="7" ${f('pink')}/><circle cx="21.500" cy="10.500" r="7" ${f('pink')}/><circle cx="10.500" cy="21.500" r="7" ${f('pink')}/><circle cx="21.500" cy="21.500" r="7" ${f('pink')}/><circle cx="10.500" cy="10.500" r="2.300" ${f('white')} style="fill:var(--white);stroke-width:1.600"/><circle cx="21.500" cy="10.500" r="2.300" ${f('white')} style="fill:var(--white);stroke-width:1.600"/><circle cx="10.500" cy="21.500" r="2.300" ${f('white')} style="fill:var(--white);stroke-width:1.600"/><circle cx="21.500" cy="21.500" r="2.300" ${f('white')} style="fill:var(--white);stroke-width:1.600"/>`]],
];
// The asleep drawings get the z of the page's sleep drawing.
for (const ic of ICONS) if (ic[0] === 'asleep') { ic[2][2] += ZED; ic[3][2] += ZED; }

export const COLOURS = '--ink:#14102B;--white:#FFFFFF;--violet:#5B2EFF;--pink:#FF9BDD;--lilac:#B5A1FF;--aqua:#3DDBCB;--violet-tint:#E4DAFF;--pink-tint:#FFE4F5;--muted:#4A4563';
export const LINE = '.k{stroke:var(--ln,var(--ink));stroke-width:var(--lw,2);stroke-linecap:round;stroke-linejoin:round}';
/** Set A: in the 40 point square of the app's other rows. size is the square's side. */
export const tile = (art, size = 40) => `<span class="hi tile" aria-hidden="true" style="width:${size}px;height:${size}px;border-radius:${size * .325}px"><svg viewBox="0 0 32 32" width="${size * .725}" height="${size * .725}">${art}</svg></span>`;
/** Set B: loose on the card, with a bolder line. */
export const loose = (art, size = 32) => `<span class="hi loose" aria-hidden="true"><svg viewBox="0 0 32 32" width="${size}" height="${size}" style="--lw:2.4;overflow:visible">${art}</svg></span>`;
export const ICON_CSS = `${LINE}.hi{flex:none;display:inline-flex;align-items:center;justify-content:center}.hi.tile{border:2px solid var(--ink);background:var(--pink-tint)}`;
