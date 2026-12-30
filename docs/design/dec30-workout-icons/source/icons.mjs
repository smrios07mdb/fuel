// The workout icons, drawn in a 32 by 32 box. class "k" is the 2px ink outline of the page (.bi .k).
const W = 'style="fill:var(--white)" class="k"';
const V = 'style="fill:var(--violet)" class="k"';
const S = 'style="fill:var(--sun)" class="k"';
const P = 'style="fill:var(--pink)" class="k"';
const L = 'fill="none" class="k"';
const THICK = 'fill="none" style="stroke:var(--ink)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"';

export const GROUNDS = { sun: '#FFC736', lilac: '#B5A1FF', aqua: '#3DDBCB', pink: '#FF9BDD' };

export const ICONS = [
  ['rope', 'Jump rope', 'sun',
    `<path d="M8.500 13C3 33.500 29 33.500 23.500 13" ${L}/><rect x="6" y="2.500" width="5" height="11" rx="2.500" transform="rotate(-12 8.500 8)" ${V}/><rect x="21" y="2.500" width="5" height="11" rx="2.500" transform="rotate(12 23.500 8)" ${V}/>`],
  ['weights', 'Weights', 'lilac',
    `<g transform="rotate(-24 16 16)"><path d="M3 16h26" ${THICK}/><rect x="6.500" y="7.500" width="5.500" height="17" rx="2.500" ${W}/><rect x="20" y="7.500" width="5.500" height="17" rx="2.500" ${W}/></g>`],
  ['run', 'Run', 'sun',
    `<g transform="rotate(-10 16 18)"><path d="M5 21v-9.500q2.500 3 5.500 1.500L14 9.500l8.500 6.500q3.500 1.500 5 2.500t1.500 2.500z" ${W}/><path d="M4 21h26v1.500a2.500 2.500 0 0 1-2.500 2.500h-21A2.500 2.500 0 0 1 4 22.500z" ${V}/><path d="M15.500 14.500l-2 2.500M19 17l-2 2.500" ${L}/></g><path d="M2.500 7.500h6M4 11.500h3" ${L}/>`],
  ['walk', 'Walk', 'aqua',
    `<path d="M16.500 12v8M16.500 20l-5.500 8.500M16.500 20l4 3.500 1 5M16.500 13.500l-5 4.500M16.500 13.500l4.500 4" ${THICK.replace('3.2', '2.6')}/><circle cx="17.500" cy="6.500" r="4" ${W}/>`],
  ['bike', 'Bike', 'aqua',
    `<circle cx="7.500" cy="21.500" r="5.500" ${W}/><circle cx="24.500" cy="21.500" r="5.500" ${W}/><path d="M7.500 21.500l5-9h8l-4.500 9zM12.500 12.500l3.500 9M24.500 21.500L20 8.500h3.500M10 9.500h5" ${L}/>`],
  ['swim', 'Swim', 'aqua',
    `<path d="M4 17l8.500-8 6 8" ${THICK.replace('3.2', '2.6')}/><circle cx="24" cy="13" r="4" ${W}/><path d="M2.500 22.500q3.400-3.400 6.750 0t6.750 0t6.750 0t6.750 0M2.500 28q3.400-3.400 6.750 0t6.750 0t6.750 0t6.750 0" ${L}/>`],
  ['row', 'Rowing', 'aqua',
    `<path d="M7 28L20.500 10.500M25 28L11.500 10.500" ${THICK}/><ellipse cx="23" cy="7" rx="3.300" ry="5.500" transform="rotate(38 23 7)" ${W}/><ellipse cx="9" cy="7" rx="3.300" ry="5.500" transform="rotate(-38 9 7)" ${W}/>`],
  ['elliptical', 'Elliptical', 'sun',
    `<path d="M4 28.500h24" ${L}/><path d="M9 21l17 3.500M19 28L21.500 6l-5-1.500" ${THICK.replace('3.2', '2.6')}/><circle cx="9" cy="21" r="6" ${W}/><circle cx="9" cy="21" r="1.500" style="fill:var(--ink)"/><rect x="18.500" y="20.500" width="9" height="4" rx="2" transform="rotate(12 23 22.500)" ${V}/>`],
  ['stairs', 'Stairs', 'sun',
    `<path d="M3 28.500v-5.500h6.500v-5.500H16v-5.500h6.500V6.500H29v22z" ${W}/><path d="M7 15V5M3.500 8.500L7 5l3.500 3.500" ${L}/>`],
  ['hiit', 'HIIT', 'sun',
    `<path d="M13 3h6M16 3v5M24.500 9.500l2-2" ${L}/><circle cx="16" cy="18" r="10.500" ${W}/><path d="M17.500 10.500l-5.500 8.500h3.500l-1.500 6.500 6-9h-3.500z" ${V}/>`],
  ['core', 'Core', 'lilac',
    `<path d="M3 27.500h26" ${L}/><path d="M20.500 14.500L4.500 25M20.500 15.500v11h6" ${THICK}/><circle cx="24.500" cy="9.500" r="4" ${W}/>`],
  ['yoga', 'Yoga or stretching', 'pink',
    `<path d="M16 26.500Q4.500 26 3 15.500q8.500 1 13 11zM16 26.500q11.500-.500 13-11-8.500 1-13 11z" ${W}/><path d="M16 26.500q-7.500-5-5-15 5 3 5 15zM16 26.500q7.500-5 5-15-5 3-5 15z" ${W}/><path d="M16 26.500q-5.500-10.500 0-22 5.500 11.500 0 22z" ${W}/>`],
  ['boxing', 'Boxing', 'lilac',
    `<path d="M11 10.500H9.500a3.750 3.750 0 0 0 0 7.500H11z" ${W}/><path d="M11 20V9.500A5.500 5.500 0 0 1 16.500 4h3A5.500 5.500 0 0 1 25 9.500V15q0 5-5 5z" ${W}/><rect x="10" y="20" width="12" height="7.500" rx="2" ${V}/><path d="M15 13h6" ${L}/>`],
  ['tennis', 'Tennis or padel', 'pink',
    `<g transform="rotate(-38 14 16)"><path d="M14 19.500v10.500" ${THICK}/><ellipse cx="14" cy="11" rx="7.500" ry="8.800" ${W}/><path d="M14 2.500v17M6.800 11h14.400M10.500 3.500v15M17.500 3.500v15M8 7h12M8 15h12" fill="none" style="stroke:var(--ink)" stroke-width="1.200"/></g><circle cx="25.500" cy="24" r="3.800" ${S}/>`],
  ['soccer', 'Soccer', 'pink',
    `<circle cx="16" cy="16" r="12.500" ${W}/><path d="M16 11.500l4.300 3.100-1.650 5.050h-5.300L11.700 14.600z" style="fill:var(--ink)" class="k"/><path d="M16 11.500V4M20.300 14.600l7-2.300M18.650 19.650l4.400 6M13.350 19.650l-4.400 6M11.700 14.600l-7-2.300" ${L}/>`],
  ['hike', 'Hike', 'aqua',
    `<circle cx="24.500" cy="7" r="3.500" ${S}/><path d="M2 27.500L12 8l6.500 11 3-4.500 8.500 13z" ${W}/><path d="M9 14l3 2.500 2.500-2.500" ${L}/>`],
  ['general', 'Any other workout', 'pink',
    `<circle cx="16" cy="16" r="12" ${W}/><path d="M2.500 16h7l3-6.500 4.500 13 3-6.500h9.500" ${L}/>`],
];

export const svg = (art, size) => `<svg viewBox="0 0 32 32" width="${size}" height="${size}">${art}</svg>`;
export const tile = ([, , ground, art], size) => {
  const box = Math.round(size * 44 / 32), r = Math.round(box * 14 / 44), line = Math.max(2, Math.round(box * 2 / 44));
  return `<span class="tile" style="width:${box}px;height:${box}px;border-radius:${r}px;border-width:${line}px;background:${GROUNDS[ground]}">${svg(art.replaceAll('class="k"', `class="k" stroke-width="2"`), size)}</span>`;
};
