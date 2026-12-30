// Makes the pack the watch is sent, with the real page on made-up data:
//   node docs/design/dec30-one-app/source/pack.cjs <day, as 2030-01-15> <pack.json>
// watch.sh draws the watch from this file. Needs Playwright 1.66.1 (NODE_PATH, or installed beside this script).
const { chromium } = require('playwright');
const { phone } = require('./phone.cjs');
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await phone(browser, { day: process.argv[2] });
    require('fs').writeFileSync(process.argv[3], await p.pack());
  } finally { await browser.close(); }
})();
