// mTOR service worker: app shell works offline, updates land on the next open.
// Publishing the site fills in the commit (.github/workflows/site.sh), so every version has a cache of its own.
const CACHE = 'fuel-local';
// The SHA-256 of each file of this version, filled in by publishing too. Empty in a copy that was not published.
const PRINTS = {};
const SHELL = ['./', 'index.html',
  'page/style.css', 'page/train.css', 'page/today.css', 'page/style-last.css',
  'page/data.js', 'page/foods.js', 'page/tor-moves.js', 'page/train.js', 'page/today.js', 'page/readings.js', 'page/age.js', 'page/progress.js', 'page/settings.js', 'page/app.js',
  'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fonts/bricolage-grotesque-latin-800.woff2', 'fonts/dm-sans-latin-400.woff2', 'fonts/dm-sans-latin-500.woff2',
  'fonts/dm-sans-latin-700.woff2',
  'fonts/LICENSE-bricolage-grotesque.txt', 'fonts/LICENSE-dm-sans.txt', 'fonts/LICENSE-dm-mono.txt'];

// The page is several files that only work together. So a version is fetched whole, past the browser's own cache, and is
// then served as it was fetched: a file is never renewed alone. The next version comes with its own sw.js.
// For a while after publishing, the server can still hand out a file of the version before. So one file that fails, or does
// not match its fingerprint, refuses the whole version: nothing of it is kept, and the next visit tries again.
async function had(file) {
  const req = new Request(file, { cache: 'reload' });
  const res = await fetch(req);
  if (!res.ok) throw new Error(`${file} could not be had: ${res.status}`);
  if (Object.keys(PRINTS).length) {
    const sum = await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer());
    const print = Array.from(new Uint8Array(sum), b => b.toString(16).padStart(2, '0')).join('');
    if (print !== PRINTS[file === './' ? 'index.html' : file]) throw new Error(`${file} is not the file of this version`);
  }
  return [req, res];
}
self.addEventListener('install', e => {
  e.waitUntil(Promise.all(SHELL.map(had))
    .then(files => caches.open(CACHE).then(c => Promise.all(files.map(([req, res]) => c.put(req, res)))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // only the app's own files are kept; a USDA search is always live
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) c.put(req, r.clone());
    return r;
  }));
});
