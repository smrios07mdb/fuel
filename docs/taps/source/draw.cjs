// The pictures of docs/taps/README.md. Made-up numbers only.
//
//   node docs/taps/source/draw.cjs        every picture, into docs/taps/
//   node docs/taps/source/draw.cjs 08     only the pictures whose name starts with 08
//   python3 docs/taps/source/small.py     then, to bring the files to fewer colours and a smaller size
//
// Needs Playwright with Chromium (1.66.1 drew these). Nothing else to install.
//
// "Now" pictures are the app itself: this opens the repo's index.html on the made-up phone of phone.cjs and takes the
// picture. The proposed screens are drawn in that open page by taps.js, with the app's own styles, fonts and drawings.
// The watch only runs on a Mac, so it is drawn there too, from the Swift code and docs/watch-look.md.
// After each proposed screen it prints every text under the size floor and every contrast under 4.5 to 1.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { ROOT, phone, nav } = require('./phone.cjs');

const OUT = path.resolve(__dirname, '..') + '/';
const TAPS = __dirname + '/taps.js';
const only = process.argv[2] || '';
const want = name => name.startsWith(only);

// Every text under `floor` px and every contrast under 4.5, inside `sel`. Chips and units may be 14, as in the app.
const check = ([sel, floor]) => {
  const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(n => { n /= 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const ground = el => { for (; el; el = el.parentElement) { const s = getComputedStyle(el), b = s.backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; } return 'rgb(255,255,255)'; };
  const small = new Set(), faint = new Set(), root = document.querySelector(sel);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) {
    const text = n.textContent.trim(), el = n.parentElement;
    if (!text || el.closest('style,script,nav') || !el.getClientRects().length) continue;
    const s = getComputedStyle(el), size = parseFloat(s.fontSize);
    if (size < floor) small.add(size + ' "' + text.slice(0, 24) + '"');
    const a = lum(s.color), b = lum(ground(el)), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    if (ratio < 4.5) faint.add(ratio.toFixed(1) + ' "' + text.slice(0, 24) + '"');
  }
  return { small: [...small], faint: [...faint] };
};

(async () => {
  const browser = await chromium.launch();
  const report = async (page, name, sel, floor) => {
    const found = await page.evaluate(check, [sel, floor]);
    console.log(`  ${name}: under ${floor}: ${found.small.join(', ') || 'none'}; under 4.5 to 1: ${found.faint.join(', ') || 'none'}`);
  };
  // The whole screen, as long as it is. `keep`: the screen at its own height, as a wide monitor shows it.
  async function snap(page, { clip, keep } = {}) {
    await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
    if (clip) { // without the tab bar, which lies over the foot of the screen
      const bar = on => page.evaluate(on => { document.querySelector('nav').style.visibility = on ? '' : 'hidden'; }, on);
      await bar(false);
      const png = await page.locator(clip).first().screenshot();
      await bar(true);
      return png;
    }
    const size = page.viewportSize();
    if (!keep) await page.setViewportSize({ width: size.width, height: await page.evaluate(h => Math.max(h, document.documentElement.scrollHeight), size.height) });
    await page.waitForTimeout(150);
    const png = await page.screenshot();
    await page.setViewportSize(size);
    return png;
  }
  // Lays pictures side by side under their captions, and saves the board. items: [{ caption, png, width }]
  async function board(name, title, note, items, columns = 2, wide = 414) {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, deviceScaleFactor: 2 });
    const face = (file, family, weight) => `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/woff2;base64,${fs.readFileSync(ROOT + 'fonts/' + file).toString('base64')})}`;
    const css = face('bricolage-grotesque-latin-800.woff2', 'B', 800) + face('dm-sans-latin-400.woff2', 'D', 400) + `
      body{margin:0;background:#F1EAFF;font-family:D,system-ui,sans-serif;color:#14102B}
      #b{width:max-content;padding:28px}
      h1{font-family:B;font-size:30px;margin:0 0 6px}
      .n{font-size:17px;max-width:${Math.max(columns * wide - 24, 640)}px;margin:0 0 22px;line-height:1.35}
      .g{display:grid;grid-template-columns:repeat(${columns},max-content);gap:26px 24px;align-items:start}
      .c{font-family:B;font-size:18px;margin:0 0 8px;max-width:var(--w)}
      img{display:block;border-radius:14px;outline:2px solid #14102B}img.bare{outline:0;border-radius:0}`;
    const cell = i => `<div style="--w:${Math.max(i.width, 200)}px"><p class="c">${i.caption}</p><img class="${i.bare ? 'bare' : ''}" src="data:image/png;base64,${i.png.toString('base64')}" style="width:${i.width}px"></div>`;
    await page.setContent(`<style>${css}</style><div id="b"><h1>${title}</h1><p class="n">${note}</p><div class="g">${items.map(cell).join('')}</div></div>`);
    await page.evaluate(() => document.fonts.ready);
    await page.locator('#b').screenshot({ path: OUT + name + '.png' });
    await page.close();
    console.log(name);
  }
  const progress = async (page, name) => { await nav(page, 'Progress'); if (name) await page.locator(`#app [data-a="pgOpen"][data-p="${name}"]`).first().click(); };

  // ---------- the watch, drawn at its real size: 211 by 257 points ----------
  let wp;
  const watchPhone = async () => wp || (wp = await phone(browser, { scale: 3, init: [TAPS] }));
  async function watch(caption, what, look, how) {
    const { page } = await watchPhone();
    await page.evaluate(([what, look, how]) => Taps.show(Taps.watch(what, look, how)), [what, look, how]);
    await page.evaluate(() => document.fonts.ready);
    if (how !== 'all' && !what.startsWith('body')) await report(page, `${what} ${look}`, '#art', 14);
    const size = await page.locator('#art').boundingBox();
    return { caption, png: await page.locator('#art').screenshot({ omitBackground: false }), width: Math.round(size.width), bare: true };
  }
  const WATCH = 'Drawn at the watch’s real size, 211 by 257 points, from the Swift code and the watch look. Not taken from a watch.';

  if (want('01-what-opens-nothing')) {
    const p = await phone(browser, { init: [TAPS] });
    await progress(p.page);
    const card = await snap(p.page, { clip: '#muscles .card' });
    await progress(p.page, 'week');
    const week = await snap(p.page, { clip: '#app .card.list' });
    await board('01-what-opens-nothing', 'What looks tappable and opens nothing', 'On main, Dec 27. Watch, Body: the three drawings and the two tiles, marked with a dashed line. Progress: the muscle rows. Day by day: the day rows.', [
      await watch('Watch, Body', 'bodyNow', 'light', 'hits'), { caption: 'Progress, Sets per muscle', png: card, width: 358 }, { caption: 'Progress, Day by day', png: week, width: 358 }], 3, 300);
    await p.context.close();
  }
  if (want('02-watch-body')) {
    await board('02-watch-body', 'Watch, Body: what opens', WATCH + ' Each name and tile gets the small arrow that means “opens a page”, as on Today. Each of the five is 44 points or more.', [
      await watch('Now, Light', 'bodyNow', 'light'), await watch('With arrows, Light', 'body', 'light'), await watch('Now, Black', 'bodyNow', 'black'), await watch('With arrows, Black', 'body', 'black')], 4, 245);
  }
  for (const [name, look, title] of [['03-watch-pages-light', 'light', 'Watch: one short page per score, Light'], ['04-watch-pages-black', 'black', 'Watch: one short page per score, Black']]) {
    if (!want(name)) continue;
    const items = [];
    for (const what of ['sleep', 'atp', 'load']) items.push(await watch(`${Taps_name(what)}, as it opens`, what, look));
    for (const what of ['sleep', 'atp', 'load']) items.push(await watch(`${Taps_name(what)}, the whole page`, what, look, 'all'));
    await board(name, title, WATCH + ' The number, normal for you or not, the week, and one line on what to do. The crown scrolls to the last line.', items, 3, 245);
  }
  if (want('05-watch-more')) {
    await board('05-watch-more', 'Watch: the way back, other days, and a tile', WATCH + ' A tap in the top left corner or a swipe from the left edge goes back to Body. The dashed line is where the tap lands: 60 by 44 points.', [
      await watch('The way back', 'sleep', 'light', 'back'), await watch('Load, under the aim', 'loadUnder', 'light', 'all'), await watch('ATP on a low morning', 'atpEase', 'light', 'all'),
      await watch('The HRV tile’s page', 'hrv', 'light', 'all'), await watch('The HRV tile’s page, Black', 'hrv', 'black', 'all'), await watch('ATP on a low morning, Black', 'atpEase', 'black', 'all')], 3, 245);
  }
  if (want('06-watch-empty')) {
    const items = [];
    for (const [caption, what] of [['Sleep, no night read', 'sleepNone'], ['Sleep, fewer than 7 nights', 'sleepFew'], ['ATP, no score today', 'atpNone'], ['ATP, fewer than 7 nights', 'atpFew'], ['Load, no aim yet', 'loadNoAim'], ['Load, none today', 'loadNone']]) items.push(await watch(caption, what, 'light', 'all'));
    for (const [caption, what] of [['Sleep, no night read, Black', 'sleepNone'], ['ATP, fewer than 7 nights, Black', 'atpFew'], ['Load, no aim yet, Black', 'loadNoAim']]) items.push(await watch(caption, what, 'black', 'all'));
    await board('06-watch-empty', 'Watch: when something is missing', WATCH + ' The page still opens. It says what is missing in one line and what to do in the last. The watch has no page that needs a program.', items, 3, 245);
  }
  if (wp) await wp.context.close();

  // ---------- Progress ----------
  if (want('07-muscle-rows')) {
    const p = await phone(browser, { init: [TAPS] });
    await progress(p.page);
    const items = [{ caption: 'Progress, now', png: await snap(p.page, { clip: '#muscles .card' }), width: 358 }];
    await p.page.evaluate(() => Taps.rows());
    items.push({ caption: 'Progress, each row opens its muscle', png: await snap(p.page, { clip: '#muscles .card' }), width: 358 });
    await progress(p.page, 'muscles');
    items.push({ caption: 'All muscles, now', png: await snap(p.page), width: 390 });
    await p.page.evaluate(() => Taps.rows());
    await report(p.page, 'all muscles', '#app', 16);
    items.push({ caption: 'All muscles, each row opens its muscle', png: await snap(p.page), width: 390 });
    await board('07-muscle-rows', 'Sets per muscle: the rows', 'The app on a made-up phone, and the same screen with the arrow that means “opens a page”. The whole row is the button.', items, 2);
    await p.context.close();
  }
  async function muscle(size, which, { dark, health = true, keep, more } = {}) {
    const p = await phone(browser, { ...size, health, init: [TAPS] });
    await progress(p.page, 'muscles');
    if (dark) await p.page.evaluate(() => Taps.dark());
    await p.page.evaluate(([which, more]) => Taps.muscle(which, more), [which, more || {}]);
    await report(p.page, `${which} ${size.width}${dark ? ' dark' : ''}`, '#app', 16);
    const png = await snap(p.page, { keep });
    await p.context.close();
    return png;
  }
  const IPHONE = { width: 390, height: 844 };
  if (want('08-muscle')) {
    await board('08-muscle', 'One muscle, on iPhone', 'Opened from a row of Sets per muscle. Sets this week against the aim, the last weeks, where the sets came from, and what to add. An exercise row opens its chart in Training.', [
      { caption: 'Light', png: await muscle(IPHONE, 'short', { more: { newData: true } }), width: 390 }, { caption: 'Dark', png: await muscle(IPHONE, 'short', { dark: true }), width: 390 }]);
  }
  if (want('09-muscle-states')) {
    const p = await phone(browser, { program: false });
    await progress(p.page);
    const none = await snap(p.page);
    await p.context.close();
    await board('09-muscle-states', 'One muscle: other weeks, and when something is missing', 'On aim, sets that count half, a muscle never trained, and the first week of a program. With no program, or one without an aim, Progress has no Sets per muscle, so there is nothing to open.', [
      { caption: 'On aim', png: await muscle(IPHONE, 'onaim'), width: 390 }, { caption: 'Sets that count half', png: await muscle(IPHONE, 'half'), width: 390 },
      { caption: 'Never trained', png: await muscle(IPHONE, 'never'), width: 390 }, { caption: 'First week of a program', png: await muscle(IPHONE, 'first'), width: 390 },
      { caption: 'No program: Progress as it is now', png: none, width: 390 }], 3);
  }
  if (want('10-muscle-ipad')) {
    await board('10-muscle-ipad', 'One muscle, on iPad mini 6', 'Two columns, as on the pages behind Today: now and what to add on the left, the weeks and the exercises on the right.', [
      { caption: 'Upright, 744 by 1133', png: await muscle({ width: 744, height: 1133 }, 'short'), width: 744 }, { caption: 'Sideways, 1133 by 744', png: await muscle({ width: 1133, height: 744 }, 'short'), width: 1133 },
      { caption: 'Upright, Dark', png: await muscle({ width: 744, height: 1133 }, 'short', { dark: true }), width: 744 }], 1, 1133);
  }
  if (want('11-muscle-website')) {
    await board('11-muscle-website', 'One muscle, on the website', 'The same two columns, no wider than 1,040 and centred. A 32 inch monitor shows the same page with more room at its sides. Shown at half size.', [
      { caption: 'Small laptop, 1280 by 800', png: await muscle({ width: 1280, height: 800, scale: 1 }, 'short', { health: false, keep: true }), width: 640 },
      { caption: '32 inch monitor, 2560 by 1440', png: await muscle({ width: 2560, height: 1440, scale: 1 }, 'short', { health: false, keep: true }), width: 1280 },
      { caption: 'Small laptop, Dark', png: await muscle({ width: 1280, height: 800, scale: 1 }, 'short', { health: false, keep: true, dark: true }), width: 640 }], 1, 1280);
  }
  if (want('12-day-by-day')) {
    const p = await phone(browser, { init: [TAPS] });
    await progress(p.page, 'week');
    const items = [{ caption: 'Now', png: await snap(p.page, { clip: '#app .card.list' }), width: 358 }];
    await p.page.evaluate(() => Taps.days());
    items.push({ caption: 'Each day so far opens that day in Foods', png: await snap(p.page, { clip: '#app .card.list' }), width: 358 });
    await board('12-day-by-day', 'Day by day: the day rows', 'The app on a made-up phone, and the same card with an arrow on each day so far. No new page: the row opens the day in Foods, as the lime button above it does for one day.', items);
    await p.context.close();
  }
  await browser.close();
})();

function Taps_name(what) { return { sleep: 'Sleep', atp: 'ATP', load: 'Load' }[what]; }
