// Draws docs/body/apple-words.png: the watch screen for Apple's score and one part's list, in Black and Light, at the
// sizes in apple/Watch/Body/AppleScreen.swift. A drawing, not a picture of the app. Made-up numbers only.
// From the repo root: node docs/body/source/apple-words.cjs   (needs Playwright and its Chromium)
const { chromium } = require('playwright');
const { readFileSync } = require('fs');
const font = (name, file, weight) =>
  `@font-face{font-family:'${name}';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`fonts/${file}`).toString('base64')})}`;
const fonts = [400, 500, 700].map(w => font('DM Sans', `dm-sans-latin-${w}.woff2`, w)).join('')
  + font('Bricolage', 'bricolage-grotesque-latin-800.woff2', 800) + font('DM Mono', 'dm-mono-latin-500.woff2', 500);

const INK = '#14102B', ON = '#2B2547', LIME = '#C6F432', SUN = '#FFC736';
const LOOKS = {
  black: { ground: '#000', card: '#221A47', text: '#fff', muted: '#C3BCE0', line: '#4B4180', shadow: 'transparent' },
  light: { ground: '#FBF7FF', card: '#fff', text: INK, muted: '#4A4563', line: INK, shadow: INK },
};

function draw(name) {
  const k = LOOKS[name], light = name === 'light';
  const at = (x, y, w, h, style, inner) =>
    `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;${style}">${inner || ''}</div>`;
  const t = (words, size, weight, colour) => `<span style="font:${weight} ${size}px 'DM Sans';color:${colour};white-space:nowrap">${words}</span>`;
  const card = (fill, edge, width, radius) => `background:${fill};border:${width}px solid ${edge};border-radius:${radius}px;`;
  const flex = 'display:flex;align-items:center;';
  const back = words => at(21, 10, 130, 20, flex + 'gap:3px', t('‹', 17, 700, k.text) + t(words, 14, 700, k.text));
  const clock = at(150, 13, 40, 14, `text-align:right;font:500 10px/14px 'DM Mono';color:${k.text}`, '9:41');
  const screen = (title, inner) => `<figure style="margin:0"><div style="position:relative;width:211px;height:257px;overflow:hidden;border-radius:52px;background:${k.ground};outline:6px solid #3a3a3e">${inner}${clock}</div><figcaption>${title}</figcaption></figure>`;

  // The score, the three parts and Save, after a log with two words.
  const lit = light ? LIME : k.card;
  const box = at(13, 32, 185, 46, card(lit, light ? INK : LIME, light ? 2 : 3, 14) + `box-shadow:2px 2px 0 ${k.shadow}`,
    at(12, 0, 150, 42, 'display:flex;align-items:baseline;gap:5px;padding-top:2px',
      t('Apple says', 14, 500, light ? ON : k.muted) + '<span style="flex:1"></span>'
      + `<span style="font:800 32px/40px 'Bricolage';color:${light ? INK : k.text};letter-spacing:-0.02em">7</span>` + t('of 10', 14, 500, light ? ON : k.muted))
    + at(light ? 175 : 173, light ? 10 : 9, 6, 22, `background:${light ? INK : LIME};border-radius:2px`));
  const row = (y, part, said, fill, set, arrow) => at(13, y, 185, 36, card(fill || k.card, k.line, light ? 2 : 1, 14) + flex + 'padding:0 11px;gap:5px',
    t(part, 14, 400, fill ? ON : k.muted) + '<span style="flex:1"></span>' + t(said, 14, set ? 700 : 400, fill ? INK : set ? k.text : k.muted)
    + (arrow ? t(arrow, 15, 700, INK) : ''));
  const pill = (y, words, fill) => at(13, y, 185, 44,
    card(fill, light ? INK : fill, light ? 2 : 0, 22) + flex + `justify-content:center;box-shadow:2px 2px 0 ${k.shadow}`, t(words, 15, 700, INK));
  // The list, from 32 down to Save, which stands higher in Light. It is at its top: the first log of a day, so the
  // sleep score follows the Sleep row, and the last 6 points fade it out.
  const save = 257 - (light ? 12 : 10) - 44;
  const score = at(13, 198, 185, 46, card(k.card, k.line, light ? 2 : 1, 18) + 'display:flex;flex-direction:column;align-items:center;justify-content:center',
    t('Sleep score', 14, 400, k.muted) + t('Add', 14, 400, k.muted));
  const rows = box + row(81, 'Fitness', 'Steady', LIME, true, '↑') + row(120, 'Vitals', 'Favorable', LIME, true, '↑')
    + row(159, 'Sleep', 'Add', null, false) + score;
  const fade = `-webkit-mask-image:linear-gradient(#000 calc(100% - 6px),transparent)`;
  const main = at(0, 32, 211, save - 32, `overflow:hidden;${fade}`, at(0, -32, 211, 257, '', rows))
    + back('Body') + pill(save, 'Save', LIME);

  // Sleep's list, from the top, with OK and its heading picked.
  const line = (y, x, w, words, picked, fill, centre) => at(x, y, w, 44,
    card(fill || k.card, picked && !light ? LIME : k.line, picked ? 3 : light ? 2 : 1, 14) + flex + (centre ? 'justify-content:center' : 'padding:0 11px'),
    centre ? t(words, 14, 700, fill ? INK : k.text)
      : t(words, 16, picked ? 700 : 500, k.text) + '<span style="flex:1"></span>' + (picked ? t('✓', 14, 700, k.text) : ''));
  const list = line(40, 13, 89.5, 'Raising', false, LIME, true) + line(40, 108.5, 89.5, 'Lowering', false, null, true)
    + ['Very High', 'High', 'OK', 'Low'].map((w, i) => line(90 + i * 50, 13, 185, w, w === 'OK')).join('') + back('Sleep');

  return screen(`${light ? 'Light' : 'Black'}: the parts above Save`, main) + screen(`${light ? 'Light' : 'Black'}: Sleep’s list`, list);
}

(async () => {
  const html = `<style>${fonts}body{margin:0;background:#77747f}figcaption{font:500 13px 'DM Sans';color:#fff;text-align:center;margin-top:14px}
    #b{display:grid;grid-template-columns:repeat(2,211px);gap:24px 28px;padding:24px;width:max-content}</style><div id="b">${draw('black')}${draw('light')}</div>`;
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#b').screenshot({ path: 'docs/body/apple-words.png' });
  await browser.close();
})();
