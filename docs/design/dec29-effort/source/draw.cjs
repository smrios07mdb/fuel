// The pictures of docs/design/dec29-effort/README.md. Made-up numbers only. Nothing here changes the app.
//
//   node docs/design/dec29-effort/source/draw.cjs          every picture, into docs/design/dec29-effort/
//   node docs/design/dec29-effort/source/draw.cjs 03       only the pictures whose name starts with 03
//   node docs/design/dec29-effort/source/draw.cjs 01 /tmp/x   also each watch screen by itself, into /tmp/x
//
// Needs Playwright 1.66.1 with its Chromium (the version of test/browser), and nothing else.
//
// Watch: drawings, laid out in points on the 211 by 257 screen of docs/watch-look.md, with its colours and sizes.
// "End workout?" is the picture in docs/look-culture/built/watch, drawn from the watch's own views.
// iPhone and iPad: the app itself, opened from this repo on the made-up phone of test/browser, with the new card
// added to the open page by `card` below.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../../../..') + '/';
const OUT = path.resolve(__dirname, '..') + '/';
const BUILT = ROOT + 'docs/look-culture/built/watch/';
const TODAY = '2030-01-15';
const only = process.argv[2] || '';
const each = process.argv[3];
const want = name => name.startsWith(only);

const font = (file, family, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
const FONTS = font('bricolage-grotesque-latin-800.woff2', 'B', 800) + font('dm-sans-latin-400.woff2', 'D', 400) + font('dm-sans-latin-500.woff2', 'D', 500)
  + font('dm-sans-latin-700.woff2', 'D', 700) + font('dm-mono-latin-500.woff2', 'M', 500);

// ---------- the watch ----------
const WATCH = `
.wt{position:relative;width:211px;height:257px;overflow:hidden;border-radius:50px;font:400 14px/1.2 D,sans-serif;background:var(--g);color:var(--t);text-align:left}
.wt *{box-sizing:border-box}
.wt.L{--g:#FBF7FF;--c:#FFFFFF;--t:#14102B;--m:#4A4563;--ln:#E4DAFF;--edge:2px solid #14102B;--sh:2px 2px 0 #14102B;--todo:#14102B;--on:#14102B;--ont:#FFFFFF;--lock:#F1ECFF}
.wt.K{--g:#000000;--c:#221A47;--t:#FFFFFF;--m:#C3BCE0;--ln:#4B4180;--edge:1px solid #4B4180;--sh:none;--todo:#8C84B8;--on:#FFFFFF;--ont:#14102B;--lock:#000000}
.wt .d{font-family:B;font-weight:800;letter-spacing:-.02em}
.wt .top{display:flex;align-items:center;justify-content:space-between;padding:17px 17px 0;height:31px;font-weight:700}
.wt .tm{font-family:M,monospace;font-weight:500;font-size:12px}
.wt .mu{color:var(--m)}
.wb{display:flex;align-items:center;justify-content:center;gap:6px;height:44px;border-radius:999px;background:var(--c);border:var(--edge);box-shadow:var(--sh);font-weight:700;font-size:15px}
.wb.go{background:#C6F432;color:#14102B}.wt.K .wb.go{border:0}
.wb.off{background:var(--lock);border:1.5px dashed var(--todo);box-shadow:none;color:var(--m)}
.wbs{position:absolute;left:13px;right:13px;bottom:13px;display:flex;gap:6px}.wbs .wb{flex:1}
/* the box the crown turns, as on Log weight and the set screen: lime in Light, a lime edge in Black */
.cbox{position:relative;margin:4px 21px 0 13px;height:72px;border-radius:14px;display:flex;align-items:center;gap:10px;padding:0 14px}
.cbox.on{background:#C6F432;color:#14102B;border:2px solid #14102B;box-shadow:var(--sh)}
.wt.K .cbox.on{background:var(--c);color:#fff;border:2px solid #C6F432}
.cbox.no{background:var(--c);border:1.5px dashed var(--todo)}
.cbox .n{font-size:40px;line-height:1;min-width:26px;text-align:center}
.cbox .w{display:flex;flex-direction:column;gap:1px}.cbox .w b{font-size:16px}
.cbox.on .w span{color:#2B2547}.wt.K .cbox.on .w span{color:var(--m)}
.cbox::after{content:'';position:absolute;right:-9px;top:25px;width:3px;height:22px;border-radius:2px;background:var(--t)}
.wt.K .cbox::after{background:#C6F432}
.lab{display:flex;justify-content:space-between;margin:7px 17px 3px;height:18px;line-height:18px}
/* the two-part switch of Settings */
.sw2{display:flex;gap:2px;margin:0 13px;height:44px;padding:2px;border-radius:999px;background:var(--c);border:var(--edge)}
.sw2 span{flex:1;display:flex;align-items:center;justify-content:center;border-radius:999px;font-weight:700;font-size:15px}
.sw2 .on{background:var(--on);color:var(--ont)}
.sw2 .last{border:1.5px dashed var(--todo)}
/* B: a tile for each number, a row for each word */
.rowb{display:flex;align-items:center;gap:3px;margin:0 13px 4px 15px;height:38px}
.rowb b{width:71px;font-size:14px}
.rowb i{flex:1;height:38px;display:flex;align-items:center;justify-content:center;border-radius:12px;background:var(--c);border:var(--edge);font-style:normal;font-family:B;font-weight:800;font-size:20px}
.big2{display:flex;gap:6px;margin:8px 13px 0}
.big2 div{flex:1;height:76px;border-radius:14px;background:var(--c);border:var(--edge);box-shadow:var(--sh);display:flex;flex-direction:column;align-items:center;justify-content:center}
.big2 .last{border:1.5px dashed var(--todo);box-shadow:none}
.big2 b{font-family:B;font-weight:800;font-size:23px;letter-spacing:-.02em}
.fibre{display:flex;gap:3px;margin:2px 17px 0}.fibre i{flex:1;height:10px;border-radius:4px;border:1.5px solid #14102B;background:repeating-linear-gradient(105deg,#C6F432 0 4px,#14102B 4px 5px)}
.fibre i.no{background:none;border:1.5px dashed var(--todo)}
.tiles{display:grid;grid-template-columns:1fr 1fr;gap:4px 5px;margin:5px 13px 0}
.tile{height:40px;border-radius:12px;background:var(--c);border:var(--edge);padding:0 5px}
.tile b{display:block;font-family:B;font-weight:800;font-size:20px;line-height:20px;letter-spacing:-.02em}.tile span{display:block;line-height:17px;color:var(--m)}
.tile.p{background:#FF9BDD;color:#14102B}.tile.p span{color:#2B2547}.wt.K .tile.p{border:0}
.line{margin:4px 17px 0;height:18px;line-height:18px;white-space:nowrap}
.did{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 11px 0 17px;height:44px;flex:none}
.did b{font-size:16px;white-space:nowrap}.did span{display:flex;align-items:center;white-space:nowrap}
.list>div{display:flex;flex-direction:column;height:100%}.list>div.end{justify-content:flex-end}
.chip{display:inline-block;height:20px;line-height:17px;padding:0 6px;border-radius:999px;background:#FFC736;color:#14102B;border:1.5px solid #14102B;font-weight:700}
.wt.K .chip{border:0;line-height:20px}
.list{position:absolute;left:0;right:0;bottom:66px;overflow:hidden}
.list::after{content:'';position:absolute;left:0;right:0;bottom:0;height:12px;background:linear-gradient(to bottom,transparent,var(--g))}
.pdots{position:absolute;left:0;right:0;bottom:5px;display:flex;justify-content:center;gap:5px}.pdots i{width:5px;height:5px;border-radius:50%;background:var(--ln)}.pdots i.on{background:var(--t)}
.ex{display:flex;flex:none;justify-content:space-between;align-items:center;margin:0 17px;height:30px;border-top:2px solid var(--ln);font-size:16px}
`;
const top = name => `<div class="top"><span>${name}</span><span class="tm">10:19</span></div>`;
const wt = (look, inside) => `<div class="wt ${look}">${inside}</div>`;
const chev = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>';
const WORDS = n => n <= 3 ? 'Easy' : n <= 6 ? 'Moderate' : n <= 8 ? 'Hard' : 'All out';
const sw2 = picked => `<div class="sw2"><span class="${picked === 'no' ? 'on' : ''}">No</span><span class="${picked === 'yes' ? 'on' : 'last'}">Yes</span></div>`;
const caffeine = picked => `<div class="lab"><span class="mu">Caffeine before?</span><span class="mu">Last: yes</span></div>${sw2(picked)}`;

const SCREENS = {
  // A, as it opens: nothing is filled in. The dashed half is what he answered last time, and still needs its tap.
  aOpen: look => wt(look, `${top('How hard?')}
    <div class="cbox no"><b class="d n">?</b><div class="w"><span class="mu">Turn the crown,</span><span class="mu">1 to 10</span></div></div>
    ${caffeine()}<div class="wbs"><div class="wb">Skip</div><div class="wb off">Save</div></div>`),
  // A, answered: one turn of the crown and one tap, then Save.
  aDone: look => wt(look, `${top('How hard?')}
    <div class="cbox on"><b class="d n">7</b><div class="w"><span>of 10</span><b>Hard</b></div></div>
    ${caffeine('yes')}<div class="wbs"><div class="wb">Skip</div><div class="wb go">Save</div></div>`),
  // The same screen opened later, to fix an answer.
  aFix: look => wt(look, `${top('How hard?')}
    <div class="cbox on"><b class="d n">8</b><div class="w"><span>of 10</span><b>Hard</b></div></div>
    <div class="lab"><span class="mu">Caffeine before?</span></div>${sw2('yes')}
    <div class="wbs"><div class="wb">Back</div><div class="wb go">Save</div></div>`),
  // B, first screen: a tap on a number answers and goes on.
  bHard: look => wt(look, `${top('How hard?')}<div style="height:2px"></div>
    <div class="rowb"><b>Easy</b><i>1</i><i>2</i><i>3</i></div><div class="rowb"><b>Moderate</b><i>4</i><i>5</i><i>6</i></div>
    <div class="rowb"><b>Hard</b><i>7</i><i>8</i></div><div class="rowb"><b>All out</b><i>9</i><i>10</i></div>
    <div class="wbs" style="bottom:11px"><div class="wb">Skip</div></div>`),
  // B, second screen: a tap answers and closes.
  bCaffeine: look => wt(look, `${top('Caffeine')}
    <div class="d" style="font-size:20px;line-height:1.1;margin:5px 17px 0">Caffeine before this workout?</div>
    <div class="big2"><div><b>No</b></div><div class="last"><b>Yes</b><span class="mu">last time</span></div></div>
    <div class="wbs"><div class="wb">Skip</div></div>`),
  // Done. `waits`: the iPhone does not have the workout yet, which is usual right after Save. The answer then takes
  // the place of "Saved on the watch", under the chip. The line has the number without its word, so that it fits.
  done: (look, answered = true, waits = false, effort = 7) => wt(look, `${top('Done')}
    <div class="d" style="font-size:20px;height:24px;margin:2px 17px 0">Kitchen day</div>
    <div class="fibre"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="tiles"><div class="tile"><b>38 min</b><span>Time</span></div><div class="tile"><b>5 of 5</b><span>Sets</span></div>
    <div class="tile p"><b>128</b><span>Avg bpm</span></div><div class="tile p"><b>310</b><span>kcal burned</span></div></div>
    ${waits ? `<div style="margin:4px 13px 0"><span class="chip">Not synced</span></div><div class="line mu" style="margin:1px 13px 0">${answered ? `Effort ${effort}. Caffeine: yes.` : 'Saved on the watch'}</div>`
      : `<div class="line mu">✓ Saved to Apple Health</div>${answered ? `<div class="line mu" style="margin-top:0">Effort ${effort}. Caffeine: yes.</div>` : ''}`}
    <div class="wbs" style="bottom:${waits ? 7 : 11}px"><div class="wb go">Close</div></div>`),
  // Today, later that day. The row for the workout saved today is the last row of the list the crown scrolls, so the
  // heading, the chip and the buttons stay as they are. It is one line in a 44 point tap. `long`: a name on two lines with the chip. `end`: scrolled.
  today: (look, { answered = true, long = false, end = false } = {}) => {
    const row = `<div class="did"><b>Kitchen day</b><span class="mu">${answered ? 'Effort 7' : 'Add effort'}${chev}</span></div>`;
    const ex = (name, sets) => `<div class="ex"><b>${name}</b><span class="mu">${sets}</span></div>`;
    const rows = long ? [ex('Sofa lift', '2 × 7'), ex('Banister dip', '3 × 8'), ex('Doormat plank', '2 × 30')] : [ex('Sofa lift', '2 × 7')];
    const head = long ? 152 : 104;
    return wt(look, `${top('Today')}
      <div class="d" style="font-size:24px;line-height:26px;margin:5px 17px 0">${long ? 'Upstairs hallway day' : 'Hallway day'}</div>
      <div class="mu" style="margin:1px 17px 0;font-size:${long ? 14 : 16}px;height:20px;line-height:20px;white-space:nowrap">${long ? '3 exercises, about 30 min' : '1 exercise, about 15 min'}</div>
      ${long ? '<div style="margin:4px 14px 0;display:flex;align-items:center;gap:5px"><span class="chip">Not synced yet</span><span class="mu">1 workout</span></div>' : ''}
      <div class="fibre" style="margin-top:5px">${'<i class="no"></i>'.repeat(long ? 7 : 2)}</div>
      <div class="list" style="top:${head}px"><div class="${end ? 'end' : ''}" style="padding-top:${end ? 0 : 4}px">${rows.join('')}<div class="ex" style="height:0"></div>${row}</div></div>
      <div class="wbs" style="bottom:22px"><div class="wb">Other day</div><div class="wb go">Start</div></div>
      <div class="pdots"><i></i><i class="on"></i><i></i><i></i><i></i></div>`);
  },
};

// ---------- the board ----------
// items: [{ caption, html } or { caption, png, width }], laid out in columns under a title and a note.
async function board(browser, name, title, note, items, columns, style = '') {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
  const css = FONTS + WATCH + style + `
    body{margin:0;background:#F1EAFF;font-family:D,system-ui,sans-serif;color:#14102B}
    #b{width:max-content;padding:24px}
    h1{font-family:B;font-size:26px;margin:0 0 4px}
    .n{font-size:16px;max-width:${Math.max(560, columns * 231 - 20)}px;margin:0 0 18px;line-height:1.35}
    .g{display:grid;grid-template-columns:repeat(${columns},max-content);gap:22px 20px;align-items:start}
    .c{font-weight:700;font-size:16px;margin:0 0 6px;max-width:var(--w);line-height:1.25;min-height:40px;display:flex;align-items:flex-end}
    .shot{display:block;border-radius:12px;outline:2px solid #14102B}
    .wt{outline:2px solid #14102B}`;
  const cell = i => `<div style="--w:${i.width || 211}px"><p class="c">${i.caption}</p>${i.html
    || `<img class="shot" src="data:image/png;base64,${i.png.toString('base64')}" style="width:${i.width}px${i.round ? ';border-radius:50px' : ''}">`}</div>`;
  await page.setContent(`<style>${css}</style><div id="b"><h1>${title}</h1><p class="n">${note}</p><div class="g">${items.map(cell).join('')}</div></div>`);
  await page.evaluate(() => document.fonts.ready);
  // a line on the watch is one line, so words too wide for it would be cut off there
  const cut = await page.evaluate(() => [...document.querySelectorAll('.wt .line')].filter(l => l.scrollWidth > l.clientWidth).map(l => l.textContent));
  if (cut.length) throw new Error('Too wide for one line on the watch: ' + cut.join(' | '));
  await page.locator('#b').screenshot({ path: OUT + name + '.png' });
  if (each) {
    fs.mkdirSync(each, { recursive: true });
    const all = page.locator('.g .wt');
    for (let i = 0; i < await all.count(); i++) await all.nth(i).screenshot({ path: `${each}/${name}-${i + 1}.png` });
  }
  await page.close();
  console.log(name);
}

// ---------- the iPhone: the card, added to the open page ----------
const CARD_CSS = `
.ef{margin:0 0 16px}.ef h2{margin:2px 0 12px}
.ef-grid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}
.ef-grid button{height:48px;border:var(--line);border-radius:var(--r-field);background:var(--card);font-family:var(--display);font-weight:800;font-size:var(--f-card,20px)}
.ef-grid button.on{background:var(--ink);color:var(--white)}
.ef-words{display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;margin:10px 0 0;color:var(--muted)}
.ef-part{margin:14px 0 0;padding:12px 0 0;border-top:2px solid var(--violet-tint)}
.ef-part .micro{margin:0 0 6px}
.ef .seg button{border:2px solid transparent}.ef .seg button.ef-last{border:2px dashed var(--ink)}
.ef .mu{margin:8px 0 0;color:var(--muted)}
.ef-rows .rsum b{font-weight:700}.ef-rows .no{color:var(--muted);font-weight:400}
.ef .btn.sm{margin-top:12px}
.ef-row{margin-top:16px;padding:4px 14px}.ef-row .row{width:100%;min-height:56px}.trn>.ef{grid-column:1/-1}`;
// What the page gets. where: 'finish' the card to answer on, under Workout done in focus mode. 'train' the same card
// at the top of the day on Train. 'row' one row under the open exercise of a day with sets left. 'show' a past answer at the top
// of the day on Train. 'page' a past answer on the workout's page.
function card({ effort, caffeine, where, note }) {
  const word = n => n <= 3 ? 'easy' : n <= 6 ? 'moderate' : n <= 8 ? 'hard' : 'all out';
  const ask = `<div class="card ef"><div class="micro">After lifting</div><h2>${effort ? `${effort} of 10, ${word(effort)}.` : 'How hard was it?'}</h2>
    <div class="ef-grid" role="group" aria-label="How hard it was, 1 to 10">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="${n === effort ? 'on' : ''}" aria-pressed="${n === effort}">${n}</button>`).join('')}</div>
    <div class="ef-words"><span>1 to 3 easy</span><span>4 to 6 moderate</span><span>7 and 8 hard</span><span>9 and 10 all out</span></div>
    <div class="ef-part"><div class="micro">Caffeine before this workout?</div>
    <div class="seg"><button class="${caffeine === false ? 'on' : ''}">No</button><button class="${caffeine === true ? 'on' : 'ef-last'}">Yes</button></div>
    <p class="mu">${note || (caffeine == null ? 'Last time: yes. A tap answers.' : 'Started 5:10 PM. mTOR saved the time.')}</p></div></div>`;
  const none = '<b class="no">Not answered</b>';
  const show = `<div class="card bcard ef ef-rows"><div class="micro">How it felt</div><h2>${effort ? `Effort ${effort} of 10, ${word(effort)}.` : 'Not answered yet.'}</h2>
    <div class="rsum"><span>Caffeine before</span>${caffeine == null ? none : `<b>${caffeine ? 'Yes' : 'No'}</b>`}</div>
    <div class="rsum"><span>Started</span><b>5:10 PM</b></div>
    <button class="btn sm">${effort ? 'Change' : 'Add'}</button></div>`;
  const row = `<div class="card ef ef-row"><button class="row"><span class="nm">How hard was it?<small>Answer when you stop, also with sets left</small></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg></button></div>`;
  for (const old of document.querySelectorAll('.ef')) old.remove();
  const main = document.querySelector('.trn .trmain') || document.querySelector('.trn');
  if (where === 'finish') document.querySelector('.fdone').insertAdjacentHTML('afterend', ask);
  else if (where === 'train') main.insertAdjacentHTML('afterbegin', ask);
  else if (where === 'show') main.insertAdjacentHTML('afterbegin', show);
  else if (where === 'row') main.insertAdjacentHTML('beforeend', row);
  else document.querySelector('.pcols .card').insertAdjacentHTML('afterend', show);
}

(async () => {
  const browser = await chromium.launch();

  if (want('01-watch')) {
    const items = [];
    for (const [look, word] of [['L', 'Light'], ['K', 'Black']]) items.push(
      { caption: `A, as it opens. ${word}`, html: SCREENS.aOpen(look) },
      { caption: `A, after one turn and one tap. ${word}`, html: SCREENS.aDone(look) },
      { caption: `B, first: tap a number. ${word}`, html: SCREENS.bHard(look) },
      { caption: `B, then: tap No or Yes. ${word}`, html: SCREENS.bCaffeine(look) });
    await board(browser, '01-watch', 'After lifting, on the watch: two versions',
      'A is recommended. One screen: the crown sets the number, a tap answers caffeine, Save. Every button is 44 points high. B is two screens and two taps with no Save, but its number tiles are 38 points high and as narrow as 35. Drawings, 211 by 257 points.', items, 4);
  }

  if (want('02-watch-around')) {
    const built = { caption: '1. End workout?, as now', png: fs.readFileSync(BUILT + 'end-light.png'), width: 211, round: true };
    await board(browser, '02-watch-around', 'Where it sits on the watch',
      'The workout is saved first, so the question can never lose it. Skip, or lowering the wrist, stores nothing. Done says the answer back in one line, the effort as a number only, also while the iPhone does not have the workout yet. Later that day the row is the last one of Today’s list. Light look; Black is built from the same layout.', [
        built,
        { caption: '2. After Save workout', html: SCREENS.aOpen('L') },
        { caption: '3. Answered', html: SCREENS.aDone('L') },
        { caption: '4. Done, the usual: not synced yet', html: SCREENS.done('L', true, true) },
        { caption: 'Done, once the iPhone has it', html: SCREENS.done('L') },
        { caption: 'After Skip: Done, as now', html: SCREENS.done('L', false, true) },
        { caption: 'The longest answer, not synced yet', html: SCREENS.done('L', true, true, 10) },
        { caption: 'The longest answer, once the iPhone has it', html: SCREENS.done('L', true, false, 10) },
        { caption: 'Later that day: under the exercises', html: SCREENS.today('L', { answered: false }) },
        { caption: 'A tap on that row: fix it', html: SCREENS.aFix('L') },
        { caption: 'Today with the chip and a long name: as now', html: SCREENS.today('L', { long: true }) },
        { caption: 'The crown turned to the end', html: SCREENS.today('L', { long: true, end: true }) },
      ], 4);
  }

  // The made-up phone of test/browser/phone.mjs, without the test runner, with Kitchen day one set short of done.
  // state: 'short' every set but the last, 'saved' three sets and saved on the watch, 'part' two sets ticked on the
  // iPhone, 'done' every set. site: the website in a browser, which has no Today and no Apple Health.
  async function phone(viewport = { width: 390, height: 844 }, { state = 'short', site = false } = {}) {
    const B = await import(ROOT + 'test/browser/made-up-body.mjs');
    const context = await browser.newContext({ viewport, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== 'http://localhost') return route.abort();
      const file = ROOT + (url.pathname === '/' ? 'index.html' : url.pathname.slice(1));
      return fs.existsSync(file) ? route.fulfill({ path: file }) : route.fulfill({ status: 404 });
    });
    context.on('dialog', dialog => {
      let m = {};
      try { m = JSON.parse(dialog.message()); } catch {}
      dialog.accept(JSON.stringify(m.fuel === 'waiting' ? { ok: true, entries: [] } : { ok: true })).catch(() => {});
    });
    if (!site) await context.addInitScript({ path: ROOT + 'apple/Phone/bridge.js' });
    if (!site) await context.addInitScript(() => localStorage.setItem('fuel.health', '1'));
    const page = await context.newPage();
    page.on('pageerror', e => console.log('error in the page:', e.message));
    await page.clock.setFixedTime(new Date(TODAY + 'T18:20:00'));
    await page.goto('http://localhost/');
    await page.addStyleTag({ content: CARD_CSS });
    await page.evaluate(([text, state]) => {
      addProgram(readProgram(text));
      const b = S.training.blocks['made-up-a'], slots = trSlots(b, 0, 0), start = new Date(today() + 'T17:10:00').getTime();
      let left = { short: 99, done: 99, saved: 3, part: 2 }[state];
      slots.forEach((q, n) => {
        for (let i = 0; i < q.need - (state === 'short' && n === slots.length - 1 ? 1 : 0) && left > 0; i++, left--)
          b.sets.push({ block: 'made-up-a', cycle: 0, day: 0, slot: q.s, set: i, exercise: q.id, name: q.ex.name, weight: 20.41166, reps: 9, done: true, date: today(), at: start + (n * 3 + i) * 5e5 });
      });
      b.times['0|0'] = { start, end: start + 68 * 6e4, ...(state === 'saved' ? { from: 'made-up-entry', health: true } : {}) };
      if (state === 'saved') b.saved = { '0|0': 'made-up-entry' };
      save();
      render();
    }, [fs.readFileSync(ROOT + 'test/browser/made-up-program.json', 'utf8'), state]);
    const day = B.bodyDay(TODAY);
    if (!site) await page.evaluate(text => window.fuelBody(text), JSON.stringify(day));
    return { page, day, B, context };
  }
  async function snap(page) {
    await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); window.scrollTo(0, 0); return document.fonts.ready; });
    const size = page.viewportSize();
    await page.setViewportSize({ width: size.width, height: await page.evaluate(h => Math.max(h, document.documentElement.scrollHeight), size.height) });
    await page.waitForTimeout(150);
    const png = await page.screenshot();
    await page.setViewportSize(size);
    return png;
  }
  // Ticks the last set in focus mode, so that Workout done shows.
  async function finish(page) {
    await page.locator('nav').getByRole('button', { name: 'Train', exact: true }).click();
    await page.getByRole('button', { name: 'Day, focus and program guide' }).click();
    await page.locator('#sheet').getByRole('button', { name: /^Focus/ }).click();
    for (let i = 0; i < 6 && !await page.locator('.fdone').count(); i++) {
      const go = page.locator('.focus .trgo');
      if (await go.count()) await go.first().click();
      else await page.locator('.fnav button').last().click();
      await page.waitForTimeout(200);
    }
    await page.evaluate(() => { const rest = document.querySelector('#rest'); if (rest) rest.style.display = 'none'; });
  }
  // Kitchen day on Train, also once Train has moved on to the next day.
  async function train(page) {
    await page.locator('nav').getByRole('button', { name: 'Train', exact: true }).click();
    await page.evaluate(() => { ui.tr = { b: 'made-up-a', c: 0, d: 0 }; render(); const rest = document.querySelector('#rest'); if (rest) rest.style.display = 'none'; });
  }
  // The page of the workout, opened from My day on Today.
  async function workoutPage({ page, day, B }) {
    if (await page.locator('.focus').count()) await page.locator('.fhead button').click();
    await page.locator('nav').getByRole('button', { name: 'Today', exact: true }).click();
    await page.locator('#myday .row').filter({ hasText: 'Kitchen day' }).first().click();
    await page.evaluate(text => window.fuelBodyWorkout(text), JSON.stringify(B.bodyWorkout(day, 'Strength training')));
    await page.waitForTimeout(200);
  }

  if (want('03-iphone')) {
    const p = await phone(), items = [];
    await finish(p.page);
    await p.page.evaluate(card, { where: 'finish' });
    items.push({ caption: 'Every set done: under Workout done', png: await snap(p.page), width: 300 });
    await p.page.evaluate(card, { where: 'finish', effort: 7, caffeine: true });
    items.push({ caption: 'After two taps. Each tap is saved', png: await snap(p.page), width: 300 });
    await p.context.close();
    const w = await phone(undefined, { state: 'saved' });
    await train(w.page);
    await w.page.evaluate(card, { where: 'train', effort: 7, caffeine: true, note: 'Answered on your watch. Started 5:10 PM.' });
    items.push({ caption: 'Saved on the watch with sets left: on Train', png: await snap(w.page), width: 300 });
    await w.context.close();
    const q = await phone(undefined, { state: 'part' });
    await train(q.page);
    await q.page.evaluate(card, { where: 'row' });
    items.push({ caption: 'On the iPhone with sets left: a row under the exercise', png: await snap(q.page), width: 300 });
    await q.context.close();
    await board(browser, '03-iphone', 'After lifting, on the iPhone',
      'All on the day of the workout. Train has the card once the workout is over: every set done, or saved on the watch. It stays the same card once answered. A workout going on, or stopped early on the iPhone, has one row under the open exercise. Nothing is filled in before a tap, and leaving it alone stores nothing. The app itself on made-up data, with the card added.', items, 4,
      '.n{max-width:1100px}');
  }

  if (want('04-afterwards')) {
    const items = [];
    const p = await phone(undefined, { state: 'done' });
    await workoutPage(p);
    await p.page.evaluate(card, { where: 'page', effort: 7, caffeine: true });
    items.push({ caption: 'iPhone: the workout’s page, from Today', png: await snap(p.page), width: 300 });
    // Train has "How it felt" from the day after the workout. On the day itself it still has the card of picture 03.
    const nextDay = page => page.clock.setFixedTime(new Date('2030-01-16T09:00:00'));
    await nextDay(p.page);
    await train(p.page);
    await p.page.evaluate(card, { where: 'show', effort: 7, caffeine: true });
    items.push({ caption: 'iPhone: the day on Train, a day later', png: await snap(p.page), width: 300 });
    await p.context.close();
    for (const [caption, viewport, width] of [['Website on an iPad mini, upright: a day later', { width: 744, height: 1133 }, 420], ['Website on a computer, 1280 wide: a day later', { width: 1280, height: 800 }, 640]]) {
      const site = await phone(viewport, { state: 'done', site: true });
      await nextDay(site.page);
      await train(site.page);
      await site.page.evaluate(card, { where: 'show', effort: 7, caffeine: true });
      items.push({ caption, png: await snap(site.page), width });
      await site.context.close();
    }
    await board(browser, '04-afterwards', 'Where it shows afterwards',
      'From the day after, an answered day on Train has “How it felt” on every device. A day with no answer has no card there. The workout’s page has the card on the iPhone only: the website has no Today and no Apple Health, so it has no such page.', items, 4, '.n{max-width:1100px}');
  }

  await browser.close();
})();
