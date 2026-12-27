// The page as one text: index.html with the styles and scripts of page/ put back into it, in the order they load. Tests
// that search the page's code, or hand a whole page to a browser, use it. A page from before the split comes back as it is.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const LINK = /<link rel="stylesheet" href="(page\/[\w-]+\.css)">\n?/g;
const SCRIPT = /<script(?: src="(page\/[\w-]+\.js)")?>([\s\S]*?)<\/script>\n?/g;

/** The page's scripts in the order they run, each with its name and its code. `read` gives the text of a file. */
export const scriptsOf = (html, read) => [...html.matchAll(SCRIPT)].map(([, file, code]) => ({ file: file || 'index.html <script>', code: file ? read(file) : code }));

export function onePage(html, read) {
  const styles = [...html.matchAll(LINK)].map(m => read(m[1]).replaceAll('url(../fonts/', 'url(fonts/'));
  if (!styles.length) return html;
  const code = scriptsOf(html, read).map(s => s.code), last = [...html.matchAll(SCRIPT)].at(-1)[0];
  let first = true;
  return html
    .replace(last, () => '@LAST@').replace(SCRIPT, '').replace('@LAST@', () => `<script>\n${code.join('\n')}</script>\n`)
    .replace(LINK, () => (first ? ((first = false), `<style>\n${styles.join('')}</style>\n`) : ''));
}

/** The same for an index.html on disk, with its page/ beside it. */
export const onePageAt = path => onePage(readFileSync(path, 'utf8'), file => readFileSync(join(dirname(path), file), 'utf8'));
