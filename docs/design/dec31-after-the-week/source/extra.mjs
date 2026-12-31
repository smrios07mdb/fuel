// The screens the text-size walk does not reach, for docs/design/dec31-after-the-week: the morning note, Today on each
// card, and the Sleep page on a light card. The real page in WebKit, on made-up data.
//   node docs/design/dec31-after-the-week/source/extra.mjs <folder for the pictures>
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const ROOT = new URL('../../../../', import.meta.url);
const { webkit } = createRequire(new URL('test/browser/', ROOT))('playwright');
const { bodyPhone } = await import(new URL('test/browser/phone.mjs', ROOT));
const B = await import(new URL('test/browser/made-up-body.mjs', ROOT));
const OUT = process.argv[2] + '/';
mkdirSync(OUT, { recursive: true });
const TODAY = '2030-01-15';
const browser = await webkit.launch();
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
async function open({ time = '12:00', width = 390, height = 844, grow } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: UA, serviceWorkers: 'block' });
  const phone = await bodyPhone(context, { at: `${TODAY}T${time}:00` });
  if (grow) await phone.page.evaluate(() => { document.querySelector('#textsize').style.fontSize = '23px'; });
  await phone.page.waitForTimeout(150);
  return { ...phone, context };
}
const shot = async (page, name, full = true) => {
  await page.evaluate(() => { document.querySelector('#toast').classList.remove('on'); return document.fonts.ready; });
  await page.screenshot({ path: OUT + name + '.png', fullPage: full });
};
const colours = (page, card, load = 'grape') => page.evaluate(([card, load]) => { S.settings.cardColour = card; S.settings.loadColour = load; save(); render(); }, [card, load]);

// the morning note, at each size
for (const [name, opts] of [['note', {}], ['note-largest', { grow: true }], ['note-320', { width: 320, height: 568 }]]) {
  const p = await open({ time: '08:40', ...opts });
  await p.answer(B.sleepMorning(TODAY, 'bad').day);
  await shot(p.page, name, false);
  await shot(p.page, name + '-whole');
  await p.context.close();
}
// Today and the Sleep page on each card, on a good day and after a bad night
for (const card of ['night', 'soft', 'sunshine', 'violet']) {
  const p = await open();
  await colours(p.page, card);
  await p.answer(B.bodyDay(TODAY));
  await shot(p.page, 'today-' + card, false);
  const bad = B.sleepMorning(TODAY, 'bad');
  await p.answer(bad.day);
  await shot(p.page, 'today-bad-' + card, false);
  await p.page.locator('.cell .ccol').nth(0).click();
  await p.page.waitForTimeout(150);
  await p.answerSleep(bad.sleep);
  await p.answerMoved(B.bodyMoved(TODAY, 'sleep'));
  await shot(p.page, 'sleep-bad-' + card);
  await p.context.close();
}
await browser.close();
