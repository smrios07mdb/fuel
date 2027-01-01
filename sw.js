// mTOR service worker: app shell works offline, updates land on the next open.
// Publishing the site fills in the commit (.github/workflows/site.sh), so every version has a cache of its own.
const CACHE = 'fuel-4c163a714bbd';
// The SHA-256 of each file of this version, filled in by publishing too. Empty in a copy that was not published.
const PRINTS = {'fonts/LICENSE-bricolage-grotesque.txt':'923f4ddf0fd39f9b7794ab0df7332f3d95dc43e8ad7ec2289d6d9e8491177f51','fonts/LICENSE-dm-mono.txt':'d2766c396a8534cba53340f8af2037749b6a0a1dd3587348c917a70e779d2e32','fonts/LICENSE-dm-sans.txt':'6fbd040a29c2037a765dfb9f2561e9965b5c95c6dcb5dce516089d63d5f17af7','fonts/bricolage-grotesque-latin-800.woff2':'3e1b5f0a56ee995b7c1445bc54e6ec98c5dffb585ef5c4baf86731cf68e27c61','fonts/dm-mono-latin-400.woff2':'e1896b13b2b1bb112fac2f9571bd6c40e118746e77a4511edbf43fbb41bf3e1e','fonts/dm-mono-latin-500.woff2':'9964608a849396bd00c4bfd7034afe03486469dcf20b4f6b8cbdfdd310369951','fonts/dm-sans-latin-400.woff2':'4ab51eb2cd7305d177187908d6397474d4520663f6c6e572feb0a64f4fa80006','fonts/dm-sans-latin-500.woff2':'19bf1984956517c35c2bd35b6cdedac12a21d6fcd3596c614ecdfb88b648909d','fonts/dm-sans-latin-700.woff2':'35c5efa0e5daa52ee5c6500f5be354bf751fb65c4e49e1d6806c6eb5883e8fe9','icon-180.png':'d86d43b88b57d86b8d4f1acc3ff3909ba7b4e4635ccaa5e286fae1a8022b6c2e','icon-192.png':'3e1d189f51a80f71c8a020893a23918edacc4df6c8babf195c7b0ed28184824a','icon-512.png':'3f55182eec32d2030748d18bee70fed7b88c7c27c119f1114e39f9d9f0f0fa0c','index.html':'5dcf042055ed69afd82dfdcf28094c8ac816b099aaa53768fcdc2674b1e294d4','manifest.webmanifest':'472d58839303b6d305891c771ab5ca5b8f2e21fe15aa2ce30c1699736612ec4c','page/age.js':'dd96f908db9618bcf56b5167d3e96a7eddf2951dd6d1a17f94e4fd63ddcc6800','page/app.js':'01ce17fd991f1934f13a8675094bc2b334b0520c23fcfc08755853c358bb272f','page/data.js':'8470624e0b4ca73adfb447b2f6e60cb77bdcc5b26d06c07422b00ff7bf6dba31','page/foods.js':'3eeaa1e8110397dd34392badd32e284165e5be8609497c78339cca2fb05cc6a7','page/progress.js':'dbc6c93175706dd97d051c991455d3ad03aac32f2dd3369915f70693d9ba483d','page/readings.js':'d63cf4ef3b6bea1948a8d65aa4ea51a70d1a8b4a86c2e2d82661f3c98289551b','page/settings.js':'d617aab6644a354b71d5bca583db0bd166f4c8fb53b7145dfc9073a11dc0ff49','page/style-last.css':'602158789cd5be2fee3ea3c25450ee91555efdd14cfb5d0019f834c2f3b5faa8','page/style.css':'abbf40e77da8776662bea05aadc3971e3d98c2cb709fbe4bd9e7b912538ba0d7','page/today.css':'fa05b70a9d772b35ceb04ec6d97c3c409fc37132a740f2ed9aeebc4854ed4a8d','page/today.js':'afc7d34044fdf54a5b662957599bec2dafae1c3c1b1a99c43595820adcca83e3','page/tor-moves.js':'80df7544bbcf5d50a291a1ed8c50150c5ae1af9b06e01b56fbeb06805f439a7f','page/train.css':'c65bdf164e46adda210515655d6912047b90224fa86a7efc50659ed776bee0ae','page/train.js':'7a329c500e7bd6e7b72a7d3917c12a135640ff6bbd558ce6aea91b2ce7d67186'};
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
