// The three pictures of docs/design/dec31-watch-readings: the watch's Body page with the iPhone's list of readings, its
// states, and the watch face parts. Drawings only: nothing here is built. Every number is made up.
//
//   node docs/design/dec31-watch-readings/source/sheets.cjs <watch>
//
// <watch>: the folder watch.sh beside this file draws the built Body page into. The cells, the aim and the top row of
// each screen are cut from those pictures, and the list under them is drawn here.
// Needs Playwright 1.66.1 with its Chromium (NODE_PATH=test/browser/node_modules), and pngquant 3 to make the files small.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const WATCH = path.resolve(process.argv[2]) + '/';

// The icons of the readings, as the iPhone's pages draw them (page/today.js).
const pageJs = fs.readFileSync(ROOT + 'page/today.js', 'utf8');
const ICONS = new Function('torShapes', pageJs.slice(pageJs.indexOf('const BODY_ICONS={'), pageJs.indexOf('const bicon=')) + ';return BODY_ICONS')(() => '');
ICONS.weight = '<rect x="5" y="7" width="22" height="19" rx="5" style="fill:var(--pink)" class="k"/><path d="M12 13a4 4 0 0 1 8 0M16 13l1.500-2" fill="none" class="k"/>';

const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};src:url("file://${ROOT}fonts/${file}.woff2")}`;
const CSS = `
${face('DM Sans', 400, 'dm-sans-latin-400')}${face('DM Sans', 500, 'dm-sans-latin-500')}${face('DM Sans', 700, 'dm-sans-latin-700')}
${face('Bricolage Grotesque', 800, 'bricolage-grotesque-latin-800')}${face('DM Mono', 500, 'dm-mono-latin-500')}
:root{--white:#FFFFFF;--ink:#14102B;--violet:#5B2EFF;--lime:#C6F432;--aqua:#3DDBCB;--sun:#FFC736;--pink:#FF9BDD;--lilac:#B5A1FF;--violet-tint:#E4DAFF;--pink-tint:#FFE4F5;--coral:#FF6B5E}
*{box-sizing:border-box;margin:0}
body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB}
#b{display:inline-block;padding:28px 28px 36px;background:#EDE6FB}
h1{font:800 40px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}
h1+p{font-size:20px;margin:6px 0 4px;max-width:1300px}
h2{font:800 28px/1.1 "Bricolage Grotesque";letter-spacing:-.02em;margin:34px 0 4px}
h2+p{margin-bottom:14px;color:#4A4563;max-width:1300px}
.row{display:flex;flex-wrap:wrap;gap:22px 20px;align-items:flex-start}
figcaption{font-weight:700;font-size:15px;margin-bottom:6px;max-width:var(--w,211px);height:88px}
figcaption small{display:block;font-weight:400;font-size:14px;color:#4A4563}
.turn{margin-top:176px;font:700 14px "DM Sans";color:#4A4563;text-align:center;width:54px}
.turn b{display:block;font-size:26px;line-height:1;color:#14102B}

/* one watch screen, 211 by 257 points */
.w{position:relative;width:211px;height:257px;border-radius:52px;overflow:hidden;background:var(--ground);color:var(--text);
  --ground:#FBF7FF;--card:#FFFFFF;--text:#14102B;--muted:#4A4563;--rule:#E4DAFF;--old:#4A4563;--edge:2px solid #14102B;--chipedge:1.5px solid #14102B;--other:#E4DAFF}
.w.black{--ground:#000;--card:#221A47;--text:#FFFFFF;--muted:#C3BCE0;--rule:#4B4180;--old:#8C84B8;--edge:1px solid #4B4180;--chipedge:1px solid #4B4180;--other:#4B4180}
.w.whole{height:auto}
.w .head{position:absolute;left:0;top:0;width:211px;height:32px;background-size:211px auto;background-color:var(--ground);z-index:2}
.w .move{position:absolute;left:0;top:32px;width:211px}
.w.whole .move{position:relative;margin-top:0;padding-top:32px;top:0}
.w .top{width:211px;background-size:211px auto}
.w .foot{position:absolute;left:0;bottom:0;width:211px;height:30px;z-index:2;background:linear-gradient(to bottom,transparent,var(--ground) 45%)}
.w .dots{position:absolute;left:0;bottom:5px;width:211px;display:flex;justify-content:center;gap:5px;z-index:3}
.w .dots i{width:5px;height:5px;border-radius:50%;background:var(--other)}
.w .dots i:first-child{background:var(--text)}
.list{padding:0 13px}
.list h3{font:700 14px/18px "DM Sans";color:var(--muted);padding:9px 0 3px}
.r{border-top:1px solid var(--rule);padding:5px 0 6px}
.list h3+.r{border-top:0;padding-top:1px}
.r .nm{font:700 16px/20px "DM Sans";white-space:nowrap}
.r .ln{display:flex;flex-wrap:wrap;align-items:center;column-gap:5px}
.r .n{font:800 20px/26px "Bricolage Grotesque";letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.r .u{font:500 14px/18px "DM Sans";color:var(--muted);white-space:nowrap;padding-top:3px}
.r .chip{margin-left:auto}
.r .on{flex-basis:100%;font:500 14px/17px "DM Sans";color:var(--muted)}
.old .n{color:var(--old)}
.chip{display:inline-flex;align-items:center;gap:4px;font:700 14px/18px "DM Sans";padding:1px 7px;border-radius:99px;border:var(--chipedge);background:var(--card);color:var(--text);white-space:nowrap}
.chip svg{width:10px;height:8px;fill:currentColor}
.chip.lime{background:#C6F432;color:#14102B}.chip.sun{background:#FFC736;color:#14102B}
.black .chip.lime,.black .chip.sun{border-color:transparent}
.ask{margin:8px 13px 0;height:44px;border-radius:12px;border:var(--edge);background:var(--card);display:flex;align-items:center;justify-content:space-between;padding:0 10px;font:700 14px "DM Sans"}
.ask svg{width:8px;height:12px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.note{padding:8px 13px 0;font:400 16px/20px "DM Sans"}
.tiles{display:flex;gap:6px;padding:8px 13px 0}
.tiles div{flex:1;border:var(--edge);background:var(--card);border-radius:12px;padding:7px 10px;font:800 17px/20px "Bricolage Grotesque";letter-spacing:-.02em}
.tiles small{display:block;font:700 14px/18px "DM Sans";color:var(--muted);letter-spacing:0}
.end{height:36px}

/* a watch face, black, 211 by 257 points */
.f{position:relative;width:211px;height:257px;border-radius:52px;overflow:hidden;background:#000;color:#fff;--tint:#fff}
.f.lightface{background:#FBF7FF;color:#14102B}
.f .time{position:absolute;left:0;top:83px;width:211px;text-align:center;font:500 47px/52px "DM Sans";letter-spacing:-.03em}
.f .time b{font-weight:500;color:#2F8CFF}
.f .c{position:absolute;width:40px;height:40px;margin:-20px 0 0 -20px}
.f .wide{position:absolute;left:26px;top:136px;width:160px;height:46px}
.plain{width:100%;height:100%;border-radius:50%;background:#2A2A2E}
.lightface .plain{background:#DCD7CC}
.wide .plain{border-radius:12px}
.tor{width:60px;height:60px;margin:-10px;background-size:211px auto;background-position:-75px -56px;transform:scale(.7)}
/* a reading in a round place: its icon and arrow, then the number */
.rd{width:40px;height:40px;border-radius:50%;background:#1B1638;display:flex;flex-direction:column;align-items:center;color:#fff}
.lightface .rd{background:#fff;color:#14102B;box-shadow:inset 0 0 0 1.5px #14102B}
.rd .i{display:flex;align-items:center;gap:2px;height:15px;margin-top:3px}
.rd .i svg.ic{width:14px;height:14px}
.rd .i svg.ar{width:9px;height:8px;fill:var(--tone,#fff)}
.rd .n{font:800 17px/17px "Bricolage Grotesque";letter-spacing:-.03em}
.rd .n.long{font-size:14px}
.rd.dimmed{color:#8C84B8}
.k{stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.lightface .k{stroke:#14102B}
.lightface .rd .i svg.ar,.lightface .wr svg{fill:#14102B}
/* two readings in the wide place */
.lightface .wd{color:#14102B}
.wd{color:#fff;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:0 4px}
.wr{display:flex;align-items:baseline;gap:5px;font:700 14px/20px "DM Sans";white-space:nowrap}
.wr .nm{color:#C3BCE0;flex:1}
.lightface .wr .nm{color:#4A4563}
.wr .n{font:800 18px/20px "Bricolage Grotesque";letter-spacing:-.02em}
.wr .d{color:var(--tone,#fff);min-width:36px;text-align:right}
.lightface .wr .d{color:#14102B}
.wr.stale .n,.wr.stale .d{color:#8C84B8}
.wr svg{width:9px;height:8px;fill:var(--tone,#fff);margin-right:3px}
.mono .k{stroke:var(--tint)}
.mono [style*="fill:var"]{fill:color-mix(in srgb,var(--tint) 36%,transparent)!important}
.mono .rd{background:color-mix(in srgb,var(--tint) 16%,transparent);color:#fff}
.mono .rd .i svg.ar,.mono .wr svg{fill:var(--tint)}
.mono .wr .d,.mono .wr .nm,.mono .wr .x{color:var(--tint)}
.mono .tor{filter:grayscale(1) sepia(1) saturate(4) hue-rotate(-12deg)}
.big{display:flex;flex-direction:column;align-items:center;gap:6px;font:700 14px "DM Sans";width:150px;text-align:center}
.big small{font-weight:400;color:#4A4563}
.big .hold{width:120px;height:120px;background:#000;border-radius:24px;display:flex;align-items:center;justify-content:center}
.big .hold>*{transform:scale(2.5)}
.bigwide{width:440px;height:150px;background:#000;border-radius:24px;display:flex;align-items:center;justify-content:center}
.bigwide>div{width:160px;height:46px;transform:scale(2.5)}
`;

// ---------- the readings ----------
// id: name, short name for the face, icon, number, unit, difference, tone, number for a round place
const READ = {
  hrv: ['Heart rate variability', 'HRV', 'hrv', '62', 'ms', [1, '4'], 'lime'],
  resting: ['Resting heart rate', 'Resting HR', 'rhr', '51', 'bpm', [-1, '2'], 'lime'],
  breathing: ['Breathing rate', 'Breathing', 'breath', '14.6', 'a minute', [1, '0.8'], 'sun'],
  onTime: ['Sleep on time', 'On time', 'ontime', '86', '%', [-1, '5'], 'sun'],
  steps: ['Steps', 'Steps', 'steps', '6,240', 'so far', [1, '410'], 'lime', '6.2k'],
  burn: ['Burn from your watch', 'Burn', 'burn', '1,480', 'kcal so far', [-1, '60'], '', '1.5k'],
  asleep: ['Hours of sleep', 'Sleep', 'sleep', '7:12', 'h', [-1, '24 min'], 'sun'],
  weight: ['Weight', 'Weight', 'weight', null, 'lb', null, ''],
  wrist: ['Wrist temperature', 'Wrist temp', 'temp', '35.8', '°C', [1, '0.1'], ''],
  vo2max: ['VO2 max', 'VO2 max', 'vo2', '46.2', 'ml/kg/min', [1, '0.4'], 'lime'],
};
const ORDER = Object.keys(READ);
const ARROW = up => `<svg class="ar" viewBox="0 0 12 10"><path d="${up ? 'M1 9L6 1l5 8z' : 'M1 1l5 8 5-8z'}"/></svg>`;
const icon = k => `<svg class="ic" viewBox="0 0 32 32">${ICONS[k]}</svg>`;

/* one row of the list. `o`: what differs from READ: n, u, diff, tone, on (a date line), chip (words), old */
function row(id, o = {}) {
  const [name, , , n0, u0, d0, t0] = READ[id];
  const n = 'n' in o ? o.n : n0, u = o.u ?? u0, diff = 'diff' in o ? o.diff : d0, tone = o.old ? '' : o.tone ?? t0;
  const chip = o.chip ? `<span class="chip">${o.chip}</span>` : n != null && diff ? `<span class="chip ${tone}">${diff[0] ? ARROW(diff[0] > 0) : ''}${diff[1]}</span>` : '';
  return `<div class="r${o.old ? ' old' : ''}"><div class="nm">${name}</div><div class="ln"><span class="n">${n ?? '––'}</span>${n != null ? `<span class="u">${u}</span>` : ''}${chip}${o.on ? `<span class="on">${o.on}</span>` : ''}</div></div>`;
}
const list = (title, rows) => `<div class="list"><h3>${title}</h3>${rows.join('')}</div>`;
const ASK = '<div class="ask">What does Apple say?<svg viewBox="0 0 8 12"><path d="M1.500 1.500L6.500 6l-5 4.500"/></svg></div>';
const TEN = o => list('Against usual', ORDER.map(id => row(id, { ...(id === 'vo2max' ? { on: 'on Dec 12' } : {}), ...(o && o[id]) })));

/* a screen. `pic`: the built picture its top is cut from, `cut`: where the cells and their lines end in it, in points.
   `at`: how far the crown has turned, in points. `whole`: all of it, as long as it is */
function screen(look, { pic = 'body-whole', cut = 148, under = '', at = 0, whole = false }) {
  const img = `background-image:url('file://${WATCH}${pic}-${look}.png')`;
  return `<div class="w ${look}${whole ? ' whole' : ''}"><div class="head" style="${img}"></div>
    <div class="move${at === 'end' ? ' toend' : ''}" style="${whole || at === 'end' ? '' : `transform:translateY(${-at}px)`}"><div class="top" style="${img};height:${cut - 32}px;background-position:0 -32px"></div>${under}<div class="end"></div></div>
    ${whole ? '' : '<div class="foot"></div><div class="dots"><i></i><i></i><i></i><i></i><i></i></div>'}</div>`;
}
const built = (look, pic) => `<div class="w ${look}" style="background:url('file://${WATCH}${pic}-${look}.png') 0 0/211px auto"></div>`;
const fig = (cap, small, html, w) => `<figure${w ? ` style="--w:${w}px"` : ''}><figcaption>${cap}${small ? `<small>${small}</small>` : ''}</figcaption>${html}</figure>`;
const turn = '<div class="turn"><b>↻</b>turn the crown</div>';

// ---------- 1. the main screen ----------
function main() {
  const under = TEN() + ASK;
  const part = look => `<div class="row">
    ${fig('Now', 'Two numbers, no arrow', built(look, 'body'))}
    ${fig('1. As it opens', 'The cells and the aim stay. The list starts under them', screen(look, { under }))}${turn}
    ${fig('2.', 'Each row: name, number, unit, arrow', screen(look, { under, at: 196 }))}${turn}
    ${fig('3.', 'Steps and burn say "so far"', screen(look, { under, at: 380 }))}${turn}
    ${fig('4. The end', '"What does Apple say?" stays last', screen(look, { under, at: 'end' }))}
    ${fig('All of it', '858 points: a little over three screens', screen(look, { under, whole: true }))}
  </div>
  <div class="row" style="margin-top:26px">
    ${fig('By day, as it opens', 'With a live ATP, two more lines stand above the list. Only its heading shows', screen(look, { pic: 'live-whole', cut: 202, under }))}${turn}
    ${fig('By day, after a small turn', 'Three numbers', screen(look, { pic: 'live-whole', cut: 202, under, at: 176 }))}
    ${fig('By day, with a warning', 'The warning pushes the heading off too. One turn shows the numbers', screen(look, { pic: 'warned-whole', cut: 226, under }))}
  </div>`;
  return `<h1>Every health number on the watch's first screen</h1>
  <p>A drawing, not built. Made-up numbers. Apple Watch Ultra, 211 by 257 points. The rows are the iPhone's "Health today, against usual", in the order and with the choices of Edit there. Lime is good, sun is worth a look, plain means neither.</p>
  <h2>Light</h2><p>The two tiles under the cells become the list. Nothing else on the screen moves. The first row is a morning before the live ATP. The second row is the usual state by day.</p>${part('light')}
  <h2>Black</h2><p>The same screens in the Black look.</p>${part('black')}`;
}

// ---------- 2. the states ----------
function states() {
  const six = (o, title = 'Against usual') => list(title, ['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'].map(id => row(id, o[id] || {})));
  const oldAll = Object.fromEntries(ORDER.map(id => [id, { old: true }]));
  oldAll.steps.u = ''; oldAll.burn.u = 'kcal'; oldAll.steps.on = oldAll.burn.on = 'by 9:40 PM'; oldAll.steps.n = '9,870'; oldAll.burn.n = '2,610'; oldAll.steps.diff = [1, '640']; oldAll.burn.diff = [1, '80'];
  const part = look => `<div class="row">
    ${fig('No number today', 'Weight was not logged: two dashes, no unit, no arrow', screen(look, { cut: 32, under: list('Against usual', [row('asleep'), row('weight'), row('wrist')]) + ASK }))}
    ${fig('Weight, once logged', 'On the watch or the iPhone', screen(look, { cut: 32, under: list('Against usual', [row('asleep'), row('weight', { n: '181.4', diff: [-1, '0.6'] }), row('wrist')]) + ASK }))}
    ${fig('An old number', 'VO2 max is not taken daily: it says its day', screen(look, { cut: 32, under: list('Against usual', [row('wrist'), row('vo2max', { on: 'on Dec 12' })]) + ASK }))}
    ${fig('Steps and burn, not fresh', 'Counted over an hour ago: the time, not "so far"', screen(look, { cut: 32, under: list('Against usual', [row('steps', { u: '', on: 'by 2:10 PM' }), row('burn', { u: 'kcal', on: 'by 2:10 PM' })]) }))}
    ${fig('Resting heart rate, none from sleep', 'Apple\'s value for the day, said as on the iPhone', screen(look, { cut: 32, under: list('Against usual', [row('hrv'), row('resting', { n: '54', diff: [1, '1'], tone: 'sun', on: 'Apple’s value for the day' }), row('breathing')]) }))}
    ${fig('Nothing new today', 'Yesterday\'s numbers, dim, no colour, with their time', screen(look, { pic: 'old-whole', cut: 204, under: six(oldAll, 'Yesterday, against usual') }))}
    ${fig('The same, turned', 'Steps and burn keep the time they were counted to', screen(look, { cut: 32, under: list('Yesterday, against usual', ['steps', 'burn'].map(id => row(id, oldAll[id]))) }))}
    ${fig('Weight logged today, nothing else new', 'Today\'s weight at full strength, with "today" and no chip', screen(look, { cut: 32, under: list('Yesterday, against usual', [row('asleep', { old: true }), row('weight', { n: '181.4', diff: null, on: 'today' }), row('wrist', { old: true })]) }))}
    ${fig('The first weeks', 'Too few days for a usual', screen(look, { cut: 32, under: list('Against usual', [row('hrv', { chip: 'No usual yet' }), row('resting', { chip: 'No usual yet' }), row('onTime', { chip: 'No usual yet' })]) }))}
    ${fig('None chosen in Edit', 'The iPhone\'s list is empty too', screen(look, { under: '<p class="note">No readings are chosen. Choose some on your iPhone: Today, then Edit.</p>' + ASK }))}
    ${fig('An older iPhone app', 'It sends no list: the two tiles, as now', built(look, 'body'))}
    ${fig('No sync yet', 'As built. No list until then', built(look, 'none'))}
  </div>`;
  return `<h1>When a number is missing, old or not here yet</h1>
  <p>A drawing, not built. Made-up numbers. The first screens are turned to the rows they are about.</p>
  <h2>Light</h2><p>Nil is never shown as zero.</p>${part('light')}
  <h2>Black</h2><p>The same states in the Black look.</p>${part('black')}`;
}

// ---------- 3. the watch face ----------
function round(id, o = {}) {
  const [, , ic, n0, , d0, t0, short] = READ[id];
  const n = 'n' in o ? o.n : short || n0 || '181', diff = 'diff' in o ? o.diff : d0 || [-1, ''], tone = { lime: '#C6F432', sun: '#FFC736' }[o.tone ?? t0] || '#fff';
  return `<div class="rd${o.dim ? ' dimmed' : ''}" style="--tone:${o.dim ? '#8C84B8' : tone}"><div class="i">${icon(ic)}${diff && !o.dim ? ARROW(diff[0] > 0) : ''}</div><div class="n${String(n).length > 3 ? ' long' : ''}">${n}</div></div>`;
}
/* `at`: the time steps and burn were counted to, when that is over an hour ago: it stands where the arrow was */
function wide(ids, at) {
  return `<div class="wd">${ids.map(id => { const [, nm, , n, , d, t] = READ[id]; const tone = { lime: '#C6F432', sun: '#FFC736' }[t] || '#fff';
    return `<div class="wr${at ? ' stale' : ''}" style="--tone:${tone}"><span class="nm">${nm}</span><span class="n">${n}</span><span class="d">${at || ARROW(d[0] > 0) + d[1]}</span></div>`; }).join('')}</div>`;
}
const tor = look => `<div class="tor" style="background-image:url('file://${WATCH}body-${look}.png')"></div>`;
const TOR = tor('black');
const SPOTS = [[51, 53], [105, 45], [159, 53], [51, 211], [105, 219], [159, 211]];
/* a face: what is in its six round places and its wide one. Null is another app's part */
function watchFace(rounds, mid, cls = '') {
  return `<div class="f ${cls}"><div class="time">10:09<b>:30</b></div>
    ${SPOTS.map(([x, y], i) => `<div class="c" style="left:${x}px;top:${y}px">${(rounds[i] === TOR && cls === 'lightface' ? tor('light') : rounds[i]) || '<div class="plain"></div>'}</div>`).join('')}
    <div class="wide">${mid || '<div class="plain"></div>'}</div></div>`;
}
function faces() {
  const five = [round('breathing'), round('steps'), round('burn'), null, null, TOR];
  const all = [round('breathing'), round('onTime'), round('steps'), round('burn'), round('asleep'), round('wrist')];
  const two = wide(['hrv', 'resting']);
  return `<h1>The numbers on your watch face</h1>
  <p>A drawing, not built. Made-up numbers. Your face has six round places and one wide place. The grey shapes are other apps' parts. Lime is good, sun is worth a look, white means neither.</p>
  <h2>How many fit at once</h2><p>A round place holds one number. The wide place holds two. Apple fixes the places: mTOR cannot add one, or put itself there. You pick each part by hand.</p>
  <div class="row">
    ${fig('Now', 'ATP, bottom right', watchFace([null, null, null, null, null, TOR]))}
    ${fig('Five numbers and ATP', 'Two in the wide place, three round', watchFace(five, two))}
    ${fig('The most: eight numbers', 'Every place given to mTOR. No ATP, no other app', watchFace(all, two))}
    ${fig('On a light face', 'Arrows turn ink. Lime and sun cannot be read there', watchFace(five, two, 'lightface'))}
    ${fig('On a face of one colour', 'Apple takes the colours. The arrow still shows up or down', `<div class="mono" style="--tint:#FF9F0A">${watchFace(five, two)}</div>`)}
  </div>
  <h2>The round part, one for each number</h2><p>About 40 points wide on your face, drawn here 2.5 times larger. The icon says which number it is, as on the iPhone's pages. The arrow says above or below usual.</p>
  <div class="row">${ORDER.map(id => `<div class="big"><div class="hold">${round(id, id === 'weight' ? { n: '181', diff: [-1, ''] } : {})}</div>${READ[id][0]}</div>`).join('')}</div>
  <div class="row" style="margin-top:18px">
    <div class="big"><div class="hold">${round('weight', { n: '––', diff: null })}</div>No number today<small>two dashes</small></div>
    <div class="big"><div class="hold">${round('hrv', { dim: true })}</div>Nothing new today<small>a daily number from yesterday: dim, no arrow</small></div>
    <div class="big"><div class="hold">${round('steps', { dim: true })}</div>Steps or burn, over an hour old<small>dim, no arrow</small></div>
    <div class="big"><div class="hold">${round('vo2max')}</div>VO2 max, measured Dec 12<small>not taken daily: full, with its arrow</small></div>
    <div class="big"><div class="hold">${round('resting', { diff: null })}</div>No usual yet<small>no arrow</small></div>
  </div>
  <h2>The wide part</h2><p>The first two numbers of your order in Edit. About 160 by 46 points on your face, drawn here 2.5 times larger. The same part is a card in the Smart Stack, one turn of the crown from the face.</p>
  <div class="row"><div class="bigwide"><div>${two}</div></div><div class="bigwide"><div>${wide(['steps', 'burn'])}</div></div><div class="bigwide"><div>${wide(['steps', 'burn'], '2:10 PM')}</div></div></div>
  <p style="margin-top:8px;color:#4A4563">Right: steps and burn counted over an hour ago. They are dim, and the time stands where the arrow was.</p>`;
}

(async () => {
  const browser = await chromium.launch();
  try {
    for (const [name, html] of [['1-main-screen', main()], ['2-states', states()], ['3-watch-face', faces()]]) {
      const page = await browser.newPage({ viewport: { width: 1700, height: 900 }, deviceScaleFactor: 2 });
      // From a file, so that the page may load the fonts and the watch's pictures.
      const at = path.join(require('os').tmpdir(), `mtor-watch-readings-${name}.html`);
      fs.writeFileSync(at, `<!doctype html><meta charset="utf-8"><style>${CSS}</style><div id="b">${html}</div>`);
      await page.goto('file://' + at);
      fs.unlinkSync(at);
      // Bold and the display face must be in before anything is measured or pictured.
      await page.evaluate(() => Promise.all(['400 16px "DM Sans"', '500 16px "DM Sans"', '700 16px "DM Sans"', '800 16px "Bricolage Grotesque"', '500 16px "DM Mono"'].map(f => document.fonts.load(f))));
      await page.evaluate(() => document.fonts.ready);
      // Turned to the end: as far as the list goes.
      console.log('whole', await page.evaluate(() => {
        for (const el of document.querySelectorAll('.move.toend')) el.style.transform = `translateY(${257 - 32 - el.offsetHeight}px)`;
        return [...document.querySelectorAll('.w.whole')].map(el => el.offsetHeight);
      }));
      // Nothing in a row may be wider than the screen, and no text of a screen is under 14.
      const bad = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('.w .r, .w .r *, .w .list h3, .w .note, .w .ask')) {
          if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push('wide: ' + el.textContent);
          if (el.childElementCount === 0 && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 14) out.push('small: ' + el.textContent);
        }
        for (const el of document.querySelectorAll('.wr')) if (el.scrollWidth > el.clientWidth + 1) out.push('wide part: ' + el.textContent);
        return out;
      });
      if (bad.length) throw new Error(name + ': ' + bad.join(' | '));
      const file = OUT + name + '.png';
      await (await page.$('#b')).screenshot({ path: file });
      execFileSync('pngquant', ['--force', '--skip-if-larger', '--quality', '70-95', '--output', file, file], { stdio: 'inherit' });
      console.log(name);
      await page.close();
    }
  } finally { await browser.close(); }
})();
