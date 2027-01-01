// The faces of docs/design/jan01-half-full-faces/README.md, made on the open page. draw.mjs loads this file into the
// app after ../../jan01-medium-color/source/medium.js, whose choice 3 (half full) is the ground for all of them.
// It is a drawing aid, not the build: the build tasks are in the README. Nothing here changes the app.
//
// FACES says which face each level has. 'now' is the face the app draws today.
//   sleepMid: 'A' the eyes red has today, 'B' softer ones with a flat lid and no lines under them
//   sleepBad: '1' heavy lids and two lines under each eye, '2' heavy lids, a yawn and a slipping cap
//   torMid:   '1' one arm up and one down, '2' one eye open and one half shut
//   dot:      what a medium day is in a month: 'half', 'middle', 'small', or 'now' for the dot medium.js draws
//   pale:     the pale part of a medium Sleep. The first drawings had #D9E4FF. line: a thin line where the color starts
var FACES = {};
const FACES_NOW = { sleepMid: 'now', sleepBad: 'now', torMid: 'now', dot: 'now', pale: '#C9D9FF', line: false };
function setFaces(f = {}) { setMedium(3); FACES = { ...FACES_NOW, ...f }; }
setFaces();
// The element that carries the faces' colours and the dot of a month
const inFaces = (html, more = '') => inChoice(3, html, (FACES.pale ? `--sleep-blue-pale:${FACES.pale};` : '') + more).replace('class="inchoice m3"', `class="inchoice m3 dot-${FACES.dot}"`);

/* ---------- Sleep's eyes ---------- */
const f2 = n => +n.toFixed(2);
const RING = p => `style="fill:var(--white);stroke:var(--${p.ink})" stroke-width="1.2"`;
const stroke = (d, p, w) => `<path d="${d}" fill="none" style="stroke:var(--${p.ink})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const bag = (x, y, p, wide = 2.6, w = 1) => stroke(`M${f2(x - wide)} ${f2(y)}q${wide} 2 ${f2(wide * 2)} 0`, p, w);
// A: open and tired, with a line under it. What a bad night has today
const eyeAwake = (x, y, p) => `<circle cx="${x}" cy="${y}" r="2.7" ${RING(p)}/><circle cx="${x}" cy="${y}" r="1.15" style="fill:var(--${p.ink})"/>` + bag(x, y + 4.2, p);
// B: three quarters open under a flat lid, and no line under it
function eyeSoft(x, y, p) {
  const lid = y - 1, half = Math.sqrt(2.7 ** 2 - 1);
  return `<path d="M${f2(x - half)} ${lid}A2.7 2.7 0 1 0 ${f2(x + half)} ${lid}Z" ${RING(p)} stroke-linejoin="round"/><circle cx="${x}" cy="${f2(y + .5)}" r="1.15" style="fill:var(--${p.ink})"/>`
    + stroke(`M${f2(x - 3.1)} ${lid}h6.2`, p, 1.5);
}
// Bad: a heavy lid over more than half the eye, the pupil cut by it, and lines under the eye
function eyeHeavy(x, y, p, bags) {
  const r = 3.1, lid = y + .1, half = Math.sqrt(r ** 2 - .1 ** 2);
  return `<path d="M${f2(x - half)} ${lid}A${r} ${r} 0 0 0 ${f2(x + half)} ${lid}Z" ${RING(p)} stroke-linejoin="round"/><path d="M${f2(x - 1.3)} ${lid}a1.3 1.3 0 0 0 2.6 0z" style="fill:var(--${p.ink})"/>`
    + stroke(`M${f2(x - 3.3)} ${lid}h6.6`, p, 1.6)
    + bag(x, y + 5.1, p, 2.8, 1) + (bags > 1 ? bag(x, y + 6.9, p, 1.9, .9) : '');
}
const cellEyesWas = cellEyes;
cellEyes = function (kind, p) {
  const y = CELL_EYE_Y;
  if (kind === 'half' && FACES.sleepMid !== 'now') return CELL_EYES.map(x => FACES.sleepMid === 'A' ? eyeAwake(x, y, p) : eyeSoft(x, y, p)).join('');
  if (kind === 'awake' && FACES.sleepBad !== 'now') return CELL_EYES.map(x => eyeHeavy(x, y, p, FACES.sleepBad === '1' ? 2 : 1)).join('');
  return cellEyesWas(kind, p);
};
/* Bad, version 2: the cap slips down the side of his head, and he yawns between the eyes and the number */
const CAP_SLIPPED = [9.6, 15.4, -47, .71], YAWN = [28, 20.7, 2.1, 2.6];
const sleepShapesWas = sleepShapes;
sleepShapes = function (v, card, line) {
  let html = sleepShapesWas(v, card, line);
  const range = v == null ? null : sleepRange(v);
  if (range === 'bad' && FACES.sleepBad === '2') {
    const [x, y, turn, size] = CAP_SLIPPED, [mx, my, rx, ry] = YAWN;
    html = html.replace(/<g class="cap" transform="[^"]*">/, `<g class="cap" transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">`)
      + `<ellipse class="yawn" cx="${mx}" cy="${my}" rx="${rx}" ry="${ry}" style="fill:var(--ink)"/>`;
  }
  // a thin line where the colour starts, to hold the pale part on a light card
  if (range === 'medium' && FACES.line) html = html.replace('<g class="cap"', `<path class="half" d="M1 ${MEDIUM_HALF}h54" clip-path="url(#${/clipPath id="(bit\d+)"/.exec(html)[1]})" style="stroke:var(--ink)" stroke-width="1" vector-effect="non-scaling-stroke"/><g class="cap"`);
  return html;
};

/* ---------- Tor on a medium day ---------- */
// 1: his left arm flexes as on Go, and his right one hangs as on Rest
function armsHalf(fill, edge, line) {
  const up = TOR_POSES.go, down = TOR_POSES.rest.map(q => [56 - q[0], q[1]]), at = q => q[0].toFixed(2) + ' ' + q[1].toFixed(2);
  const st = `stroke-width="${line}" stroke-linecap="round" vector-effect="non-scaling-stroke"`;
  return `<path class="arms" d="${[up, down].map(([a, b, c, d]) => `M${at(a)}C${at(b)} ${at(c)} ${at(d)}`).join('')}" style="fill:none;stroke:var(--${edge})" ${st}/>`
    + [up[4], down[4]].map(q => `<circle cx="${q[0].toFixed(2)}" cy="${q[1].toFixed(2)}" r="${TOR_FIST}" style="fill:var(--${fill});stroke:var(--${edge})" ${st}/>`).join('');
}
const torShapesWas = torShapes;
torShapes = function (n, fill, eyes, o = {}) {
  const mid = fill === 'orange';
  if (mid && FACES.torMid === '1' && o.arms) return armsHalf(fill, o.edge || 'ink', o.line || 2) + torShapesWas(n, fill, eyes, { ...o, arms: null });
  const html = torShapesWas(n, fill, eyes, o);
  // 2: the eye on the right is open, as on Go. The one on the left stays half shut
  return mid && FACES.torMid === '2' && eyes === 'half' ? html.replace(/<path d="M31\.9 14\.500a2\.600 2\.600 0 0 0 5\.200 0z" style="fill:var\(--([\w-]+)\)"\/>/,
    (eye, ink) => `<circle cx="34.5" cy="14.500" r="2.500" style="fill:var(--${ink})"/><circle cx="35.4" cy="13.600" r=".800" style="fill:var(--white)"/>`) : html;
};

/* ---------- the dot of a month, 8 wide ---------- */
// half: white above and lime below. middle: a white dot with a lime middle. small: a lime dot of 5
const DOT_DEFS = `<svg width="0" height="0" style="position:absolute"><defs>
<linearGradient id="dothalf" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#fff"/><stop offset=".5" stop-color="#C6F432"/></linearGradient>
<radialGradient id="dotmiddle"><stop offset=".5" stop-color="#C6F432"/><stop offset=".5" stop-color="#fff"/></radialGradient></defs></svg>`;
const FACES_CSS = `
.inchoice.dot-half .wkchart .dot.orange{fill:url(#dothalf)}
.inchoice.dot-middle .wkchart .dot.orange{fill:url(#dotmiddle)}
.inchoice.dot-small .wkchart .dot.orange{fill:var(--lime);r:2.5px}
.inchoice.dot-half .legend .orange{background:linear-gradient(#fff 50%,var(--lime) 50%)}
.inchoice.dot-middle .legend .orange{background:radial-gradient(var(--lime) 35%,#fff 36%)}
.inchoice.dot-small .legend .orange{background:var(--lime);width:8px;height:8px}
#stage .phone{width:390px}
#stage .phone h1{font-size:30px}
#stage .phone h1+p{font-size:17px}
#stage .phone h2{font:800 24px/1.2 var(--display);margin:34px 0 4px;padding-top:18px;border-top:2px solid #14102B}
#stage .phone h3{font:700 19px/1.3 var(--sans);margin:18px 0 2px;text-align:left}
#stage .phone h3 .tag{margin-left:6px;vertical-align:2px}
#stage .phone .mnote{margin:2px 0 10px;font-size:16px}
#stage .phone .lvl{font:700 19px/1.3 var(--sans);margin:18px 0 6px;text-align:left}
#stage .phone .real{zoom:1;width:390px}
#stage .phone .close{display:flex;margin:8px 0 2px}
#stage .phone .close .strip{flex:1;justify-content:space-around;padding:12px 6px}
#stage .pair{display:flex;gap:26px;align-items:flex-start}
#stage .dots{display:flex;align-items:center;gap:10px}
`;
// good, medium and bad as a dot of a month, 8 wide on the chart's white card, then 5 times as large
function dotRow(kind) {
  const fill = { half: 'url(#dothalf)', middle: 'url(#dotmiddle)', now: 'url(#halfdot)', small: '#C6F432', same: '#C6F432' }[kind];
  const dot = (colour, size, r = 4) => `<svg width="${size * 1.5}" height="${size * 1.5}" viewBox="-6 -6 12 12" style="overflow:visible"><circle r="${r}" style="fill:${colour};stroke:#14102B" stroke-width="${16 / size}"/></svg>`;
  const three = size => dot('#C6F432', size) + dot(fill, size, kind === 'small' ? 2.5 : 4) + dot('#FF3B52', size);
  return `<div class="dots">${three(8)}${SPLIT}${three(40)}</div>`;
}

/* ---------- the large widget's top part, and the cells side by side ---------- */
// Sleep, Tor with his arms and Load as on the large widget at 364 wide: 78, 76 and 78, with the two bars
function wLarge(sleep, tor, card = 'night') {
  const side = (name, art, bar, words) => `<div class="wcol" style="width:96px"><b>${name}</b>${art}${bar}<span class="ww">${words}</span></div>`;
  return `<div class="wg" style="width:364px;height:168px"><div class="wrow3" style="padding:0 18px;align-items:flex-start;top:16px">${side('Sleep', mSleep(sleep, 78, { card }), wSleepBar(78, sleep), { good: '<b>7:42</b> of 8:00', medium: '<b>6:10</b> of 8:00', bad: '<b>4:50</b> of 8:00' }[sleep])}
    ${side('ATP', mTor(tor, 76, { card }), '', '')}${side('Load', mLoad(W_LOAD, W_AIM, 78, { card }), wLoadBar(78), `aim ${W_AIM[0]}–${W_AIM[1]}`)}</div></div>`;
}
// one cell at the three levels, with the words under them
const three = (which, size, o = {}) => LEVELS.map(l => named(which === 'sleep' ? mSleep(l, size, o) : `<span style="padding:0 ${Math.round(size * .17)}px">${mTor(l, size, o)}</span>`, l)).join('');
