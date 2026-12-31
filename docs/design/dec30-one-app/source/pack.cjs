// Makes the pack the watch is sent, with the real page on made-up data:
//   node docs/design/dec30-one-app/source/pack.cjs <day, as 2030-01-15> <pack.json>
// watch.sh draws the watch from this file. Needs the Playwright of test/browser: NODE_PATH=test/browser/node_modules (README.md).
const { chromium } = require('playwright');
const { phone } = require('./phone.cjs');
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await phone(browser, { day: process.argv[2] });
    require('fs').writeFileSync(process.argv[3], await p.pack());
  } finally { await browser.close(); }
})();
