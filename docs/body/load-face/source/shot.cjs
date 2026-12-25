// node shot.cjs HTML_FOLDER PICTURES_FOLDER : one PNG per page, twice the size.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
(async () => {
  const [src, out] = process.argv.slice(2); const b = await chromium.launch();
  const p = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 1600, height: 900 } });
  for (const f of fs.readdirSync(src).filter(f => f.endsWith('.html'))) {
    await p.goto('file://' + path.resolve(src, f)); await p.evaluate(() => document.fonts.ready);
    await (await p.$('.sheet')).screenshot({ path: path.join(out, f.replace('.html', '.png')) });
  }
  await b.close();
})();
