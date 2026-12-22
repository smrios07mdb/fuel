// Draws every text and background pair that docs/look.md allows and checks that the text can be read.
import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const look = readFileSync(new URL('../../docs/look.md', import.meta.url), 'utf8');

// The rows of the table under a "## " heading, without its header and divider rows.
const table = heading => (look.split(`\n## ${heading}\n`)[1] || '').split('\n## ')[0]
  .split('\n').filter(l => l.startsWith('|')).slice(2)
  .map(l => l.split('|').slice(1, -1).map(cell => cell.trim()));

const colours = Object.fromEntries(table('Colours').map(([name, hex]) => [name, hex]));
const pairs = table('Text pairs').flatMap(([text, grounds]) => grounds.split(', ').map(ground => ({ text, ground })));

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const light = c => c.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);

test('the tokens carry the same colours as the table', () => {
  const tokens = Object.fromEntries([...look.matchAll(/--([a-z-]+):(#[0-9A-Fa-f]{6})/g)]
    .map(([, name, hex]) => [name === 'ink-on' ? 'ink on colour' : name.replaceAll('-', ' '), hex]));
  expect(tokens).toEqual(colours);
});

test('every text and background pair in the look reads at 4.5 to 1 or better', async ({ page }) => {
  for (const { text, ground } of pairs) {
    expect(colours[text], `"${text}" is in the colour table`).toMatch(/^#[0-9A-F]{6}$/);
    expect(colours[ground], `"${ground}" is in the colour table`).toMatch(/^#[0-9A-F]{6}$/);
  }
  // Text is ink or white, so these four must be listed: a broken table cannot pass by drawing nothing.
  expect([...new Set(pairs.map(p => p.text))]).toEqual(['ink', 'ink on colour', 'muted', 'white']);
  // Every colour that can hold text is drawn at least once.
  const textOnly = ['white', 'ink on colour', 'muted'];
  expect(Object.keys(colours).filter(n => !textOnly.includes(n) && !pairs.some(p => p.ground === n))).toEqual([]);

  await page.setContent(pairs.map(({ text, ground }) =>
    `<p style="color:${colours[text]};background:${colours[ground]};font:14px sans-serif;margin:0;padding:4px">${text} on ${ground}</p>`).join(''));
  const drawn = await page.locator('p').evaluateAll(ps => ps.map(p => {
    const s = getComputedStyle(p);
    return [s.color, s.backgroundColor];
  }));
  expect(drawn).toHaveLength(pairs.length);

  drawn.forEach(([color, background], i) => {
    const { text, ground } = pairs[i];
    const [fg, bg] = [color, background].map(c => c.match(/\d+/g).map(Number));
    expect([fg, bg], `${text} on ${ground} is drawn in its own colours`).toEqual([rgb(colours[text]), rgb(colours[ground])]);
    expect.soft(contrast(fg, bg), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
  });
});
