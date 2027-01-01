// The numbers of docs/design/jan01-medium-color/README.md: how far each medium colour is from every colour it must not
// be taken for.   node docs/design/jan01-medium-color/source/colours.mjs
// Distance is in CIE Lab, as `apart` in apple/FuelCore/Sources/FuelCore/Face/CellLook.swift, where 30 is the floor for
// two colours with two meanings. Red-green eyes: Machado, Oliveira and Fernandes (2009), at full strength.
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const lab = c => { const x = (.4124 * c[0] + .3576 * c[1] + .1805 * c[2]) / .9505, y = .2126 * c[0] + .7152 * c[1] + .0722 * c[2], z = (.0193 * c[0] + .1192 * c[1] + .9505 * c[2]) / 1.089; const f = t => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116; return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]; };
const SIM = { none: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], deutan: [[.367322, .860646, -.227968], [.280085, .672501, .047413], [-.011820, .042940, .968881]], protan: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216], [-.003882, -.048116, 1.051998]] };
const seen = (h, kind = 'none') => { const c = hex(h).map(lin); return lab(SIM[kind].map(r => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])))); };
const apart = (a, b, kind) => Math.round(Math.hypot(...seen(a, kind).map((v, i) => v - seen(b, kind)[i])));
const lum = h => { const c = hex(h).map(lin); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return ((x + .05) / (y + .05)).toFixed(1); };

const INK = '#14102B', LIME = '#C6F432', BLUE = '#8FB1FF', RED = '#FF3B52';
const LOADS = { Grape: '#BC5CFF', Jade: '#00B894', 'Spring green': '#3EE06A', Sunny: '#FFD93D', Turquoise: '#22D3EE', lilac: '#B5A1FF' };
const PALES = { 'pale Grape': '#E8C8FF', 'pale Jade': '#A8E7DB', 'pale Spring green': '#BDF4CC', 'pale Sunny': '#FFF2BD', 'pale Turquoise': '#B4F0F9' };
const CARDS = { 'Night blue': '#141B4D', 'Soft light': '#F3EEFF', Sunshine: '#FFE680', Violet: '#5B2EFF' };
const OFF = { 'an old score': '#1B1638', 'no score, white': '#FFFFFF' };
// [name, colour, the good colour it is told from]
const MEDIUMS = [['Today: orange, Tor', '#FF8A1F', LIME], ['Today: orange, Sleep', '#FF8A1F', BLUE], ['1: pale lime, Tor', '#E3FA99', LIME], ['1: pale blue, Sleep', '#D2E0FF', BLUE],
  ['2: faded green, Tor', '#C9FD99', LIME], ['2: faded green, Sleep', '#C9FD99', BLUE], ['3: upper part, Tor', '#ECFBB9', LIME], ['3: upper part, Sleep', '#D9E4FF', BLUE]];
const nearest = (h, set) => Object.entries(set).map(([name, c]) => [apart(h, c), name]).sort((a, b) => a[0] - b[0])[0];
const say = ([d, name]) => `${d} (${name})`;
console.log('| Medium | Color | Number on it | From good | From red | Nearest Load color | Nearest pale Load | Nearest card | From an old score | From no score |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [name, h, good] of MEDIUMS) console.log(`| ${name} | \`${h}\` | ${contrast(h, INK)} to 1 | ${apart(h, good)} | ${apart(h, RED)} | ${say(nearest(h, LOADS))} | ${say(nearest(h, PALES))} | ${say(nearest(h, CARDS))} | ${apart(h, OFF['an old score'])} | ${apart(h, OFF['no score, white'])} |`);
console.log('\n| Medium | From good: no green cones | no red cones | From red: no green cones | no red cones |\n| --- | --- | --- | --- | --- |');
for (const [name, h, good] of MEDIUMS) console.log(`| ${name} | ${apart(h, good, 'deutan')} | ${apart(h, good, 'protan')} | ${apart(h, RED, 'deutan')} | ${apart(h, RED, 'protan')} |`);
console.log('\nEach card, for every medium colour:');
for (const [name, h] of MEDIUMS) console.log(`${name}: ${Object.entries(CARDS).map(([card, c]) => `${card} ${apart(h, c)}`).join(', ')}; on white ${apart(h, '#FFFFFF')}`);
console.log('\nEach Load colour and its pale, for every medium colour:');
for (const [name, h] of MEDIUMS) console.log(`${name}: ${Object.entries({ ...LOADS, ...PALES }).map(([n, c]) => `${n} ${apart(h, c)}`).join(', ')}`);
