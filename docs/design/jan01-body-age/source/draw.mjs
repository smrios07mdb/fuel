// Every picture of this folder: the real page draws Today and the frame of a page on made-up numbers, and the
// Body age parts are put into it. Drawings only: nothing here is built.
//   PLAYWRIGHT=<folder with node_modules/playwright-core> node draw.mjs <folder for the pictures>
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium, open, repo, font } from './phone.mjs';
import { ICONS, ICON_CSS, COLOURS, ART, tile } from './icons.mjs';
import { TWISTS, TWIST_CSS, legend, slim } from './twists.mjs';
const { bodyDay } = await import(repo + '/test/browser/made-up-body.mjs');
const out = process.argv[2] + '/';
const work = mkdtempSync(tmpdir() + '/mtor-body-age-') + '/';
const DAY = '2030-01-15';

/* ---------- the made-up people ---------- */
// A row: id, name, the unit under the name, its mean of 6 months and of 30 days, the years it adds (+) or takes (-),
// and whether it has a page. Every person and every number is made up: the rule is being matched in a separate study.
const row = (id, name, unit, six, month, years, opens, more = {}) => ({ id, name, unit, six, month, years, opens, ...more });
const person = (real, rows, more = {}) => {
  const counted = rows.filter(r => r.years != null), sum = counted.reduce((s, r) => s + r.years, 0);
  const sorted = [...rows].sort((a, b) => (b.years == null ? -1 : Math.abs(b.years)) - (a.years == null ? -1 : Math.abs(a.years)));
  const level = more.level || 0, fix = n => Math.round(n * 10) / 10; // the level he set from his band: one more row, last
  return { real, rows: sorted, ...more, age: fix(real + sum + level), delta: fix(sum + level), ...(more.month && { month: fix(more.month + level) }), ...(level && { band: { id: 'age', name: 'Level from your band', note: 'Set on Jan 15', years: level, opens: false } }) };
};
const rowsOf = y => [
  row('vo2max', 'VO2 max', 'ml/kg/min', ...y.v, true), row('onTime', 'Sleep on time', '', ...y.o, true),
  row('lifting', 'Lifting', 'minutes a week', ...y.l, false), row('resting', 'Resting heart rate', 'bpm', ...y.r, true),
  row('asleep', 'Hours asleep', 'a night', ...y.a, true), row('steps', 'Steps', 'a day', ...y.s, true),
  row('easy', 'Easy cardio', 'minutes a week', ...y.e, false), row('hard', 'Hard cardio', 'minutes a week', ...y.h, false),
  row('lean', 'Lean mass', 'of your weight', ...y.m, false)];
const HELP = ['Sleep half an hour longer.', 'You sleep 6:30 h a night over 6 months. At 7:00 h it adds nothing. That is 0.6 years less.', 'Open Sleep'];
// The made-up man of report fuel-f554a11d: exactly 40, with a body age of 37.1. His last 30 days alone give 36.7.
const YOUNGER = person(40, rowsOf({ v: ['44', '45', -1.2], o: ['65%', '69%', .5], l: ['90', '100', -1.2], r: ['54', '53', -.7],
  a: ['6:30 h', '6:40 h', .6], s: ['9,000', '9,600', -.2], e: ['180', '195', -.7], h: ['20', '18', 0], m: ['82%', '82%', 0] }), { month: 36.7, help: HELP });
const SAME = person(40, rowsOf({ v: ['41', '41', -.3], o: ['66%', '65%', .4], l: ['55', '50', -.4], r: ['61', '61', .1],
  a: ['6:45 h', '6:40 h', .3], s: ['7,500', '7,400', .2], e: ['120', '115', -.2], h: ['12', '10', 0], m: ['79%', '79%', .1] }), { month: 40.3 });
const OLDER = person(40, rowsOf({ v: ['37', '37', .9], o: ['62%', '60%', .8], l: ['20', '15', .7], r: ['64', '65', .5],
  a: ['6:05 h', '5:55 h', 1], s: ['6,000', '5,800', .8], e: ['150', '140', -.4], h: ['14', '12', 0], m: ['80%', '80%', 0] }), { month: 44.9 });
// One input with no reading, and one that is new and does not count in full yet.
const PARTLY = person(40, rowsOf({ v: ['44', '45', -.5], o: ['65%', '69%', .5], l: ['90', '100', -1.2], r: ['54', '53', -.7],
  a: ['6:30 h', '6:40 h', .6], s: ['9,000', '9,600', -.2], e: ['180', '195', -.7], h: ['20', '18', 0], m: ['––', '––', null] }),
  { month: 37.5, help: HELP });
// The same man after he typed 37.4 from his band, on a day mTOR read 37.1.
const LEVELLED = person(40, YOUNGER.rows.map(r => ({ ...r })), { month: 36.7, help: HELP, level: .3 });
PARTLY.rows.find(r => r.id === 'vo2max').note = 'New: counts in full from Mar 3';
PARTLY.rows.find(r => r.id === 'lean').note = 'No reading, so it adds nothing';
const HRV = { id: 'hrv', name: 'Heart rate variability', unit: 'ms', six: '58', month: '61', opens: true };

/* ---------- the parts ---------- */
const one = n => Math.abs(n).toFixed(1);
const ARROW = up => `<svg aria-hidden="true" viewBox="0 0 12 10"><path d="${up ? 'M1 9L6 1l5 8z' : 'M1 1l5 8 5-8z'}"/></svg>`;
const tone = years => (years == null ? 'none' : years < 0 ? 'lime' : years > 0 ? 'sun' : 'white');
const says = years => (years == null ? 'no reading' : years < 0 ? `takes ${one(years)}` : `adds ${years ? one(years) : '0'}`);
const chip = years => `<span class="chip${years < 0 ? ' lime' : years > 0 ? ' sun' : ''}">${says(years)}</span>`;

/** A. The twist: one rung for each counted input, lime where it takes years and sun where it adds. Its lime ends, the
 *  caps of a chromosome, are longer the younger the body age is. `p` null: no age yet, all of it dashed. */
function twist(p) {
  const W = 322, mid = 58, amp = 40, x0 = 35, lobe = (W - 2 * x0) / 9, n = p ? p.rows.length : 9;
  const strand = sign => 'M' + Array.from({ length: 128 }, (_, i) => { const x = x0 + (W - 2 * x0) * i / 127; return `${x.toFixed(1)} ${(mid + sign * amp * Math.sin(Math.PI * (x - x0) / lobe)).toFixed(1)}`; }).join('L');
  if (!p) return `<svg class="twist" viewBox="0 0 ${W} 116" aria-hidden="true">${[1, -1].map(s => `<path d="${strand(s)}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>`).join('')}${
    [x0 - 18, W - x0].map(x => `<rect x="${x}" y="${mid - 7}" width="18" height="14" rx="7" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/>`).join('')}</svg>`;
  const cap = Math.max(7, Math.min(31, 17 - 4 * p.delta)), top = mid - amp + 6, high = 2 * amp - 12;
  const rung = (r, i) => {
    const x = x0 + lobe * (i + .5) - 5.5, t = tone(r.years), box = `x="${x.toFixed(1)}" y="${top}" width="11" height="${high}" rx="5.5"`;
    if (t === 'none') return `<rect ${box} fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="4 4"/>`;
    if (r.id !== 'vo2max' || !r.note) return `<rect ${box} style="fill:var(--${t});stroke:var(--ink)" stroke-width="2"/>`;
    return `<clipPath id="fade${i}"><rect x="${x.toFixed(1)}" y="${top + high * .6}" width="11" height="${high * .4}"/></clipPath><rect ${box} style="fill:var(--white);stroke:var(--ink)" stroke-width="2"/><rect ${box} clip-path="url(#fade${i})" style="fill:var(--${t});stroke:var(--ink)" stroke-width="2"/>`;
  };
  const ends = [[x0 - cap, cap + 3], [W - x0 - 3, cap + 3]].map(([x, w]) => `<rect x="${x.toFixed(1)}" y="${mid - 7}" width="${w.toFixed(1)}" height="14" rx="7" style="fill:var(--lime);stroke:var(--ink)" stroke-width="2"/>`).join('');
  const tube = s => `<path d="${strand(s)}" fill="none" style="stroke:var(--ink)" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${strand(s)}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg class="twist" viewBox="0 0 ${W} 116" aria-hidden="true">${ends}${p.rows.slice(0, n).map(rung).join('')}${tube(1)}${tube(-1)}</svg>`;
}
/** B. Tor on a line of years: he stands at the body age, a dashed line marks the real age, and the pale band under
 *  him is the give or take of 2 years. His arms and eyes follow how far he is from the real age. */
function ruler(p) {
  const W = 322, per = 23, base = 124, x = a => W / 2 + (a - p.real) * per, at = x(Math.max(p.real - 5.2, Math.min(p.real + 5.2, p.age)));
  const years = Array.from({ length: 13 }, (_, i) => p.real - 6 + i), s = 1.12;
  const mood = p.delta <= -1 ? ['happy', 'go'] : p.delta >= 1 ? ['half', 'rest'] : ['open', 'ease'];
  return `<svg class="ruler" viewBox="0 0 ${W} 152" aria-hidden="true">
<path d="M${W / 2} 22V${base}" stroke="#fff" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round"/>
<text x="${W / 2}" y="14" text-anchor="middle" class="rt b">you, ${p.real.toFixed(1)}</text>
<rect x="${(at - 2 * per).toFixed(1)}" y="${base - 15}" width="${4 * per}" height="15" rx="7.5" style="fill:var(--violet-tint);stroke:var(--ink)" stroke-width="2"/>
<path d="M6 ${base}H${W - 6}" style="stroke:var(--ink)" stroke-width="6" stroke-linecap="round"/><path d="M6 ${base}H${W - 6}" stroke="#fff" stroke-width="2.5" stroke-linecap="round"/>
${years.map(y => `<path d="M${x(y)} ${base + 5}v${y % 2 ? 4 : 7}" stroke="#fff" stroke-width="2" stroke-linecap="round"/>${y % 2 ? '' : `<text x="${x(y)}" y="${base + 26}" text-anchor="middle" class="rt">${y}</text>`}`).join('')}
<g transform="translate(${(at - 28 * s).toFixed(1)} ${(base - 15 - 55.5 * s).toFixed(1)}) scale(${s})">@TOR(${mood})</g></svg>`;
}
const gap = p => {
  const d = p.delta, word = d < 0 ? 'younger' : 'older';
  return `<p class="agegap"><span class="chip${d <= -.5 ? ' lime' : d >= .5 ? ' sun' : ''}">${d ? ARROW(d > 0) : ''}${d ? `${one(d)} years ${word}` : 'The same'}</span> <span>${d ? 'than' : 'as'} your real age, ${p.real.toFixed(1)}</span></p>`;
};
const hero = (p, v) => `<div class="heroblock agehero ${v}">${v === 'a' ? twist(p) : ruler(p)}
<p class="agenum" aria-label="Body age ${p.age} years, an estimate"><b class="hero">${p.age.toFixed(1)}</b> <span>years</span> <span class="chip est">estimate</span></p>${gap(p)}
${v === 'b' ? '<div class="legend onv" aria-hidden="true"><span><i class="band"></i>give or take 2 years</span><span><i class="dash"></i>your real age</span></div>'
    : '<div class="legend onv" aria-hidden="true"><span><i class="lime"></i>a rung that takes years</span><span><i class="sunk"></i>one that adds</span></div>'}
<p class="agenote">Give or take 2 years, so watch the trend more than the number. Not a medical test.</p></div>`;
// 1x plus `times` the difference between the 30 days and the 6 months. 1.3 is the best match of report fuel-f554a11d.
const pace = (p, times = 1.3) => {
  const x = Math.max(-1, Math.min(3, Math.round((1 + times * (p.month - p.age)) * 10) / 10)), word = x < .95 ? 'were better than' : x > 1.05 ? 'were worse than' : 'matched';
  return `<div class="card bcard"><div class="micro">Pace of ageing: your last 30 days against your 6 months</div><h2>${x.toFixed(1)}x. Your last 30 days ${word} your 6 months.</h2>
<div class="rbar pacebar" role="img" aria-label="Pace ${x.toFixed(1)}x, on a line from minus 1x to 3x"><div class="rtrack"></div><i class="onex"></i><div class="mk" style="left:calc(${(x + 1) / 4 * 100}% - 6px)">${ARROW(false)}</div></div>
<div class="ends ends3" aria-hidden="true"><span>−1x, slower</span><span>1x</span><span>3x, faster</span></div>
<div class="rsums"><div class="rsum"><span>Last 6 months</span><b>${p.age.toFixed(1)} years</b></div><div class="rsum"><span>Last 30 days alone</span><b>${p.month.toFixed(1)} years</b></div></div>
<p class="note">At 1x your body ages a year in a year. Pace tells how the last month went, not what comes next.</p></div>`;
};
const lead = p => {
  const [a, b] = p.rows, off = r => r.years < 0;
  if (off(a) && off(b) && a.years - b.years > -.5) return `${a.name} and ${b.name.toLowerCase()} take off the most.`;
  return `${a.name} ${off(a) ? 'takes off' : 'adds'} the most: ${one(a.years)} years.`;
};
/* the name, its unit, and the two means: 6 months, which the age uses, and the last 30 days */
const label = r => `<span class="nm">${r.name}${r.note || r.unit ? `<small>${r.note || r.unit}</small>` : ''}${r.six == null ? '' : `<span class="two"><span>6 months <b>${r.six}</b></span><span>30 days <b>${r.month}</b></span></span>`}</span>`;
/* A: one plain row for each input, with a chip that says how many years */
const arow = (r, years) => `<${r.opens ? 'button' : 'div'} class="row arow"${r.opens ? ' data-a="cardOpen"' : ''}>${tile(r.id)}${label(r)}<span class="hend">${years}${r.opens ? '@CHEV' : '<i class="nochev"></i>'}</span></${r.opens ? 'button' : 'div'}>`;
const movesA = p => `<div class="card bcard moves"><div class="micro">Years each one adds or takes, biggest first</div><h2>${lead(p)}</h2>
<div class="arows">${p.rows.map(r => arow(r, r.years == null ? '<span class="chip dashed">no reading</span>' : chip(r.years))).join('')}${p.band ? arow(p.band, chip(p.band.years)) : ''}${arow(HRV, '<span class="chip">not counted</span>')}</div>
<p class="note">The years come from your 6 months. ${p.band ? 'The level from your band is the last of them. ' : ''}Heart rate variability is shown, not counted.</p></div>`;
/* B: the same as bars on one line of years, 2 each way. That is the drawing's scale, not a limit of the rule */
const pct = v => (Math.max(-2, Math.min(2, v)) + 2) / 4 * 100;
const bar = r => `<div class="ybar" role="img" aria-label="${r.name}, ${says(r.years)} years"><i class="track"></i>${
  r.years ? `<i class="fill ${tone(r.years)}" style="left:${pct(Math.min(0, r.years))}%;width:${Math.abs(pct(r.years) - 50)}%"></i>` : ''}<i class="zero"></i></div>`;
const brow = r => `<${r.opens ? 'button' : 'div'} class="row brow2"${r.opens ? ' data-a="cardOpen"' : ''}><span class="btop">${tile(r.id, 32)}${label(r)}<b class="yrs">${r.years == null ? 'no reading' : says(r.years)}</b>${r.opens ? '@CHEV' : '<i class="nochev"></i>'}</span>${r.years == null ? '<div class="ybar"><i class="track dashed"></i><i class="zero"></i></div>' : bar(r)}</${r.opens ? 'button' : 'div'}>`;
const movesB = p => `<div class="card bcard moves"><div class="micro">Years each one adds or takes, biggest first</div><h2>${lead(p)}</h2>
<div class="legend" aria-hidden="true"><span><i class="lime"></i>takes years</span><span><i class="sunk"></i>adds years</span></div>
<div class="ends ends3 yaxis" aria-hidden="true"><span>2 years younger</span><span>0</span><span>2 years older</span></div>
 <div class="arows">${p.rows.map(brow).join('')}${p.band ? brow(p.band) : ''}<button class="row brow2" data-a="cardOpen"><span class="btop">${tile('hrv', 32)}${label(HRV)}<b class="yrs">not counted</b>@CHEV</span></button></div>
<p class="note">The years come from your 6 months. ${p.band ? 'The level from your band is the last of them. ' : ''}Heart rate variability is shown, not counted.</p></div>`;
const help = p => `<div class="card bcard"><div class="micro">What would help most</div><h2>${p.help[0]}</h2><p class="rline">${p.help[1]}</p><button class="row" data-a="cardOpen"><span class="nm">${p.help[2]}</span>@CHEV</button></div>`;
// What body age equal to real age means. Sergio's message of Jan 1, 2027 says the health targets. Both are drawn.
const SAME_AS = {
  targets: 'When every row just meets its target for good health, your body age equals your real age. A row that beats its target takes years, and one that falls short adds years. They can cancel out.',
  typical: 'When every row matches a typical man of your age, your body age equals your real age. A row that beats his takes years, and one that falls short adds years. They can cancel out.',
};
const what = (open, same = 'targets', band = false) => `<details class="card bcard openrow"${open ? ' open' : ''}><summary>What body age is@CHEV</summary>
<p>An estimate of the age your sleep, movement and fitness give your body. It comes from published studies of large groups. It is not a medical test.</p>
<p>${SAME_AS[same]}${band ? ' The level you set from your band comes on top, as a row of its own.' : ''}</p>
<p>The age uses your last 6 months and changes on Sundays. The pace sets your last 30 days against them. Other apps use other studies, so their age can differ from this one by years.</p></details>`;
/* the place to type the age his band's app shows, so that mTOR's level follows it. state: closed, open, wrong or set */
const level = state => {
  const field = (value, bad) => `<label class="lab" for="lv">Age in your band’s app, in years</label><input id="lv" class="fld${bad ? ' bad' : ''}" inputmode="decimal" value="${value}" placeholder="37.4">${bad ? '<p class="err">Type an age between 18 and 100, such as 37.4.</p>' : ''}`;
  const body = state === 'set'
    ? '<p><b>Level set to 37.4 on Jan 15.</b> mTOR read 37.1 that day, so every age now shows 0.3 years older. It is the last row of the list above.</p><button class="textbtn undo">Undo</button><p>Type a new one whenever your band shows another age.</p>' + field('', false) + '<button class="btn full" style="margin-top:12px">Set the level</button>'
    : '<p>mTOR works out this age by its own rule. If your band’s app shows an age too, type it here. mTOR moves its level to it, and goes on from there by its own rule.</p>' + field(state === 'wrong' ? '374' : state === 'open' ? '37.4' : '', state === 'wrong') + '<button class="btn full" style="margin-top:12px">Set the level</button><p class="muted">Last set: never. The age stays an estimate either way.</p>';
  return `<details class="card bcard openrow"${state === 'closed' || state === 'wasset' ? '' : ' open'}><summary>Match it to your band@CHEV</summary>${body}</details>`;
};
const top = (sub = 'Worked out on Sunday, Jan 13') => `<div class="readytop pagetop"><button class="btn round" data-a="cardClose" data-back aria-label="Back to Today">@BACK</button><div><div class="micro">${sub}</div><h1>Body age</h1></div></div>`;
const pageOf = (p, v, { open = false } = {}) => `${top()}<div class="pcols broad ba">${hero(p, v)}${pace(p)}<div class="pright">${v === 'a' ? movesA(p) : movesB(p)}</div>${p.help ? help(p) : ''}${level(p.band ? 'wasset' : 'closed')}${what(open, 'targets', !!p.band)}</div>`;

/* the states with no age */
const none = (title, words, more) => `${top('Not worked out yet')}<div class="pcols broad ba"><div class="heroblock agehero a">${twist(null)}<p class="agenone">${title}</p><p class="agenote">${words}</p>${more.button || ''}</div>${more.rest || ''}${what(false)}</div>`;
const TOO_LITTLE = none('No body age yet.', 'It needs 90 days of sleep and steps, and of resting heart rate or VO2 max. You have 38. The first age comes on Sunday, Mar 10, if you keep wearing your watch.', {
  rest: `<div class="card bcard"><div class="micro">What it has so far</div><h2>38 of the 90 days it needs.</h2><div class="dbar2" role="img" aria-label="38 of 90 days"><i style="width:${38 / 90 * 100}%"></i></div>
<div class="rsums"><div class="rsum"><span>Sleep</span><b>38 of 90 days</b></div><div class="rsum"><span>Steps</span><b>38 of 90 days</b></div><div class="rsum"><span>Resting heart rate</span><b>38 of 90 days</b></div><div class="rsum"><span>VO2 max</span><b>2 readings</b></div></div></div>` });
const NO_BIRTH = none('Body age needs your birth date.', 'mTOR may not read it from Apple Health yet. It compares your body age with your real one, and VO2 max is judged by age.', {
  button: '<button class="btn pri full" style="margin-top:14px">Allow it in Health</button>',
  rest: '<div class="card bcard tight"><button class="row"><span class="nm">Type your birth date instead<small>In Settings, under You</small></span>@CHEV</button></div>' });

const STYLE = `${ICON_CSS}
.ba .chip{display:inline-flex;align-items:center;gap:4px;min-height:26px;padding:0 8px;margin:0}
.ba .chip svg{flex:none;width:12px;height:10px;fill:var(--ink);stroke:var(--ink);stroke-width:1.5;stroke-linejoin:round}
.ba .chip.dashed{border-style:dashed;background:var(--card);color:var(--muted)}
.agehero{padding:16px}
.agehero svg.twist,.agehero svg.ruler{display:block;width:100%;max-width:440px;height:auto;margin:0 auto 10px}
.agehero .rt{font:500 14px var(--sans);fill:#fff}.agehero .rt.b{font-weight:700}
.agenum{margin:0;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 8px}.agenum .hero{font-size:calc(56px * var(--grow))}.agenum>span{font-size:var(--f-title);font-weight:700}.agenum .chip.est{align-self:center;font-size:var(--f-note)}
.agegap{margin:8px 0 0;display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-weight:700}
.agenote{margin:10px 0 0;line-height:1.4}.agenone{margin:4px 0 0;font:800 var(--f-sheet)/1.1 var(--display);letter-spacing:-.02em}
.legend.onv{color:#fff;margin-top:10px}.legend.onv i.lime{background:var(--lime)}.legend.onv i.band{background:var(--violet-tint);border-radius:5px}.legend.onv i.dash{width:14px;height:0;border:0;border-top:2px dashed #fff;background:none}
.pacebar{margin-top:12px}.pacebar .mk svg{display:block;width:12px;height:10px;fill:var(--ink)}.pacebar .onex{position:absolute;left:calc(50% - 1px);top:6px;width:2px;height:24px;background:var(--ink)}
.ends3>span{flex:1}.ends3>span:nth-child(2){text-align:center}.ends3>span:last-child{text-align:right}
.ba .bcard .note{color:var(--muted);line-height:1.4}
.arows{margin-top:10px}
.ba .bcard .row.arow,.ba .bcard .row.brow2{display:flex;width:100%;margin:0;padding:10px 0;min-height:56px;border-top:2px solid var(--violet-tint);align-items:center;gap:12px;text-align:left}
.arows>.row:first-child{border-top:0}
.arow .nm,.brow2 .nm{flex:1 1 0;min-width:0;font-weight:700}.arow .nm small,.brow2 .nm small{display:block;font-weight:400;color:var(--muted);font-size:var(--f-text);line-height:1.3}.two{display:flex;flex-wrap:wrap;gap:0 14px;font-weight:400;line-height:1.35}.two b{font-weight:700}.two>span{white-space:nowrap}
.arow .hend{display:flex;align-items:center;gap:8px;margin-left:auto}.ba svg.chev{flex:none;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.nochev{flex:none;width:18px}
.ba .bcard .row.brow2{display:block}.btop{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}.brow2 .nm{flex:1 1 calc(150px * var(--grow));min-width:min-content;overflow-wrap:normal}.brow2 .yrs{margin-left:auto}.yrs{flex:none;font-weight:700;white-space:nowrap}
.ybar{position:relative;height:16px;margin:8px 0 2px}.ybar i{position:absolute;top:2px;height:12px}
.ybar .track{left:0;right:0;top:6px;height:4px;border-radius:2px;background:var(--violet-tint)}.ybar .track.dashed{background:none;border-top:2px dashed var(--ink);height:0;top:7px}
.ybar .fill{border:2px solid var(--ink);border-radius:6px}.ybar .fill.lime{background:var(--lime)}.ybar .fill.sun{background:var(--sun)}
.ybar .zero{left:calc(50% - 1px);top:0;width:2px;height:16px;background:var(--ink)}
.yaxis{margin-top:10px;color:var(--muted);font-size:var(--f-note)}
.legend i.sunk{background:var(--sun)}.legend i.trk{background:var(--card)}
.dbar2{height:14px;margin-top:12px;border:2px solid var(--ink);border-radius:999px;background:var(--card);overflow:hidden}.dbar2 i{display:block;height:100%;background:var(--lilac);border-right:2px solid var(--ink)}
.lab{display:block;margin:12px 0 6px;font-weight:700}.fld{display:block;width:100%;height:48px;padding:0 14px;border:2px solid var(--ink);border-radius:14px;background:var(--card);font:500 16px var(--sans);color:var(--ink)}.fld.bad{background:var(--coral-tint)}.err{margin:6px 0 0!important;font-weight:700}.openrow p.muted{margin:10px 0 0;color:var(--muted)}.ba .textbtn.undo{display:block;min-height:44px;margin:0 0 6px;padding:0;border:0;background:none;font:700 16px var(--sans);color:var(--ink);text-decoration:underline}
.bcard.tight{padding-top:4px;padding-bottom:4px}.bcard.tight .row{margin-top:0;padding-top:0;width:100%;display:flex;align-items:center;justify-content:space-between;text-align:left}
.bcard.tight .nm small{display:block;font-weight:400;color:var(--muted)}
.hread>.hi{margin-right:2px}.numrow>.hi{margin-right:2px}.numrow.off>.hi{opacity:.55}
${TWIST_CSS}`;

/* ---------- the shots ---------- */
const browser = await chromium.launch(), OLD_AGE = ART.age;
const notes = [];
/** Waits for Today, drawn on the made-up day. */
async function today(width, height) {
  const page = await open(browser, { width, height, style: STYLE });
  await page.evaluate(t => window.fuelBody(t), JSON.stringify(bodyDay(DAY)));
  await page.locator('.hread').first().waitFor();
  return page;
}
/** What is cut off, runs past its card or is too small to read, in the page as it stands. */
const faults = (page, name, width) => page.evaluate(([name, width]) => {
  const bad = [], app = document.querySelector('#app');
  if (document.documentElement.scrollWidth > width) bad.push(`scrolls sideways (${document.documentElement.scrollWidth})`);
  let least = 99;
  for (const el of app.querySelectorAll('*')) {
    if (el.closest('svg') || el.closest('.sr') || !el.getClientRects().length) continue;
    const text = [...el.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
    if (!text) continue;
    const r = el.getBoundingClientRect(), size = parseFloat(getComputedStyle(el).fontSize), box = el.closest('.card,.heroblock,.cell');
    least = Math.min(least, size);
    if (size < 14) bad.push(`${el.textContent.trim().slice(0, 24)}: ${size} px`);
    if (box && (r.right > box.getBoundingClientRect().right - 1 || r.left < box.getBoundingClientRect().left)) bad.push(`${el.textContent.trim().slice(0, 24)}: past its card`);
    if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflow !== 'visible') bad.push(`${el.textContent.trim().slice(0, 24)}: cut off`);
  }
  for (const r of app.querySelectorAll('.arow,.brow2')) {
    const end = r.querySelector('.yrs,.chip'), e = end && end.getBoundingClientRect();
    for (const v of r.querySelectorAll('.two>span,.nm small')) { const b = v.getBoundingClientRect(); if (e && b.right > e.left + 1 && b.left < e.right - 1 && b.bottom > e.top + 1 && b.top < e.bottom - 1) bad.push(`${v.textContent.trim().slice(0, 24)}: under the years`); }
  }
  for (const b of app.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (r.height && r.height < 44) bad.push(`${b.textContent.trim().slice(0, 24)}: ${Math.round(r.height)} high`); }
  return `${name} (${width} wide): ${Math.round(app.getBoundingClientRect().height)} high, smallest text ${least}${bad.length ? ', FAULTS: ' + [...new Set(bad)].join('; ') : ', nothing cut off'}`;
}, [name, width]);
/** A Body age page, or any page put in the app's frame. Whole length, never shorter than the screen. */
async function shot(name, html, { width = 390, height = 844, grow = 1, scale = 2, clip, until } = {}) {
  const context = await open(browser, { width, height, style: STYLE });
  const page = context;
  await page.evaluate(t => window.fuelBody(t), JSON.stringify(bodyDay(DAY)));
  await page.locator('.hread').first().waitFor();
  await page.evaluate(g => { document.documentElement.style.setProperty('--grow', g); document.documentElement.classList.toggle('grown', g > 1); }, grow);
  await page.evaluate(({ html }) => {
    const run = h => h.replace(/@CHEV/g, CHEV).replace(/@BACK/g, chevron(-1)).replace(/@TOR\((\w+),(\w+)\)/g, (_, eyes, arms) => torShapes('', 'lime', eyes, { arms }));
    document.querySelector('#app').innerHTML = run(html); window.scrollTo(0, 0);
  }, { html });
  notes.push(await faults(page, name, width));
  const high = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.max(height, high) });
  const box = clip && await page.locator(clip).boundingBox();
  const end = until && await page.locator(until).boundingBox(); // the page down to this part, and no further
  await page.screenshot({ path: work + name + '.png', ...(box && { clip: { x: 0, y: Math.max(0, box.y - 14), width, height: box.height + 30 } }), ...(end && { clip: { x: 0, y: 0, width, height: end.y + end.height } }) });
  await page.context().close();
  return { name, width };
}
/** Today with the Body age row at the foot of its list. icons: every row gets its drawing, as in pull request 350. */
const AGE_ROW = (value, small, chipHtml, icon) => `<button class="row hread" data-a="cardOpen" data-id="age">${icon ? tile('age') : ''}<span class="nm">Body age<small>${small}</small></span><span class="hend"><span class="val"><b>${value}</b></span>${chipHtml}@CHEV</span></button>`;
const ROWS = {
  age: ['37.1', 'estimate, against real age', `<span class="chip lime">${ARROW(false)}<span>2.9</span></span>`],
  notYet: ['––', '38 of the 90 days it needs', ''],
  noBirth: ['––', 'needs your birth date', ''],
};
async function todayShot(name, { width = 390, height = 844, icons = false, rows = ['age'], clip = '.tcells', whole = false } = {}) {
  const page = await today(width, height);
  await page.evaluate(({ rows, icons, tiles }) => {
    const list = document.querySelector('.hrows');
    for (const html of rows) list.insertAdjacentHTML('beforeend', html.replace(/@CHEV/g, CHEV));
    if (icons) for (const r of list.querySelectorAll('.hread')) if (tiles[r.dataset.id] && !r.querySelector('.hi')) r.querySelector('.nm').insertAdjacentHTML('beforebegin', tiles[r.dataset.id]);
  }, { rows: rows.map(k => AGE_ROW(...ROWS[k], icons || k === 'age')), icons, tiles: Object.fromEntries(['hrv', 'resting', 'breathing', 'onTime', 'steps', 'burn'].map(id => [id, tile(id)])) });
  notes.push(await faults(page, name, width));
  const high = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.setViewportSize({ width, height: Math.max(height, high) });
  const box = !whole && await page.locator(clip).boundingBox();
  await page.screenshot({ path: work + name + '.png', ...(box && { clip: { x: Math.max(0, box.x - 16), y: Math.max(0, box.y - 12), width: Math.min(width, box.width + 32), height: box.height + 20 } }) });
  await page.context().close();
  return { name, width: box ? Math.min(width, Math.round(box.width + 32)) : width };
}
/** The list behind Edit, with Body age as a row he can drag or hide. */
async function editShot(name) {
  const page = await today(390, 844);
  await page.evaluate(() => editNumbers());
  await page.locator('#numlist .numrow').first().waitFor();
  await page.evaluate(icon => {
    const list = document.querySelector('#numlist'), rows = [...list.querySelectorAll('.numrow')], last = rows.filter(r => !r.classList.contains('off')).pop(), row = last.cloneNode(true);
    row.dataset.id = 'age'; row.querySelector('.nm').textContent = 'Body age'; row.querySelector('.nm').insertAdjacentHTML('beforebegin', icon); last.after(row);
  }, tile('age', 28));
  const box = await page.locator('#numlist').boundingBox();
  await page.screenshot({ path: work + name + '.png', clip: { x: box.x - 10, y: box.y - 12, width: box.width + 22, height: box.height + 24 } });
  await page.context().close();
  return { name, width: Math.round(box.width + 22) };
}
/** Puts shots side by side under a title, each with its caption. `show` is the width a shot is shown at. */
async function sheet(file, title, lead, shots, extra = '') {
  const img = s => `<figure><figcaption><b>${s.cap}</b>${s.sub ? `<small>${s.sub}</small>` : ''}</figcaption><img width="${s.show || s.width}" src="data:image/png;base64,${readFileSync(work + s.name + '.png').toString('base64')}"></figure>`;
  const page = await browser.newPage({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:"Bricolage Grotesque";font-weight:800;src:${font('bricolage-grotesque-latin-800.woff2')}}
@font-face{font-family:"DM Sans";font-weight:400;src:${font('dm-sans-latin-400.woff2')}}@font-face{font-family:"DM Sans";font-weight:700;src:${font('dm-sans-latin-700.woff2')}}
:root{${COLOURS}}*{box-sizing:border-box;margin:0}body{font:16px/1.35 "DM Sans";color:#14102B;background:#EDE6FB;width:max-content}
#b{padding:28px 28px 32px}h1{font:800 36px/1.1 "Bricolage Grotesque";letter-spacing:-.02em}h1+p{margin:6px 0 20px;max-width:75ch}
.row{display:flex;gap:24px;align-items:flex-start}figcaption{margin-bottom:8px;min-height:44px}figcaption small{display:block;font-size:14px;color:#4A4563;max-width:46ch}
img{display:block;border-radius:14px}${ICON_CSS}${extra.css || ''}</style><div id="b"><h1>${title}</h1><p>${lead}</p>${extra.html || ''}<div class="row">${shots.map(img).join('')}</div></div>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#b').screenshot({ path: out + file });
  await page.close();
}
const cap = (shot, cap, sub, show) => ({ ...shot, cap, sub, ...(show && { show }) });

/* ---------- round 3: three twists, each with its colour for "adds years" ---------- */
const heroT = (p, t) => {
  const words = `<p class="agenum" aria-label="Body age ${p.age} years, an estimate"><b class="hero">${p.age.toFixed(1)}</b> <span>years</span> <span class="chip est">estimate</span></p>${gap(p)}${legend(p, t)}`;
  return `<div class="heroblock agehero tw tw${t.n}">${t.n === 1 ? `<div class="side">${t.draw(p)}<div>${words}</div></div>` : t.draw(p) + words}
<p class="agenote">Give or take 2 years, so watch the trend more than the number. Not a medical test.</p></div>`;
};
const topOf = (p, t) => `${top()}<div class="pcols broad ba tw${t.n}">${heroT(p, t)}<div class="pright">${movesA(p)}</div></div>`;
const RESULTS = [[YOUNGER, 'Younger'], [SAME, 'The same'], [OLDER, 'Older']];
async function twists() {
  const first = [];
  for (const t of TWISTS) {
    const three = [];
    for (const [p, word] of RESULTS) three.push(cap(await shot(`twist-${t.n}-${word[0]}`, topOf(p, t), { until: '.arow:nth-child(6)' }), word, `${p.age.toFixed(1)} at a real age of ${p.real.toFixed(1)}`));
    first.push(cap(three[0], `${t.n}: ${t.name}`, `${t.adds} for what adds years`));
    await sheet(`${14 + t.n}-twist-${t.n}.png`, `Twist ${t.n}: ${t.name[0].toLowerCase() + t.name.slice(1)}`, `${t.lead} The top of the page on an iPhone, 390 points wide, with the first six rows of the list. The pace card, which stands between them, is left out. Made-up numbers.`, three);
  }
  await sheet('14-three-twists.png', 'Three twists for the top of the page', 'Each with its own colour for "adds years", in the twist and in the chips of the rows. The same made-up man of 40 whose body age is 37.1.', first);
  // twist 1 where it is tightest, and after the level is set: the words go under the twist when they do not fit beside it
  const t1 = TWISTS[0], few = { until: '.arow:nth-child(3)' };
  await sheet('19-twist-1-narrow.png', 'Twist 1 on the narrowest iPhone, at the largest text, and after the level', 'When the words do not fit beside the twist, they go under it. The level he set from his band counts in the key, so its two sums give the years beside the age. Made-up numbers.', [
    cap(await shot('twist-1-320', topOf(YOUNGER, t1), { width: 320, height: 568, ...few }), '320 wide, usual text'), cap(await shot('twist-1-320-large', topOf(YOUNGER, t1), { width: 320, height: 568, grow: 1.2, ...few }), '320 wide, largest text'),
    cap(await shot('twist-1-390-large', topOf(YOUNGER, t1), { grow: 1.2, ...few }), '390 wide, largest text'), cap(await shot('twist-1-level', topOf(LEVELLED, t1), few), 'After the level is set', 'takes 4.0, adds 1.4: 2.6 years younger')]);
  const rows = [], big = [];
  for (const [name, art, words] of [['before', OLD_AGE, 'Round 2'], ['now', slim(), 'Now: one strand over the other']]) {
    ART.age = art; big.push(`<div>${tile('age', 96)}${tile('age', 36)}</div>`);
    rows.push(cap(await todayShot(`today-slim-${name}`, { rows: ['age'], clip: '.hread[data-id="age"]' }), words));
  }
  ART.age = OLD_AGE;
  await sheet('18-slim-twist.png', 'The slim twist for the row on Today', 'Large, at 36 points, and in its row. It matches all three twists: two strands, one over the other. It does not show the result: the chip beside the age does.', rows, {
    css: `.big{display:flex;gap:24px;margin-bottom:20px}.big div{width:${rows[0].width}px;display:flex;align-items:center;gap:14px}`, html: `<div class="big">${big.join('')}</div>` });
}

try {
  await twists();
  if (process.argv[3] === 'twists') { await browser.close(); console.log(notes.join('\n')); process.exit(0); }
  // 1. The two versions, on an iPhone
  await sheet('01-two-versions.png', 'Body age: two versions of the page', 'An iPhone, 390 points wide, whole length. A made-up man of exactly 40 whose body age is 37.1.', [
    cap(await shot('a-390', pageOf(YOUNGER, 'a')), 'A: the twist', 'recommended'), cap(await shot('b-390', pageOf(YOUNGER, 'b')), 'B: Tor on the line of years')]);
  // 2. The picture changes with the result
  const heroOnly = (p, v) => `<div class="pcols ba">${hero(p, v)}</div>`;
  const three = [];
  for (const v of ['a', 'b']) for (const [p, word] of [[YOUNGER, 'Younger'], [SAME, 'About the same'], [OLDER, 'Older']]) {
    three.push(cap(await shot(`hero-${v}-${word[0]}`, heroOnly(p, v), { clip: '.agehero' }), `${v.toUpperCase()}: ${word.toLowerCase()}`, `${p.age.toFixed(1)} at a real age of ${p.real.toFixed(1)}`));
  }
  await sheet('02-the-picture-changes.png', 'The picture changes with the result', 'Three made-up men of 40. A: a lime rung takes years, a yellow one adds, and the lime ends are longer the younger the body. B: Tor stands at the body age, and his arms and eyes follow.', three);
  // 3. The icons
  const cell = ([id, name, whatIs, why, isNew]) => `<div class="ic"><div class="pair">${tile(id, 88)}${tile(id, 36)}</div><p><b>${name}</b>${isNew ? ' <i>new</i>' : ''}<br>${whatIs}<small>${why}</small></p></div>`;
  await sheet('03-icons.png', 'A biology icon for each input', 'Large, and at 36 points as on the page. Six are from the set of pull request 350, in the same hand. Five are new here.', [], {
    css: '.grid{display:grid;grid-template-columns:repeat(4,250px);gap:26px 20px}.pair{display:flex;align-items:flex-end;gap:14px}.ic p{margin-top:10px}.ic small{display:block;font-size:14px;color:#4A4563}.ic i{font-style:normal;font-size:14px;font-weight:700;border:2px solid #14102B;border-radius:99px;padding:0 7px;background:#fff}',
    html: `<div class="grid">${ICONS.map(cell).join('')}</div>` });
  // 4. On Today
  await sheet('04-on-today.png', 'Where it lives on Today', 'A row of "Health today, against usual", last in the list. He drags or hides it in Edit like the others. A tap opens the page.', [
    cap(await todayShot('today-row'), 'The list as it is now', 'only Body age has a drawing'), cap(await todayShot('today-icons', { icons: true }), 'With the icons of pull request 350', 'if Sergio picks that set'),
    cap(await editShot('today-edit'), 'In Edit', 'a row to drag or hide'), cap(await todayShot('today-states', { rows: ['notYet', 'noBirth'], icons: true }), 'With no age', 'too little data, then no birth date')]);
  // 5. The states
  await sheet('05-states.png', 'With too little data, a missing input, and no birth date', 'Drawn on A, and the second also on B. A dashed line says not yet, as everywhere in the app.', [
    cap(await shot('state-little', TOO_LITTLE), 'Too little data'), cap(await shot('state-partly', pageOf(PARTLY, 'a')), 'One input new, one missing', 'VO2 max is new. Lean mass has no reading'),
    cap(await shot('state-birth', NO_BIRTH), 'No birth date allowed'), cap(await shot('state-partly-b', pageOf(PARTLY, 'b')), 'B: one input new, one missing', 'a dashed line where a bar would be')]);
  // 6. The fold, open, in both answers
  const folded = same => `<div class="pcols ba">${what(true, same)}</div>`;
  await sheet('06-what-body-age-is.png', 'What body age equal to your real age means', 'The fold at the foot of the page, opened. Only its second paragraph changes with the answer. Every other word on the page fits both.', [
    cap(await shot('same-targets', folded('targets'), { clip: 'details' }), 'You meet the health targets', 'what Sergio’s message of Jan 1 asks for, and what the pages draw'),
    cap(await shot('same-typical', folded('typical'), { clip: 'details' }), 'You are like a typical man of your age', 'the other answer')]);
  // 11. The pace, three ways
  const paced = times => `<div class="pcols ba">${pace(YOUNGER, times)}</div>`;
  await sheet('11-three-paces.png', 'The pace, three ways', 'The same made-up month: the last 30 days alone give 36.7, against 37.1 for the 6 months. Every bar runs from minus 1x to 3x.', [
    cap(await shot('pace-13', paced(1.3), { clip: '.bcard' }), 'The difference times 1.3', 'the study’s best match of his old band, and what the pages draw'),
    cap(await shot('pace-1', paced(1), { clip: '.bcard' }), 'The difference once', 'the calm pace as first asked'),
    cap(await shot('pace-2', paced(2), { clip: '.bcard' }), 'The difference twice', 'what the band’s own paper says')]);
  // 12. Setting the level from his band
  const foldOf = inside => `<div class="pcols ba">${inside}</div>`;
  await sheet('12-set-the-level.png', 'Setting the level from his band', 'A fold at the foot of the page. He types the age his band’s app shows, and mTOR moves its level to it. Made-up numbers.', [
    cap(await shot('level-closed', foldOf(level('closed')), { clip: 'details' }), 'Closed', 'as the page opens'), cap(await shot('level-open', foldOf(level('open')), { clip: 'details' }), 'Opened'),
    cap(await shot('level-wrong', foldOf(level('wrong')), { clip: 'details' }), 'A number that cannot be an age'), cap(await shot('level-set', foldOf(level('set')), { clip: 'details' }), 'After it is set', 'with Undo')]);
  // 13. The page once the level is set: the level is a row, so the years still add up
  await sheet('13-after-the-level.png', 'The page after the level is set', 'He typed 37.4 on a day mTOR read 37.1. The 0.3 years is the last row of the list, so the rows still add up to the age. Made-up numbers.', [
    cap(await shot('levelled-a', pageOf(LEVELLED, 'a')), 'A', '2.6 years younger: the rows take 2.9 and the level adds 0.3'), cap(await shot('levelled-b', pageOf(LEVELLED, 'b')), 'B'),
    cap(await shot('levelled-fold', foldOf(what(true, 'targets', true)), { clip: 'details' }), 'What body age is, in that state')]);
  // 7 to 10. iPad mini and computers
  for (const v of ['a', 'b']) {
    const V = v.toUpperCase(), html = pageOf(YOUNGER, v);
    await sheet(`07-${v}-ipad.png`, `${V} on an iPad mini`, 'Upright at 744 by 1133 and sideways at 1133 by 744, each shown at three quarters of its size.', [
      cap(await shot(`${v}-744`, html, { width: 744, height: 1133 }), 'Upright, 744 wide', '', 558), cap(await shot(`${v}-1133`, html, { width: 1133, height: 744 }), 'Sideways, 1133 wide', '', 850)]);
    await sheet(`08-${v}-computer.png`, `${V} on a computer`, 'A small laptop at 1280 by 800 and a 32 inch monitor at 2560 by 1440. The page keeps the width of the other pages opened from Today.', [
      cap(await shot(`${v}-1280`, html, { width: 1280, height: 800 }), '1280 wide', 'shown at three quarters', 960), cap(await shot(`${v}-2560`, html, { width: 2560, height: 1440 }), '2560 wide', 'shown at half', 1280)]);
  }
  // 9. The tightest phone and the largest text, and Today on wider screens
  await sheet('09-largest-text.png', 'The largest text and the narrowest iPhone', 'A at the largest text size the app follows, 1.2 times, at 390 and at 320 points wide.', [
    cap(await shot('a-390-large', pageOf(YOUNGER, 'a'), { grow: 1.2 }), '390 wide, largest text'), cap(await shot('a-320-large', pageOf(YOUNGER, 'a'), { width: 320, height: 568, grow: 1.2 }), '320 wide, largest text'),
    cap(await shot('b-320-large', pageOf(YOUNGER, 'b'), { width: 320, height: 568, grow: 1.2 }), 'B, 320 wide, largest text')]);
  await sheet('10-today-wide.png', 'Today with the row, on wider screens', 'The row sits in the same list at every width. Each is shown smaller than its size.', [
    cap(await todayShot('today-744', { width: 744, height: 1133, icons: true, whole: true }), 'iPad mini upright, 744 wide', '', 520), cap(await todayShot('today-1280', { width: 1280, height: 800, icons: true, whole: true }), 'Laptop, 1280 wide', '', 900)]);
  await todayShot('today-1133', { width: 1133, height: 744, icons: true, whole: true }); await todayShot('today-2560', { width: 2560, height: 1440, icons: true, whole: true });
  await todayShot('today-320', { width: 320, height: 568, icons: true });
} finally { await browser.close(); }
console.log(notes.join('\n'));
