// The content security policy in index.html: what the app needs works under it, and the rest is blocked. phone.mjs fails
// a test on any error in the console, and a blocked load is one, so every other browser test checks the policy too.
// test/phone-page checks it at the iPhone app's own address. All data here is made up.
import { test, expect, setUpPhone, takeErrors, tab, savedFoods } from './phone.mjs';

const USDA = 'https://api.nal.usda.gov/';
const answer = { foods: [{ fdcId: 1, description: 'MADE UP SALMON', foodNutrients: [
  { nutrientId: 1003, value: 20 }, { nutrientId: 1004, value: 10 }, { nutrientId: 1005, value: 0 }, { nutrientId: 1008, value: 170 }] }] };

test('a USDA food search works', async ({ context }) => {
  const page = await setUpPhone(context);
  const asked = [];
  await context.route(USDA + '**', route => {
    asked.push(new URL(route.request().url()));
    return route.fulfill({ json: answer, headers: { 'access-control-allow-origin': '*' } });
  });
  await savedFoods(page);
  await page.locator('#leadb').getByRole('button', { name: 'Add', exact: true }).click();
  await page.locator('#sheet').getByRole('button', { name: 'Search USDA' }).click();
  await page.locator('#pq').fill('salmon');
  await page.locator('#pq').press('Enter');
  await expect(page.locator('#plist')).toContainText('Made up salmon');
  expect(asked.map(url => [url.pathname, url.searchParams.get('query')])).toEqual([['/fdc/v1/foods/search', 'salmon']]);
});

test('a backup still downloads where there is no share sheet', async ({ context }) => {
  const page = await setUpPhone(context);
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); });
  const download = page.waitForEvent('download');
  await page.evaluate(() => shareFile('made-up.json', '{"made":"up"}', 'application/json'));
  expect((await download).suggestedFilename()).toBe('made-up.json');
});

test('the page’s icons load', async ({ context }) => {
  const page = await setUpPhone(context);
  expect(await page.evaluate(() => new Promise(done => {
    const img = new Image();
    img.onload = () => done(img.naturalWidth);
    img.onerror = () => done(0);
    img.src = 'icon-192.png';
  }))).toBe(192);
});

// Each puts one thing in the page that the policy must stop, and names the rule that stops it. WebKit also reports each
// one in the console, except those marked `quiet`.
const blocked = {
  'a request to another address': ['connect-src', () => { fetch('https://made-up.example.test/').catch(() => {}); }],
  'a request to the USDA address without https': ['connect-src', () => { fetch('http://api.nal.usda.gov/').catch(() => {}); }],
  'an image from another address': ['img-src', () => { new Image().src = 'https://made-up.example.test/a.png'; }],
  'a script from another address': ['script-src-elem', () => { document.head.append(Object.assign(document.createElement('script'), { src: 'https://made-up.example.test/a.js' })); }],
  'a script inside a tag': ['script-src-attr', () => { document.body.insertAdjacentHTML('beforeend', '<button id="made-up" onclick="window.ran=1">x</button>'); document.querySelector('#made-up').click(); }],
  'text run as a script': ['script-src', () => { setTimeout(() => { try { (0, eval)('window.ran=1'); } catch (e) {} }); }, 'quiet'],
  'a style sheet from another address': ['style-src-elem', () => { document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'https://made-up.example.test/a.css' })); }],
  'a font from another address': ['font-src', () => { new FontFace('Made up', 'url(https://made-up.example.test/a.woff2)').load().catch(() => {}); }],
  'a frame': ['frame-src', () => { document.body.append(Object.assign(document.createElement('iframe'), { src: 'https://made-up.example.test/' })); }],
  // Not a PDF: this build of WebKit asks for a PDF object whatever the policy says. The Mac's own web view does not.
  // Laid out at once (offsetHeight), which makes the refusal final. Otherwise WebKit asks for the object again, and refuses
  // it again, when a style that <html> hands down changes. The app sets --bar and --rest there soon after it opens.
  'an object': ['object-src', () => { document.body.append(Object.assign(document.createElement('object'), { data: 'https://made-up.example.test/a.html' })); document.body.offsetHeight; }],
  'another base address': ['base-uri', () => { document.head.append(Object.assign(document.createElement('base'), { href: 'https://made-up.example.test/' })); }],
  'a form sent to another address': ['form-action', () => { const f = Object.assign(document.createElement('form'), { action: 'https://made-up.example.test/' }); document.body.append(f); f.submit(); }],
};
async function expectStopped(page, rule, act, quiet) {
  await page.evaluate(() => {
    window.stopped = [];
    document.addEventListener('securitypolicyviolation', e => window.stopped.push(e.effectiveDirective));
  });
  await page.evaluate(act);
  await expect.poll(() => page.evaluate(() => window.stopped)).toEqual([rule]);
  expect(await page.evaluate(() => [window.ran, document.baseURI])).toEqual([undefined, 'http://localhost/']);
  // The console's message comes on its own path and can be later than the page's event. If the errors are taken before
  // it is here, it fails the test as an error in the page.
  const errors = [];
  await expect.poll(() => {
    errors.push(...takeErrors());
    return errors.filter(e => /^Refused to /.test(e)).length;
  }, 'refusals in the console').toBe(quiet ? 0 : 1);
  // Nothing was sent: phone.mjs notes a request to any other address as "unexpected request".
  expect(errors.filter(e => /unexpected request/.test(e))).toEqual([]);
}
for (const [name, [rule, act, quiet]] of Object.entries(blocked)) {
  test(`the policy stops ${name}`, async ({ context }) => {
    await expectStopped(await setUpPhone(context), rule, act, quiet);
  });
}

test('a refusal that reaches the console late is still taken as the expected one', async ({ context }) => {
  const page = await setUpPhone(context);
  await expectStopped(page, 'object-src', () => {
    document.dispatchEvent(new SecurityPolicyViolationEvent('securitypolicyviolation', { effectiveDirective: 'object-src' }));
    setTimeout(() => console.error('Refused to load a made-up object, said late'), 500);
  });
  // A message not waited for would have come by now, and fails the test.
  await page.waitForTimeout(700);
});

test('an object is refused once, also when the style of the page changes after it', async ({ context }) => {
  const page = await setUpPhone(context);
  await expectStopped(page, ...blocked['an object']);
  await page.evaluate(() => { document.documentElement.style.setProperty('--made-up', '1px'); });
  // A second refusal would have come by now, and fails the test as an error in the page.
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.stopped)).toEqual(['object-src']);
});
